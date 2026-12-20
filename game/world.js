// DAWNPOST v4 alpine valley world generator:
// High-detail patchwork fields with borders, winding turquoise river with banks & stone arch bridge,
// multi-layer rim-lit snow-capped mountains, dense varied-tone 3-tier pine forests,
// glowing alpine village with roofs/windows/chimneys, hilltop "THE LIGHT" abbey/beacon strip,
// dual-route fork destinations (1 Safe Kelda Strip +6L / 2 Risky The Light +9L),
// layered dawn clouds, and detailed striped hot-air balloons.

import { clamp, lerp, smoothstep, hash2, norm3, cross3, sub3 } from './math3d.js';

export const WATER_Y = 0;

export const LEGS = [
  {
    id: 1,
    code: 'KELDA',
    name: 'KELDA STRIP',
    subtitle: 'LEG 1 — MAIL TO KELDA STRIP',
    timeLimit: 185,
    fuelStart: 8.6,
    start: { x: -45, y: 245, z: -720, yaw: 0.16, pitch: -0.02, roll: 0.14, speed: 42.2 },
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
    village: { x: 140, z: 620 },
    bridgeZ: 420,
    sunDir: norm3({ x: 0.56, y: 0.18, z: 0.81 }),
    palette: {
      skyTop: '#161b48',
      skyMid: '#583d8e',
      skyWarm: '#df6b8e',
      skyHorizon: '#ffbe78',
      sunCore: '#fff8dc',
      fog: [238, 152, 158],
      mtnRock: [92, 62, 134],
      mtnLit: [188, 98, 136],
      mtnSnow: [255, 236, 240],
    },
  },
  {
    id: 2,
    code: 'KELDA',
    name: 'KELDA STRIP',
    subtitle: 'LEG 2 — MAIL TO KELDA STRIP',
    timeLimit: 170,
    fuelStart: 8.2,
    start: { x: -35, y: 268, z: -690, yaw: 0.18, pitch: -0.02, roll: 0.16, speed: 42.4 },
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
    village: { x: 145, z: 610 },
    bridgeZ: 400,
    sunDir: norm3({ x: 0.62, y: 0.16, z: 0.77 }),
    palette: {
      skyTop: '#131742',
      skyMid: '#5c3c8e',
      skyWarm: '#e46888',
      skyHorizon: '#ffbc72',
      sunCore: '#fff6d4',
      fog: [240, 148, 152],
      mtnRock: [88, 58, 132],
      mtnLit: [194, 96, 134],
      mtnSnow: [255, 234, 238],
    },
  },
  {
    id: 3,
    code: 'FROSTHAVEN',
    name: 'FROSTHAVEN POST',
    subtitle: 'LEG 3 — MAIL TO FROSTHAVEN POST',
    timeLimit: 165,
    fuelStart: 7.8,
    start: { x: 45, y: 285, z: -720, yaw: -0.14, pitch: -0.03, roll: -0.12, speed: 44.0 },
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
    village: { x: 130, z: 640 },
    bridgeZ: 440,
    sunDir: norm3({ x: 0.46, y: 0.19, z: 0.87 }),
    palette: {
      skyTop: '#111644',
      skyMid: '#4c3e92',
      skyWarm: '#d66894',
      skyHorizon: '#ffb874',
      sunCore: '#fff2d0',
      fog: [226, 146, 166],
      mtnRock: [82, 58, 134],
      mtnLit: [178, 96, 144],
      mtnSnow: [248, 240, 255],
    },
  },
];

// Winding alpine river flowing from the valley floor toward the right foreground / village bend
export function riverCenterX(z, legId = 1) {
  const phase = legId === 3 ? 0.55 : 0;
  return (
    125 +
    Math.sin(z * 0.00145 + 0.85 + phase) * 190 +
    Math.cos(z * 0.00072 - 0.35 + phase) * 95 -
    smoothstep(-600, 1400, z) * 110
  );
}

export function riverHalfWidth(z) {
  return 78 + Math.sin(z * 0.002 + 0.6) * 20;
}

function flatNoise(x, z) {
  return (
    Math.sin(x * 0.0022 + z * 0.0015) * 0.48 +
    Math.cos(x * 0.0012 - z * 0.0024) * 0.36 +
    Math.sin((x - z) * 0.00085) * 0.16
  );
}

function flattenForRunway(h, x, z, rw, extraMargin = 195) {
  const dx = x - rw.x;
  const dz = z - rw.z;
  const cy = Math.cos(-rw.yaw);
  const sy = Math.sin(-rw.yaw);
  const lx = dx * cy - dz * sy;
  const lz = dx * sy + dz * cy;
  const padX = Math.max(0, Math.abs(lx) - rw.width * 1.45);
  const padZ = Math.max(0, Math.abs(lz) - rw.length * 0.62);
  const padDist = Math.hypot(padX, padZ);
  const flatBlend = smoothstep(0, extraMargin, padDist);
  return lerp(rw.y, h, flatBlend);
}

