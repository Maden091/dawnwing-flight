// Parametric 3D bush-plane airframe generator (DP-27 / "04") and golden holographic
// ghost-plane route-preview builder for DAWNPOST v4.

import { basisFromEuler, norm3, cross3, sub3 } from './math3d.js';

const AIRFRAME_PAINT = {
  ivory: [248, 238, 218],
  ivoryMid: [240, 228, 204],
  ivoryBelly: [220, 206, 186],
  vermilion: [234, 82, 62],
  vermilionShade: [188, 56, 44],
  seamGray: [174, 160, 142],
  canopyDark: [42, 54, 76],
  canopyReflect: [116, 146, 184],
  jacketBlue: [56, 78, 108],
  pilotSkin: [232, 188, 154],
  steel: [52, 58, 68],
  hubAlloy: [196, 204, 214],
  rubber: [30, 34, 42],
  propWood: [62, 50, 48],
};

function createAirframeBuilder() {
  const facets = [];

  function tri(v0, v1, v2, color, flags = {}) {
    facets.push({
      v: [v0, v1, v2],
      color,
      emissive: Boolean(flags.emissive),
      doubleSided: Boolean(flags.doubleSided),
      alpha: flags.alpha ?? 1,
      smoothGrad: flags.smoothGrad !== false,
    });
  }

  function quad(v0, v1, v2, v3, color, flags = {}) {
    tri(v0, v1, v2, color, flags);
    tri(v0, v2, v3, color, flags);
  }

  function octagonRing(z, halfW, yLow, yHigh, bevel) {
    return [
      { x: -halfW + bevel, y: yLow, z },
      { x: halfW - bevel, y: yLow, z },
      { x: halfW, y: yLow + bevel, z },
      { x: halfW, y: yHigh - bevel, z },
      { x: halfW - bevel, y: yHigh, z },
      { x: -halfW + bevel, y: yHigh, z },
      { x: -halfW, y: yHigh - bevel, z },
      { x: -halfW, y: yLow + bevel, z },
    ];
  }

  function loftFuselage(secA, secB, skin) {
    const rA = octagonRing(...secA);
    const rB = octagonRing(...secB);
    const tones = [
      skin.bot, skin.bot, skin.side, skin.top,
      skin.top, skin.top, skin.side, skin.bot,
    ];
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      quad(rA[i], rB[i], rB[next], rA[next], tones[i]);
    }
  }

  function addCamberedWing(span, elev, chord, thickness, upperRgb, lowerRgb) {
    const [xA, xB] = span;
    const [yA, yB] = elev;
    const [zBackA, zFrontA, zBackB, zFrontB] = chord;
    const halfT = thickness * 0.5;
    const zSparA = zBackA + (zFrontA - zBackA) * 0.64;
    const zSparB = zBackB + (zFrontB - zBackB) * 0.64;

    const topA = [
      { x: xA, y: yA + halfT * 0.35, z: zBackA },
      { x: xA, y: yA + halfT * 1.18, z: zSparA },
      { x: xA, y: yA + halfT * 0.1, z: zFrontA },
    ];
    const topB = [
      { x: xB, y: yB + halfT * 0.35, z: zBackB },
      { x: xB, y: yB + halfT * 1.18, z: zSparB },
      { x: xB, y: yB + halfT * 0.1, z: zFrontB },
    ];
    const botA = [
      { x: xA, y: yA - halfT * 0.45, z: zBackA },
      { x: xA, y: yA - halfT * 0.72, z: zSparA },
      { x: xA, y: yA - halfT * 0.32, z: zFrontA },
    ];
    const botB = [
      { x: xB, y: yB - halfT * 0.45, z: zBackB },
      { x: xB, y: yB - halfT * 0.72, z: zSparB },
      { x: xB, y: yB - halfT * 0.32, z: zFrontB },
    ];

    quad(topA[0], topA[1], topB[1], topB[0], upperRgb);
    quad(topA[1], topA[2], topB[2], topB[1], upperRgb);
    quad(botB[0], botB[1], botA[1], botA[0], lowerRgb);
    quad(botB[1], botB[2], botA[2], botA[1], lowerRgb);
    quad(topA[2], botA[2], botB[2], topB[2], upperRgb);
    quad(topB[0], botB[0], botA[0], topA[0], lowerRgb);
    quad(topB[0], topB[1], botB[1], botB[0], upperRgb);
    quad(topB[1], topB[2], botB[2], botB[1], upperRgb);
    quad(botA[0], botA[1], topA[1], topA[0], upperRgb);
    quad(botA[1], botA[2], topA[2], topA[1], upperRgb);
  }

  return { facets, tri, quad, loftFuselage, addCamberedWing };
}

