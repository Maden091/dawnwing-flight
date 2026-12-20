// Pure Canvas 2D low-poly 3D renderer for DAWNPOST:
// Dawn sky gradient + horizon sun bloom, faceted clouds, snow-capped mountains,
// patchwork fields, turquoise river, pine forests, glowing alpine village,
// drifting hot-air balloons, paved runway, glowing golden rings, chase bush plane DP-27,
// and real pilot-eye 3D cockpit view.

import {
  clamp,
  lerp,
  dot3,
  sub3,
  norm3,
  basisFromEuler,
  makeCamera,
  worldToCam,
  projectCamPoint,
  projectWorldPoint,
  clipPolyNear,
  shadeDawnFace,
  rgbToCss,
} from './math3d.js';
import { sampleTerrainY, WATER_Y } from './world.js';
import { buildAircraftWorldTris, transformLocalToWorld } from './aircraft.js';

export function buildFrameCamera(state, width, height) {
  const p = state.plane;
  const basis = basisFromEuler(p.yaw, p.pitch, p.roll);

  if (state.cameraMode === 'cockpit' && state.mode !== 'title' && state.mode !== 'debrief') {
    const scale = 1.65;
    const eye = transformLocalToWorld(p, basis, scale, { x: 0, y: 0.72, z: 0.55 });
    const target = {
      x: eye.x + basis.forward.x * 160 - basis.up.x * 6,
      y: eye.y + basis.forward.y * 160 - basis.up.y * 6,
      z: eye.z + basis.forward.z * 160 - basis.up.z * 6,
    };
    const cam = makeCamera(eye, target, basis.up, 58, width, height);
    cam.near = 0.7;
    return cam;
  }

  // Chase camera: positioned slightly behind & above plane so the bush plane sits heroically in lower-center
  const shakeX = state.camera.shake > 0 ? Math.sin(state.time * 57) * state.camera.shake * 0.9 : 0;
  const shakeY = state.camera.shake > 0 ? Math.cos(state.time * 43) * state.camera.shake * 0.7 : 0;
  const eye = {
    x: state.camera.eye.x + shakeX,
    y: state.camera.eye.y + shakeY,
    z: state.camera.eye.z,
  };
  const lookAhead = state.mode === 'debrief' ? 95 : 145;
  const target = {
    x: p.x + basis.forward.x * lookAhead,
    y: p.y + basis.forward.y * lookAhead + (state.mode === 'title' ? 3.5 : -2.5),
    z: p.z + basis.forward.z * lookAhead,
  };

  // Subtle camera roll lag for dynamic banking feel
  const rLag = state.camera.rollLag * 0.55;
  const upHint = {
    x: -Math.sin(rLag) * Math.cos(p.yaw),
    y: Math.cos(rLag),
    z: Math.sin(rLag) * Math.sin(p.yaw),
  };

  const speedFov = 54 + clamp((p.speed - 38) * 0.18, -2, 6);
  return makeCamera(eye, target, upHint, speedFov, width, height);
}

