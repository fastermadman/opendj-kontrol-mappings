// Maschine MK3: browse and load, hot cues, stems and rolls for the decks,
// openDJ's Groove Box on Group G (deck C) and its Looper on Group H (deck D).
//
// DJ (CHANNEL switches between DJ and the last group):
//
//   4D encoder   turn: browse; push: open; left, right, up, down: load deck
//                A, B, C, D (a playing deck needs SHIFT)
//   BROWSER      the track list on the left screen; button 1 back, 2 folders
//   left arrow   back, while the list shows
//   EVENTS       hot cues: pads 1-8 the left deck, 9-16 the right one;
//                SHIFT: cues 9-16 (openDJ's Smart Cues)
//   VARIATION    stem mutes, a row a deck: tap to keep, hold for a moment;
//                SHIFT + pad: solo
//   SHIFT + VARIATION   loop rolls, beat jumps and reverse, two rows a deck;
//                with a loop on the jump pads move it one beat, both at once
//                put it back
//   SHIFT + TEMPO held + encoder: key shift (push: reset)
//   SHIFT + FOLLOW held + encoder: move the beat grid
//
// Group G, the Groove Box (SHIFT + G takes over a playing deck C):
//
//   PAD MODE     play its sounds, as hard as you hit
//   STEP         16 steps of the picked sound; SELECT + pad picks it
//   PATTERN      grooves A-D, kits, ready grooves
//   REC          write what you play into the groove
//   MUTE + pad   mute sound 1-8
//   ERASE + pad  clear sound 1-8
//   PLAY / STOP  start / stop
//
// A, B (or PLUG-IN): the instrument on deck C, D. Drag it there from Jam.
//
//   knobs 1-8      its parameters; left and right arrows change the page
//   buttons 1-4    scale, chord, arpeggiator on or off, its own window
//   buttons 5, 6   previous and next preset
//   CHORDS, NOTE REPEAT   chord, arpeggiator
//
// In live mode the eight knobs are named under the two screens, and the
// right screen shows what you play instead of the decks. Touching a knob
// marks its name. SHIFT turns finer.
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
//   SHIFT + pads 1, 2  UNDO, REDO (as printed; 3 and 4 do the same)
//   SHIFT + pads 7, 8  nudge the picked layer earlier, later; hold to repeat,
//                      both at once: back to as recorded
//   SHIFT + pad 9      empty the picked layer
//   ERASE + pad        empty the layer in that column (pads 1-8)
//   knobs 1-4          level of layer 1-4
//
// Groove Box knobs: level, pitch, decay, tone, pan of the picked sound, then
// swing, vary and kit.
//   PLAY / STOP        start / stop the loops
//
// The left screen is a page this script writes (openDJ built with
// opendj/mk3-panel.patch).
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

MaschineMK3.GROOVE = "[Groove3]"; // The Groove Box takes deck C.

// [byte of report 0x01, bit], from openAV-Ctlra's ni_maschine_mk3.c. The main
// encoder's value is the low half of byte 11.
MaschineMK3.B = {
    ENC_PUSH: [1, 0x01], ENC_UP: [1, 0x04], ENC_RIGHT: [1, 0x08], ENC_DOWN: [1, 0x10],
    ENC_LEFT: [1, 0x20], SHIFT: [1, 0x40], TOP8: [1, 0x80],
    A: [2, 0x01], B: [2, 0x02], C: [2, 0x04], D: [2, 0x08],
    E: [2, 0x10], F: [2, 0x20], G: [2, 0x40], H: [2, 0x80],
    NOTES: [3, 0x01], VOLUME: [3, 0x02], SWING: [3, 0x04], TEMPO: [3, 0x08],
    NOTE_REPEAT: [3, 0x10], LOCK: [3, 0x20],
    PAD_MODE: [4, 0x01], KEYBOARD: [4, 0x02], CHORDS: [4, 0x04], STEP: [4, 0x08],
    FIXED_VEL: [4, 0x10], SCENE: [4, 0x20], PATTERN: [4, 0x40], EVENTS: [4, 0x80],
    VARIATION: [5, 0x02], DUPLICATE: [5, 0x04], SELECT: [5, 0x08], SOLO: [5, 0x10],
    MUTE: [5, 0x20], PITCH: [5, 0x40], MOD: [5, 0x80],
    PERFORM: [6, 0x01], RESTART: [6, 0x02], ERASE: [6, 0x04], TAP: [6, 0x08],
    FOLLOW: [6, 0x10], PLAY: [6, 0x20], REC: [6, 0x40], STOP: [6, 0x80],
    MACRO: [7, 0x01], SETTINGS: [7, 0x02], ARROW_RIGHT: [7, 0x04], SAMPLING: [7, 0x08],
    MIXER: [7, 0x10], PLUGIN: [7, 0x20],
    CHANNEL: [8, 0x01], ARRANGER: [8, 0x02], BROWSER: [8, 0x04], ARROW_LEFT: [8, 0x08],
    FILE: [8, 0x10], AUTO: [8, 0x20],
    TOP1: [9, 0x01], TOP2: [9, 0x02], TOP3: [9, 0x04], TOP4: [9, 0x08],
    TOP5: [9, 0x10], TOP6: [9, 0x20], TOP7: [9, 0x40],
    TOUCH_ENC: [9, 0x80],
    TOUCH1: [10, 0x80], TOUCH2: [10, 0x40], TOUCH3: [10, 0x20], TOUCH4: [10, 0x10],
    TOUCH5: [10, 0x08], TOUCH6: [10, 0x04], TOUCH7: [10, 0x02], TOUCH8: [10, 0x01],
};
// Byte of report 0x80's data. The groups, SAMPLING and the encoder's arrows
// take a colour, the rest a brightness.
MaschineMK3.L = {
    CHANNEL: 0, PLUGIN: 1, ARRANGER: 2, MIXER: 3, BROWSER: 4, SAMPLING: 5,
    ARROW_LEFT: 6, ARROW_RIGHT: 7, FILE: 8, SETTINGS: 9, AUTO: 10, MACRO: 11,
    TOP1: 12, TOP2: 13, TOP3: 14, TOP4: 15, TOP5: 16, TOP6: 17, TOP7: 18, TOP8: 19,
    VOLUME: 20, SWING: 21, NOTE_REPEAT: 22, TEMPO: 23, LOCK: 24, PITCH: 25, MOD: 26,
    PERFORM: 27, NOTES: 28, GROUP_A: 29, GROUP_B: 30, GROUP_G: 35, GROUP_H: 36,
    RESTART: 37, ERASE: 38, TAP: 39, FOLLOW: 40, PLAY: 41, REC: 42, STOP: 43,
    SHIFT: 44, FIXED_VEL: 45, PAD_MODE: 46, KEYBOARD: 47, CHORDS: 48, STEP: 49,
    SCENE: 50, PATTERN: 51, EVENTS: 52, VARIATION: 53, DUPLICATE: 54, SELECT: 55,
    SOLO: 56, MUTE: 57, ENC_UP: 58, ENC_LEFT: 59, ENC_RIGHT: 60, ENC_DOWN: 61,
};
MaschineMK3.LIGHT = {OFF: 0, DIM: 8, ON: 63};
MaschineMK3.C = {OFF: 0, RED: 1, ORANGE: 2, YELLOW: 4, GREEN: 7, CYAN: 9, BLUE: 11, VIOLET: 13, WHITE: 17};
// The palette as the screen draws it.
MaschineMK3.HEX = [
    "1c1c1c", "ff3b30", "ff6a2b", "ff8f2b", "ffb02e", "ffd60a", "a8e22e", "34c759", "2fd9a0",
    "32d7e6", "30b8e0", "3d7bff", "6a5cff", "9b59ff", "c04dff", "ff3bd4", "ff3b84", "f2f2f2",
];
// Decks A-D, as openDJ and the X1: blue, red, green, yellow.
MaschineMK3.DECK_COLORS = [11, 1, 7, 5];
MaschineMK3.LETTERS = "ABCD";
// openDJ's Smart Cues on bank B: what each slot marks, and the X1's colour for it.
MaschineMK3.PARTS = ["Start", "Intro end", "All in", "Build", "Drop", "Break", "Drop 2", "Outro"];
MaschineMK3.PART_COLORS = [11, 17, 17, 12, 1, 3, 1, 11];
// Group G's sounds, kits and the Groove Box's pad colours (groove_pads.rs).
MaschineMK3.SOUNDS = ["Kick", "Snare", "Closed hat", "Open hat", "Clap", "Rim", "Cowbell", "Cymbal"];
MaschineMK3.KITS = ["Analog", "Synthetic", "Boom", "Punch", "Tin", "Dub"];
MaschineMK3.ROW_COLORS = [1, 2, 4, 7, 9, 11, 13, 15];
MaschineMK3.DRUM_MODES = {PAD_MODE: 1, STEP: 0, PATTERN: 2};
MaschineMK3.CHORD_NAMES = ["Off", "Triad", "Seventh", "Power", "Mine"];
MaschineMK3.ROLLS = ["0.125", "0.25", "0.5", "1"];
// [LooperN],layerK_state.
MaschineMK3.S = {EMPTY: 0, ARMED: 1, RECORDING: 2, PLAYING: 3, OVERDUBBING: 4};
MaschineMK3.LENGTHS = [1, 2, 4, 8];
// [LooperN],input: main mix, microphone, aux, instrument.
MaschineMK3.INPUT_COLORS = [17, 1, 7, 13];

