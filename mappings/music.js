// Keys, scales and chords for playing in key with the decks (issue #15). Pure
// logic with no openDJ in it, so VibeStep can use it too. The pads get it once
// an instrument plays from them.
//
// SPDX-License-Identifier: GPL-2.0-or-later
var NIMusic = {};

// Steps in semitones above the root.
NIMusic.SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10],
    dorian: [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
    pentatonic: [0, 3, 5, 7, 10], // minor pentatonic
};

// A key is {root: 0-11 from C, scale: a name above}. openDJ's key control is
// 1-12 for C to B major, 13-24 for C to B minor; null when unknown.
NIMusic.fromOpenDJ = function(n) {
    n = Math.round(n);
    return n < 1 || n > 24 ? null : {root: (n - 1) % 12, scale: n > 12 ? "minor" : "major"};
};

NIMusic.notes = function(key) {
    return NIMusic.SCALES[key.scale].map((s) => (key.root + s) % 12);
};

// The deck that leads is the louder one. `decks`: {key, level} for each deck
// heard. Returns the leading key, its place in `decks`, and the notes (0-11)
// the two loudest share; with fewer than four shared, `apart` is set and the
// leading key counts alone.
NIMusic.follow = function(decks) {
    const heard = decks.map((d, at) => ({key: d.key, level: d.level, at: at}))
        .filter((d) => d.key && d.level > 0).sort((a, b) => b.level - a.level);
    if (!heard.length) {
        return null;
    }
    const lead = heard[0];
    let shared = NIMusic.notes(lead.key);
    let apart = false;
    if (heard[1]) {
        const other = NIMusic.notes(heard[1].key);
        const both = shared.filter((n) => other.includes(n));
        if (both.length >= 4) {
            shared = both;
        } else {
            apart = true;
        }
    }
    return {key: lead.key, deck: lead.at, shared: shared, apart: apart};
};

// The MIDI note of step `step` (0 = the root) of the key; `base` is the
// octave's C, 48 for the one below middle C.
NIMusic.note = function(key, step, base) {
    const scale = NIMusic.SCALES[key.scale];
    const size = scale.length;
    const octave = Math.floor(step / size);
    return (base === undefined ? 48 : base) + key.root + 12 * octave + scale[step - octave * size];
};

// The 16 pads going up the scale, pad 1 the root. `bright` is 2 for a root,
// 1 for a note both decks share, 0 for the rest. With `sharedOnly` the pads
// go up the shared notes alone.
NIMusic.keyboard = function(follow, base, sharedOnly) {
    const key = follow.key;
    const out = [];
    for (let step = 0; out.length < 16; step++) {
        const note = NIMusic.note(key, step, base);
        const shared = follow.shared.includes(note % 12);
        if (sharedOnly && !shared) {
            continue;
        }
        out.push({note: note, bright: note % 12 === key.root ? 2 : shared ? 1 : 0});
    }
    return out;
};

// Shapes are scale steps above the chord's own. Pads 9-16 change the chord
// while held.
NIMusic.CHANGES = ["7th", "9th", "sus", "add9", "6th", "11th", "open", "inversion"];
// Collections: the shape pads 1-8 start with.
NIMusic.COLLECTIONS = [
    {name: "sevenths and ninths", shapes: [[0, 2, 4, 6], [0, 2, 4, 6, 8]]},
    {name: "sus and add9", shapes: [[0, 3, 4], [0, 2, 4, 8]]},
    {name: "wide", shapes: [[0, 4, 9], [0, 4, 6, 9]]},
];

// The MIDI notes of the chord on step `degree` (0-7, 7 is the root an octave
// up) of the key. Chords are built on seven notes, so the pentatonic counts as
// minor. `change` is a name from CHANGES or null.
NIMusic.chord = function(key, degree, collection, change, base) {
    const full = key.scale === "pentatonic" ? {root: key.root, scale: "minor"} : key;
    const shapes = NIMusic.COLLECTIONS[collection || 0].shapes;
    // Ninths on the root and the fourth, where they sit well.
    let shape = shapes[degree % 7 === 0 || degree % 7 === 3 ? 1 : 0].slice();
    const add = (step) => {
        if (!shape.includes(step)) {
            shape.push(step);
        }
    };
    if (change === "7th") {
        add(6);
    } else if (change === "9th") {
        add(6);
        add(8);
    } else if (change === "sus") {
        shape = shape.map((s) => s === 2 ? 3 : s);
    } else if (change === "add9") {
        add(8);
    } else if (change === "6th") {
        shape = shape.filter((s) => s !== 6);
        add(5);
    } else if (change === "11th") {
        add(6);
        add(10);
    }
    let notes = shape.map((s) => NIMusic.note(full, degree + s, base)).sort((a, b) => a - b);
    if (change === "open" && notes.length > 2) {
        notes[1] += 12;
    } else if (change === "inversion") {
        notes[0] += 12;
    }
    return notes.sort((a, b) => a - b);
};

// The inversion of `notes`, up or down an octave, that sits closest to the
// chord before it.
NIMusic.lead = function(notes, last) {
    if (!last || !last.length) {
        return notes;
    }
    const middle = (list) => list.reduce((a, b) => a + b, 0) / list.length;
    let best = notes;
    let turned = notes.slice();
    for (let i = 0; i < notes.length; i++) {
        for (const shift of [-12, 0, 12]) {
            const tried = turned.map((n) => n + shift);
            if (Math.abs(middle(tried) - middle(last)) < Math.abs(middle(best) - middle(last))) {
                best = tried;
            }
        }
        turned = turned.slice(1).concat(turned[0] + 12);
    }
    return best;
};

// SHIFT + pads 13-16: a semitone down or up, an octave down or up.
NIMusic.SHIFTS = [-1, 1, -12, 12];

if (typeof module !== "undefined") {
    module.exports = NIMusic;
}
