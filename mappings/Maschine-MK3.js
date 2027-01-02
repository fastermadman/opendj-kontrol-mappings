// Maschine MK3: openDJ's Looper on Group H, played from the pads.
//
// The Looper takes deck D (4). Groups A-G leave the pads; the loops keep going.
//
// SAMPLING: the pads are openDJ's 16 sampler pads.
//
//   pad                play it
//   REC, then a pad    record onto it; the same pad or REC again stops
//   SHIFT + REC        what gets recorded: mix, mic, aux, instrument
//   ERASE + pad        empty it
//
// Recording needs openDJ built with opendj/sampler-record.patch.
//
// Group H: the pads are the Looper's, played like a loopstation: pick a layer,
// then REC. REC records on the next bar for the chosen length and plays; REC
// again overdubs, and once more stops overdubbing.
//
//   pads 1-4 (bottom)  pick layer 1-4
//   pads 5-8           mute that layer
//   pads 9-12          new loops are 1, 2, 4, 8 bars (SHIFT + 12: 16)
//   pads 13-16 (top)   CAPTURE, UNDO, REDO, input (mix, mic, aux, instrument)
//   ERASE + pad        empty the layer in that column (pads 1-8)
//   knobs 1-4          level of layer 1-4
//   PLAY / STOP        start / stop the loops
//
// HID report layout and LED colours from asutherland/ni-controllers-lib and
// shaduzlabs/cabl (both MIT):
//
//   in  0x01  buttons as bits, knobs 1-8 as 16 bits (0-999, wrapping) from byte 12
//   in  0x02  pads: triples (pad, event | value >> 8, value & 0xff), pad 0-15
//             left to right from the top row
//   out 0x80  62 bytes: button lights
//   out 0x81  41 bytes: touch strip 0-24, pads 25-40 (colour * 4 + brightness 0-3)

var MaschineMK3 = {};

MaschineMK3.DECK = 4;
MaschineMK3.G = "[Looper4]";
MaschineMK3.CH = "[Channel4]";

// [byte of report 0x01, bit].
MaschineMK3.B = {
    SHIFT: [1, 0x40], ERASE: [6, 0x04], PLAY: [6, 0x20], REC: [6, 0x40], STOP: [6, 0x80],
    SAMPLING: [7, 0x08], ARRANGER: [8, 0x02],
    A: [2, 0x01], B: [2, 0x02], C: [2, 0x04], D: [2, 0x08],
    E: [2, 0x10], F: [2, 0x20], G: [2, 0x40], H: [2, 0x80],
};
// Byte of report 0x80's data.
MaschineMK3.L = {SAMPLING: 5, GROUP_H: 36, ERASE: 38, PLAY: 41, REC: 42, STOP: 43};
MaschineMK3.LIGHT = {OFF: 0, DIM: 8, ON: 63};
MaschineMK3.C = {OFF: 0, RED: 1, ORANGE: 2, YELLOW: 4, GREEN: 7, CYAN: 9, BLUE: 11, VIOLET: 13, WHITE: 17};
// [LooperN],layerK_state.
MaschineMK3.S = {EMPTY: 0, ARMED: 1, RECORDING: 2, PLAYING: 3, OVERDUBBING: 4};
MaschineMK3.LENGTHS = [1, 2, 4, 8];
// [LooperN],input: main mix, microphone, aux, instrument.
MaschineMK3.INPUT_COLORS = [17, 1, 7, 13];

MaschineMK3.init = function(_id) {
    this.mode = null; // "looper" or "sampler": whose the pads are.
    this.armed = false; // REC pressed: the next pad records.
    this.recording = null; // The sampler pad recording.
    this.layer = 0; // The Looper layer REC works on, 0-3.
    this.buttons = {};
    this.pressed = new Array(16).fill(false);
    this.holding = {}; // pad -> control to let go of
    this.knobs = null;
    this.refused = 0;
    this.sent = {};
    this.timer = engine.beginTimer(50, () => this.refresh());
    this.refresh();
};

