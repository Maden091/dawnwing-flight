// Procedural alpine valley builder for DAWNPOST v4.
// Constructs dual-route postal legs (Safe valley strips +6L vs Risky hilltop beacons +9L),
// patchwork agricultural fields, winding glacial river with gravel banks and a stone arch bridge,
// multi-tier pine woods, glowing alpine cottages with chimneys, snow-capped dawn peaks,
// layered cumulus ribbons, and drifting striped hot-air balloons.

import { clamp, lerp, smoothstep, hash2, norm3, cross3, sub3 } from './math3d.js';

export const WATER_Y = 0;

function makeLegPalette(skyTop, skyMid, skyWarm, skyHorizon, sunCore, fog, mtnRock, mtnLit, mtnSnow) {
  return { skyTop, skyMid, skyWarm, skyHorizon, sunCore, fog, mtnRock, mtnLit, mtnSnow };
}

export const LEGS = [
  {
    id: 1,
    code: 'KELDA',
    name: 'KELDA STRIP',
    subtitle: 'LEG 1 — MAIL TO KELDA STRIP',
    timeLimit: 185,
    fuelStart: 8.6,
    bridgeZ: 420,
    village: { x: 140, z: 620 },
    sunDir: norm3({ x: 0.56, y: 0.18, z: 0.81 }),
    start: { x: -45, y: 245, z: -720, yaw: 0.16, pitch: -0.02, roll: 0.14, speed: 42.2 },
    palette: makeLegPalette(
      '#161b48', '#583d8e', '#df6b8e', '#ffbe78', '#fff8dc',
      [238, 152, 158], [92, 62, 134], [188, 98, 136], [255, 236, 240]
    ),
    routes: [
      {
        id: 1,
        code: 'KELDA',
        name: 'KELDA STRIP',
        distanceLabel: '2.8 KM',
        riskLabel: 'safe, fuel',
        fuelBonus: 6,
        icon: 'plane',
        runway: { x: -240, z: 1180, yaw: -0.06, length: 680, width: 66, y: 14 },
        rings: [
          { x: -170, y: 185, z: -60, radius: 52 },
          { x: -215, y: 120, z: 460, radius: 48 },
          { x: -232, y: 66, z: 810, radius: 44 },
        ],
      },
      {
        id: 2,
        code: 'LIGHT',
        name: 'THE LIGHT',
        distanceLabel: '1.9 KM',
        riskLabel: 'risky, fuel',
        fuelBonus: 9,
        icon: 'mountain',
        runway: { x: 430, z: 980, yaw: 0.18, length: 520, width: 48, y: 58 },
        rings: [
          { x: 185, y: 196, z: 80, radius: 48 },
          { x: 335, y: 144, z: 490, radius: 44 },
          { x: 400, y: 108, z: 720, radius: 40 },
        ],
      },
    ],
  },
  {
    id: 2,
    code: 'KELDA',
    name: 'KELDA STRIP',
    subtitle: 'LEG 2 — MAIL TO KELDA STRIP',
    timeLimit: 170,
    fuelStart: 8.2,
    bridgeZ: 400,
    village: { x: 145, z: 610 },
    sunDir: norm3({ x: 0.62, y: 0.16, z: 0.77 }),
    start: { x: -35, y: 268, z: -690, yaw: 0.18, pitch: -0.02, roll: 0.16, speed: 42.4 },
    palette: makeLegPalette(
      '#131742', '#5c3c8e', '#e46888', '#ffbc72', '#fff6d4',
      [240, 148, 152], [88, 58, 132], [194, 96, 134], [255, 234, 238]
    ),
    routes: [
      {
        id: 1,
        code: 'KELDA',
        name: 'KELDA STRIP',
        distanceLabel: '2.8 KM',
        riskLabel: 'safe, fuel',
        fuelBonus: 6,
        icon: 'plane',
        runway: { x: -245, z: 1200, yaw: -0.05, length: 660, width: 62, y: 14 },
        rings: [
          { x: -168, y: 190, z: -40, radius: 50 },
          { x: -218, y: 122, z: 470, radius: 46 },
          { x: -236, y: 66, z: 830, radius: 42 },
        ],
      },
      {
        id: 2,
        code: 'LIGHT',
        name: 'THE LIGHT',
        distanceLabel: '1.9 KM',
        riskLabel: 'risky, fuel',
        fuelBonus: 9,
        icon: 'mountain',
        runway: { x: 435, z: 990, yaw: 0.19, length: 500, width: 46, y: 62 },
        rings: [
          { x: 192, y: 204, z: 90, radius: 46 },
          { x: 342, y: 148, z: 500, radius: 42 },
          { x: 406, y: 112, z: 730, radius: 38 },
        ],
      },
    ],
  },
  {
    id: 3,
    code: 'FROSTHAVEN',
    name: 'FROSTHAVEN POST',
    subtitle: 'LEG 3 — MAIL TO FROSTHAVEN POST',
    timeLimit: 165,
    fuelStart: 7.8,
    bridgeZ: 440,
    village: { x: 130, z: 640 },
    sunDir: norm3({ x: 0.46, y: 0.19, z: 0.87 }),
    start: { x: 45, y: 285, z: -720, yaw: -0.14, pitch: -0.03, roll: -0.12, speed: 44.0 },
    palette: makeLegPalette(
      '#111644', '#4c3e92', '#d66894', '#ffb874', '#fff2d0',
      [226, 146, 166], [82, 58, 134], [178, 96, 144], [248, 240, 255]
    ),
    routes: [
      {
        id: 1,
        code: 'FROSTHAVEN',
        name: 'FROSTHAVEN POST',
        distanceLabel: '2.9 KM',
        riskLabel: 'safe, fuel',
        fuelBonus: 6,
        icon: 'plane',
        runway: { x: -190, z: 1260, yaw: 0.04, length: 620, width: 56, y: 18 },
        rings: [
          { x: -95, y: 210, z: -40, radius: 48 },
          { x: -165, y: 136, z: 510, radius: 44 },
          { x: -185, y: 74, z: 890, radius: 40 },
        ],
      },
      {
        id: 2,
        code: 'CREST',
        name: 'RIDGE BEACON',
        distanceLabel: '2.0 KM',
        riskLabel: 'risky, fuel',
        fuelBonus: 9,
        icon: 'mountain',
        runway: { x: 440, z: 1020, yaw: 0.16, length: 490, width: 44, y: 68 },
        rings: [
          { x: 215, y: 222, z: 100, radius: 44 },
          { x: 350, y: 162, z: 530, radius: 40 },
          { x: 412, y: 120, z: 760, radius: 36 },
        ],
      },
    ],
  },
];

