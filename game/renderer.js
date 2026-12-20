// Pure Canvas 2D Blender-style low-poly 3D renderer for DAWNPOST v4:
// Smooth per-facet gradient shading, antialiasing, golden-hour dawn sky + volumetric sun rays,
// snow-capped rim-lit mountains, patchwork fields, turquoise river + stone bridge, dense pine woods,
// glowing village cottages with chimneys, detailed hot-air balloons, two golden holographic ghost
// planes with dashed route arcs, prominent banked bush plane DP-27, and first-person cockpit with
// live-animated aviation control yoke (kemudi/setir pesawat).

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
  const p = state.plane;
  const basis = basisFromEuler(p.yaw, p.pitch, p.roll);

  if (state.cameraMode === 'cockpit' && state.mode !== 'title' && state.mode !== 'debrief') {
    const scale = 1.95;
    const eye = transformLocalToWorld(p, basis, scale, { x: 0, y: 0.72, z: 0.58 });
    const target = {
      x: eye.x + basis.forward.x * 165 - basis.up.x * 5,
      y: eye.y + basis.forward.y * 165 - basis.up.y * 5,
      z: eye.z + basis.forward.z * 165 - basis.up.z * 5,
    };
    const cam = makeCamera(eye, target, basis.up, 56, width, height);
    cam.near = 0.7;
    return cam;
  }

  // Heroic close chase camera matching mock-v4 composition
  const shakeX = state.camera.shake > 0 ? Math.sin(state.time * 57) * state.camera.shake * 0.85 : 0;
  const shakeY = state.camera.shake > 0 ? Math.cos(state.time * 43) * state.camera.shake * 0.65 : 0;
  const eye = {
    x: state.camera.eye.x + shakeX,
    y: state.camera.eye.y + shakeY,
    z: state.camera.eye.z,
  };
  const lookAhead = state.mode === 'debrief' ? 92 : 128;
  const target = {
    x: p.x + basis.forward.x * lookAhead,
    y: p.y + basis.forward.y * lookAhead + (state.mode === 'title' ? 7.5 : state.mode === 'debrief' ? 9.5 : 0.8),
    z: p.z + basis.forward.z * lookAhead,
  };

  const rLag = state.camera.rollLag * 0.42;
  const upHint = {
    x: -Math.sin(rLag) * Math.cos(p.yaw),
    y: Math.cos(rLag),
    z: Math.sin(rLag) * Math.sin(p.yaw),
  };

  const speedFov = 53 + clamp((p.speed - 38) * 0.16, -2, 5);
  return makeCamera(eye, target, upHint, speedFov, width, height);
}