function drawSkyAndSun(ctx, cam, leg, width, height) {
  // Compute horizon line Y from camera pitch
  const pitchAngle = Math.asin(clamp(cam.forward.y, -0.95, 0.95));
  const horizonY = clamp(cam.cy + Math.tan(pitchAngle) * cam.focal, -height * 0.35, height * 1.15);

  const pal = leg.palette;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(height * 0.65, horizonY + 120));
  skyGrad.addColorStop(0.0, pal.skyTop);
  skyGrad.addColorStop(0.32, pal.skyMid);
  skyGrad.addColorStop(0.62, pal.skyWarm);
  skyGrad.addColorStop(0.86, pal.skyHorizon);
  skyGrad.addColorStop(1.0, '#ffe3b3');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Lower warm valley base fallback beneath horizon
  if (horizonY < height) {
    const lowGrad = ctx.createLinearGradient(0, horizonY - 20, 0, height);
    lowGrad.addColorStop(0, '#d89c94');
    lowGrad.addColorStop(0.45, '#9e9c58');
    lowGrad.addColorStop(1, '#58784c');
    ctx.fillStyle = lowGrad;
    ctx.fillRect(0, Math.max(0, horizonY - 2), width, height - Math.max(0, horizonY - 2));
  }

  // Dawn sun radial glow aligned to leg.sunDir
  const sunWorld = {
    x: cam.eye.x + leg.sunDir.x * 4000,
    y: cam.eye.y + leg.sunDir.y * 4000,
    z: cam.eye.z + leg.sunDir.z * 4000,
  };
  const sp = projectWorldPoint(cam, sunWorld);
  if (sp) {
    // Wide golden atmospheric bloom
    const glowR = width * 0.36;
    const bloom = ctx.createRadialGradient(sp.x, sp.y, 6, sp.x, sp.y, glowR);
    bloom.addColorStop(0.0, 'rgba(255, 250, 224, 0.92)');
    bloom.addColorStop(0.14, 'rgba(255, 222, 162, 0.62)');
    bloom.addColorStop(0.42, 'rgba(255, 174, 146, 0.24)');
    bloom.addColorStop(1.0, 'rgba(255, 150, 140, 0.0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Crisp sun core disc
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  return horizonY;
}

// Build dynamic hot-air balloon triangles at current bobbing altitude
function buildBalloonTris(world, time) {
  const out = [];
  for (const b of world.balloons) {
    const bx = b.x + Math.sin(time * 0.14 + b.phase) * 28;
    const by = b.y + Math.sin(time * 0.45 + b.phase) * 14;
    const bz = b.z + Math.cos(time * 0.11 + b.phase) * 18;
    const r = b.r;
    const segs = 8;
    const rings = [
      { y: -r * 1.15, rad: r * 0.24 },
      { y: -r * 0.55, rad: r * 0.72 },
      { y: r * 0.15, rad: r * 1.0 },
      { y: r * 0.82, rad: r * 0.66 },
      { y: r * 1.18, rad: 0.01 },
    ];

    for (let rk = 0; rk < rings.length - 1; rk++) {
      const r0 = rings[rk];
      const r1 = rings[rk + 1];
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2 + b.phase;
        const a1 = ((i + 1) / segs) * Math.PI * 2 + b.phase;
        const p00 = { x: bx + Math.cos(a0) * r0.rad, y: by + r0.y, z: bz + Math.sin(a0) * r0.rad };
        const p10 = { x: bx + Math.cos(a1) * r0.rad, y: by + r0.y, z: bz + Math.sin(a1) * r0.rad };
        const p01 = { x: bx + Math.cos(a0) * r1.rad, y: by + r1.y, z: bz + Math.sin(a0) * r1.rad };
        const p11 = { x: bx + Math.cos(a1) * r1.rad, y: by + r1.y, z: bz + Math.sin(a1) * r1.rad };
        const col = b.colors[(i + rk) % b.colors.length];
        const n1 = norm3({
          x: Math.cos((a0 + a1) * 0.5),
          y: rk >= 2 ? 0.45 : -0.35,
          z: Math.sin((a0 + a1) * 0.5),
        });
        out.push({ v: [p00, p01, p11], n: n1, color: col, layer: 4, fogScale: 0.65, strokeSame: true, alpha: 1 });
        if (r1.rad > 0.1) {
          out.push({ v: [p00, p11, p10], n: n1, color: col, layer: 4, fogScale: 0.65, strokeSame: true, alpha: 1 });
        }
      }
    }

    // Small wicker gondola basket below balloon
    const gy = by - r * 1.52;
    const gs = r * 0.18;
    const basketCol = [126, 86, 56];
    const g0 = { x: bx - gs, y: gy - gs, z: bz - gs };
    const g1 = { x: bx + gs, y: gy - gs, z: bz - gs };
    const g2 = { x: bx + gs, y: gy + gs, z: bz - gs };
    const g3 = { x: bx - gs, y: gy + gs, z: bz - gs };
    out.push({ v: [g0, g3, g2], n: { x: 0, y: 0, z: -1 }, color: basketCol, layer: 4, doubleSided: true, fogScale: 0.65, alpha: 1 });
    out.push({ v: [g0, g2, g1], n: { x: 0, y: 0, z: -1 }, color: basketCol, layer: 4, doubleSided: true, fogScale: 0.65, alpha: 1 });
  }
  return out;
}