// Meandering turquoise alpine river spline across the valley floor
export function riverCenterX(z, legId = 1) {
  const shift = legId === 3 ? 0.55 : 0;
  const meanderA = Math.sin(z * 0.00145 + 0.85 + shift) * 190;
  const meanderB = Math.cos(z * 0.00072 - 0.35 + shift) * 95;
  const valleyDrift = smoothstep(-600, 1400, z) * 110;
  return 125 + meanderA + meanderB - valleyDrift;
}

export function riverHalfWidth(z) {
  return 78 + Math.sin(z * 0.002 + 0.6) * 20;
}

function rollingMeadowWave(wx, wz) {
  const w1 = Math.sin(wx * 0.0022 + wz * 0.0015) * 0.48;
  const w2 = Math.cos(wx * 0.0012 - wz * 0.0024) * 0.36;
  const w3 = Math.sin((wx - wz) * 0.00085) * 0.16;
  return w1 + w2 + w3;
}

function blendRunwayBench(elev, wx, wz, strip, apronSpan) {
  const rx = wx - strip.x;
  const rz = wz - strip.z;
  const c = Math.cos(-strip.yaw);
  const s = Math.sin(-strip.yaw);
  const cross = Math.abs(rx * c - rz * s);
  const along = Math.abs(rx * s + rz * c);
  const ex = Math.max(0, cross - strip.width * 1.45);
  const ez = Math.max(0, along - strip.length * 0.62);
  const t = smoothstep(0, apronSpan, Math.hypot(ex, ez));
  return lerp(strip.y, elev, t);
}

// Continuous elevation field sculpted for both airstrips, the river channel, village, and hilltop abbey
export function sampleTerrainY(wx, wz, leg) {
  const safeStrip = leg.routes[0].runway;
  const riskyStrip = leg.routes[1].runway;
  const riverDist = Math.abs(wx - riverCenterX(wz, leg.id));
  const halfW = riverHalfWidth(wz);

  const sideOffset = Math.abs(wx - 40);
  const flankSlope = Math.pow(clamp((sideOffset - 640) / 1550, 0, 2.0), 1.6) * 280;
  const northSlope = smoothstep(2050, 3900, wz) * 190;
  const southSlope = smoothstep(-1450, -3200, wz) * 220;
  const cragAmp = 75 + flankSlope * 0.55 + northSlope * 0.35;
  const cragMask = smoothstep(420, 1250, sideOffset + Math.max(0, wz - 1600));
  const crags = Math.abs(Math.sin(wx * 0.0016 + 0.6) * Math.cos(wz * 0.0013 - 0.3)) * cragAmp * cragMask;
  const swells = (rollingMeadowWave(wx, wz) * 0.5 + 0.5) * 32;

  let elev = 13 + swells + flankSlope + northSlope + southSlope + crags;

  // Elevated knoll supporting the hilltop beacon runway ("The Light")
  const knollR = Math.hypot((wx - riskyStrip.x) * 0.9, (wz - riskyStrip.z) * 0.72);
  elev += (1 - smoothstep(140, 520, knollR)) * (riskyStrip.y - 12);

  // Carve smooth riverbank profile into the glacial channel
  const channelT = smoothstep(halfW * 0.82, halfW + 145, riverDist);
  elev = lerp(WATER_Y - 5, elev, channelT);

  // Level both airstrip plateaus and village terrace
  elev = blendRunwayBench(elev, wx, wz, safeStrip, 200);
  elev = blendRunwayBench(elev, wx, wz, riskyStrip, 185);
  const villageT = smoothstep(70, 240, Math.hypot(wx - leg.village.x, wz - leg.village.z));
  return lerp(Math.max(15, elev * 0.55 + 9), elev, villageT);
}

