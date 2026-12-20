[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# DAWNPOST

<!-- make.fun badges -->
[![make.fun](https://img.shields.io/badge/make.fun-entry-f2b840)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-34c46e.svg)](./LICENSE)

**DAWNPOST** is an offline, zero-dependency low-poly 3D alpine bush-plane flight game built with pure HTML5 Canvas 2D 3D projection and procedural Web Audio. Pilot the high-wing bush plane `DP-27` across sunlit dawn valleys, thread glowing golden mail-route rings while managing throttle and fuel, and touch down cleanly on mountain airstrips.

## Highlights

- **Custom Offline Low-Poly 3D Engine**: Zero CDN calls, zero external libraries. Renders an indigo-to-peach dawn sky with sun bloom, faceted clouds, snow-capped mountains, winding turquoise rivers, golden-green patchwork fields, pine forests, glowing alpine villages, drifting striped hot-air balloons, paved runways, and glowing golden approach rings.
- **Chase & Cockpit Views (`C`)**: Fly behind the cream-and-coral `DP-27` bush plane with spinning propeller blur, wingtip trails, and ground shadow, or switch into the pilot's cockpit view framed by windshield struts, sloping coral cowling, and a live wet compass.
- **Full Aviation Instrument Console**: Analog Airspeed, Altimeter, and live Artificial Horizon Attitude dials; crisp digital `SPD`, `ALT`, `HDG`, `FUEL`, and `THROTTLE` bays; `WHEELS` / `WING` / `TAIL` status lamps; floating 3D destination pill; and a circular topographic minimap.
- **3 Alpine Mail Legs & Landing Debrief**: Fly *Kelda Strip*, *Tarnford Crossing*, and *Frosthaven Post*. Touchdowns are graded by sink rate, speed, centerline offset, rings cleared, fuel remaining, and time for a 1–3 star postal rating.

## Controls

| Input | Action |
| --- | --- |
| `W` / `S` or `↑` / `↓` | Pitch nose down / up |
| `A` / `D` or `←` / `→` | Bank / roll left & right |
| `Q` / `E` | Rudder yaw left / right |
| `Shift` / `Ctrl` (or `R` / `F`) | Increase / decrease throttle |
| `C` | Toggle Chase View / Cockpit View |
| `G` | Toggle landing flaps |
| `B` | Wheel brakes on runway |
| `Mouse Drag` | Optional smooth yoke steering |
| `P` / `M` | Pause / Mute synthesized audio |
| `Enter` / `Space` | Launch / Next leg / Refly |

## Running Locally

Open `game/index.html` through any local static server (for ES module loading):

```bash
python3 -m http.server 8080 --directory game
```

To build the make.fun output directory and `dossier.json` (Node 22+):

```bash
MAKEFUN_OUTPUT_DIR=/tmp/dawnpost-out node main.ts
```

## Project Layout

- `game/` — Playable offline static web game (`index.html`, `style.css`, `main.js`, `engine.js`, `math3d.js`, `world.js`, `aircraft.js`, `flight.js`, `renderer.js`, `hud.js`, `audio.js`).
- `screenshots/` — Four 1280×720 renders captured directly from the game's renderer.
- `main.ts` — Root entrypoint staging `game/`, `screenshots/`, and `dossier.json`.
- `vendor/makefun-game.ts` — Official make.fun dossier contract library.
