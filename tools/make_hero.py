#!/usr/bin/env python3
#!/usr/bin/env python3
"""Write docs/hero.svg, the README's animation: pixels that fly between five
icons and a name.

Icons are pixel versions of Lucide's plug, mouse-pointer-click, music, play and
audio-lines (https://lucide.dev, ISC licence, notice in
mappings/splash-art.js). The letters are Spleen, from mappings/font.js.

SPDX-License-Identifier: GPL-2.0-or-later
"""
import json
import pathlib
import random
import re

STEPS = [("PLUG", "UNIT"), ("CLICK", "TWICE"), ("LOAD", "SONG"), ("PUSH", "PLAY"), ("NEXT", "DROP"), ("", "")]
SIZE, CELL, DOT = 48, 3, 3
W, H, X0, Y0 = 440, 164, 148, 10
# Seconds per picture; the name stands longer.
SECONDS = [1.6] * 5 + [2.1]
LOOP = round(sum(SECONDS), 1)

random.seed(3)
ROOT = pathlib.Path(__file__).parent.parent
FONT = (ROOT / "mappings" / "font.js").read_text()
FONT = dict(re.findall(r'(\d+):"([0-9A-F]+)"', re.search(r'NIFont\["8x16"\] = \{(.*?)\};', FONT).group(1)))


def pixels(word, x0, y0):
    return [(x0 + 8 * c + i, y0 + j) for c, ch in enumerate(word) for j in range(16) for i in range(8)
            if int(FONT[str(ord(ch))][2 * j:2 * j + 2], 16) >> (7 - i) & 1]


def path(word, x, y):
    return "".join(f"M{x + CELL * i} {y + CELL * j}h{CELL}v{CELL}h-{CELL}z" for i, j in pixels(word, 0, 0))
icons = []
ART = (ROOT / "mappings" / "splash-art.js").read_text()
for rows in json.loads(re.search(r"icons: (\[.*?\]\]),", ART).group(1)):
    icons.append([(x, y) for y, r in enumerate(rows) for x, c in enumerate(r) if c == "#"])
icons.append(sorted((p for n, w in enumerate(["Faster Madman", "aka", "dr. Warte:mal"]) for p in pixels(w, 24 - len(w) * 4, 16 * n)), key=lambda p: (p[1], p[0])))
n = max(map(len, icons))
# Same count for every icon: repeat pixels, spread evenly, keeping the order.
icons = [[p[i * len(p) // n] for i in range(n)] for p in icons]

start = [100 * sum(SECONDS[:s]) / LOOP for s in range(len(SECONDS))]
still = [100 * (sec - 0.48) / LOOP for sec in SECONDS]
css, rects = [], []
for i in range(n):
    x, y = icons[0][i]
    frames = []
    for s, icon in enumerate(icons):
        dx, dy = (icon[i][0] - x) * CELL, (icon[i][1] - y) * CELL
        frames.append(f"{start[s]:.2f}%,{start[s] + still[s]:.2f}%{{transform:translate({dx}px,{dy}px)}}")
    frames.append("100%{transform:translate(0,0)}")
    css.append(f"@keyframes p{i}{{{''.join(frames)}}}#p{i}{{animation:p{i} {LOOP:g}s steps(5) {random.uniform(0, 0.18):.2f}s infinite}}")
    rects.append(f'<rect id="p{i}" x="{X0 + x * CELL}" y="{Y0 + y * CELL}" width="{DOT}" height="{DOT}"/>')

words = []
for s, (left, right) in enumerate(STEPS):
    a, b = round(start[s], 2), round(start[s] + still[s], 2)
    if s == 0:
        kf = f"0%,{b:g}%{{opacity:1}}{b + 3:g}%,97%{{opacity:0}}100%{{opacity:1}}"
    else:
        kf = f"0%,{a - 3:g}%{{opacity:0}}{a:g}%,{b:g}%{{opacity:1}}{b + 3:g}%,100%{{opacity:0}}"
    css.append(f"@keyframes w{s}{{{kf}}}#w{s}{{animation:w{s} {LOOP:g}s linear infinite}}")
    ty = Y0 + 16 * CELL
    words.append(f'<g id="w{s}" class="w"><path d="{path(left, X0 - 8 - len(left) * 8 * CELL, ty)}{path(right, X0 + SIZE * CELL + 8, ty)}"/></g>')

style = ("svg{color:#1f2328}rect,path{fill:currentColor}"
         ".w{opacity:0}#w0{opacity:1}" + "".join(css) +
         "@media (prefers-color-scheme:dark){svg{color:#e6edf3}}"
         "@media (prefers-reduced-motion:reduce){rect,.w{animation:none!important}}")
label = "Plug in the unit, double-click Start openDJ, load a song, push play, see the next drop coming. Faster Madman aka dr. Warte:mal"
out = ROOT / "docs" / "hero.svg"
out.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" role="img" aria-label="{label}">\n'
               f"<style>{style}</style>\n" + "\n".join(rects + words) + "\n</svg>\n")
print(n, "pixels;", out.stat().st_size, "bytes")
