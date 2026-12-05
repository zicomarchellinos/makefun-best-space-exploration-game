# makefun-best-space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zicomarchellinos/makefun-best-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zicomarchellinos/makefun-best-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Survey** — a space exploration game. Pilot the survey ship *Kestrel* through the Kestrel sector: scan six flagged sites (an ocean world, a desert world, a ringed gas giant, an ice world, a volcanic world and a silent derelict ark), manage fuel and hull, dodge drifting asteroids, grab salvage pods, and bring the data home to Meridian Gate. Fuel and time make every route a decision; the discovery log records everything found.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

No build step, no network requests: `game/` is plain static files (HTML + ES modules + canvas 2D), and `node main.ts` hands the game in by copying `game/` and `screenshots/` to `/output` with a `dossier.json`.

## Controls

- **WASD / arrow keys** — thrust (with real drift)
- **E or hold click** — scan a site in range
- **Click a planet** — set a waypoint the ship steers to
- **P** — pause

## Screenshots

The four frames in `screenshots/` are real renders of the game (`?shot=start|play|scan|end&seed=7`): the title screen, a mid-survey flight, a scan in progress, and the completed survey.

---

<sub>Entered on [make.fun](https://make.fun/?ref=q62cac1f&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