// Geometry accumulator helper for crisp modular world assembly
function createMeshCollector() {
  const triangles = [];

  function pushTri(v0, v1, v2, rgb, meta = {}) {
    const normal = norm3(cross3(sub3(v1, v0), sub3(v2, v0)));
    triangles.push({
      v: [v0, v1, v2],
      n: normal,
      color: rgb,
      layer: meta.layer ?? 2,
      emissive: Boolean(meta.emissive),
      fogScale: meta.fogScale ?? 1.0,
      strokeSame: meta.strokeSame !== false,
      doubleSided: Boolean(meta.doubleSided),
      alpha: meta.alpha ?? 1.0,
      isWater: Boolean(meta.isWater),
      isCloud: Boolean(meta.isCloud),
      isSnow: Boolean(meta.isSnow),
      smoothGrad: meta.smoothGrad !== false,
      gradStrength: meta.gradStrength ?? 0.08,
    });
  }

  function pushQuad(v0, v1, v2, v3, rgb, meta = {}) {
    pushTri(v0, v1, v2, rgb, meta);
    pushTri(v0, v2, v3, rgb, meta);
  }

  function pushPrism(center, dims, heading, palette, meta = {}) {
    const [dx, dy, dz] = [dims.x * 0.5, dims.y * 0.5, dims.z * 0.5];
    const cosH = Math.cos(heading);
    const sinH = Math.sin(heading);
    const toWorld = (lx, ly, lz) => ({
      x: center.x + lx * cosH + lz * sinH,
      y: center.y + ly,
      z: center.z - lx * sinH + lz * cosH,
    });
    const c = [
      toWorld(-dx, -dy, -dz), toWorld(dx, -dy, -dz), toWorld(dx, dy, -dz), toWorld(-dx, dy, -dz),
      toWorld(-dx, -dy, dz), toWorld(dx, -dy, dz), toWorld(dx, dy, dz), toWorld(-dx, dy, dz),
    ];
    const wall = palette.side ?? palette.all;
    const roof = palette.top ?? wall;
    const face = palette.front ?? wall;
    pushQuad(c[0], c[3], c[2], c[1], face, meta);
    pushQuad(c[5], c[6], c[7], c[4], face, meta);
    pushQuad(c[4], c[7], c[3], c[0], wall, meta);
    pushQuad(c[1], c[2], c[6], c[5], wall, meta);
    pushQuad(c[3], c[7], c[6], c[2], roof, meta);
  }

  return { triangles, pushTri, pushQuad, pushPrism };
}

const CONIFER_SHADES = [
  [[24, 78, 52], [18, 60, 44]],
  [[34, 96, 56], [24, 74, 46]],
  [[44, 112, 58], [32, 86, 48]],
  [[20, 68, 58], [16, 52, 48]],
  [[58, 108, 52], [40, 82, 44]],
];

function stampAlpineConifer(mesh, px, py, pz, size, variant) {
  const trunkHeight = 6.2 * size;
  const trunkThick = 1.6 * size;
  mesh.pushPrism(
    { x: px, y: py + trunkHeight * 0.45, z: pz },
    { x: trunkThick, y: trunkHeight, z: trunkThick },
    variant * Math.PI,
    { side: [84, 58, 44], top: [72, 48, 36] },
    { layer: 4, fogScale: 0.9, smoothGrad: false }
  );

  const pair = CONIFER_SHADES[Math.floor(variant * CONIFER_SHADES.length) % CONIFER_SHADES.length];
  const crownLayers = [
    { y0: py + trunkHeight * 0.55, rad: 9.2 * size, h: 14.5 * size },
    { y0: py + trunkHeight * 0.55 + 8.6 * size, rad: 6.9 * size, h: 13.0 * size },
    { y0: py + trunkHeight * 0.55 + 16.5 * size, rad: 4.5 * size, h: 11.2 * size },
  ];
  const facets = 6;
  for (let l = 0; l < crownLayers.length; l++) {
    const cl = crownLayers[l];
    const apex = { x: px, y: cl.y0 + cl.h, z: pz };
    for (let f = 0; f < facets; f++) {
      const angA = (f / facets) * Math.PI * 2 + variant * 3 + l * 0.5;
      const angB = ((f + 1) / facets) * Math.PI * 2 + variant * 3 + l * 0.5;
      const vA = { x: px + Math.cos(angA) * cl.rad, y: cl.y0, z: pz + Math.sin(angA) * cl.rad };
      const vB = { x: px + Math.cos(angB) * cl.rad, y: cl.y0, z: pz + Math.sin(angB) * cl.rad };
      mesh.pushTri(vA, apex, vB, pair[f % 2], { layer: 4, fogScale: 0.9, gradStrength: 0.1 });
    }
  }
}

