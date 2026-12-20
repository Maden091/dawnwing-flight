// Detailed low-poly 3D high-wing bush plane (DP-27):
// Cream fuselage & wings, coral-red wingtips, engine cowling, rudder & stabilizer tips,
// dark glazed cabin windows, angled wing struts, fixed landing gear, spinning prop blur.

import { basisFromEuler, norm3, cross3, sub3 } from './math3d.js';

const CREAM = [248, 240, 224];
const CREAM_SHADE = [232, 222, 204];
const CORAL = [232, 86, 68];
const CORAL_DARK = [194, 64, 52];
const GLASS = [46, 56, 76];
const DARK_METAL = [54, 58, 68];
const TIRE = [34, 38, 44];
const PROP_BLADE = [68, 56, 52];

function buildLocalMesh() {
  const tris = [];

  const tri = (a, b, c, color, opts = {}) => {
    tris.push({
      v: [a, b, c],
      color,
      emissive: Boolean(opts.emissive),
      doubleSided: Boolean(opts.doubleSided),
      alpha: opts.alpha ?? 1,
      tag: opts.tag || '',
    });
  };

  const quad = (a, b, c, d, color, opts = {}) => {
    tri(a, b, c, color, opts);
    tri(a, c, d, color, opts);
  };

  // Loft rectangular fuselage sections along Z (-tail to +nose)
  // Coordinates: x right, y up, z forward
  const addSection = (s0, s1, cols) => {
    const [z0, w0, yb0, yt0] = s0;
    const [z1, w1, yb1, yt1] = s1;
    const p00 = { x: -w0, y: yb0, z: z0 };
    const p10 = { x: w0, y: yb0, z: z0 };
    const p11 = { x: w0, y: yt0, z: z0 };
    const p01 = { x: -w0, y: yt0, z: z0 };

    const q00 = { x: -w1, y: yb1, z: z1 };
    const q10 = { x: w1, y: yb1, z: z1 };
    const q11 = { x: w1, y: yt1, z: z1 };
    const q01 = { x: -w1, y: yt1, z: z1 };

    quad(p01, q01, q11, p11, cols.top || CREAM); // top
    quad(p10, q10, q00, p00, cols.bot || CREAM_SHADE); // bottom
    quad(p00, q00, q01, p01, cols.side || CREAM); // left
    quad(p11, q11, q10, p10, cols.side || CREAM); // right
  };

  // Fuselage sections: tail cone -> rear cabin -> main cabin -> nose cowling
  addSection([-5.4, 0.22, 0.05, 0.72], [-2.5, 0.72, -0.45, 1.05], { side: CREAM, top: CREAM, bot: CREAM_SHADE });
  addSection([-2.5, 0.72, -0.45, 1.05], [1.45, 0.96, -0.68, 1.24], { side: CREAM, top: CREAM, bot: CREAM_SHADE });
  addSection([1.45, 0.96, -0.68, 1.24], [3.15, 0.84, -0.58, 0.92], { side: CREAM, top: CORAL, bot: CREAM_SHADE });
  addSection([3.15, 0.84, -0.58, 0.92], [4.35, 0.56, -0.32, 0.58], { side: CORAL, top: CORAL, bot: CORAL_DARK });

  // Tail end cap & nose spinner cap
  quad(
    { x: -0.22, y: 0.05, z: -5.4 },
    { x: -0.22, y: 0.72, z: -5.4 },
    { x: 0.22, y: 0.72, z: -5.4 },
    { x: 0.22, y: 0.05, z: -5.4 },
    CREAM_SHADE
  );
  // Coral nose spinner cone
  const tip = { x: 0, y: 0.14, z: 5.05 };
  const spRing = [
    { x: -0.34, y: -0.14, z: 4.35 },
    { x: 0.34, y: -0.14, z: 4.35 },
    { x: 0.34, y: 0.42, z: 4.35 },
    { x: -0.34, y: 0.42, z: 4.35 },
  ];
  for (let i = 0; i < 4; i++) {
    tri(spRing[i], spRing[(i + 1) % 4], tip, CORAL);
  }

  // Coral-red side fuselage racing stripe
  for (const s of [-1, 1]) {
    const xOut = s * 0.985;
    const xRear = s * 0.26;
    const a = { x: xRear, y: 0.22, z: -5.2 };
    const b = { x: xOut, y: 0.02, z: 1.4 };
    const c = { x: xOut, y: 0.24, z: 1.4 };
    const d = { x: xRear, y: 0.38, z: -5.2 };
    if (s > 0) quad(a, d, c, b, CORAL);
    else quad(b, c, d, a, CORAL);
  }

  // Dark glazed cabin side windows + rear side window
  for (const s of [-1, 1]) {
    const wX1 = s * 0.99;
    const wX0 = s * 0.85;
    const a = { x: wX0, y: 0.36, z: -1.1 };
    const b = { x: wX1, y: 0.34, z: 1.25 };
    const c = { x: wX1, y: 1.04, z: 1.1 };
    const d = { x: wX0, y: 0.98, z: -0.95 };
    if (s > 0) quad(a, d, c, b, GLASS);
    else quad(b, c, d, a, GLASS);
  }
  // Windshield pane
  quad(
    { x: -0.82, y: 0.56, z: 1.98 },
    { x: 0.82, y: 0.56, z: 1.98 },
    { x: 0.88, y: 1.22, z: 1.28 },
    { x: -0.88, y: 1.22, z: 1.28 },
    GLASS
  );

  // High wing (center cream section + coral-red outer wingtips)
  const addWingPanel = (x0, x1, y0, y1, zBack0, zFront0, zBack1, zFront1, thick, colTop, colBot) => {
    const t = thick * 0.5;
    const a0 = { x: x0, y: y0 + t, z: zBack0 };
    const b0 = { x: x0, y: y0 + t, z: zFront0 };
    const c0 = { x: x1, y: y1 + t, z: zFront1 };
    const d0 = { x: x1, y: y1 + t, z: zBack1 };

    const a1 = { x: x0, y: y0 - t, z: zBack0 };
    const b1 = { x: x0, y: y0 - t, z: zFront0 };
    const c1 = { x: x1, y: y1 - t, z: zFront1 };
    const d1 = { x: x1, y: y1 - t, z: zBack1 };

    quad(a0, b0, c0, d0, colTop); // upper surface
    quad(d1, c1, b1, a1, colBot); // lower surface
    quad(b0, b1, c1, c0, colTop); // leading edge
    quad(d0, d1, a1, a0, colBot); // trailing edge
    quad(c0, c1, d1, d0, colTop); // outer tip cap
    quad(a0, a1, b1, b0, colTop); // inner cap
  };

  // Left and right main high wings (wide bush-plane wingspan ~17.4 units!)
  addWingPanel(-5.5, 5.5, 1.38, 1.38, -0.95, 1.38, -0.95, 1.38, 0.24, CREAM, CREAM_SHADE);
  // Coral-red outer wingtips
  addWingPanel(-8.7, -5.5, 1.48, 1.38, -0.82, 1.24, -0.95, 1.38, 0.2, CORAL, CORAL_DARK);
  addWingPanel(5.5, 8.7, 1.38, 1.48, -0.95, 1.38, -0.82, 1.24, 0.2, CORAL, CORAL_DARK);

  // Diagonal wing struts (dark steel bracing from lower fuselage to mid-wing)
  for (const s of [-1, 1]) {
    const p0 = { x: s * 0.85, y: -0.52, z: 0.32 };
    const p1 = { x: s * 4.55, y: 1.28, z: 0.48 };
    const w = 0.09;
    quad(
      { x: p0.x, y: p0.y, z: p0.z - w },
      { x: p0.x, y: p0.y, z: p0.z + w },
      { x: p1.x, y: p1.y, z: p1.z + w },
      { x: p1.x, y: p1.y, z: p1.z - w },
      DARK_METAL,
      { doubleSided: true }
    );
  }

  // Horizontal tailplane (cream center + coral-red outer elevator/tips)
  addWingPanel(-1.35, 1.35, 0.54, 0.54, -5.65, -4.45, -5.65, -4.45, 0.14, CREAM, CREAM_SHADE);
  addWingPanel(-3.15, -1.35, 0.55, 0.54, -5.52, -4.55, -5.65, -4.45, 0.12, CORAL, CORAL_DARK);
  addWingPanel(1.35, 3.15, 0.54, 0.55, -5.65, -4.45, -5.52, -4.55, 0.12, CORAL, CORAL_DARK);

  // Vertical tail fin & rudder (tall bush-plane fin with coral rudder edge)
  const finThick = 0.12;
  // Front cream vertical stabilizer
  const f0 = { x: 0, y: 0.64, z: -3.25 };
  const f1 = { x: 0, y: 0.64, z: -4.85 };
  const f2 = { x: 0, y: 3.18, z: -4.85 };
  const f3 = { x: 0, y: 2.72, z: -4.22 };
  for (const s of [-1, 1]) {
    const ox = s * finThick;
    const a = { x: ox, y: f0.y, z: f0.z };
    const b = { x: ox, y: f1.y, z: f1.z };
    const c = { x: ox, y: f2.y, z: f2.z };
    const d = { x: ox, y: f3.y, z: f3.z };
    if (s > 0) quad(b, c, d, a, CREAM);
    else quad(a, d, c, b, CREAM);
  }
  // Coral-red rudder trailing fin
  const r0 = { x: 0, y: 0.58, z: -4.85 };
  const r1 = { x: 0, y: 0.58, z: -5.85 };
  const r2 = { x: 0, y: 3.04, z: -5.68 };
  const r3 = { x: 0, y: 3.18, z: -4.85 };
  for (const s of [-1, 1]) {
    const ox = s * (finThick * 0.9);
    const a = { x: ox, y: r0.y, z: r0.z };
    const b = { x: ox, y: r1.y, z: r1.z };
    const c = { x: ox, y: r2.y, z: r2.z };
    const d = { x: ox, y: r3.y, z: r3.z };
    if (s > 0) quad(b, c, d, a, CORAL);
    else quad(a, d, c, b, CORAL);
  }
  // Fin top cap
  quad(
    { x: -finThick, y: 3.18, z: -4.85 },
    { x: finThick, y: 3.18, z: -4.85 },
    { x: finThick * 0.9, y: 3.04, z: -5.68 },
    { x: -finThick * 0.9, y: 3.04, z: -5.68 },
    CORAL
  );

  // Main landing gear struts & chunky bush tires + tailwheel
  for (const s of [-1, 1]) {
    // Strut leg
    const lx0 = s * 0.65;
    const lx1 = s * 1.48;
    quad(
      { x: lx0, y: -0.55, z: 0.65 },
      { x: lx0, y: -0.55, z: 0.98 },
      { x: lx1, y: -1.55, z: 1.05 },
      { x: lx1, y: -1.55, z: 0.72 },
      DARK_METAL,
      { doubleSided: true }
    );
    // Chunky wheel octagon
    const wx = s * 1.56;
    const wy = -1.62;
    const wz = 0.88;
    const wr = 0.42;
    const ww = 0.22;
    const segs = 6;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = { x: wx - ww, y: wy + Math.sin(a0) * wr, z: wz + Math.cos(a0) * wr };
      const p1 = { x: wx - ww, y: wy + Math.sin(a1) * wr, z: wz + Math.cos(a1) * wr };
      const q0 = { x: wx + ww, y: wy + Math.sin(a0) * wr, z: wz + Math.cos(a0) * wr };
      const q1 = { x: wx + ww, y: wy + Math.sin(a1) * wr, z: wz + Math.cos(a1) * wr };
      quad(p0, p1, q1, q0, TIRE);
      tri({ x: wx + s * ww, y: wy, z: wz }, s > 0 ? q0 : p1, s > 0 ? q1 : p0, DARK_METAL);
    }
  }
  // Small tailwheel
  quad(
    { x: -0.1, y: -0.18, z: -5.35 },
    { x: 0.1, y: -0.18, z: -5.35 },
    { x: 0.1, y: 0.18, z: -5.1 },
    { x: -0.1, y: 0.18, z: -5.1 },
    TIRE,
    { doubleSided: true }
  );

  return tris;
}

