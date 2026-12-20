// Dawn alpine valley world generator: patchwork fields, turquoise river,
// violet/rose snow-capped mountains, pine forests, lit alpine village,
// runway airfields, layered low-poly clouds, drifting hot-air balloons, and 3 postal legs.

import { clamp, lerp, smoothstep, hash2, norm3, cross3, sub3 } from './math3d.js';

export const WATER_Y = 0;

export const LEGS = [
  {
    id: 1,
    code: 'KELDA',
    name: 'KELDA STRIP',
    subtitle: 'LEG 1 — MAIL TO KELDA STRIP',
    timeLimit: 185,
    fuelStart: 12.0,
    start: { x: -110, y: 215, z: -980, yaw: 0.14, pitch: -0.02, roll: -0.08, speed: 42 },
    runway: { x: 125, z: 1280, yaw: 0.04, length: 680, width: 64, y: 12 },
    rings: [
      { x: 18, y: 162, z: -220, radius: 52 },
      { x: 96, y: 108, z: 420, radius: 48 },
      { x: 118, y: 66, z: 830, radius: 44 },
    ],
    village: { x: 430, z: 1080 },
    sunDir: norm3({ x: 0.36, y: 0.21, z: 0.91 }),
    palette: {
      skyTop: '#24256e',
      skyMid: '#6850a4',
      skyWarm: '#df8aa6',
      skyHorizon: '#ffd39d',
      sunCore: '#fff6d6',
      fog: [228, 162, 168],
      mtnRock: [112, 74, 138],
      mtnLit: [188, 114, 152],
      mtnSnow: [252, 240, 246],
    },
  },
  {
    id: 2,
    code: 'TARNFORD',
    name: 'TARNFORD STRIP',
    subtitle: 'LEG 2 — MAIL TO TARNFORD CROSSING',
    timeLimit: 195,
    fuelStart: 11.4,
    start: { x: -240, y: 265, z: -1120, yaw: 0.24, pitch: -0.03, roll: 0.06, speed: 44 },
    runway: { x: 210, z: 1420, yaw: -0.05, length: 580, width: 48, y: 16 },
    rings: [
      { x: -60, y: 215, z: -420, radius: 50 },
      { x: 180, y: 165, z: 190, radius: 46 },
      { x: 225, y: 92, z: 860, radius: 42 },
    ],
    village: { x: -210, z: 1120 },
    sunDir: norm3({ x: 0.22, y: 0.19, z: 0.96 }),
    palette: {
      skyTop: '#1d2262',
      skyMid: '#59489c',
      skyWarm: '#d87d9c',
      skyHorizon: '#ffca8c',
      sunCore: '#fff3cc',
      fog: [222, 154, 166],
      mtnRock: [102, 70, 134],
      mtnLit: [182, 108, 148],
      mtnSnow: [250, 238, 248],
    },
  },
  {
    id: 3,
    code: 'FROSTHAVEN',
    name: 'FROSTHAVEN POST',
    subtitle: 'LEG 3 — MAIL TO FROSTHAVEN POST',
    timeLimit: 175,
    fuelStart: 10.6,
    start: { x: 260, y: 310, z: -1160, yaw: -0.22, pitch: -0.04, roll: -0.1, speed: 46 },
    runway: { x: -80, z: 1460, yaw: 0.06, length: 540, width: 46, y: 20 },
    rings: [
      { x: 110, y: 245, z: -480, radius: 48 },
      { x: -165, y: 175, z: 160, radius: 45 },
      { x: -102, y: 98, z: 890, radius: 41 },
    ],
    village: { x: 255, z: 1240 },
    sunDir: norm3({ x: -0.28, y: 0.22, z: 0.93 }),
    palette: {
      skyTop: '#1a1e58',
      skyMid: '#524494',
      skyWarm: '#cf749e',
      skyHorizon: '#ffc086',
      sunCore: '#ffefd0',
      fog: [216, 148, 170],
      mtnRock: [96, 68, 138],
      mtnLit: [176, 106, 154],
      mtnSnow: [248, 242, 255],
    },
  },
];