function stampCottage(mesh, cx, cy, cz, dims, yaw, roofRgb, flags = {}) {
  const { w, h, d } = dims;
  const stucco = flags.wallColor ?? [236, 222, 198];
  const warmAmber = [255, 206, 98];
  const oakDoor = [108, 76, 56];

  // Stone footing + stucco walls
  mesh.pushPrism({ x: cx, y: cy + 1.4, z: cz }, { x: w * 1.06, y: 2.8, z: d * 1.06 }, yaw, { side: [122, 114, 110], top: [134, 126, 120] }, { layer: 4 });
  mesh.pushPrism({ x: cx, y: cy + 2.4 + h * 0.5, z: cz }, { x: w, y: h, z: d }, yaw, { side: stucco, top: roofRgb }, { layer: 4 });

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const localPt = (lx, ly, lz) => ({
    x: cx + lx * cosY + lz * sinY,
    y: cy + ly,
    z: cz - lx * sinY + lz * cosY,
  });

  // Gabled alpine roof with generous eaves
  const eaveW = w * 0.62;
  const eaveD = d * 0.58;
  const eaveY = h + 2.2;
  const ridgeY = eaveY + w * 0.44;
  const fLeft = localPt(-eaveW, eaveY, -eaveD);
  const fRight = localPt(eaveW, eaveY, -eaveD);
  const bLeft = localPt(-eaveW, eaveY, eaveD);
  const bRight = localPt(eaveW, eaveY, eaveD);
  const fApex = localPt(0, ridgeY, -eaveD);
  const bApex = localPt(0, ridgeY, eaveD);

  mesh.pushQuad(fLeft, fApex, bApex, bLeft, roofRgb, { layer: 4, gradStrength: 0.11 });
  mesh.pushQuad(fRight, bRight, bApex, fApex, roofRgb, { layer: 4, gradStrength: 0.11 });
  mesh.pushTri(fLeft, fRight, fApex, stucco, { layer: 4 });
  mesh.pushTri(bRight, bLeft, bApex, stucco, { layer: 4 });

  // Masonry chimney poking above pitched roof
  if (flags.chimney !== false) {
    const chCenter = localPt(w * 0.24, eaveY + w * 0.28, d * 0.14);
    mesh.pushPrism(chCenter, { x: w * 0.16, y: w * 0.42, z: w * 0.16 }, yaw, { side: [132, 92, 82], top: [88, 64, 62] }, { layer: 4 });
  }

  // Timber entryway door
  const doorW = w * 0.18;
  const doorH = h * 0.42;
  mesh.pushQuad(
    localPt(-doorW * 0.5, 2.4, -d * 0.515),
    localPt(-doorW * 0.5, 2.4 + doorH, -d * 0.515),
    localPt(doorW * 0.5, 2.4 + doorH, -d * 0.515),
    localPt(doorW * 0.5, 2.4, -d * 0.515),
    oakDoor,
    { layer: 4 }
  );

  // Illuminated dawn cottage windows (front & both flanks)
  const paneW = w * 0.18;
  const paneH = h * 0.26;
  const paneY = 2.4 + h * 0.58;
  for (const ox of [-w * 0.28, w * 0.28]) {
    mesh.pushQuad(
      localPt(ox - paneW * 0.5, paneY - paneH * 0.5, -d * 0.515),
      localPt(ox - paneW * 0.5, paneY + paneH * 0.5, -d * 0.515),
      localPt(ox + paneW * 0.5, paneY + paneH * 0.5, -d * 0.515),
      localPt(ox + paneW * 0.5, paneY - paneH * 0.5, -d * 0.515),
      warmAmber,
      { layer: 4, emissive: true, fogScale: 0.38 }
    );
  }
  for (const sgn of [-1, 1]) {
    const sx = sgn * (w * 0.515);
    for (const oz of [-d * 0.22, d * 0.22]) {
      const p0 = localPt(sx, paneY - paneH * 0.5, oz - paneW * 0.45);
      const p1 = localPt(sx, paneY - paneH * 0.5, oz + paneW * 0.45);
      const p2 = localPt(sx, paneY + paneH * 0.5, oz + paneW * 0.45);
      const p3 = localPt(sx, paneY + paneH * 0.5, oz - paneW * 0.45);
      if (sgn < 0) mesh.pushQuad(p1, p2, p3, p0, warmAmber, { layer: 4, emissive: true, fogScale: 0.38 });
      else mesh.pushQuad(p0, p3, p2, p1, warmAmber, { layer: 4, emissive: true, fogScale: 0.38 });
    }
  }

  // Optional chapel belfry or hilltop "The Light" beacon lantern tower
  if (flags.steeple || flags.lighthouse) {
    const belfryW = w * 0.46;
    const belfryH = h * (flags.lighthouse ? 2.2 : 1.9);
    const bCenter = localPt(0, 2.4 + belfryH * 0.5, d * 0.34);
    mesh.pushPrism(bCenter, { x: belfryW, y: belfryH, z: belfryW }, yaw, { side: [232, 220, 202], top: roofRgb }, { layer: 4 });

    if (flags.lighthouse) {
      const lanternPos = localPt(0, 2.4 + belfryH + 4.5, d * 0.34);
      mesh.pushPrism(
        lanternPos,
        { x: belfryW * 1.15, y: 8.5, z: belfryW * 1.15 },
        yaw,
        { side: [255, 224, 120], top: [192, 74, 58] },
        { layer: 4, emissive: true, fogScale: 0.25 }
      );
    }
    const spireY0 = 2.4 + belfryH + (flags.lighthouse ? 8.8 : 0);
    const tip = localPt(0, spireY0 + h * 1.3, d * 0.34);
    const hs = belfryW * 0.55;
    const corners = [
      localPt(-hs, spireY0, d * 0.34 - hs),
      localPt(hs, spireY0, d * 0.34 - hs),
      localPt(hs, spireY0, d * 0.34 + hs),
      localPt(-hs, spireY0, d * 0.34 + hs),
    ];
    const spireRgb = flags.lighthouse ? [174, 68, 56] : [66, 76, 102];
    for (let i = 0; i < 4; i++) {
      mesh.pushTri(corners[i], tip, corners[(i + 1) % 4], spireRgb, { layer: 4 });
    }
  }
}

function stampRiverBridge(mesh, bridgeZ, leg) {
  const rx = riverCenterX(bridgeZ, leg.id);
  const spanLen = riverHalfWidth(bridgeZ) * 2.68;
  const deckElev = 17;
  const deckDepth = 24;
  const ashlar = [166, 158, 152];
  const shadowStone = [118, 114, 116];

  mesh.pushPrism({ x: rx, y: deckElev, z: bridgeZ }, { x: spanLen, y: 4.2, z: deckDepth }, 0, { side: ashlar, top: [94, 92, 98] }, { layer: 4 });
  mesh.pushPrism({ x: rx, y: deckElev + 3.6, z: bridgeZ - deckDepth * 0.44 }, { x: spanLen, y: 3.2, z: 2.4 }, 0, { side: ashlar, top: [188, 180, 172] }, { layer: 4 });
  mesh.pushPrism({ x: rx, y: deckElev + 3.6, z: bridgeZ + deckDepth * 0.44 }, { x: spanLen, y: 3.2, z: 2.4 }, 0, { side: ashlar, top: [188, 180, 172] }, { layer: 4 });

  const archCount = 4;
  for (let idx = 0; idx <= archCount; idx++) {
    const px = lerp(rx - spanLen * 0.46, rx + spanLen * 0.46, idx / archCount);
    mesh.pushPrism({ x: px, y: deckElev * 0.45, z: bridgeZ }, { x: 11, y: deckElev + 2, z: deckDepth * 1.12 }, 0, { side: shadowStone, top: ashlar }, { layer: 4 });
  }
  for (let idx = 0; idx < archCount; idx++) {
    const ax = lerp(rx - spanLen * 0.46, rx + spanLen * 0.46, (idx + 0.5) / archCount);
    mesh.pushPrism({ x: ax, y: deckElev - 4.2, z: bridgeZ }, { x: (spanLen / archCount) * 0.56, y: 3.4, z: deckDepth * 0.92 }, 0, { side: shadowStone, top: ashlar }, { layer: 4 });
  }
}