// Smooth heightfield sculpted for both runways, river channel, village bench, and hilltop abbey
export function sampleTerrainY(x, z, leg) {
  const r0 = leg.routes[0].runway;
  const r1 = leg.routes[1].runway;
  const rcx = riverCenterX(z, leg.id);
  const rhw = riverHalfWidth(z);
  const distRiver = Math.abs(x - rcx);

  // Rolling valley floor rising gently into alpine flanks (tall jagged peaks frame the far horizon)
  const lateral = Math.abs(x - 40);
  const valleyRise = Math.pow(clamp((lateral - 640) / 1550, 0, 2.0), 1.6) * 280;
  const farHorizonRise = smoothstep(2050, 3900, z) * 190;
  const backRise = smoothstep(-1450, -3200, z) * 220;
  const ridgeDetail =
    Math.abs(Math.sin(x * 0.0016 + 0.6) * Math.cos(z * 0.0013 - 0.3)) *
    (75 + valleyRise * 0.55 + farHorizonRise * 0.35);
  const gentleRoll = (flatNoise(x, z) * 0.5 + 0.5) * 32;

  let h =
    13 +
    gentleRoll +
    valleyRise +
    farHorizonRise +
    backRise +
    ridgeDetail * smoothstep(420, 1250, lateral + Math.max(0, z - 1600));

  // Sculpted hill mound supporting "THE LIGHT" risky strip & abbey landmark
  const hillDist = Math.hypot((x - r1.x) * 0.9, (z - r1.z) * 0.72);
  const hillLift = (1 - smoothstep(140, 520, hillDist)) * (r1.y - 12);
  h += hillLift;

  // Carve winding river valley & sloped banks
  const bankBlend = smoothstep(rhw * 0.82, rhw + 145, distRiver);
  h = lerp(WATER_Y - 5, h, bankBlend);

  // Flatten safe valley runway (Kelda Strip)
  h = flattenForRunway(h, x, z, r0, 200);
  // Flatten risky hilltop runway (The Light)
  h = flattenForRunway(h, x, z, r1, 185);

  // Gently level the alpine village bench along the river curve
  const vDist = Math.hypot(x - leg.village.x, z - leg.village.z);
  const vBlend = smoothstep(70, 240, vDist);
  h = lerp(Math.max(15, h * 0.55 + 9), h, vBlend);

  return h;
}

function makeTri(a, b, c, color, opts = {}) {
  const n = norm3(cross3(sub3(b, a), sub3(c, a)));
  return {
    v: [a, b, c],
    n,
    color,
    layer: opts.layer ?? 2,
    emissive: Boolean(opts.emissive),
    fogScale: opts.fogScale ?? 1.0,
    strokeSame: opts.strokeSame ?? true,
    doubleSided: Boolean(opts.doubleSided),
    alpha: opts.alpha ?? 1.0,
    isWater: Boolean(opts.isWater),
    isCloud: Boolean(opts.isCloud),
    isSnow: Boolean(opts.isSnow),
    smoothGrad: opts.smoothGrad !== false,
    gradStrength: opts.gradStrength ?? 0.08,
  };
}

function addQuad(list, a, b, c, d, color, opts = {}) {
  list.push(makeTri(a, b, c, color, opts));
  list.push(makeTri(a, c, d, color, opts));
}

function addBox(list, cx, cy, cz, sx, sy, sz, yaw, colors, opts = {}) {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  const tx = (x, y, z) => ({
    x: cx + x * co + z * si,
    y: cy + y,
    z: cz - x * si + z * co,
  });
  const p = [
    tx(-hx, -hy, -hz), tx(hx, -hy, -hz), tx(hx, hy, -hz), tx(-hx, hy, -hz),
    tx(-hx, -hy, hz), tx(hx, -hy, hz), tx(hx, hy, hz), tx(-hx, hy, hz),
  ];
  const side = colors.side || colors.all;
  const top = colors.top || side;
  const front = colors.front || side;
  addQuad(list, p[0], p[3], p[2], p[1], front, opts);
  addQuad(list, p[5], p[6], p[7], p[4], front, opts);
  addQuad(list, p[4], p[7], p[3], p[0], side, opts);
  addQuad(list, p[1], p[2], p[6], p[5], side, opts);
  addQuad(list, p[3], p[7], p[6], p[2], top, opts);
}

// Detailed 3-tier alpine pine tree with visible dark cedar trunk + varied foliage tones
function addPineTree(list, x, y, z, scale, seed) {
  const trunkH = 6.2 * scale;
  const trunkW = 1.6 * scale;
  addBox(
    list,
    x,
    y + trunkH * 0.45,
    z,
    trunkW,
    trunkH,
    trunkW,
    seed * 3.14,
    { side: [84, 58, 44], top: [72, 48, 36] },
    { layer: 4, fogScale: 0.9, smoothGrad: false }
  );

  // Rich varied forest tones: deep alpine spruce, pine-emerald, sunlit olive-pine, cypress
  const toneBuckets = [
    [[24, 78, 52], [18, 60, 44]],
    [[34, 96, 56], [24, 74, 46]],
    [[44, 112, 58], [32, 86, 48]],
    [[20, 68, 58], [16, 52, 48]],
    [[58, 108, 52], [40, 82, 44]],
  ];
  const bucket = toneBuckets[Math.floor(seed * toneBuckets.length) % toneBuckets.length];
  const foliageA = bucket[0];
  const foliageB = bucket[1];

  const tiers = [
    { baseY: y + trunkH * 0.55, r: 9.2 * scale, h: 14.5 * scale },
    { baseY: y + trunkH * 0.55 + 8.6 * scale, r: 6.9 * scale, h: 13.0 * scale },
    { baseY: y + trunkH * 0.55 + 16.5 * scale, r: 4.5 * scale, h: 11.2 * scale },
  ];
  const sides = 6;
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti];
    const tip = { x, y: t.baseY + t.h, z };
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2 + seed * 3 + ti * 0.5;
      const a1 = ((i + 1) / sides) * Math.PI * 2 + seed * 3 + ti * 0.5;
      const p0 = { x: x + Math.cos(a0) * t.r, y: t.baseY, z: z + Math.sin(a0) * t.r };
      const p1 = { x: x + Math.cos(a1) * t.r, y: t.baseY, z: z + Math.sin(a1) * t.r };
      list.push(
        makeTri(p0, tip, p1, i % 2 === 0 ? foliageA : foliageB, {
          layer: 4,
          fogScale: 0.9,
          gradStrength: 0.1,
        })
      );
    }
  }
}