function drawSkyAndSun(ctx, cam, leg, width, height) {
  const pitchAngle = Math.asin(clamp(cam.forward.y, -0.95, 0.95));
  const horizonY = clamp(cam.cy + Math.tan(pitchAngle) * cam.focal, -height * 0.35, height * 1.15);

  const pal = leg.palette;
  const skyGrad = ctx.createLinearGradient(0, 0, 0, Math.max(height * 0.66, horizonY + 110));
  skyGrad.addColorStop(0.0, pal.skyTop);
  skyGrad.addColorStop(0.3, pal.skyMid);
  skyGrad.addColorStop(0.58, pal.skyWarm);
  skyGrad.addColorStop(0.84, pal.skyHorizon);
  skyGrad.addColorStop(1.0, '#ffe1ac');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle indigo-to-rose diagonal dawn wash for depth
  const sideWash = ctx.createLinearGradient(0, 0, width, height * 0.65);
  sideWash.addColorStop(0.0, 'rgba(18, 22, 68, 0.34)');
  sideWash.addColorStop(0.5, 'rgba(128, 66, 138, 0.08)');
  sideWash.addColorStop(1.0, 'rgba(255, 176, 114, 0.22)');
  ctx.fillStyle = sideWash;
  ctx.fillRect(0, 0, width, Math.max(height * 0.7, horizonY + 120));

  if (horizonY < height) {
    const lowGrad = ctx.createLinearGradient(0, horizonY - 20, 0, height);
    lowGrad.addColorStop(0, '#d89892');
    lowGrad.addColorStop(0.45, '#969454');
    lowGrad.addColorStop(1, '#4c6e46');
    ctx.fillStyle = lowGrad;
    ctx.fillRect(0, Math.max(0, horizonY - 2), width, height - Math.max(0, horizonY - 2));
  }

  // Dawn sun radial bloom + subtle golden volumetric crepuscular rays
  const sunWorld = {
    x: cam.eye.x + leg.sunDir.x * 4200,
    y: cam.eye.y + leg.sunDir.y * 4200,
    z: cam.eye.z + leg.sunDir.z * 4200,
  };
  const sp = projectWorldPoint(cam, sunWorld);
  if (sp) {
    // Wide golden atmospheric bloom
    const glowR = width * 0.44;
    const bloom = ctx.createRadialGradient(sp.x, sp.y, 8, sp.x, sp.y, glowR);
    bloom.addColorStop(0.0, 'rgba(255, 250, 220, 0.96)');
    bloom.addColorStop(0.12, 'rgba(255, 220, 152, 0.68)');
    bloom.addColorStop(0.36, 'rgba(255, 166, 132, 0.30)');
    bloom.addColorStop(0.7, 'rgba(236, 120, 138, 0.10)');
    bloom.addColorStop(1.0, 'rgba(255, 140, 130, 0.0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Soft sunbeams radiating above mountain saddle
    ctx.save();
    ctx.translate(sp.x, sp.y);
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI * 0.88 + i * 0.24;
      const rayGrad = ctx.createLinearGradient(0, 0, Math.cos(ang) * 440, Math.sin(ang) * 440);
      rayGrad.addColorStop(0, 'rgba(255, 236, 184, 0.12)');
      rayGrad.addColorStop(1, 'rgba(255, 210, 150, 0.0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - 0.055) * 440, Math.sin(ang - 0.055) * 440);
      ctx.lineTo(Math.cos(ang + 0.055) * 440, Math.sin(ang + 0.055) * 440);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Sun core disc
    ctx.fillStyle = pal.sunCore;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  return horizonY;
}

// Detailed 12-segment multi-stripe hot-air balloons with burner glow, rigging lines & wicker basket
function buildBalloonTris(world, time) {
  const out = [];
  const rigs = [];
  for (const b of world.balloons) {
    const bx = b.x + Math.sin(time * 0.14 + b.phase) * 24;
    const by = b.y + Math.sin(time * 0.45 + b.phase) * 12;
    const bz = b.z + Math.cos(time * 0.11 + b.phase) * 16;
    const r = b.r;
    const segs = 12;
    const rings = [
      { y: -r * 1.15, rad: r * 0.22 },
      { y: -r * 0.65, rad: r * 0.64 },
      { y: -r * 0.05, rad: r * 0.96 },
      { y: r * 0.52, rad: r * 0.94 },
      { y: r * 0.96, rad: r * 0.56 },
      { y: r * 1.2, rad: 0.01 },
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
        // Vertical gore stripes with accent equatorial band
        const col = rk === 2 ? b.colors[(i + 1) % b.colors.length] : b.colors[i % b.colors.length];
        const n1 = norm3({
          x: Math.cos((a0 + a1) * 0.5),
          y: rk >= 3 ? 0.52 : rk === 0 ? -0.42 : 0.05,
          z: Math.sin((a0 + a1) * 0.5),
        });
        out.push({
          v: [p00, p01, p11],
          n: n1,
          color: col,
          layer: 4,
          fogScale: 0.58,
          strokeSame: true,
          alpha: 1,
          smoothGrad: true,
          gradStrength: 0.09,
        });
        if (r1.rad > 0.1) {
          out.push({
            v: [p00, p11, p10],
            n: n1,
            color: col,
            layer: 4,
            fogScale: 0.58,
            strokeSame: true,
            alpha: 1,
            smoothGrad: true,
            gradStrength: 0.09,
          });
        }
      }
    }

    // Warm burner flame glow inside balloon skirt
    const flameY = by - r * 1.24;
    out.push({
      v: [
        { x: bx - r * 0.12, y: flameY, z: bz },
        { x: bx + r * 0.12, y: flameY, z: bz },
        { x: bx, y: flameY + r * 0.22, z: bz },
      ],
      n: { x: 0, y: 0, z: -1 },
      color: [255, 214, 108],
      layer: 4,
      emissive: true,
      doubleSided: true,
      fogScale: 0.3,
      alpha: 0.9,
    });

    // Wicker gondola basket (4 faces) + rigging cords
    const gy = by - r * 1.56;
    const gs = r * 0.19;
    const basketCol = [128, 86, 54];
    const rimCol = [166, 118, 76];
    const g0 = { x: bx - gs, y: gy - gs, z: bz - gs };
    const g1 = { x: bx + gs, y: gy - gs, z: bz - gs };
    const g2 = { x: bx + gs, y: gy + gs, z: bz - gs };
    const g3 = { x: bx - gs, y: gy + gs, z: bz - gs };
    out.push({ v: [g0, g3, g2], n: { x: 0, y: 0, z: -1 }, color: basketCol, layer: 4, doubleSided: true, fogScale: 0.58, alpha: 1 });
    out.push({ v: [g0, g2, g1], n: { x: 0, y: 0, z: -1 }, color: rimCol, layer: 4, doubleSided: true, fogScale: 0.58, alpha: 1 });

    rigs.push([
      [{ x: bx - r * 0.18, y: by - r * 1.15, z: bz }, { x: bx - gs, y: gy + gs, z: bz }],
      [{ x: bx + r * 0.18, y: by - r * 1.15, z: bz }, { x: bx + gs, y: gy + gs, z: bz }],
    ]);
  }
  return { tris: out, rigs };
}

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

    if (c0.z <= cam.near && c1.z <= cam.near && c2.z <= cam.near) continue;
    const avgZ = (c0.z + c1.z + c2.z) / 3;
    if (avgZ > cam.far) continue;

    if (!t.doubleSided) {
      const viewVec = sub3(v0, cam.eye);
      if (dot3(t.n, viewVec) >= 0) continue;
    }

    let poly = [c0, c1, c2];
    if (c0.z < cam.near || c1.z < cam.near || c2.z < cam.near) {
      poly = clipPolyNear(poly, cam.near);
      if (poly.length < 3) continue;
    }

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
    if (maxX < -80 || minX > cam.width + 80 || maxY < -80 || minY > cam.height + 80) continue;

    const zSort = depthSum / poly.length;
    const rgb = shadeDawnRgb(t.color, t.n, zSort, {
      ...shadeOpts,
      emissive: t.emissive,
      fogScale: t.fogScale,
      alpha: t.alpha,
      isCloud: t.isCloud,
      isSnow: t.isSnow,
      isWater: t.isWater,
      sunStrength: t.isPlane ? 0.88 : t.isWater ? 0.68 : 0.98,
      keyStrength: t.isPlane ? 0.52 : 0.38,
      ambStrength: t.isPlane ? 0.7 : 0.58,
      rimStrength: t.isPlane ? 0.34 : 0.24,
    });

    const alpha = t.alpha ?? 1;
    const useGrad = Boolean(t.smoothGrad && maxY - minY > 14 && alpha >= 0.85 && !t.emissive);
    const grad = useGrad ? makeFacetGradientPair(rgb, t.gradStrength ?? 0.085, alpha) : null;

    outList.push({
      pts,
      minY,
      maxY,
      z: zSort,
      layer: t.layer,
      fill: rgbToCss(rgb[0], rgb[1], rgb[2], alpha),
      grad,
      strokeSame: t.strokeSame !== false,
    });
  }
}