const LOCAL_PLANE = buildLocalMesh();

export function transformLocalToWorld(pos, basis, scale, lp) {
  return {
    x: pos.x + (basis.right.x * lp.x + basis.up.x * lp.y + basis.forward.x * lp.z) * scale,
    y: pos.y + (basis.right.y * lp.x + basis.up.y * lp.y + basis.forward.y * lp.z) * scale,
    z: pos.z + (basis.right.z * lp.x + basis.up.z * lp.y + basis.forward.z * lp.z) * scale,
  };
}

// Build world-space triangles for the bush plane + spinning propeller blades
export function buildAircraftWorldTris(plane, propAngle, scale = 1.65) {
  const basis = basisFromEuler(plane.yaw, plane.pitch, plane.roll);
  const out = [];

  for (const t of LOCAL_PLANE) {
    const a = transformLocalToWorld(plane, basis, scale, t.v[0]);
    const b = transformLocalToWorld(plane, basis, scale, t.v[1]);
    const c = transformLocalToWorld(plane, basis, scale, t.v[2]);
    const n = norm3(cross3(sub3(b, a), sub3(c, a)));
    out.push({
      v: [a, b, c],
      n,
      color: t.color,
      layer: 6,
      emissive: t.emissive,
      doubleSided: t.doubleSided,
      fogScale: 0.08,
      strokeSame: true,
      alpha: t.alpha,
      isPlane: true,
    });
  }

  // Spinning 2-blade propeller blur silhouette at z = 4.55
  const pz = 4.55;
  const py = 0.14;
  for (let b = 0; b < 2; b++) {
    const ang = propAngle + b * Math.PI;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const pa = -sa;
    const pb = ca;
    const r = 1.95;
    const w = 0.16;
    const p0 = transformLocalToWorld(plane, basis, scale, { x: pa * w * 0.5, y: py + pb * w * 0.5, z: pz });
    const p1 = transformLocalToWorld(plane, basis, scale, { x: -pa * w * 0.5, y: py - pb * w * 0.5, z: pz });
    const p2 = transformLocalToWorld(plane, basis, scale, { x: ca * r - pa * w, y: py + sa * r - pb * w, z: pz });
    const p3 = transformLocalToWorld(plane, basis, scale, { x: ca * r + pa * w, y: py + sa * r + pb * w, z: pz });
    const n = norm3(cross3(sub3(p1, p0), sub3(p2, p0)));
    out.push({
      v: [p0, p1, p2],
      n,
      color: PROP_BLADE,
      layer: 6,
      doubleSided: true,
      fogScale: 0,
      alpha: 0.42,
      isPlane: true,
    });
    out.push({
      v: [p0, p2, p3],
      n,
      color: PROP_BLADE,
      layer: 6,
      doubleSided: true,
      fogScale: 0,
      alpha: 0.42,
      isPlane: true,
    });
  }

  // Also return key reference anchors (prop center, tail decal anchor, wingtips) for special effects
  const propCenter = transformLocalToWorld(plane, basis, scale, { x: 0, y: 0.14, z: 4.58 });
  const tailLeft = transformLocalToWorld(plane, basis, scale, { x: -0.22, y: 1.55, z: -4.45 });
  const tailRight = transformLocalToWorld(plane, basis, scale, { x: 0.22, y: 1.55, z: -4.45 });
  const leftTip = transformLocalToWorld(plane, basis, scale, { x: -8.6, y: 1.48, z: -0.78 });
  const rightTip = transformLocalToWorld(plane, basis, scale, { x: 8.6, y: 1.48, z: -0.78 });

  return {
    tris: out,
    basis,
    propCenter,
    tailLeft,
    tailRight,
    leftTip,
    rightTip,
  };
}