// Detailed alpine cottage with timber walls, pitched roof overhang, glowing amber windows, AND chimney!
function addHouse(list, x, y, z, w, h, d, yaw, roofColor, opts = {}) {
  const wallColor = opts.wallColor || [236, 222, 198];
  const darkTimber = [108, 76, 56];
  const windowGlow = [255, 206, 98];
  const chimneyCol = [132, 92, 82];

  // Ground stone foundation plinth
  addBox(list, x, y + 1.4, z, w * 1.06, 2.8, d * 1.06, yaw, { side: [122, 114, 110], top: [134, 126, 120] }, { layer: 4 });
  // Main plaster wall body
  addBox(list, x, y + 2.4 + h * 0.5, z, w, h, d, yaw, { side: wallColor, top: roofColor }, { layer: 4 });

  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  const tx = (lx, ly, lz) => ({
    x: x + lx * co + lz * si,
    y: y + ly,
    z: z - lx * si + lz * co,
  });

  // Pitched roof prism with generous alpine eaves overhang
  const ow = w * 0.62;
  const od = d * 0.58;
  const rBase = h + 2.2;
  const rPeak = rBase + w * 0.44;

  const fl = tx(-ow, rBase, -od);
  const fr = tx(ow, rBase, -od);
  const bl = tx(-ow, rBase, od);
  const br = tx(ow, rBase, od);
  const fTop = tx(0, rPeak, -od);
  const bTop = tx(0, rPeak, od);

  addQuad(list, fl, fTop, bTop, bl, roofColor, { layer: 4, gradStrength: 0.11 });
  addQuad(list, fr, br, bTop, fTop, roofColor, { layer: 4, gradStrength: 0.11 });
  list.push(makeTri(fl, fr, fTop, wallColor, { layer: 4 }));
  list.push(makeTri(br, bl, bTop, wallColor, { layer: 4 }));

  // Brick/stone chimney rising cleanly through the pitched roof
  if (opts.chimney !== false) {
    const chPos = tx(w * 0.24, rBase + w * 0.28, d * 0.14);
    addBox(
      list,
      chPos.x,
      chPos.y,
      chPos.z,
      w * 0.16,
      w * 0.42,
      w * 0.16,
      yaw,
      { side: chimneyCol, top: [88, 64, 62] },
      { layer: 4 }
    );
  }

  // Timber door on front
  const dw = w * 0.18;
  const dh = h * 0.42;
  addQuad(
    list,
    tx(-dw * 0.5, 2.4, -d * 0.515),
    tx(-dw * 0.5, 2.4 + dh, -d * 0.515),
    tx(dw * 0.5, 2.4 + dh, -d * 0.515),
    tx(dw * 0.5, 2.4, -d * 0.515),
    darkTimber,
    { layer: 4 }
  );

  // Warm glowing amber windows on front (-z) and sides (+x, -x)
  const winW = w * 0.18;
  const winH = h * 0.26;
  const winY = 2.4 + h * 0.58;
  for (const ox of [-w * 0.28, w * 0.28]) {
    const a = tx(ox - winW * 0.5, winY - winH * 0.5, -d * 0.515);
    const b = tx(ox + winW * 0.5, winY - winH * 0.5, -d * 0.515);
    const c = tx(ox + winW * 0.5, winY + winH * 0.5, -d * 0.515);
    const dd = tx(ox - winW * 0.5, winY + winH * 0.5, -d * 0.515);
    addQuad(list, a, dd, c, b, windowGlow, { layer: 4, emissive: true, fogScale: 0.38 });
  }
  for (const side of [-1, 1]) {
    for (const oz of [-d * 0.22, d * 0.22]) {
      const sa = tx(side * (w * 0.515), winY - winH * 0.5, oz - winW * 0.45);
      const sb = tx(side * (w * 0.515), winY - winH * 0.5, oz + winW * 0.45);
      const sc = tx(side * (w * 0.515), winY + winH * 0.5, oz + winW * 0.45);
      const sd = tx(side * (w * 0.515), winY + winH * 0.5, oz - winW * 0.45);
      if (side < 0) addQuad(list, sb, sc, sd, sa, windowGlow, { layer: 4, emissive: true, fogScale: 0.38 });
      else addQuad(list, sa, sd, sc, sb, windowGlow, { layer: 4, emissive: true, fogScale: 0.38 });
    }
  }

  // Optional alpine church steeple or hilltop abbey beacon tower
  if (opts.steeple || opts.lighthouse) {
    const tw = w * 0.46;
    const th = h * (opts.lighthouse ? 2.2 : 1.9);
    const tPos = tx(0, 2.4 + th * 0.5, d * 0.34);
    addBox(
      list,
      tPos.x,
      tPos.y,
      tPos.z,
      tw,
      th,
      tw,
      yaw,
      { side: [232, 220, 202], top: roofColor },
      { layer: 4 }
    );
    if (opts.lighthouse) {
      // Glowing golden lantern gallery for "THE LIGHT"
      const lPos = tx(0, 2.4 + th + 4.5, d * 0.34);
      addBox(
        list,
        lPos.x,
        lPos.y,
        lPos.z,
        tw * 1.15,
        8.5,
        tw * 1.15,
        yaw,
        { side: [255, 224, 120], top: [192, 74, 58] },
        { layer: 4, emissive: true, fogScale: 0.25 }
      );
    }
    const baseSpireY = 2.4 + th + (opts.lighthouse ? 8.8 : 0);
    const spireTip = tx(0, baseSpireY + h * 1.3, d * 0.34);
    const s0 = tx(-tw * 0.55, baseSpireY, d * 0.34 - tw * 0.55);
    const s1 = tx(tw * 0.55, baseSpireY, d * 0.34 - tw * 0.55);
    const s2 = tx(tw * 0.55, baseSpireY, d * 0.34 + tw * 0.55);
    const s3 = tx(-tw * 0.55, baseSpireY, d * 0.34 + tw * 0.55);
    const spireCol = opts.lighthouse ? [174, 68, 56] : [66, 76, 102];
    list.push(makeTri(s0, spireTip, s1, spireCol, { layer: 4 }));
    list.push(makeTri(s1, spireTip, s2, spireCol, { layer: 4 }));
    list.push(makeTri(s2, spireTip, s3, spireCol, { layer: 4 }));
    list.push(makeTri(s3, spireTip, s0, spireCol, { layer: 4 }));
  }
}

