#!/usr/bin/env python3
"""Draw the splash screen's sunrise and write it into mappings/splash-art.js.

Two black cut-out discs turn against each other over a lit sun that rises from
below. 130 frames of 128x64 at 10 a second: 0-39 rise, 40-129 loop without a
seam. Needs numpy and Pillow.

SPDX-License-Identifier: GPL-2.0-or-later
"""
import base64
import pathlib
import re

import numpy as np
from PIL import Image, ImageDraw

W, H, K = 128, 64, 8        # K: supersampling
SPOKES, R, WIDTH = 14, 64, 1.5


def fork(n):
    """Spokes that split in two, the branches crossing the neighbours'."""
    step = 360 / n
    for i in range(n):
        a = i * step
        yield [(0, a), (.34, a), (1, a - step * .75)]
        yield [(.34, a), (1, a + step * .75)]


def frame(f):
    up = 1 - (1 - min(1, f / 40)) ** 3
    img = Image.new("L", (W * K, H * K), 0)
    d = ImageDraw.Draw(img)
    cx, cy = 64 * K, (64 + (1 - up) * 64) * K
    disc = [cx - R * K, cy - R * K, cx + R * K, cy + R * K]
    d.ellipse(disc, fill=255)
    for turn, mirror in ((f / 90, 1), (-f / 90, -1)):  # one spoke per 90 frames
        for path in fork(SPOKES):
            pts = []
            for rad, ang in path:
                p = np.radians(mirror * ang + turn * 360 / SPOKES)
                pts.append((cx + rad * R * K * np.cos(p), cy + rad * R * K * np.sin(p)))
            d.line(pts, fill=0, width=round(WIDTH * K), joint="curve")
    d.ellipse(disc, outline=255, width=1)
    d.ellipse([cx - 2.5 * K, cy - 2.5 * K, cx + 2.5 * K, cy + 2.5 * K], fill=0)
    return np.array(img.resize((W, H), Image.BOX)) > 135


def main():
    out = bytearray()
    for f in range(130):
        # The screens' layout: byte = x + 128 * page, top pixel in bit 0.
        out += np.packbits(frame(f).reshape(8, 8, 128), axis=1, bitorder="little").tobytes()
    art = pathlib.Path(__file__).parent.parent / "mappings" / "splash-art.js"
    text, found = re.subn(r'sunrise: "[^"]*"', lambda m: 'sunrise: "%s"' % base64.b64encode(out).decode(), art.read_text())
    assert found == 1
    art.write_text(text)


if __name__ == "__main__":
    main()
