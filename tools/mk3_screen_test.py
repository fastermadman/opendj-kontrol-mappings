#!/usr/bin/env python3
# Draw a test picture on both Maschine MK3 screens. Needs: pip install "og-mk3[screens]"
# SPDX-License-Identifier: GPL-2.0-or-later
from PIL import Image, ImageDraw
from og_mk3.screens import HEIGHT, WIDTH, Screens

screens = Screens()
for display, name in enumerate(("LEFT", "RIGHT")):
    image = Image.new("RGB", (WIDTH, HEIGHT), "black")
    draw = ImageDraw.Draw(image)
    draw.text((20, 30), name, fill="white", font_size=64)
    for n, colour in enumerate(("red", "green", "blue")):
        draw.rectangle((20 + n * 150, 150, 150 + n * 150, 230), fill=colour)
        draw.text((24 + n * 150, 236), colour, fill="white", font_size=24)
    screens.show(display, image)
print("Drawn. Check that each box has the colour written under it.")
screens.close()