// Sculpted stone multi-arch bridge spanning the winding turquoise river
function addStoneBridge(list, z, leg) {
  const cx = riverCenterX(z, leg.id);
  const hw = riverHalfWidth(z) * 1.25;
  const span = hw * 2.15;
  const deckY = 17;
  const deckW = 24;
  const stoneLight = [166, 158, 152];
  const stoneDark = [118, 114, 116];
  const roadCol = [94, 92, 98];

  // Main bridge deck & stone parapets
  addBox(list, cx, deckY, z, span, 4.2, deckW, 0, { side: stoneLight, top: roadCol }, { layer: 4 });
  addBox(list, cx, deckY + 3.6, z - deckW * 0.44, span, 3.2, 2.4, 0, { side: stoneLight, top: [188, 180, 172] }, { layer: 4 });
  addBox(list, cx, deckY + 3.6, z + deckW * 0.44, span, 3.2, 2.4, 0, { side: stoneLight, top: [188, 180, 172] }, { layer: 4 });

  // Stone bridge piers & tapered arch buttresses standing cleanly in the river
  const piers = 4;
  for (let i = 0; i <= piers; i++) {
    const px = lerp(cx - span * 0.46, cx + span * 0.46, i / piers);
    addBox(list, px, deckY * 0.45, z, 11, deckY + 2, deckW * 1.12, 0, { side: stoneDark, top: stoneLight }, { layer: 4 });
  }
  // Arched spandrel ribs between piers
  for (let i = 0; i < piers; i++) {
    const ax = lerp(cx - span * 0.46, cx + span * 0.46, (i + 0.5) / piers);
    addBox(list, ax, deckY - 4.2, z, (span / piers) * 0.56, 3.4, deckW * 0.92, 0, { side: stoneDark, top: stoneLight }, { layer: 4 });
  }
}