function stampAirstrip(mesh, strip, withAirfieldBuildings) {
  const cosR = Math.cos(strip.yaw);
  const sinR = Math.sin(strip.yaw);
  const pt = (lx, ly, lz) => ({
    x: strip.x + lx * cosR + lz * sinR,
    y: strip.y + ly,
    z: strip.z - lx * sinR + lz * cosR,
  });

  // Compacted gravel margin
  mesh.pushQuad(
    pt(-strip.width * 0.72, 0.25, -strip.length * 0.54),
    pt(-strip.width * 0.72, 0.25, strip.length * 0.54),
    pt(strip.width * 0.72, 0.25, strip.length * 0.54),
    pt(strip.width * 0.72, 0.25, -strip.length * 0.54),
    [136, 132, 114],
    { layer: 3, fogScale: 0.85 }
  );

  // Segmented tarmac deck for clean depth sorting
  const slabs = 8;
  for (let s = 0; s < slabs; s++) {
    const zA = lerp(-strip.length * 0.5, strip.length * 0.5, s / slabs);
    const zB = lerp(-strip.length * 0.5, strip.length * 0.5, (s + 1) / slabs);
    mesh.pushQuad(
      pt(-strip.width * 0.5, 0.65, zA),
      pt(-strip.width * 0.5, 0.65, zB),
      pt(strip.width * 0.5, 0.65, zB),
      pt(strip.width * 0.5, 0.65, zA),
      s % 2 === 0 ? [54, 58, 70] : [60, 64, 78],
      { layer: 3, fogScale: 0.82 }
    );
  }

  // Painted runway edge bands
  for (const sgn of [-1, 1]) {
    const ex = sgn * strip.width * 0.45;
    mesh.pushQuad(
      pt(ex - 1.1, 0.95, -strip.length * 0.49),
      pt(ex - 1.1, 0.95, strip.length * 0.49),
      pt(ex + 1.1, 0.95, strip.length * 0.49),
      pt(ex + 1.1, 0.95, -strip.length * 0.49),
      [246, 244, 236],
      { layer: 3, emissive: true, fogScale: 0.68 }
    );
  }

  // Threshold piano bars at both runway ends
  for (const endSgn of [-1, 1]) {
    const z1 = endSgn * strip.length * 0.465;
    const z2 = endSgn * strip.length * 0.405;
    const zMin = Math.min(z1, z2);
    const zMax = Math.max(z1, z2);
    for (let bar = -3; bar <= 3; bar++) {
      if (bar === 0) continue;
      const bx = bar * strip.width * 0.08;
      mesh.pushQuad(
        pt(bx - 1.4, 1.05, zMin),
        pt(bx - 1.4, 1.05, zMax),
        pt(bx + 1.4, 1.05, zMax),
        pt(bx + 1.4, 1.05, zMin),
        [252, 250, 244],
        { layer: 3, emissive: true, fogScale: 0.62 }
      );
    }
  }

  // Dashed center guidelines
  for (let d = 0; d < 9; d++) {
    const zA = lerp(-strip.length * 0.36, strip.length * 0.36, d / 9);
    const zB = zA + strip.length * 0.04;
    mesh.pushQuad(
      pt(-1.2, 1.05, zA),
      pt(-1.2, 1.05, zB),
      pt(1.2, 1.05, zB),
      pt(1.2, 1.05, zA),
      [252, 248, 236],
      { layer: 3, emissive: true, fogScale: 0.62 }
    );
  }

  if (withAirfieldBuildings) {
    const hangarPt = pt(-strip.width * 1.18, 0, 80);
    stampCottage(mesh, hangarPt.x, strip.y, hangarPt.z, { w: 34, h: 15, d: 42 }, strip.yaw, [168, 72, 60], { chimney: false });
    const towerPt = pt(-strip.width * 1.12, 0, 170);
    mesh.pushPrism({ x: towerPt.x, y: strip.y + 15, z: towerPt.z }, { x: 12, y: 30, z: 12 }, strip.yaw, { side: [232, 224, 210], top: [198, 72, 58] }, { layer: 4 });
    mesh.pushPrism({ x: towerPt.x, y: strip.y + 32, z: towerPt.z }, { x: 15, y: 7, z: 15 }, strip.yaw, { side: [255, 214, 118], top: [198, 72, 58] }, { layer: 4, emissive: true, fogScale: 0.45 });
  }

  const edgeBeacons = [];
  for (let b = 0; b <= 7; b++) {
    const lz = lerp(-strip.length * 0.48, strip.length * 0.48, b / 7);
    edgeBeacons.push(pt(-strip.width * 0.52, 2.2, lz));
    edgeBeacons.push(pt(strip.width * 0.52, 2.2, lz));
  }
  return edgeBeacons;
}