function assembleBushPlaneMesh() {
  const b = createAirframeBuilder();
  const P = AIRFRAME_PAINT;

  // 1. Chamfered multi-station fuselage from tailpost to tapered coral cowling
  const stations = [
    [[-5.55, 0.22, 0.08, 0.72, 0.07], [-3.1, 0.62, -0.34, 0.96, 0.14], { side: P.ivory, top: P.ivory, bot: P.ivoryBelly }],
    [[-3.1, 0.62, -0.34, 0.96, 0.14], [-0.9, 0.94, -0.64, 1.18, 0.18], { side: P.ivory, top: P.ivory, bot: P.ivoryBelly }],
    [[-0.9, 0.94, -0.64, 1.18, 0.18], [1.55, 0.98, -0.7, 1.24, 0.18], { side: P.ivory, top: P.ivory, bot: P.ivoryBelly }],
    [[1.55, 0.98, -0.7, 1.24, 0.18], [3.25, 0.84, -0.58, 0.88, 0.2], { side: P.ivory, top: P.vermilion, bot: P.ivoryBelly }],
    [[3.25, 0.84, -0.58, 0.88, 0.2], [4.45, 0.56, -0.3, 0.54, 0.18], { side: P.vermilion, top: P.vermilion, bot: P.vermilionShade }],
  ];
  for (const [s0, s1, skin] of stations) b.loftFuselage(s0, s1, skin);

  // Tailpost bulkhead
  b.quad(
    { x: -0.2, y: 0.08, z: -5.55 },
    { x: -0.2, y: 0.72, z: -5.55 },
    { x: 0.2, y: 0.72, z: -5.55 },
    { x: 0.2, y: 0.08, z: -5.55 },
    P.ivoryBelly
  );

  // 8-facet coral nose spinner
  const noseTip = { x: 0, y: 0.12, z: 5.18 };
  const spinnerRing = Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2;
    return { x: Math.cos(a) * 0.36, y: 0.12 + Math.sin(a) * 0.34, z: 4.44 };
  });
  for (let k = 0; k < 8; k++) {
    b.tri(spinnerRing[k], spinnerRing[(k + 1) % 8], noseTip, k % 2 === 0 ? P.vermilion : P.vermilionShade);
  }

  // Side livery stripe + cabin door windows + glints + door seam
  for (const side of [-1, 1]) {
    const stripeSegs = [
      [{ x: side * 0.25, y: 0.22, z: -5.45 }, { x: side * 0.65, y: 0.04, z: -3.05 }, { x: side * 0.65, y: 0.22, z: -3.05 }, { x: side * 0.25, y: 0.36, z: -5.45 }],
      [{ x: side * 0.65, y: 0.04, z: -3.05 }, { x: side * 1.005, y: -0.06, z: 1.55 }, { x: side * 1.005, y: 0.18, z: 1.55 }, { x: side * 0.65, y: 0.22, z: -3.05 }],
    ];
    for (const [q0, q1, q2, q3] of stripeSegs) {
      if (side > 0) b.quad(q0, q3, q2, q1, P.vermilion);
      else b.quad(q1, q2, q3, q0, P.vermilion);
    }

    const wx = side * 1.01;
    const winMain = [{ x: wx, y: 0.34, z: -0.45 }, { x: wx, y: 0.34, z: 1.32 }, { x: wx, y: 1.02, z: 1.12 }, { x: wx, y: 1.02, z: -0.45 }];
    const winGlint = [{ x: wx * 1.005, y: 0.84, z: -0.35 }, { x: wx * 1.005, y: 0.84, z: 1.08 }, { x: wx * 1.005, y: 0.96, z: 1.02 }, { x: wx * 1.005, y: 0.96, z: -0.35 }];
    const winAft = [{ x: side * 0.78, y: 0.36, z: -2.15 }, { x: side * 0.96, y: 0.36, z: -0.72 }, { x: side * 0.96, y: 0.96, z: -0.72 }, { x: side * 0.78, y: 0.88, z: -2.05 }];
    const doorSeam = [{ x: wx * 1.006, y: -0.52, z: -0.58 }, { x: wx * 1.006, y: -0.52, z: -0.52 }, { x: wx * 1.006, y: 1.02, z: -0.52 }, { x: wx * 1.006, y: 1.02, z: -0.58 }];

    const emitSide = (pts, col, opts) => (side > 0 ? b.quad(pts[0], pts[3], pts[2], pts[1], col, opts) : b.quad(pts[1], pts[2], pts[3], pts[0], col, opts));
    emitSide(winMain, P.canopyDark);
    emitSide(winGlint, P.canopyReflect, { alpha: 0.55 });
    emitSide(winAft, P.canopyDark);
    emitSide(doorSeam, P.seamGray);
  }

  // Aft panoramic window, front windscreen, and pilot bust inside cockpit
  b.quad({ x: -0.68, y: 0.98, z: -1.85 }, { x: 0.68, y: 0.98, z: -1.85 }, { x: 0.78, y: 1.24, z: -0.82 }, { x: -0.78, y: 1.24, z: -0.82 }, P.canopyDark);
  b.quad({ x: -0.84, y: 0.58, z: 2.04 }, { x: 0.84, y: 0.58, z: 2.04 }, { x: 0.9, y: 1.24, z: 1.28 }, { x: -0.9, y: 1.24, z: 1.28 }, P.canopyDark);
  b.quad({ x: -0.24, y: 0.65, z: -0.2 }, { x: 0.24, y: 0.65, z: -0.2 }, { x: 0.2, y: 0.96, z: -0.2 }, { x: -0.2, y: 0.96, z: -0.2 }, P.jacketBlue, { doubleSided: true });
  b.quad({ x: -0.14, y: 0.96, z: -0.18 }, { x: 0.14, y: 0.96, z: -0.18 }, { x: 0.12, y: 1.14, z: -0.18 }, { x: -0.12, y: 1.14, z: -0.18 }, P.pilotSkin, { doubleSided: true });

  // 2. High-mounted bush wings + coral tips + surface panel ribs + navigation lamps + V-struts
  b.addCamberedWing([-6.0, 6.0], [1.38, 1.38], [-1.04, 1.44, -1.04, 1.44], 0.28, P.ivory, P.ivoryBelly);
  b.addCamberedWing([-9.2, -6.0], [1.52, 1.38], [-0.84, 1.24, -1.04, 1.44], 0.22, P.vermilion, P.vermilionShade);
  b.addCamberedWing([6.0, 9.2], [1.38, 1.52], [-1.04, 1.44, -0.84, 1.24], 0.22, P.vermilion, P.vermilionShade);

  for (const side of [-1, 1]) {
    const xLo = Math.min(side * 1.1, side * 5.85);
    const xHi = Math.max(side * 1.1, side * 5.85);
    b.quad({ x: xLo, y: 1.53, z: -0.46 }, { x: xLo, y: 1.53, z: -0.39 }, { x: xHi, y: 1.53, z: -0.39 }, { x: xHi, y: 1.53, z: -0.46 }, P.seamGray);
    for (const rib of [2.4, 4.3, 6.0]) {
      const rx = side * rib;
      b.quad({ x: rx - 0.04, y: 1.535, z: -0.96 }, { x: rx - 0.04, y: 1.535, z: 1.25 }, { x: rx + 0.04, y: 1.535, z: 1.25 }, { x: rx + 0.04, y: 1.535, z: -0.96 }, P.seamGray);
    }
    // Port red / starboard green navigation lamps
    const lampCol = side < 0 ? [255, 78, 72] : [82, 245, 134];
    const lx = side * 9.32;
    b.quad({ x: lx, y: 1.44, z: 0.72 }, { x: lx, y: 1.58, z: 0.72 }, { x: lx, y: 1.58, z: 1.02 }, { x: lx, y: 1.44, z: 1.02 }, lampCol, { emissive: true, doubleSided: true });

    // Twin V-bracing wing struts
    const bracePairs = [
      [{ x: side * 0.88, y: -0.54, z: 0.42 }, { x: side * 4.85, y: 1.28, z: 0.62 }],
      [{ x: side * 0.88, y: -0.54, z: 0.12 }, { x: side * 4.55, y: 1.28, z: -0.32 }],
    ];
    for (const [pA, pB] of bracePairs) {
      b.quad(
        { x: pA.x, y: pA.y, z: pA.z - 0.08 },
        { x: pA.x, y: pA.y, z: pA.z + 0.08 },
        { x: pB.x, y: pB.y, z: pB.z + 0.08 },
        { x: pB.x, y: pB.y, z: pB.z - 0.08 },
        P.steel,
        { doubleSided: true }
      );
    }
  }

  // 3. Empennage: horizontal stabilizer + tall bush vertical fin + coral rudder
  b.addCamberedWing([-1.5, 1.5], [0.56, 0.56], [-5.8, -4.48, -5.8, -4.48], 0.16, P.ivory, P.ivoryBelly);
  b.addCamberedWing([-3.4, -1.5], [0.58, 0.56], [-5.62, -4.62, -5.8, -4.48], 0.13, P.vermilion, P.vermilionShade);
  b.addCamberedWing([1.5, 3.4], [0.56, 0.58], [-5.8, -4.48, -5.62, -4.62], 0.13, P.vermilion, P.vermilionShade);

  const finHalfT = 0.13;
  for (const side of [-1, 1]) {
    const fx = side * finHalfT;
    const finPts = [{ x: fx, y: 0.66, z: -3.1 }, { x: fx, y: 0.66, z: -4.95 }, { x: fx, y: 3.35, z: -4.95 }, { x: fx, y: 2.86, z: -4.25 }];
    if (side > 0) b.quad(finPts[1], finPts[2], finPts[3], finPts[0], P.ivory);
    else b.quad(finPts[0], finPts[3], finPts[2], finPts[1], P.ivory);

    const rx = side * finHalfT * 0.88;
    const rudPts = [{ x: rx, y: 0.58, z: -4.95 }, { x: rx, y: 0.58, z: -5.98 }, { x: rx, y: 3.18, z: -5.78 }, { x: rx, y: 3.35, z: -4.95 }];
    if (side > 0) b.quad(rudPts[1], rudPts[2], rudPts[3], rudPts[0], P.vermilion);
    else b.quad(rudPts[0], rudPts[3], rudPts[2], rudPts[1], P.vermilion);
  }
  b.quad(
    { x: -finHalfT, y: 3.35, z: -4.95 },
    { x: finHalfT, y: 3.35, z: -4.95 },
    { x: finHalfT * 0.88, y: 3.18, z: -5.78 },
    { x: -finHalfT * 0.88, y: 3.18, z: -5.78 },
    P.vermilion
  );

  // 4. Tundra bush landing gear with alloy hubs, tailwheel, and under-nose exhaust stack
  for (const side of [-1, 1]) {
    b.quad(
      { x: side * 0.62, y: -0.58, z: 0.62 },
      { x: side * 0.62, y: -0.58, z: 1.02 },
      { x: side * 1.56, y: -1.62, z: 1.1 },
      { x: side * 1.56, y: -1.62, z: 0.7 },
      P.steel,
      { doubleSided: true }
    );
    const wx = side * 1.66;
    const wy = -1.72;
    const wz = 0.9;
    const rad = 0.48;
    const halfTire = 0.25;
    for (let k = 0; k < 8; k++) {
      const a0 = (k / 8) * Math.PI * 2;
      const a1 = ((k + 1) / 8) * Math.PI * 2;
      const in0 = { x: wx - halfTire, y: wy + Math.sin(a0) * rad, z: wz + Math.cos(a0) * rad };
      const in1 = { x: wx - halfTire, y: wy + Math.sin(a1) * rad, z: wz + Math.cos(a1) * rad };
      const out0 = { x: wx + halfTire, y: wy + Math.sin(a0) * rad, z: wz + Math.cos(a0) * rad };
      const out1 = { x: wx + halfTire, y: wy + Math.sin(a1) * rad, z: wz + Math.cos(a1) * rad };
      b.quad(in0, in1, out1, out0, P.rubber);
      b.tri({ x: wx + side * halfTire, y: wy, z: wz }, side > 0 ? out0 : in1, side > 0 ? out1 : in0, P.steel);

      const hubR = rad * 0.46;
      const hx = wx + side * (halfTire + 0.02);
      const h0 = { x: hx, y: wy + Math.sin(a0) * hubR, z: wz + Math.cos(a0) * hubR };
      const h1 = { x: hx, y: wy + Math.sin(a1) * hubR, z: wz + Math.cos(a1) * hubR };
      b.tri({ x: hx + side * 0.01, y: wy, z: wz }, side > 0 ? h0 : h1, side > 0 ? h1 : h0, P.hubAlloy);
    }
  }

  b.quad({ x: -0.1, y: -0.26, z: -5.45 }, { x: 0.1, y: -0.26, z: -5.45 }, { x: 0.1, y: 0.14, z: -5.18 }, { x: -0.1, y: 0.14, z: -5.18 }, P.rubber, { doubleSided: true });
  b.quad({ x: 0.36, y: -0.78, z: 2.35 }, { x: 0.48, y: -0.78, z: 2.35 }, { x: 0.48, y: -0.52, z: 3.15 }, { x: 0.36, y: -0.52, z: 3.15 }, P.steel, { doubleSided: true });

  return b.facets;
}

