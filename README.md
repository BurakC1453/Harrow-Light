# Harrow Light

A small browser game about keeping a lighthouse. You have the chart; the ships don't. Sweep the lamp across the dark, click the ships in danger, and bring everyone home over seven nights.

**[Play online](https://burakc1453.github.io/Harrow-Light/)**

No installation, no build step and no libraries: plain HTML, CSS and JavaScript.

![Title screen, with the four levels and the daily watch](docs/title.jpg)

## Play

Play it [in your browser](https://burakc1453.github.io/Harrow-Light/), or run your own copy:

1. Download or clone this repository.
2. Open `index.html` in a modern browser.

The game needs WebGL, which current browsers have on by default. After one visit the online version also works without a connection, and most browsers can install it like an app. A copy opened from a folder works offline too, with plainer lettering, because the typeface comes from Google Fonts.

## How it works

![A ship lit by the lamp, with its course drawn ahead of it](docs/beam.jpg)

1. **Ships go straight.** Left alone, a ship holds its course, even into a rock.
2. **Your lamp follows the pointer.** A lit ship shows its name and a dotted line for where it is heading. A pink line means it will hit something.
3. **Click a lit ship to turn it.** A thin ring shows which one. A quick click makes the whole turn: it steers round the nearest rocks, points at the harbour and holds that heading.
4. **Or hold it, and let go when the course looks right.** The ship stops turning and runs straight on. Letting go always gives a short burst of speed, once every five seconds for each ship.
5. **Ships run faster on the way in.** With the harbour open ahead, a ship keeps up a quicker pace until it arrives.
6. **Islands block the light.** You can't reach a ship behind one, so turn it before it gets there.
7. **A ringing ship is about to strike.** Pink rings and a bell mean it needs you now.

One click is not a guarantee. Another island may still lie ahead, or a gale may push the ship off its line.

### Controls

| Action | Mouse | Touch | Keyboard |
|---|---|---|---|
| Aim the lamp | Move the pointer | Drag | Left and right arrows, or A and D |
| Turn a ship | Click it, or hold and let go | Tap it, or hold and let go | Light it, then Enter or Y |
| Narrow the beam | Hold the right button | Hold **Narrow** | Hold Space |
| Speed up a quiet spell | **Speed up** | **Speed up** | S |
| Pause | **Pause** | **Pause** | Escape or P |

A narrow beam reaches further and gets through fog, but burns oil. The ring round the lamp shows how much is left. To turn a ship beyond the wide beam, narrow the beam onto it and then click.

## The seven nights

| Night | What's new |
|---|---|
| Monday | Clear water and a few ships |
| Tuesday | More ships; learn the narrow beam |
| Wednesday | Fog, which swallows a wide beam |
| Thursday | Steamers: fast, and slow to turn |
| Friday | False green lights that lure ships onto the rocks |
| Saturday | A gale that pushes ships sideways |
| Sunday | Everything at once, with a failing lamp |

![Friday: a steamer in the beam and a false light on The Widow](docs/false-light.jpg)

At dawn the chart is drawn in daylight with the course of every ship from the night.

![The morning chart, with every ship's course](docs/dawn.jpg)

### Difficulty

Pick a level on the title screen, or on the long watch's own screen. Every night lasts about as long, but more ships come at once. Each level keeps its own week and its own best long watch.

| Level | Ships | On Sunday |
|---|---|---|
| Normal | 1× | 15 |
| Hard | 2× | 29 |
| Impossible | 3× | 43 |
| Nightmare | 4× | 57 |

**Nightmare** plays differently, and comes in two kinds with separate progress: **Hold** and **Switch**.

With **Hold**, the lamp is dark until you hold it lit, and any ship the light touches turns for home by itself, so there is no clicking on ships.

| Nightmare | Mouse | Touch | Keyboard | Oil |
|---|---|---|---|---|
| Wide beam | Hold left | Touch the sea | Hold Enter | Burns as fast as a narrow beam on other levels |
| Narrow beam | Hold right | Hold **Narrow** | Hold Space | Burns twice that |
| Dark | Let go | Lift your finger | Let go | Fills up |

The tank is the same size as on other levels and fills at the same speed, so light only what needs it. If it runs dry the lamp goes out, and you can light it again at any time with whatever has filled so far.

With **Switch**, the lamp stays on or off until you change it: press F, click the mouse wheel, or use the **Lamp off** button. It burns at the same rates, but the tank is half as big again and fills three times as fast. You turn the ships yourself, as on the other levels, but only while the lamp is on.

![Saturday on Nightmare, with fourteen ships at sea and the lamp button on the right](docs/nightmare.jpg)

False lights go out twice as fast on Nightmare: half a second in the beam is enough.

There is also **The long watch**, an endless mode that ends after three wrecks.

### Daily watch

One new night for each calendar day, with the same ships and the same weather for everyone. It plays by Normal rules. In the morning you can copy your result to send to a friend.

### Medals and settings

- **Medals** has 14 to earn. Nights you finished in earlier versions count.
- **Settings** has the volume, softer lightning, and the small oil ring beside the pointer.
- **Speed up**, or the S key, runs the night four times as fast once every ship at sea is on its way. It stops by itself when one needs you.

Progress is saved in your browser only. Nothing is sent anywhere.

## Features

- [x] Seven story nights with two endings
- [x] Endless mode with a best score
- [x] A daily watch, the same for everyone, with a result to share
- [x] 14 medals
- [x] Works offline and can be installed
- [x] Mouse, touch and keyboard controls
- [x] Lighting drawn by a WebGL shader, with fog and island shadows
- [x] All sound made in code, with no recordings
- [x] Every ship starts within reach of the lamp, with at least 9 seconds to turn it if it is bound for a rock
- [ ] Tested on a real phone (so far only at phone size in a desktop browser)

## Project layout

| File | What it does |
|---|---|
| `index.html` | The page and its styles |
| `sim.js` | The rules: map, ships, steering, light, weather. Has no drawing code, so it also runs in Node |
| `game.js` | Screens, input and everything drawn on top of the sea |
| `light.js` | The lighting shader |
| `chart.js` | Draws the nautical chart |
| `sound.js` | Sea, wind, bells and thunder |
| `story.js` | The text of the log and the endings |
| `sw.js`, `manifest.json` | Offline play and installing |
| `icon.svg`, `icon-*.png` | The icon |
| `tests/` | Checks for the rules |

## Tests

The tests need [Node.js](https://nodejs.org) and nothing else.

```sh
node tests/starts.js        # every ship gets a fair start
node tests/straight.js      # ships left alone never turn by themselves
node tests/spin.js 5        # looks for ships that sail in circles
node tests/daily.js         # the daily watch is the same for everyone, and fair
node tests/balance.js 1.6   # how many ships simulated players save each night
```

For `balance.js`, the number is the screen's width divided by its height: try `1.6` for a computer and `0.6` for a phone. Add a number of games and a list of nights to narrow it down, counting from 0: `node tests/balance.js 1.6 10 456` plays the last three nights ten times each. A last number multiplies the ships: `node tests/balance.js 1.6 10 456 3` is Impossible, and `4 hold` or `4 switch` in place of the `3` is Nightmare.
