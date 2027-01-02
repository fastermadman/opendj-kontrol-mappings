
// Z1 MK2 displays and the extra buttons, appended by run.sh (after font.js and
// screens.js) to openDJ's own script. Screens 0xE0-0xE2: deck A or C, the
// effects, deck B or D. FX 1-4 pick a Mixer FX and pressed again go back to the
// filter; holding 1 picks Pitch and holding 2 Jet. With a side's FX ON held,
// they set that channel only; FX ON alone still switches the filter effect.
// FX ON: tap to switch, or hold to have the effect only while held.
// FILTER is the Beat FX, on only while held. Held while the Beat FX was already
// switched on in openDJ, it switches every effect off.
//
// SPDX-License-Identifier: GPL-2.0-or-later

TraktorZ1MK2.MIXER_FX = ["Filter", "Space", "Dub Echo", "Noise", "Crush", "Pitch", "Jet"];
// Filter, Space, Dub Echo, Noise, Crush, Pitch, Jet: orange, red, green, blue,
// yellow, purple, light blue.
TraktorZ1MK2.FX_COLOURS = [0x0C, 0x04, 0x1C, 0x2C, 0x14, 0x30, 0x24];
// What holding FX 1 and FX 2 picks, and how long that takes in ticks.
TraktorZ1MK2.HELD_PRESETS = [6, 7];
TraktorZ1MK2.LONG = 5;
TraktorZ1MK2.BEAT_FX = "[EffectRack1_EffectUnit5_Effect1]";
// The six lamps under each side: which one of ours each LED shows, so that
// ours count from the end nearest you.
TraktorZ1MK2.LAMPS = [0, 1, 2, 3, 4, 5];
// The deck switch's light: openDJ leaves this byte dark. Not checked either.
TraktorZ1MK2.SWITCH_LED = 22;

// The lights that say more than openDJ's script does, set just before sending.
TraktorZ1MK2.overlay = function() {
    for (var side = 0; side < 2; side++) {
        var deck = this.deck(side);
        var colour = NILights.deckColour(deck);
        var stems = engine.getValue(deck, "stem_count") > 0;
        // EQ or STEMS: the one in use bright.
        this.leds[side ? 23 : 20] = colour + (this.stems[side] ? 0 : 2);
        this.leds[side ? 24 : 21] = stems ? colour + (this.stems[side] ? 2 : 0) : 0;
        this.leds[32 + side] = colour + (engine.getValue(deck, "pfl") ? 2 : 0);
        var glow = NILights.music(deck);
        for (var i = 0; i < 6; i++) {
            this.leds[34 + 6 * side + i] = glow[this.LAMPS[i]];
        }
    }
    this.leds[this.SWITCH_LED] = NILights.PAIR[this.cd ? 1 : 0] + 2;
    var on = engine.getValue(this.BEAT_FX, "enabled");
    var pulse = NILights.pulse(this.BEAT_FX);
    this.leds[31] = this.WHITE + (pulse === null ? (on ? 2 : 0)
        : on ? (pulse ? 3 : 1) : (pulse ? 1 : 0));
};

// Where the knobs of one side are, from an input report.
TraktorZ1MK2.readKnobs = function(data) {
    var at = function(i) {
        var raw = (data[i] | (data[i + 1] << 8)) & 0x0FFF;
        return raw === 0x7FF ? 0.5 : raw / 4095;
    };
    return [0, 1].map(function(side) {
        var base = side ? 13 : 3;
        return [at(base), at(base + 2), at(base + 4), at(base + 6), at(base + 8)];
    });
};

// The four faders of a side: [label, value].
TraktorZ1MK2.faders = function(side) {
    var deck = this.deck(side);
    var eq = "[EqualizerRack1_" + deck + "_Effect1]";
    if (this.stems[side]) {
        var stem = "[" + deck.slice(1, -1) + "_Stem";
        return [1, 2, 3, 4].map(function(n) {
            return ["STEM " + n, engine.getValue(stem + n + "]", "volume")];
        });
    }
    return [["GAIN", engine.getParameter(deck, "pregain")],
        ["HIGH", engine.getParameter(eq, "parameter3")],
        ["MID", engine.getParameter(eq, "parameter2")],
        ["LOW", engine.getParameter(eq, "parameter1")]];
};

TraktorZ1MK2.preset = function(side) {
    return Math.round(engine.getValue("[QuickEffectRack1_" + this.deck(side) + "]", "loaded_chain_preset"));
};

TraktorZ1MK2.mixerName = function(side) {
    return this.MIXER_FX[this.preset(side) - 1] || "Off";
};

