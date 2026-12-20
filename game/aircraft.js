// High-detail Blender-style low-poly 3D bush plane (DP-27 / "04"):
// Sculpted cream fuselage with coral-red livery stripe, wingtips, rudder & cowling,
// multi-pane glazed cabin windows with pilot silhouette, wing panel lines & flap/aileron seams,
// angled V-struts, fixed bush landing gear with wheel hubs & fairings, exhaust pipe,
// wingtip nav beacons, spinning prop blades, AND translucent golden holographic ghost-plane builder.

import { basisFromEuler, norm3, cross3, sub3 } from './math3d.js';

const CREAM = [248, 238, 218];
const CREAM_WARM = [240, 228, 204];
const CREAM_SHADE = [220, 206, 186];
const CORAL = [234, 82, 62];
const CORAL_DARK = [188, 56, 44];
const PANEL_LINE = [174, 160, 142];
const GLASS = [42, 54, 76];
const GLASS_GLINT = [116, 146, 184];
const PILOT_COAT = [56, 78, 108];
const PILOT_HEAD = [232, 188, 154];
const DARK_METAL = [52, 58, 68];
const CHROME = [196, 204, 214];
const TIRE = [30, 34, 42];
const PROP_BLADE = [62, 50, 48];

function buildLocalMesh() {
  const tris = [];

  const tri = (a, b, c, color, opts = {}) => {
    tris.push({
      v: [a, b, c],
      color,
      emissive: Boolean(opts.emissive),
      doubleSided: Boolean(opts.doubleSided),
      alpha: opts.alpha ?? 1,
      smoothGrad: opts.smoothGrad !== false,
      tag: opts.tag || '',
    });
  };

  const quad = (a, b, c, d, color, opts = {}) => {
    tri(a, b, c, color, opts);
    tri(a, c, d, color, opts);
  };

  // Sculpted 6-sided (chamfered) fuselage loft along Z (-tail to +nose) for smoother Blender silhouette
  const addChamferSection = (s0, s1, cols) => {
    const ring = ([z, w, yb, yt, ch]) => [
      { x: -w + ch, y: yb, z },      // 0 bot-left
      { x: w - ch, y: yb, z },       // 1 bot-right
      { x: w, y: yb + ch, z },       // 2 right-low
      { x: w, y: yt - ch, z },       // 3 right-hi
      { x: w - ch, y: yt, z },       // 4 top-right
      { x: -w + ch, y: yt, z },      // 5 top-left
      { x: -w, y: yt - ch, z },      // 6 left-hi
      { x: -w, y: yb + ch, z },      // 7 left-low
    ];
    const p = ring(s0);
    const q = ring(s1);
    const faceCols = [
      cols.bot || CREAM_SHADE,
      cols.bot || CREAM_SHADE,
      cols.side || CREAM,
      cols.top || CREAM_WARM,
      cols.top || CREAM,
      cols.top || CREAM_WARM,
      cols.side || CREAM,
      cols.bot || CREAM_SHADE,
    ];
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8;
      quad(p[i], q[i], q[n], p[n], faceCols[i]);
    }
  };

  // Tail cone -> mid rear -> main cabin -> windshield cowl -> sculpted coral engine nose
  addChamferSection([-5.55, 0.22, 0.08, 0.72, 0.07], [-3.1, 0.62, -0.34, 0.96, 0.14], {
    side: CREAM,
    top: CREAM,
    bot: CREAM_SHADE,
  });
  addChamferSection([-3.1, 0.62, -0.34, 0.96, 0.14], [-0.9, 0.94, -0.64, 1.18, 0.18], {
    side: CREAM,
    top: CREAM,
    bot: CREAM_SHADE,
  });
  addChamferSection([-0.9, 0.94, -0.64, 1.18, 0.18], [1.55, 0.98, -0.7, 1.24, 0.18], {
    side: CREAM,
    top: CREAM,
    bot: CREAM_SHADE,
  });
  addChamferSection([1.55, 0.98, -0.7, 1.24, 0.18], [3.25, 0.84, -0.58, 0.88, 0.2], {
    side: CREAM,
    top: CORAL,
    bot: CREAM_SHADE,
  });
  addChamferSection([3.25, 0.84, -0.58, 0.88, 0.2], [4.45, 0.56, -0.3, 0.54, 0.18], {
    side: CORAL,
    top: CORAL,
    bot: CORAL_DARK,
  });

  // Tail rear cap
  quad(
    { x: -0.2, y: 0.08, z: -5.55 },
    { x: -0.2, y: 0.72, z: -5.55 },
    { x: 0.2, y: 0.72, z: -5.55 },
    { x: 0.2, y: 0.08, z: -5.55 },
    CREAM_SHADE
  );

  // Smooth 8-sided coral nose spinner cone
  const spTip = { x: 0, y: 0.12, z: 5.18 };
  const spSegs = 8;
  const spPts = [];
  for (let i = 0; i < spSegs; i++) {
    const a = (i / spSegs) * Math.PI * 2;
    spPts.push({
      x: Math.cos(a) * 0.36,
      y: 0.12 + Math.sin(a) * 0.34,
      z: 4.44,
    });
  }
  for (let i = 0; i < spSegs; i++) {
    tri(spPts[i], spPts[(i + 1) % spSegs], spTip, i % 2 === 0 ? CORAL : CORAL_DARK);
  }

  // Coral-red dual fuselage livery stripe along both sides (signature bush-plane trim)
  for (const s of [-1, 1]) {
    const xFront = s * 1.005;
    const xMid = s * 0.65;
    const xRear = s * 0.25;
    const segs = [
      [
        { x: xRear, y: 0.22, z: -5.45 },
        { x: xMid, y: 0.04, z: -3.05 },
        { x: xMid, y: 0.22, z: -3.05 },
        { x: xRear, y: 0.36, z: -5.45 },
      ],
      [
        { x: xMid, y: 0.04, z: -3.05 },
        { x: xFront, y: -0.06, z: 1.55 },
        { x: xFront, y: 0.18, z: 1.55 },
        { x: xMid, y: 0.22, z: -3.05 },
      ],
    ];
    for (const [a, b, c, d] of segs) {
      if (s > 0) quad(a, d, c, b, CORAL);
      else quad(b, c, d, a, CORAL);
    }
  }

  // Glazed cabin windows: front side door window, rear luggage window, + angled rear cabin skylight
  for (const s of [-1, 1]) {
    const wx = s * 1.01;
    // Main side cockpit window
    const m0 = { x: wx, y: 0.34, z: -0.45 };
    const m1 = { x: wx, y: 0.34, z: 1.32 };
    const m2 = { x: wx, y: 1.02, z: 1.12 };
    const m3 = { x: wx, y: 1.02, z: -0.45 };
    if (s > 0) quad(m0, m3, m2, m1, GLASS);
    else quad(m1, m2, m3, m0, GLASS);

    // Subtle sunlit window glint strip
    const g0 = { x: wx * 1.005, y: 0.84, z: -0.35 };
    const g1 = { x: wx * 1.005, y: 0.84, z: 1.08 };
    const g2 = { x: wx * 1.005, y: 0.96, z: 1.02 };
    const g3 = { x: wx * 1.005, y: 0.96, z: -0.35 };
    if (s > 0) quad(g0, g3, g2, g1, GLASS_GLINT, { alpha: 0.55 });
    else quad(g1, g2, g3, g0, GLASS_GLINT, { alpha: 0.55 });

    // Rear passenger/cargo side window
    const r0 = { x: s * 0.78, y: 0.36, z: -2.15 };
    const r1 = { x: s * 0.96, y: 0.36, z: -0.72 };
    const r2 = { x: s * 0.96, y: 0.96, z: -0.72 };
    const r3 = { x: s * 0.78, y: 0.88, z: -2.05 };
    if (s > 0) quad(r0, r3, r2, r1, GLASS);
    else quad(r1, r2, r3, r0, GLASS);

    // Cabin door vertical panel seam line
    const d0 = { x: wx * 1.006, y: -0.52, z: -0.58 };
    const d1 = { x: wx * 1.006, y: -0.52, z: -0.52 };
    const d2 = { x: wx * 1.006, y: 1.02, z: -0.52 };
    const d3 = { x: wx * 1.006, y: 1.02, z: -0.58 };
    if (s > 0) quad(d0, d3, d2, d1, PANEL_LINE);
    else quad(d1, d2, d3, d0, PANEL_LINE);
  }

  // Sloped rear cabin window (visible directly from chase camera!)
  quad(
    { x: -0.68, y: 0.98, z: -1.85 },
    { x: 0.68, y: 0.98, z: -1.85 },
    { x: 0.78, y: 1.24, z: -0.82 },
    { x: -0.78, y: 1.24, z: -0.82 },
    GLASS
  );
  // Visible pilot head & shoulders silhouette inside rear/side window
  quad(
    { x: -0.24, y: 0.65, z: -0.2 },
    { x: 0.24, y: 0.65, z: -0.2 },
    { x: 0.2, y: 0.96, z: -0.2 },
    { x: -0.2, y: 0.96, z: -0.2 },
    PILOT_COAT,
    { doubleSided: true }
  );
  quad(
    { x: -0.14, y: 0.96, z: -0.18 },
    { x: 0.14, y: 0.96, z: -0.18 },
    { x: 0.12, y: 1.14, z: -0.18 },
    { x: -0.12, y: 1.14, z: -0.18 },
    PILOT_HEAD,
    { doubleSided: true }
  );

  // Front windshield glass with center pillar
  quad(
    { x: -0.84, y: 0.58, z: 2.04 },
    { x: 0.84, y: 0.58, z: 2.04 },
    { x: 0.9, y: 1.24, z: 1.28 },
    { x: -0.9, y: 1.24, z: 1.28 },
    GLASS
  );

  // High wing builder with sculpted airfoil camber (leading edge + main spar + trailing flap seam)
  const addAirfoilPanel = (x0, x1, y0, y1, zBack0, zFront0, zBack1, zFront1, thick, colTop, colBot) => {
    const t = thick * 0.5;
    const zm0 = zBack0 + (zFront0 - zBack0) * 0.64;
    const zm1 = zBack1 + (zFront1 - zBack1) * 0.64;

    const a0 = { x: x0, y: y0 + t * 0.35, z: zBack0 };
    const m0 = { x: x0, y: y0 + t * 1.18, z: zm0 };
    const b0 = { x: x0, y: y0 + t * 0.1, z: zFront0 };

    const a1 = { x: x1, y: y1 + t * 0.35, z: zBack1 };
    const m1 = { x: x1, y: y1 + t * 1.18, z: zm1 };
    const b1 = { x: x1, y: y1 + t * 0.1, z: zFront1 };

    const u0 = { x: x0, y: y0 - t * 0.45, z: zBack0 };
    const um0 = { x: x0, y: y0 - t * 0.72, z: zm0 };
    const ub0 = { x: x0, y: y0 - t * 0.32, z: zFront0 };

    const u1 = { x: x1, y: y1 - t * 0.45, z: zBack1 };
    const um1 = { x: x1, y: y1 - t * 0.72, z: zm1 };
    const ub1 = { x: x1, y: y1 - t * 0.32, z: zFront1 };

    // Upper cambered wing (2 smooth facets for natural Blender shading gradient)
    quad(a0, m0, m1, a1, colTop);
    quad(m0, b0, b1, m1, colTop);
    // Lower surface
    quad(u1, um1, um0, u0, colBot);
    quad(um1, ub1, ub0, um0, colBot);
    // Leading & trailing edges
    quad(b0, ub0, ub1, b1, colTop);
    quad(a1, u1, u0, a0, colBot);
    // Outer & inner tip caps
    quad(a1, m1, um1, u1, colTop);
    quad(m1, b1, ub1, um1, colTop);
    quad(u0, um0, m0, a0, colTop);
    quad(um0, ub0, b0, m0, colTop);
  };

  // Main high wing (wide sculpted bush-plane wingspan ~18.4 units with gentle dihedral)
  addAirfoilPanel(-6.0, 6.0, 1.38, 1.38, -1.04, 1.44, -1.04, 1.44, 0.28, CREAM, CREAM_SHADE);
  // Coral-red outer wingtips with slight upward taper
  addAirfoilPanel(-9.2, -6.0, 1.52, 1.38, -0.84, 1.24, -1.04, 1.44, 0.22, CORAL, CORAL_DARK);
  addAirfoilPanel(6.0, 9.2, 1.38, 1.52, -1.04, 1.44, -0.84, 1.24, 0.22, CORAL, CORAL_DARK);

  // Subtle top wing panel lines, aileron/flap hinge seams & rivet rib markers
  for (const s of [-1, 1]) {
    // Flap/aileron trailing seam
    const xIn = s * 1.1;
    const xOut = s * 5.85;
    const ya = 1.53;
    quad(
      { x: Math.min(xIn, xOut), y: ya, z: -0.46 },
      { x: Math.min(xIn, xOut), y: ya, z: -0.39 },
      { x: Math.max(xIn, xOut), y: ya, z: -0.39 },
      { x: Math.max(xIn, xOut), y: ya, z: -0.46 },
      PANEL_LINE
    );
    // Chordwise rib panel lines
    for (const rx of [2.4, 4.3, 6.0]) {
      const px = s * rx;
      quad(
        { x: px - 0.04, y: 1.535, z: -0.96 },
        { x: px - 0.04, y: 1.535, z: 1.25 },
        { x: px + 0.04, y: 1.535, z: 1.25 },
        { x: px + 0.04, y: 1.535, z: -0.96 },
        PANEL_LINE
      );
    }
  }

  // Wingtip navigation lights (port red, starboard emerald)
  quad(
    { x: -9.32, y: 1.44, z: 0.72 },
    { x: -9.32, y: 1.58, z: 0.72 },
    { x: -9.32, y: 1.58, z: 1.02 },
    { x: -9.32, y: 1.44, z: 1.02 },
    [255, 78, 72],
    { emissive: true, doubleSided: true }
  );
  quad(
    { x: 9.32, y: 1.44, z: 0.72 },
    { x: 9.32, y: 1.58, z: 0.72 },
    { x: 9.32, y: 1.58, z: 1.02 },
    { x: 9.32, y: 1.44, z: 1.02 },
    [82, 245, 134],
    { emissive: true, doubleSided: true }
  );

  // Twin V-shaped diagonal wing bracing struts per wing (classic Cessna / bush-plane silhouette)
  for (const s of [-1, 1]) {
    const struts = [
      [{ x: s * 0.88, y: -0.54, z: 0.42 }, { x: s * 4.85, y: 1.28, z: 0.62 }],
      [{ x: s * 0.88, y: -0.54, z: 0.12 }, { x: s * 4.55, y: 1.28, z: -0.32 }],
    ];
    for (const [p0, p1] of struts) {
      const w = 0.08;
      quad(
        { x: p0.x, y: p0.y, z: p0.z - w },
        { x: p0.x, y: p0.y, z: p0.z + w },
        { x: p1.x, y: p1.y, z: p1.z + w },
        { x: p1.x, y: p1.y, z: p1.z - w },
        DARK_METAL,
        { doubleSided: true }
      );
    }
  }

  // Horizontal tailplane + elevators (cream inner + coral outer tips)
  addAirfoilPanel(-1.5, 1.5, 0.56, 0.56, -5.8, -4.48, -5.8, -4.48, 0.16, CREAM, CREAM_SHADE);
  addAirfoilPanel(-3.4, -1.5, 0.58, 0.56, -5.62, -4.62, -5.8, -4.48, 0.13, CORAL, CORAL_DARK);
  addAirfoilPanel(1.5, 3.4, 0.56, 0.58, -5.8, -4.48, -5.62, -4.62, 0.13, CORAL, CORAL_DARK);

  // Tailfin + coral rudder + dorsal fillet
  const finThick = 0.13;
  const f0 = { x: 0, y: 0.66, z: -3.1 };
  const f1 = { x: 0, y: 0.66, z: -4.95 };
  const f2 = { x: 0, y: 3.35, z: -4.95 };
  const f3 = { x: 0, y: 2.86, z: -4.25 };
  for (const s of [-1, 1]) {
    const ox = s * finThick;
    const a = { x: ox, y: f0.y, z: f0.z };
    const b = { x: ox, y: f1.y, z: f1.z };
    const c = { x: ox, y: f2.y, z: f2.z };
    const d = { x: ox, y: f3.y, z: f3.z };
    if (s > 0) quad(b, c, d, a, CREAM);
    else quad(a, d, c, b, CREAM);
  }
  const r0 = { x: 0, y: 0.58, z: -4.95 };
  const r1 = { x: 0, y: 0.58, z: -5.98 };
  const r2 = { x: 0, y: 3.18, z: -5.78 };
  const r3 = { x: 0, y: 3.35, z: -4.95 };
  for (const s of [-1, 1]) {
    const ox = s * (finThick * 0.88);
    const a = { x: ox, y: r0.y, z: r0.z };
    const b = { x: ox, y: r1.y, z: r1.z };
    const c = { x: ox, y: r2.y, z: r2.z };
    const d = { x: ox, y: r3.y, z: r3.z };
    if (s > 0) quad(b, c, d, a, CORAL);
    else quad(a, d, c, b, CORAL);
  }
  quad(
    { x: -finThick, y: 3.35, z: -4.95 },
    { x: finThick, y: 3.35, z: -4.95 },
    { x: finThick * 0.88, y: 3.18, z: -5.78 },
    { x: -finThick * 0.88, y: 3.18, z: -5.78 },
    CORAL
  );

  // Main bush landing gear: spring-steel legs, chunky 8-sided tundra tires, chrome hubs, step stirrups
  for (const s of [-1, 1]) {
    const lx0 = s * 0.62;
    const lx1 = s * 1.56;
    quad(
      { x: lx0, y: -0.58, z: 0.62 },
      { x: lx0, y: -0.58, z: 1.02 },
      { x: lx1, y: -1.62, z: 1.1 },
      { x: lx1, y: -1.62, z: 0.7 },
      DARK_METAL,
      { doubleSided: true }
    );
    const wx = s * 1.66;
    const wy = -1.72;
    const wz = 0.9;
    const wr = 0.48;
    const ww = 0.25;
    const segs = 8;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = { x: wx - ww, y: wy + Math.sin(a0) * wr, z: wz + Math.cos(a0) * wr };
      const p1 = { x: wx - ww, y: wy + Math.sin(a1) * wr, z: wz + Math.cos(a1) * wr };
      const q0 = { x: wx + ww, y: wy + Math.sin(a0) * wr, z: wz + Math.cos(a0) * wr };
      const q1 = { x: wx + ww, y: wy + Math.sin(a1) * wr, z: wz + Math.cos(a1) * wr };
      quad(p0, p1, q1, q0, TIRE);
      // Outer tire sidewall & chrome wheel hubcap
      tri({ x: wx + s * ww, y: wy, z: wz }, s > 0 ? q0 : p1, s > 0 ? q1 : p0, DARK_METAL);
      const hr = wr * 0.46;
      const h0 = { x: wx + s * (ww + 0.02), y: wy + Math.sin(a0) * hr, z: wz + Math.cos(a0) * hr };
      const h1 = { x: wx + s * (ww + 0.02), y: wy + Math.sin(a1) * hr, z: wz + Math.cos(a1) * hr };
      tri({ x: wx + s * (ww + 0.03), y: wy, z: wz }, s > 0 ? h0 : h1, s > 0 ? h1 : h0, CHROME);
    }
  }

  // Tailwheel strut + small wheel
  quad(
    { x: -0.1, y: -0.26, z: -5.45 },
    { x: 0.1, y: -0.26, z: -5.45 },
    { x: 0.1, y: 0.14, z: -5.18 },
    { x: -0.1, y: 0.14, z: -5.18 },
    TIRE,
    { doubleSided: true }
  );

  // Under-nose exhaust stub pipe
  quad(
    { x: 0.36, y: -0.78, z: 2.35 },
    { x: 0.48, y: -0.78, z: 2.35 },
    { x: 0.48, y: -0.52, z: 3.15 },
    { x: 0.36, y: -0.52, z: 3.15 },
    DARK_METAL,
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

// Build world-space triangles for the player's bush plane + spinning propeller blades
export function buildAircraftWorldTris(plane, propAngle, scale = 1.95) {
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
      fogScale: 0.06,
      strokeSame: true,
      alpha: t.alpha,
      smoothGrad: t.smoothGrad,
      isPlane: true,
    });
  }

  // Spinning 2-blade propeller blur silhouette at z = 4.65
  const pz = 4.65;
  const py = 0.12;
  for (let b = 0; b < 2; b++) {
    const ang = propAngle + b * Math.PI;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const pa = -sa;
    const pb = ca;
    const r = 2.05;
    const w = 0.18;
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
      alpha: 0.44,
      isPlane: true,
    });
    out.push({
      v: [p0, p2, p3],
      n,
      color: PROP_BLADE,
      layer: 6,
      doubleSided: true,
      fogScale: 0,
      alpha: 0.44,
      isPlane: true,
    });
  }

  const propCenter = transformLocalToWorld(plane, basis, scale, { x: 0, y: 0.12, z: 4.68 });
  const tailLeft = transformLocalToWorld(plane, basis, scale, { x: -0.2, y: 1.65, z: -4.52 });
  const tailRight = transformLocalToWorld(plane, basis, scale, { x: 0.2, y: 1.65, z: -4.52 });
  const fuseSide = transformLocalToWorld(plane, basis, scale, { x: -0.84, y: 0.16, z: -2.1 });
  const leftTip = transformLocalToWorld(plane, basis, scale, { x: -9.1, y: 1.52, z: -0.78 });
  const rightTip = transformLocalToWorld(plane, basis, scale, { x: 9.1, y: 1.52, z: -0.78 });

  return {
    tris: out,
    basis,
    propCenter,
    tailLeft,
    tailRight,
    fuseSide,
    leftTip,
    rightTip,
  };
}