function stampAlpineMassif(mesh, mx, baseElev, mz, radius, height, seed, pal) {
  const spokes = 8;
  const midElev = baseElev + height * 0.42;
  const snowElev = baseElev + height * 0.66;
  const summit = { x: mx + (seed - 0.5) * radius * 0.08, y: baseElev + height, z: mz };

  const ringBase = [];
  const ringMid = [];
  const ringSnow = [];
  for (let i = 0; i < spokes; i++) {
    const theta = (i / spokes) * Math.PI * 2 + seed * 2.4;
    const w0 = 0.82 + hash2(i + seed * 9, mx * 0.01) * 0.36;
    const w1 = 0.84 + hash2(i * 4, mz * 0.01) * 0.3;
    const w2 = 0.84 + hash2(i * 7, seed * 5) * 0.28;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    ringBase.push({ x: mx + cosT * radius * w0, y: baseElev, z: mz + sinT * radius * w0 });
    ringMid.push({ x: mx + cosT * radius * 0.68 * w1, y: midElev + (hash2(i * 2, seed) - 0.5) * height * 0.07, z: mz + sinT * radius * 0.68 * w1 });
    ringSnow.push({ x: mx + cosT * radius * 0.38 * w2, y: snowElev + (hash2(i * 5, seed) - 0.5) * height * 0.08, z: mz + sinT * radius * 0.38 * w2 });
  }

  for (let i = 0; i < spokes; i++) {
    const j = (i + 1) % spokes;
    const lowCol = i % 2 === 0 ? pal.mtnRock : pal.mtnLit;
    const hiCol = i % 2 === 0 ? pal.mtnLit : pal.mtnRock;
    mesh.pushQuad(ringBase[i], ringMid[i], ringMid[j], ringBase[j], lowCol, { layer: 1, fogScale: 0.72, gradStrength: 0.12 });
    mesh.pushQuad(ringMid[i], ringSnow[i], ringSnow[j], ringMid[j], hiCol, { layer: 1, fogScale: 0.61, gradStrength: 0.11 });
    mesh.pushTri(ringSnow[i], summit, ringSnow[j], pal.mtnSnow, { layer: 1, fogScale: 0.26, isSnow: true, gradStrength: 0.08 });
  }
}

function createCloudCluster(scale, phase) {
  const mesh = createMeshCollector();
  const puffs = [
    { ox: 0, oy: 0, oz: 0, rx: 1.05, ry: 0.36, rz: 0.62 },
    { ox: -0.82, oy: -0.05, oz: 0.06, rx: 0.74, ry: 0.28, rz: 0.5 },
    { ox: 0.88, oy: -0.07, oz: -0.05, rx: 0.82, ry: 0.26, rz: 0.48 },
    { ox: 0.18, oy: 0.2, oz: 0.04, rx: 0.58, ry: 0.3, rz: 0.42 },
    { ox: -0.35, oy: 0.14, oz: -0.04, rx: 0.52, ry: 0.25, rz: 0.38 },
  ];
  for (const pf of puffs) {
    const cx = pf.ox * scale;
    const cy = pf.oy * scale;
    const cz = pf.oz * scale;
    const rx = pf.rx * scale;
    const ry = pf.ry * scale;
    const rz = pf.rz * scale;
    const rim = [];
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + phase;
      rim.push({ x: cx + Math.cos(a) * rx, y: cy, z: cz + Math.sin(a) * rz });
    }
    const topApex = { x: cx, y: cy + ry, z: cz };
    const botApex = { x: cx, y: cy - ry * 0.42, z: cz };
    for (let k = 0; k < 7; k++) {
      const nxt = (k + 1) % 7;
      mesh.pushTri(rim[k], topApex, rim[nxt], [196, 134, 178], { layer: 0, fogScale: 0.16, alpha: 0.94, isCloud: true, gradStrength: 0.07 });
      mesh.pushTri(rim[nxt], botApex, rim[k], [255, 194, 162], { layer: 0, fogScale: 0.1, alpha: 0.94, isCloud: true, gradStrength: 0.07 });
    }
  }
  return mesh.triangles;
}

const MEADOW_SWATCHES = [
  [198, 190, 68],
  [142, 174, 66],
  [220, 186, 74],
  [98, 144, 68],
  [164, 178, 66],
  [76, 126, 68],
  [182, 152, 74],
];

const COTTAGE_ROOF_SWATCHES = [
  [176, 74, 58],
  [146, 68, 58],
  [98, 74, 86],
  [186, 94, 62],
  [126, 64, 62],
];

const VILLAGE_LAYOUT = [
  [-102, -155, 26, 16, 30, 0.18, false],
  [-36, -172, 28, 17, 28, -0.22, false],
  [38, -148, 24, 15, 26, 0.34, false],
  [105, -110, 26, 16, 28, -0.14, false],
  [-78, -86, 24, 15, 26, 0.28, false],
  [-12, -78, 28, 20, 40, 0.08, true],
  [64, -52, 30, 16, 28, -0.16, false],
  [128, -14, 24, 15, 26, 0.38, false],
  [-96, 12, 25, 15, 28, 0.42, false],
  [-22, 28, 28, 17, 30, -0.26, false],
  [48, 46, 26, 16, 26, 0.18, false],
  [112, 82, 24, 14, 26, -0.22, false],
  [-64, 98, 26, 16, 28, 0.15, false],
  [14, 118, 28, 17, 30, -0.28, false],
  [88, 146, 22, 14, 24, 0.24, false],
  [-114, -148, 22, 14, 24, -0.32, false],
  [154, -82, 24, 15, 26, 0.26, false],
  [162, 36, 23, 15, 24, -0.18, false],
];