MaschineMK3.init = function(_id) {
    // Whose the pads are: "cues", "stems", "rolls", "drums", "looper",
    // "sampler", "later" (a group still to come) or null.
    this.mode = null;
    this.djMode = null; // What CHANNEL goes back to.
    this.liveMode = null;
    this.browsing = false; // BROWSER latches the list on the left screen.
    this.peek = 0; // Till when a turn of the encoder shows it.
    this.turn = null; // The encoder's last value.
    this.job = null; // "key" or "grid" while TEMPO or FOLLOW is held.
    this.flash = null; // The deck that refused a load.
    this.moved = [0, 0, 0, 0]; // Beats each deck's loop was moved.
    this.jumping = {}; // deck -> the jump pad held
    this.armed = false; // REC pressed: the next pad records.
    this.recording = null; // The sampler pad recording.
    this.layer = 0; // The Looper layer REC works on, 0-3.
    this.buttons = {};
    this.pressed = new Array(16).fill(false);
    this.holding = {}; // pad (or "rec") -> what letting go does
    this.knobs = null;
    this.instrumentDeck = 3; // The deck A, B and PLUG-IN play: C or D.
    this.kitTurn = 0; // The kit knob's travel towards the next kit.
    this.writtenRight = null;
    this.refused = null; // {light, until}: a group whose deck is busy.
    this.nudging = {}; // pad 6 or 7 held with SHIFT -> when it next repeats
    this.written = null;
    this.sent = {};
    this.timer = engine.beginTimer(50, () => this.refresh());
    this.refresh();
};

MaschineMK3.shutdown = function() {
    engine.stopTimer(this.timer);
    controller.sendOutputReport(0x80, new Array(62).fill(0), true);
    controller.sendOutputReport(0x81, new Array(41).fill(0), true);
    if (engine.setText) {
        engine.setText("[Panel]", "page", "");
        engine.setText("[Panel]", "right", "");
    }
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
            } else {
                this.letGo(name);
            }
        }
    }
    const turn = data[11] & 0x0f;
    if (this.turn !== null && turn !== this.turn) {
        this.onTurn(((turn - this.turn + 24) % 16) - 8);
    }
    this.turn = turn;
};

MaschineMK3.letGo = function(name) {
    if (name === "REC") {
        this.release("rec");
    } else if ((name === "TEMPO" && this.job === "key") || (name === "FOLLOW" && this.job === "grid")) {
        this.job = null;
    }
};

MaschineMK3.press = function(name) {
    const load = {ENC_LEFT: 1, ENC_RIGHT: 2, ENC_UP: 3, ENC_DOWN: 4}[name];
    if (load) {
        this.load(load);
    } else if (name === "ENC_PUSH") {
        this.pushEncoder();
    } else if (name === "BROWSER") {
        this.browsing = !this.browsing;
    } else if (name === "ARROW_LEFT" && this.showsBrowser()) {
        engine.setValue("[Browse]", "back", 1);
    } else if (name === "TOP1" && this.showsBrowser()) {
        engine.setValue("[Browse]", "back", 1);
        this.peek = Date.now() + 5000;
    } else if (name === "TOP2" && this.showsBrowser()) {
        engine.setValue("[Browse]", "enter", 1);
        this.peek = Date.now() + 5000;
    } else if (name === "CHANNEL") {
        this.setMode(this.isLive() ? this.djMode || "cues" : this.liveMode || "later");
    } else if (name === "EVENTS") {
        this.setMode("cues");
    } else if (name === "VARIATION") {
        this.setMode(this.buttons.SHIFT ? "rolls" : "stems");
    } else if (name === "TEMPO" && this.buttons.SHIFT) {
        this.job = "key";
    } else if (name === "FOLLOW" && this.buttons.SHIFT) {
        this.job = "grid";
    } else if (name === "ARRANGER") {
        // The screen layouts (a patched openDJ; see mk3-screens.patch).
        engine.setValue("[Skin]", "mk3_layout",
            (Math.round(engine.getValue("[Skin]", "mk3_layout")) + 1) % 3);
    } else if (name === "H") {
        this.pickLooper();
    } else if (name === "G") {
        this.pickDrums();
    } else if (name === "A" || name === "B") {
        this.pickInstrument(name === "A" ? 3 : 4);
    } else if (name === "PLUGIN") {
        this.pickInstrument(this.instrument(3) || !this.instrument(4) ? 3 : 4);
    } else if (this.mode === "instrument" && this.instrumentPress(name)) {
        return;
    } else if (name.length === 1) {
        this.setMode("later");
    } else if (name === "SAMPLING") {
        this.setMode("sampler");
    } else if (this.mode === "sampler" && name === "REC") {
        this.pressRec();
    } else if (this.mode === "looper" && name === "REC") {
        this.holdOn("rec", this.G, "layer" + (this.layer + 1) + "_tap");
    } else if (this.mode === "drums" && name in this.DRUM_MODES) {
        engine.setValue(this.GROOVE, "pad_mode", this.DRUM_MODES[name]);
    } else if (this.mode === "drums" && name === "REC") {
        this.toggle(this.GROOVE, "record");
    } else if ((this.mode === "looper" || this.mode === "drums") && (name === "PLAY" || name === "STOP")) {
        const ch = this.mode === "looper" ? this.CH : "[Channel3]";
        engine.setValue(ch, "play", name === "PLAY" && engine.getValue(ch, "play") <= 0 ? 1 : 0);
    }
};