// Lightweight golden holographic ghost-plane wireframe/shell segments for route previews
const GHOST_LINES = [
  // Fuselage spine & belly
  [{ x: 0, y: 0.4, z: -5.4 }, { x: 0, y: 1.2, z: 1.3 }],
  [{ x: 0, y: 1.2, z: 1.3 }, { x: 0, y: 0.2, z: 4.8 }],
  [{ x: 0, y: -0.5, z: -0.5 }, { x: 0, y: -0.4, z: 4.3 }],
  [{ x: -0.85, y: 0.2, z: 1.3 }, { x: -0.25, y: 0.3, z: -5.3 }],
  [{ x: 0.85, y: 0.2, z: 1.3 }, { x: 0.25, y: 0.3, z: -5.3 }],
  [{ x: -0.85, y: 0.2, z: 1.3 }, { x: 0, y: 0.2, z: 4.8 }],
  [{ x: 0.85, y: 0.2, z: 1.3 }, { x: 0, y: 0.2, z: 4.8 }],
  // Main high wing outline & ribs
  [{ x: -9.0, y: 1.5, z: 1.2 }, { x: 9.0, y: 1.5, z: 1.2 }],
  [{ x: -9.0, y: 1.5, z: -0.85 }, { x: 9.0, y: 1.5, z: -0.85 }],
  [{ x: -9.0, y: 1.5, z: 1.2 }, { x: -9.0, y: 1.5, z: -0.85 }],
  [{ x: 9.0, y: 1.5, z: 1.2 }, { x: 9.0, y: 1.5, z: -0.85 }],
  [{ x: -4.5, y: 1.4, z: 1.25 }, { x: -4.5, y: 1.4, z: -0.95 }],
  [{ x: 4.5, y: 1.4, z: 1.25 }, { x: 4.5, y: 1.4, z: -0.95 }],
  // Struts
  [{ x: -0.85, y: -0.45, z: 0.3 }, { x: -4.6, y: 1.35, z: 0.3 }],
  [{ x: 0.85, y: -0.45, z: 0.3 }, { x: 4.6, y: 1.35, z: 0.3 }],
  // Tailplane
  [{ x: -3.3, y: 0.58, z: -4.6 }, { x: 3.3, y: 0.58, z: -4.6 }],
  [{ x: -3.3, y: 0.58, z: -5.65 }, { x: 3.3, y: 0.58, z: -5.65 }],
  [{ x: -3.3, y: 0.58, z: -4.6 }, { x: -3.3, y: 0.58, z: -5.65 }],
  [{ x: 3.3, y: 0.58, z: -4.6 }, { x: 3.3, y: 0.58, z: -5.65 }],
  // Vertical fin
  [{ x: 0, y: 0.65, z: -3.2 }, { x: 0, y: 3.25, z: -4.95 }],
  [{ x: 0, y: 3.25, z: -4.95 }, { x: 0, y: 3.1, z: -5.85 }],
  [{ x: 0, y: 3.1, z: -5.85 }, { x: 0, y: 0.58, z: -5.85 }],
  // Landing gear
  [{ x: -0.65, y: -0.5, z: 0.8 }, { x: -1.6, y: -1.65, z: 0.9 }],
  [{ x: 0.65, y: -0.5, z: 0.8 }, { x: 1.6, y: -1.65, z: 0.9 }],
];