MaschineMK3.shutdown = function() {
    engine.stopTimer(this.timer);
    controller.sendOutputReport(0x80, new Array(62).fill(0), true);
    controller.sendOutputReport(0x81, new Array(41).fill(0), true);
};

MaschineMK3.incomingData = function(data, _length) {
    if (data[0] === 0x01) {
        this.onButtons(data);
        this.onKnobs(data);
    } else if (data[0] === 0x02) {
        this.onPads(data);
    }
    this.refresh();
};

MaschineMK3.onButtons = function(data) {
    for (const name in this.B) {
        const [byte, bit] = this.B[name];
        const down = (data[byte] & bit) !== 0;
        if (down !== !!this.buttons[name]) {
            this.buttons[name] = down;
            if (down) {
                this.press(name);
            } else if (name === "REC" && this.holding.rec) {
                this.release("rec");
            }
        }
    }
};

MaschineMK3.press = function(name) {
    if (name === "ARRANGER") {
        // The screen layouts (a patched openDJ; see mk3-screens.patch).
        engine.setValue("[Skin]", "mk3_layout",
            (Math.round(engine.getValue("[Skin]", "mk3_layout")) + 1) % 3);
    } else if (name === "H") {
        this.pickLooper();
    } else if (name.length === 1) {
        this.mode = null;
        this.armed = false;
    } else if (name === "SAMPLING") {
        this.mode = "sampler";
    } else if (this.mode === "sampler" && name === "REC") {
        this.pressRec();
    } else if (this.mode === "looper" && name === "REC") {
        this.hold("rec", "layer" + (this.layer + 1) + "_tap");
    } else if (this.mode === "looper" && name === "PLAY") {
        engine.setValue(this.CH, "play", engine.getValue(this.CH, "play") > 0 ? 0 : 1);
    } else if (this.mode === "looper" && name === "STOP") {
        engine.setValue(this.CH, "play", 0);
    }
};

// Turning the Looper on ejects deck D, so never while it plays a track.
MaschineMK3.pickLooper = function() {
    if (engine.getValue(this.G, "enabled") <= 0) {
        if (engine.getValue(this.CH, "play") > 0) {
            this.refused = Date.now() + 1500;
            return;
        }
        engine.setValue(this.G, "enabled", 1);
    }
    this.mode = "looper";
    this.armed = false;
};

MaschineMK3.canRecord = function() {
    return engine.getValue("[Master]", "sampler_can_record") > 0;
};

MaschineMK3.sampler = function(pad) {
    return "[Sampler" + (pad + 1) + "]";
};

MaschineMK3.pressRec = function() {
    if (this.buttons.SHIFT) {
        const now = Math.round(engine.getValue("[Master]", "sampler_record_input"));
        engine.setValue("[Master]", "sampler_record_input", (now + 1) % 4);
    } else if (this.recording !== null) {
        this.stopRecording();
    } else if (this.canRecord()) {
        this.armed = !this.armed;
    }
};

MaschineMK3.stopRecording = function() {
    engine.setValue(this.sampler(this.recording), "record", 0);
    this.recording = null;
};

MaschineMK3.samplerPad = function(pad) {
    const g = this.sampler(pad);
    if (this.recording === pad) {
        this.stopRecording();
    } else if (this.buttons.ERASE) {
        this.holdOn(pad, g, "eject");
    } else if (this.armed) {
        this.armed = false;
        engine.setValue(g, "record", 1);
        this.recording = pad;
    } else {
        this.holdOn(pad, g, "cue_gotoandplay");
    }
};

MaschineMK3.onKnobs = function(data) {
    const now = [0, 1, 2, 3].map((k) => data[12 + 2 * k] | (data[13 + 2 * k] << 8));
    const before = this.knobs;
    this.knobs = now;
    if (!before || this.mode !== "looper") {
        return;
    }
    for (let k = 0; k < 4; k++) {
        let d = now[k] - before[k];
        d -= Math.round(d / 1000) * 1000;
        if (d !== 0) {
            const key = "layer" + (k + 1) + "_volume";
            engine.setValue(this.G, key, Math.max(0, Math.min(1, engine.getValue(this.G, key) + d / 600)));
        }
    }
};