// Project, clip, light, and queue triangles for depth-sorted rendering
function collectDrawableTris(tris, cam, leg, offset = null, outList) {
  const shadeOpts = {
    sunDir: leg.sunDir,
    fogCol: leg.palette.fog,
  };
  const ox = offset ? offset.x : 0;
  const oy = offset ? offset.y : 0;
  const oz = offset ? offset.z : 0;

  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const v0 = ox || oy || oz ? { x: t.v[0].x + ox, y: t.v[0].y + oy, z: t.v[0].z + oz } : t.v[0];
    const v1 = ox || oy || oz ? { x: t.v[1].x + ox, y: t.v[1].y + oy, z: t.v[1].z + oz } : t.v[1];
    const v2 = ox || oy || oz ? { x: t.v[2].x + ox, y: t.v[2].y + oy, z: t.v[2].z + oz } : t.v[2];

    const c0 = worldToCam(cam, v0);
    const c1 = worldToCam(cam, v1);
    const c2 = worldToCam(cam, v2);

    // Quick frustum Z reject
    if (c0.z <= cam.near && c1.z <= cam.near && c2.z <= cam.near) continue;
    const avgZ = (c0.z + c1.z + c2.z) / 3;
    if (avgZ > cam.far) continue;

    // Backface culling in world space (unless double-sided)
    if (!t.doubleSided) {
      const viewVec = sub3(v0, cam.eye);
      if (dot3(t.n, viewVec) >= 0) continue;
    }

    // Clip against near plane if straddling
    let poly = [c0, c1, c2];
    if (c0.z < cam.near || c1.z < cam.near || c2.z < cam.near) {
      poly = clipPolyNear(poly, cam.near);
      if (poly.length < 3) continue;
    }

    // Project to 2D screen space and perform coarse 2D bounds reject
    const pts = [];
    let minX = 1e9;
    let maxX = -1e9;
    let minY = 1e9;
    let maxY = -1e9;
    let depthSum = 0;
    for (let k = 0; k < poly.length; k++) {
      const sp = projectCamPoint(cam, poly[k]);
      pts.push(sp);
      if (sp.x < minX) minX = sp.x;
      if (sp.x > maxX) maxX = sp.x;
      if (sp.y < minY) minY = sp.y;
      if (sp.y > maxY) maxY = sp.y;
      depthSum += poly[k].z;
    }
    if (maxX < -60 || minX > cam.width + 60 || maxY < -60 || minY > cam.height + 60) continue;

    const zSort = depthSum / poly.length;
    const fill = shadeDawnFace(t.color, t.n, zSort, {
      ...shadeOpts,
      emissive: t.emissive,
      fogScale: t.fogScale,
      alpha: t.alpha,
      isCloud: t.isCloud,
      isSnow: t.isSnow,
      isWater: t.isWater,
      sunStrength: t.isPlane ? 0.85 : t.isWater ? 0.65 : 0.96,
      keyStrength: t.isPlane ? 0.52 : 0.44,
      ambStrength: t.isPlane ? 0.72 : 0.62,
    });

    outList.push({
      pts,
      z: zSort,
      layer: t.layer,
      fill,
      strokeSame: t.strokeSame !== false,
    });
  }
}

