// HiDPI antialiased Canvas 2D 3D scene renderer for DAWNPOST v4.
// Delivers smooth per-facet gradient shading, volumetric dawn sunrise, rim-lit mountains,
// detailed hot-air balloons, dual golden holographic ghost planes with curved dashed route arcs,
// prominent banking bush plane DP-27, and first-person cockpit with live-animated control yoke.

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
  shadeDawnRgb,
  makeFacetGradientPair,
  rgbToCss,
} from './math3d.js';
import { sampleTerrainY, WATER_Y } from './world.js';
import { buildAircraftWorldTris, buildGhostPlaneGeometry, transformLocalToWorld } from './aircraft.js';

export function buildFrameCamera(state, width, height) {
  const craft = state.plane;
  const basis = basisFromEuler(craft.yaw, craft.pitch, craft.roll);

  if (state.cameraMode === 'cockpit' && state.mode !== 'title' && state.mode !== 'debrief') {
    const pilotEye = transformLocalToWorld(craft, basis, 1.95, { x: 0, y: 0.72, z: 0.58 });
    const lookPoint = {
      x: pilotEye.x + basis.forward.x * 165 - basis.up.x * 5,
      y: pilotEye.y + basis.forward.y * 165 - basis.up.y * 5,
      z: pilotEye.z + basis.forward.z * 165 - basis.up.z * 5,
    };
    const cockpitCam = makeCamera(pilotEye, lookPoint, basis.up, 56, width, height);
    cockpitCam.near = 0.7;
    return cockpitCam;
  }

  const jx = state.camera.shake > 0 ? Math.sin(state.time * 57) * state.camera.shake * 0.85 : 0;
  const jy = state.camera.shake > 0 ? Math.cos(state.time * 43) * state.camera.shake * 0.65 : 0;
  const eyePos = {
    x: state.camera.eye.x + jx,
    y: state.camera.eye.y + jy,
    z: state.camera.eye.z,
  };
  const aimDist = state.mode === 'debrief' ? 92 : 128;
  const aimLift = state.mode === 'title' ? 7.5 : state.mode === 'debrief' ? 9.5 : 0.8;
  const aimPoint = {
    x: craft.x + basis.forward.x * aimDist,
    y: craft.y + basis.forward.y * aimDist + aimLift,
    z: craft.z + basis.forward.z * aimDist,
  };

  const lag = state.camera.rollLag * 0.42;
  const upVec = {
    x: -Math.sin(lag) * Math.cos(craft.yaw),
    y: Math.cos(lag),
    z: Math.sin(lag) * Math.sin(craft.yaw),
  };
  const dynamicFov = 53 + clamp((craft.speed - 38) * 0.16, -2, 5);
  return makeCamera(eyePos, aimPoint, upVec, dynamicFov, width, height);
}

