
// X1 MK3 displays, appended by run.sh. Reports 0xE0-0xE2 are the top row (left
// effects, deck pair, right effects), 0xE3-0xE4 the deck screens.
//
// SPDX-License-Identifier: GPL-2.0-or-later

TraktorX1MK3.remaining = function(deck) {
    return engine.getValue(deck, "duration") * (1 - engine.getValue(deck, "playposition"));
};

// The mixer mode's screen: the deck's EQ and volume, in knob order.
TraktorX1MK3.mixerRows = function(side) {
    var deck = this.deck(side);
    var eq = "[EqualizerRack1_" + deck + "_Effect1]";
    var rows = ["HIGH", "MID", "LOW"].map(function(name, n) {
        // Lit while the band is in, dotted while its button kills it.
        return [name + " " + "AB"[side], engine.getParameter(eq, "parameter" + (3 - n)),
            !engine.getValue(eq, "button_parameter" + (3 - n)), true];
    });
    rows.push(["VOL " + "AB"[side], engine.getParameter(deck, "volume"), true]);
    return rows;
};

TraktorX1MK3.effectRows = function(side) {
    var unit = this.unit(side);
    var effect = unit.slice(0, -1) + "_Effect";
    var rows = [["Dry/Wet", engine.getParameter(unit, "mix"), engine.getValue(unit, "enabled")]];
    for (var n = 1; n <= 3; n++) {
        rows.push([NIScreens.effectName(effect + n + "]"), engine.getParameter(effect + n + "]", "meta"),
            engine.getValue(effect + n + "]", "enabled")]);
    }
    return rows;
};

TraktorX1MK3.fxScreen = function(side) {
    var frame = Math.floor(this.ticks / 3) % 3 - 1;
    var rows = this.mode === this.MODE_MIXER ? this.mixerRows(side) : this.effectRows(side);
    var self = this;
    var pick = function(k) { return NIScreens.pick(self.knobs[side][k], rows[k][1]); };
    var division = this.division[side];
    if (division && this.ticks < division.until) {
        return NIScreens.titled(NIScreens.effectName(division.group),
            NILights.division(engine.getValue(division.group, "beats")));
    }
    var tempo = this.tempo[side];
    if (tempo && this.ticks < tempo.until) {
        var at = this.tempoKnob(tempo.deck, engine.getParameter(tempo.deck, "rate"));
        return NIScreens.big("TEMPO", this.percent(tempo.deck),
            NIScreens.pick(this.knobs[side][0], at), frame);
    }
    var touched = this.touched[side];
    if (touched && this.ticks < touched.until) {
        var k = touched.k;
        return NIScreens.big(rows[k][0], Math.round(rows[k][1] * 100) + "%", pick(k), frame);
    }
    var buf = NIScreens.buffer();
    for (var r = 0; r < 4; r++) {
        NIScreens.fader(buf, r * 16, rows[r][0], rows[r][1], rows[r][2], pick(r), frame, rows[r][3]);
    }
    return buf;
};

// The tempo change in percent, as openDJ's pitch fader gives it.
TraktorX1MK3.percent = function(deck) {
    var percent = engine.getValue(deck, "rate") * engine.getValue(deck, "rateRange") * 100
        * (engine.getValue(deck, "rate_dir") < 0 ? -1 : 1);
    return (percent > 0.05 ? "+" : "") + (Math.abs(percent) < 0.05 ? 0 : percent).toFixed(1) + "%";
};