MaschineMK3.onPads = function(data) {
    for (let i = 1; i + 2 < data.length; i += 3) {
        const raw = data[i];
        const event = data[i + 1] & 0xf0;
        const value = ((data[i + 1] & 0x0f) << 8) | data[i + 2];
        if (i > 1 && raw === 0 && event === 0 && value === 0) {
            break;
        }
        if (raw > 15) {
            continue;
        }
        const pad = this.padNumber(raw);
        // 0x00 / 0x10 press, 0x20 / 0x30 release, 0x40 pressure.
        if (event === 0x00 || event === 0x10) {
            if (!this.pressed[pad]) {
                this.pressed[pad] = true;
                this.padDown(pad);
            }
        } else if (event === 0x20 || event === 0x30 || (event === 0x40 && value === 0)) {
            if (this.pressed[pad]) {
                this.pressed[pad] = false;
                this.padUp(pad);
            }
        }
    }
};

// Report order (top row first) to the printed number minus 1, and back.
MaschineMK3.padNumber = function(raw) {
    return (3 - (raw >> 2)) * 4 + (raw & 3);
};

MaschineMK3.padDown = function(pad) {
    if (this.mode === "sampler") {
        this.samplerPad(pad);
        return;
    }
    if (this.mode !== "looper") {
        return;
    }
    const layer = "layer" + (pad % 4 + 1);
    if (this.buttons.ERASE) {
        if (pad < 8) {
            this.hold(pad, layer + "_clear");
        }
    } else if (pad < 4) {
        this.layer = pad;
    } else if (pad < 8) {
        const key = layer + "_mute";
        engine.setValue(this.G, key, engine.getValue(this.G, key) > 0 ? 0 : 1);
    } else if (pad < 12) {
        const bars = pad === 11 && this.buttons.SHIFT ? 16 : this.LENGTHS[pad - 8];
        engine.setValue(this.G, "length", bars);
        engine.setValue(this.G, "capture_bars", Math.min(8, bars));
    } else if (pad < 15) {
        this.hold(pad, ["capture", "undo", "redo"][pad - 12]);
    } else {
        engine.setValue(this.G, "input", (Math.round(engine.getValue(this.G, "input")) + 1) % 4);
    }
};

// The Looper's buttons act on the press and need letting go.
MaschineMK3.hold = function(pad, key) {
    this.holdOn(pad, this.G, key);
};

MaschineMK3.holdOn = function(pad, group, key) {
    this.holding[pad] = [group, key];
    engine.setValue(group, key, 1);
};

MaschineMK3.padUp = function(pad) {
    this.release(pad);
};

MaschineMK3.release = function(pad) {
    if (this.holding[pad]) {
        engine.setValue(this.holding[pad][0], this.holding[pad][1], 0);
        delete this.holding[pad];
    }
};

// [colour, brightness 0-3] of the pad printed pad + 1.
MaschineMK3.padLight = function(pad) {
    const C = this.C;
    const S = this.S;
    const get = (key) => engine.getValue(this.G, key);
    const layer = "layer" + (pad % 4 + 1);
    const blink = Date.now() % 400 < 200;
    const lit = (color, on) => [color, on || this.pressed[pad] ? 3 : 0];
    if (pad < 4) {
        // The layer REC works on stays bright.
        const picked = pad === this.layer;
        switch (Math.round(get(layer + "_state"))) {
        case S.ARMED: return [C.RED, blink ? 3 : 0];
        case S.RECORDING: return [C.RED, 3];
        case S.OVERDUBBING: return [C.ORANGE, 3];
        // Flashes at the top of the loop.
        case S.PLAYING: return [C.GREEN, picked || get(layer + "_position") < 0.08 ? 3 : 0];
        default: return lit(C.WHITE, picked);
        }
    }
    if (pad < 8) {
        const empty = Math.round(get(layer + "_state")) === S.EMPTY;
        return get(layer + "_mute") > 0 ? [C.YELLOW, 3] : empty ? [C.OFF, 0] : [C.YELLOW, 0];
    }
    if (pad < 12) {
        const bars = Math.round(get("length"));
        if (pad === 11 && bars === 16) {
            return [C.CYAN, 3];
        }
        return lit(C.BLUE, bars === this.LENGTHS[pad - 8]);
    }
    if (pad === 12) {
        return get("too_long") > 0 ? [C.RED, 3] : lit(C.WHITE, false);
    }
    if (pad === 15) {
        return [this.INPUT_COLORS[Math.round(get("input"))] || C.WHITE, 2];
    }
    return lit(C.VIOLET, false);
};

