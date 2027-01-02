"use strict";
const test = require("node:test");
const assert = require("node:assert");
const M = require("../../mappings/music.js");

const C = M.fromOpenDJ(1);
const Am = M.fromOpenDJ(22);
const Fs = M.fromOpenDJ(7);

test("openDJ's key numbers", () => {
    assert.deepStrictEqual(Am, {root: 9, scale: "minor"});
    assert.strictEqual(M.fromOpenDJ(0), null);
});

test("the louder deck leads, and shared notes need at least four", () => {
    const f = M.follow([{key: Am, level: 0.4}, {key: M.fromOpenDJ(8), level: 0.9}]);
    assert.strictEqual(f.deck, 1); // G major
    assert.deepStrictEqual(f.shared, [7, 9, 11, 0, 2, 4]);
    const far = M.follow([{key: C, level: 1}, {key: Fs, level: 0.5}]);
    assert.ok(far.apart);
    assert.strictEqual(far.shared.length, 7);
    assert.strictEqual(M.follow([{key: null, level: 1}]), null);
});

test("pad 1 is the root, and the pads go up the scale", () => {
    const pads = M.keyboard(M.follow([{key: Am, level: 1}]), 48);
    assert.deepStrictEqual(pads.slice(0, 8).map((p) => p.note), [57, 59, 60, 62, 64, 65, 67, 69]);
    assert.deepStrictEqual([pads[0].bright, pads[1].bright], [2, 1]);
});

test("every chord of every collection stays in key", () => {
    for (let n = 1; n <= 24; n++) {
        const key = M.fromOpenDJ(n);
        for (let c = 0; c < M.COLLECTIONS.length; c++) {
            for (let d = 0; d < 8; d++) {
                for (const change of [null, ...M.CHANGES]) {
                    for (const note of M.chord(key, d, c, change)) {
                        assert.ok(M.notes(key).includes(note % 12), [n, c, d, change].join());
                    }
                }
            }
        }
    }
});

test("voice leading picks the closest inversion", () => {
    const first = M.chord(C, 0);
    const next = M.lead(M.chord(C, 4), first);
    const middle = (l) => l.reduce((a, b) => a + b, 0) / l.length;
    assert.ok(Math.abs(middle(next) - middle(first)) <= 3);
    assert.deepStrictEqual(new Set(next.map((n) => n % 12)), new Set(M.chord(C, 4).map((n) => n % 12)));
});