// Add a paved runway with gravel apron, threshold piano keys, centerline dashes, and hangar
function addRunwayStrip(list, rw, includeTower = true) {
  const rco = Math.cos(rw.yaw);
  const rsi = Math.sin(rw.yaw);
  const rPt = (lx, ly, lz) => ({
    x: rw.x + lx * rco + lz * rsi,
    y: rw.y + ly,
    z: rw.z - lx * rsi + lz * rco,
  });

  // Gravel shoulder pad
  addQuad(
    list,
    rPt(-rw.width * 0.72, 0.25, -rw.length * 0.54),
    rPt(-rw.width * 0.72, 0.25, rw.length * 0.54),
    rPt(rw.width * 0.72, 0.25, rw.length * 0.54),
    rPt(rw.width * 0.72, 0.25, -rw.length * 0.54),
    [136, 132, 114],
    { layer: 3, fogScale: 0.85 }
  );

  // Segmented asphalt strip
  const rwSegs = 8;
  for (let i = 0; i < rwSegs; i++) {
    const z0 = lerp(-rw.length * 0.5, rw.length * 0.5, i / rwSegs);
    const z1 = lerp(-rw.length * 0.5, rw.length * 0.5, (i + 1) / rwSegs);
    const shade = i % 2 === 0 ? [54, 58, 70] : [60, 64, 78];
    addQuad(
      list,
      rPt(-rw.width * 0.5, 0.65, z0),
      rPt(-rw.width * 0.5, 0.65, z1),
      rPt(rw.width * 0.5, 0.65, z1),
      rPt(rw.width * 0.5, 0.65, z0),
      shade,
      { layer: 3, fogScale: 0.82 }
    );
  }

  // White edge stripes
  for (const side of [-1, 1]) {
    addQuad(
      list,
      rPt(side * (rw.width * 0.45) - 1.1, 0.95, -rw.length * 0.49),
      rPt(side * (rw.width * 0.45) - 1.1, 0.95, rw.length * 0.49),
      rPt(side * (rw.width * 0.45) + 1.1, 0.95, rw.length * 0.49),
      rPt(side * (rw.width * 0.45) + 1.1, 0.95, -rw.length * 0.49),
      [246, 244, 236],
      { layer: 3, emissive: true, fogScale: 0.68 }
    );
  }

  // Threshold piano keys
  for (const end of [-1, 1]) {
    const zStart = end * (rw.length * 0.465);
    const zEnd = end * (rw.length * 0.405);
    const za = Math.min(zStart, zEnd);
    const zb = Math.max(zStart, zEnd);
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const kx = k * (rw.width * 0.08);
      addQuad(
        list,
        rPt(kx - 1.4, 1.05, za),
        rPt(kx - 1.4, 1.05, zb),
        rPt(kx + 1.4, 1.05, zb),
        rPt(kx + 1.4, 1.05, za),
        [252, 250, 244],
        { layer: 3, emissive: true, fogScale: 0.62 }
      );
    }
  }

  // Centerline dashes
  for (let d = 0; d < 9; d++) {
    const za = lerp(-rw.length * 0.36, rw.length * 0.36, d / 9);
    const zb = za + rw.length * 0.04;
    addQuad(
      list,
      rPt(-1.2, 1.05, za),
      rPt(-1.2, 1.05, zb),
      rPt(1.2, 1.05, zb),
      rPt(1.2, 1.05, za),
      [252, 248, 236],
      { layer: 3, emissive: true, fogScale: 0.62 }
    );
  }

  if (includeTower) {
    const hangarPos = rPt(-rw.width * 1.18, 0, 80);
    addHouse(list, hangarPos.x, rw.y, hangarPos.z, 34, 15, 42, rw.yaw, [168, 72, 60], { chimney: false });
    const towerPos = rPt(-rw.width * 1.12, 0, 170);
    addBox(list, towerPos.x, rw.y + 15, towerPos.z, 12, 30, 12, rw.yaw, { side: [232, 224, 210], top: [198, 72, 58] }, { layer: 4 });
    addBox(list, towerPos.x, rw.y + 32, towerPos.z, 15, 7, 15, rw.yaw, { side: [255, 214, 118], top: [198, 72, 58] }, { layer: 4, emissive: true, fogScale: 0.45 });
  }

  // Return edge beacons for this runway
  const lights = [];
  for (let i = 0; i <= 7; i++) {
    const lz = lerp(-rw.length * 0.48, rw.length * 0.48, i / 7);
    lights.push(rPt(-rw.width * 0.52, 2.2, lz));
    lights.push(rPt(rw.width * 0.52, 2.2, lz));
  }
  return lights;
}

// Sculpted multi-facet alpine mountain peak with snow ridges & warm dawn rim light
function addMountainPeak(list, cx, baseY, cz, radius, height, seed, palette, opts = {}) {
  const ridges = 8;
  const shoulderY = baseY + height * 0.42;
  const snowY = baseY + height * 0.66;
  const shoulderR = radius * 0.68;
  const snowR = radius * 0.38;
  const tip = { x: cx + (seed - 0.5) * radius * 0.08, y: baseY + height, z: cz };

  const baseRing = [];
  const shoulderRing = [];
  const snowRing = [];
  for (let i = 0; i < ridges; i++) {
    const ang = (i / ridges) * Math.PI * 2 + seed * 2.4;
    const j1 = 0.82 + hash2(i + seed * 9, cx * 0.01) * 0.36;
    const j2 = 0.84 + hash2(i * 4, cz * 0.01) * 0.3;
    const j3 = 0.84 + hash2(i * 7, seed * 5) * 0.28;
    baseRing.push({
      x: cx + Math.cos(ang) * radius * j1,
      y: baseY,
      z: cz + Math.sin(ang) * radius * j1,
    });
    shoulderRing.push({
      x: cx + Math.cos(ang) * shoulderR * j2,
      y: shoulderY + (hash2(i * 2, seed) - 0.5) * height * 0.07,
      z: cz + Math.sin(ang) * shoulderR * j2,
    });
    snowRing.push({
      x: cx + Math.cos(ang) * snowR * j3,
      y: snowY + (hash2(i * 5, seed) - 0.5) * height * 0.08,
      z: cz + Math.sin(ang) * snowR * j3,
    });
  }

  const fogScale = opts.fogScale ?? 0.72;
  for (let i = 0; i < ridges; i++) {
    const next = (i + 1) % ridges;
    const rockBase = i % 2 === 0 ? palette.mtnRock : palette.mtnLit;
    const rockUpper = i % 2 === 0 ? palette.mtnLit : palette.mtnRock;
    // Lower forested-violet foothill facet
    addQuad(list, baseRing[i], shoulderRing[i], shoulderRing[next], baseRing[next], rockBase, {
      layer: 1,
      fogScale,
      gradStrength: 0.12,
    });
    // Mid rocky alpine cliff facet
    addQuad(list, shoulderRing[i], snowRing[i], snowRing[next], shoulderRing[next], rockUpper, {
      layer: 1,
      fogScale: fogScale * 0.85,
      gradStrength: 0.11,
    });
    // Sculpted snow-cap peak facet
    list.push(
      makeTri(snowRing[i], tip, snowRing[next], palette.mtnSnow, {
        layer: 1,
        fogScale: fogScale * 0.36,
        isSnow: true,
        gradStrength: 0.08,
      })
    );
  }
}

