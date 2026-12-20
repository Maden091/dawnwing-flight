[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# DAWNPOST

<!-- make.fun badges -->
[![make.fun](https://img.shields.io/badge/make.fun-entry-f2b840)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-34c46e.svg)](./LICENSE)

**DAWNPOST** is an alpine bush-plane mail delivery flight game built as a zero-dependency offline web experience on HiDPI antialiased HTML5 Canvas 2D with procedural Web Audio. Fly the cream-and-coral `DP-27` across sunlit mountain valleys, weigh safe valley landings against high-reward hilltop approaches, cruise near the `BEST 62%` throttle economy band, and switch seamlessly between a banking chase camera and a first-person cockpit equipped with a live-animated control yoke.

## What's Inside v4

- **Smooth Antialiased 3D Dawn Visuals**: Renders up to `2×` `devicePixelRatio` with per-facet gradient shading, volumetric sunrise bloom, rim-lit snow peaks, multi-lobe dawn clouds, patchwork farmland with borders, a winding turquoise river crossed by a stone arch bridge, varied 3-tier pine forests, glowing alpine cottages with chimneys, and multi-stripe hot-air balloons.
- **Interactive Route Fork & Golden Ghost Previews (`1` / `2`)**: Choose between **1 Kelda Strip** (`2.8 KM — safe, fuel`, `+6L`) and **2 The Light** (`1.9 KM — risky, fuel`, `+9L`) directly from the parchment route card or keyboard. Two banking golden holographic ghost planes trace curved dashed paths toward both destinations in 3D space.
- **Chase Camera & Cockpit View with Control Yoke (`C`)**: View the detailed chamfered `DP-27` airframe (glazed cabin with pilot silhouette, wing panel ribs, V-struts, tundra tires, nav lights, spinning prop blur) from a close 3/4 chase angle, or drop into the cockpit featuring a dual-horn control yoke that turns with bank and shifts with pitch alongside backlit annunciators, wet compass, riveted canopy pillars, and sloping nose cowling.
- **Avionics Deck & 3-Star Debrief**: Includes analog `RPM`, live Artificial Horizon, and `VERT` dials; digital `SPD`, `ALT`, `HDG`, `FUEL`, and `THROTTLE` (`BEST 62%` economy marker) readouts; `WHEELS` / `WING` / `TAIL` LED lamps; top flight-progress strip; brass-rimmed topographic minimap; and touchdown grading across 3 alpine legs.

## Flight Controls

| Key / Input | Function |
| --- | --- |
| `1` / `2` or click route card | Lock Safe (`+6L`) or Risky (`+9L`) mail route |
| `W` / `S` or `↑` / `↓` | Pitch nose down / up (animates cockpit yoke) |
| `A` / `D` or `←` / `→` | Roll / bank left & right (rotates cockpit yoke) |
| `Q` / `E` | Rudder yaw left / right |
| `Shift` / `Ctrl` or `R` / `F` | Adjust throttle (`BEST 62%` optimal cruise burn) |
| `C` | Switch Chase View / Cockpit View (with control yoke) |
| `G` / `B` | Toggle flaps / apply runway wheel brakes |
| `Tab` | Toggle route choice card visibility |
| `Mouse Drag` | Analog yoke steering |
| `P` / `M` | Pause / Mute synthesized engine & chime audio |
| `Enter` / `Space` | Launch / Advance to next leg / Refly |

## Local Play & Packaging Check

Run a static local server from the entry root to play in any modern browser:

```bash
python3 -m http.server 8080 --directory game
```

Verify offline asset staging and generate `dossier.json` using Node 22+:

```bash
MAKEFUN_OUTPUT_DIR=/tmp/dawnpost-v4-out node main.ts
```

## Directory Overview

- `game/` — Self-contained offline browser game (`index.html`, `style.css`, `main.js`, `engine.js`, `math3d.js`, `world.js`, `aircraft.js`, `flight.js`, `renderer.js`, `hud.js`, `audio.js`).
- `screenshots/` — Four 1280×720 antialiased captures rendered directly from the live canvas.
- `main.ts` — Node entrypoint verifying offline references and emitting `dossier.json`.
- `vendor/makefun-game.ts` — Canonical make.fun dossier contract helper.
