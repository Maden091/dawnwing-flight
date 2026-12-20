// 3D math, camera projection, near-plane polygon clipping, and dawn flat lighting

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function vec3(x, y, z) {
  return { x, y, z };
}

export function add3(a, b) {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function sub3(a, b) {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function scale3(v, s) {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function dot3(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross3(a, b) {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function len3(v) {
  return Math.hypot(v.x, v.y, v.z);
}

export function norm3(v) {
  const l = Math.hypot(v.x, v.y, v.z);
  if (l < 1e-8) return { x: 0, y: 1, z: 0 };
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

// Build orthonormal basis from yaw (0 = +Z north), pitch (+ = nose up), roll (+ = right wing down)
export function basisFromEuler(yaw, pitch, roll) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  // Forward vector: yaw around Y, then pitch up
  const forward = {
    x: sy * cp,
    y: sp,
    z: cy * cp,
  };

  // Unrolled right vector (+X when yaw=0)
  const right0 = { x: cy, y: 0, z: -sy };
  // Unrolled up vector
  const up0 = {
    x: -sy * sp,
    y: cp,
    z: -cy * sp,
  };

  // Apply roll around forward axis (positive roll banks right wing down -> right tilts toward -up0)
  const right = {
    x: right0.x * cr - up0.x * sr,
    y: right0.y * cr - up0.y * sr,
    z: right0.z * cr - up0.z * sr,
  };
  const up = {
    x: up0.x * cr + right0.x * sr,
    y: up0.y * cr + right0.y * sr,
    z: up0.z * cr + right0.z * sr,
  };

  return { right, up, forward };
}

// Camera from eye, target, and up hint
export function makeCamera(eye, target, upHint, fovDeg, width, height) {
  const forward = norm3(sub3(target, eye));
  const right = norm3(cross3(upHint, forward));
  const up = cross3(forward, right);
  const fovRad = (fovDeg * Math.PI) / 180;
  const focal = (height * 0.5) / Math.tan(fovRad * 0.5);
  return {
    eye,
    right,
    up,
    forward,
    focal,
    cx: width * 0.5,
    cy: height * 0.5,
    width,
    height,
    near: 1.2,
    far: 9500,
  };
}

export function worldToCam(cam, p) {
  const dx = p.x - cam.eye.x;
  const dy = p.y - cam.eye.y;
  const dz = p.z - cam.eye.z;
  return {
    x: dx * cam.right.x + dy * cam.right.y + dz * cam.right.z,
    y: dx * cam.up.x + dy * cam.up.y + dz * cam.up.z,
    z: dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z,
  };
}

export function projectCamPoint(cam, cp) {
  const invZ = cam.focal / cp.z;
  return {
    x: cam.cx + cp.x * invZ,
    y: cam.cy - cp.y * invZ,
    z: cp.z,
  };
}

export function projectWorldPoint(cam, p) {
  const cp = worldToCam(cam, p);
  if (cp.z <= cam.near) return null;
  return projectCamPoint(cam, cp);
}

// Clip a camera-space polygon against z = near
export function clipPolyNear(pts, near) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const aIn = a.z >= near;
    const bIn = b.z >= near;
    if (aIn && bIn) {
      out.push(b);
    } else if (aIn && !bIn) {
      const t = (near - a.z) / (b.z - a.z);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: near,
      });
    } else if (!aIn && bIn) {
      const t = (near - a.z) / (b.z - a.z);
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: near,
      });
      out.push(b);
    }
  }
  return out;
}