MaschineMK3.toggle = function(group, key) {
    engine.setValue(group, key, engine.getValue(group, key) > 0 ? 0 : 1);
};

MaschineMK3.isLive = function() {
    return ["drums", "looper", "sampler", "instrument", "later"].includes(this.mode);
};

// A pad page: remembered for CHANNEL, and the list makes way for it.
MaschineMK3.setMode = function(mode) {
    this.mode = mode;
    this.armed = false;
    this.browsing = false;
    this.peek = 0;
    if (this.isLive()) {
        this.liveMode = mode;
    } else {
        this.djMode = mode;
    }
};

// Turning the Looper on ejects deck D, so never while it plays a track.
MaschineMK3.pickLooper = function() {
    if (engine.getValue(this.G, "enabled") <= 0) {
        if (engine.getValue(this.CH, "play") > 0) {
            this.refused = {light: this.L.GROUP_H, until: Date.now() + 1500};
            return;
        }
        engine.setValue(this.G, "enabled", 1);
    }
    this.setMode("looper");
};

// The same for the Groove Box on deck C; SHIFT takes the deck anyway.
MaschineMK3.pickDrums = function() {
    if (engine.getValue(this.GROOVE, "enabled") <= 0) {
        if (engine.getValue("[Channel3]", "play") > 0 && !this.buttons.SHIFT) {
            this.refused = {light: this.L.GROUP_G, until: Date.now() + 1500};
            return;
        }
        engine.setValue(this.GROOVE, "enabled", 1);
    }
    this.setMode("drums");
};

// --- Browse and load -------------------------------------------------------

MaschineMK3.showsBrowser = function() {
    return this.browsing || Date.now() < this.peek || this.mode === null;
};

MaschineMK3.onTurn = function(steps) {
    if (this.job === "key") {
        const key = steps > 0 ? "pitch_up" : "pitch_down";
        const deck = "[Channel" + this.mainDeck() + "]";
        for (let i = 0; i < Math.abs(steps); i++) {
            engine.setValue(deck, key, 1);
            engine.setValue(deck, key, 0);
        }
    } else if (this.job === "grid") {
        const key = steps > 0 ? "beats_translate_later" : "beats_translate_earlier";
        const deck = "[Channel" + this.mainDeck() + "]";
        for (let i = 0; i < Math.abs(steps); i++) {
            engine.setValue(deck, key, 1);
            engine.setValue(deck, key, 0);
        }
    } else {
        engine.setValue("[Browse]", "move", steps);
        this.peek = Date.now() + 5000;
    }
};

MaschineMK3.pushEncoder = function() {
    if (this.job === "key") {
        const deck = "[Channel" + this.mainDeck() + "]";
        engine.setValue(deck, "reset_key", 1);
        engine.setValue(deck, "reset_key", 0);
    } else if (!this.job) {
        engine.setValue("[Browse]", "enter", 1);
        this.peek = Date.now() + 5000;
    }
};

// Whether deck n plays a track, or is the Groove Box or the Looper.
MaschineMK3.busy = function(n) {
    return engine.getValue("[Channel" + n + "]", "play") > 0 ||
        (n === 3 && engine.getValue(this.GROOVE, "enabled") > 0) ||
        (n === 4 && engine.getValue(this.G, "enabled") > 0);
};

MaschineMK3.load = function(n) {
    if (this.busy(n) && !this.buttons.SHIFT) {
        this.flash = {deck: n, until: Date.now() + 1200};
    } else {
        engine.setValue("[Browse]", "load_deck" + n, 1);
    }
};

// --- The decks' pages ------------------------------------------------------

// The deck a side's pads play: A or B, or C or D while only that one of the
// pair plays a track.
MaschineMK3.sideDeck = function(side) {
    const first = side + 1;
    const second = side + 3;
    const own = second === 3 ? this.GROOVE : this.G;
    const plays = (n) => engine.getValue("[Channel" + n + "]", "play") > 0;
    return !plays(first) && plays(second) && engine.getValue(own, "enabled") <= 0 ? second : first;
};

// The one deck the key shift and the grid work on: the leader while it
// plays, else the loudest playing.
MaschineMK3.mainDeck = function() {
    const playing = [1, 2, 3, 4].filter((n) => engine.getValue("[Channel" + n + "]", "play") > 0 &&
        !(n === 3 && engine.getValue(this.GROOVE, "enabled") > 0) &&
        !(n === 4 && engine.getValue(this.G, "enabled") > 0));
    const weight = (n) => (engine.getValue("[Channel" + n + "]", "sync_leader") > 0 ? 10 : 0) +
        engine.getValue("[Channel" + n + "]", "volume");
    return playing.sort((a, b) => weight(b) - weight(a))[0] || 1;
};

// Pads 1-8 the left deck's cues, 9-16 the right one's; SHIFT: cues 9-16.
MaschineMK3.cue = function(pad) {
    const deck = this.sideDeck(pad >> 3);
    const number = pad % 8 + 1 + (this.buttons.SHIFT ? 8 : 0);
    return {deck: deck, group: "[Channel" + deck + "]", number: number};
};

// Rows of four from the bottom: the left deck's stems, then the right one's.
MaschineMK3.stem = function(pad) {
    if (pad >= 8) {
        return null;
    }
    const deck = this.sideDeck(pad >> 2);
    const count = Math.round(engine.getValue("[Channel" + deck + "]", "stem_count"));
    const n = pad % 4;
    if (n >= count) {
        return {deck: deck, n: n, groups: []};
    }
    // Separated drums are two stems, Kick and HiHat; one pad mutes both.
    const groups = (n === 0 && count === 5 ? [1, 5] : [n + 1])
        .map((s) => "[Channel" + deck + "_Stem" + s + "]");
    const all = Array.from({length: count}, (_, s) => "[Channel" + deck + "_Stem" + (s + 1) + "]");
    return {deck: deck, n: n, groups: groups, all: all};
};

