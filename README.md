# makefun-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/tehpuxul-tech/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/tehpuxul-tech/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

## Balap Pantura — racing game

A night circuit racer on the north coast of Java. You drive the red
Komodo #7 around the Pantura coastal circuit: 3 laps against three rivals
(Elang, Macan, Garuda), with a lap counter, a speed readout in km/h, a
checkered finish line, boost pads on the straights, and a hairpin through
the kampung. Brake early for the corners, stay on the tarmac — the grass
slows you down — and take the boost pads on the straights.

- **Lap counter top-centre**, position and lap times top-left, speed in
  km/h and boost meter top-right, minimap bottom-left.
- **Feel:** drift through corners with visible skid marks, headlight cones
  in the dark, screen shake on contact, dust when you run wide.
- **Controls:** W A S D / arrows to drive, Space to boost, P to pause,
  M to mute. Mouse: hold to accelerate, steer by holding left/right half.
- **Race:** 3 laps, best lap + total time on the results screen.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080/ in desktop Chrome and play. The game is
plain static files under `game/` — no build step, no network.

## Files

- `main.ts` — the hand-in program (Node 22): copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `game/` — the playable game: `index.html` plus `src/` (config, random,
  track, world, input, render, audio, shots, main). Vanilla JS + canvas,
  no dependencies.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `screenshots/` — 4 real renders of the game's own code (title, mid-race,
  final-lap overtake, results).

---

<sub>Entered on [make.fun](https://make.fun/?ref=3zpa4ve3&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