function drawSortedTris(ctx, drawList) {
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

    if (item.grad) {
      const g = ctx.createLinearGradient(0, item.minY, 0, item.maxY);
      g.addColorStop(0, item.grad.hiCss);
      g.addColorStop(1, item.grad.loCss);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = item.fill;
    }
    ctx.fill();

    if (item.strokeSame) {
      ctx.strokeStyle = item.fill;
      ctx.lineWidth = 0.85;
      ctx.stroke();
    }
  }
}

function drawBalloonRigs(ctx, cam, rigs) {
  ctx.strokeStyle = 'rgba(72, 54, 44, 0.55)';
  ctx.lineWidth = 1.1;
  for (const pair of rigs) {
    for (const [a, b] of pair) {
      const pa = projectWorldPoint(cam, a);
      const pb = projectWorldPoint(cam, b);
      if (!pa || !pb) continue;
      ctx.beginPath();
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
  }
}

// Draw two golden holographic ghost planes with curved dashed route trajectories & 3D pins!
function drawRouteGhostPreviews(ctx, cam, state) {
  if (state.mode !== 'playing' && state.mode !== 'title') return;
  if (state.cameraMode === 'cockpit') return;

  const p = state.plane;
  const routes = state.leg.routes;
  const showBoth = state.routeDecisionOpen || state.mode === 'title';

  for (let ri = 0; ri < routes.length; ri++) {
    const isSelected = state.selectedRoute === ri;
    if (!showBoth && !isSelected) continue;

    const rt = routes[ri];
    const rw = rt.runway;
    const isLeft = ri === 0;
    const intensity = showBoth ? (isSelected ? 1.0 : 0.88) : 0.72;

    // Position both golden ghost planes clearly in the open sky between the left card & right sunrise!
    const bob = Math.sin(state.time * 2.1 + ri * 2.2) * 3.8;
    const basis = basisFromEuler(p.yaw, 0, 0);
    const fwdDist = isLeft ? 340 : 385;
    const sideOff = isLeft ? -48 : 98;
    const upOff = isLeft ? 88 : 66;
    const ghostPose = {
      x: p.x + basis.forward.x * fwdDist + basis.right.x * sideOff,
      y: p.y + upOff + bob,
      z: p.z + basis.forward.z * fwdDist + basis.right.z * sideOff,
      yaw: p.yaw + (isLeft ? -0.68 : 0.62),
      pitch: isLeft ? 0.03 : 0.05,
      roll: isLeft ? -0.26 : 0.24,
    };

    // Curved golden dashed trajectory arc sweeping from ghost plane down to destination pin
    const destPin = {
      x: rw.x,
      y: rw.y + (isLeft ? 48 : 54),
      z: rw.z - rw.length * 0.25,
    };
    const ctrlPt = {
      x: lerp(ghostPose.x, destPin.x, 0.48) + (isLeft ? -85 : 95),
      y: Math.max(ghostPose.y, destPin.y) + 26,
      z: lerp(ghostPose.z, destPin.z, 0.48),
    };

    const arcPts = [];
    const steps = 26;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const it = 1 - t;
      const wp = {
        x: it * it * ghostPose.x + 2 * it * t * ctrlPt.x + t * t * destPin.x,
        y: it * it * ghostPose.y + 2 * it * t * ctrlPt.y + t * t * destPin.y,
        z: it * it * ghostPose.z + 2 * it * t * ctrlPt.z + t * t * destPin.z,
      };
      const sp = projectWorldPoint(cam, wp);
      if (sp) arcPts.push(sp);
    }

    if (arcPts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      // Soft amber outer aura along dashed route
      ctx.strokeStyle = `rgba(255, 206, 86, ${(0.32 * intensity).toFixed(2)})`;
      ctx.lineWidth = 6.5;
      ctx.setLineDash([8, 10]);
      ctx.lineDashOffset = -state.time * 28;
      ctx.beginPath();
      ctx.moveTo(arcPts[0].x, arcPts[0].y);
      for (let k = 1; k < arcPts.length; k++) ctx.lineTo(arcPts[k].x, arcPts[k].y);
      ctx.stroke();

      // Crisp bright golden dashes
      ctx.strokeStyle = `rgba(255, 240, 168, ${(0.95 * intensity).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw the luminous golden holographic ghost plane itself (bold & unmistakable)
    const ghost = buildGhostPlaneGeometry(ghostPose, isLeft ? 4.4 : 4.2);
    ctx.save();
    // Translucent warm gold interior fill shells
    ctx.fillStyle = `rgba(255, 214, 96, ${(0.18 * intensity).toFixed(2)})`;
    for (const poly of ghost.shells) {
      const spts = poly.map((pt) => projectWorldPoint(cam, pt)).filter(Boolean);
      if (spts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(spts[0].x, spts[0].y);
      for (let k = 1; k < spts.length; k++) ctx.lineTo(spts[k].x, spts[k].y);
      ctx.closePath();
      ctx.fill();
    }

    // Outer glow wireframe pass + sharp bright gold wireframe pass
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drawWirePass = (stroke, widthPx) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      for (const [a, b] of ghost.lines) {
        const pa = projectWorldPoint(cam, a);
        const pb = projectWorldPoint(cam, b);
        if (!pa || !pb) continue;
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
      }
      ctx.stroke();
    };
    drawWirePass(`rgba(255, 198, 72, ${(0.34 * intensity).toFixed(2)})`, 5.2);
    drawWirePass(`rgba(255, 242, 166, ${(0.92 * intensity).toFixed(2)})`, 1.7);

    // Spinning golden holographic prop ring on ghost nose
    const gpc = worldToCam(cam, ghost.propCenter);
    if (gpc.z > cam.near + 2) {
      const gsp = projectCamPoint(cam, gpc);
      const gr = clamp((5.6 * cam.focal) / gpc.z, 6, 36);
      ctx.strokeStyle = `rgba(255, 238, 152, ${(0.72 * intensity).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gsp.x, gsp.y, gr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawGoldenRings(ctx, cam, state) {
  // During the initial route-choice fork in chase view, highlight the distant hilltop approach ring cleanly
  // so the two golden ghost planes, dashed arcs, and KELDA STRIP / THE LIGHT pins read without visual crowding.
  let sourceRings = state.rings.filter((r) => !r.passed);
  if (state.cameraMode === 'chase' && state.routeDecisionOpen && state.mode === 'playing') {
    const riskyRings = state.leg.routes[1]?.rings || [];
    sourceRings = riskyRings.length > 0 ? [{ ...riskyRings[riskyRings.length - 1], index: 0, passed: false, pulse: 0 }] : sourceRings.slice(-1);
  }
  const ordered = sourceRings
    .map((r) => ({ ring: r, cp: worldToCam(cam, r) }))
    .filter((item) => item.cp.z > cam.near + 2 && item.cp.z < 4200)
    .sort((a, b) => b.cp.z - a.cp.z);

  const nextActive = sourceRings[0];

  for (const { ring, cp } of ordered) {
    const sp = projectCamPoint(cam, cp);
    const pxR = clamp((ring.radius * cam.focal) / cp.z, 10, 210);
    const isNext = nextActive && ring.index === nextActive.index;
    const pulse = 1 + Math.sin(state.time * 3.6 + ring.pulse) * 0.04;
    const r = pxR * pulse;

    ctx.save();
    ctx.translate(sp.x, sp.y);

    // Outer luminous golden dawn halo
    const halo = ctx.createRadialGradient(0, 0, r * 0.65, 0, 0, r * 1.55);
    halo.addColorStop(0.0, 'rgba(255, 224, 112, 0.0)');
    halo.addColorStop(0.45, isNext ? 'rgba(255, 212, 88, 0.44)' : 'rgba(255, 212, 88, 0.2)');
    halo.addColorStop(0.68, isNext ? 'rgba(255, 244, 178, 0.52)' : 'rgba(255, 234, 150, 0.24)');
    halo.addColorStop(1.0, 'rgba(255, 196, 78, 0.0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
    ctx.fill();

    // Inner concentric ring (matches mock-v4 glowing concentric gold target!)
    ctx.strokeStyle = isNext ? 'rgba(255, 230, 122, 0.72)' : 'rgba(255, 224, 120, 0.42)';
    ctx.lineWidth = Math.max(1.5, r * 0.06);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.stroke();

    // Main golden rim
    ctx.strokeStyle = isNext ? '#ffe784' : 'rgba(255, 226, 128, 0.68)';
    ctx.lineWidth = Math.max(2.6, r * 0.11);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp bright inner core
    ctx.strokeStyle = isNext ? '#fff9d8' : 'rgba(255, 248, 208, 0.58)';
    ctx.lineWidth = Math.max(1.2, r * 0.042);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // Center bright waypoint dot or chevron in cockpit
    if (isNext && r > 18) {
      if (state.cameraMode === 'cockpit') {
        const ch = r * 0.28;
        const bob = Math.sin(state.time * 4.2) * (r * 0.05);
        ctx.strokeStyle = 'rgba(255, 246, 192, 0.94)';
        ctx.lineWidth = Math.max(2.2, r * 0.07);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-ch, -ch * 0.26 + bob);
        ctx.lineTo(0, ch * 0.4 + bob);
        ctx.lineTo(ch, -ch * 0.26 + bob);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(3, r * 0.14), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
}

function drawRunwayBeacons(ctx, cam, state) {
  const pulse = 0.68 + 0.32 * Math.sin(state.time * 4.5);
  for (let ri = 0; ri < state.world.runwayLightsByRoute.length; ri++) {
    const lights = state.world.runwayLightsByRoute[ri];
    for (let i = 0; i < lights.length; i++) {
      const pt = lights[i];
      const cp = worldToCam(cam, pt);
      if (cp.z <= cam.near + 5 || cp.z > 2500) continue;
      const sp = projectCamPoint(cam, cp);
      const r = clamp(1050 / cp.z, 1.4, 5.2);
      const isThreshold = i < 2 || i >= lights.length - 2;
      ctx.fillStyle = isThreshold
        ? `rgba(110, 245, 160, ${(0.85 * pulse).toFixed(2)})`
        : `rgba(255, 218, 128, ${(0.78 * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawGroundShadow(ctx, cam, state) {
  const p = state.plane;
  const gy = Math.max(WATER_Y, sampleTerrainY(p.x, p.z, state.leg));
  const agl = p.y - gy;
  if (agl < 0 || agl > 260) return;

  const alpha = clamp(0.38 * (1 - agl / 260), 0.04, 0.38);
  const spread = 1 + agl * 0.011;
  const basis = basisFromEuler(p.yaw, 0, 0);
  const offsets = [
    { x: 0, z: 9.0 * spread },
    { x: 13.5 * spread, z: 1.2 },
    { x: 0, z: -9.0 * spread },
    { x: -13.5 * spread, z: 1.2 },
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
  ctx.fillStyle = `rgba(20, 24, 38, ${alpha.toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
}

function drawPropBlur(ctx, cam, planeInfo) {
  const pc = worldToCam(cam, planeInfo.propCenter);
  if (pc.z > cam.near + 1) {
    const sp = projectCamPoint(cam, pc);
    const pr = clamp((4.1 * cam.focal) / pc.z, 10, 112);
    const grad = ctx.createRadialGradient(sp.x, sp.y, pr * 0.12, sp.x, sp.y, pr);
    grad.addColorStop(0.0, 'rgba(255, 224, 152, 0.08)');
    grad.addColorStop(0.62, 'rgba(250, 234, 206, 0.22)');
    grad.addColorStop(0.9, 'rgba(255, 238, 188, 0.44)');
    grad.addColorStop(1.0, 'rgba(255, 238, 188, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, pr, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 242, 204, 0.52)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, pr * 0.92, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawAircraftMarkings(ctx, cam, planeInfo, state) {
  // Crisp tail registration mark "DP-27"
  const tc = worldToCam(cam, planeInfo.tailLeft);
  if (tc.z > cam.near + 2 && tc.z < 65) {
    const sp = projectCamPoint(cam, tc);
    const fs = clamp(Math.round((0.58 * cam.focal) / tc.z), 9, 17);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-state.plane.roll * 0.35);
    ctx.font = `700 ${fs}px "Liberation Sans", "DejaVu Sans", sans-serif`;
    ctx.fillStyle = 'rgba(42, 34, 38, 0.88)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DP-27', 0, 0);
    ctx.restore();
  }

  // Subtle coral registration number "04" on fuselage side
  const fc = worldToCam(cam, planeInfo.fuseSide);
  if (fc.z > cam.near + 2 && fc.z < 55) {
    const sp = projectCamPoint(cam, fc);
    const fs = clamp(Math.round((0.64 * cam.focal) / fc.z), 9, 18);
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(-state.plane.roll * 0.42 - 0.14);
    ctx.font = `700 ${fs}px "Liberation Mono", "DejaVu Sans Mono", monospace`;
    ctx.fillStyle = 'rgba(186, 52, 42, 0.85)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('04', 0, 0);
    ctx.restore();
  }
}

function drawWingTrailsAndWind(ctx, cam, state) {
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

  if (state.plane.speed > 36 && state.mode === 'playing') {
    const alpha = clamp((state.plane.speed - 36) / 30, 0, 0.26);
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

// Sculpted Blender-style First-Person Aviation Control Yoke (kemudi / setir pesawat)
// Moves live with bank (p.roll) and pitch (p.pitch) input!
function drawCockpitYoke(ctx, state, width, dashTop) {
  const p = state.plane;
  // Smooth yoke rotation with bank angle (up to +/- 58 deg) & pitch pull/push displacement
  const bankAngle = clamp(p.roll * 1.15, -1.02, 1.02);
  const pitchShiftY = clamp(p.pitch * 36, -18, 22);
  const pitchScale = 1 + clamp(p.pitch * 0.14, -0.07, 0.08);
  const vibY = Math.sin(state.time * 32) * 0.6;

  // Mount yoke cleanly in lower-center foreground, clearly visible above bottom console without blocking runway center
  const baseX = width * 0.5;
  const columnEntryY = dashTop + 26;
  const hubX = baseX;
  const hubY = dashTop - 4 + pitchShiftY + vibY;

  ctx.save();

  // 1. Rubber accordion dust boot where control column emerges from instrument console
  ctx.fillStyle = '#0d1017';
  ctx.beginPath();
  ctx.ellipse(baseX, columnEntryY, 34, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 146, 174, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Concentric rubber boot ribs
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = 'rgba(68, 78, 96, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(baseX, columnEntryY - i * 3.5, 28 - i * 4, 10 - i * 1.4, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }

  // 2. Telescoping brushed chrome/steel control shaft connecting console boot to yoke hub
  const shaftGrad = ctx.createLinearGradient(baseX - 14, 0, baseX + 14, 0);
  shaftGrad.addColorStop(0.0, '#1e2430');
  shaftGrad.addColorStop(0.32, '#5c677d');
  shaftGrad.addColorStop(0.55, '#8c98b0');
  shaftGrad.addColorStop(0.8, '#2b3242');
  shaftGrad.addColorStop(1.0, '#141822');
  ctx.fillStyle = shaftGrad;
  ctx.beginPath();
  ctx.moveTo(baseX - 13, columnEntryY + 2);
  ctx.lineTo(baseX - 11, hubY + 12);
  ctx.lineTo(baseX + 11, hubY + 12);
  ctx.lineTo(baseX + 13, columnEntryY + 2);
  ctx.closePath();
  ctx.fill();

  // Soft cast shadow on dashboard behind the yoke
  ctx.fillStyle = 'rgba(6, 9, 16, 0.42)';
  ctx.beginPath();
  ctx.ellipse(hubX, hubY + 24, 148 * pitchScale, 26 * pitchScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Rotating dual ram's-horn yoke assembly
  ctx.translate(hubX, hubY);
  ctx.rotate(bankAngle);
  ctx.scale(pitchScale, pitchScale);

  // Outer drop shadow for 3D sculptural depth
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;

  // Classic ergonomic M-shaped / U-shaped aviation control yoke silhouette (smooth Bezier curves)
  const drawYokePath = () => {
    ctx.beginPath();
    // Bottom center hub bridge sweeping out to right ergonomic horn
    ctx.moveTo(-26, 22);
    ctx.lineTo(26, 22);
    ctx.bezierCurveTo(68, 22, 118, 20, 142, 4);
    ctx.bezierCurveTo(164, -10, 174, -44, 166, -86);
    ctx.bezierCurveTo(162, -106, 146, -112, 134, -102);
    ctx.bezierCurveTo(124, -92, 128, -56, 120, -32);
    ctx.bezierCurveTo(112, -10, 74, -6, 32, -8);
    // Center crown dipping gently over hub
    ctx.bezierCurveTo(14, -14, -14, -14, -32, -8);
    // Sweeping out to left ergonomic horn
    ctx.bezierCurveTo(-74, -6, -112, -10, -120, -32);
    ctx.bezierCurveTo(-128, -56, -124, -92, -134, -102);
    ctx.bezierCurveTo(-146, -112, -162, -106, -166, -86);
    ctx.bezierCurveTo(-174, -44, -164, -10, -142, 4);
    ctx.bezierCurveTo(-118, 20, -68, 22, -26, 22);
    ctx.closePath();
  };

  // Sculpted matte-graphite molded yoke body with top sunlight highlight
  const yokeBodyGrad = ctx.createLinearGradient(0, -108, 0, 26);
  yokeBodyGrad.addColorStop(0.0, '#444d5e');
  yokeBodyGrad.addColorStop(0.28, '#2b3240');
  yokeBodyGrad.addColorStop(0.68, '#1b202a');
  yokeBodyGrad.addColorStop(1.0, '#10141c');
  drawYokePath();
  ctx.fillStyle = yokeBodyGrad;
  ctx.fill();
  ctx.restore();

  // Warm dawn rim light catching the upper bevel of the yoke horns
  drawYokePath();
  ctx.strokeStyle = 'rgba(255, 214, 172, 0.34)';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // Molded leather grip wraps + horizontal finger ridges on left & right horns
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.fillStyle = '#161a24';
    ctx.beginPath();
    ctx.ellipse(s * 146, -54, 18, 44, s * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(130, 148, 178, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Ribbed tactile grip grooves
    ctx.strokeStyle = 'rgba(255, 228, 198, 0.14)';
    ctx.lineWidth = 1.5;
    for (let g = -3; g <= 3; g++) {
      const gy = -54 + g * 10;
      const gx = s * (146 + g * 1.2);
      ctx.beginPath();
      ctx.moveTo(gx - 11, gy);
      ctx.lineTo(gx + 11, gy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Left horn: red push-to-talk (PTT) radio button + silver trim rocker switch
  ctx.fillStyle = '#e04e3d';
  ctx.beginPath();
  ctx.arc(-144, -92, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb8a8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Right horn: subtle metallic autopilot/map toggle cap
  ctx.fillStyle = '#3c4658';
  ctx.beginPath();
  ctx.roundRect(136, -98, 14, 11, 3);
  ctx.fill();
  ctx.strokeStyle = '#9aa8be';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Center brushed-metal boss hub + golden DAWNPOST crest medallion
  const bossGrad = ctx.createRadialGradient(-6, -4, 4, 0, 5, 34);
  bossGrad.addColorStop(0.0, '#4a556a');
  bossGrad.addColorStop(0.55, '#222836');
  bossGrad.addColorStop(1.0, '#121620');
  ctx.fillStyle = bossGrad;
  ctx.beginPath();
  ctx.roundRect(-34, -14, 68, 38, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202, 214, 234, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Recessed black nameplate inside boss
  ctx.fillStyle = '#0d111a';
  ctx.beginPath();
  ctx.roundRect(-24, -6, 48, 22, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Crisp gold "DP-27" engraving on yoke center hub
  ctx.fillStyle = '#f8cb58';
  ctx.font = '700 10px "Liberation Mono", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DP-27', 0, 5);

  ctx.restore();
}

// First-person cockpit interior: sculpted coral cowling, translucent spinning prop,
// riveted canopy A-pillars, overhead wing brow, live wet compass, backlit annunciator sub-panel,
// AND prominent live-animated aviation control yoke!
function drawCockpitOverlay(ctx, state, width, height) {
  const p = state.plane;
  const swayX = -p.roll * 20;
  const swayY = p.pitch * 14 + Math.sin(state.time * 24) * 0.7;
  const dashTop = height - 134;

  ctx.save();
  ctx.translate(swayX, swayY);

  // 1. Translucent sunlit spinning propeller disc & blades outside front windshield
  const propX = width * 0.5;
  const propY = dashTop - 44;
  const propR = 178;
  const pGrad = ctx.createRadialGradient(propX, propY, 14, propX, propY, propR);
  pGrad.addColorStop(0.0, 'rgba(255, 224, 152, 0.04)');
  pGrad.addColorStop(0.68, 'rgba(255, 232, 186, 0.12)');
  pGrad.addColorStop(0.92, 'rgba(255, 240, 200, 0.25)');
  pGrad.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.arc(propX, propY, propR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(propX, propY);
  ctx.rotate(p.propAngle);
  ctx.fillStyle = 'rgba(48, 38, 38, 0.14)';
  ctx.fillRect(-9, -propR * 0.94, 18, propR * 1.88);
  ctx.rotate(Math.PI * 0.5);
  ctx.fillStyle = 'rgba(255, 232, 188, 0.11)';
  ctx.fillRect(-5, -propR * 0.88, 10, propR * 1.76);
  ctx.restore();

  // 2. Sculpted sloping coral-red & cream engine cowling ahead of glareshield
  const cowlGrad = ctx.createLinearGradient(0, dashTop - 92, 0, dashTop + 12);
  cowlGrad.addColorStop(0.0, '#ee6d56');
  cowlGrad.addColorStop(0.45, '#d45442');
  cowlGrad.addColorStop(1.0, '#7c302a');
  ctx.fillStyle = cowlGrad;
  ctx.beginPath();
  ctx.moveTo(width * 0.25, dashTop + 14);
  ctx.lineTo(width * 0.37, dashTop - 58);
  ctx.quadraticCurveTo(width * 0.5, dashTop - 86, width * 0.63, dashTop - 58);
  ctx.lineTo(width * 0.75, dashTop + 14);
  ctx.closePath();
  ctx.fill();

  // Cream aluminum side cowling cheek panels
  ctx.fillStyle = '#efe2c8';
  ctx.beginPath();
  ctx.moveTo(width * 0.25, dashTop + 14);
  ctx.lineTo(width * 0.37, dashTop - 58);
  ctx.lineTo(width * 0.33, dashTop - 52);
  ctx.lineTo(width * 0.18, dashTop + 14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width * 0.75, dashTop + 14);
  ctx.lineTo(width * 0.63, dashTop - 58);
  ctx.lineTo(width * 0.67, dashTop - 52);
  ctx.lineTo(width * 0.82, dashTop + 14);
  ctx.closePath();
  ctx.fill();

  // Center cowling hinge spine + rivet dots
  ctx.strokeStyle = 'rgba(255, 224, 188, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(width * 0.5, dashTop - 74);
  ctx.lineTo(width * 0.5, dashTop + 2);
  ctx.stroke();

  // Subtle windshield glass corner reflection sheen
  const glint = ctx.createLinearGradient(120, 60, 420, 260);
  glint.addColorStop(0, 'rgba(255, 240, 220, 0.08)');
  glint.addColorStop(1, 'rgba(255, 240, 220, 0.0)');
  ctx.fillStyle = glint;
  ctx.beginPath();
  ctx.moveTo(116, 62);
  ctx.lineTo(310, 62);
  ctx.lineTo(190, 240);
  ctx.lineTo(86, 240);
  ctx.closePath();
  ctx.fill();

  // 3. Riveted dark steel canopy A-pillars & overhead cabin roof frame
  const pillarGradL = ctx.createLinearGradient(0, 0, 148, 0);
  pillarGradL.addColorStop(0, '#12161f');
  pillarGradL.addColorStop(0.75, '#1f2634');
  pillarGradL.addColorStop(1, '#2f384a');
  ctx.fillStyle = pillarGradL;
  ctx.beginPath();
  ctx.moveTo(-140, -20);
  ctx.lineTo(146, -20);
  ctx.lineTo(74, dashTop + 56);
  ctx.lineTo(-140, dashTop + 56);
  ctx.closePath();
  ctx.fill();

  const pillarGradR = ctx.createLinearGradient(width - 148, 0, width, 0);
  pillarGradR.addColorStop(0, '#2f384a');
  pillarGradR.addColorStop(0.25, '#1f2634');
  pillarGradR.addColorStop(1, '#12161f');
  ctx.fillStyle = pillarGradR;
  ctx.beginPath();
  ctx.moveTo(width + 140, -20);
  ctx.lineTo(width - 146, -20);
  ctx.lineTo(width - 74, dashTop + 56);
  ctx.lineTo(width + 140, dashTop + 56);
  ctx.closePath();
  ctx.fill();

  // Metallic rivets along inner edges of left & right canopy pillars
  ctx.fillStyle = 'rgba(186, 200, 224, 0.32)';
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9;
    const ly = lerp(74, dashTop + 10, t);
    const lx = lerp(130, 82, t);
    ctx.beginPath();
    ctx.arc(lx, ly, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(width - lx, ly, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Overhead canopy roof brow
  ctx.fillStyle = '#151a24';
  ctx.fillRect(-140, -20, width + 280, 78);

  // Cream wing-root interior sun visors tucked neatly in upper corners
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

  // Center windshield vertical compass strut + wet magnetic compass housing
  ctx.fillStyle = '#1d2330';
  ctx.fillRect(width * 0.5 - 5, 42, 10, 90);
  ctx.fillStyle = '#121722';
  ctx.beginPath();
  ctx.roundRect(width * 0.5 - 28, 94, 56, 34, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(202, 218, 240, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const hdg = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360;
  ctx.fillStyle = '#f8d278';
  ctx.font = '700 13px "Liberation Mono", "DejaVu Sans Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hdg).padStart(3, '0') + '°', width * 0.5, 111);

  // 4. Sculpted matte-charcoal glareshield + lit cockpit annunciator strip above HUD console
  const glareGrad = ctx.createLinearGradient(0, dashTop - 20, 0, dashTop + 56);
  glareGrad.addColorStop(0, '#272e3e');
  glareGrad.addColorStop(0.26, '#181d28');
  glareGrad.addColorStop(1, '#0f131b');
  ctx.fillStyle = glareGrad;
  ctx.beginPath();
  ctx.moveTo(-140, dashTop + 18);
  ctx.lineTo(width * 0.2, dashTop - 18);
  ctx.lineTo(width * 0.8, dashTop - 18);
  ctx.lineTo(width + 140, dashTop + 18);
  ctx.lineTo(width + 140, dashTop + 72);
  ctx.lineTo(-140, dashTop + 72);
  ctx.closePath();
  ctx.fill();

  // Warm sunlight rim catching glareshield crest
  ctx.strokeStyle = 'rgba(255, 222, 178, 0.34)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(width * 0.2, dashTop - 18);
  ctx.lineTo(width * 0.8, dashTop - 18);
  ctx.stroke();

  // Lit cockpit sub-panel switches & annunciator lamps flanking the control yoke!
  const drawAnnunciator = (ax, ay, label, litColor) => {
    ctx.fillStyle = '#0c1018';
    ctx.beginPath();
    ctx.roundRect(ax, ay, 58, 18, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 168, 198, 0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = litColor;
    ctx.font = '700 8px "Liberation Mono", "DejaVu Sans Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, ax + 29, ay + 9.5);
  };
  // Left of yoke: backlit annunciators
  drawAnnunciator(width * 0.5 - 310, dashTop - 4, 'MASTER', '#48e67a');
  drawAnnunciator(width * 0.5 - 244, dashTop - 4, p.flaps ? 'FLAPS DN' : 'FLAPS UP', p.flaps ? '#f8c852' : '#7a8da8');
  // Right of yoke: backlit annunciators + magneto key & toggle switches
  drawAnnunciator(width * 0.5 + 186, dashTop - 4, p.ecoCruise ? 'ECO 62%' : 'CRUISE', p.ecoCruise ? '#48e67a' : '#f8c852');
  drawAnnunciator(width * 0.5 + 252, dashTop - 4, p.stallWarning ? 'STALL!' : 'NAV OK', p.stallWarning ? '#ff5a48' : '#48e67a');

  ctx.restore();

  // 5. Draw the live-animated prominent Control Yoke in foreground (without excessive sway clipping)
  drawCockpitYoke(ctx, state, width, dashTop);
}

// Main 3D world render entry point
export function renderScene(ctx, state, width, height) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const cam = buildFrameCamera(state, width, height);
  const leg = state.leg;

  // 1. Dawn sky gradient + volumetric sun bloom
  const horizonY = drawSkyAndSun(ctx, cam, leg, width, height);

  // 2. Collect all 3D geometry
  const drawList = [];

  for (const c of state.world.clouds) {
    collectDrawableTris(c.tris, cam, leg, { x: c.x, y: c.y, z: c.z }, drawList);
  }
  collectDrawableTris(state.world.staticTris, cam, leg, null, drawList);

  const balloonData = buildBalloonTris(state.world, state.time);
  collectDrawableTris(balloonData.tris, cam, leg, null, drawList);

  let planeInfo = null;
  const showExternalPlane =
    state.cameraMode === 'chase' || state.mode === 'title' || state.mode === 'debrief';
  if (showExternalPlane) {
    planeInfo = buildAircraftWorldTris(state.plane, state.plane.propAngle, 1.95);
    collectDrawableTris(planeInfo.tris, cam, leg, null, drawList);
  }

  // 3. Render world layers 0..4 with Blender-style smooth facet gradients
  const worldOnly = drawList.filter((d) => d.layer < 6);
  drawSortedTris(ctx, worldOnly);
  drawBalloonRigs(ctx, cam, balloonData.rigs);

  // Soft dawn atmospheric mist band hugging the valley horizon
  const mistGrad = ctx.createLinearGradient(0, horizonY - 64, 0, horizonY + 48);
  mistGrad.addColorStop(0.0, 'rgba(255, 202, 168, 0.0)');
  mistGrad.addColorStop(0.5, 'rgba(248, 178, 166, 0.26)');
  mistGrad.addColorStop(1.0, 'rgba(248, 178, 166, 0.0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, Math.max(0, horizonY - 64), width, 112);

  // 4. Runway beacons, ground contact shadow, golden ghost planes & dashed arcs, golden rings, trails
  drawRunwayBeacons(ctx, cam, state);
  drawGroundShadow(ctx, cam, state);
  drawRouteGhostPreviews(ctx, cam, state);
  drawGoldenRings(ctx, cam, state);
  drawWingTrailsAndWind(ctx, cam, state);

  // 5. Player aircraft (layer 6) in chase/title/debrief OR first-person cockpit WITH control yoke
  if (showExternalPlane && planeInfo) {
    drawPropBlur(ctx, cam, planeInfo);
    const planeOnly = drawList.filter((d) => d.layer >= 6);
    drawSortedTris(ctx, planeOnly);
    drawAircraftMarkings(ctx, cam, planeInfo, state);
  } else {
    drawCockpitOverlay(ctx, state, width, height);
  }

  if (state.ringFlash > 0) {
    ctx.fillStyle = `rgba(255, 224, 128, ${(state.ringFlash * 0.16).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  return cam;
}
