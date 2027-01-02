// The MK3 script against a stand-in openDJ: button, pad and encoder reports
// in, controls, lights and the left screen out.  node --test opendj/test
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

function start(values = {}, texts = {}) {
    const v = {...values};
    const writes = [];
    const reports = {};
    const engine = {
        getValue: (g, k) => v[g + "," + k] || 0,
        setValue: (g, k, x) => { writes.push([g, k, x]); v[g + "," + k] = x; },
        getText: (g, k) => texts[g + "," + k] || "",
        setText: (g, k, x) => { texts[g + "," + k] = x; },
        beginTimer: () => 1,
        stopTimer: () => {},
    };
    const controller = {sendOutputReport: (id, data) => { reports[id] = data; }};
    const source = fs.readFileSync(path.join(__dirname, "../../mappings/Maschine-MK3.js"), "utf8");
    const MK3 = new Function("engine", "controller", source + "\nreturn MaschineMK3;")(engine, controller);
    MK3.init("");
    const report = new Array(42).fill(0);
    report[0] = 1;
    const send = () => MK3.incomingData(report.slice(), 42);
    send();
    const button = (name, down) => {
        const [byte, bit] = MK3.B[name];
        report[byte] = down ? report[byte] | bit : report[byte] & ~bit;
        send();
    };
    // Pads by their printed number; report order has the top row first.
    const pad = (n, down) => {
        const raw = (3 - ((n - 1) >> 2)) * 4 + ((n - 1) & 3);
        const data = new Array(64).fill(0);
        data.splice(0, 4, 2, raw, down ? 0x18 : 0x30, 0);
        MK3.incomingData(data, 64);
    };
    return {
        MK3, v, writes, texts, button, pad,
        tap: (name) => { button(name, true); button(name, false); },
        hit: (n) => { pad(n, true); pad(n, false); },
        turn: (steps) => { report[11] = (report[11] + steps + 16) % 16; send(); },
        knob: (k, by) => {
            const at = 12 + 2 * (k - 1);
            const v = ((report[at] | (report[at + 1] << 8)) + by + 1000) % 1000;
            report[at] = v & 255;
            report[at + 1] = v >> 8;
            send();
        },
        right: () => (texts["[Panel],right"] || "").split("\n").map((l) => l.split("\t")),
        page: () => texts["[Panel],page"].split("\n").map((l) => l.split("\t")),
        light: (name) => reports[0x80][MK3.L[name]],
        padLight: (n) => reports[0x81][25 + (3 - ((n - 1) >> 2)) * 4 + ((n - 1) & 3)],
        wrote: (g, k) => writes.filter((w) => w[0] === g && w[1] === k).map((w) => w[2]),
    };
}

test("the left screen rests on the browser, with keys as Open Key", () => {
    const t = start({}, {"[Browse],rows": "1\tOne\tA\t8A\t124\n0\tTwo\tB\tF#\t126"});
    const rows = t.page().filter((l) => l[0] === "row");
    assert.deepStrictEqual(rows.map((r) => [r[2], r[3], r[4]]), [["1", "1m", "One"], ["0", "7d", "Two"]]);
});

test("the encoder browses, and loads onto a playing deck only with SHIFT", () => {
    const t = start({"[Channel2],play": 1});
    t.turn(1);
    t.turn(-1);
    assert.deepStrictEqual(t.wrote("[Browse]", "move"), [1, -1]);
    t.tap("ENC_LEFT");
    t.tap("ENC_RIGHT");
    assert.deepStrictEqual(t.wrote("[Browse]", "load_deck1"), [1]);
    assert.deepStrictEqual(t.wrote("[Browse]", "load_deck2"), []);
    assert.match(t.page()[0][1], /DECK B IS PLAYING/);
    t.button("SHIFT", true);
    t.tap("ENC_RIGHT");
    assert.deepStrictEqual(t.wrote("[Browse]", "load_deck2"), [1]);
});