MaschineMK3.samplerLight = function(pad) {
    const C = this.C;
    const g = this.sampler(pad);
    if (this.recording === pad) {
        return [C.RED, Date.now() % 400 < 200 ? 3 : 1];
    }
    if (engine.getValue(g, "play_indicator") > 0) {
        return [C.GREEN, 3];
    }
    if (engine.getValue(g, "track_loaded") > 0) {
        return [C.CYAN, this.pressed[pad] ? 3 : 1];
    }
    return this.armed ? [C.RED, 0] : [C.WHITE, 0];
};

MaschineMK3.refresh = function() {
    // A track loaded on deck D takes it back from the Looper.
    const on = engine.getValue(this.G, "enabled") > 0;
    if (!on && this.mode === "looper") {
        this.mode = null;
    }
    // openDJ ends a recording itself after a minute.
    if (this.recording !== null && engine.getValue(this.sampler(this.recording), "record") <= 0) {
        this.recording = null;
    }
    const buttons = new Array(62).fill(0);
    const playing = engine.getValue(this.CH, "play") > 0;
    buttons[this.L.GROUP_H] = Date.now() < this.refused ? this.C.RED * 4 + 3 :
        this.mode === "looper" ? this.C.WHITE * 4 + 3 :
            on && playing ? this.C.GREEN * 4 + 1 : this.C.WHITE * 4;
    const pads = new Array(41).fill(0);
    buttons[this.L.SAMPLING] = this.C.WHITE * 4 + (this.mode === "sampler" ? 3 : 0);
    if (this.mode === "sampler") {
        buttons[this.L.ERASE] = this.buttons.ERASE ? this.LIGHT.ON : this.LIGHT.DIM;
        buttons[this.L.REC] = this.armed || this.recording !== null ? this.LIGHT.ON :
            this.canRecord() ? this.LIGHT.DIM : this.LIGHT.OFF;
        for (let raw = 0; raw < 16; raw++) {
            const [color, bright] = this.samplerLight(this.padNumber(raw));
            pads[25 + raw] = color * 4 + bright;
        }
    }
    if (this.mode === "looper") {
        buttons[this.L.ERASE] = this.buttons.ERASE ? this.LIGHT.ON : this.LIGHT.DIM;
        buttons[this.L.PLAY] = playing ? this.LIGHT.ON : this.LIGHT.DIM;
        buttons[this.L.STOP] = this.LIGHT.DIM;
        const state = Math.round(engine.getValue(this.G, "layer" + (this.layer + 1) + "_state"));
        buttons[this.L.REC] = state === this.S.EMPTY || state === this.S.PLAYING ?
            this.LIGHT.DIM : this.LIGHT.ON;
        for (let raw = 0; raw < 16; raw++) {
            const [color, bright] = this.padLight(this.padNumber(raw));
            pads[25 + raw] = color === 0 ? 0 : color * 4 + bright;
        }
    }
    this.send(0x80, buttons);
    this.send(0x81, pads);
};

MaschineMK3.send = function(id, data) {
    const key = data.join(",");
    if (key !== this.sent[id]) {
        this.sent[id] = key;
        controller.sendOutputReport(id, data, true);
    }
};
