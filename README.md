# Traktor Kontrol mappings for openDJ

<p align="center">
  <img src="docs/hero.svg" width="440" height="164" alt="Plug in the unit, double-click Start openDJ, load a song, push play, see the next drop coming">
</p>

Controller scripts for Native Instruments units on
[openDJ](https://github.com/openwave-studio/opendj), macOS. The X1 MK3 and Z1
MK2 also get their screens and under-lights.

![The X1 MK3 and Z1 MK2 screens](docs/screens.png)

*Rendered from the scripts with a made-up beat, not a photo of the units.*

| Unit | What you get | Status |
|---|---|---|
| X1 MK3 | A changed mapping, five screens, button lights, under-lights | Tested on the unit |
| Z1 MK2 | openDJ's mapping plus effects buttons, three screens, lights, under-lights | Tested on the unit |
| X1 MK2 | A new mapping (openDJ ships none), lights and displays | Tested on the unit |
| Z1 (original) | openDJ's own mapping, unchanged | Tested; something odd with filter and cue |

These are young scripts. Read [Testing](#testing) before you use them at a gig. This project is not affiliated with openDJ or Native Instruments.

## Install

You need openDJ in the Applications folder (made with version 0.9.8) and `git`.
Turn on openDJ's **Smart Cues** (Settings > Decks), and keep its defaults of
bank B and 8 cues: the drop countdown and the beat lights rely on them.

Pick one of the two X1 MK3 layouts.

**Eight cue pads** (REV and CUE are cue pads too):

```sh
cd ~ && git clone https://github.com/fastermadman/opendj-kontrol-mappings.git && sh opendj-kontrol-mappings/install-mac.sh
```

**Six cue pads, plus CUE and REV** as printed on the unit:

```sh
cd ~ && git clone https://github.com/fastermadman/opendj-kontrol-mappings.git && sh opendj-kontrol-mappings/install-mac.sh --cue-rev
```

Then quit openDJ and double-click **Start openDJ** in Applications. openDJ itself
is not changed: it is started with a copy of its controller folder that holds
these scripts. To go back, open openDJ the normal way.

To update, or to switch layout, run one of these:

```sh
cd ~/opendj-kontrol-mappings && git pull && sh install-mac.sh
```

```sh
cd ~/opendj-kontrol-mappings && git pull && sh install-mac.sh --cue-rev
```

## Splash screen

When openDJ connects, the X1 MK3 and Z1 MK2 show a turning sunrise on the middle
screen and the steps of getting started on the others, until you press or turn
something on that unit. That press or turn still does its job.

## X1 MK3

MODE switches between **decks A+B** with effects 1+2 and **C+D** with effects
3+4. Double-click MODE for the **mixer** page of the decks shown, and again to
leave it. SHIFT + MODE stays the controller's own MIDI mode.

| Control | Does | With SHIFT |
|---|---|---|
| Top knobs | Dry/wet, then the three effects' amounts | Dry/wet: the deck's tempo. Others: division of an effect that has one, 1/8 to 4 |
| Top buttons | Unit, then the three effects. Tap to switch, hold to have it only while held | Next effect |
| Top knobs and buttons, mixer page | HIGH, MID, LOW, volume. Kill HIGH, MID, LOW, then headphone cue | |
| Browse | Turn to scroll, push to load | Turn to shift key, push to reset it |
| Loop | Turn to halve or double, push for loop on/off | Turn to jump, or move an active loop |
| SYNC held + loop turn | Tempo, in bigger steps with the encoder pushed | |
| SYNC | Sync on/off | Make this deck the leader |
| Arrows above the pads (deck colour) | Nudge | Jump by the loop length |
| PLAY | Play/pause | Tap tempo (sets the track's BPM) |

The pads differ between the two layouts. openDJ's bank A holds hot cues 1-8 and
bank B holds 9-16; the pads follow the bank openDJ shows. SHIFT + a pad clears
it. With six pads, SHIFT + CUE switches the deck between bank A, your
own cues, and bank B, the Smart Cues, and SHIFT + REV turns flux (openDJ's Slip) on
or off. The deck screen names the bank as you switch, and shows FLUX while it is on.

| | Eight cue pads | Six cue pads + CUE and REV |
|---|---|---|
| Four hot cue buttons | Cues 1-4 | Bank A: cues 1-4. Bank B: Start, Intro end, Drop, Break |
| The two buttons below them | Cues 5-6 | Bank A: cues 5-6. Bank B: Drop 2, Outro |
| REV | Cue 7 | Plays backwards while held, in flux. SHIFT: flux on/off |
| CUE | Cue 8 | Cue, as in openDJ. SHIFT: bank A or B |

Smart Cues only fills bank B, so bank A stays yours, for example 5 and 6 as mix
in and mix out. To set a cue, press the pad while it is empty.

### Screens

- **Deck screens:** progress along the top, deck letter, title, artist, key
  (Open Key, with a key shift raised beside it), time left, the tempo change in
  percent under the deck letter, a counter and the four beats of the bar. The counter gives the bars
  to the next drop, break or outro when one is within 16 bars, else the bars to
  the next 16. In a loop it shows the loop's size.
- **Middle screen:** both decks' half waveforms, one bar across, mirrored about
  the middle, with a line along each outer edge for how far the track has got.
  Bass is drawn as dots, mids and highs solid.

SHIFT + the dry/wet knob is a tempo fader over openDJ's tempo range, clockwise
is faster. It picks up: after the knob has done its other job, or the tempo was
moved on screen, turn past the current value to take over. The screen shows the
tempo and which way to turn. Not on the mixer page.

Title and artist need a
[nightly build](https://github.com/openwave-studio/opendj/releases/tag/nightly)
of openDJ; 0.9.8 does not share them with scripts.

### Lights

- Pads take the deck colour, or part colours on bank B (white where the part differs from track to track).
- The loop encoder's light is off until a loop is on, then blinks green.
- PLAY pulses on the beat. SYNC blinks when this deck is out of tempo or beat.
- **Under-lights**, most urgent first: white blink in the last 30 seconds; green
  in a loop; a blink that speeds up from 8 bars before a drop, break or outro,
  solid in the last bar; otherwise the music in the track's key colour.

## Z1 MK2

Knobs, faders, CUE, EQ/STEMS and the deck switch work as in openDJ. Changed:

| Control | Does |
|---|---|
| FX 1 to 4 | Space, Dub Echo, Noise, Crush. Press again to return to the filter |
| Hold FX 1 or FX 2 | Pitch or Jet |
| FX ON held + FX 1 to 4 | Pick the effect for that channel only |
| FX ON | That channel's filter effect: tap to switch, or hold to have it only while held |
| FILTER | Beat FX, only while held. Held while the Beat FX was already switched on in openDJ, it switches every effect off |

- **Side screens:** progress, the deck's waveform (following openDJ's zoom), then key (with a
  key shift raised beside it), the countdown when one is coming, and time left.
  Turn a knob and its first letter and amount (H 45%) take the countdown's
  place. Cutting a band shrinks it in
  the waveform. In STEMS mode, or with no track, you see faders instead.
- **Middle screen:** the master tempo and key, each deck's key, the Mixer FX in
  use, and the Beat FX between each deck's tempo change.
- **Lights:** the under-lights follow the kick and hats in the key colour. They
  respond to the EQ, dim when the fader is down and turn white on clipping.
  Buttons take the deck or effect colour.

## X1 MK2

Decks A and B, effect units 1 and 2.

| Control | Does | With SHIFT |
|---|---|---|
| Effect knobs and buttons | Dry/wet and three effects | Buttons: next effect |
| Assign buttons | Send the unit to a deck | Units 3 and 4 |
| LOAD | Load the selected track | |
| Browse | Turn to scroll, push to enlarge the library | Scroll faster |
| Loop | As on the X1 MK3, also SYNC + turn for tempo | Jump or move the loop |
| Hot cues 1 to 4 | Set or play | Clear |
| FLUX / SYNC / CUE / PLAY | Slip, sync, cue, play | SYNC: leader. CUE: to start |
| Touch strip | Slide to nudge the deck last used | Touch to jump there |

The displays show the loop size and the strip shows the position in the track.

## Testing

As of 30 December 2026 the author has tested the mappings on their own units,
on macOS with openDJ 0.9.8.

- Original Z1: something odd with filter and cue has been seen, not yet pinned
  down.
- Other operating systems and other openDJ versions are not tested.

If something does not work, please open an issue here with the unit, your openDJ
version and what you did.

## Licence and credits

GPL-2.0-or-later, see [LICENSE](LICENSE). Built on
[openDJ](https://github.com/openwave-studio/opendj)'s controller mappings
(GPL-2.0-or-later): the X1 MK3 script is a changed copy of openDJ's, and the Z1
MK2 additions run on top of openDJ's script. openDJ follows the controller
conventions of [Mixxx](https://mixxx.org).

The screen font is [Spleen](https://github.com/fcambus/spleen) by Frederic
Cambus (BSD-2-Clause, notice in `mappings/font.js`; `tools/make_font.py` rebuilds
it). The screens' report layout comes from the
[Encdr](https://github.com/RufusIbiza/Encdr) project (GPL-3.0-or-later; releases
before August 2026 were MIT or Apache-2.0). No Encdr code is included.

The icons in the splash screen and in the animation at the top are from
[Lucide](https://lucide.dev) (ISC, notice in `mappings/splash-art.js`).
`tools/make_sunrise.py` draws the splash sunrise and `tools/make_hero.py` the
animation.

## Maschine MK3 looper (Group H)

openDJ's Looper deck on deck D, played from the pads like a loopstation: pick
the length (pads 9-12), pick a layer (pads 1-4), press REC. It records from the
next bar for that length and plays. REC again overdubs; once more stops
overdubbing. Works with `sh run.sh`
and with `sh opendj/build-mk3.sh`. Not yet tried on the unit.

| Control | Job |
|---|---|
| Group H | Pick the looper (refused while deck D plays a track) |
| Pads 1-4 (bottom) | Pick layer 1-4 (stays bright) |
| REC | On the picked layer: record, then play; again: overdub on or off |
| Pads 5-8 | Mute that layer |
| Pads 9-12 | New loops are 1, 2, 4 or 8 bars (SHIFT + 12: 16) |
| Pads 13-16 | Capture the last bars, undo, redo, input (mix, mic, aux, instrument) |
| ERASE + pad 1-8 | Empty the layer in that column |
| Knobs 1-4 | Level of layer 1-4 |
| PLAY / STOP | Start or stop the loops |
| Groups A-G | Leave the pads; the loops keep playing |

Loops follow the tempo but change pitch with it: openDJ's looper has no key
lock yet.

## Maschine MK3 knobs and instruments

Needs `sh opendj/build-mk3.sh`. Not yet tried on the unit. In live mode the
eight knobs are named, with their values, along the foot of the two screens, and
the right screen gives up the decks. Touching a knob marks its name; SHIFT turns
finer.

| Mode | Knobs |
|---|---|
| Group G, Groove Box | Level, pitch, decay, tone, pan of the picked sound; swing, vary, kit |
| Group A or B, instrument on deck C or D | Eight of its parameters; left and right arrows change the page |
| Group H, Looper | Knobs 1-4: level of layer 1-4 |

For an instrument, drag it from Jam onto the deck first. Buttons above the left
screen switch scale, chord and arpeggiator and open the instrument's window;
the two after them step through presets. CHORDS and NOTE REPEAT also work. The
pads don't play the instrument yet.

## Maschine MK3 sampling (SAMPLING button)

The pads become openDJ's 16 sampler pads. Playing and erasing work with any
openDJ; **recording needs `sh opendj/build-mk3.sh`**. Not yet tried on the unit.

| Control | Job |
|---|---|
| Pad | Play it |
| REC, then a pad | Record onto it; the same pad or REC again stops (60 s at most) |
| SHIFT + REC | Record from the mix, mic, aux or instrument (starts on the mix) |
| ERASE + pad | Empty it |

Recordings are saved as WAV files and stay on their pads in the sample pack
that was chosen when you recorded.

## Maschine MK3 screens (new look)

openDJ's own screen views are fixed, so this needs openDJ built from source with
`opendj/mk3-screens.patch`: a jog over the cover with an overview and phrase
blocks per deck on the left (2 x 2 with three or four), the playing decks' waveforms on the right.
The waveforms are openDJ's own, so they follow its waveform settings. They are drawn
ahead by the measured delay; if they still trail or lead, start with
`OPENDJ_MK3_OFFSET_MS=100` (or `-100`) in front of the command. Quit
openDJ first, then:

    sh opendj/build-mk3.sh