// Winding river center X as a function of Z
export function riverCenterX(z, legId = 1) {
  const phase = legId === 1 ? 0 : legId === 2 ? 1.15 : 2.3;
  const base = legId === 3 ? 250 : -340;
  return (
    base +
    Math.sin(z * 0.00125 + phase) * 195 +
    Math.cos(z * 0.00055 - 0.5 + phase) * 115
  );
}

export function riverHalfWidth(z) {
  return 108 + Math.sin(z * 0.0018 + 0.7) * 28;
}

function flatNoise(x, z) {
  return (
    Math.sin(x * 0.0021 + z * 0.0014) * 0.5 +
    Math.cos(x * 0.0011 - z * 0.0023) * 0.35 +
    Math.sin((x - z) * 0.0008) * 0.15
  );
}

// Smooth heightfield flattened cleanly around the runway and river channel
export function sampleTerrainY(x, z, leg) {
  const rw = leg.runway;
  const rcx = riverCenterX(z, leg.id);
  const rhw = riverHalfWidth(z);
  const distRiver = Math.abs(x - rcx);

  // Rolling valley floor rising into dramatic alpine ridges on sides and far horizon
  const lateral = Math.abs(x - rw.x * 0.35);
  const valleyRise = Math.pow(clamp((lateral - 460) / 1450, 0, 2.2), 1.68) * 420;
  const farHorizonRise = smoothstep(1850, 3900, z) * 560;
  const backRise = smoothstep(-1450, -3200, z) * 320;
  const ridgeDetail =
    Math.abs(Math.sin(x * 0.0016 + 0.6) * Math.cos(z * 0.0013 - 0.3)) *
    (95 + valleyRise * 0.62 + farHorizonRise * 0.45);
  const gentleRoll = (flatNoise(x, z) * 0.5 + 0.5) * 32;

  let h = 11 + gentleRoll + valleyRise + farHorizonRise + backRise + ridgeDetail * smoothstep(380, 1200, lateral + Math.max(0, z - 1650));

  // Carve river valley & banks
  const bankBlend = smoothstep(rhw * 0.85, rhw + 190, distRiver);
  h = lerp(WATER_Y - 6, h, bankBlend);

  // Flatten runway plateau gently
  const dx = x - rw.x;
  const dz = z - rw.z;
  const cy = Math.cos(-rw.yaw);
  const sy = Math.sin(-rw.yaw);
  const lx = dx * cy - dz * sy;
  const lz = dx * sy + dz * cy;
  const padX = Math.max(0, Math.abs(lx) - (rw.width * 1.45));
  const padZ = Math.max(0, Math.abs(lz) - (rw.length * 0.62));
  const padDist = Math.hypot(padX, padZ);
  const flatBlend = smoothstep(0, 220, padDist);
  h = lerp(rw.y, h, flatBlend);

  // Flatten village bench softly
  const vDist = Math.hypot(x - leg.village.x, z - leg.village.z);
  const vBlend = smoothstep(80, 290, vDist);
  h = lerp(rw.y + 5, h, vBlend);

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

// Add a low-poly conical pine tree (2 stacked tiers + dark trunk)
function addPineTree(list, x, y, z, scale, seed) {
  const trunkH = 5.5 * scale;
  const r1 = 8.2 * scale;
  const h1 = 15 * scale;
  const r2 = 5.8 * scale;
  const h2 = 13 * scale;
  const sides = 5;
  const hueShift = (seed - 0.5) * 18;
  const foliageA = [34 + hueShift * 0.4, 96 + hueShift, 68 + hueShift * 0.3];
  const foliageB = [24 + hueShift * 0.3, 76 + hueShift * 0.8, 58 + hueShift * 0.3];

  const baseY = y + trunkH * 0.6;
  const tip1 = { x, y: baseY + h1, z };
  const base2Y = baseY + h1 * 0.58;
  const tip2 = { x, y: base2Y + h2, z };

  for (let i = 0; i < sides; i++) {
    const a0 = (i / sides) * Math.PI * 2 + seed * 3;
    const a1 = ((i + 1) / sides) * Math.PI * 2 + seed * 3;
    const p0 = { x: x + Math.cos(a0) * r1, y: baseY, z: z + Math.sin(a0) * r1 };
    const p1 = { x: x + Math.cos(a1) * r1, y: baseY, z: z + Math.sin(a1) * r1 };
    list.push(makeTri(p0, tip1, p1, i % 2 === 0 ? foliageA : foliageB, { layer: 4, fogScale: 0.92 }));

    const q0 = { x: x + Math.cos(a0) * r2, y: base2Y, z: z + Math.sin(a0) * r2 };
    const q1 = { x: x + Math.cos(a1) * r2, y: base2Y, z: z + Math.sin(a1) * r2 };
    list.push(makeTri(q0, tip2, q1, i % 2 === 0 ? foliageB : foliageA, { layer: 4, fogScale: 0.92 }));
  }
}

// Add an alpine cottage with pitched roof and warm glowing windows
function addHouse(list, x, y, z, w, h, d, yaw, roofColor, hasSteeple = false) {
  const wallColor = [232, 218, 196];
  const windowGlow = [255, 206, 102];
  addBox(list, x, y + h * 0.5, z, w, h, d, yaw, { side: wallColor, top: roofColor }, { layer: 4 });

  // Pitched roof prism
  const co = Math.cos(yaw);
  const si = Math.sin(yaw);
  const tx = (lx, ly, lz) => ({
    x: x + lx * co + lz * si,
    y: y + ly,
    z: z - lx * si + lz * co,
  });
  const ow = w * 0.58;
  const od = d * 0.56;
  const rBase = h;
  const rPeak = h + w * 0.42;

  const fl = tx(-ow, rBase, -od);
  const fr = tx(ow, rBase, -od);
  const bl = tx(-ow, rBase, od);
  const br = tx(ow, rBase, od);
  const fTop = tx(0, rPeak, -od);
  const bTop = tx(0, rPeak, od);

  addQuad(list, fl, fTop, bTop, bl, roofColor, { layer: 4 });
  addQuad(list, fr, br, bTop, fTop, roofColor, { layer: 4 });
  list.push(makeTri(fl, fr, fTop, wallColor, { layer: 4 }));
  list.push(makeTri(br, bl, bTop, wallColor, { layer: 4 }));

  // Warm glowing windows on front (-z) and sides
  const winW = w * 0.19;
  const winH = h * 0.28;
  const winY = h * 0.52;
  const offsets = [-w * 0.23, w * 0.23];
  for (const ox of offsets) {
    const a = tx(ox - winW * 0.5, winY - winH * 0.5, -d * 0.51);
    const b = tx(ox + winW * 0.5, winY - winH * 0.5, -d * 0.51);
    const c = tx(ox + winW * 0.5, winY + winH * 0.5, -d * 0.51);
    const dd = tx(ox - winW * 0.5, winY + winH * 0.5, -d * 0.51);
    addQuad(list, a, dd, c, b, windowGlow, { layer: 4, emissive: true, fogScale: 0.45 });
  }
  const sa = tx(-w * 0.51, winY - winH * 0.5, -d * 0.14);
  const sb = tx(-w * 0.51, winY - winH * 0.5, d * 0.14);
  const sc = tx(-w * 0.51, winY + winH * 0.5, d * 0.14);
  const sd = tx(-w * 0.51, winY + winH * 0.5, -d * 0.14);
  addQuad(list, sb, sc, sd, sa, windowGlow, { layer: 4, emissive: true, fogScale: 0.45 });

  if (hasSteeple) {
    const tw = w * 0.44;
    const th = h * 1.9;
    addBox(list, x, y + th * 0.5, z + d * 0.35, tw, th, tw, yaw, { side: [224, 212, 194], top: roofColor }, { layer: 4 });
    const spireBase = y + th;
    const spireTip = tx(0, th + h * 1.35, d * 0.35);
    const s0 = tx(-tw * 0.52, th, d * 0.35 - tw * 0.52);
    const s1 = tx(tw * 0.52, th, d * 0.35 - tw * 0.52);
    const s2 = tx(tw * 0.52, th, d * 0.35 + tw * 0.52);
    const s3 = tx(-tw * 0.52, th, d * 0.35 + tw * 0.52);
    const spireCol = [74, 82, 108];
    list.push(makeTri(s0, spireTip, s1, spireCol, { layer: 4 }));
    list.push(makeTri(s1, spireTip, s2, spireCol, { layer: 4 }));
    list.push(makeTri(s2, spireTip, s3, spireCol, { layer: 4 }));
    list.push(makeTri(s3, spireTip, s0, spireCol, { layer: 4 }));
    void spireBase;
  }
}

// Dramatic low-poly mountain peak with sunlit snow cap
function addMountainPeak(list, cx, baseY, cz, radius, height, seed, palette) {
  const ridges = 7;
  const midY = baseY + height * 0.64;
  const midR = radius * 0.41;
  const tip = { x: cx + (seed - 0.5) * radius * 0.1, y: baseY + height, z: cz };

  const baseRing = [];
  const snowRing = [];
  for (let i = 0; i < ridges; i++) {
    const ang = (i / ridges) * Math.PI * 2 + seed * 2.4;
    const j1 = 0.8 + hash2(i + seed * 9, cx * 0.01) * 0.42;
    const j2 = 0.84 + hash2(i * 3, cz * 0.01) * 0.32;
    baseRing.push({
      x: cx + Math.cos(ang) * radius * j1,
      y: baseY,
      z: cz + Math.sin(ang) * radius * j1,
    });
    snowRing.push({
      x: cx + Math.cos(ang) * midR * j2,
      y: midY + (hash2(i * 5, seed) - 0.5) * height * 0.09,
      z: cz + Math.sin(ang) * midR * j2,
    });
  }

  for (let i = 0; i < ridges; i++) {
    const next = (i + 1) % ridges;
    const rockCol = i % 2 === 0 ? palette.mtnRock : palette.mtnLit;
    // Lower rock slope
    addQuad(list, baseRing[i], snowRing[i], snowRing[next], baseRing[next], rockCol, {
      layer: 1,
      fogScale: 0.78,
    });
    // Snow cap facet
    list.push(
      makeTri(snowRing[i], tip, snowRing[next], palette.mtnSnow, {
        layer: 1,
        fogScale: 0.32,
        isSnow: true,
      })
    );
  }
}

// Faceted low-poly cloud cluster lit peach underneath, violet-rose on top
function makeCloudMesh(cx, cy, cz, scale, seed) {
  const tris = [];
  const lobes = [
    { ox: 0, oy: 0, oz: 0, rx: 1.0, ry: 0.42, rz: 0.65 },
    { ox: -0.78, oy: -0.06, oz: 0.08, rx: 0.72, ry: 0.32, rz: 0.54 },
    { ox: 0.82, oy: -0.08, oz: -0.06, rx: 0.78, ry: 0.3, rz: 0.52 },
    { ox: 0.16, oy: 0.22, oz: 0.05, rx: 0.58, ry: 0.34, rz: 0.44 },
  ];
  const topCol = [188, 134, 174];
  const botCol = [255, 198, 174];

  for (const lobe of lobes) {
    const px = cx + lobe.ox * scale;
    const py = cy + lobe.oy * scale;
    const pz = cz + lobe.oz * scale;
    const rx = lobe.rx * scale;
    const ry = lobe.ry * scale;
    const rz = lobe.rz * scale;
    const segs = 6;
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2 + seed;
      ring.push({ x: px + Math.cos(a) * rx, y: py, z: pz + Math.sin(a) * rz });
    }
    const topV = { x: px, y: py + ry, z: pz };
    const botV = { x: px, y: py - ry * 0.45, z: pz };
    for (let i = 0; i < segs; i++) {
      const n = (i + 1) % segs;
      tris.push(makeTri(ring[i], topV, ring[n], topCol, { layer: 0, fogScale: 0.18, alpha: 0.94, isCloud: true }));
      tris.push(makeTri(ring[n], botV, ring[i], botCol, { layer: 0, fogScale: 0.12, alpha: 0.94, isCloud: true }));
    }
  }
  return tris;
}