test("cue pads: the left deck below, the right above, SHIFT for 9-16", () => {
    const t = start({"[Channel1],hotcue_13_status": 1});
    t.tap("EVENTS");
    t.hit(1);
    t.hit(9);
    assert.deepStrictEqual(t.wrote("[Channel1]", "hotcue_1_activate"), [1, 0]);
    assert.deepStrictEqual(t.wrote("[Channel2]", "hotcue_1_activate"), [1, 0]);
    t.button("SHIFT", true);
    assert.ok(t.padLight(5) > 0);
    assert.ok(t.page().some((l) => l[0] === "pad" && l[1] === "5" && l[2] === "Drop"));
    t.hit(5);
    assert.deepStrictEqual(t.wrote("[Channel1]", "hotcue_13_activate"), [1, 0]);
});

test("stems: a tap keeps the mute, SHIFT solos", () => {
    const t = start({"[Channel1],stem_count": 4});
    t.tap("VARIATION");
    t.hit(4);
    assert.strictEqual(t.v["[Channel1_Stem4],mute"], 1);
    t.button("SHIFT", true);
    t.hit(2);
    assert.deepStrictEqual([1, 2, 3, 4].map((s) => t.v["[Channel1_Stem" + s + "],mute"]), [1, 0, 1, 1]);
    t.hit(2);
    assert.deepStrictEqual([1, 2, 3, 4].map((s) => t.v["[Channel1_Stem" + s + "],mute"]), [0, 0, 0, 0]);
});

test("stems: a held pad lets go", async () => {
    const t = start({"[Channel1],stem_count": 5});
    t.tap("VARIATION");
    t.pad(1, true);
    assert.strictEqual(t.v["[Channel1_Stem5],mute"], 1);
    await new Promise((r) => setTimeout(r, 350));
    t.pad(1, false);
    assert.strictEqual(t.v["[Channel1_Stem1],mute"], 0);
    assert.strictEqual(t.v["[Channel1_Stem5],mute"], 0);
});

test("SHIFT + VARIATION: rolls, jumps, and a loop moves and comes back", () => {
    const t = start();
    t.button("SHIFT", true);
    t.tap("VARIATION");
    t.button("SHIFT", false);
    t.hit(2);
    assert.deepStrictEqual(t.wrote("[Channel1]", "beatlooproll_0.25_activate"), [1, 0]);
    t.hit(6);
    assert.deepStrictEqual(t.wrote("[Channel1]", "beatjump"), [4]);
    t.v["[Channel1],loop_enabled"] = 1;
    t.hit(6);
    t.hit(6);
    t.pad(5, true);
    t.pad(6, true);
    assert.deepStrictEqual(t.wrote("[Channel1]", "loop_move"), [1, 1, -1, -1]);
});

test("SHIFT + TEMPO and the encoder shift the leading deck's key", () => {
    const t = start({"[Channel1],play": 1, "[Channel2],play": 1, "[Channel2],sync_leader": 2});
    t.button("SHIFT", true);
    t.button("TEMPO", true);
    t.turn(1);
    assert.deepStrictEqual(t.wrote("[Channel2]", "pitch_up"), [1, 0]);
    assert.deepStrictEqual(t.wrote("[Browse]", "move"), []);
    assert.match(t.page()[0][1], /KEY SHIFT {2}deck B/);
    t.button("TEMPO", false);
    t.turn(1);
    assert.deepStrictEqual(t.wrote("[Browse]", "move"), [1]);
});

test("group G opens the Groove Box, but not over a playing deck C without SHIFT", () => {
    const t = start({"[Channel3],play": 1});
    t.tap("G");
    assert.deepStrictEqual(t.wrote("[Groove3]", "enabled"), []);
    t.button("SHIFT", true);
    t.tap("G");
    t.button("SHIFT", false);
    assert.deepStrictEqual(t.wrote("[Groove3]", "enabled"), [1]);
    t.tap("PAD_MODE");
    t.hit(3);
    const hits = t.wrote("[Groove3]", "pad3");
    assert.ok(hits[0] > 0.4 && hits[1] === 0);
    t.button("SELECT", true);
    assert.ok(t.page().some((l) => l[2] === "Snare"), "SELECT names the sounds");
    t.hit(2);
    assert.strictEqual(t.v["[Groove3],row_selected"], 2);
    t.button("SELECT", false);
    t.button("MUTE", true);
    t.hit(1);
    assert.strictEqual(t.v["[Groove3],row1_mute"], 1);
    t.tap("STEP");
    assert.strictEqual(t.v["[Groove3],pad_mode"], 0);
    assert.ok(t.page().some((l) => /STEPS/.test(l[1])));
});

