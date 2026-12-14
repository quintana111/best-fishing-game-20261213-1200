# Stillwater — A Day of Fishing

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/quintana111/best-fishing-game-20261213-1200/rank.svg?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/quintana111/best-fishing-game-20261213-1200/reward.svg?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A complete, original fishing game for the make.fun best-fishing-game bounty.
One day on Stillwater Lake, 06:00 to 18:00, played with keyboard and mouse in a
desktop browser. No network, no external assets: all art is drawn on canvas and
all sound is synthesised with WebAudio.

## How to play

- **Cast:** hold **Space** (or the mouse button) to charge the cast, aim with the
  mouse, release to throw the bobber. Further casts reach the Mid-Lake and the
  Deep Drop, where the bigger fish live.
- **Wait:** watch the bobber. A nibble dips it; when it flashes **BITE!**, press
  **Space** or click at once to hook the fish. Too slow and it steals the bait.
- **Fight:** hold **Space** / mouse to reel in, let go to ease the tension.
  Keep the tension meter out of the red (the line snaps) and out of the bottom
  (too much slack and the fish slips off). Steer with **← →** / **A D** to follow
  the fish's runs — following it takes the strain off the line.
- **Shop:** press **B** to open the tackle shop. Spend the day's coins on a
  sturdier rod (longer casts, stronger line), a smoother reel (faster reeling)
  and golden bait (rarer fish, quicker bites). Keys **1 / 2 / 3** buy.
- **P** pauses, **M** mutes.

## What bites

Eight original species, each with its own look, weight and habits. Bluegill and
perch haunt the shallows; carp and bass work the mid-lake at dawn and dusk;
rainbow trout love a clear morning; channel catfish come out at dusk and in the
rain; the golden koi suns itself at noon; and the legendary Old Mossback only
shows when evening rain falls over the deep drop. The sky, the light on the
water and the weather change through the day, and they change what bites.

Catches build a combo multiplier, and every catch is written into the day's
catch log on the right of the screen, with the day's total in coins. At 18:00
the day ends with a summary: catches, losses, biggest fish, best combo and
what the day was worth. The best day is remembered between visits.

## Files

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/main.js` — boot and the fixed-step game loop, screens, shop keys.
- `game/src/world.js` — the rules: cast, bite, fight, catch, day clock, weather, shop, log.
- `game/src/fish.js` — the eight species and what decides a bite.
- `game/src/render.js` — all canvas drawing: sky, water, dock, angler, line, HUD, log, shop.
- `game/src/input.js` — keyboard and pointer input.
- `game/src/audio.js` — WebAudio synth: splashes, bite alarm, reel clicks, fanfares, ambient water.
- `game/src/config.js` — tuning numbers, spots, shop prices, palette.
- `game/src/random.js` — seeded RNG (mulberry32) for repeatable days.
- `game/src/shots.js` — deterministic `?shot=` scenes for screenshots.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with `vendor/makefun-game.ts`.
- `serve.ts` — tiny static server for local play: `node serve.ts`, then
  http://localhost:8080.

## Screenshots

`?shot=start|play|shop|end&seed=1` stages each scene deterministically; see
`shots.json`. The parent captures them at 1280x800 (each ≤ 256 KiB) into
`screenshots/` — the builder had no shell access and could not render them.

## Play locally

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