// Build complete static + dynamic world objects for a given postal leg
export function buildWorld(leg) {
  const staticTris = [];
  const rw = leg.runway;

  // 1. Valley terrain patchwork mesh + winding turquoise river
  const minX = -2100;
  const maxX = 2100;
  const minZ = -1450;
  const maxZ = 2750;
  const nx = 34;
  const nz = 36;
  const stepX = (maxX - minX) / nx;
  const stepZ = (maxZ - minZ) / nz;

  const grid = [];
  for (let iz = 0; iz <= nz; iz++) {
    const row = [];
    const z = minZ + iz * stepZ;
    for (let ix = 0; ix <= nx; ix++) {
      const x = minX + ix * stepX;
      // Subtle vertex jitter for authentic low-poly facets (keep runway/border clean)
      const jitter = iz > 0 && iz < nz && ix > 0 && ix < nx ? 1 : 0;
      const jx = jitter * (hash2(ix * 7.3, iz * 3.1) - 0.5) * stepX * 0.36;
      const jz = jitter * (hash2(ix * 2.9, iz * 11.7) - 0.5) * stepZ * 0.36;
      const px = x + jx;
      const pz = z + jz;
      const py = sampleTerrainY(px, pz, leg);
      row.push({ x: px, y: py, z: pz });
    }
    grid.push(row);
  }

  // Golden-green dawn meadow patchwork palette (vibrant sunlit alpine fields)
  const fieldPalette = [
    [194, 198, 72],  // sunlit golden meadow
    [144, 178, 68],  // bright spring grass
    [216, 194, 82],  // warm golden wheat
    [108, 152, 74],  // alpine olive pasture
    [168, 184, 70],  // sunlit chartreuse slope
    [88, 138, 76],   // shaded valley meadow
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

      for (let t = 0; t < 2; t++) {
        const [a, b, c] = tris[t];
        const mx = (a.x + b.x + c.x) / 3;
        const my = (a.y + b.y + c.y) / 3;
        const mz = (a.z + b.z + c.z) / 3;
        const rDist = Math.abs(mx - riverCenterX(mz, leg.id)) - riverHalfWidth(mz);

        let col;
        if (my < WATER_Y + 0.5) {
          col = [78, 174, 192]; // riverbed shallow turquoise
        } else if (rDist < 36 && my < 18) {
          col = [212, 190, 146]; // sandy river bank
        } else if (my > 215) {
          col = leg.palette.mtnSnow;
        } else if (my > 105) {
          col = (ix + iz + t) % 2 === 0 ? leg.palette.mtnRock : leg.palette.mtnLit;
        } else {
          const idx = Math.floor(hash2(ix * 13 + t * 5, iz * 17) * fieldPalette.length);
          col = fieldPalette[idx];
        }
        staticTris.push(makeTri(a, b, c, col, { layer: 2, fogScale: 0.95 }));
      }
    }
  }

  // 2. Winding turquoise river ribbon with bright sunlit center & shallow edges
  const riverSegs = 44;
  for (let i = 0; i < riverSegs; i++) {
    const z0 = lerp(-1450, 2550, i / riverSegs);
    const z1 = lerp(-1450, 2550, (i + 1) / riverSegs);
    const cx0 = riverCenterX(z0, leg.id);
    const cx1 = riverCenterX(z1, leg.id);
    const hw0 = riverHalfWidth(z0) * 1.18;
    const hw1 = riverHalfWidth(z1) * 1.18;

    const l0 = { x: cx0 - hw0, y: WATER_Y, z: z0 };
    const m0 = { x: cx0, y: WATER_Y, z: z0 };
    const r0 = { x: cx0 + hw0, y: WATER_Y, z: z0 };
    const l1 = { x: cx1 - hw1, y: WATER_Y, z: z1 };
    const m1 = { x: cx1, y: WATER_Y, z: z1 };
    const r1 = { x: cx1 + hw1, y: WATER_Y, z: z1 };

    const waterLight = i % 2 === 0 ? [98, 224, 240] : [82, 212, 232];
    const waterEdge = i % 2 === 0 ? [68, 194, 218] : [78, 206, 228];
    addQuad(staticTris, l0, l1, m1, m0, waterEdge, { layer: 3, isWater: true, fogScale: 0.85 });
    addQuad(staticTris, m0, m1, r1, r0, waterLight, { layer: 3, isWater: true, fogScale: 0.85 });
  }

  // 3. Dramatic snow-capped low-poly mountain skyline (framing left, center-far, right)
  const peaks = [
    { x: -2450, z: 2550, r: 920, h: 980 },
    { x: -1580, z: 3150, r: 960, h: 1080 },
    { x: -760, z: 3450, r: 880, h: 920 },
    { x: 180, z: 3850, r: 980, h: 740 },  // lower dawn sun saddle in center-right!
    { x: 1220, z: 3350, r: 960, h: 1060 },
    { x: 2240, z: 2750, r: 1020, h: 1180 },
    { x: -2150, z: 1250, r: 840, h: 780 },
    { x: 2280, z: 1350, r: 860, h: 820 },
    { x: -1950, z: -200, r: 780, h: 640 },
    { x: 2050, z: -150, r: 820, h: 680 },
  ];
  for (let i = 0; i < peaks.length; i++) {
    const pk = peaks[i];
    addMountainPeak(staticTris, pk.x, 20, pk.z, pk.r, pk.h, (i + 1) * 0.17 + leg.id * 0.3, leg.palette);
  }

  // 4. Paved asphalt runway + white threshold piano keys + dashed centerline + edge lights + airfield tower/hangar
  const rco = Math.cos(rw.yaw);
  const rsi = Math.sin(rw.yaw);
  const rPt = (lx, ly, lz) => ({
    x: rw.x + lx * rco + lz * rsi,
    y: rw.y + ly,
    z: rw.z - lx * rsi + lz * rco,
  });

  // Gravel shoulder pad
  addQuad(
    staticTris,
    rPt(-rw.width * 0.72, 0.25, -rw.length * 0.54),
    rPt(-rw.width * 0.72, 0.25, rw.length * 0.54),
    rPt(rw.width * 0.72, 0.25, rw.length * 0.54),
    rPt(rw.width * 0.72, 0.25, -rw.length * 0.54),
    [136, 134, 118],
    { layer: 3, fogScale: 0.85 }
  );

  // Dark asphalt runway segmented so near-plane & painter depth are super clean
  const rwSegs = 8;
  for (let i = 0; i < rwSegs; i++) {
    const z0 = lerp(-rw.length * 0.5, rw.length * 0.5, i / rwSegs);
    const z1 = lerp(-rw.length * 0.5, rw.length * 0.5, (i + 1) / rwSegs);
    const shade = i % 2 === 0 ? [58, 62, 74] : [64, 68, 82];
    addQuad(
      staticTris,
      rPt(-rw.width * 0.5, 0.65, z0),
      rPt(-rw.width * 0.5, 0.65, z1),
      rPt(rw.width * 0.5, 0.65, z1),
      rPt(rw.width * 0.5, 0.65, z0),
      shade,
      { layer: 3, fogScale: 0.82 }
    );
  }

  // Side white runway border stripes
  for (const side of [-1, 1]) {
    addQuad(
      staticTris,
      rPt(side * (rw.width * 0.45) - 1.1, 0.95, -rw.length * 0.49),
      rPt(side * (rw.width * 0.45) - 1.1, 0.95, rw.length * 0.49),
      rPt(side * (rw.width * 0.45) + 1.1, 0.95, rw.length * 0.49),
      rPt(side * (rw.width * 0.45) + 1.1, 0.95, -rw.length * 0.49),
      [246, 244, 236],
      { layer: 3, emissive: true, fogScale: 0.68 }
    );
  }

  // Threshold piano keys at both ends
  for (const end of [-1, 1]) {
    const zStart = end * (rw.length * 0.465);
    const zEnd = end * (rw.length * 0.405);
    const za = Math.min(zStart, zEnd);
    const zb = Math.max(zStart, zEnd);
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const kx = k * 5.2;
      addQuad(
        staticTris,
        rPt(kx - 1.5, 1.05, za),
        rPt(kx - 1.5, 1.05, zb),
        rPt(kx + 1.5, 1.05, zb),
        rPt(kx + 1.5, 1.05, za),
        [252, 250, 244],
        { layer: 3, emissive: true, fogScale: 0.62 }
      );
    }
  }

  // Centerline dashes
  for (let d = 0; d < 9; d++) {
    const za = lerp(-rw.length * 0.36, rw.length * 0.36, d / 9);
    const zb = za + 26;
    addQuad(
      staticTris,
      rPt(-1.3, 1.05, za),
      rPt(-1.3, 1.05, zb),
      rPt(1.3, 1.05, zb),
      rPt(1.3, 1.05, za),
      [252, 248, 236],
      { layer: 3, emissive: true, fogScale: 0.62 }
    );
  }

  // Airfield hangar + red-white control tower beside runway
  const hangarPos = rPt(rw.width * 1.18, 0, 120);
  addHouse(staticTris, hangarPos.x, rw.y, hangarPos.z, 34, 15, 42, rw.yaw, [168, 74, 62], false);
  const towerPos = rPt(rw.width * 1.12, 0, 210);
  addBox(staticTris, towerPos.x, rw.y + 15, towerPos.z, 12, 30, 12, rw.yaw, { side: [232, 224, 210], top: [198, 72, 58] }, { layer: 4 });
  addBox(staticTris, towerPos.x, rw.y + 32, towerPos.z, 15, 7, 15, rw.yaw, { side: [255, 212, 118], top: [198, 72, 58] }, { layer: 4, emissive: true, fogScale: 0.5 });

  // 5. Cozy alpine village with glowing warm windows & church steeple
  const vx = leg.village.x;
  const vz = leg.village.z;
  const roofColors = [
    [168, 76, 62],
    [142, 70, 60],
    [102, 76, 84],
    [176, 94, 66],
  ];
  const villagePlan = [
    { ox: -72, oz: -115, w: 26, h: 16, d: 30, yaw: 0.18, steeple: false },
    { ox: 8, oz: -148, w: 28, h: 17, d: 28, yaw: -0.22, steeple: false },
    { ox: 75, oz: -86, w: 24, h: 15, d: 26, yaw: 0.35, steeple: false },
    { ox: -18, oz: -40, w: 26, h: 19, d: 38, yaw: 0.08, steeple: true }, // village church
    { ox: 64, oz: 12, w: 30, h: 16, d: 26, yaw: -0.14, steeple: false },
    { ox: -84, oz: 28, w: 24, h: 15, d: 28, yaw: 0.42, steeple: false },
    { ox: 14, oz: 95, w: 28, h: 17, d: 30, yaw: -0.28, steeple: false },
    { ox: 96, oz: 112, w: 22, h: 14, d: 24, yaw: 0.24, steeple: false },
    { ox: -52, oz: 136, w: 25, h: 15, d: 26, yaw: -0.12, steeple: false },
    { ox: -118, oz: -42, w: 22, h: 14, d: 24, yaw: 0.3, steeple: false },
  ];
  for (let i = 0; i < villagePlan.length; i++) {
    const vp = villagePlan[i];
    const hx = vx + vp.ox;
    const hz = vz + vp.oz;
    const hy = sampleTerrainY(hx, hz, leg);
    addHouse(staticTris, hx, hy, hz, vp.w, vp.h, vp.d, vp.yaw, roofColors[i % roofColors.length], vp.steeple);
  }

  // 6. Low-poly pine forest clusters lining the riverbanks, village, and hillsides
  const treeCandidates = 190;
  for (let i = 0; i < treeCandidates; i++) {
    const rx = (hash2(i * 3.7, leg.id * 19.1) - 0.5) * 2600;
    const rz = lerp(-850, 2150, hash2(i * 7.1, leg.id * 5.3));
    const rcx = riverCenterX(rz, leg.id);
    const rhw = riverHalfWidth(rz);
    if (Math.abs(rx - rcx) < rhw + 24) continue;

    // Keep runway and immediate approach clear
    const dRwX = Math.abs(rx - rw.x);
    const dRwZ = Math.abs(rz - rw.z);
    if (dRwX < rw.width * 2.1 && dRwZ < rw.length * 0.72) continue;

    // Keep village center clear
    if (Math.hypot(rx - vx, rz - vz) < 120) continue;

    const ty = sampleTerrainY(rx, rz, leg);
    if (ty < 4 || ty > 150) continue;
    const scale = 0.85 + hash2(i * 11.3, 4.7) * 0.85;
    addPineTree(staticTris, rx, ty, rz, scale, hash2(i * 2.3, 9.1));
  }

  // 7. Layered low-poly dawn clouds floating across the valley sky
  const cloudSeeds = [
    { x: -1250, y: 520, z: 1650, s: 220 },
    { x: -420, y: 490, z: 2250, s: 185 },
    { x: 480, y: 550, z: 2450, s: 215 },
    { x: 1320, y: 510, z: 1850, s: 240 },
    { x: -820, y: 420, z: 950, s: 150 },
    { x: 920, y: 460, z: 1120, s: 170 },
    { x: -160, y: 575, z: 1380, s: 155 },
  ];
  const clouds = cloudSeeds.map((c, idx) => ({
    ...c,
    speed: 4.5 + (idx % 3) * 2.2,
    tris: makeCloudMesh(0, 0, 0, c.s, idx * 0.9),
  }));

  // 8. Drifting colorful striped hot-air balloons over the valley
  const balloons = [
    { x: -580, y: 270, z: 1320, r: 34, phase: 0.2, colors: [[234, 86, 72], [250, 232, 188], [96, 152, 206]] },
    { x: -185, y: 245, z: 1840, r: 30, phase: 1.5, colors: [[72, 174, 158], [248, 206, 98], [218, 92, 82]] },
    { x: 640, y: 285, z: 1680, r: 36, phase: 2.8, colors: [[242, 128, 72], [252, 236, 198], [214, 78, 88]] },
    { x: 890, y: 235, z: 2140, r: 28, phase: 4.1, colors: [[196, 102, 166], [248, 214, 126], [88, 166, 196]] },
    { x: 255, y: 210, z: 2220, r: 24, phase: 5.0, colors: [[92, 166, 216], [252, 224, 146], [224, 96, 86]] },
  ];

  // Runway edge beacons for warm dawn landing guidance
  const runwayLights = [];
  for (let i = 0; i <= 7; i++) {
    const lz = lerp(-rw.length * 0.48, rw.length * 0.48, i / 7);
    runwayLights.push(rPt(-rw.width * 0.52, 2.2, lz));
    runwayLights.push(rPt(rw.width * 0.52, 2.2, lz));
  }

  return {
    leg,
    staticTris,
    clouds,
    balloons,
    runwayLights,
  };
}