function paintDawnSky(ctx, cam, leg, width, height) {
  const pitchRad = Math.asin(clamp(cam.forward.y, -0.95, 0.95));
  const horizonLine = clamp(cam.cy + Math.tan(pitchRad) * cam.focal, -height * 0.35, height * 1.15);
  const pal = leg.palette;

  const skySpan = Math.max(height * 0.66, horizonLine + 110);
  const skyGrad = ctx.createLinearGradient(0, 0, 0, skySpan);
  skyGrad.addColorStop(0.0, pal.skyTop);
  skyGrad.addColorStop(0.3, pal.skyMid);
  skyGrad.addColorStop(0.58, pal.skyWarm);
  skyGrad.addColorStop(0.84, pal.skyHorizon);
  skyGrad.addColorStop(1.0, '#ffe1ac');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal indigo-to-apricot atmospheric wash
  const diagGrad = ctx.createLinearGradient(0, 0, width, height * 0.65);
  diagGrad.addColorStop(0.0, 'rgba(18, 22, 68, 0.34)');
  diagGrad.addColorStop(0.5, 'rgba(128, 66, 138, 0.08)');
  diagGrad.addColorStop(1.0, 'rgba(255, 176, 114, 0.22)');
  ctx.fillStyle = diagGrad;
  ctx.fillRect(0, 0, width, Math.max(height * 0.7, horizonLine + 120));

  if (horizonLine < height) {
    const floorGrad = ctx.createLinearGradient(0, horizonLine - 20, 0, height);
    floorGrad.addColorStop(0.0, '#d89892');
    floorGrad.addColorStop(0.45, '#969454');
    floorGrad.addColorStop(1.0, '#4c6e46');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, Math.max(0, horizonLine - 2), width, height - Math.max(0, horizonLine - 2));
  }

  // Sunrise disc, broad atmospheric halo, and soft crepuscular rays
  const sunFar = {
    x: cam.eye.x + leg.sunDir.x * 4200,
    y: cam.eye.y + leg.sunDir.y * 4200,
    z: cam.eye.z + leg.sunDir.z * 4200,
  };
  const sunPx = projectWorldPoint(cam, sunFar);
  if (sunPx) {
    const haloRad = width * 0.44;
    const halo = ctx.createRadialGradient(sunPx.x, sunPx.y, 8, sunPx.x, sunPx.y, haloRad);
    halo.addColorStop(0.0, 'rgba(255, 250, 220, 0.96)');
    halo.addColorStop(0.12, 'rgba(255, 220, 152, 0.68)');
    halo.addColorStop(0.36, 'rgba(255, 166, 132, 0.30)');
    halo.addColorStop(0.7, 'rgba(236, 120, 138, 0.10)');
    halo.addColorStop(1.0, 'rgba(255, 140, 130, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunPx.x, sunPx.y, haloRad, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(sunPx.x, sunPx.y);
    for (let r = 0; r < 6; r++) {
      const ang = -Math.PI * 0.88 + r * 0.24;
      const beam = ctx.createLinearGradient(0, 0, Math.cos(ang) * 440, Math.sin(ang) * 440);
      beam.addColorStop(0, 'rgba(255, 236, 184, 0.12)');
      beam.addColorStop(1, 'rgba(255, 210, 150, 0.0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - 0.055) * 440, Math.sin(ang - 0.055) * 440);
      ctx.lineTo(Math.cos(ang + 0.055) * 440, Math.sin(ang + 0.055) * 440);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(sunPx.x, sunPx.y, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  return horizonLine;
}

function generateBalloonGeometry(world, clock) {
  const facets = [];
  const tetherPairs = [];
  const profile = [
    [-1.15, 0.22],
    [-0.65, 0.64],
    [-0.05, 0.96],
    [0.52, 0.94],
    [0.96, 0.56],
    [1.2, 0.01],
  ];

  for (const bln of world.balloons) {
    const cx = bln.x + Math.sin(clock * 0.14 + bln.phase) * 24;
    const cy = bln.y + Math.sin(clock * 0.45 + bln.phase) * 12;
    const cz = bln.z + Math.cos(clock * 0.11 + bln.phase) * 16;
    const rad = bln.r;
    const gores = 12;

    for (let band = 0; band < profile.length - 1; band++) {
      const [yLo, rLo] = [profile[band][0] * rad, profile[band][1] * rad];
      const [yHi, rHi] = [profile[band + 1][0] * rad, profile[band + 1][1] * rad];
      for (let g = 0; g < gores; g++) {
        const a0 = (g / gores) * Math.PI * 2 + bln.phase;
        const a1 = ((g + 1) / gores) * Math.PI * 2 + bln.phase;
        const q00 = { x: cx + Math.cos(a0) * rLo, y: cy + yLo, z: cz + Math.sin(a0) * rLo };
        const q10 = { x: cx + Math.cos(a1) * rLo, y: cy + yLo, z: cz + Math.sin(a1) * rLo };
        const q01 = { x: cx + Math.cos(a0) * rHi, y: cy + yHi, z: cz + Math.sin(a0) * rHi };
        const q11 = { x: cx + Math.cos(a1) * rHi, y: cy + yHi, z: cz + Math.sin(a1) * rHi };
        const tone = band === 2 ? bln.colors[(g + 1) % bln.colors.length] : bln.colors[g % bln.colors.length];
        const midA = (a0 + a1) * 0.5;
        const normal = norm3({ x: Math.cos(midA), y: band >= 3 ? 0.52 : band === 0 ? -0.42 : 0.05, z: Math.sin(midA) });

        facets.push({ v: [q00, q01, q11], n: normal, color: tone, layer: 4, fogScale: 0.58, strokeSame: true, alpha: 1, smoothGrad: true, gradStrength: 0.09 });
        if (rHi > 0.1) {
          facets.push({ v: [q00, q11, q10], n: normal, color: tone, layer: 4, fogScale: 0.58, strokeSame: true, alpha: 1, smoothGrad: true, gradStrength: 0.09 });
        }
      }
    }

    // Glowing propane burner flame at throat
    const fy = cy - rad * 1.24;
    facets.push({
      v: [{ x: cx - rad * 0.12, y: fy, z: cz }, { x: cx + rad * 0.12, y: fy, z: cz }, { x: cx, y: fy + rad * 0.22, z: cz }],
      n: { x: 0, y: 0, z: -1 },
      color: [255, 214, 108],
      layer: 4,
      emissive: true,
      doubleSided: true,
      fogScale: 0.3,
      alpha: 0.9,
    });

    // Gondola basket & suspension cables
    const by = cy - rad * 1.56;
    const bs = rad * 0.19;
    const b0 = { x: cx - bs, y: by - bs, z: cz - bs };
    const b1 = { x: cx + bs, y: by - bs, z: cz - bs };
    const b2 = { x: cx + bs, y: by + bs, z: cz - bs };
    const b3 = { x: cx - bs, y: by + bs, z: cz - bs };
    facets.push({ v: [b0, b3, b2], n: { x: 0, y: 0, z: -1 }, color: [128, 86, 54], layer: 4, doubleSided: true, fogScale: 0.58, alpha: 1 });
    facets.push({ v: [b0, b2, b1], n: { x: 0, y: 0, z: -1 }, color: [166, 118, 76], layer: 4, doubleSided: true, fogScale: 0.58, alpha: 1 });

    tetherPairs.push([
      [{ x: cx - rad * 0.18, y: cy - rad * 1.15, z: cz }, { x: cx - bs, y: by + bs, z: cz }],
      [{ x: cx + rad * 0.18, y: cy - rad * 1.15, z: cz }, { x: cx + bs, y: by + bs, z: cz }],
    ]);
  }
  return { facets, tetherPairs };
}

function projectAndShadeBatch(tris, cam, leg, shift, bucket) {
  const sx = shift ? shift.x : 0;
  const sy = shift ? shift.y : 0;
  const sz = shift ? shift.z : 0;
  const hasShift = Boolean(sx || sy || sz);

  for (let i = 0; i < tris.length; i++) {
    const tri = tris[i];
    const p0 = hasShift ? { x: tri.v[0].x + sx, y: tri.v[0].y + sy, z: tri.v[0].z + sz } : tri.v[0];
    const p1 = hasShift ? { x: tri.v[1].x + sx, y: tri.v[1].y + sy, z: tri.v[1].z + sz } : tri.v[1];
    const p2 = hasShift ? { x: tri.v[2].x + sx, y: tri.v[2].y + sy, z: tri.v[2].z + sz } : tri.v[2];

    const c0 = worldToCam(cam, p0);
    const c1 = worldToCam(cam, p1);
    const c2 = worldToCam(cam, p2);

    if (c0.z <= cam.near && c1.z <= cam.near && c2.z <= cam.near) continue;
    if ((c0.z + c1.z + c2.z) / 3 > cam.far) continue;

    if (!tri.doubleSided && dot3(tri.n, sub3(p0, cam.eye)) >= 0) continue;

    let poly = [c0, c1, c2];
    if (c0.z < cam.near || c1.z < cam.near || c2.z < cam.near) {
      poly = clipPolyNear(poly, cam.near);
      if (poly.length < 3) continue;
    }

    const screenPts = new Array(poly.length);
    let loX = Infinity;
    let hiX = -Infinity;
    let loY = Infinity;
    let hiY = -Infinity;
    let sumZ = 0;
    for (let k = 0; k < poly.length; k++) {
      const sp = projectCamPoint(cam, poly[k]);
      screenPts[k] = sp;
      if (sp.x < loX) loX = sp.x;
      if (sp.x > hiX) hiX = sp.x;
      if (sp.y < loY) loY = sp.y;
      if (sp.y > hiY) hiY = sp.y;
      sumZ += poly[k].z;
    }
    if (hiX < -80 || loX > cam.width + 80 || hiY < -80 || loY > cam.height + 80) continue;

    const meanZ = sumZ / poly.length;
    const litRgb = shadeDawnRgb(tri.color, tri.n, meanZ, {
      sunDir: leg.sunDir,
      fogCol: leg.palette.fog,
      emissive: tri.emissive,
      fogScale: tri.fogScale,
      alpha: tri.alpha,
      isCloud: tri.isCloud,
      isSnow: tri.isSnow,
      isWater: tri.isWater,
      sunStrength: tri.isPlane ? 0.88 : tri.isWater ? 0.68 : 0.98,
      keyStrength: tri.isPlane ? 0.52 : 0.38,
      ambStrength: tri.isPlane ? 0.7 : 0.58,
      rimStrength: tri.isPlane ? 0.34 : 0.24,
    });

    const alpha = tri.alpha ?? 1;
    const needsGrad = Boolean(tri.smoothGrad && hiY - loY > 14 && alpha >= 0.85 && !tri.emissive);
    bucket.push({
      pts: screenPts,
      loY,
      hiY,
      z: meanZ,
      layer: tri.layer,
      fillCss: rgbToCss(litRgb[0], litRgb[1], litRgb[2], alpha),
      gradPair: needsGrad ? makeFacetGradientPair(litRgb, tri.gradStrength ?? 0.085, alpha) : null,
      seamStroke: tri.strokeSame !== false,
    });
  }
}

function rasterizeSortedQueue(ctx, queue) {
  queue.sort((a, b) => (a.layer !== b.layer ? a.layer - b.layer : b.z - a.z));
  ctx.lineJoin = 'round';
  for (let i = 0; i < queue.length; i++) {
    const q = queue[i];
    const pts = q.pts;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
    ctx.closePath();

    if (q.gradPair) {
      const grad = ctx.createLinearGradient(0, q.loY, 0, q.hiY);
      grad.addColorStop(0, q.gradPair.hiCss);
      grad.addColorStop(1, q.gradPair.loCss);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = q.fillCss;
    }
    ctx.fill();

    if (q.seamStroke) {
      ctx.strokeStyle = q.fillCss;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }
}

function paintGhostRoutePreviews(ctx, cam, state) {
  if ((state.mode !== 'playing' && state.mode !== 'title') || state.cameraMode === 'cockpit') return;

  const craft = state.plane;
  const headingBasis = basisFromEuler(craft.yaw, 0, 0);
  const showDual = state.routeDecisionOpen || state.mode === 'title';

  for (let idx = 0; idx < state.leg.routes.length; idx++) {
    const selected = state.selectedRoute === idx;
    if (!showDual && !selected) continue;

    const route = state.leg.routes[idx];
    const strip = route.runway;
    const isSafeBranch = idx === 0;
    const glowMul = showDual ? (selected ? 1.0 : 0.88) : 0.72;

    const fwd = isSafeBranch ? 340 : 385;
    const lat = isSafeBranch ? -48 : 98;
    const lift = isSafeBranch ? 88 : 66;
    const hover = Math.sin(state.time * 2.1 + idx * 2.2) * 3.8;

    const holoPose = {
      x: craft.x + headingBasis.forward.x * fwd + headingBasis.right.x * lat,
      y: craft.y + lift + hover,
      z: craft.z + headingBasis.forward.z * fwd + headingBasis.right.z * lat,
      yaw: craft.yaw + (isSafeBranch ? -0.68 : 0.62),
      pitch: isSafeBranch ? 0.03 : 0.05,
      roll: isSafeBranch ? -0.26 : 0.24,
    };

    const endPin = { x: strip.x, y: strip.y + (isSafeBranch ? 48 : 54), z: strip.z - strip.length * 0.25 };
    const midCtrl = {
      x: lerp(holoPose.x, endPin.x, 0.48) + (isSafeBranch ? -85 : 95),
      y: Math.max(holoPose.y, endPin.y) + 26,
      z: lerp(holoPose.z, endPin.z, 0.48),
    };

    // Sample quadratic Bezier golden dashed trajectory
    const curvePts = [];
    for (let s = 0; s <= 26; s++) {
      const t = s / 26;
      const u = 1 - t;
      const sp = projectWorldPoint(cam, {
        x: u * u * holoPose.x + 2 * u * t * midCtrl.x + t * t * endPin.x,
        y: u * u * holoPose.y + 2 * u * t * midCtrl.y + t * t * endPin.y,
        z: u * u * holoPose.z + 2 * u * t * midCtrl.z + t * t * endPin.z,
      });
      if (sp) curvePts.push(sp);
    }

    if (curvePts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -state.time * 28;
      ctx.beginPath();
      ctx.moveTo(curvePts[0].x, curvePts[0].y);
      for (let k = 1; k < curvePts.length; k++) ctx.lineTo(curvePts[k].x, curvePts[k].y);
      ctx.strokeStyle = `rgba(255, 206, 86, ${(0.32 * glowMul).toFixed(2)})`;
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 240, 168, ${(0.95 * glowMul).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Translucent golden hologram silhouette + double-pass neon-gold wireframe
    const holo = buildGhostPlaneGeometry(holoPose, isSafeBranch ? 4.4 : 4.2);
    ctx.save();
    ctx.fillStyle = `rgba(255, 214, 96, ${(0.18 * glowMul).toFixed(2)})`;
    for (const poly of holo.shells) {
      const projected = poly.map((v) => projectWorldPoint(cam, v)).filter(Boolean);
      if (projected.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(projected[0].x, projected[0].y);
      for (let k = 1; k < projected.length; k++) ctx.lineTo(projected[k].x, projected[k].y);
      ctx.closePath();
      ctx.fill();
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [css, lw] of [
      [`rgba(255, 198, 72, ${(0.34 * glowMul).toFixed(2)})`, 5.2],
      [`rgba(255, 242, 166, ${(0.92 * glowMul).toFixed(2)})`, 1.7],
    ]) {
      ctx.strokeStyle = css;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (const [vA, vB] of holo.lines) {
        const sA = projectWorldPoint(cam, vA);
        const sB = projectWorldPoint(cam, vB);
        if (!sA || !sB) continue;
        ctx.moveTo(sA.x, sA.y);
        ctx.lineTo(sB.x, sB.y);
      }
      ctx.stroke();
    }

    const propCam = worldToCam(cam, holo.propCenter);
    if (propCam.z > cam.near + 2) {
      const sp = projectCamPoint(cam, propCam);
      ctx.strokeStyle = `rgba(255, 238, 152, ${(0.72 * glowMul).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, clamp((5.6 * cam.focal) / propCam.z, 6, 36), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function paintGoldenRings(ctx, cam, state) {
  let visibleRings = state.rings.filter((r) => !r.passed);
  if (state.cameraMode === 'chase' && state.routeDecisionOpen && state.mode === 'playing') {
    const highRouteRings = state.leg.routes[1]?.rings ?? [];
    visibleRings = highRouteRings.length > 0
      ? [{ ...highRouteRings[highRouteRings.length - 1], index: 0, passed: false, pulse: 0 }]
      : visibleRings.slice(-1);
  }

  const sorted = visibleRings
    .map((ring) => ({ ring, cp: worldToCam(cam, ring) }))
    .filter((entry) => entry.cp.z > cam.near + 2 && entry.cp.z < 4200)
    .sort((a, b) => b.cp.z - a.cp.z);

  const leadRing = visibleRings[0];
  for (const { ring, cp } of sorted) {
    const sp = projectCamPoint(cam, cp);
    const active = Boolean(leadRing && ring.index === leadRing.index);
    const rad = clamp((ring.radius * cam.focal) / cp.z, 10, 210) * (1 + Math.sin(state.time * 3.6 + ring.pulse) * 0.04);

    ctx.save();
    ctx.translate(sp.x, sp.y);

    const aura = ctx.createRadialGradient(0, 0, rad * 0.65, 0, 0, rad * 1.55);
    aura.addColorStop(0.0, 'rgba(255, 224, 112, 0.0)');
    aura.addColorStop(0.45, active ? 'rgba(255, 212, 88, 0.44)' : 'rgba(255, 212, 88, 0.2)');
    aura.addColorStop(0.68, active ? 'rgba(255, 244, 178, 0.52)' : 'rgba(255, 234, 150, 0.24)');
    aura.addColorStop(1.0, 'rgba(255, 196, 78, 0.0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Inner concentric ring
    ctx.strokeStyle = active ? 'rgba(255, 230, 122, 0.72)' : 'rgba(255, 224, 120, 0.42)';
    ctx.lineWidth = Math.max(1.5, rad * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.64, 0, Math.PI * 2);
    ctx.stroke();

    // Primary golden torus outline + inner highlight
    ctx.strokeStyle = active ? '#ffe784' : 'rgba(255, 226, 128, 0.68)';
    ctx.lineWidth = Math.max(2.6, rad * 0.11);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = active ? '#fff9d8' : 'rgba(255, 248, 208, 0.58)';
    ctx.lineWidth = Math.max(1.2, rad * 0.042);
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    if (active && rad > 18) {
      if (state.cameraMode === 'cockpit') {
        const span = rad * 0.28;
        const bob = Math.sin(state.time * 4.2) * rad * 0.05;
        ctx.strokeStyle = 'rgba(255, 246, 192, 0.94)';
        ctx.lineWidth = Math.max(2.2, rad * 0.07);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-span, -span * 0.26 + bob);
        ctx.lineTo(0, span * 0.4 + bob);
        ctx.lineTo(span, -span * 0.26 + bob);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, rad * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function paintBeaconsShadowAndEffects(ctx, cam, state, tetherPairs) {
  // Balloon rigging cables
  ctx.strokeStyle = 'rgba(72, 54, 44, 0.55)';
  ctx.lineWidth = 1.1;
  for (const pair of tetherPairs) {
    for (const [vA, vB] of pair) {
      const sA = projectWorldPoint(cam, vA);
      const sB = projectWorldPoint(cam, vB);
      if (!sA || !sB) continue;
      ctx.beginPath();
      ctx.moveTo(sA.x, sA.y);
      ctx.lineTo(sB.x, sB.y);
      ctx.stroke();
    }
  }

  // Pulsing runway edge lamps
  const blink = 0.68 + 0.32 * Math.sin(state.time * 4.5);
  for (const lightSet of state.world.runwayLightsByRoute) {
    for (let i = 0; i < lightSet.length; i++) {
      const cp = worldToCam(cam, lightSet[i]);
      if (cp.z <= cam.near + 5 || cp.z > 2500) continue;
      const sp = projectCamPoint(cam, cp);
      const endLight = i < 2 || i >= lightSet.length - 2;
      ctx.fillStyle = endLight
        ? `rgba(110, 245, 160, ${(0.85 * blink).toFixed(2)})`
        : `rgba(255, 218, 128, ${(0.78 * blink).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, clamp(1050 / cp.z, 1.4, 5.2), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft ground shadow projected directly beneath DP-27
  const craft = state.plane;
  const gndY = Math.max(WATER_Y, sampleTerrainY(craft.x, craft.z, state.leg));
  const agl = craft.y - gndY;
  if (agl >= 0 && agl <= 260) {
    const spread = 1 + agl * 0.011;
    const flatBasis = basisFromEuler(craft.yaw, 0, 0);
    const footprint = [
      [0, 9.0 * spread],
      [13.5 * spread, 1.2],
      [0, -9.0 * spread],
      [-13.5 * spread, 1.2],
    ].map(([rx, rz]) =>
      projectWorldPoint(cam, {
        x: craft.x + flatBasis.right.x * rx + flatBasis.forward.x * rz,
        y: gndY + 1.1,
        z: craft.z + flatBasis.right.z * rx + flatBasis.forward.z * rz,
      })
    );
    if (footprint.every(Boolean)) {
      ctx.fillStyle = `rgba(20, 24, 38, ${clamp(0.38 * (1 - agl / 260), 0.04, 0.38).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(footprint[0].x, footprint[0].y);
      for (let i = 1; i < footprint.length; i++) ctx.lineTo(footprint[i].x, footprint[i].y);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Wingtip vapor ribbons
  for (const ribbon of [state.trails.left, state.trails.right]) {
    if (ribbon.length < 2) continue;
    ctx.beginPath();
    let penDown = false;
    for (const pt of ribbon) {
      const sp = projectWorldPoint(cam, pt);
      if (!sp) continue;
      if (!penDown) {
        ctx.moveTo(sp.x, sp.y);
        penDown = true;
      } else {
        ctx.lineTo(sp.x, sp.y);
      }
    }
    if (penDown) {
      ctx.strokeStyle = 'rgba(255, 246, 232, 0.24)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  }

  // Airflow speed lines & burst particles
  if (craft.speed > 36 && state.mode === 'playing') {
    ctx.strokeStyle = `rgba(255, 244, 224, ${clamp((craft.speed - 36) / 30, 0, 0.26).toFixed(3)})`;
    ctx.lineWidth = 1.25;
    for (const ws of state.windStreaks) {
      const a = projectCamPoint(cam, { x: ws.ox, y: ws.oy, z: ws.oz });
      const b = projectCamPoint(cam, { x: ws.ox, y: ws.oy, z: ws.oz + ws.len });
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  for (const p of state.particles) {
    const cp = worldToCam(cam, p);
    if (cp.z <= cam.near) continue;
    const sp = projectCamPoint(cam, cp);
    ctx.fillStyle = rgbToCss(p.color[0], p.color[1], p.color[2], clamp(p.life, 0, 1));
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, clamp((p.size * cam.focal) / cp.z, 1.5, 16) * p.life, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintPropDiscAndDecals(ctx, cam, craftData, state, phase) {
  if (phase === 'prop') {
    const pc = worldToCam(cam, craftData.propCenter);
    if (pc.z <= cam.near + 1) return;
    const sp = projectCamPoint(cam, pc);
    const rad = clamp((4.1 * cam.focal) / pc.z, 10, 112);
    const disc = ctx.createRadialGradient(sp.x, sp.y, rad * 0.12, sp.x, sp.y, rad);
    disc.addColorStop(0.0, 'rgba(255, 224, 152, 0.08)');
    disc.addColorStop(0.62, 'rgba(250, 234, 206, 0.22)');
    disc.addColorStop(0.9, 'rgba(255, 238, 188, 0.44)');
    disc.addColorStop(1.0, 'rgba(255, 238, 188, 0.0)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 242, 204, 0.52)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, rad * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  // Tail "DP-27" & fuselage side "04" markings
  const tailCam = worldToCam(cam, craftData.tailLeft);
  if (tailCam.z > cam.near + 2 && tailCam.z < 65) {
    const sp = projectCamPoint(cam, tailCam);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-state.plane.roll * 0.35);
    ctx.font = `700 ${clamp(Math.round((0.58 * cam.focal) / tailCam.z), 9, 17)}px "Liberation Sans", "DejaVu Sans", sans-serif`;
    ctx.fillStyle = 'rgba(42, 34, 38, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DP-27', 0, 0);
    ctx.restore();
  }
  const sideCam = worldToCam(cam, craftData.fuseSide);
  if (sideCam.z > cam.near + 2 && sideCam.z < 55) {
    const sp = projectCamPoint(cam, sideCam);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-state.plane.roll * 0.42 - 0.14);
    ctx.font = `700 ${clamp(Math.round((0.64 * cam.focal) / sideCam.z), 9, 18)}px "Liberation Mono", "DejaVu Sans Mono", monospace`;
    ctx.fillStyle = 'rgba(186, 52, 42, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('04', 0, 0);
    ctx.restore();
  }
}

// Sculpted live-animated dual-horn cockpit control yoke (rotates with bank & pulls/pushes with pitch)
function paintAnimatedYoke(ctx, state, width, panelLipY) {
  const craft = state.plane;
  const steerAngle = clamp(craft.roll * 1.15, -1.02, 1.02);
  const pullOffset = clamp(craft.pitch * 36, -18, 22);
  const pullScale = 1 + clamp(craft.pitch * 0.14, -0.07, 0.08);
  const engineHum = Math.sin(state.time * 32) * 0.6;

  const midX = width * 0.5;
  const bootY = panelLipY + 26;
  const bossY = panelLipY - 4 + pullOffset + engineHum;

  ctx.save();

  // Rubber bellows boot at steering column entry
  ctx.fillStyle = '#0d1017';
  ctx.beginPath();
  ctx.ellipse(midX, bootY, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 146, 174, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let rib = 0; rib < 3; rib++) {
    ctx.strokeStyle = 'rgba(68, 78, 96, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(midX, bootY - rib * 3.5, 28 - rib * 4, 10 - rib * 1.4, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // Brushed metallic control column shaft
  const shaftGrad = ctx.createLinearGradient(midX - 14, 0, midX + 14, 0);
  shaftGrad.addColorStop(0.0, '#1e2430');
  shaftGrad.addColorStop(0.32, '#5c677d');
  shaftGrad.addColorStop(0.55, '#8c98b0');
  shaftGrad.addColorStop(0.8, '#2b3242');
  shaftGrad.addColorStop(1.0, '#141822');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(midX - 13, bootY + 2);
  ctx.lineTo(midX - 11, bossY + 12);
  ctx.lineTo(midX + 11, bossY + 12);
  ctx.lineTo(midX + 13, bootY + 2);
  ctx.closePath();
  ctx.fill();

  // Ambient occlusion shadow cast on glareshield
  ctx.fillStyle = 'rgba(6, 9, 16, 0.42)';
  ctx.beginPath();
  ctx.ellipse(midX, bossY + 24, 148 * pullScale, 26 * pullScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rotate & scale ram's-horn yoke assembly with live pilot control inputs
  ctx.translate(midX, bossY);
  ctx.rotate(steerAngle);
  ctx.scale(pullScale, pullScale);

  const traceHornProfile = () => {
    ctx.beginPath();
    ctx.moveTo(-26, 22);
    ctx.lineTo(26, 22);
    ctx.bezierCurveTo(68, 22, 118, 20, 142, 4);
    ctx.bezierCurveTo(164, -10, 174, -44, 166, -86);
    ctx.bezierCurveTo(162, -106, 146, -112, 134, -102);
    ctx.bezierCurveTo(124, -92, 128, -56, 120, -32);
    ctx.bezierCurveTo(112, -10, 74, -6, 32, -8);
    ctx.bezierCurveTo(14, -14, -14, -14, -32, -8);
    ctx.bezierCurveTo(-74, -6, -112, -10, -120, -32);
    ctx.bezierCurveTo(-128, -56, -124, -92, -134, -102);
    ctx.bezierCurveTo(-146, -112, -162, -106, -166, -86);
    ctx.bezierCurveTo(-174, -44, -164, -10, -142, 4);
    ctx.bezierCurveTo(-118, 20, -68, 22, -26, 22);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  const bodyGrad = ctx.createLinearGradient(0, -108, 0, 26);
  bodyGrad.addColorStop(0.0, '#444d5e');
  bodyGrad.addColorStop(0.28, '#2b3240');
  bodyGrad.addColorStop(0.68, '#1b202a');
  bodyGrad.addColorStop(1.0, '#10141c');
  traceHornProfile();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.restore();

  traceHornProfile();
  ctx.strokeStyle = 'rgba(255, 214, 172, 0.34)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Molded leather handgrips with tactile finger ribs
  for (const sgn of [-1, 1]) {
    ctx.fillStyle = '#161a24';
    ctx.beginPath();
    ctx.ellipse(sgn * 146, -54, 18, 44, sgn * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 148, 178, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 228, 198, 0.14)';
    ctx.lineWidth = 1.5;
    for (let k = -3; k <= 3; k++) {
      const gy = -54 + k * 10;
      const gx = sgn * (146 + k * 1.2);
      ctx.beginPath();
      ctx.moveTo(gx - 11, gy);
      ctx.lineTo(gx + 11, gy);
      ctx.stroke();
    }
  }

  // Left horn red PTT button & right horn trim rocker
  ctx.fillStyle = '#e04e3d';
  ctx.beginPath();
  ctx.arc(-144, -92, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb8a8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = '#3c4658';
  ctx.beginPath();
  ctx.roundRect(136, -98, 14, 11, 3);
  ctx.fill();
  ctx.strokeStyle = '#9aa8be';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center brushed metallic boss & engraved "DP-27" medallion
  const hubGrad = ctx.createRadialGradient(-6, -4, 4, 0, 5, 34);
  hubGrad.addColorStop(0.0, '#4a556a');
  hubGrad.addColorStop(0.55, '#222836');
  hubGrad.addColorStop(1.0, '#121620');
  ctx.fillStyle = hubGrad;
  ctx.beginPath();
  ctx.roundRect(-34, -14, 68, 38, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202, 214, 234, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#0d111a';
  ctx.beginPath();
  ctx.roundRect(-24, -6, 48, 22, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = '#f8cb58';
  ctx.font = '700 10px "Liberation Mono", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DP-27', 0, 5);

  ctx.restore();
}

// First-person cockpit interior framing (canopy pillars, wet compass, cowling, prop, annunciators & control yoke)
function paintCockpitCabin(ctx, state, width, height) {
  const craft = state.plane;
  const shiftX = -craft.roll * 20;
  const shiftY = craft.pitch * 14 + Math.sin(state.time * 24) * 0.7;
  const lipY = height - 134;

  ctx.save();
  ctx.translate(shiftX, shiftY);

  // Translucent spinning propeller blur outside front windshield
  const propX = width * 0.5;
  const propY = lipY - 44;
  const propR = 178;
  const blur = ctx.createRadialGradient(propX, propY, 14, propX, propY, propR);
  blur.addColorStop(0.0, 'rgba(255, 224, 152, 0.04)');
  blur.addColorStop(0.68, 'rgba(255, 232, 186, 0.12)');
  blur.addColorStop(0.92, 'rgba(255, 240, 200, 0.25)');
  blur.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
  ctx.fillStyle = blur;
  ctx.beginPath();
  ctx.arc(propX, propY, propR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(propX, propY);
  ctx.rotate(craft.propAngle);
  ctx.fillStyle = 'rgba(48, 38, 38, 0.14)';
  ctx.fillRect(-9, -propR * 0.94, 18, propR * 1.88);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillStyle = 'rgba(255, 232, 188, 0.11)';
  ctx.fillRect(-5, -propR * 0.88, 10, propR * 1.76);
  ctx.restore();

  // Sloped coral & cream nose cowling
  const hoodGrad = ctx.createLinearGradient(0, lipY - 92, 0, lipY + 12);
  hoodGrad.addColorStop(0.0, '#ee6d56');
  hoodGrad.addColorStop(0.45, '#d45442');
  hoodGrad.addColorStop(1.0, '#7c302a');
  ctx.fillStyle = hoodGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.25, lipY + 14);
  ctx.lineTo(width * 0.37, lipY - 58);
  ctx.quadraticCurveTo(width * 0.5, lipY - 86, width * 0.63, lipY - 58);
  ctx.lineTo(width * 0.75, lipY + 14);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#efe2c8';
  for (const [x0, x1, x2, x3] of [
    [0.25, 0.37, 0.33, 0.18],
    [0.75, 0.63, 0.67, 0.82],
  ]) {
    ctx.beginPath();
    ctx.moveTo(width * x0, lipY + 14);
    ctx.lineTo(width * x1, lipY - 58);
    ctx.lineTo(width * x2, lipY - 52);
    ctx.lineTo(width * x3, lipY + 14);
    ctx.closePath();
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255, 224, 188, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, lipY - 74);
  ctx.lineTo(width * 0.5, lipY + 2);
  ctx.stroke();

  // Subtle glass reflection
  const sheen = ctx.createLinearGradient(120, 60, 420, 260);
  sheen.addColorStop(0, 'rgba(255, 240, 220, 0.08)');
  sheen.addColorStop(1, 'rgba(255, 240, 220, 0.0)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(116, 62);
  ctx.lineTo(310, 62);
  ctx.lineTo(190, 240);
  ctx.lineTo(86, 240);
  ctx.closePath();
  ctx.fill();

  // Riveted canopy A-pillars & roof brow
  const leftPillar = ctx.createLinearGradient(0, 0, 148, 0);
  leftPillar.addColorStop(0, '#12161f');
  leftPillar.addColorStop(0.75, '#1f2634');
  leftPillar.addColorStop(1, '#2f384a');
  ctx.fillStyle = leftPillar;
  ctx.beginPath();
  ctx.moveTo(-140, -20);
  ctx.lineTo(146, -20);
  ctx.lineTo(74, lipY + 56);
  ctx.lineTo(-140, lipY + 56);
  ctx.closePath();
  ctx.fill();

  const rightPillar = ctx.createLinearGradient(width - 148, 0, width, 0);
  rightPillar.addColorStop(0, '#2f384a');
  rightPillar.addColorStop(0.25, '#1f2634');
  rightPillar.addColorStop(1, '#12161f');
  ctx.fillStyle = rightPillar;
  ctx.beginPath();
  ctx.moveTo(width + 140, -20);
  ctx.lineTo(width - 146, -20);
  ctx.lineTo(width - 74, lipY + 56);
  ctx.lineTo(width + 140, lipY + 56);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(186, 200, 224, 0.32)';
  for (let r = 0; r < 9; r++) {
    const t = (r + 0.5) / 9;
    const ry = lerp(74, lipY + 10, t);
    const rx = lerp(130, 82, t);
    ctx.beginPath();
    ctx.arc(rx, ry, 2.2, 0, Math.PI * 2);
    ctx.arc(width - rx, ry, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#151a24';
  ctx.fillRect(-140, -20, width + 280, 78);

  // Cream wing-root overhead visors
  ctx.fillStyle = '#e0d3bd';
  ctx.beginPath();
  ctx.moveTo(142, 56);
  ctx.lineTo(270, 56);
  ctx.lineTo(130, 92);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width - 142, 56);
  ctx.lineTo(width - 270, 56);
  ctx.lineTo(width - 130, 92);
  ctx.closePath();
  ctx.fill();

  // Center compass post + illuminated heading drum
  ctx.fillStyle = '#1d2330';
  ctx.fillRect(width * 0.5 - 5, 42, 10, 90);
  ctx.fillStyle = '#121722';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 28, 94, 56, 34, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202, 218, 240, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const headingDeg = ((Math.round((craft.yaw * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillStyle = '#f8d278';
  ctx.font = '700 13px "Liberation Mono", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${String(headingDeg).padStart(3, '0')}°`, width * 0.5, 111);

  // Matte-charcoal glareshield + lit cockpit annunciators
  const dashGrad = ctx.createLinearGradient(0, lipY - 20, 0, lipY + 56);
  dashGrad.addColorStop(0, '#272e3e');
  dashGrad.addColorStop(0.26, '#181d28');
  dashGrad.addColorStop(1, '#0f131b');
  ctx.fillStyle = dashGrad;
  ctx.beginPath();
  ctx.moveTo(-140, lipY + 18);
  ctx.lineTo(width * 0.2, lipY - 18);
  ctx.lineTo(width * 0.8, lipY - 18);
  ctx.lineTo(width + 140, lipY + 18);
  ctx.lineTo(width + 140, lipY + 72);
  ctx.lineTo(-140, lipY + 72);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 222, 178, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(width * 0.2, lipY - 18);
  ctx.lineTo(width * 0.8, lipY - 18);
  ctx.stroke();

  const lamps = [
    [-310, 'MASTER', '#48e67a'],
    [-244, craft.flaps ? 'FLAPS DN' : 'FLAPS UP', craft.flaps ? '#f8c852' : '#7a8da8'],
    [186, craft.ecoCruise ? 'ECO 62%' : 'CRUISE', craft.ecoCruise ? '#48e67a' : '#f8c852'],
    [252, craft.stallWarning ? 'STALL!' : 'NAV OK', craft.stallWarning ? '#ff5a48' : '#48e67a'],
  ];
  for (const [dx, label, col] of lamps) {
    const lx = width * 0.5 + dx;
    const ly = lipY - 4;
    ctx.fillStyle = '#0c1018';
    ctx.beginPath();
    ctx.roundRect(lx, ly, 58, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 168, 198, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = '700 8px "Liberation Mono", "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + 29, ly + 9.5);
  }

  ctx.restore();
  paintAnimatedYoke(ctx, state, width, lipY);
}

// Primary 3D scene entry point invoked each animation frame
export function renderScene(ctx, state, width, height) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const cam = buildFrameCamera(state, width, height);
  const leg = state.leg;
  const horizonY = paintDawnSky(ctx, cam, leg, width, height);

  const renderQueue = [];
  for (const cloud of state.world.clouds) {
    projectAndShadeBatch(cloud.tris, cam, leg, { x: cloud.x, y: cloud.y, z: cloud.z }, renderQueue);
  }
  projectAndShadeBatch(state.world.staticTris, cam, leg, null, renderQueue);

  const balloons = generateBalloonGeometry(state.world, state.time);
  projectAndShadeBatch(balloons.facets, cam, leg, null, renderQueue);

  const externalView = state.cameraMode === 'chase' || state.mode === 'title' || state.mode === 'debrief';
  let craftData = null;
  if (externalView) {
    craftData = buildAircraftWorldTris(state.plane, state.plane.propAngle, 1.95);
    projectAndShadeBatch(craftData.tris, cam, leg, null, renderQueue);
  }

  // World layers first (clouds -> peaks -> valley -> water/runways -> props)
  rasterizeSortedQueue(ctx, renderQueue.filter((item) => item.layer < 6));

  // Soft valley sunrise mist ribbon along horizon
  const mist = ctx.createLinearGradient(0, horizonY - 64, 0, horizonY + 48);
  mist.addColorStop(0.0, 'rgba(255, 202, 168, 0.0)');
  mist.addColorStop(0.5, 'rgba(248, 178, 166, 0.26)');
  mist.addColorStop(1.0, 'rgba(248, 178, 166, 0.0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, Math.max(0, horizonY - 64), width, 112);

  paintBeaconsShadowAndEffects(ctx, cam, state, balloons.tetherPairs);
  paintGhostRoutePreviews(ctx, cam, state);
  paintGoldenRings(ctx, cam, state);

  if (externalView && craftData) {
    paintPropDiscAndDecals(ctx, cam, craftData, state, 'prop');
    rasterizeSortedQueue(ctx, renderQueue.filter((item) => item.layer >= 6));
    paintPropDiscAndDecals(ctx, cam, craftData, state, 'decals');
  } else {
    paintCockpitCabin(ctx, state, width, height);
  }

  if (state.ringFlash > 0) {
    ctx.fillStyle = `rgba(255, 224, 128, ${(state.ringFlash * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  return cam;
}