// Layered multi-lobe low-poly dawn cloud cluster
function makeCloudMesh(cx, cy, cz, scale, seed) {
  const tris = [];
  const lobes = [
    { ox: 0, oy: 0, oz: 0, rx: 1.05, ry: 0.36, rz: 0.62 },
    { ox: -0.82, oy: -0.05, oz: 0.06, rx: 0.74, ry: 0.28, rz: 0.5 },
    { ox: 0.88, oy: -0.07, oz: -0.05, rx: 0.82, ry: 0.26, rz: 0.48 },
    { ox: 0.18, oy: 0.2, oz: 0.04, rx: 0.58, ry: 0.3, rz: 0.42 },
    { ox: -0.35, oy: 0.14, oz: -0.04, rx: 0.52, ry: 0.25, rz: 0.38 },
  ];
  const topCol = [196, 134, 178];
  const botCol = [255, 194, 162];

  for (const lobe of lobes) {
    const px = cx + lobe.ox * scale;
    const py = cy + lobe.oy * scale;
    const pz = cz + lobe.oz * scale;
    const rx = lobe.rx * scale;
    const ry = lobe.ry * scale;
    const rz = lobe.rz * scale;
    const segs = 7;
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 + seed;
      ring.push({ x: px + Math.cos(a) * rx, y: py, z: pz + Math.sin(a) * rz });
    }
    const topV = { x: px, y: py + ry, z: pz };
    const botV = { x: px, y: py - ry * 0.42, z: pz };
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      tris.push(makeTri(ring[i], topV, ring[n], topCol, { layer: 0, fogScale: 0.16, alpha: 0.94, isCloud: true, gradStrength: 0.07 }));
      tris.push(makeTri(ring[n], botV, ring[i], botCol, { layer: 0, fogScale: 0.1, alpha: 0.94, isCloud: true, gradStrength: 0.07 }));
    }
  }
  return tris;
}