const CACHED_AIRFRAME = assembleBushPlaneMesh();

export function transformLocalToWorld(origin, basis, scale, local) {
  return {
    x: origin.x + (basis.right.x * local.x + basis.up.x * local.y + basis.forward.x * local.z) * scale,
    y: origin.y + (basis.right.y * local.x + basis.up.y * local.y + basis.forward.y * local.z) * scale,
    z: origin.z + (basis.right.z * local.x + basis.up.z * local.y + basis.forward.z * local.z) * scale,
  };
}

// Transform the bush-plane mesh & spinning 2-blade propeller into world coordinates
export function buildAircraftWorldTris(plane, propPhase, scale = 1.95) {
  const basis = basisFromEuler(plane.yaw, plane.pitch, plane.roll);
  const worldTris = new Array(CACHED_AIRFRAME.length + 4);
  let cursor = 0;

  for (let i = 0; i < CACHED_AIRFRAME.length; i++) {
    const f = CACHED_AIRFRAME[i];
    const w0 = transformLocalToWorld(plane, basis, scale, f.v[0]);
    const w1 = transformLocalToWorld(plane, basis, scale, f.v[1]);
    const w2 = transformLocalToWorld(plane, basis, scale, f.v[2]);
    worldTris[cursor++] = {
      v: [w0, w1, w2],
      n: norm3(cross3(sub3(w1, w0), sub3(w2, w0))),
      color: f.color,
      layer: 6,
      emissive: f.emissive,
      doubleSided: f.doubleSided,
      fogScale: 0.06,
      strokeSame: true,
      alpha: f.alpha,
      smoothGrad: f.smoothGrad,
      isPlane: true,
    };
  }

  // Spinning 2-blade propeller silhouettes ahead of spinner
  const bladeZ = 4.65;
  const bladeY = 0.12;
  for (let blade = 0; blade < 2; blade++) {
    const theta = propPhase + blade * Math.PI;
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    const px = -uy;
    const py = ux;
    const v0 = transformLocalToWorld(plane, basis, scale, { x: px * 0.09, y: bladeY + py * 0.09, z: bladeZ });
    const v1 = transformLocalToWorld(plane, basis, scale, { x: -px * 0.09, y: bladeY - py * 0.09, z: bladeZ });
    const v2 = transformLocalToWorld(plane, basis, scale, { x: ux * 2.05 - px * 0.18, y: bladeY + uy * 2.05 - py * 0.18, z: bladeZ });
    const v3 = transformLocalToWorld(plane, basis, scale, { x: ux * 2.05 + px * 0.18, y: bladeY + uy * 2.05 + py * 0.18, z: bladeZ });
    const n = norm3(cross3(sub3(v1, v0), sub3(v2, v0)));
    worldTris[cursor++] = { v: [v0, v1, v2], n, color: AIRFRAME_PAINT.propWood, layer: 6, doubleSided: true, fogScale: 0, alpha: 0.44, isPlane: true };
    worldTris[cursor++] = { v: [v0, v2, v3], n, color: AIRFRAME_PAINT.propWood, layer: 6, doubleSided: true, fogScale: 0, alpha: 0.44, isPlane: true };
  }

  return {
    tris: worldTris,
    basis,
    propCenter: transformLocalToWorld(plane, basis, scale, { x: 0, y: 0.12, z: 4.68 }),
    tailLeft: transformLocalToWorld(plane, basis, scale, { x: -0.2, y: 1.65, z: -4.52 }),
    tailRight: transformLocalToWorld(plane, basis, scale, { x: 0.2, y: 1.65, z: -4.52 }),
    fuseSide: transformLocalToWorld(plane, basis, scale, { x: -0.84, y: 0.16, z: -2.1 }),
    leftTip: transformLocalToWorld(plane, basis, scale, { x: -9.1, y: 1.52, z: -0.78 }),
    rightTip: transformLocalToWorld(plane, basis, scale, { x: 9.1, y: 1.52, z: -0.78 }),
  };
}