// Muted or soloed at once; kept after a tap, undone after a hold.
MaschineMK3.stemPad = function(pad) {
    const stem = this.stem(pad);
    if (!stem || !stem.groups.length) {
        return;
    }
    const muted = (g) => engine.getValue(g, "mute") > 0;
    const before = stem.all.map(muted);
    let after;
    if (this.buttons.SHIFT) {
        // A second solo of the same stem brings the others back.
        const soloed = stem.all.every((g) => muted(g) === !stem.groups.includes(g));
        after = stem.all.map((g) => !soloed && !stem.groups.includes(g));
    } else {
        const mute = !muted(stem.groups[0]);
        after = stem.all.map((g, i) => stem.groups.includes(g) ? mute : before[i]);
    }
    const write = (states) => stem.all.forEach((g, i) => engine.setValue(g, "mute", states[i] ? 1 : 0));
    write(after);
    const at = Date.now();
    this.holding[pad] = () => {
        if (Date.now() - at > 300) {
            write(before);
        }
    };
};

// A deck's two rows: rolls of 1/8, 1/4, 1/2 and 1 beat, then jump back,
// jump on and reverse.
MaschineMK3.rollPad = function(pad) {
    const deck = this.sideDeck(pad >> 3);
    const group = "[Channel" + deck + "]";
    const n = pad % 8;
    if (n < 4) {
        this.holdOn(pad, group, "beatlooproll_" + this.ROLLS[n] + "_activate");
    } else if (n < 6) {
        const dir = n === 4 ? -1 : 1;
        const other = this.jumping[deck];
        this.jumping[deck] = pad;
        this.holding[pad] = () => {
            if (this.jumping[deck] === pad) {
                delete this.jumping[deck];
            }
        };
        if (engine.getValue(group, "loop_enabled") <= 0) {
            engine.setValue(group, "beatjump", dir * 4);
        } else if (other !== undefined && other !== pad) {
            // Both at once: back to where the loop was set.
            engine.setValue(group, "loop_move", -this.moved[deck - 1]);
            this.moved[deck - 1] = 0;
        } else {
            engine.setValue(group, "loop_move", dir);
            this.moved[deck - 1] += dir;
        }
    } else if (n === 6) {
        this.holdOn(pad, group, "reverseroll");
    }
};

// --- The Groove Box --------------------------------------------------------

MaschineMK3.drumPad = function(pad, velocity) {
    if (this.buttons.SELECT) {
        if (pad < 8) {
            engine.setValue(this.GROOVE, "row_selected", pad + 1);
        }
    } else if (this.buttons.MUTE) {
        if (pad < 8) {
            this.toggle(this.GROOVE, "row" + (pad + 1) + "_mute");
        }
    } else if (this.buttons.ERASE) {
        if (pad < 8) {
            engine.setValue(this.GROOVE, "row_selected", pad + 1);
            engine.setValue(this.GROOVE, "row_clear", 1);
        }
    } else {
        const key = "pad" + (pad + 1);
        engine.setValue(this.GROOVE, key, Math.max(0.05, velocity));
        this.holding[pad] = () => engine.setValue(this.GROOVE, key, 0);
    }
};

// [colour, brightness 0-3] from the Groove Box's own pad colour.
MaschineMK3.drumLight = function(pad) {
    const C = this.C;
    // SELECT held: the eight sounds to pick from, the picked one bright.
    if (this.buttons.SELECT) {
        const row = Math.round(engine.getValue(this.GROOVE, "row_selected")) - 1;
        return pad < 8 ? [this.ROW_COLORS[pad], pad === row ? 3 : 0] : [C.OFF, 0];
    }
    const v = Math.round(engine.getValue(this.GROOVE, "pad" + (pad + 1) + "_color"));
    if (v >= 1 && v <= 8) {
        return [this.ROW_COLORS[v - 1], 3];
    }
    if (v >= 13) {
        return [this.ROW_COLORS[v - 13], 0];
    }
    return {9: [C.WHITE, 3], 10: [C.GREEN, 3], 11: [C.WHITE, 0],
        12: [C.ORANGE, Date.now() % 400 < 200 ? 3 : 0]}[v] || [C.OFF, 0];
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

// --- The instrument --------------------------------------------------------

// The group of the instrument on deck n: a deck's own, or the Session track
// the deck plays. Null without one.
MaschineMK3.instrument = function(n) {
    const slot = {3: 1, 12: 2, 13: 3, 14: 4}[Math.round(engine.getValue("[Channel" + n + "]", "live_input"))];
    const group = slot ? "[Instrument" + slot + "]" : "[SessionDeck" + n + "]";
    return engine.getText(group, "parameter1_name") || (slot && engine.getText(group, "name")) ?
        group : null;
};

MaschineMK3.pickInstrument = function(n) {
    this.instrumentDeck = n;
    this.setMode("instrument");
};

// A button on the instrument's page. Returns whether it was one.
MaschineMK3.instrumentPress = function(name) {
    const g = this.instrument(this.instrumentDeck);
    const what = {TOP1: "scale_mode", TOP2: "chord_mode", CHORDS: "chord_mode",
        TOP3: "arp", NOTE_REPEAT: "arp", TOP4: "show_editor", TOP5: "preset_prev",
        TOP6: "preset_next", ARROW_LEFT: "page", ARROW_RIGHT: "page"}[name];
    if (!what) {
        return false;
    }
    if (!g) {
        return true;
    }
    if (what === "page") {
        const pages = Math.max(1, Math.ceil(this.parameterCount(g) / 8));
        const page = Math.round(engine.getValue(g, "knob_page")) + (name === "ARROW_LEFT" ? -1 : 1);
        engine.setValue(g, "knob_page", Math.max(0, Math.min(pages - 1, page)));
    } else if (what === "chord_mode") {
        engine.setValue(g, what, (Math.round(engine.getValue(g, what)) + 1) % this.CHORD_NAMES.length);
    } else if (what === "preset_prev" || what === "preset_next") {
        engine.setValue(g, what, 1);
    } else {
        this.toggle(g, what);
    }
    return true;
};

MaschineMK3.parameterCount = function(g) {
    let n = 0;
    while (n < 32 && engine.getText(g, "parameter" + (n + 1) + "_name")) {
        n++;
    }
    return n;
};

// --- The eight knobs -------------------------------------------------------

// What knob k (0-7) turns now: {group, key, min, max, name, text, colour},
// or null.
MaschineMK3.knob = function(k) {
    const percent = (v) => Math.round(v * 100) + "%";
    const sides = (v) => Math.abs(v) < 0.005 ? "C" : (v < 0 ? "L " : "R ") + Math.round(Math.abs(v) * 100);
    const make = (group, key, min, max, name, text, colour) =>
        ({group: group, key: key, min: min, max: max, name: name, text: text, colour: colour});
    if (this.mode === "looper") {
        return k < 4 ? make(this.G, "layer" + (k + 1) + "_volume", 0, 1, "Layer " + (k + 1),
            percent, "ffa63d") : null;
    }
    if (this.mode === "drums") {
        const row = Math.round(engine.getValue(this.GROOVE, "row_selected")) - 1;
        const colour = this.HEX[this.ROW_COLORS[row]] || "ffa63d";
        const sound = (key, min, max, name, text) =>
            make(this.GROOVE, "row" + (row + 1) + "_" + key, min, max, name, text, colour);
        return [
            sound("level", 0, 1.5, "Level", percent),
            sound("pitch", -12, 12, "Pitch", (v) => (v > 0 ? "+" : "") + v.toFixed(1) + " st"),
            sound("decay", 0, 1, "Decay", percent),
            sound("tone", -1, 1, "Tone", (v) => (v > 0 ? "+" : "") + Math.round(v * 100)),
            sound("pan", -1, 1, "Pan", sides),
            make(this.GROOVE, "swing", 0, 0.75, "Swing", percent, "ffa63d"),
            make(this.GROOVE, "vary", 0, 1, "Vary", percent, "ffa63d"),
            make(this.GROOVE, "kit", 0, this.KITS.length - 1, "Kit",
                (v) => this.KITS[Math.round(v)] || "", "ffa63d"),
        ][k];
    }
    if (this.mode === "instrument") {
        const g = this.instrument(this.instrumentDeck);
        if (!g) {
            return null;
        }
        const n = Math.round(engine.getValue(g, "knob_page")) * 8 + k + 1;
        const name = engine.getText(g, "parameter" + n + "_name");
        return name ? make(g, "parameter" + n, 0, 1, name, percent,
            this.HEX[this.DECK_COLORS[this.instrumentDeck - 1]]) : null;
    }
    return null;
};

MaschineMK3.onKnobs = function(data) {
    const now = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => data[12 + 2 * k] | (data[13 + 2 * k] << 8));
    const before = this.knobs;
    this.knobs = now;
    if (!before) {
        return;
    }
    for (let k = 0; k < 8; k++) {
        let d = now[k] - before[k];
        d -= Math.round(d / 1000) * 1000;
        const knob = d !== 0 && this.knob(k);
        if (!knob) {
            continue;
        }
        if (knob.key === "kit") {
            this.kitTurn += d;
            const steps = Math.trunc(this.kitTurn / 80);
            if (!steps) {
                continue;
            }
            this.kitTurn -= steps * 80;
            d = steps;
        } else {
            d *= (knob.max - knob.min) / (this.buttons.SHIFT ? 2400 : 600);
        }
        engine.setValue(knob.group, knob.key,
            Math.max(knob.min, Math.min(knob.max, engine.getValue(knob.group, knob.key) + d)));
    }
};