// The filter knob's view: the effect's name and how far it is turned.
TraktorZ1MK2.filterScreen = function(side) {
    var buf = NIScreens.buffer();
    var name = this.mixerName(side);
    NIScreens.centre(buf, 64, 0, name.length <= 8 ? "16x32" : "12x24", name);
    var v = 2 * engine.getParameter("[QuickEffectRack1_" + this.deck(side) + "]", "super1") - 1;
    NIScreens.frame(buf, 2, 32, 124, 10);
    NIScreens.box(buf, 63, 29, 2, 16);
    var n = Math.round(61 * Math.abs(v));
    NIScreens.box(buf, v > 0 ? 64 : 64 - n, 32, n, 10);
    NIScreens.centre(buf, 64, 42, "12x24", this.filterText(side));
    return buf;
};

// A side screen is the deck's waveform; a knob being turned writes its amount
// under it. Stems, and a deck with no track, show the four faders.
TraktorZ1MK2.sideScreen = function(side) {
    var frame = Math.floor(this.ticks / 3) % 3 - 1;
    var touched = this.touched[side];
    var faders = this.faders(side);
    var knobs = this.knobs[side];
    var pick = function(k) { return NIScreens.pick(knobs[k], faders[k][1]); };
    var turned = touched && this.ticks < touched.until ? touched.k : null;
    if (!this.stems[side] && engine.getValue(this.deck(side), "track_loaded")) {
        // The knob or effect by its first letter: G, H, M, L, or F for Filter.
        var amount = turned === null ? null : turned === 4
            ? {name: this.mixerName(side).charAt(0), value: this.filterText(side), pick: null}
            : {name: faders[turned][0].charAt(0),
                value: Math.round(faders[turned][1] * 100) + "%", pick: pick(turned)};
        return this.waveScreen(side, amount, frame);
    }
    if (turned === 4) {
        return this.filterScreen(side);
    }
    if (turned !== null) {
        return NIScreens.big(faders[turned][0] + " " + "ABCD"[side + (this.cd ? 2 : 0)],
            Math.round(faders[turned][1] * 100) + "%", pick(turned), frame);
    }
    var buf = NIScreens.buffer();
    for (var i = 0; i < 4; i++) {
        NIScreens.fader(buf, i * 16, faders[i][0], faders[i][1], true, pick(i), frame,
            !this.stems[side]);
    }
    return buf;
};

// The track's progress, the waveform, then under a hairline the key (a shift
// raised beside it), the time left, and between them the knob being turned,
// else the bars to the next part when one is coming.
TraktorZ1MK2.waveScreen = function(side, amount, frame) {
    var deck = this.deck(side);
    var buf = NIScreens.buffer();
    NIScreens.progress(buf, 0, engine.getValue(deck, "playposition"));
    NIScreens.half(buf, deck, 0, 128, 43, 31, 22, 1);
    NIScreens.beats(buf, deck, 0, 128, 45, 3);
    NIScreens.box(buf, 0, 48, 128, 1);
    var key = NILights.keyText(deck);
    NIScreens.text(buf, 0, 49, "8x16", key);
    var start = NIScreens.width("8x16", key);
    var shift = Math.round(engine.getValue(deck, "pitch"));
    if (shift) {
        var raised = (shift > 0 ? "+" : "") + shift;
        NIScreens.text(buf, start + 1, 50, "5x8", raised);
        start += 1 + NIScreens.width("5x8", raised);
    }
    var left = Math.max(0, Math.round(engine.getValue(deck, "duration")
        * (1 - engine.getValue(deck, "playposition"))));
    var time = "-" + Math.floor(left / 60) + ":" + ("0" + (left % 60)).slice(-2);
    var end = 128 - NIScreens.width("8x16", time);
    NIScreens.text(buf, end, 49, "8x16", time);
    var room = end - start;
    var next = amount ? null : NILights.next(deck);
    var str = "";
    if (amount) {
        str = amount.name + " " + amount.value;
    } else if (next && next.beats <= 64) {
        str = next.name + " " + Math.ceil(next.beats / 4);
    }
    // The arrows that say which way to turn take room left of the amount.
    var arrows = amount && amount.pick !== null ? 11 : 0;
    if (NIScreens.width("8x16", str) + arrows > room - 8) {
        str = str.replace(" ", "");
    }
    var x = start + Math.floor((room - NIScreens.width("8x16", str) + arrows) / 2);
    NIScreens.text(buf, x, 49, "8x16", str);
    if (arrows) {
        NIScreens.chevrons(buf, x - 11, 51 + (amount.pick ? 1 : -1), amount.pick, frame, 1);
    }
    return buf;
};