// A name for the small font, which has only plain letters.
TraktorX1MK3.plain = function(text) {
    var other = {"æ": "ae", "Æ": "AE", "ø": "o", "Ø": "O", "ß": "ss"};
    return text.replace(/[æÆøØß]/g, function(c) { return other[c]; })
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

// The deck's key in Open Key. openDJ 0.9.8 shares no key text, so it is worked
// out from the key control: 1-12 is C to B major, 13-24 C to B minor.
TraktorX1MK3.key = function(deck) {
    var text = engine.getText(deck, "key");
    var n = Math.round(engine.getValue(deck, "key"));
    if (text || n < 1 || n > 24) {
        return text;
    }
    var minor = n > 12;
    var tonic = (n - 1) % 12;
    return (((tonic + (minor ? 3 : 0)) * 7) % 12 + 1) + (minor ? "m" : "d");
};

TraktorX1MK3.loopText = function(deck) {
    var size = engine.getValue(deck, "beatloop_size");
    // A fraction shows its lower number, with a line over it.
    return size < 1 ? {text: String(Math.round(1 / size)), fraction: true}
        : {text: String(size), fraction: false};
};

TraktorX1MK3.loopIcon = function(buf, x, y, on) {
    NIScreens.box(buf, x + 2, y + 2, 9, 2, on);
    NIScreens.box(buf, x + 2, y + 10, 9, 2, on);
    NIScreens.box(buf, x, y + 4, 2, 6, on);
    NIScreens.box(buf, x + 11, y + 4, 2, 6, on);
    NIScreens.box(buf, x + 5, y, 3, 6, on === 0 ? 1 : 0);
    for (var i = 0; i < 4; i++) {
        NIScreens.box(buf, x + 5 + i, y + i, 1, 7 - 2 * i, on);
    }
};

// Where the track is in its phrase. A build of openDJ that shares its smart
// counter gives the part and the number; otherwise bars to the next 16.
TraktorX1MK3.counter = function(deck) {
    var next = NILights.next(deck);
    if (next && next.beats <= 64) {
        return {number: String(Math.ceil(next.beats / 4)), name: next.name};
    }
    var part = engine.getText(deck, "part");
    if (part) {
        return {number: engine.getText(deck, "part_count"), name: part.toUpperCase()};
    }
    var beat = NILights.beat(deck);
    var bar = Math.floor(Math.max(0, beat) / 4);
    return {number: String(16 - bar % 16), name: "BARS"};
};

TraktorX1MK3.deckScreen = function(side) {
    var deck = this.deck(side);
    var letter = "ABCD"[side + (this.cd ? 2 : 0)];
    var view = this.view[side];
    var looping = engine.getValue(deck, "loop_enabled");
    var blink = looping && this.ticks % 6 >= 4;
    var loop = this.loopText(deck);
    if (view && this.ticks < view.until) {
        if (view.kind === "key") {
            var shift = Math.round(engine.getValue(deck, "pitch"));
            return NIScreens.titled("KEY " + (shift > 0 ? "+" : "") + shift,
                this.key(deck) || "-");
        }
        if (view.kind === "bank") {
            var smart = engine.getValue(deck, "hotcue_page") > 0;
            return NIScreens.titled(smart ? "SMART CUES" : "MY CUES", smart ? "B" : "A");
        }
        var big = NIScreens.titled("LOOP", blink ? "" : loop.text);
        if (looping) {
            this.loopIcon(big, 28, 1, 0);
        }
        if (loop.fraction && !blink) {
            NIScreens.box(big, 64 - loop.text.length * 16, 16, loop.text.length * 32, 2);
        }
        return big;
    }
    var buf = NIScreens.buffer();
    NIScreens.box(buf, 0, 0, 20, 18);
    NIScreens.text(buf, 4, -3, "12x24", letter, 0);
    if (!engine.getValue(deck, "track_loaded")) {
        NIScreens.centre(buf, 76, 24, "8x16", "EMPTY");
        return buf;
    }
    NIScreens.progress(buf, 20, engine.getValue(deck, "playposition"));
    // openDJ shares title and artist only from the builds after 0.9.8.
    NIScreens.text(buf, 26, 5, "8x16", engine.getText(deck, "title").slice(0, 12));
    NIScreens.text(buf, 40, 19, "5x8", this.plain(engine.getText(deck, "artist")).slice(0, 17));
    // The tempo change under the deck letter; from 10% up without the decimal,
    // to stay clear of the artist.
    var percent = this.percent(deck);
    if (percent.length > 5) {
        percent = (parseFloat(percent) > 0 ? "+" : "") + Math.round(parseFloat(percent)) + "%";
    }
    // Tall digits, with a small percent sign to leave the artist room.
    var digits = percent.slice(0, -1);
    NIScreens.text(buf, 0, 16, "8x16", digits);
    NIScreens.text(buf, NIScreens.width("8x16", digits), 21, "5x8", "%");
    // The key under that, a size down when it is three characters.
    var key = this.key(deck).slice(0, 3);
    if (key.length > 2) {
        NIScreens.text(buf, 0, 32, "8x16", key);
    } else {
        NIScreens.text(buf, 0, 29, "12x24", key);
    }
    // A shifted key has the semitones raised beside it, as a power is written.
    var shifted = Math.round(engine.getValue(deck, "pitch"));
    if (shifted) {
        NIScreens.text(buf, 25, 32, "5x8", (shifted > 0 ? "+" : "") + shifted);
    }
    var left = Math.max(0, Math.round(this.remaining(deck)));
    var flux = engine.getValue(deck, "slip_enabled") > 0;
    // A long time gives up its minus to make room for the flux tag.
    NIScreens.text(buf, 0, 50, "8x16", (flux && left >= 600 ? "" : "-")
        + Math.floor(left / 60) + ":" + ("0" + (left % 60)).slice(-2));
    if (flux) {
        NIScreens.box(buf, 43, 53, 23, 9);
        NIScreens.text(buf, 45, 54, "5x8", "FLUX", 0);
    }
    var count = this.counter(deck);
    var number = String(count.number).slice(0, 3);
    // Drawn twice, a pixel apart, for weight.
    for (var dx = 0; dx < 2; dx++) {
        NIScreens.text(buf, 66 - NIScreens.width("16x32", number) + dx, 23, "16x32", number);
    }
    // A loop takes the part's name's place.
    if (looping) {
        NIScreens.box(buf, 68, 28, 60, 21);
        this.loopIcon(buf, 73, 32, 0);
        if (!blink) {
            NIScreens.text(buf, 93, 27, "12x24", loop.text, 0);
            if (loop.fraction) {
                NIScreens.box(buf, 94, 30, loop.text.length * 12 - 2, 1, 0);
            }
        }
    } else {
        NIScreens.text(buf, 68, 28, "12x24", count.name.slice(0, 5));
    }
    var beat = NILights.beat(deck);
    var inBar = Math.floor(((beat % 4) + 4) % 4);
    for (var i = 0; i < 4; i++) {
        NIScreens.frame(buf, 68 + i * 15, 52, 13, 11);
        if (i === inBar) {
            NIScreens.box(buf, 68 + i * 15, 52, 13, 11);
        }
    }
    return buf;
};

// The middle screen: the two decks' waveforms, one bar across, so two decks in
// sync show their beats under each other. The master tempo sits in the gap
// between them, with each deck's beat ticks on its own side of it.
TraktorX1MK3.pairScreen = function() {
    var buf = NIScreens.buffer();
    var mixing = this.mode === this.MODE_MIXER;
    var taken = function(x) { return (x > 39 && x < 86) || (mixing && x < 40); };
    for (var side = 0; side < 2; side++) {
        var deck = this.deck(side);
        var mid = side ? 51 : 12;
        NIScreens.text(buf, 0, mid - 12, "12x24", "ABCD"[side + (this.cd ? 2 : 0)]);
        NIScreens.wave(buf, deck, 14, 114, mid, 11, 7);
        NIScreens.beats(buf, deck, 14, 114, side ? 32 : 27, 5, taken);
        // A hairline along the outer edge: how far the track has got.
        var at = engine.getValue(deck, "track_loaded")
            ? Math.max(0, Math.min(1, engine.getValue(deck, "playposition"))) : 0;
        NIScreens.box(buf, 0, side ? 63 : 0, Math.round(128 * at), 1);
    }
    var bpm = NIScreens.masterBpm();
    NIScreens.centre(buf, 64, 24, "8x16", bpm > 0 ? bpm.toFixed(1) : "-");
    if (mixing) {
        NIScreens.text(buf, 14, 24, "8x16", "MIX");
    }
    return buf;
};

// Ten times a second: redraw what changed.
TraktorX1MK3.tick = function() {
    this.ticks++;
    NIScreens.show(this.sent, 0, this.fxScreen(0));
    NIScreens.show(this.sent, 1, this.pairScreen());
    NIScreens.show(this.sent, 2, this.fxScreen(1));
    NIScreens.show(this.sent, 3, this.deckScreen(0));
    NIScreens.show(this.sent, 4, this.deckScreen(1));
};
