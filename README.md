[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# Dawnwing

A 2D side-scrolling canvas flight game set across a sunlit alpine-coastal dawn valley. Pilot a nimble prop courier plane through sequential sky rings, chain combos, weave past squall lightning and crosswind gulls for slow-motion near-miss bonuses, and ride dynamic 20-second weather shifts.

## Play

Open `game/index.html` over any local static HTTP server (required for ES modules), or run the packager to inspect the bundled output:

```bash
node main.ts
```

### Controls

- **Steer**: Move mouse / touch drag, or `Arrow Keys` / `WASD`
- **Dash / Boost**: `Space`, `Shift`, or Click / Tap
- **Restart**: `R` or click **Fly Again**
- **Mute Audio**: `M` or click the sound toggle in the top-right HUD

## Core Mechanics

- **Ring Chains & Combos**: Thread consecutive Sky Rings to build a combo multiplier up to `x8`. Passing through triggers layered ring bursts, rising harmonic chimes, and floating score popups.
- **Near-Miss Slow-Mo**: Grazing closely past thunderheads, lightning arcs, or crosswind gulls triggers a crisp slow-motion burst, bonus points, and instant dash recharge.
- **20-Second Dynamic Events**: Every ~20 seconds the valley shifts weather and rhythm:
  - *Dawn Calm* — crisp opening flight corridor with arching star trails
  - *Tailwind Gust* — visible air currents, heightened speed, and rapid ring chains
  - *Starfall Shower* — cascading shooting stars and dense star ribbons
  - *Golden Gates* — high-value sunlit rings awarding triple points
  - *Squall Storm* — brooding indigo-slate sky, telegraphed lightning bolts, driving rain, and heightened multiplier
- **Zero External Assets**: Every gradient, parallax landscape layer, animated prop (spinning windmill, sweeping lighthouse beam, curling chimney smoke, cascading waterfall, drifting hot-air balloons, flapping birds), and sound effect is rendered procedurally offline in HTML5 Canvas and Web Audio.

## Deterministic Preview Modes

Append a query parameter to preview choreographed live frames:

- `?shot=title` — animated title flight
- `?shot=play` — active Golden Gates combo flight
- `?shot=storm` — Squall Storm near-miss action

## Packaging & Verification

`main.ts` validates `game/` and `screenshots/` (JPEG magic bytes and size limits), copies them into `MAKEFUN_OUTPUT_DIR` (default `/output`), builds `dossier.json` via `vendor/makefun-game.ts`, and prints a concise manifest summary.

```bash
MAKEFUN_OUTPUT_DIR=/tmp/flight-verify node main.ts
```

## License

MIT — see [LICENSE](./LICENSE).