const GHOST_SHELLS = [
  // Wing translucent golden ribbon
  [
    { x: -9.0, y: 1.5, z: -0.85 },
    { x: -9.0, y: 1.5, z: 1.2 },
    { x: 9.0, y: 1.5, z: 1.2 },
    { x: 9.0, y: 1.5, z: -0.85 },
  ],
  // Fuselage side profile
  [
    { x: 0, y: 0.1, z: -5.4 },
    { x: 0, y: 0.72, z: -5.4 },
    { x: 0, y: 1.22, z: 1.3 },
    { x: 0, y: 0.2, z: 4.8 },
    { x: 0, y: -0.5, z: 1.3 },
  ],
  // Tailfin
  [
    { x: 0, y: 0.65, z: -3.2 },
    { x: 0, y: 3.25, z: -4.95 },
    { x: 0, y: 3.1, z: -5.85 },
    { x: 0, y: 0.58, z: -5.85 },
  ],
  // Horizontal stabilizer
  [
    { x: -3.3, y: 0.58, z: -5.65 },
    { x: -3.3, y: 0.58, z: -4.6 },
    { x: 3.3, y: 0.58, z: -4.6 },
    { x: 3.3, y: 0.58, z: -5.65 },
  ],
];

export function buildGhostPlaneGeometry(pose, scale = 3.1) {
  const basis = basisFromEuler(pose.yaw, pose.pitch, pose.roll);
  const lines = GHOST_LINES.map(([a, b]) => [
    transformLocalToWorld(pose, basis, scale, a),
    transformLocalToWorld(pose, basis, scale, b),
  ]);
  const shells = GHOST_SHELLS.map((poly) =>
    poly.map((pt) => transformLocalToWorld(pose, basis, scale, pt))
  );
  const propCenter = transformLocalToWorld(pose, basis, scale, { x: 0, y: 0.14, z: 4.7 });
  return { lines, shells, propCenter };
}