// The names and values of knobs first+1 to first+4, along a screen's foot.
MaschineMK3.foot = function(first) {
    const lines = [];
    for (let i = 0; i < 4; i++) {
        const knob = this.knob(first + i);
        if (knob) {
            const value = engine.getValue(knob.group, knob.key);
            lines.push(["foot", i + 1, knob.name, knob.text(value),
                ((value - knob.min) / (knob.max - knob.min)).toFixed(3), knob.colour,
                this.buttons["TOUCH" + (first + i + 1)] ? 1 : 0]);
        }
    }
    return lines;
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
                this.padDown(pad, value / 4095);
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

MaschineMK3.nudge = function(steps) {
    const key = "layer" + (this.layer + 1) + "_nudge";
    engine.setValue(this.G, key, engine.getValue(this.G, key) + steps);
};

// SHIFT + a pad: the words printed on the MK3. Returns whether the pad had one.
MaschineMK3.shiftPad = function(pad) {
    if (pad < 4) {
        this.holdOn(pad, this.G, pad % 2 === 0 ? "undo" : "redo");
    } else if (pad === 6 || pad === 7) {
        const other = pad === 6 ? 7 : 6;
        if (this.nudging[other] !== undefined) {
            engine.setValue(this.G, "layer" + (this.layer + 1) + "_nudge", 0);
            this.nudging[other] = Infinity;
            this.nudging[pad] = Infinity;
        } else {
            this.nudge(pad === 6 ? -1 : 1);
            this.nudging[pad] = Date.now() + 400;
        }
    } else if (pad === 8) {
        this.holdOn(pad, this.G, "layer" + (this.layer + 1) + "_clear");
    } else {
        return false;
    }
    return true;
};

MaschineMK3.padDown = function(pad, velocity) {
    if (this.mode === "sampler") {
        this.samplerPad(pad);
        return;
    }
    if (this.mode === "cues") {
        const cue = this.cue(pad);
        this.holdOn(pad, cue.group, "hotcue_" + cue.number + "_activate");
    } else if (this.mode === "stems") {
        this.stemPad(pad);
    } else if (this.mode === "rolls") {
        this.rollPad(pad);
    } else if (this.mode === "drums") {
        this.drumPad(pad, velocity);
    }
    if (this.mode !== "looper") {
        return;
    }
    const layer = "layer" + (pad % 4 + 1);
    if (this.buttons.ERASE) {
        if (pad < 8) {
            this.holdOn(pad, this.G, layer + "_clear");
        }
    } else if (this.buttons.SHIFT && this.shiftPad(pad)) {
        return;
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
        this.holdOn(pad, this.G, ["capture", "undo", "redo"][pad - 12]);
    } else {
        engine.setValue(this.G, "input", (Math.round(engine.getValue(this.G, "input")) + 1) % 4);
    }
};

// A button held down while the pad is.
MaschineMK3.holdOn = function(pad, group, key) {
    this.holding[pad] = () => engine.setValue(group, key, 0);
    engine.setValue(group, key, 1);
};

MaschineMK3.padUp = function(pad) {
    delete this.nudging[pad];
    this.release(pad);
};

MaschineMK3.release = function(pad) {
    if (this.holding[pad]) {
        const letGo = this.holding[pad];
        delete this.holding[pad];
        letGo();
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

// [state, colour] by [LooperN],layerK_state.
MaschineMK3.STATES = [["EMPTY", "555555"], ["READY", "ff4a3d"], ["REC", "ff4a3d"],
    ["PLAYING", "34c759"], ["OVERDUB", "ffa63d"]];
MaschineMK3.INPUTS = ["mix", "mic", "aux", "instrument"];

MaschineMK3.looperPage = function() {
    const get = (key) => engine.getValue(this.G, key);
    const input = this.INPUTS[Math.round(get("input"))] || "input";
    const lines = [["head", "LOOPER", "deck D · new loops: " + Math.round(get("length")) +
        " bars · records: " + input, "ffa63d"]];
    const bpm = get("bpm") || 120;
    for (let k = 0; k < 4; k++) {
        const layer = "layer" + (k + 1);
        const state = Math.round(get(layer + "_state"));
        const [name, colour] = this.STATES[state] || this.STATES[0];
        let info = state === this.S.EMPTY ? "" : Math.round(get(layer + "_bars")) + " bars";
        const ms = Math.round(get(layer + "_nudge") / 64 * 60000 / bpm);
        if (info && ms !== 0) {
            info += (ms > 0 ? "  +" : "  ") + ms + " ms";
        }
        if (get(layer + "_mute") > 0) {
            info += "  muted";
        }
        lines.push(["bar", k + 1, name, info, colour, get(layer + "_volume").toFixed(2),
            k === this.layer ? 1 : 0]);
    }
    const undo = Math.round(get("undo_what"));
    lines.push(["text", 226, 13, "ffa63d", undo === 0 ? "Nothing to undo" :
        "UNDO takes back " + (undo > 10 ? "the overdub on layer " + (undo - 10) :
            "the recording on layer " + undo)]);
    return lines;
};

// --- The left screen -------------------------------------------------------

// A key as Open Key and its palette colour; openDJ's list has the tag as it is.
MaschineMK3.openKey = function(key) {
    let m = /^(\d{1,2})([dmAB])$/.exec(key);
    let number = 0;
    let minor = false;
    if (m) {
        number = Number(m[1]);
        minor = m[2] === "m" || m[2] === "A";
        if (m[2] === "A" || m[2] === "B") {
            number = (number + 4) % 12 + 1;
        }
    } else {
        m = /^([A-G])([#b]?)(m|min|maj)?$/.exec(key);
        if (m) {
            minor = m[3] === "m" || m[3] === "min";
            const pitch = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11}[m[1]] +
                (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
            number = (pitch + (minor ? 3 : 0) + 12) * 7 % 12 + 1;
        }
    }
    if (number < 1 || number > 12) {
        return [key, "999999"];
    }
    // openDJ's key wheel, in Camelot order.
    const wheel = ["4fe3c6", "5fe68e", "93e85f", "cde65c", "f1d35e", "f4a960",
        "f2806c", "ef6f9a", "dc72d4", "ad80f4", "7f95f6", "5cc3f0"];
    return [number + (minor ? "m" : "d"), wheel[(number + 6) % 12]];
};

MaschineMK3.browsePage = function() {
    const rows = engine.getText("[Browse]", "rows").split("\n").filter((r) => r);
    const lines = [["buttons", "Back", rows.length ? "Folders" : "Open", "", "", 0, "3d7bff"],
        ["head", "BROWSE", "push: open   left A  right B  up C  down D", "3d7bff"]];
    if (rows.length) {
        for (const row of rows) {
            const [at, title, artist, key, bpm] = row.split("\t");
            const [text, colour] = this.openKey(key || "");
            lines.push(["row", colour, at, text, title, artist, bpm]);
        }
    } else {
        lines.push(["text", 148, 24, "ffffff", engine.getText("[Browse]", "item") || "Library"]);
    }
    return lines;
};

MaschineMK3.pads16 = function(lines, label) {
    for (let pad = 0; pad < 16; pad++) {
        const [text, color] = label(pad);
        if (text) {
            lines.push(["pad", pad + 1, text, this.HEX[color] || color]);
        }
    }
    return lines;
};

MaschineMK3.cuesPage = function() {
    const decks = [0, 1].map((side) => this.LETTERS[this.sideDeck(side) - 1]);
    const lines = [["head", "HOT CUES" + (this.buttons.SHIFT ? " 9-16" : " 1-8"),
        "deck " + decks[1] + " above, " + decks[0] + " below", "3d7bff"]];
    return this.pads16(lines, (pad) => {
        const cue = this.cue(pad);
        if (engine.getValue(cue.group, "hotcue_" + cue.number + "_status") <= 0) {
            return [String(cue.number), "1c1c1c"];
        }
        const slot = cue.number - 9;
        return slot >= 0 ? [this.PARTS[slot], this.PART_COLORS[slot]] :
            [String(cue.number), this.DECK_COLORS[cue.deck - 1]];
    });
};

MaschineMK3.stemColor = function(group) {
    const color = Math.round(engine.getValue(group, "color"));
    return color < 0 ? "999999" : ("00000" + color.toString(16)).slice(-6);
};

MaschineMK3.stemName = function(stem) {
    const count = Math.round(engine.getValue("[Channel" + stem.deck + "]", "stem_count"));
    return stem.n === 0 && count !== 5 ? "Drums" : ["Kick", "Bass", "Instru", "Vocal"][stem.n];
};

MaschineMK3.stemsPage = function() {
    const decks = [0, 1].map((side) => this.sideDeck(side));
    const none = decks.filter((d) => engine.getValue("[Channel" + d + "]", "stem_count") <= 0);
    const lines = [["head", "STEMS", none.length ?
        "no stems on deck " + none.map((d) => this.LETTERS[d - 1]).join(" and ") :
        "SHIFT + pad: solo", "3d7bff"]];
    return this.pads16(lines, (pad) => {
        if (pad >= 8) {
            return ["", 0];
        }
        const stem = this.stem(pad);
        if (!stem.groups.length) {
            return ["-", "1c1c1c"];
        }
        const muted = engine.getValue(stem.groups[0], "mute") > 0;
        const name = this.LETTERS[stem.deck - 1] + " " + this.stemName(stem);
        return muted ? [name + " off", "333333"] : [name, this.stemColor(stem.groups[0])];
    });
};

MaschineMK3.rollsPage = function() {
    const decks = [0, 1].map((side) => this.sideDeck(side));
    const lines = [["head", "ROLLS AND JUMPS", "deck " + this.LETTERS[decks[1] - 1] + " above, " +
        this.LETTERS[decks[0] - 1] + " below", "3d7bff"]];
    return this.pads16(lines, (pad) => {
        const n = pad % 8;
        const loop = engine.getValue("[Channel" + decks[pad >> 3] + "]", "loop_enabled") > 0;
        const text = ["1/8", "1/4", "1/2", "1 beat",
            loop ? "<< loop" : "<< 4", loop ? "loop >>" : "4 >>", "Reverse", ""][n];
        return [text, n < 4 ? 13 : n < 6 ? (loop ? 7 : 9) : 1];
    });
};

MaschineMK3.drumsPage = function() {
    const get = (key) => engine.getValue(this.GROOVE, key);
    const mode = Math.round(get("pad_mode"));
    const row = Math.round(get("row_selected")) - 1;
    const kit = this.KITS[Math.round(get("kit"))] || "";
    const lines = [["head", "GROOVE BOX  " + ["STEPS", "PLAY", "GROOVES"][mode],
        this.SOUNDS[row] + " · " + kit + " kit · groove " + "ABCD"[Math.round(get("groove"))] +
        (get("record") > 0 ? " · REC" : ""), "ffa63d"]];
    const hex = (pad) => {
        const [color, bright] = this.drumLight(pad);
        return color === 0 || bright === 0 ? "333333" : this.HEX[color];
    };
    if (this.buttons.SELECT) {
        return this.pads16(lines, (pad) => pad < 8 ?
            [this.SOUNDS[pad], this.HEX[this.ROW_COLORS[pad]]] : ["", 0]);
    }
    return this.pads16(lines, (pad) => {
        if (mode === 0) {
            return [pad % 4 === 0 ? String(pad / 4 + 1) : "·", hex(pad)];
        }
        if (mode === 1) {
            return pad < 8 ? [this.SOUNDS[pad], get("row" + (pad + 1) + "_mute") > 0 ?
                "333333" : this.HEX[this.ROW_COLORS[pad]]] : ["", 0];
        }
        return [pad < 4 ? "Groove " + "ABCD"[pad] : pad < 8 ? this.KITS[pad - 4] :
            "Ready " + (pad - 7), hex(pad)];
    });
};

MaschineMK3.jobPage = function() {
    const n = this.mainDeck();
    const deck = "[Channel" + n + "]";
    const shift = Math.round(engine.getValue(deck, "pitch") * 10) / 10;
    return [["head", (this.job === "key" ? "KEY SHIFT" : "BEAT GRID") + "  deck " + this.LETTERS[n - 1],
        "turn the encoder", "3d7bff"],
    ["text", 160, 32, "ffffff", this.job === "key" ?
        (shift > 0 ? "+" : "") + shift + " semitones" : "earlier  <  >  later"],
    ["text", 210, 15, "999999", this.job === "key" ? "Push: back to the track's key" : ""]];
};

MaschineMK3.instrumentPage = function() {
    const n = this.instrumentDeck;
    const g = this.instrument(n);
    if (!g) {
        return [["head", "NO INSTRUMENT", "deck " + this.LETTERS[n - 1], "999999"],
            ["text", 130, 18, "ffffff", "Drag one from Jam onto deck " + this.LETTERS[n - 1]],
            ["text", 170, 15, "999999", "A: deck C    B: deck D"]];
    }
    const scale = Math.round(engine.getValue(g, "scale_mode"));
    const chord = Math.round(engine.getValue(g, "chord_mode"));
    const arp = engine.getValue(g, "arp") > 0;
    const colour = this.HEX[this.DECK_COLORS[n - 1]];
    return [["buttons", "Scale " + ["off", "auto", "pick"][scale], "Chord " +
        (this.CHORD_NAMES[chord] || "").toLowerCase(), "Arp " + (arp ? "on" : "off"), "Window",
    (scale ? "1" : "") + (chord ? "2" : "") + (arp ? "3" : "") || 0, colour],
    ["head", engine.getText(g, "name") || "Instrument", "deck " + this.LETTERS[n - 1], colour],
    ["text", 128, 30, "ffffff", engine.getText(g, "preset") || "No preset"]];
};

MaschineMK3.pageText = function() {
    const g = this.instrument(this.instrumentDeck);
    return g ? "page " + (Math.round(engine.getValue(g, "knob_page")) + 1) + " of " +
        Math.max(1, Math.ceil(this.parameterCount(g) / 8)) + " · left and right arrows" : "";
};

// The right screen in live mode; none in DJ mode, where the decks show.
MaschineMK3.rightPage = function() {
    if (!this.isLive()) {
        return [];
    }
    let lines;
    if (this.mode === "drums") {
        lines = this.patternLines();
    } else if (this.mode === "instrument") {
        lines = [["buttons", "Preset <", "Preset >", "", "", 0, "999999"],
            ["head", "PARAMETERS", this.pageText(), this.HEX[this.DECK_COLORS[this.instrumentDeck - 1]]]];
    } else if (this.mode === "looper") {
        lines = [["head", "LOOPER", "deck D", "ffa63d"],
            ["text", 130, 15, "999999", "SHIFT + pad 7, 8: nudge the picked layer"]];
    } else if (this.mode === "sampler") {
        lines = [["head", "SAMPLER", "", "ffa63d"]];
    } else {
        lines = [["head", "LIVE", "", "34c759"]];
    }
    return lines.concat(this.foot(4));
};

// The groove on screen, a lane a sound.
MaschineMK3.patternLines = function() {
    const get = (key) => engine.getValue(this.GROOVE, key);
    const groove = Math.round(get("groove"));
    const picked = Math.round(get("row_selected")) - 1;
    const step = groove === Math.round(get("groove_playing")) ? Math.round(get("position")) : -1;
    const lines = [["head", "GROOVE " + "ABCD"[groove], "", "ffa63d"]];
    for (let row = 0; row < 8; row++) {
        lines.push(["lane", this.SOUNDS[row], this.HEX[this.ROW_COLORS[row]],
            get("pattern" + (groove + 1) + "_row" + (row + 1)), step, row === picked ? 1 : 0,
            get("row" + (row + 1) + "_mute") > 0 ? 1 : 0]);
    }
    return lines;
};

MaschineMK3.page = function() {
    if (this.flash && Date.now() < this.flash.until) {
        const n = this.flash.deck;
        return [["head", "DECK " + this.LETTERS[n - 1] + " IS PLAYING", "", "ff3b30"],
            ["text", 160, 24, "ffffff", "SHIFT + push to load over it"]];
    }
    if (this.job) {
        return this.jobPage();
    }
    if (this.showsBrowser()) {
        return this.browsePage();
    }
    switch (this.mode) {
    case "cues": return this.cuesPage();
    case "stems": return this.stemsPage();
    case "rolls": return this.rollsPage();
    case "drums": return this.drumsPage();
    case "looper": return this.looperPage();
    case "instrument": return this.instrumentPage();
    case "sampler": return [["head", "SAMPLER", "pads 1-16", "ffa63d"],
        ["text", 148, 18, "999999", "REC, then a pad records onto it"]];
    default: return [["head", "LIVE", "", "34c759"],
        ["text", 148, 18, "999999", "G: Groove Box    H: Looper"],
        ["text", 190, 15, "999999", "A, B: the instrument on deck C, D"]];
    }
};

MaschineMK3.screen = function() {
    // Only openDJ with mk3-panel.patch can be written to.
    if (!engine.setText) {
        return;
    }
    // Tabs part the fields, so none may be inside one.
    const join = (lines) => lines.map((l) => l.map((v) => String(v).replace(/[\t\n]/g, " ")).join("\t")).join("\n");
    const live = this.isLive() && !this.job && !this.showsBrowser() &&
        !(this.flash && Date.now() < this.flash.until);
    const page = join(this.page().concat(live ? this.foot(0) : []));
    if (page !== this.written) {
        this.written = page;
        engine.setText("[Panel]", "page", page);
    }
    const right = join(this.rightPage());
    if (right !== this.writtenRight) {
        this.writtenRight = right;
        engine.setText("[Panel]", "right", right);
    }
};

// --- Lights ----------------------------------------------------------------

// [colour, brightness 0-3] of the pad printed pad + 1.
MaschineMK3.light = function(pad) {
    const C = this.C;
    const held = this.pressed[pad] ? 3 : 1;
    if (this.mode === "sampler") {
        return this.samplerLight(pad);
    }
    if (this.mode === "looper") {
        return this.padLight(pad);
    }
    if (this.mode === "drums") {
        return this.drumLight(pad);
    }
    if (this.mode === "cues") {
        const cue = this.cue(pad);
        if (engine.getValue(cue.group, "hotcue_" + cue.number + "_status") <= 0) {
            return [C.OFF, 0];
        }
        return [cue.number > 8 ? this.PART_COLORS[cue.number - 9] : this.DECK_COLORS[cue.deck - 1], held + 1];
    }
    if (this.mode === "stems") {
        const stem = this.stem(pad);
        if (!stem || !stem.groups.length) {
            return [C.OFF, 0];
        }
        const color = [C.RED, C.BLUE, C.VIOLET, C.YELLOW][stem.n];
        return [color, engine.getValue(stem.groups[0], "mute") > 0 ? 0 : 3];
    }
    if (this.mode === "rolls") {
        const n = pad % 8;
        return n === 7 ? [C.OFF, 0] : [n < 4 ? C.VIOLET : n < 6 ? C.CYAN : C.RED, held];
    }
    return [C.OFF, 0];
};

MaschineMK3.lights = function() {
    const C = this.C;
    const L = this.L;
    const ON = this.LIGHT.ON;
    const DIM = this.LIGHT.DIM;
    const out = new Array(62).fill(0);
    const colour = (name, color, bright) => out[L[name]] = color * 4 + bright;
    const lit = (name, on) => out[L[name]] = on ? ON : DIM;
    const drums = engine.getValue(this.GROOVE, "enabled") > 0;
    const looper = engine.getValue(this.G, "enabled") > 0;
    const playing = (ch) => engine.getValue(ch, "play") > 0;
    colour("GROUP_H", C.WHITE, 0);
    colour("GROUP_G", C.WHITE, 0);
    if (drums && playing("[Channel3]")) {
        colour("GROUP_G", C.GREEN, 1);
    }
    if (looper && playing(this.CH)) {
        colour("GROUP_H", C.GREEN, 1);
    }
    if (this.mode === "drums") {
        colour("GROUP_G", C.WHITE, 3);
    } else if (this.mode === "looper") {
        colour("GROUP_H", C.WHITE, 3);
    }
    if (this.refused && Date.now() < this.refused.until) {
        out[this.refused.light] = C.RED * 4 + 3;
    }
    colour("SAMPLING", C.WHITE, this.mode === "sampler" ? 3 : 0);
    if (this.mode === "instrument") {
        colour(this.instrumentDeck === 3 ? "GROUP_A" : "GROUP_B",
            this.DECK_COLORS[this.instrumentDeck - 1], 3);
        const g = this.instrument(this.instrumentDeck);
        lit("PLUGIN", true);
        if (g && !this.showsBrowser()) {
            const on = (key) => engine.getValue(g, key) > 0;
            lit("TOP1", on("scale_mode"));
            lit("TOP2", on("chord_mode"));
            lit("CHORDS", on("chord_mode"));
            lit("TOP3", on("arp"));
            lit("NOTE_REPEAT", on("arp"));
            lit("TOP4", false);
            lit("TOP5", false);
            lit("TOP6", false);
            lit("ARROW_LEFT", false);
            lit("ARROW_RIGHT", false);
        }
    }
    lit("CHANNEL", this.isLive());
    lit("BROWSER", this.showsBrowser());
    lit("EVENTS", this.mode === "cues");
    lit("VARIATION", this.mode === "stems" || this.mode === "rolls");
    if (this.showsBrowser()) {
        lit("TOP1", false);
        lit("TOP2", false);
        lit("ARROW_LEFT", false);
    }
    // The encoder's arrows show the decks: bright while the load would go in.
    ["ENC_LEFT", "ENC_RIGHT", "ENC_UP", "ENC_DOWN"].forEach((name, i) => {
        const flash = this.flash && this.flash.deck === i + 1 && Date.now() < this.flash.until;
        colour(name, this.DECK_COLORS[i], flash ? (Date.now() % 300 < 150 ? 3 : 0) :
            this.busy(i + 1) ? 0 : 2);
    });
    if (this.mode === "sampler") {
        lit("ERASE", this.buttons.ERASE);
        out[L.REC] = this.armed || this.recording !== null ? ON : this.canRecord() ? DIM : this.LIGHT.OFF;
    } else if (this.mode === "looper") {
        lit("ERASE", this.buttons.ERASE);
        lit("PLAY", playing(this.CH));
        lit("STOP", false);
        const state = Math.round(engine.getValue(this.G, "layer" + (this.layer + 1) + "_state"));
        lit("REC", !(state === this.S.EMPTY || state === this.S.PLAYING));
    } else if (this.mode === "drums") {
        lit("ERASE", this.buttons.ERASE);
        lit("MUTE", this.buttons.MUTE);
        lit("SELECT", this.buttons.SELECT);
        lit("PLAY", playing("[Channel3]"));
        lit("STOP", false);
        lit("REC", engine.getValue(this.GROOVE, "record") > 0);
        for (const name in this.DRUM_MODES) {
            lit(name, Math.round(engine.getValue(this.GROOVE, "pad_mode")) === this.DRUM_MODES[name]);
        }
    }
    return out;
};

MaschineMK3.refresh = function() {
    for (const pad in this.nudging) {
        if (this.mode === "looper" && Date.now() >= this.nudging[pad]) {
            this.nudge(Number(pad) === 6 ? -1 : 1);
            this.nudging[pad] = Date.now() + 100;
        }
    }
    // A track loaded on deck C or D takes it back from the Groove Box or Looper.
    if ((this.mode === "looper" && engine.getValue(this.G, "enabled") <= 0) ||
        (this.mode === "drums" && engine.getValue(this.GROOVE, "enabled") <= 0)) {
        this.mode = null;
    }
    // A loop switched off starts the next one unmoved.
    for (let d = 0; d < 4; d++) {
        if (this.moved[d] && engine.getValue("[Channel" + (d + 1) + "]", "loop_enabled") <= 0) {
            this.moved[d] = 0;
        }
    }
    // openDJ ends a recording itself after a minute.
    if (this.recording !== null && engine.getValue(this.sampler(this.recording), "record") <= 0) {
        this.recording = null;
    }
    this.screen();
    const pads = new Array(41).fill(0);
    for (let raw = 0; raw < 16; raw++) {
        const [color, bright] = this.light(this.padNumber(raw));
        pads[25 + raw] = color === 0 ? 0 : color * 4 + bright;
    }
    this.send(0x80, this.lights());
    this.send(0x81, pads);
};

MaschineMK3.send = function(id, data) {
    const key = data.join(",");
    if (key !== this.sent[id]) {
        this.sent[id] = key;
        controller.sendOutputReport(id, data, true);
    }
};