// The filter knob's amount, signed, "0%" in the middle.
TraktorZ1MK2.filterText = function(side) {
    var v = 2 * engine.getParameter("[QuickEffectRack1_" + this.deck(side) + "]", "super1") - 1;
    var percent = Math.round(Math.abs(v) * 100);
    return (percent === 0 ? "" : v > 0 ? "+" : "-") + percent + "%";
};

// At rest: the master tempo and key, the Mixer FX in use, and under them the
// Beat FX between each deck's tempo change.
TraktorZ1MK2.middleScreen = function() {
    if (this.middle && this.ticks < this.middle.until) {
        return NIScreens.titled(this.middle.title, this.middle.value);
    }
    var buf = NIScreens.buffer();
    var bpm = NIScreens.masterBpm();
    var tempo = bpm > 0 ? bpm.toFixed(1) : "-";
    var master = NIScreens.masterDeck();
    var key = master ? NILights.keyText(master) : "";
    if (key) {
        NIScreens.text(buf, 2, 0, "16x32", tempo);
        NIScreens.text(buf, 126 - NIScreens.width("12x24", key), 4, "12x24", key);
    } else {
        NIScreens.centre(buf, 64, 0, "16x32", tempo);
    }
    // Each deck's key by its letter, the Mixer FX between them.
    var name = this.mixerName(0), other = this.mixerName(1);
    var letters = this.cd ? "CD" : "AB";
    var keys = [0, 1].map(function(side) {
        var deck = TraktorZ1MK2.deck(side);
        return engine.getValue(deck, "track_loaded") ? NILights.keyText(deck) : "";
    });
    var left = letters[0] + " " + keys[0], right = keys[1] + " " + letters[1];
    NIScreens.text(buf, 0, 28, "8x16", left);
    NIScreens.text(buf, 128 - NIScreens.width("8x16", right), 28, "8x16", right);
    var fx = other === name ? name.slice(0, 8) : name.slice(0, 3) + "/" + other.slice(0, 3);
    NIScreens.centre(buf, 64, 32, "5x8", fx);
    var on = engine.getValue(this.BEAT_FX, "enabled");
    NIScreens.box(buf, 0, 44, 128, on ? 20 : 1);
    var ink = on ? 0 : 1;
    var effect = NIScreens.effectName(this.BEAT_FX);
    if (effect.length <= 7) {
        NIScreens.centre(buf, 64, 46, "8x16", effect, ink);
    } else {
        NIScreens.centre(buf, 64, 50, "5x8", effect.slice(0, 12), ink);
    }
    var pitch = [0, 1].map(function(side) {
        var deck = TraktorZ1MK2.deck(side);
        return engine.getValue(deck, "track_loaded") ? NIScreens.percent(deck) : "";
    });
    NIScreens.text(buf, 1, 50, "5x8", pitch[0], ink);
    NIScreens.text(buf, 127 - NIScreens.width("5x8", pitch[1]), 50, "5x8", pitch[1], ink);
    return buf;
};

TraktorZ1MK2.showMiddle = function(title, value) {
    this.middle = {title: title, value: value, until: this.ticks + NIScreens.HOLD};
};

TraktorZ1MK2.showBeatFx = function() {
    var beats = engine.getValue(this.BEAT_FX, "beats");
    var length = beats ? " " + NILights.division(beats) : "";
    var on = engine.getValue(this.BEAT_FX, "enabled");
    this.showMiddle((on ? "BEAT FX" : "BEAT FX OFF") + length, NIScreens.effectName(this.BEAT_FX));
};

// Loads a Mixer FX preset, or the filter if it is already there. sides is the
// channels whose FX ON is held; with none, every deck.
TraktorZ1MK2.pickMixerFx = function(preset, sides) {
    var self = this;
    var looked = sides.length ? sides : [0, 1];
    if (looked.every(function(side) { return self.preset(side) === preset; })) {
        preset = 1;
    }
    var decks = sides.length ? sides.map(function(side) { return self.deck(side); })
        : ["[Channel1]", "[Channel2]", "[Channel3]", "[Channel4]"];
    decks.forEach(function(deck) {
        engine.setValue("[QuickEffectRack1_" + deck + "]", "loaded_chain_preset", preset);
    });
    var title = sides.length === 1 ? "FX DECK " + "ABCD"[sides[0] + (this.cd ? 2 : 0)] : "MIXER FX";
    this.showMiddle(title, this.MIXER_FX[preset - 1]);
    this.lightAll();
};