function drawSortedTris(ctx, drawList) {
  // Sort by major layer first (clouds -> mountains -> valley -> river/runway -> props -> aircraft), then back-to-front Z
  drawList.sort((a, b) => {
    if (a.layer !== b.layer) return a.layer - b.layer;
    return b.z - a.z;
  });

  ctx.lineJoin = 'round';
  for (let i = 0; i < drawList.length; i++) {
    const item = drawList[i];
    const pts = item.pts;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.closePath();
    ctx.fillStyle = item.fill;
    ctx.fill();
    if (item.strokeSame) {
      // Hairline same-color stroke eliminates subpixel background bleed between low-poly triangles
      ctx.strokeStyle = item.fill;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
  }
}

function drawGoldenRings(ctx, cam, state) {
  // Draw remaining rings back-to-front with luminous golden dawn glow and downward chevron
  const ordered = state.rings
    .filter((r) => !r.passed)
    .map((r) => ({ ring: r, cp: worldToCam(cam, r) }))
    .filter((item) => item.cp.z > cam.near + 2 && item.cp.z < 4200)
    .sort((a, b) => b.cp.z - a.cp.z);

  const nextActive = state.rings.find((r) => !r.passed);

  for (const { ring, cp } of ordered) {
    const sp = projectCamPoint(cam, cp);
    const pxR = clamp((ring.radius * cam.focal) / cp.z, 8, 220);
    const isNext = nextActive && ring.index === nextActive.index;
    const pulse = 1 + Math.sin(state.time * 3.6 + ring.pulse) * 0.045;
    const r = pxR * pulse;

    ctx.save();
    ctx.translate(sp.x, sp.y);

    // Soft outer golden halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.74, 0, 0, r * 1.48);
    halo.addColorStop(0.0, 'rgba(255, 224, 112, 0.0)');
    halo.addColorStop(0.45, isNext ? 'rgba(255, 214, 96, 0.42)' : 'rgba(255, 214, 96, 0.22)');
    halo.addColorStop(0.65, isNext ? 'rgba(255, 244, 178, 0.56)' : 'rgba(255, 234, 150, 0.26)');
    halo.addColorStop(1.0, 'rgba(255, 196, 78, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.fill();

    // Inner subtle amber tint disc
    ctx.fillStyle = isNext ? 'rgba(255, 218, 108, 0.14)' : 'rgba(255, 218, 108, 0.07)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    // Main golden ring rim
    ctx.strokeStyle = isNext ? '#ffe788' : 'rgba(255, 226, 128, 0.72)';
    ctx.lineWidth = Math.max(2.5, r * 0.12);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp bright inner core stroke
    ctx.strokeStyle = isNext ? '#fff9d6' : 'rgba(255, 248, 208, 0.65)';
    ctx.lineWidth = Math.max(1.2, r * 0.045);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Downward guide chevron inside active golden ring
    if (isNext && r > 18) {
      const ch = r * 0.32;
      const bob = Math.sin(state.time * 4.2) * (r * 0.06);
      ctx.strokeStyle = 'rgba(255, 244, 186, 0.92)';
      ctx.lineWidth = Math.max(2, r * 0.075);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-ch, -ch * 0.28 + bob);
      ctx.lineTo(0, ch * 0.42 + bob);
      ctx.lineTo(ch, -ch * 0.28 + bob);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawRunwayBeacons(ctx, cam, state) {
  const pulse = 0.68 + 0.32 * Math.sin(state.time * 4.5);
  for (let i = 0; i < state.world.runwayLights.length; i++) {
    const pt = state.world.runwayLights[i];
    const cp = worldToCam(cam, pt);
    if (cp.z <= cam.near + 5 || cp.z > 2400) continue;
    const sp = projectCamPoint(cam, cp);
    const r = clamp((1050 / cp.z), 1.4, 5.5);
    const isThreshold = i < 2 || i >= state.world.runwayLights.length - 2;
    ctx.fillStyle = isThreshold
      ? `rgba(110, 245, 160, ${(0.85 * pulse).toFixed(2)})`
      : `rgba(255, 218, 128, ${(0.78 * pulse).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGroundShadow(ctx, cam, state) {
  const p = state.plane;
  const gy = Math.max(WATER_Y, sampleTerrainY(p.x, p.z, state.leg));
  const agl = p.y - gy;
  if (agl < 0 || agl > 230) return;

  const alpha = clamp(0.36 * (1 - agl / 230), 0.04, 0.36);
  const spread = 1 + agl * 0.012;
  const basis = basisFromEuler(p.yaw, 0, 0);
  const offsets = [
    { x: 0, z: 7.5 * spread },
    { x: 11 * spread, z: 1.0 },
    { x: 0, z: -7.5 * spread },
    { x: -11 * spread, z: 1.0 },
  ];
  const pts = [];
  for (const o of offsets) {
    const wp = {
      x: p.x + basis.right.x * o.x + basis.forward.x * o.z,
      y: gy + 1.1,
      z: p.z + basis.right.z * o.x + basis.forward.z * o.z,
    };
    const sp = projectWorldPoint(cam, wp);
    if (!sp) return;
    pts.push(sp);
  }
  ctx.fillStyle = `rgba(26, 28, 42, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawPropBlur(ctx, cam, planeInfo) {
  // Translucent sunlit spinning propeller disc (drawn BEHIND fuselage in chase view!)
  const pc = worldToCam(cam, planeInfo.propCenter);
  if (pc.z > cam.near + 1) {
    const sp = projectCamPoint(cam, pc);
    const pr = clamp((3.5 * cam.focal) / pc.z, 8, 96);
    const grad = ctx.createRadialGradient(sp.x, sp.y, pr * 0.12, sp.x, sp.y, pr);
    grad.addColorStop(0.0, 'rgba(255, 224, 152, 0.08)');
    grad.addColorStop(0.62, 'rgba(250, 234, 206, 0.24)');
    grad.addColorStop(0.9, 'rgba(255, 238, 188, 0.46)');
    grad.addColorStop(1.0, 'rgba(255, 238, 188, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, pr, 0, Math.PI * 2);
    ctx.fill();

    // Crisp sunlit prop arc highlight
    ctx.strokeStyle = 'rgba(255, 242, 204, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, pr * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTailDecal(ctx, cam, planeInfo, state) {
  // Crisp tail registration mark "DP-27" projected onto the visible side of vertical stabilizer
  const tc = worldToCam(cam, planeInfo.tailLeft);
  if (tc.z > cam.near + 2 && tc.z < 55) {
    const sp = projectCamPoint(cam, tc);
    const fs = clamp(Math.round((0.62 * cam.focal) / tc.z), 9, 18);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-state.plane.roll * 0.35);
    ctx.font = `700 ${fs}px "Liberation Sans", "DejaVu Sans", sans-serif`;
    ctx.fillStyle = 'rgba(46, 38, 42, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DP-27', 0, 0);
    ctx.restore();
  }
}

function drawWingTrailsAndWind(ctx, cam, state) {
  // Wingtip trails
  for (const trail of [state.trails.left, state.trails.right]) {
    if (trail.length < 2) continue;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < trail.length; i++) {
      const sp = projectWorldPoint(cam, trail[i]);
      if (!sp) continue;
      if (!started) {
        ctx.moveTo(sp.x, sp.y);
        started = true;
      } else {
        ctx.lineTo(sp.x, sp.y);
      }
    }
    if (started) {
      ctx.strokeStyle = 'rgba(255, 246, 232, 0.24)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // High-speed subtle wind streaks
  if (state.plane.speed > 36 && state.mode === 'playing') {
    const alpha = clamp((state.plane.speed - 36) / 30, 0, 0.28);
    ctx.strokeStyle = `rgba(255, 244, 224, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.25;
    for (const ws of state.windStreaks) {
      const p0 = projectCamPoint(cam, { x: ws.ox, y: ws.oy, z: ws.oz });
      const p1 = projectCamPoint(cam, { x: ws.ox, y: ws.oy, z: ws.oz + ws.len });
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
  }

  // Ring burst & touchdown particles
  for (const pt of state.particles) {
    const cp = worldToCam(cam, pt);
    if (cp.z <= cam.near) continue;
    const sp = projectCamPoint(cam, cp);
    const r = clamp((pt.size * cam.focal) / cp.z, 1.5, 16) * pt.life;
    ctx.fillStyle = rgbToCss(pt.color[0], pt.color[1], pt.color[2], clamp(pt.life, 0, 1));
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Cockpit view interior frame: coral engine cowling nose, translucent spinning prop,
// dark riveted windshield pillars, overhead high-wing sun visor, compass glareshield!
function drawCockpitOverlay(ctx, state, width, height) {
  const p = state.plane;
  const swayX = -p.roll * 26;
  const swayY = p.pitch * 18 + Math.sin(state.time * 24) * 0.9;
  const dashTop = height - 114;

  ctx.save();
  ctx.translate(swayX, swayY);

  // Translucent spinning propeller blur outside front windshield
  const propX = width * 0.5;
  const propY = dashTop - 36;
  const propR = 165;
  const pGrad = ctx.createRadialGradient(propX, propY, 12, propX, propY, propR);
  pGrad.addColorStop(0.0, 'rgba(255, 224, 152, 0.05)');
  pGrad.addColorStop(0.68, 'rgba(255, 232, 186, 0.14)');
  pGrad.addColorStop(0.92, 'rgba(255, 240, 200, 0.28)');
  pGrad.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(propX, propY, propR, 0, Math.PI * 2);
  ctx.fill();

  // Subtle spinning prop blade streaks
  ctx.save();
  ctx.translate(propX, propY);
  ctx.rotate(p.propAngle);
  ctx.fillStyle = 'rgba(54, 44, 42, 0.16)';
  ctx.fillRect(-10, -propR * 0.94, 20, propR * 1.88);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillStyle = 'rgba(255, 232, 188, 0.12)';
  ctx.fillRect(-5, -propR * 0.88, 10, propR * 1.76);
  ctx.restore();

  // Sloping cream & coral-red bush-plane engine cowling ahead of glareshield
  const cowlGrad = ctx.createLinearGradient(0, dashTop - 88, 0, dashTop + 10);
  cowlGrad.addColorStop(0, '#e86852');
  cowlGrad.addColorStop(0.55, '#cf5242');
  cowlGrad.addColorStop(1, '#78322c');
  ctx.fillStyle = cowlGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.24, dashTop + 18);
  ctx.lineTo(width * 0.36, dashTop - 58);
  ctx.quadraticCurveTo(width * 0.5, dashTop - 84, width * 0.64, dashTop - 58);
  ctx.lineTo(width * 0.76, dashTop + 18);
  ctx.closePath();
  ctx.fill();

  // Cream cowling side trim panels
  ctx.fillStyle = '#ece0c8';
  ctx.beginPath();
  ctx.moveTo(width * 0.24, dashTop + 18);
  ctx.lineTo(width * 0.36, dashTop - 58);
  ctx.lineTo(width * 0.32, dashTop - 52);
  ctx.lineTo(width * 0.17, dashTop + 18);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width * 0.76, dashTop + 18);
  ctx.lineTo(width * 0.64, dashTop - 58);
  ctx.lineTo(width * 0.68, dashTop - 52);
  ctx.lineTo(width * 0.83, dashTop + 18);
  ctx.closePath();
  ctx.fill();

  // Sunlit specular center spine along cowling
  ctx.strokeStyle = 'rgba(255, 224, 188, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, dashTop - 72);
  ctx.lineTo(width * 0.5, dashTop + 2);
  ctx.stroke();

  // Dark matte cockpit windshield frame: generous outer overshoot so banking sway never exposes seams
  ctx.fillStyle = '#1b202b';
  // Left A-pillar
  ctx.beginPath();
  ctx.moveTo(-140, -20);
  ctx.lineTo(148, -20);
  ctx.lineTo(74, dashTop + 45);
  ctx.lineTo(-140, dashTop + 45);
  ctx.closePath();
  ctx.fill();

  // Right A-pillar
  ctx.beginPath();
  ctx.moveTo(width + 140, -20);
  ctx.lineTo(width - 148, -20);
  ctx.lineTo(width - 74, dashTop + 45);
  ctx.lineTo(width + 140, dashTop + 45);
  ctx.closePath();
  ctx.fill();

  // Subtle top cabin roof shadow edge (generous bleed)
  ctx.fillStyle = '#181d27';
  ctx.fillRect(-140, -20, width + 280, 78);

  // Subtle cream wing-root sun visor trim tucked cleanly inside upper windshield corners
  ctx.fillStyle = '#dfd2bc';
  ctx.beginPath();
  ctx.moveTo(144, 56);
  ctx.lineTo(276, 56);
  ctx.lineTo(132, 92);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width - 144, 56);
  ctx.lineTo(width - 276, 56);
  ctx.lineTo(width - 132, 92);
  ctx.closePath();
  ctx.fill();

  // Center slim windshield vertical compass strut + wet compass housing
  ctx.fillStyle = '#202634';
  ctx.fillRect(width * 0.5 - 5, 42, 10, 94);
  ctx.fillStyle = '#151923';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 26, 98, 52, 34, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Live wet compass heading digits inside housing
  const hdg = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillStyle = '#f8d278';
  ctx.font = '700 13px "Liberation Mono", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hdg).padStart(3, '0') + '°', width * 0.5, 115);

  // Matte charcoal glareshield lip above the instrument panel
  ctx.fillStyle = '#161a22';
  ctx.beginPath();
  ctx.moveTo(-140, dashTop + 18);
  ctx.lineTo(width * 0.22, dashTop - 16);
  ctx.lineTo(width * 0.78, dashTop - 16);
  ctx.lineTo(width + 140, dashTop + 18);
  ctx.lineTo(width + 140, dashTop + 56);
  ctx.lineTo(-140, dashTop + 56);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 224, 182, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.22, dashTop - 16);
  ctx.lineTo(width * 0.78, dashTop - 16);
  ctx.stroke();

  ctx.restore();
}

// Main 3D world render entry point
export function renderScene(ctx, state, width, height) {
  const cam = buildFrameCamera(state, width, height);
  const leg = state.leg;

  // 1. Dawn sky gradient + sun bloom
  const horizonY = drawSkyAndSun(ctx, cam, leg, width, height);

  // 2. Collect all 3D low-poly geometry (clouds, terrain, mountains, river, runway, village, trees, balloons, plane)
  const drawList = [];

  for (const c of state.world.clouds) {
    collectDrawableTris(c.tris, cam, leg, { x: c.x, y: c.y, z: c.z }, drawList);
  }
  collectDrawableTris(state.world.staticTris, cam, leg, null, drawList);

  const balloonTris = buildBalloonTris(state.world, state.time);
  collectDrawableTris(balloonTris, cam, leg, null, drawList);

  let planeInfo = null;
  const showExternalPlane =
    state.cameraMode === 'chase' || state.mode === 'title' || state.mode === 'debrief';
  if (showExternalPlane) {
    planeInfo = buildAircraftWorldTris(state.plane, state.plane.propAngle, 1.65);
    collectDrawableTris(planeInfo.tris, cam, leg, null, drawList);
  }

  // 3. Draw layers 0..4 (sky clouds, mountains, valley, river/runway, trees, village, balloons)
  const worldOnly = drawList.filter((d) => d.layer < 6);
  drawSortedTris(ctx, worldOnly);

  // Soft dawn atmospheric mist band hugging the valley horizon
  const mistGrad = ctx.createLinearGradient(0, horizonY - 58, 0, horizonY + 46);
  mistGrad.addColorStop(0.0, 'rgba(255, 206, 174, 0.0)');
  mistGrad.addColorStop(0.5, 'rgba(246, 188, 176, 0.22)');
  mistGrad.addColorStop(1.0, 'rgba(246, 188, 176, 0.0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, Math.max(0, horizonY - 58), width, 104);

  // 4. Runway edge lights, ground contact shadow, golden target rings, trails, particles
  drawRunwayBeacons(ctx, cam, state);
  drawGroundShadow(ctx, cam, state);
  drawGoldenRings(ctx, cam, state);
  drawWingTrailsAndWind(ctx, cam, state);

  // 5. Aircraft (layer 6) in chase / title / debrief OR interior cockpit frame in cockpit view
  if (showExternalPlane && planeInfo) {
    // Draw spinning propeller glow BEHIND the fuselage so tail & cabin sit crisply in front!
    drawPropBlur(ctx, cam, planeInfo);
    const planeOnly = drawList.filter((d) => d.layer >= 6);
    drawSortedTris(ctx, planeOnly);
    drawTailDecal(ctx, cam, planeInfo, state);
  } else {
    drawCockpitOverlay(ctx, state, width, height);
  }

  // Subtle golden flash pulse on passing through a ring
  if (state.ringFlash > 0) {
    ctx.fillStyle = `rgba(255, 224, 128, ${(state.ringFlash * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  return cam;
}