test("the Looper still records a layer, and CHANNEL goes back and forth", () => {
    const t = start();
    t.tap("H");
    t.button("REC", true);
    t.button("REC", false);
    assert.deepStrictEqual(t.wrote("[Looper4]", "layer1_tap"), [1, 0]);
    t.tap("CHANNEL");
    assert.strictEqual(t.page()[0][1], "HOT CUES 1-8");
    t.tap("CHANNEL");
    assert.strictEqual(t.page()[0][1], "LOOPER");
});

test("the Groove Box's knobs shape the picked sound, named on both screens", () => {
    const t = start({"[Groove3],row_selected": 2, "[Groove3],row2_level": 1,
        "[Groove3],pattern1_row2": 5});
    assert.strictEqual(t.texts["[Panel],right"] || "", "");
    t.tap("G");
    t.knob(1, -300);
    assert.strictEqual(t.v["[Groove3],row2_level"], 0.25);
    t.knob(5, 150);
    assert.strictEqual(t.v["[Groove3],row2_pan"], 0.5);
    const foot = (page) => page.filter((l) => l[0] === "foot").map((l) => l[2]);
    assert.deepStrictEqual(foot(t.page()), ["Level", "Pitch", "Decay", "Tone"]);
    assert.deepStrictEqual(foot(t.right()), ["Pan", "Swing", "Vary", "Kit"]);
    assert.deepStrictEqual(t.right().find((l) => l[1] === "Snare").slice(3), ["5", "0", "1", "0"]);
    t.tap("EVENTS");
    assert.strictEqual(t.texts["[Panel],right"], "", "DJ mode gives the right screen back");
});

test("A plays deck C's instrument: eight named parameters, pages, scale and chord", () => {
    const names = {"[SessionDeck3],name": "Massive X"};
    for (let n = 1; n <= 12; n++) {
        names["[SessionDeck3],parameter" + n + "_name"] = "P" + n;
    }
    const t = start({"[SessionDeck3],scale_mode": 1}, names);
    t.tap("A");
    t.knob(6, 60);
    assert.ok(Math.abs(t.v["[SessionDeck3],parameter6"] - 0.1) < 1e-9);
    assert.strictEqual(t.right().find((l) => l[0] === "foot" && l[1] === "2")[2], "P6");
    t.tap("ARROW_RIGHT");
    t.tap("ARROW_RIGHT");
    assert.strictEqual(t.v["[SessionDeck3],knob_page"], 1, "twelve parameters are two pages");
    t.knob(1, 60);
    assert.ok(t.v["[SessionDeck3],parameter9"] > 0);
    t.tap("TOP1");
    t.tap("CHORDS");
    t.tap("TOP6");
    assert.strictEqual(t.v["[SessionDeck3],scale_mode"], 0);
    assert.strictEqual(t.v["[SessionDeck3],chord_mode"], 1);
    assert.deepStrictEqual(t.wrote("[SessionDeck3]", "preset_next"), [1]);
});

test("without a Session the deck's own instrument answers, and none says so", () => {
    const t = start({"[Channel4],live_input": 3},
        {"[Instrument1],parameter1_name": "Cutoff", "[Instrument1],name": "Synth"});
    t.tap("A");
    assert.match(t.page()[0][1], /NO INSTRUMENT/);
    t.knob(1, 60);
    t.tap("B");
    t.knob(1, 60);
    assert.deepStrictEqual(t.writes.map((w) => w[0] + w[1]).filter((w) => /parameter/.test(w)),
        ["[Instrument1]parameter1"]);
});
