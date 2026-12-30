// The splash screen of the X1 MK3 and Z1 MK2: on the middle screen a sun of two
// turning lattice discs that rises and then keeps turning; on the others,
// pixels flying between the steps of getting started. It stays until a button
// is pressed or something is turned; that press or turn still does its usual
// job. run.sh appends this and splash-art.js last, so it wraps the finished
// scripts.
//
// SPDX-License-Identifier: GPL-2.0-or-later

var NISplash = {};

// The word left and right of each picture; the last one is a picture of text.
NISplash.WORDS = [["PLUG", "UNIT"], ["CLICK", "TWICE"], ["LOAD", "SONG"],
    ["PUSH", "PLAY"], ["NEXT", "DROP"], ["", ""]];
NISplash.NAME = ["Faster Madman", "aka", "dr. Warte:mal"];
// Ticks of 100 ms: each picture stands still, then flies to the next. The
// name, last, stands longer.
NISplash.STILL = 11;
NISplash.STEP = 16;
NISplash.EXTRA = 5;
// How far a knob or fader has to move (of 4095), so that jitter doesn't count.
NISplash.TURNED = 40;
// The sunrise: frames of 1024 bytes, one a tick of 100 ms. These many rise
// once, the others repeat without a seam.
NISplash.FRAMES = 130;
NISplash.RISE = 40;

NISplash.logo = function() {
    var buf = NIScreens.buffer();
    NIArt.logo.forEach(function(row, y) {
        for (var x = 0; x < row.length; x++) {
            if (row[x] === "#") {
                NIScreens.pixel(buf, Math.floor((128 - row.length) / 2) + x,
                    Math.floor((64 - NIArt.logo.length) / 2) + y);
            }
        }
    });
    return buf;
};

// Every picture as the same number of [x, y] pixels, top left to bottom right.
NISplash.pictures = function() {
    if (this.made) {
        return this.made;
    }
    var all = NIArt.icons.map(function(rows) {
        var out = [];
        rows.forEach(function(row, y) {
            for (var x = 0; x < row.length; x++) {
                if (row[x] === "#") {
                    out.push([x, y]);
                }
            }
        });
        return out;
    });
    var name = [];
    this.NAME.forEach(function(word, n) {
        // Centred on the pictures, wider than they are.
        NIScreens.each(24 - word.length * 4, 16 * n, "8x16", word, function(x, y) { name.push([x, y]); });
    });
    name.sort(function(a, b) { return a[1] - b[1] || a[0] - b[0]; });
    all.push(name);
    var most = Math.max.apply(null, all.map(function(p) { return p.length; }));
    this.made = all.map(function(p) {
        var out = [];
        for (var i = 0; i < most; i++) {
            out.push(p[Math.floor(i * p.length / most)]);
        }
        return out;
    });
    return this.made;
};

NISplash.steps = function(ticks) {
    var buf = NIScreens.buffer();
    var pictures = this.pictures();
    var last = pictures.length - 1;
    var round = ticks % (pictures.length * this.STEP + this.EXTRA);
    var step = Math.min(last, Math.floor(round / this.STEP));
    var at = round - step * this.STEP;
    var still = this.STILL + (step === last ? this.EXTRA : 0);
    var from = pictures[step], to = pictures[(step + 1) % pictures.length];
    for (var i = 0; i < from.length; i++) {
        // Every third pixel sets off a tick late.
        var t = Math.max(0, Math.min(1, (at - still + 1 - (i % 3 === 0 ? 1 : 0)) / 5));
        NIScreens.pixel(buf, 40 + Math.round(from[i][0] + (to[i][0] - from[i][0]) * t),
            8 + Math.round(from[i][1] + (to[i][1] - from[i][1]) * t));
    }
    if (at < still) {
        var words = this.WORDS[step];
        NIScreens.text(buf, 40 - NIScreens.width("8x16", words[0]), 24, "8x16", words[0]);
        NIScreens.text(buf, 88, 24, "8x16", words[1]);
    }
    return buf;
};

// openDJ's script engine may lack atob, so decode base64 here.
NISplash.bytes = function() {
    if (!this.decoded) {
        var letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var text = NIArt.sunrise;
        var out = new Uint8Array(this.FRAMES * 1024);
        var bits = 0, held = 0, n = 0;
        for (var i = 0; i < text.length && n < out.length; i++) {
            held = ((held << 6) | letters.indexOf(text[i])) & 0xFFFFFF;
            bits += 6;
            if (bits >= 8) {
                bits -= 8;
                out[n++] = (held >> bits) & 0xFF;
            }
        }
        this.decoded = out;
    }
    return this.decoded;
};

NISplash.sunrise = function(ticks) {
    var n = ticks < this.RISE ? ticks :
        this.RISE + (ticks - this.RISE) % (this.FRAMES - this.RISE);
    var art = this.bytes(), buf = NIScreens.buffer();
    // NIScreens.show lights what is not set in the buffer: a dark sun with
    // light lines.
    for (var i = 0; i < 1024; i++) {
        buf[i] = art[n * 1024 + i];
    }
    return buf;
};

// Whether anything was pressed or turned since the report `before`. Bytes 1 to
// `buttons` hold buttons and encoders; 12-bit knobs follow from byte `knobs`.
NISplash.touched = function(before, now, buttons, knobs) {
    for (var b = 1; b <= buttons; b++) {
        if (before[b] !== now[b]) {
            return true;
        }
    }
    for (var w = knobs; w + 1 < now.length && w + 1 < before.length; w += 2) {
        var a = (before[w] | (before[w + 1] << 8)) & 0x0FFF;
        var z = (now[w] | (now[w + 1] << 8)) & 0x0FFF;
        if (Math.abs(a - z) > this.TURNED) {
            return true;
        }
    }
    return false;
};

// Puts the splash in front of a script's screens until its unit is touched.
NISplash.wrap = function(unit, screens, middle, buttons, knobs, length) {
    var init = unit.init, tick = unit.tick, incoming = unit.incomingData;
    var report = function(data) { return Array.prototype.slice.call(data, 0, length); };

    unit.init = function() {
        this.splash = {ticks: 0, before: null};
        init.apply(this, arguments);
        var now = new Uint8Array(controller.getInputReport(0x01));
        if (now.length >= length - 1) {
            this.splash.before = report([0x01].concat(Array.from(now)));
        }
    };

    unit.tick = function() {
        if (!this.splash) {
            tick.apply(this, arguments);
            return;
        }
        var sun = NISplash.sunrise(this.splash.ticks);
        var frame = NISplash.steps(this.splash.ticks++);
        for (var i = 0; i < screens; i++) {
            NIScreens.show(this.sent, i, i === middle ? sun : frame);
        }
        this.ticks++;
    };

    unit.incomingData = function(data) {
        if (this.splash && data[0] === 0x01 && data.length >= length) {
            if (this.splash.before === null) {
                this.splash.before = report(data);
            } else if (NISplash.touched(this.splash.before, data, buttons, knobs)) {
                this.splash = null;
            }
        }
        return incoming.apply(this, arguments);
    };
};

if (typeof TraktorX1MK3 !== "undefined") {
    NISplash.wrap(TraktorX1MK3, 5, 1, 8, 9, 25);
}
if (typeof TraktorZ1MK2 !== "undefined") {
    NISplash.wrap(TraktorZ1MK2, 3, 1, 2, 3, 35);
}