// FX button n (0-3) going down: 3 and 4 act at once, 1 and 2 on release or,
// held, after LONG ticks.
TraktorZ1MK2.fxDown = function(n) {
    var sides = [];
    for (var side = 0; side < 2; side++) {
        if (this.onHeld[side]) {
            var held = this.onHeld[side];
            if (!held.used) {
                // Used to pick an effect: put ON back as it was.
                engine.setValue(held.effect.group, "enabled", held.effect.was ? 1 : 0);
                held.used = true;
            }
            sides.push(side);
        }
    }
    if (n < this.HELD_PRESETS.length) {
        this.fxHeld[n] = {at: this.ticks, sides: sides};
    } else {
        this.pickMixerFx(n + 2, sides);
    }
};

TraktorZ1MK2.fxUp = function(n) {
    var held = this.fxHeld[n];
    if (held) {
        this.fxHeld[n] = null;
        this.pickMixerFx(n + 2, held.sides);
    }
};

TraktorZ1MK2.allEffectsOff = function() {
    engine.setValue(this.BEAT_FX, "enabled", 0);
    for (var u = 1; u <= 4; u++) {
        for (var e = 1; e <= 3; e++) {
            engine.setValue("[EffectRack1_EffectUnit" + u + "_Effect" + e + "]", "enabled", 0);
        }
        engine.setValue("[QuickEffectRack1_[Channel" + u + "]]", "loaded_chain_preset", 1);
    }
    this.showMiddle("ALL FX", "OFF");
    this.lightAll();
};

TraktorZ1MK2.tick = function() {
    this.ticks++;
    for (var n = 0; n < this.HELD_PRESETS.length; n++) {
        var held = this.fxHeld[n];
        if (held && this.ticks - held.at >= this.LONG) {
            this.fxHeld[n] = null;
            this.pickMixerFx(this.HELD_PRESETS[n], held.sides);
        }
    }
    // Holding it when the Beat FX was already on switches every effect off.
    if (this.filterHeld !== null && this.beatFx.was && this.ticks - this.filterHeld === 6) {
        this.allEffectsOff();
        this.filterHeld = null;
    }
    NIScreens.show(this.sent, 0, this.sideScreen(0));
    NIScreens.show(this.sent, 1, this.middleScreen());
    NIScreens.show(this.sent, 2, this.sideScreen(1));
};

// openDJ's soft takeover remembers where a knob last was for each control. On
// coming back to a deck that memory is old and the control would jump.
TraktorZ1MK2.forgetPickup = function() {
    for (var d = 1; d <= 4; d++) {
        var deck = "[Channel" + d + "]";
        engine.softTakeoverIgnoreNextValue(deck, "pregain");
        engine.softTakeoverIgnoreNextValue(deck, "volume");
        engine.softTakeoverIgnoreNextValue("[QuickEffectRack1_" + deck + "]", "super1");
        for (var p = 1; p <= 3; p++) {
            engine.softTakeoverIgnoreNextValue("[EqualizerRack1_" + deck + "_Effect1]", "parameter" + p);
        }
        for (var s = 1; s <= 4; s++) {
            engine.softTakeoverIgnoreNextValue("[Channel" + d + "_Stem" + s + "]", "volume");
        }
    }
};

