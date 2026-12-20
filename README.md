[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/Maden091/dawnwing-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

# DAWNPOST

<!-- make.fun badges -->
[![make.fun](https://img.shields.io/badge/make.fun-entry-f2b840)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-34c46e.svg)](./LICENSE)

**DAWNPOST** is an offline, zero-dependency 3D alpine bush-plane flight game rendered on HiDPI antialiased HTML5 Canvas 2D with Blender-style smooth dawn shading and procedural Web Audio. Pilot the high-wing bush plane `DP-27` across sunlit mountain valleys, choose between safe valley strips and risky hilltop beacon routes using golden holographic ghost-plane previews, cruise at the `BEST 62%` economy throttle notch, and land cleanly on alpine airstrips.

## Highlights

- **Smooth Antialiased 3D Dawn Engine**: Zero CDN calls, zero external dependencies. Renders at `devicePixelRatio` (up to 2×) with per-facet gradient shading, volumetric sunrise bloom, rim-lit snow-capped mountains, layered faceted clouds, golden-olive patchwork fields with borders, winding turquoise river with banks and a multi-arch stone bridge, dense 3-tier pine forests, glowing alpine cottages with chimneys, and striped hot-air balloons.
- **Interactive Route Choice & Golden Ghost Planes (`1` / `2`)**: On approach, the parchment **Choose Your Route** card offers **1 Kelda Strip (`2.8 KM — safe, fuel, +6L`)** or **2 The Light (`1.9 KM — risky, fuel, +9L`)**, previewed in 3D by two banking golden holographic ghost planes with curved dashed trajectory arcs and destination markers.
- **Chase View & First-Person Cockpit WITH Animated Yoke (`C`)**: Fly behind the larger, high-detail `DP-27` bush plane (chamfered fuselage, cabin windows with pilot silhouette, wing panel lines, V-struts, tundra tires, nav lights, spinning prop blur) or switch to cockpit view featuring a live-animated dual-horn control yoke that banks and pitches with input, backlit analog gauges, riveted canopy frame, wet compass, and coral cowling ahead.
- **Full Aviation Avionics & Debrief**: Analog `RPM`, live Artificial Horizon `ATTITUDE`, and `VERT` dials; crisp `SPD`, `ALT`, `HDG`, `FUEL`, and `THROTTLE` (`BEST 62%` eco marker) bays; `WHEELS` / `WING` / `TAIL` LED lamps; top flight-progress strip; circular topographic minimap; and 1–3 star landing debrief.

## Controls

| Input | Action |
| --- | --- |
| `1` / `2` (or click card) | Select Safe (`+6L`) or Risky (`+9L`) mail route |
| `W` / `S` or `↑` / `↓` | Pitch nose down / up (animates cockpit yoke) |
| `A` / `D` or `←` / `→` | Bank / roll left & right (rotates cockpit yoke) |
| `Q` / `E` | Rudder yaw left / right |
| `Shift` / `Ctrl` (or `R` / `F`) | Increase / decrease throttle (`BEST 62%` eco notch) |
| `C` | Toggle Chase View / Cockpit View (with control yoke) |
| `G` / `B` | Toggle landing flaps / wheel brakes on runway |
| `Tab` | Show or hide route decision card |
| `Mouse Drag` | Smooth yoke steering |
| `P` / `M` | Pause / Mute synthesized audio |
| `Enter` / `Space` | Launch / Next leg / Refly |

## Running Locally

Serve `game/` over any local static HTTP server (required for ES modules):

```bash
python3 -m http.server 8080 --directory game
```

Stage the make.fun output directory and verify `dossier.json` (Node 22+):

```bash
MAKEFUN_OUTPUT_DIR=/tmp/dawnpost-v4-out node main.ts
```

## Project Layout

- `game/` — Playable offline static web game (`index.html`, `style.css`, `main.js`, `engine.js`, `math3d.js`, `world.js`, `aircraft.js`, `flight.js`, `renderer.js`, `hud.js`, `audio.js`).
- `screenshots/` — Four 1280×720 HiDPI antialiased renders captured directly from the live game canvas.
- `main.ts` — Root entrypoint staging `game/`, `screenshots/`, and `dossier.json`.
- `vendor/makefun-game.ts` — Official make.fun dossier contract library.
