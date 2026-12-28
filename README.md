# Akhet

Desert puzzle game with real sand. Break clay seals and the sand drains out from under carved pillars; they sink, and the mirrors on top carry the sun down to a falcon in the dark. Sand never goes back up, so think first.

![Akhet](preview.jpg)

Egyptian builders really did lower their heaviest stones by letting sand out from under them.

Play it at https://flwe.nl/akhet/. Every push to `main` publishes it (`.github/workflows/publish.yml`), without `tools/`, `README.md` and `package.json`.

Static files, no build step, no libraries. Run with `npm start` and open http://localhost:3014.

| Part | How it works |
| --- | --- |
| Sand | Up to 1,500 grains of mixed size, position based with friction (`src/sim.js`). Rooms fill until the pile blocks the opening. |
| Pillars | Rest on the grains and sink as these leave. A room marked with three strokes lowers a pillar three marks. |
| Light | Seven rays per beam, traced against rock, sand, pillars and mirrors. Wax melts after a second of it. |
| Tombs | Twelve (`src/levels.js`). Room sizes follow from the marks they should hold. |
| Hints | Every position of every tomb was played out by `tools/solve.mjs`; the game knows the next move from each, or that there is none. |
| Rewind | Plays the last move backwards. No limit. |

## Files

- `src/sim.js` physics and light, no graphics; `src/levels.js` tombs; `src/answers.js` written by the solver
- `src/gfx.js`, `src/shaders.js` renderer: rock, rooms and dunes are baked once per tomb, light spreads through the open rooms every frame
- `src/art.js` inscriptions, falcon, seals, wall paintings, painted as colour and height
- `src/audio.js` synthesised sound and music, `src/main.js` input, rewind, hints, panels

## Tools

- `npm test` solves every tomb with the real physics and rewrites `src/answers.js`. Unchanged tombs come from a cache.
- `node tools/play.mjs` plays every tomb in a browser by touch, with nothing but the hints
- `node tools/peek.mjs 3 0,2 out.png` plays moves and draws a plain picture, `tools/sheet.sh 3:0,2 4:1` several side by side
- `node tools/shot.mjs <dir> 3:0,2 12::390x844` the same in a real browser
- `?dev` in the address exposes `window.A`, `?l=5` opens a tomb

Keys: Z rewind, R restart, H hint, M sound, N next.

Fonts: Rokkitt and Noto Sans Egyptian Hieroglyphs (SIL Open Font License).