(function() {
    var init = TraktorZ1MK2.init;
    var shutdown = TraktorZ1MK2.shutdown;
    var incoming = TraktorZ1MK2.incomingData;
    var lightAll = TraktorZ1MK2.lightAll;
    var send = TraktorZ1MK2.send;

    TraktorZ1MK2.send = function() {
        if (!this.dark) {
            this.overlay();
        }
        var now = this.leds.join();
        if (now !== this.sentLights) {
            this.sentLights = now;
            send.apply(this, arguments);
        }
    };

    TraktorZ1MK2.init = function() {
        this.ticks = 0;
        this.sent = {};
        this.sentLights = null;
        this.dark = false;
        this.touched = [null, null];
        this.middle = null;
        this.filterHeld = null;
        // FX ON and FX 1-2 while they are down.
        this.onHeld = [null, null];
        this.fxHeld = [null, null];
        this.buttons = [0, 0];
        this.knobs = [[], []];
        init.apply(this, arguments);
        engine.softTakeover("[Master]", "headMix", true);
        engine.softTakeover("[Master]", "headGain", true);
        // Start from where the knobs are now.
        var now = new Uint8Array(controller.getInputReport(0x01));
        if (now.length >= 34) {
            var report = [0x01].concat(Array.from(now)).slice(0, 35);
            this.knobs = this.readKnobs(report);
            this.buttons = [report[1], report[2]];
            this.last = report;
        }
        var self = this;
        this.connections = this.connections.concat(NILights.follow());
        this.connections.push(engine.makeConnection(this.BEAT_FX, "enabled", function() { self.lightAll(); }));
        this.timer = engine.beginTimer(100, function() { TraktorZ1MK2.tick(); });
        this.lightTimer = engine.beginTimer(20, function() { TraktorZ1MK2.send(); });
    };

    TraktorZ1MK2.shutdown = function() {
        engine.stopTimer(this.timer);
        engine.stopTimer(this.lightTimer);
        this.dark = true;
        for (var i = 0; i < 3; i++) {
            NIScreens.show(this.sent, i, NIScreens.blank());
        }
        shutdown.apply(this, arguments);
    };

    // Each Mixer FX has its colour; FX ON shows the one in use on its channel.
    TraktorZ1MK2.lightAll = function() {
        lightAll.apply(this, arguments);
        for (var side = 0; side < 2; side++) {
            var group = "[QuickEffectRack1_" + this.deck(side) + "]";
            var preset = Math.round(engine.getValue(group, "loaded_chain_preset"));
            var colour = this.FX_COLOURS[preset - 1] || this.WHITE;
            this.leds[25 + side] = colour + (engine.getValue(group, "enabled") ? 2 : 0);
        }
        // FX 1-4 are bright when either channel uses them; 1 and 2 take the
        // colour of Pitch or Jet while that is on.
        var chosen = [this.preset(0), this.preset(1)];
        for (var n = 0; n < 4; n++) {
            var preset2 = n + 2;
            if (chosen.indexOf(preset2) < 0 && chosen.indexOf(this.HELD_PRESETS[n]) >= 0) {
                preset2 = this.HELD_PRESETS[n];
            }
            this.leds[27 + n] = this.FX_COLOURS[preset2 - 1] + (chosen.indexOf(preset2) >= 0 ? 2 : 0);
        }
        this.send();
    };

    TraktorZ1MK2.incomingData = function(data) {
        if (data[0] !== 0x01 || data.length < 35) {
            return;
        }
        var copy = Array.prototype.slice.call(data, 0, 35);
        var b1 = copy[1], b2 = copy[2];
        var down = function(now, before, mask) { return (now & mask) && !(before & mask); };
        var was = this.buttons;
        this.buttons = [b1, b2];
        // FX ON, FILTER and FX 1-4 are handled here, not by openDJ's script.
        copy[1] &= ~0xE0;
        copy[2] &= ~0x0F;
        var before = {cd: this.cd, stems: this.stems.join()};
        incoming.call(this, copy);

        if (down(b2, was[1], 0x08)) {
            this.filterHeld = this.ticks;
            this.beatFx = NILights.pressEffect(this.BEAT_FX);
            // Momentary: letting go always turns it off.
            this.beatFx.at = 0;
            this.showBeatFx();
        } else if (!(b2 & 0x08) && this.filterHeld !== null) {
            this.filterHeld = null;
            NILights.releaseEffect(this.beatFx);
            this.showBeatFx();
        }
        // FX ON before FX 1-4, so both in one report count as held together.
        for (var on = 0; on < 2; on++) {
            var mask = on ? 0x40 : 0x20;
            if (down(b1, was[0], mask)) {
                this.onHeld[on] = {used: false,
                    effect: NILights.pressEffect("[QuickEffectRack1_" + this.deck(on) + "]")};
            } else if (!(b1 & mask) && this.onHeld[on]) {
                if (!this.onHeld[on].used) {
                    NILights.releaseEffect(this.onHeld[on].effect);
                }
                this.onHeld[on] = null;
            }
        }
        var fx = [[b1, was[0], 0x80], [b2, was[1], 0x01], [b2, was[1], 0x02], [b2, was[1], 0x04]];
        for (var n = 0; n < 4; n++) {
            if (down(fx[n][0], fx[n][1], fx[n][2])) {
                this.fxDown(n);
            } else if (!(fx[n][0] & fx[n][2]) && (fx[n][1] & fx[n][2])) {
                this.fxUp(n);
            }
        }

        // The knobs now move other things: each is picked up where it is.
        if (this.cd !== before.cd || this.stems.join() !== before.stems) {
            this.forgetPickup();
        }

        var knobs = this.readKnobs(copy);
        for (var side = 0; side < 2; side++) {
            for (var k = 0; k < 5; k++) {
                // Past the knob's jitter.
                if (this.knobs[side][k] === undefined || Math.abs(knobs[side][k] - this.knobs[side][k]) > 0.004) {
                    if (this.knobs[side][k] !== undefined) {
                        this.touched[side] = {k: k, until: this.ticks + NIScreens.HOLD};
                    }
                    this.knobs[side][k] = knobs[side][k];
                }
            }
        }
    };
})();