// Build complete static + dynamic world objects for a given postal leg
export function buildWorld(leg) {
  const staticTris = [];
  const rwSafe = leg.routes[0].runway;
  const rwRisky = leg.routes[1].runway;

  // 1. High-resolution patchwork valley terrain mesh (42 x 44) with crisp field borders
  const minX = -2150;
  const maxX = 2150;
  const minZ = -1350;
  const maxZ = 2750;
  const nx = 42;
  const nz = 44;
  const stepX = (maxX - minX) / nx;
  const stepZ = (maxZ - minZ) / nz;

  const grid = [];
  for (let iz = 0; iz <= nz; iz++) {
    const row = [];
    const z = minZ + iz * stepZ;
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * stepX;
      const jitter = iz > 0 && iz < nz && ix > 0 && ix < nx ? 1 : 0;
      const jx = jitter * (hash2(ix * 7.3, iz * 3.1) - 0.5) * stepX * 0.34;
      const jz = jitter * (hash2(ix * 2.9, iz * 11.7) - 0.5) * stepZ * 0.34;
      const px = x + jx;
      const pz = z + jz;
      const py = sampleTerrainY(px, pz, leg);
      row.push({ x: px, y: py, z: pz });
    }
    grid.push(row);
  }

  // Sunlit dawn meadow & golden farm patchwork palette
  const fieldPalette = [
    [198, 190, 68],  // warm golden barley
    [142, 174, 66],  // bright alpine grass
    [220, 186, 74],  // sunlit wheat field
    [98, 144, 68],   // olive meadow
    [164, 178, 66],  // chartreuse hillside
    [76, 126, 68],   // shaded pasture
    [182, 152, 74],  // harvested ochre plot
  ];

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      const p00 = grid[iz][ix];
      const p10 = grid[iz][ix + 1];
      const p01 = grid[iz + 1][ix];
      const p11 = grid[iz + 1][ix + 1];

      const tris = (ix + iz) % 2 === 0
        ? [[p00, p01, p11], [p00, p11, p10]]
        : [[p00, p01, p10], [p10, p01, p11]];

      // Patchwork block ID (groups 2x2 cells into coherent farm parcels with border strips)
      const parcelX = Math.floor(ix / 2);
      const parcelZ = Math.floor(iz / 2);
      const isBorder = (ix % 2 === 0 && (parcelX + parcelZ) % 3 === 0);

      for (let t = 0; t < 2; t++) {
        const [a, b, c] = tris[t];
        const mx = (a.x + b.x + c.x) / 3;
        const my = (a.y + b.y + c.y) / 3;
        const mz = (a.z + b.z + c.z) / 3;
        const rDist = Math.abs(mx - riverCenterX(mz, leg.id)) - riverHalfWidth(mz);

        let col;
        if (my < WATER_Y + 0.5) {
          col = [56, 158, 186]; // deep riverbed
        } else if (rDist < 34 && my < 20) {
          col = [206, 184, 138]; // warm sandy gravel riverbank
        } else if (my > 220) {
          col = leg.palette.mtnSnow;
        } else if (my > 118) {
          col = (ix + iz + t) % 2 === 0 ? leg.palette.mtnRock : leg.palette.mtnLit;
        } else if (isBorder && my < 48 && t === 0) {
          col = [84, 108, 58]; // hedgerow / field border strip
        } else {
          const idx = Math.floor(hash2(parcelX * 13 + t * 2, parcelZ * 17) * fieldPalette.length);
          col = fieldPalette[idx];
        }
        staticTris.push(makeTri(a, b, c, col, { layer: 2, fogScale: 0.94, gradStrength: 0.09 }));
      }
    }
  }

  // 2. Winding turquoise glacial river with sculpted banks & sunlit central shimmer ribbon
  const riverSegs = 54;
  for (let i = 0; i < riverSegs; i++) {
    const z0 = lerp(-1350, 2450, i / riverSegs);
    const z1 = lerp(-1350, 2450, (i + 1) / riverSegs);
    const cx0 = riverCenterX(z0, leg.id);
    const cx1 = riverCenterX(z1, leg.id);
    const hw0 = riverHalfWidth(z0) * 1.15;
    const hw1 = riverHalfWidth(z1) * 1.15;

    const bl0 = { x: cx0 - hw0 * 1.24, y: WATER_Y + 1.8, z: z0 };
    const l0 = { x: cx0 - hw0, y: WATER_Y, z: z0 };
    const m0 = { x: cx0, y: WATER_Y + 0.1, z: z0 };
    const r0 = { x: cx0 + hw0, y: WATER_Y, z: z0 };
    const br0 = { x: cx0 + hw0 * 1.24, y: WATER_Y + 1.8, z: z0 };

    const bl1 = { x: cx1 - hw1 * 1.24, y: WATER_Y + 1.8, z: z1 };
    const l1 = { x: cx1 - hw1, y: WATER_Y, z: z1 };
    const m1 = { x: cx1, y: WATER_Y + 0.1, z: z1 };
    const r1 = { x: cx1 + hw1, y: WATER_Y, z: z1 };
    const br1 = { x: cx1 + hw1 * 1.24, y: WATER_Y + 1.8, z: z1 };

    const bankCol = i % 2 === 0 ? [196, 174, 134] : [182, 162, 124];
    const waterEdge = i % 2 === 0 ? [48, 162, 198] : [56, 174, 208];
    const waterLight = i % 2 === 0 ? [86, 208, 232] : [72, 196, 224];

    addQuad(staticTris, bl0, bl1, l1, l0, bankCol, { layer: 3, fogScale: 0.88, gradStrength: 0.06 });
    addQuad(staticTris, r0, r1, br1, br0, bankCol, { layer: 3, fogScale: 0.88, gradStrength: 0.06 });
    addQuad(staticTris, l0, l1, m1, m0, waterEdge, { layer: 3, isWater: true, fogScale: 0.82, gradStrength: 0.08 });
    addQuad(staticTris, m0, m1, r1, r0, waterLight, { layer: 3, isWater: true, fogScale: 0.82, gradStrength: 0.08 });
  }

  // Stone arch bridge crossing the turquoise river near the village
  addStoneBridge(staticTris, leg.bridgeZ, leg);

  // 3. Multi-layered snow-capped alpine mountain skyline with dawn sun saddle on right-center
  const peaks = [
    { x: -2350, z: 2150, r: 1020, h: 980 },
    { x: -1480, z: 2620, r: 1040, h: 1060 },
    { x: -720, z: 2880, r: 960, h: 920 },
    { x: 40, z: 3150, r: 940, h: 780 },
    { x: 760, z: 2950, r: 960, h: 880 },
    { x: 1460, z: 2680, r: 1040, h: 1080 },
    { x: 2280, z: 2180, r: 1080, h: 1140 },
    // Flanking closer alpine ridges framing left & right valley slopes
    { x: -1950, z: 1120, r: 860, h: 720 },
    { x: 1980, z: 1180, r: 880, h: 760 },
    { x: -1820, z: -160, r: 760, h: 580 },
    { x: 1900, z: -120, r: 780, h: 610 },
  ];
  for (let i = 0; i < peaks.length; i++) {
    const pk = peaks[i];
    addMountainPeak(staticTris, pk.x, 18, pk.z, pk.r, pk.h, (i + 1) * 0.17 + leg.id * 0.3, leg.palette);
  }

  // 4. Both paved runways (Option 1 Safe Valley Strip + Option 2 Risky Hilltop "The Light" Strip)
  const safeLights = addRunwayStrip(staticTris, rwSafe, true);
  const riskyLights = addRunwayStrip(staticTris, rwRisky, false);

  // Hilltop Abbey / Lighthouse beacon landmark beside "THE LIGHT" runway
  const lightHouseX = rwRisky.x - 95;
  const lightHouseZ = rwRisky.z - 155;
  const lightHouseY = sampleTerrainY(lightHouseX, lightHouseZ, leg);
  addHouse(staticTris, lightHouseX, lightHouseY, lightHouseZ, 34, 22, 46, 0.22, [168, 72, 62], {
    lighthouse: true,
    chimney: true,
    wallColor: [242, 230, 212],
  });
  addHouse(staticTris, lightHouseX + 46, lightHouseY - 2, lightHouseZ + 28, 22, 14, 26, -0.18, [146, 74, 64], {
    chimney: true,
  });

  // 5. Dense cozy alpine village with warm glowing windows, varied roofs, chimneys & church spire
  const vx = leg.village.x;
  const vz = leg.village.z;
  const roofColors = [
    [176, 74, 58],
    [146, 68, 58],
    [98, 74, 86],
    [186, 94, 62],
    [126, 64, 62],
  ];
  const villagePlan = [
    { ox: -102, oz: -155, w: 26, h: 16, d: 30, yaw: 0.18, steeple: false },
    { ox: -36, oz: -172, w: 28, h: 17, d: 28, yaw: -0.22, steeple: false },
    { ox: 38, oz: -148, w: 24, h: 15, d: 26, yaw: 0.34, steeple: false },
    { ox: 105, oz: -110, w: 26, h: 16, d: 28, yaw: -0.14, steeple: false },
    { ox: -78, oz: -86, w: 24, h: 15, d: 26, yaw: 0.28, steeple: false },
    { ox: -12, oz: -78, w: 28, h: 20, d: 40, yaw: 0.08, steeple: true }, // village church
    { ox: 64, oz: -52, w: 30, h: 16, d: 28, yaw: -0.16, steeple: false },
    { ox: 128, oz: -14, w: 24, h: 15, d: 26, yaw: 0.38, steeple: false },
    { ox: -96, oz: 12, w: 25, h: 15, d: 28, yaw: 0.42, steeple: false },
    { ox: -22, oz: 28, w: 28, h: 17, d: 30, yaw: -0.26, steeple: false },
    { ox: 48, oz: 46, w: 26, h: 16, d: 26, yaw: 0.18, steeple: false },
    { ox: 112, oz: 82, w: 24, h: 14, d: 26, yaw: -0.22, steeple: false },
    { ox: -64, oz: 98, w: 26, h: 16, d: 28, yaw: 0.15, steeple: false },
    { ox: 14, oz: 118, w: 28, h: 17, d: 30, yaw: -0.28, steeple: false },
    { ox: 88, oz: 146, w: 22, h: 14, d: 24, yaw: 0.24, steeple: false },
    { ox: -114, oz: -148, w: 22, h: 14, d: 24, yaw: -0.32, steeple: false },
    { ox: 154, oz: -82, w: 24, h: 15, d: 26, yaw: 0.26, steeple: false },
    { ox: 162, oz: 36, w: 23, h: 15, d: 24, yaw: -0.18, steeple: false },
  ];
  for (let i = 0; i < villagePlan.length; i++) {
    const vp = villagePlan[i];
    const hx = vx + vp.ox;
    const hz = vz + vp.oz;
    // Keep houses slightly clear of river water
    const rcx = riverCenterX(hz, leg.id);
    const rhw = riverHalfWidth(hz);
    if (Math.abs(hx - rcx) < rhw + 26) continue;
    const hy = sampleTerrainY(hx, hz, leg);
    addHouse(staticTris, hx, hy, hz, vp.w, vp.h, vp.d, vp.yaw, roofColors[i % roofColors.length], {
      steeple: vp.steeple,
      chimney: true,
    });
  }

  // 6. Dense varied-tone alpine pine forests framing foreground slopes, riverbanks, and hills
  const treeCandidates = 380;
  for (let i = 0; i < treeCandidates; i++) {
    const rx = (hash2(i * 3.7, leg.id * 19.1) - 0.5) * 2850;
    const rz = lerp(-850, 2150, hash2(i * 7.1, leg.id * 5.3));
    const rcx = riverCenterX(rz, leg.id);
    const rhw = riverHalfWidth(rz);
    if (Math.abs(rx - rcx) < rhw + 28) continue;

    // Keep both runways clear
    if (Math.abs(rx - rwSafe.x) < rwSafe.width * 2.1 && Math.abs(rz - rwSafe.z) < rwSafe.length * 0.68) continue;
    if (Math.abs(rx - rwRisky.x) < rwRisky.width * 2.2 && Math.abs(rz - rwRisky.z) < rwRisky.length * 0.7) continue;

    // Keep village center & bridge road clear
    if (Math.hypot(rx - vx, rz - vz) < 135) continue;
    if (Math.abs(rz - leg.bridgeZ) < 42 && Math.abs(rx - rcx) < rhw + 120) continue;

    const ty = sampleTerrainY(rx, rz, leg);
    if (ty < 4 || ty > 165) continue;
    const scale = 0.82 + hash2(i * 11.3, 4.7) * 0.92;
    addPineTree(staticTris, rx, ty, rz, scale, hash2(i * 2.3, 9.1));
  }

  // 7. Layered faceted dawn clouds floating across the indigo-to-peach sky
  const cloudSeeds = [
    { x: -1220, y: 540, z: 1620, s: 230 },
    { x: -480, y: 510, z: 2150, s: 195 },
    { x: 240, y: 545, z: 2280, s: 205 },
    { x: 1060, y: 525, z: 1920, s: 245 },
    { x: -840, y: 430, z: 980, s: 155 },
    { x: 960, y: 470, z: 1180, s: 175 },
    { x: -140, y: 580, z: 1420, s: 165 },
    { x: 1580, y: 560, z: 1520, s: 220 },
  ];
  const clouds = cloudSeeds.map((c, idx) => ({
    ...c,
    speed: 4.0 + (idx % 3) * 2.1,
    tris: makeCloudMesh(0, 0, 0, c.s, idx * 0.9),
  }));

  // 8. Detailed colorful striped hot-air balloons (positioned harmoniously like mock-v4)
  const balloons = [
    { x: -560, y: 205, z: 680, r: 30, phase: 0.4, colors: [[236, 92, 66], [252, 232, 184], [78, 148, 198]] },
    { x: 640, y: 375, z: 1280, r: 38, phase: 1.7, colors: [[242, 124, 62], [254, 212, 112], [218, 76, 82]] },
    { x: -240, y: 315, z: 1920, r: 28, phase: 2.9, colors: [[68, 174, 162], [250, 214, 108], [224, 88, 78]] },
    { x: 980, y: 300, z: 2040, r: 32, phase: 4.1, colors: [[194, 96, 162], [252, 224, 136], [88, 166, 202]] },
  ];

  return {
    leg,
    staticTris,
    clouds,
    balloons,
    runwayLightsByRoute: [safeLights, riskyLights],
  };
}