export function hexToRgb(hex) {
  const n = typeof hex === 'number' ? hex : parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToCss(r, g, b, a = 1) {
  const ri = clamp(Math.round(r), 0, 255);
  const gi = clamp(Math.round(g), 0, 255);
  const bi = clamp(Math.round(b), 0, 255);
  if (a >= 0.999) return `rgb(${ri},${gi},${bi})`;
  return `rgba(${ri},${gi},${bi},${a.toFixed(3)})`;
}

export function mixRgb(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

// Dawn directional + hemisphere + atmospheric fog shading
export function shadeDawnFace(baseRgb, normal, dist, opts = {}) {
  const sunDir = opts.sunDir || { x: 0.42, y: 0.24, z: 0.87 };
  // Secondary camera-side dawn bounce so camera-facing facets stay vivid and sculpted
  const keyDir = { x: -0.42, y: 0.54, z: -0.73 };
  const sunCol = opts.sunCol || [255, 214, 162];
  const skyCol = opts.skyCol || [164, 144, 216];
  const gndCol = opts.gndCol || [118, 102, 108];
  const fogCol = opts.fogCol || [236, 174, 174];
  const fogStart = opts.fogStart ?? 850;
  const fogEnd = opts.fogEnd ?? 6400;
  const fogScale = opts.fogScale ?? 1.0;

  if (opts.isCloud) {
    // Luminous dawn-lit clouds: rosy lavender top, glowing peach-apricot underside
    const upT = clamp(normal.y * 0.5 + 0.5, 0, 1);
    const sunT = clamp(dot3(normal, sunDir) * 0.5 + 0.5, 0, 1);
    const botCol = [255, 194, 168];
    const topCol = [214, 156, 198];
    let r = lerp(botCol[0], topCol[0], upT) * (0.9 + 0.14 * sunT);
    let g = lerp(botCol[1], topCol[1], upT) * (0.88 + 0.14 * sunT);
    let b = lerp(botCol[2], topCol[2], upT) * (0.92 + 0.1 * sunT);
    return rgbToCss(r, g, b, opts.alpha ?? 0.94);
  }

  const ndl = dot3(normal, sunDir);
  const ndKey = Math.max(0, dot3(normal, keyDir));
  const diff = Math.max(0, ndl);
  const wrap = clamp(ndl * 0.5 + 0.5, 0, 1);
  const hemiT = clamp(normal.y * 0.5 + 0.5, 0, 1);

  const ambR = lerp(gndCol[0], skyCol[0], hemiT) / 255;
  const ambG = lerp(gndCol[1], skyCol[1], hemiT) / 255;
  const ambB = lerp(gndCol[2], skyCol[2], hemiT) / 255;

  const sunStr = opts.sunStrength ?? 0.95;
  const keyStr = opts.keyStrength ?? 0.42;
  const ambStr = opts.ambStrength ?? 0.62;
  const rim = Math.pow(clamp(1 - Math.abs(normal.y), 0, 1), 2) * wrap * 0.18;

  let r = baseRgb[0] * (ambR * ambStr + (sunCol[0] / 255) * (diff * sunStr + ndKey * keyStr + rim));
  let g = baseRgb[1] * (ambG * ambStr + (sunCol[1] / 255) * (diff * sunStr + ndKey * keyStr + rim));
  let b = baseRgb[2] * (ambB * ambStr + (sunCol[2] / 255) * (diff * sunStr + ndKey * keyStr + rim));

  if (opts.isSnow) {
    // Crisp dawn-pink/white snow peak contrast
    const snowLit = 0.78 + 0.24 * Math.max(diff, ndKey);
    r = baseRgb[0] * snowLit + 12;
    g = baseRgb[1] * snowLit + 4;
    b = baseRgb[2] * snowLit + 8;
  } else if (opts.isWater) {
    // Bright turquoise glacial water catching golden horizon sky sheen
    r = baseRgb[0] * 0.96 + 18;
    g = baseRgb[1] * 1.04 + 12;
    b = baseRgb[2] * 1.06 + 8;
  } else if (opts.emissive) {
    r = r * 0.2 + baseRgb[0] * 0.96;
    g = g * 0.2 + baseRgb[1] * 0.96;
    b = b * 0.2 + baseRgb[2] * 0.96;
  }

  // Distance atmospheric haze toward dawn horizon lavender-peach
  if (fogScale > 0 && dist > fogStart) {
    const f = clamp((dist - fogStart) / (fogEnd - fogStart), 0, 0.78) * fogScale;
    const fSmooth = f * (0.72 + 0.28 * f);
    r = lerp(r, fogCol[0], fSmooth);
    g = lerp(g, fogCol[1], fSmooth);
    b = lerp(b, fogCol[2], fSmooth);
  }

  return rgbToCss(r, g, b, opts.alpha ?? 1);
}

// Deterministic hash for procedural placement
export function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
