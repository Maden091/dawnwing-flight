// DAWNPOST v4 Aviation Interface & Overlays:
// Top mission lockup + route progress strip + timer, parchment Route Decision Card
// (1 Kelda Strip +6L / 2 The Light +9L), 3D destination markers, backlit analog gauges,
// SPD/ALT/HDG/FUEL/THROTTLE (BEST 62%) bays, status LEDs, topographic minimap,
// live title screen, and 3-star landing debrief.

import { clamp, projectWorldPoint } from './math3d.js';
import { LEGS, riverCenterX } from './world.js';
import { BEST_THROTTLE, getActiveRoute } from './flight.js';

const SANS_FACE = '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif';
const MONO_FACE = '"Liberation Mono", "DejaVu Sans Mono", ui-monospace, monospace';

export const ROUTE_CARD_BOUNDS = {
  x: 18,
  y: 112,
  w: 266,
  h: 236,
  opt1Y: 184,
  opt2Y: 238,
  optH: 48,
};

function fmtMmSs(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function paintWingMark(ctx, x, y, sc = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#f8c848';
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(30, 0);
  ctx.lineTo(14, 16);
  ctx.lineTo(10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e09a24';
  ctx.beginPath();
  ctx.moveTo(10, 10);
  ctx.lineTo(30, 0);
  ctx.lineTo(15, 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintCrestMark(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#f2b840';
  ctx.beginPath();
  ctx.moveTo(0, 24);
  ctx.lineTo(13, 2);
  ctx.lineTo(22, 16);
  ctx.lineTo(29, 8);
  ctx.lineTo(42, 24);
  ctx.lineTo(32, 24);
  ctx.lineTo(27, 16);
  ctx.lineTo(21, 23);
  ctx.lineTo(13, 10);
  ctx.lineTo(6, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff0b8';
  ctx.beginPath();
  ctx.moveTo(13, 2);
  ctx.lineTo(17, 9);
  ctx.lineTo(13, 7.2);
  ctx.lineTo(9.8, 9.2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintDroplet(ctx, cx, cy, sc = 1, fill = '#38a8f0') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.bezierCurveTo(6, -1, 7, 4, 0, 8);
  ctx.bezierCurveTo(-7, 4, -6, -1, 0, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(-2, 1.5, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintPlaneGlyph(ctx, cx, cy, sc = 1, fill = '#ffffff', rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(sc, sc);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(2.2, -2);
  ctx.lineTo(8.5, 1.5);
  ctx.lineTo(8.5, 3.5);
  ctx.lineTo(2.2, 2);
  ctx.lineTo(2.2, 6.2);
  ctx.lineTo(4.8, 7.8);
  ctx.lineTo(4.8, 9.2);
  ctx.lineTo(0, 8);
  ctx.lineTo(-4.8, 9.2);
  ctx.lineTo(-4.8, 7.8);
  ctx.lineTo(-2.2, 6.2);
  ctx.lineTo(-2.2, 2);
  ctx.lineTo(-8.5, 3.5);
  ctx.lineTo(-8.5, 1.5);
  ctx.lineTo(-2.2, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintPeaksGlyph(ctx, cx, cy, sc = 1, fill = '#f0d8a8') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-14, 7);
  ctx.lineTo(-5, -7);
  ctx.lineTo(1, 2);
  ctx.lineTo(6, -5);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-5, -7);
  ctx.lineTo(-2.4, -3);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-7.5, -3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Top HUD strip: DAWNPOST badge left, dashed leg progress bar center, countdown clock + pause right
function paintTopHud(ctx, state, width) {
  const activeRoute = getActiveRoute(state);

  const skyVignette = ctx.createLinearGradient(0, 0, 0, 88);
  skyVignette.addColorStop(0.0, 'rgba(12, 16, 40, 0.72)');
  skyVignette.addColorStop(0.65, 'rgba(14, 18, 44, 0.34)');
  skyVignette.addColorStop(1.0, 'rgba(14, 18, 44, 0.0)');
  ctx.fillStyle = skyVignette;
  ctx.fillRect(0, 0, width, 88);

  // Brand + mission pill
  ctx.fillStyle = 'rgba(13, 19, 44, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 270, 68, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 188, 232, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#f8c848';
  ctx.font = `800 30px ${SANS_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', 28, 17);
  paintWingMark(ctx, 206, 17, 1.05);

  const mailY = 58;
  ctx.strokeStyle = '#dce6f6';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(28, mailY - 5, 14, 10);
  ctx.beginPath();
  ctx.moveTo(28, mailY - 5);
  ctx.lineTo(35, mailY + 1);
  ctx.lineTo(42, mailY - 5);
  ctx.stroke();

  ctx.fillStyle = '#e4eefc';
  ctx.font = `600 11px ${MONO_FACE}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`LEG ${state.leg.id} — MAIL TO ${activeRoute.name}`, 49, mailY);

  // Center horizontal route progress bar
  const trackW = 296;
  const trackX = width * 0.5 - trackW * 0.5;
  const trackY = 30;
  const clearedCount = state.rings.filter((r) => r.passed).length;
  const legFrac = clamp((state.plane.z + 720) / 1920, 0.04, 0.96);

  ctx.strokeStyle = 'rgba(200, 214, 240, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(trackX + 16, trackY);
  ctx.lineTo(trackX + trackW - 18, trackY);
  ctx.stroke();
  ctx.setLineDash([]);

  const planeBarX = trackX + 16 + (trackW - 34) * legFrac;
  ctx.strokeStyle = 'rgba(255, 216, 98, 0.82)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(trackX + 16, trackY);
  ctx.lineTo(planeBarX, trackY);
  ctx.stroke();

  paintPlaneGlyph(ctx, planeBarX, trackY, 0.85, '#ffffff', Math.PI * 0.5);

  const nodeFracs = [0.42, 0.64, 0.8];
  nodeFracs.forEach((f, idx) => {
    const nx = trackX + trackW * f;
    const hit = idx < clearedCount;
    ctx.fillStyle = hit ? 'rgba(72, 224, 128, 0.35)' : 'rgba(255, 214, 96, 0.32)';
    ctx.beginPath();
    ctx.arc(nx, trackY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hit ? '#4ce482' : '#ffd862';
    ctx.beginPath();
    ctx.arc(nx, trackY, 3.6, 0, Math.PI * 2);
    ctx.fill();
  });

  const flagX = trackX + trackW - 10;
  ctx.strokeStyle = '#dce6f6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(flagX, trackY + 7);
  ctx.lineTo(flagX, trackY - 7);
  ctx.stroke();
  ctx.fillStyle = '#dce6f6';
  ctx.fillRect(flagX, trackY - 7, 9, 6);

  // Right countdown timer pill & pause square
  const clockX = width - 196;
  ctx.fillStyle = 'rgba(13, 19, 44, 0.82)';
  ctx.beginPath();
  ctx.roundRect(clockX, 14, 126, 48, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 188, 232, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = '#e8eef8';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(clockX + 24, 32, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(clockX + 24, 32);
  ctx.lineTo(clockX + 24, 27);
  ctx.moveTo(clockX + 24, 32);
  ctx.lineTo(clockX + 28, 34);
  ctx.stroke();

  ctx.fillStyle = state.timeRemaining < 30 ? '#ff7c68' : '#ffffff';
  ctx.font = `700 22px ${MONO_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(fmtMmSs(state.timeRemaining), clockX + 42, 32);

  ctx.fillStyle = '#96aacb';
  ctx.font = `700 9px ${MONO_FACE}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIME', clockX + 63, 52);

  ctx.fillStyle = 'rgba(13, 19, 44, 0.82)';
  ctx.beginPath();
  ctx.roundRect(width - 58, 14, 42, 42, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 188, 232, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#e8eef8';
  ctx.fillRect(width - 42, 27, 4, 16);
  ctx.fillRect(width - 34, 27, 4, 16);
}

function paintPilotPortrait(ctx, cx, cy, rad) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fillStyle = '#4e968c';
  ctx.fill();
  ctx.clip();

  ctx.fillStyle = '#203c62';
  ctx.beginPath();
  ctx.ellipse(cx, cy + rad * 0.92, rad * 0.82, rad * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e8783c';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 8);
  ctx.lineTo(cx + 10, cy + 8);
  ctx.lineTo(cx + 6, cy + 20);
  ctx.lineTo(cx - 6, cy + 20);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f0ba94';
  ctx.fillRect(cx - 4, cy + 2, 8, 8);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#74482c';
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  ctx.strokeStyle = '#283040';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 12.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#e8edf5';
  ctx.fillRect(cx - 14, cy - 6, 4.5, 9);
  ctx.fillRect(cx + 9.5, cy - 6, 4.5, 9);

  ctx.fillStyle = '#222630';
  ctx.beginPath();
  ctx.arc(cx - 3.5, cy - 3.5, 1.3, 0, Math.PI * 2);
  ctx.arc(cx + 3.5, cy - 3.5, 1.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9c5846';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(cx, cy + 1, 3.2, 0.2, Math.PI - 0.2);
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = '#e6c88a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.stroke();
}

// Warm cream parchment Route Decision Card (1 Kelda Strip +6L safe / 2 The Light +9L risky)
function paintRouteChoiceCard(ctx, state) {
  if (state.mode !== 'playing' || state.cameraMode === 'cockpit' || !state.routeDecisionOpen) return;
  const { x, y, w, h, opt1Y, opt2Y, optH } = ROUTE_CARD_BOUNDS;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 26, 0.44)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#fdf2da';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(246, 198, 92, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();

  paintPilotPortrait(ctx, x + 36, y + 36, 22);
  ctx.fillStyle = '#18243a';
  ctx.font = `800 15px ${SANS_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHOOSE YOUR ROUTE', x + 70, y + 36);

  const slotYs = [opt1Y, opt2Y];
  state.leg.routes.forEach((rt, idx) => {
    const sy = slotYs[idx];
    const active = state.selectedRoute === idx;

    ctx.fillStyle = active ? '#f7e4bc' : '#f5e8cc';
    ctx.beginPath();
    ctx.roundRect(x + 12, sy, w - 24, optH, 10);
    ctx.fill();
    ctx.strokeStyle = active ? '#d89b2c' : 'rgba(24, 36, 58, 0.14)';
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    ctx.fillStyle = '#1a2740';
    ctx.beginPath();
    ctx.arc(x + 32, sy + optH * 0.5, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${MONO_FACE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rt.id), x + 32, sy + optH * 0.5 + 0.5);

    ctx.fillStyle = '#142034';
    ctx.font = `800 13px ${SANS_FACE}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(rt.name, x + 54, sy + 8);
    ctx.fillStyle = '#4e5d75';
    ctx.font = `600 11px ${SANS_FACE}`;
    ctx.fillText(`${rt.distanceLabel} — ${rt.riskLabel}`, x + 54, sy + 26);

    const dropX = rt.icon === 'mountain' ? x + w - 82 : x + w - 60;
    paintDroplet(ctx, dropX, sy + optH * 0.5, 0.9, '#2088d8');
    ctx.fillStyle = '#165896';
    ctx.font = `800 13px ${MONO_FACE}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${rt.fuelBonus}L`, dropX + 11, sy + optH * 0.5 + 0.5);

    if (rt.icon === 'mountain') {
      paintPeaksGlyph(ctx, x + w - 28, sy + optH * 0.5 + 1, 0.72, '#e2b668');
    }
  });

  // Dark footer keycap prompt
  const footY = y + h - 42;
  ctx.fillStyle = '#18243c';
  ctx.beginPath();
  ctx.roundRect(x + 2, footY, w - 4, 40, [0, 0, 12, 12]);
  ctx.fill();

  const keycap = (kx, digit) => {
    ctx.fillStyle = '#f2ede2';
    ctx.beginPath();
    ctx.roundRect(kx, footY + 10, 22, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#162034';
    ctx.font = `800 11px ${MONO_FACE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(digit, kx + 11, footY + 20.5);
  };

  keycap(x + 22, '1');
  ctx.fillStyle = '#d4dff2';
  ctx.font = `600 12px ${SANS_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('or', x + 52, footY + 20);
  keycap(x + 72, '2');

  ctx.fillStyle = '#f5f8ff';
  ctx.font = `700 12px ${SANS_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('press 1 or 2', x + 106, footY + 20);
}

// 3D world-space markers for Kelda Strip & The Light (or active emerald approach pill)
function paintDestinationPins(ctx, cam, state, width, height) {
  if (state.mode === 'title' || state.mode === 'debrief') return;

  if (state.cameraMode === 'chase' && state.routeDecisionOpen) {
    state.leg.routes.forEach((rt, idx) => {
      const strip = rt.runway;
      const sp = projectWorldPoint(cam, { x: strip.x, y: strip.y + (idx === 0 ? 55 : 72), z: strip.z - strip.length * 0.28 });
      if (!sp) return;
      const px = clamp(sp.x, 308, width - 110);
      const py = clamp(sp.y, 130, height - 220);

      ctx.save();
      ctx.translate(px, py);
      if (idx === 0) {
        ctx.fillStyle = 'rgba(18, 28, 44, 0.86)';
        ctx.beginPath();
        ctx.arc(0, -18, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = state.selectedRoute === 0 ? '#ffd862' : '#eef4fc';
        ctx.lineWidth = 2;
        ctx.stroke();
        paintPlaneGlyph(ctx, 0, -18, 0.95, '#ffffff', 0.45);
      } else {
        paintPeaksGlyph(ctx, 0, -16, 1.15, '#fff0c4');
        ctx.fillStyle = '#f6c84c';
        ctx.beginPath();
        ctx.arc(0, -34, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#182034';
        ctx.font = `800 10px ${MONO_FACE}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('2', 0, -33.5);
      }

      ctx.font = `800 12px ${MONO_FACE}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
      ctx.fillText(rt.name, 1, 5);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(rt.name, 0, 4);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 21);
      ctx.lineTo(0, 25);
      ctx.lineTo(4, 21);
      ctx.stroke();
      ctx.restore();
    });
    return;
  }

  // Active emerald waypoint pill in cockpit view or locked approach
  const route = getActiveRoute(state);
  const strip = route.runway;
  const distKm = Math.max(0.1, Math.hypot(strip.x - state.plane.x, strip.z - state.plane.z) / 1000);
  const sp = projectWorldPoint(cam, { x: strip.x, y: strip.y + 108, z: strip.z - strip.length * 0.25 }) || { x: width * 0.5, y: 175 };
  const pw = 206;
  const ph = 36;
  const px = clamp(sp.x, pw * 0.5 + 24, width - pw * 0.5 - 24);
  const py = clamp(sp.y, 142, height - 245);

  ctx.save();
  ctx.translate(px, py);
  ctx.fillStyle = 'rgba(12, 20, 32, 0.36)';
  ctx.beginPath();
  ctx.roundRect(-pw * 0.5 + 2, -ph * 0.5 + 4, pw, ph, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(22, 42, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 10);
  ctx.fill();
  ctx.strokeStyle = '#4ad47a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.save();
  ctx.translate(-pw * 0.5 + 16, 0);
  ctx.rotate(Math.PI * 0.25);
  ctx.fillStyle = '#38c76c';
  ctx.beginPath();
  ctx.roundRect(-13, -13, 26, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#c8ffe0';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  paintPlaneGlyph(ctx, -pw * 0.5 + 16, 0, 0.92, '#0c2618', 0);
  ctx.fillStyle = '#f4fcf6';
  ctx.font = `700 12px ${MONO_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${route.name}  ${distKm.toFixed(1)} KM`, -pw * 0.5 + 40, 0.5);

  ctx.fillStyle = '#4ad47a';
  ctx.beginPath();
  ctx.moveTo(-6, ph * 0.5 + 3);
  ctx.lineTo(6, ph * 0.5 + 3);
  ctx.lineTo(0, ph * 0.5 + 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function paintRoundGauge(ctx, cx, cy, rad, title, unit, normVal, tickCount, withArcs) {
  ctx.save();
  ctx.translate(cx, cy);

  const rimGrad = ctx.createLinearGradient(0, -rad - 5, 0, rad + 5);
  rimGrad.addColorStop(0, '#364052');
  rimGrad.addColorStop(1, '#121620');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rad + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a556a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const dialBg = ctx.createRadialGradient(0, -rad * 0.25, 4, 0, 0, rad);
  dialBg.addColorStop(0, '#18202c');
  dialBg.addColorStop(1, '#090d14');
  ctx.fillStyle = dialBg;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();

  const startA = Math.PI * 0.78;
  const sweepA = Math.PI * 1.44;
  if (withArcs) {
    ctx.lineWidth = 3.2;
    for (const [f0, f1, col] of [
      [0.22, 0.7, '#34c46e'],
      [0.7, 0.88, '#f0b844'],
      [0.88, 1.0, '#e85a48'],
    ]) {
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, rad - 6, startA + sweepA * f0, startA + sweepA * f1);
      ctx.stroke();
    }
  }

  for (let i = 0; i <= tickCount; i++) {
    const ang = startA + (i / tickCount) * sweepA;
    const major = i % 2 === 0;
    const r0 = rad - (major ? 9.5 : 5.5);
    ctx.strokeStyle = major ? '#e2e9f5' : '#6c7990';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
    ctx.lineTo(Math.cos(ang) * (rad - 2), Math.sin(ang) * (rad - 2));
    ctx.stroke();
  }

  ctx.fillStyle = '#aebcd4';
  ctx.font = `700 8px ${MONO_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, rad * 0.34);
  ctx.fillStyle = '#7b8aa2';
  ctx.font = `600 7px ${MONO_FACE}`;
  ctx.fillText(unit, 0, rad * 0.56);

  const needleA = startA + clamp(normVal, 0, 1) * sweepA;
  ctx.strokeStyle = '#ff6b4a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-Math.cos(needleA) * 5, -Math.sin(needleA) * 5);
  ctx.lineTo(Math.cos(needleA) * (rad - 8), Math.sin(needleA) * (rad - 8));
  ctx.stroke();

  ctx.fillStyle = '#dce4f0';
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintArtificialHorizon(ctx, cx, cy, rad, pitch, roll) {
  ctx.save();
  ctx.translate(cx, cy);

  const rimGrad = ctx.createLinearGradient(0, -rad - 5, 0, rad + 5);
  rimGrad.addColorStop(0, '#3a4458');
  rimGrad.addColorStop(1, '#121620');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(0, 0, rad + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#505c74';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, rad - 1, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(-roll);
  const shiftY = clamp(pitch * 66, -rad * 0.72, rad * 0.72);

  const skyG = ctx.createLinearGradient(0, -rad, 0, shiftY);
  skyG.addColorStop(0, '#2a62a4');
  skyG.addColorStop(1, '#5ca0d8');
  ctx.fillStyle = skyG;
  ctx.fillRect(-rad * 1.6, -rad * 1.8 + shiftY, rad * 3.2, rad * 1.8);

  const earthG = ctx.createLinearGradient(0, shiftY, 0, rad);
  earthG.addColorStop(0, '#96623a');
  earthG.addColorStop(1, '#5a3822');
  ctx.fillStyle = earthG;
  ctx.fillRect(-rad * 1.6, shiftY, rad * 3.2, rad * 1.8);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-rad, shiftY);
  ctx.lineTo(rad, shiftY);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 1;
  for (const dy of [-14, -7, 7, 14]) {
    const hw = Math.abs(dy) === 14 ? 14 : 8;
    ctx.beginPath();
    ctx.moveTo(-hw, shiftY + dy);
    ctx.lineTo(hw, shiftY + dy);
    ctx.stroke();
  }
  ctx.restore();

  for (const deg of [-60, -30, 0, 30, 60]) {
    const a = ((deg - 90) * Math.PI) / 180;
    ctx.strokeStyle = deg === 0 ? '#f8c852' : '#d8e0ec';
    ctx.lineWidth = deg === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (rad - 6), Math.sin(a) * (rad - 6));
    ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    ctx.stroke();
  }

  ctx.strokeStyle = '#f8be44';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-6, 4);
  ctx.moveTo(16, 0);
  ctx.lineTo(6, 0);
  ctx.lineTo(6, 4);
  ctx.stroke();
  ctx.fillStyle = '#f8be44';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function paintTopographicRadar(ctx, state, cx, cy, rad) {
  const craft = state.plane;
  const activeRoute = getActiveRoute(state);
  const strip = activeRoute.runway;
  const spanM = 1650;

  ctx.save();
  ctx.fillStyle = '#121824';
  ctx.beginPath();
  ctx.arc(cx, cy, rad + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9c8a5c';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#243a46';
  ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);

  const originX = craft.x * 0.65 + strip.x * 0.35;
  const originZ = craft.z * 0.65 + strip.z * 0.35;
  const toRadar = (wx, wz) => ({
    x: cx + ((wx - originX) / spanM) * rad,
    y: cy - ((wz - originZ) / spanM) * rad,
  });

  // Valley & hilltop terrain contours
  const valPt = toRadar(strip.x + 140, strip.z - 160);
  ctx.fillStyle = '#486c48';
  ctx.beginPath();
  ctx.ellipse(valPt.x, valPt.y, rad * 0.72, rad * 1.15, 0.14, 0, Math.PI * 2);
  ctx.fill();

  const knollPt = toRadar(state.leg.routes[1].runway.x, state.leg.routes[1].runway.z);
  ctx.fillStyle = '#68864c';
  ctx.beginPath();
  ctx.ellipse(knollPt.x, knollPt.y, rad * 0.42, rad * 0.58, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Winding glacial river
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const wz = originZ - spanM * 1.2 + (i / 26) * spanM * 2.4;
    const mp = toRadar(riverCenterX(wz, state.leg.id), wz);
    if (i === 0) ctx.moveTo(mp.x, mp.y);
    else ctx.lineTo(mp.x, mp.y);
  }
  ctx.strokeStyle = '#42a8c8';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#7ed4ea';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const selfPt = toRadar(craft.x, craft.z);
  const routesShown = state.routeDecisionOpen ? state.leg.routes : [activeRoute];
  for (const rt of routesShown) {
    const isSel = rt.id === activeRoute.id;
    const dstPt = toRadar(rt.runway.x, rt.runway.z);
    ctx.strokeStyle = isSel ? 'rgba(255, 224, 118, 0.9)' : 'rgba(220, 232, 248, 0.52)';
    ctx.lineWidth = isSel ? 1.8 : 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(selfPt.x, selfPt.y);
    ctx.lineTo(dstPt.x, dstPt.y);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.save();
    ctx.translate(dstPt.x, dstPt.y);
    ctx.rotate(rt.runway.yaw);
    const stripPx = Math.max(14, (rt.runway.length / spanM) * rad);
    ctx.fillStyle = '#18202c';
    ctx.fillRect(-3.2, -stripPx * 0.5, 6.4, stripPx);
    ctx.strokeStyle = isSel ? '#ffd862' : '#d0dcf0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -stripPx * 0.4);
    ctx.lineTo(0, stripPx * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  for (const ring of state.rings) {
    if (ring.passed) continue;
    const rp = toRadar(ring.x, ring.z);
    ctx.fillStyle = '#ffd966';
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  paintPlaneGlyph(ctx, selfPt.x, selfPt.y, 1.05, '#ffffff', craft.yaw);
  ctx.restore();

  // North heading tab
  ctx.fillStyle = '#18202e';
  ctx.beginPath();
  ctx.roundRect(cx - 11, cy - rad - 11, 22, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#9c8a5c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#f8ecc8';
  ctx.font = `700 10px ${MONO_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - rad - 3);
  ctx.restore();
}

// Matte-charcoal bottom instrument deck with BEST 62% throttle marker, status LEDs, and minimap
function paintInstrumentDeck(ctx, state, width, height) {
  const craft = state.plane;
  const deckH = 92;
  const deckTop = height - deckH;

  const hullGrad = ctx.createLinearGradient(0, deckTop - 16, 0, height);
  hullGrad.addColorStop(0.0, '#222936');
  hullGrad.addColorStop(0.24, '#141923');
  hullGrad.addColorStop(1.0, '#0b0e14');
  ctx.fillStyle = hullGrad;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, deckTop - 14);
  ctx.lineTo(282, deckTop - 14);
  ctx.lineTo(300, deckTop + 2);
  ctx.lineTo(width - 196, deckTop + 2);
  ctx.lineTo(width - 172, deckTop + 26);
  ctx.lineTo(width, deckTop + 26);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(154, 178, 210, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, deckTop - 14);
  ctx.lineTo(282, deckTop - 14);
  ctx.lineTo(300, deckTop + 2);
  ctx.lineTo(width - 196, deckTop + 2);
  ctx.stroke();

  // Left cluster: 3 analog round aviation dials
  const spdKmh = Math.round(craft.speed * 3.6);
  const altM = Math.max(0, Math.round(craft.y));
  const hdgDeg = ((Math.round((craft.yaw * 180) / Math.PI) % 360) + 360) % 360;

  paintRoundGauge(ctx, 50, height - 50, 38, 'RPM', 'x100', clamp((craft.rpm - 600) / 2600, 0, 1), 12, true);
  paintArtificialHorizon(ctx, 140, height - 52, 41, craft.pitch, craft.roll);
  paintRoundGauge(ctx, 230, height - 50, 38, 'VERT', 'M/S', clamp((craft.vy + 15) / 30, 0, 1), 10, false);

  // Center digital telemetry columns
  const rowY = deckTop + 14;
  const emitCol = (colX, tag, figure, unit, isFuel = false) => {
    ctx.fillStyle = '#8d9db6';
    ctx.font = `700 11px ${MONO_FACE}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(tag, colX, rowY);

    ctx.fillStyle = '#f8fbff';
    ctx.font = `700 28px ${MONO_FACE}`;
    const numX = isFuel ? colX + 22 : colX;
    if (isFuel) paintDroplet(ctx, colX + 9, rowY + 34, 1.05, '#38a8f0');
    ctx.fillText(figure, numX, rowY + 18);

    if (unit) {
      const figW = ctx.measureText(figure).width;
      ctx.fillStyle = '#8b9cb6';
      ctx.font = `700 11px ${MONO_FACE}`;
      ctx.fillText(unit, numX + figW + 5, rowY + 34);
    }
  };

  emitCol(316, 'SPD', String(spdKmh), 'KM/H');
  emitCol(424, 'ALT', String(altM), 'M');
  emitCol(514, 'HDG', `${String(hdgDeg).padStart(3, '0')}°`, '');
  ctx.strokeStyle = 'rgba(154, 178, 210, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(566, rowY + 16, 18, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = '#f8c852';
  ctx.beginPath();
  ctx.arc(566, rowY - 1, 2, 0, Math.PI * 2);
  ctx.fill();
  emitCol(604, 'FUEL', craft.fuel.toFixed(1), 'L', true);

  ctx.strokeStyle = 'rgba(130, 154, 188, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(702, rowY + 2);
  ctx.lineTo(702, height - 14);
  ctx.stroke();

  // THROTTLE slider + crisp BEST 62% economy notch
  const barX = 716;
  const barW = 114;
  const barH = 14;
  const barY = rowY + 24;

  ctx.fillStyle = '#8d9db6';
  ctx.font = `700 11px ${MONO_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('THROTTLE', barX, rowY);

  ctx.fillStyle = '#222b3a';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.fill();

  const activeW = Math.round(clamp(craft.throttle, 0, 1) * barW);
  if (activeW > 2) {
    const tGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    tGrad.addColorStop(0.0, '#e69f2e');
    tGrad.addColorStop(0.65, '#f6c84c');
    tGrad.addColorStop(1.0, '#ef6a48');
    ctx.fillStyle = tGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, activeW, barH, 3);
    ctx.fill();
  }

  const bestMarkX = barX + Math.round(BEST_THROTTLE * barW);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bestMarkX - 1.5, barY - 5, 3, barH + 10);

  ctx.fillStyle = craft.ecoCruise ? '#7cf0a2' : '#d8e4f6';
  ctx.font = `700 9px ${MONO_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('BEST 62%', bestMarkX, barY + barH + 7);

  ctx.fillStyle = '#f8fbff';
  ctx.font = `700 19px ${MONO_FACE}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(craft.throttle * 100)}%`, barX + barW + 10, barY + barH * 0.5 + 1);

  // Status LED strip (WHEELS / WING / TAIL)
  const ledBoxX = 892;
  ctx.fillStyle = 'rgba(11, 16, 26, 0.72)';
  ctx.beginPath();
  ctx.roundRect(ledBoxX, rowY + 14, 186, 36, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 152, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const ledSpecs = [
    [ledBoxX + 14, 'WHEELS', craft.gearOk ? '#3ae468' : '#ef5648'],
    [ledBoxX + 82, 'WING', !craft.wingOk ? '#ef5648' : craft.stallWarning ? '#f6ba42' : '#3ae468'],
    [ledBoxX + 136, 'TAIL', craft.tailOk ? '#3ae468' : '#ef5648'],
  ];
  for (const [lx, text, dotCol] of ledSpecs) {
    const ly = rowY + 32;
    ctx.fillStyle = dotCol;
    ctx.beginPath();
    ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(lx - 1.3, ly - 1.3, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c4d2e6';
    ctx.font = `700 10px ${MONO_FACE}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, lx + 9, ly + 0.5);
  }

  paintTopographicRadar(ctx, state, width - 86, height - 86, 72);
}

function paintControlStripAndAlerts(ctx, state, width) {
  if (state.mode !== 'playing') return;

  const cockpit = state.cameraMode === 'cockpit';
  if (cockpit || !state.routeDecisionOpen) {
    const x = cockpit ? 156 : 18;
    const y = cockpit ? 88 : 92;
    const flaps = state.plane.flaps ? 'FLAPS ON' : 'FLAPS OFF';
    const caption = cockpit
      ? `W/S Pitch · A/D Bank · Shift/Ctrl Thr · C COCKPIT · G ${flaps}`
      : `W/S Pitch · A/D Bank · Shift/Ctrl Throttle · 1/2 Route · C CHASE · G ${flaps}`;
    ctx.font = `600 11px ${MONO_FACE}`;
    const cw = ctx.measureText(caption).width;
    ctx.fillStyle = 'rgba(13, 21, 38, 0.68)';
    ctx.beginPath();
    ctx.roundRect(x, y, cw + 20, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(176, 198, 232, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#dce6f6';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, x + 10, y + 12);
  }

  const alertMsg = state.plane.stallWarning
    ? 'LOW AIRSPEED — INCREASE THROTTLE OR LOWER NOSE'
    : state.bannerTimer > 0
      ? state.bannerText
      : '';
  if (!alertMsg) return;

  const urgent = state.plane.stallWarning;
  ctx.font = `700 12px ${MONO_FACE}`;
  const mw = ctx.measureText(alertMsg).width + 30;
  const mx = (width - mw) * 0.5;
  ctx.fillStyle = urgent ? 'rgba(168, 38, 30, 0.9)' : 'rgba(14, 22, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(mx, 58, mw, 28, 8);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#ff9886' : '#f2c458';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = urgent ? '#fff2ee' : '#ffebb0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(alertMsg, width * 0.5, 72.5);
}

function paintTitleCard(ctx, state, width) {
  const midX = width * 0.5;
  const cardW = 556;
  const cardH = 232;
  const left = midX - cardW * 0.5;
  const top = 82;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 26, 0.48)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(13, 20, 40, 0.78)';
  ctx.beginPath();
  ctx.roundRect(left, top, cardW, cardH, 16);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(248, 200, 82, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(left, top, cardW, cardH, 16);
  ctx.stroke();

  paintCrestMark(ctx, midX - 21, top + 18);
  ctx.fillStyle = '#f8cb58';
  ctx.font = `800 50px ${SANS_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', midX, top + 48);

  ctx.fillStyle = '#dce6f6';
  ctx.font = `500 14px ${SANS_FACE}`;
  ctx.fillText('Choose safe or risky alpine mail routes — manage fuel and land on strip', midX, top + 110);

  const chipW = 158;
  const gap = 12;
  const rowLeft = midX - (chipW * 3 + gap * 2) * 0.5;
  const rowTop = top + 142;
  const legTags = ['1. KELDA VALLEY', '2. KELDA / LIGHT', '3. FROSTHAVEN'];
  LEGS.forEach((_, idx) => {
    const active = idx === state.legIndex;
    const cx = rowLeft + idx * (chipW + gap);
    ctx.fillStyle = active ? 'rgba(248, 200, 82, 0.24)' : 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.roundRect(cx, rowTop, chipW, 28, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#f8cb58' : 'rgba(180, 198, 224, 0.24)';
    ctx.lineWidth = active ? 1.6 : 1;
    ctx.stroke();
    ctx.fillStyle = active ? '#fff4cc' : '#b2c2da';
    ctx.font = `700 11px ${MONO_FACE}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(legTags[idx], cx + chipW * 0.5, rowTop + 14);
  });

  // Launch CTA
  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(midX - 126, top + 182, 252, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#121826';
  ctx.font = `800 15px ${SANS_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRESS ENTER TO LAUNCH', midX, top + 202);

  const controlsLine = 'Keys 1/2 Choose Route  ·  W/S Pitch  ·  A/D Bank  ·  Shift/Ctrl Throttle (Best 62%)  ·  C Cockpit Yoke';
  ctx.font = `600 11px ${MONO_FACE}`;
  const tw = ctx.measureText(controlsLine).width;
  const barY = top + cardH + 12;
  ctx.fillStyle = 'rgba(13, 21, 38, 0.76)';
  ctx.beginPath();
  ctx.roundRect(midX - tw * 0.5 - 14, barY, tw + 28, 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 200, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#dce6f6';
  ctx.fillText(controlsLine, midX, barY + 12);
}

function paintRatingStar(ctx, cx, cy, outerR, lit) {
  const innerR = outerR * 0.44;
  ctx.beginPath();
  for (let p = 0; p < 10; p++) {
    const r = p % 2 === 0 ? outerR : innerR;
    const a = (p * Math.PI) / 5 - Math.PI * 0.5;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (p === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = lit ? '#f8c848' : 'rgba(136, 154, 184, 0.24)';
  ctx.fill();
  ctx.strokeStyle = lit ? '#fff2b6' : 'rgba(156, 174, 204, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function paintDebriefCard(ctx, state, width) {
  const report = state.debrief;
  if (!report) return;

  const midX = width * 0.5;
  const w = 556;
  const h = 374;
  const left = midX - w * 0.5;
  const top = 72;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 26, 0.52)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(13, 20, 38, 0.92)';
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 16);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(248, 200, 82, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 16);
  ctx.stroke();

  ctx.fillStyle = '#4ad47a';
  ctx.font = `700 12px ${MONO_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('MAIL DELIVERED — DISPATCH CONFIRMED', midX, top + 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${SANS_FACE}`;
  ctx.fillText(report.legName, midX, top + 38);

  if (report.routeTag) {
    ctx.fillStyle = '#9db4d6';
    ctx.font = `600 11px ${MONO_FACE}`;
    ctx.fillText(report.routeTag, midX, top + 72);
  }

  for (let s = 0; s < 3; s++) {
    paintRatingStar(ctx, midX + (s - 1) * 52, top + 114, 19, s < report.stars);
  }

  ctx.fillStyle = 'rgba(248, 200, 82, 0.16)';
  ctx.beginPath();
  ctx.roundRect(midX - 104, top + 144, 208, 26, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffe594';
  ctx.font = `700 12px ${MONO_FACE}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(report.grade, midX, top + 157);

  const cells = [
    ['Touchdown Rate', `${report.sinkRate.toFixed(1)} m/s`],
    ['Touchdown Speed', `${report.touchdownKmh} km/h`],
    ['Centerline Offset', `${report.centerOffset.toFixed(1)} m`],
    ['Golden Rings', `${report.ringsHit} / ${report.ringsTotal}`],
    ['Fuel + Route Bonus', `${report.fuelLeft.toFixed(1)}L (+${report.fuelBonus || 6}L)`],
    ['Postal Score', String(report.score)],
  ];

  const cellW = 158;
  const cellH = 56;
  const gx = midX - (cellW * 3 + 28) * 0.5;
  const gy = top + 186;
  cells.forEach(([label, val], idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const cx = gx + col * (cellW + 14);
    const cy = gy + row * (cellH + 12);
    ctx.fillStyle = '#141d30';
    ctx.beginPath();
    ctx.roundRect(cx, cy, cellW, cellH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 174, 212, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#92a4c2';
    ctx.font = `600 11px ${SANS_FACE}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, cx + 12, cy + 9);

    ctx.fillStyle = idx === 5 ? '#f8cb58' : '#f4f8ff';
    ctx.font = `700 16px ${MONO_FACE}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(val, cx + 12, cy + cellH - 9);
  });

  const ctaY = top + 318;
  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(midX - 216, ctaY, 224, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#121826';
  ctx.font = `800 13px ${SANS_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.legIndex < LEGS.length - 1 ? 'ENTER — NEXT MAIL LEG' : 'ENTER — NEW DAWN TOUR', midX - 104, ctaY + 20);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.roundRect(midX + 24, ctaY, 192, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186, 206, 236, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#e6eefb';
  ctx.fillText('SPACE — REFLY LEG', midX + 120, ctaY + 20);
}

function paintModalNotice(ctx, state, width, height) {
  if (state.mode !== 'crashed' && state.mode !== 'paused') return;
  const cx = width * 0.5;
  const cy = height * 0.44;
  const isCrash = state.mode === 'crashed';

  ctx.fillStyle = 'rgba(12, 18, 32, 0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - 220, cy - 72, 440, 144, 14);
  ctx.fill();
  ctx.strokeStyle = isCrash ? '#e86852' : '#f2be42';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${SANS_FACE}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isCrash ? 'AIRCRAFT DOWN' : 'FLIGHT PAUSED', cx, cy - 26);

  ctx.fillStyle = '#c4d2e6';
  ctx.font = `500 14px ${SANS_FACE}`;
  ctx.fillText(isCrash ? state.bannerText || 'Touch down smoothly on a paved airstrip' : 'Press P to resume or Space to restart leg', cx, cy + 8);

  ctx.fillStyle = '#f8cb58';
  ctx.font = `700 13px ${MONO_FACE}`;
  ctx.fillText(isCrash ? 'PRESS SPACE OR ENTER TO RETRY' : 'P RESUME   ·   SPACE RESTART', cx, cy + 44);
}

export function renderHud(ctx, cam, state, width, height) {
  paintTopHud(ctx, state, width);
  paintDestinationPins(ctx, cam, state, width, height);
  paintRouteChoiceCard(ctx, state);
  paintControlStripAndAlerts(ctx, state, width);
  paintInstrumentDeck(ctx, state, width, height);

  if (state.mode === 'title') paintTitleCard(ctx, state, width);
  else if (state.mode === 'debrief') paintDebriefCard(ctx, state, width);
  else if (state.mode === 'crashed' || state.mode === 'paused') paintModalNotice(ctx, state, width, height);
}
