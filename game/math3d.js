// 3D math, camera projection, near-plane polygon clipping, and Blender-style
// smooth dawn lighting (directional sun + sky/ground hemisphere + rim light +
// per-facet soft gradient shading + atmospheric depth fog).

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

// Orthonormal aircraft basis from yaw (0 = +Z north), pitch (+ = nose up), roll (+ = right wing down)
export function basisFromEuler(yaw, pitch, roll) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);

  const forward = {
    x: sy * cp,
    y: sp,
    z: cy * cp,
  };
  const right0 = { x: cy, y: 0, z: -sy };
  const up0 = {
    x: -sy * sp,
    y: cp,
    z: -cy * sp,
  };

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
    near: 1.0,
    far: 10500,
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

// Compute RGB tuple for Blender-style dawn shading (directional sun + sky/ground hemi + golden rim + depth haze)
export function shadeDawnRgb(baseRgb, normal, dist, opts = {}) {
  const sunDir = opts.sunDir || { x: 0.44, y: 0.22, z: 0.87 };
  const keyDir = { x: -0.36, y: 0.58, z: -0.73 };
  const sunCol = opts.sunCol || [255, 208, 146];
  const skyCol = opts.skyCol || [152, 136, 212];
  const gndCol = opts.gndCol || [96, 86, 102];
  const fogCol = opts.fogCol || [232, 158, 166];
  const fogStart = opts.fogStart ?? 780;
  const fogEnd = opts.fogEnd ?? 6400;
  const fogScale = opts.fogScale ?? 1.0;

  if (opts.isCloud) {
    const upT = clamp(normal.y * 0.5 + 0.5, 0, 1);
    const sunT = clamp(dot3(normal, sunDir) * 0.5 + 0.5, 0, 1);
    const botCol = [255, 196, 162];
    const topCol = [208, 148, 198];
    const r = lerp(botCol[0], topCol[0], upT) * (0.88 + 0.18 * sunT);
    const g = lerp(botCol[1], topCol[1], upT) * (0.86 + 0.16 * sunT);
    const b = lerp(botCol[2], topCol[2], upT) * (0.9 + 0.12 * sunT);
    return [r, g, b];
  }

  const ndl = dot3(normal, sunDir);
  const ndKey = Math.max(0, dot3(normal, keyDir));
  const diff = Math.max(0, ndl);
  const wrap = clamp(ndl * 0.5 + 0.5, 0, 1);
  const hemiT = clamp(normal.y * 0.5 + 0.5, 0, 1);

  const ambR = lerp(gndCol[0], skyCol[0], hemiT) / 255;
  const ambG = lerp(gndCol[1], skyCol[1], hemiT) / 255;
  const ambB = lerp(gndCol[2], skyCol[2], hemiT) / 255;

  const sunStr = opts.sunStrength ?? 0.98;
  const keyStr = opts.keyStrength ?? 0.36;
  const ambStr = opts.ambStrength ?? 0.58;
  // Warm golden dawn rim light on grazing ridges & wings
  const rimFactor = Math.pow(clamp(1 - Math.abs(normal.y), 0, 1), 1.8) * Math.pow(wrap, 1.4);
  const rimStr = opts.rimStrength ?? 0.24;

  let r = baseRgb[0] * (ambR * ambStr + (sunCol[0] / 255) * (diff * sunStr + ndKey * keyStr)) + sunCol[0] * rimFactor * rimStr * 0.42;
  let g = baseRgb[1] * (ambG * ambStr + (sunCol[1] / 255) * (diff * sunStr + ndKey * keyStr)) + sunCol[1] * rimFactor * rimStr * 0.32;
  let b = baseRgb[2] * (ambB * ambStr + (sunCol[2] / 255) * (diff * sunStr + ndKey * keyStr)) + sunCol[2] * rimFactor * rimStr * 0.22;

  if (opts.isSnow) {
    // Sculpted alpine snow: luminous blush-gold on sunlit side, soft lavender-blue in shadow
    const lit = clamp(diff * 0.72 + ndKey * 0.28 + rimFactor * 0.25, 0, 1);
    const shadowTint = [166, 152, 206];
    const litTint = [255, 238, 230];
    r = lerp(shadowTint[0], litTint[0], 0.35 + lit * 0.65);
    g = lerp(shadowTint[1], litTint[1], 0.35 + lit * 0.65);
    b = lerp(shadowTint[2], litTint[2], 0.35 + lit * 0.65);
  } else if (opts.isWater) {
    // Rich cerulean-turquoise glacial river reflecting golden horizon sheen
    const sheen = clamp(wrap * 0.55 + ndKey * 0.25, 0, 1);
    r = lerp(baseRgb[0] * 0.78, 168, sheen * 0.35);
    g = lerp(baseRgb[1] * 0.96, 224, sheen * 0.28);
    b = lerp(baseRgb[2] * 1.04, 240, sheen * 0.22);
  } else if (opts.emissive) {
    r = r * 0.16 + baseRgb[0] * 0.98;
    g = g * 0.16 + baseRgb[1] * 0.98;
    b = b * 0.16 + baseRgb[2] * 0.98;
  }

  // Soft distance atmospheric haze blending seamlessly into dawn horizon
  if (fogScale > 0 && dist > fogStart) {
    const f = clamp((dist - fogStart) / (fogEnd - fogStart), 0, 0.82) * fogScale;
    const fSmooth = f * f * (3 - 2 * f) * 0.55 + f * 0.45;
    r = lerp(r, fogCol[0], fSmooth);
    g = lerp(g, fogCol[1], fSmooth);
    b = lerp(b, fogCol[2], fSmooth);
  }

  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

export function shadeDawnFace(baseRgb, normal, dist, opts = {}) {
  const [r, g, b] = shadeDawnRgb(baseRgb, normal, dist, opts);
  return rgbToCss(r, g, b, opts.alpha ?? 1);
}

// Compute subtle top-to-bottom smooth gradient pair for Blender-like soft polygon shading
export function makeFacetGradientPair(rgb, shadeBoost = 0.08, alpha = 1) {
  const hi = [
    clamp(rgb[0] * (1 + shadeBoost) + 7, 0, 255),
    clamp(rgb[1] * (1 + shadeBoost * 0.92) + 5, 0, 255),
    clamp(rgb[2] * (1 + shadeBoost * 0.8) + 4, 0, 255),
  ];
  const lo = [
    clamp(rgb[0] * (1 - shadeBoost * 1.15) - 5, 0, 255),
    clamp(rgb[1] * (1 - shadeBoost * 1.05) - 4, 0, 255),
    clamp(rgb[2] * (1 - shadeBoost * 0.85) - 2, 0, 255),
  ];
  return {
    hiCss: rgbToCss(hi[0], hi[1], hi[2], alpha),
    midCss: rgbToCss(rgb[0], rgb[1], rgb[2], alpha),
    loCss: rgbToCss(lo[0], lo[1], lo[2], alpha),
  };
}

// Deterministic hash for procedural placement
export function hash2(x, z) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