// Golden holographic ghost-plane wireframe edges and translucent shell polygons
const HOLO_SEGMENTS = [
  [[0, 0.4, -5.4], [0, 1.2, 1.3]],
  [[0, 1.2, 1.3], [0, 0.2, 4.8]],
  [[0, -0.5, -0.5], [0, -0.4, 4.3]],
  [[-0.85, 0.2, 1.3], [-0.25, 0.3, -5.3]],
  [[0.85, 0.2, 1.3], [0.25, 0.3, -5.3]],
  [[-0.85, 0.2, 1.3], [0, 0.2, 4.8]],
  [[0.85, 0.2, 1.3], [0, 0.2, 4.8]],
  [[-9.0, 1.5, 1.2], [9.0, 1.5, 1.2]],
  [[-9.0, 1.5, -0.85], [9.0, 1.5, -0.85]],
  [[-9.0, 1.5, 1.2], [-9.0, 1.5, -0.85]],
  [[9.0, 1.5, 1.2], [9.0, 1.5, -0.85]],
  [[-4.5, 1.4, 1.25], [-4.5, 1.4, -0.95]],
  [[4.5, 1.4, 1.25], [4.5, 1.4, -0.95]],
  [[-0.85, -0.45, 0.3], [-4.6, 1.35, 0.3]],
  [[0.85, -0.45, 0.3], [4.6, 1.35, 0.3]],
  [[-3.3, 0.58, -4.6], [3.3, 0.58, -4.6]],
  [[-3.3, 0.58, -5.65], [3.3, 0.58, -5.65]],
  [[-3.3, 0.58, -4.6], [-3.3, 0.58, -5.65]],
  [[3.3, 0.58, -4.6], [3.3, 0.58, -5.65]],
  [[0, 0.65, -3.2], [0, 3.25, -4.95]],
  [[0, 3.25, -4.95], [0, 3.1, -5.85]],
  [[0, 3.1, -5.85], [0, 0.58, -5.85]],
  [[-0.65, -0.5, 0.8], [-1.6, -1.65, 0.9]],
  [[0.65, -0.5, 0.8], [1.6, -1.65, 0.9]],
];

const HOLO_POLYS = [
  [[-9.0, 1.5, -0.85], [-9.0, 1.5, 1.2], [9.0, 1.5, 1.2], [9.0, 1.5, -0.85]],
  [[0, 0.1, -5.4], [0, 0.72, -5.4], [0, 1.22, 1.3], [0, 0.2, 4.8], [0, -0.5, 1.3]],
  [[0, 0.65, -3.2], [0, 3.25, -4.95], [0, 3.1, -5.85], [0, 0.58, -5.85]],
  [[-3.3, 0.58, -5.65], [-3.3, 0.58, -4.6], [3.3, 0.58, -4.6], [3.3, 0.58, -5.65]],
];

export function buildGhostPlaneGeometry(pose, scale = 3.6) {
  const basis = basisFromEuler(pose.yaw, pose.pitch, pose.roll);
  const toW = ([x, y, z]) => transformLocalToWorld(pose, basis, scale, { x, y, z });
  return {
    lines: HOLO_SEGMENTS.map(([a, b]) => [toW(a), toW(b)]),
    shells: HOLO_POLYS.map((poly) => poly.map(toW)),
    propCenter: toW([0, 0.14, 4.7]),
  };
}