// Assemble the complete static & dynamic alpine valley scene for a postal leg
export function buildWorld(leg) {
  const mesh = createMeshCollector();
  const safeRw = leg.routes[0].runway;
  const riskyRw = leg.routes[1].runway;

  // 1. Patchwork valley floor grid (42x44) with farm borders and riverbanks
  const cols = 42;
  const rows = 44;
  const xStart = -2150;
  const xSpan = 4300;
  const zStart = -1350;
  const zSpan = 4100;
  const dx = xSpan / cols;
  const dz = zSpan / rows;

  const verts = Array.from({ length: rows + 1 }, (_, rz) => {
    const baseZ = zStart + rz * dz;
    return Array.from({ length: cols + 1 }, (_, cx) => {
      const baseX = xStart + cx * dx;
      const interior = rz > 0 && rz < rows && cx > 0 && cx < cols ? 1 : 0;
      const vx = baseX + interior * (hash2(cx * 7.3, rz * 3.1) - 0.5) * dx * 0.34;
      const vz = baseZ + interior * (hash2(cx * 2.9, rz * 11.7) - 0.5) * dz * 0.34;
      return { x: vx, y: sampleTerrainY(vx, vz, leg), z: vz };
    });
  });

  for (let rz = 0; rz < rows; rz++) {
    for (let cx = 0; cx < cols; cx++) {
      const v00 = verts[rz][cx];
      const v10 = verts[rz][cx + 1];
      const v01 = verts[rz + 1][cx];
      const v11 = verts[rz + 1][cx + 1];
      const pair = (cx + rz) % 2 === 0
        ? [[v00, v01, v11], [v00, v11, v10]]
        : [[v00, v01, v10], [v10, v01, v11]];

      const plotX = cx >> 1;
      const plotZ = rz >> 1;
      const hedgerow = cx % 2 === 0 && (plotX + plotZ) % 3 === 0;

      for (let t = 0; t < 2; t++) {
        const [a, b, c] = pair[t];
        const midX = (a.x + b.x + c.x) / 3;
        const midY = (a.y + b.y + c.y) / 3;
        const midZ = (a.z + b.z + c.z) / 3;
        const bankDist = Math.abs(midX - riverCenterX(midZ, leg.id)) - riverHalfWidth(midZ);

        let rgb;
        if (midY < WATER_Y + 0.5) {
          rgb = [56, 158, 186];
        } else if (bankDist < 34 && midY < 20) {
          rgb = [206, 184, 138];
        } else if (midY > 220) {
          rgb = leg.palette.mtnSnow;
        } else if (midY > 118) {
          rgb = (cx + rz + t) % 2 === 0 ? leg.palette.mtnRock : leg.palette.mtnLit;
        } else if (hedgerow && midY < 48 && t === 0) {
          rgb = [84, 108, 58];
        } else {
          const swatch = Math.floor(hash2(plotX * 13 + t * 2, plotZ * 17) * MEADOW_SWATCHES.length);
          rgb = MEADOW_SWATCHES[swatch];
        }
        mesh.pushTri(a, b, c, rgb, { layer: 2, fogScale: 0.94, gradStrength: 0.09 });
      }
    }
  }

  // 2. Winding turquoise river surface with gravelly shorelines + multi-arch stone bridge
  const riverSteps = 54;
  for (let s = 0; s < riverSteps; s++) {
    const z0 = lerp(-1350, 2450, s / riverSteps);
    const z1 = lerp(-1350, 2450, (s + 1) / riverSteps);
    const c0 = riverCenterX(z0, leg.id);
    const c1 = riverCenterX(z1, leg.id);
    const w0 = riverHalfWidth(z0) * 1.15;
    const w1 = riverHalfWidth(z1) * 1.15;

    const lb0 = { x: c0 - w0 * 1.24, y: WATER_Y + 1.8, z: z0 };
    const l0 = { x: c0 - w0, y: WATER_Y, z: z0 };
    const m0 = { x: c0, y: WATER_Y + 0.1, z: z0 };
    const r0 = { x: c0 + w0, y: WATER_Y, z: z0 };
    const rb0 = { x: c0 + w0 * 1.24, y: WATER_Y + 1.8, z: z0 };

    const lb1 = { x: c1 - w1 * 1.24, y: WATER_Y + 1.8, z: z1 };
    const l1 = { x: c1 - w1, y: WATER_Y, z: z1 };
    const m1 = { x: c1, y: WATER_Y + 0.1, z: z1 };
    const r1 = { x: c1 + w1, y: WATER_Y, z: z1 };
    const rb1 = { x: c1 + w1 * 1.24, y: WATER_Y + 1.8, z: z1 };

    const sandCol = s % 2 === 0 ? [196, 174, 134] : [182, 162, 124];
    const deepAqua = s % 2 === 0 ? [48, 162, 198] : [56, 174, 208];
    const sunlitAqua = s % 2 === 0 ? [86, 208, 232] : [72, 196, 224];

    mesh.pushQuad(lb0, lb1, l1, l0, sandCol, { layer: 3, fogScale: 0.88, gradStrength: 0.06 });
    mesh.pushQuad(r0, r1, rb1, rb0, sandCol, { layer: 3, fogScale: 0.88, gradStrength: 0.06 });
    mesh.pushQuad(l0, l1, m1, m0, deepAqua, { layer: 3, isWater: true, fogScale: 0.82, gradStrength: 0.08 });
    mesh.pushQuad(m0, m1, r1, r0, sunlitAqua, { layer: 3, isWater: true, fogScale: 0.82, gradStrength: 0.08 });
  }
  stampRiverBridge(mesh, leg.bridgeZ, leg);

  // 3. Sculpted snow-capped mountain ring framing the sunrise saddle
  const peakSpecs = [
    [-2350, 2150, 1020, 980],
    [-1480, 2620, 1040, 1060],
    [-720, 2880, 960, 920],
    [40, 3150, 940, 780],
    [760, 2950, 960, 880],
    [1460, 2680, 1040, 1080],
    [2280, 2180, 1080, 1140],
    [-1950, 1120, 860, 720],
    [1980, 1180, 880, 760],
    [-1820, -160, 760, 580],
    [1900, -120, 780, 610],
  ];
  peakSpecs.forEach(([px, pz, rad, ht], idx) => {
    stampAlpineMassif(mesh, px, 18, pz, rad, ht, (idx + 1) * 0.17 + leg.id * 0.3, leg.palette);
  });

  // 4. Both landing strips + hilltop abbey lighthouse next to "The Light"
  const safeBeacons = stampAirstrip(mesh, safeRw, true);
  const riskyBeacons = stampAirstrip(mesh, riskyRw, false);

  const abbeyX = riskyRw.x - 95;
  const abbeyZ = riskyRw.z - 155;
  const abbeyY = sampleTerrainY(abbeyX, abbeyZ, leg);
  stampCottage(mesh, abbeyX, abbeyY, abbeyZ, { w: 34, h: 22, d: 46 }, 0.22, [168, 72, 62], {
    lighthouse: true,
    chimney: true,
    wallColor: [242, 230, 212],
  });
  stampCottage(mesh, abbeyX + 46, abbeyY - 2, abbeyZ + 28, { w: 22, h: 14, d: 26 }, -0.18, [146, 74, 64], { chimney: true });

  // 5. Cozy illuminated alpine village clustered near the bridge bend
  VILLAGE_LAYOUT.forEach(([ox, oz, w, h, d, yaw, isChapel], idx) => {
    const hx = leg.village.x + ox;
    const hz = leg.village.z + oz;
    if (Math.abs(hx - riverCenterX(hz, leg.id)) < riverHalfWidth(hz) + 26) return;
    const hy = sampleTerrainY(hx, hz, leg);
    stampCottage(mesh, hx, hy, hz, { w, h, d }, yaw, COTTAGE_ROOF_SWATCHES[idx % COTTAGE_ROOF_SWATCHES.length], {
      steeple: isChapel,
      chimney: true,
    });
  });

  // 6. Dense multi-tone alpine conifer forests avoiding waterways, runways, village, and bridge approaches
  for (let i = 0; i < 380; i++) {
    const tx = (hash2(i * 3.7, leg.id * 19.1) - 0.5) * 2850;
    const tz = lerp(-850, 2150, hash2(i * 7.1, leg.id * 5.3));
    const riverX = riverCenterX(tz, leg.id);
    const riverW = riverHalfWidth(tz);
    if (Math.abs(tx - riverX) < riverW + 28) continue;
    if (Math.abs(tx - safeRw.x) < safeRw.width * 2.1 && Math.abs(tz - safeRw.z) < safeRw.length * 0.68) continue;
    if (Math.abs(tx - riskyRw.x) < riskyRw.width * 2.2 && Math.abs(tz - riskyRw.z) < riskyRw.length * 0.7) continue;
    if (Math.hypot(tx - leg.village.x, tz - leg.village.z) < 135) continue;
    if (Math.abs(tz - leg.bridgeZ) < 42 && Math.abs(tx - riverX) < riverW + 120) continue;

    const ty = sampleTerrainY(tx, tz, leg);
    if (ty < 4 || ty > 165) continue;
    const treeScale = 0.82 + hash2(i * 11.3, 4.7) * 0.92;
    stampAlpineConifer(mesh, tx, ty, tz, treeScale, hash2(i * 2.3, 9.1));
  }

  // 7. Layered dawn cloud banks drifting slowly across the sky
  const cloudSpecs = [
    [-1220, 540, 1620, 230],
    [-480, 510, 2150, 195],
    [240, 545, 2280, 205],
    [1060, 525, 1920, 245],
    [-840, 430, 980, 155],
    [960, 470, 1180, 175],
    [-140, 580, 1420, 165],
    [1580, 560, 1520, 220],
  ];
  const clouds = cloudSpecs.map(([x, y, z, s], idx) => ({
    x,
    y,
    z,
    s,
    speed: 4.0 + (idx % 3) * 2.1,
    tris: createCloudCluster(s, idx * 0.9),
  }));

  // 8. Drifting multi-stripe hot-air balloons
  const balloons = [
    { x: -560, y: 205, z: 680, r: 30, phase: 0.4, colors: [[236, 92, 66], [252, 232, 184], [78, 148, 198]] },
    { x: 640, y: 375, z: 1280, r: 38, phase: 1.7, colors: [[242, 124, 62], [254, 212, 112], [218, 76, 82]] },
    { x: -240, y: 315, z: 1920, r: 28, phase: 2.9, colors: [[68, 174, 162], [250, 214, 108], [224, 88, 78]] },
    { x: 980, y: 300, z: 2040, r: 32, phase: 4.1, colors: [[194, 96, 162], [252, 224, 136], [88, 166, 202]] },
  ];

  return {
    leg,
    staticTris: mesh.triangles,
    clouds,
    balloons,
    runwayLightsByRoute: [safeBeacons, riskyBeacons],
  };
}
