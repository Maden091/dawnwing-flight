[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# STORMPOST — Mail Run Through the Squall

Pilot a crimson coastal mail biplane ahead of a roaring Atlantic squall wall, dropping parcels onto glowing lighthouse-village rooftops while threading golden tailwind rings and dodging lightning strikes, spinning windmill sails, and coastal gull flocks.

## Play Immediately
Open `game/index.html` in any modern desktop browser (or serve the `game/` directory locally via any static file server). The game is 100% offline with zero external dependencies or CDN links, and launches straight into flight on load.

## Controls
- **Steer:** Move mouse / touch pointer, or press **WASD** / **Arrow Keys**
- **Drop Parcel:** **Space** or **Left Click / Tap**
- **Tailwind Dash:** **Shift** (consumes Boost meter, surges airspeed, pushes back the storm wall)
- **Audio Mute:** **M** (or click the speaker button in the top-right instrument panel; procedural Web Audio activates on your first input)
- **Instant Restart:** **R** (or click the restart button)

## Mechanics & Rhythm Phases
- **Living Storm Wall:** A billowing storm front creeps in from the left. Slowing down or taking hits lets it close in; touching its leading edge scorches your hull. Thread golden mail rings and trigger Tailwind Dash to push the squall back.
- **Rooftop Mail Drops:** Your under-fuselage wooden crate holds up to 3 parcels (reloading automatically or immediately when threading a golden ring). Drop parcels onto glowing cottage roofs to deploy striped silk parachutes, light up village windows, earn combo points, and stamp `+DELIVERED`.
- **Near-Miss Slow-Mo:** Grazing a lightning bolt, spinning windmill blade, or gull flock triggers a crisp slow-motion `CLOSE CALL` bonus and scatters sparks or feathers.
- **Five Rotating Phases (~15s each):**
  1. **Calm Delivery** — Dawn breeze, target roofs, and guiding wind rings.
  2. **Gull Crossing** — Swooping coastal gull flocks across the flight lane.
  3. **Lightning Alley** — Vertical storm-charge telegraphs followed by jagged lightning strikes.
  4. **Tailwind Sprint** — Chained golden speed rings and high-velocity slipstreams.
  5. **Storm Surge** — Darkened skies, driving rain, and an aggressive squall front.
- **Lighthouse Victory & Endless Routes:** Survive to the striped coastal lighthouse to complete Route 1, then fly faster endless routes (`Route 2`, `Route 3`, ...).

## Packaging & Verification
Run with Node 22+:

```bash
MAKEFUN_OUTPUT_DIR=/tmp/stormpost-out node main.ts
```

This validates `game/` (offline refs and caps) and `screenshots/` (three `1280x720` JPEGs under `262144` bytes), copies them to `MAKEFUN_OUTPUT_DIR` (or `/output` by default), and generates canonical `dossier.json` via `vendor/makefun-game.ts`.
