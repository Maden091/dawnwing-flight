// DAWNPOST v4 Aviation HUD, Parchment Route Decision Card (1 Kelda +6L / 2 The Light +9L),
// 3D Route Marker Pins, Flight Progress Strip, BEST 62% Throttle Console,
// Topographic Minimap, Title Screen, and Landing Debrief Card.
// Crisp vector layout on a 4px grid, zero overlaps, tabular figures.

import { clamp, projectWorldPoint } from './math3d.js';
import { LEGS, riverCenterX } from './world.js';
import { BEST_THROTTLE, getActiveRoute, getActiveTarget } from './flight.js';

const FONT_UI = '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif';
const FONT_MONO = '"Liberation Mono", "DejaVu Sans Mono", ui-monospace, monospace';

export const ROUTE_CARD_BOUNDS = {
  x: 18,
  y: 112,
  w: 266,
  h: 236,
  opt1Y: 184,
  opt2Y: 238,
  optH: 48,
};

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function drawPaperPlaneWing(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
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

function drawMountainEmblem(ctx, x, y) {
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

function drawFuelDropIcon(ctx, cx, cy, scale = 1, color = '#38a8f0') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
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

function drawSmallAirplaneIcon(ctx, cx, cy, scale = 1, color = '#ffffff', angle = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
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

function drawMountainRangeIcon(ctx, cx, cy, scale = 1, color = '#f0d8a8') {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-14, 7);
  ctx.lineTo(-5, -7);
  ctx.lineTo(1, 2);
  ctx.lineTo(6, -5);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  // Snow peak cap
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

// Top overlay strip matching mock-v4: DAWNPOST badge left, sleek flight progress center, timer + pause right
function drawTopBar(ctx, state, width) {
  const activeRoute = getActiveRoute(state);

  // Subtle top sky vignette gradient so floating HUD reads effortlessly with zero heavy bar clutter
  const topFade = ctx.createLinearGradient(0, 0, 0, 88);
  topFade.addColorStop(0, 'rgba(12, 16, 40, 0.72)');
  topFade.addColorStop(0.65, 'rgba(14, 18, 44, 0.34)');
  topFade.addColorStop(1, 'rgba(14, 18, 44, 0.0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, width, 88);

  // Left: DAWNPOST brand lockup + mail leg subtitle
  ctx.fillStyle = 'rgba(13, 19, 44, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 12, 270, 68, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 188, 232, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#f8c848';
  ctx.font = `800 30px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', 28, 17);
  drawPaperPlaneWing(ctx, 206, 17, 1.05);

  // Envelope vector icon + active leg subtitle
  const subY = 58;
  ctx.strokeStyle = '#dce6f6';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(28, subY - 5, 14, 10);
  ctx.beginPath();
  ctx.moveTo(28, subY - 5);
  ctx.lineTo(35, subY + 1);
  ctx.lineTo(42, subY - 5);
  ctx.stroke();

  const subtitle = `LEG ${state.leg.id} — MAIL TO ${activeRoute.name}`;
  ctx.fillStyle = '#e4eefc';
  ctx.font = `600 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(subtitle, 49, subY);

  // Center: sleek horizontal flight progress bar with plane, golden waypoint dots & finish flag
  const progW = 296;
  const progX = width * 0.5 - progW * 0.5;
  const progY = 30;
  const ringsHit = state.rings.filter((r) => r.passed).length;
  const progress = clamp((state.plane.z + 720) / 1920, 0.04, 0.96);

  ctx.strokeStyle = 'rgba(200, 214, 240, 0.34)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(progX + 16, progY);
  ctx.lineTo(progX + progW - 18, progY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Active traveled golden line
  ctx.strokeStyle = 'rgba(255, 216, 98, 0.82)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(progX + 16, progY);
  ctx.lineTo(progX + 16 + (progW - 34) * progress, progY);
  ctx.stroke();

  // Plane icon at start/current progress
  drawSmallAirplaneIcon(ctx, progX + 16 + (progW - 34) * progress, progY, 0.85, '#ffffff', Math.PI * 0.5);

  // Golden waypoint ring dots along the bar
  const dotXs = [progX + progW * 0.42, progX + progW * 0.64, progX + progW * 0.8];
  for (let i = 0; i < dotXs.length; i++) {
    const passed = i < ringsHit;
    const dx = dotXs[i];
    ctx.fillStyle = passed ? 'rgba(72, 224, 128, 0.35)' : 'rgba(255, 214, 96, 0.32)';
    ctx.beginPath();
    ctx.arc(dx, progY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = passed ? '#4ce482' : '#ffd862';
    ctx.beginPath();
    ctx.arc(dx, progY, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Destination flag icon at right end of progress bar
  const fx = progX + progW - 10;
  ctx.strokeStyle = '#dce6f6';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fx, progY + 7);
  ctx.lineTo(fx, progY - 7);
  ctx.stroke();
  ctx.fillStyle = '#dce6f6';
  ctx.fillRect(fx, progY - 7, 9, 6);

  // Right: clean navy timer card + separate circular/rounded pause button
  const timerBoxX = width - 196;
  ctx.fillStyle = 'rgba(13, 19, 44, 0.82)';
  ctx.beginPath();
  ctx.roundRect(timerBoxX, 14, 126, 48, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(164, 188, 232, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Clock icon
  ctx.strokeStyle = '#e8eef8';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(timerBoxX + 24, 32, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(timerBoxX + 24, 32);
  ctx.lineTo(timerBoxX + 24, 27);
  ctx.moveTo(timerBoxX + 24, 32);
  ctx.lineTo(timerBoxX + 28, 34);
  ctx.stroke();

  ctx.fillStyle = state.timeRemaining < 30 ? '#ff7c68' : '#ffffff';
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatClock(state.timeRemaining), timerBoxX + 42, 32);

  ctx.fillStyle = '#96aacb';
  ctx.font = `700 9px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIME', timerBoxX + 63, 52);

  // Pause button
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

// Stylized pilot avatar portrait for Route Decision Card (matching mock-v4)
function drawPilotAvatar(ctx, cx, cy, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#4e968c';
  ctx.fill();
  ctx.clip();

  // Pilot jacket shoulders
  ctx.fillStyle = '#203c62';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.92, r * 0.82, r * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm orange bush-pilot scarf
  ctx.fillStyle = '#e8783c';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 8);
  ctx.lineTo(cx + 10, cy + 8);
  ctx.lineTo(cx + 6, cy + 20);
  ctx.lineTo(cx - 6, cy + 20);
  ctx.closePath();
  ctx.fill();

  // Neck & head
  ctx.fillStyle = '#f0ba94';
  ctx.fillRect(cx - 4, cy + 2, 8, 8);
  ctx.beginPath();
  ctx.ellipse(cx, cy - 3, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = '#74482c';
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // Aviation headset band & earcups
  ctx.strokeStyle = '#283040';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, 12.5, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.fillStyle = '#e8edf5';
  ctx.fillRect(cx - 14, cy - 6, 4.5, 9);
  ctx.fillRect(cx + 9.5, cy - 6, 4.5, 9);

  // Friendly eyes & slight smile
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

  // Subtle cream rim around portrait
  ctx.strokeStyle = '#e6c88a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

// Warm parchment Route Decision Card on left side (1 Kelda Strip +6L / 2 The Light +9L, press 1 or 2)
function drawRouteDecisionCard(ctx, state) {
  if (state.mode !== 'playing' || state.cameraMode === 'cockpit' || !state.routeDecisionOpen) return;

  const { x, y, w, h } = ROUTE_CARD_BOUNDS;
  const routes = state.leg.routes;

  ctx.save();
  // Soft contact shadow separating parchment card from dusk sky
  ctx.shadowColor = 'rgba(8, 12, 26, 0.44)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  // Warm parchment cream card body
  ctx.fillStyle = '#fdf2da';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.restore();

  // Golden border edge
  ctx.strokeStyle = 'rgba(246, 198, 92, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.stroke();

  // Header: pilot portrait + "CHOOSE YOUR ROUTE"
  drawPilotAvatar(ctx, x + 36, y + 36, 22);
  ctx.fillStyle = '#18243a';
  ctx.font = `800 15px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHOOSE YOUR ROUTE', x + 70, y + 36);

  // Two selectable route options
  const rowYs = [ROUTE_CARD_BOUNDS.opt1Y, ROUTE_CARD_BOUNDS.opt2Y];
  for (let i = 0; i < routes.length; i++) {
    const rt = routes[i];
    const ry = rowYs[i];
    const rh = ROUTE_CARD_BOUNDS.optH;
    const isSel = state.selectedRoute === i;

    ctx.fillStyle = isSel ? '#f7e4bc' : '#f5e8cc';
    ctx.beginPath();
    ctx.roundRect(x + 12, ry, w - 24, rh, 10);
    ctx.fill();

    ctx.strokeStyle = isSel ? '#d89b2c' : 'rgba(24, 36, 58, 0.14)';
    ctx.lineWidth = isSel ? 1.8 : 1;
    ctx.stroke();

    // Number circle badge (1 or 2)
    ctx.fillStyle = '#1a2740';
    ctx.beginPath();
    ctx.arc(x + 32, ry + rh * 0.5, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(rt.id), x + 32, ry + rh * 0.5 + 0.5);

    // Route Name + Distance/Risk subtitle
    ctx.fillStyle = '#142034';
    ctx.font = `800 13px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(rt.name, x + 54, ry + 8);

    ctx.fillStyle = '#4e5d75';
    ctx.font = `600 11px ${FONT_UI}`;
    ctx.fillText(`${rt.distanceLabel} — ${rt.riskLabel}`, x + 54, ry + 26);

    // Fuel bonus droplet + "+6L" / "+9L" (+ mountain icon on risky route)
    const bonusX = rt.icon === 'mountain' ? x + w - 82 : x + w - 60;
    drawFuelDropIcon(ctx, bonusX, ry + rh * 0.5, 0.9, '#2088d8');
    ctx.fillStyle = '#165896';
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`+${rt.fuelBonus}L`, bonusX + 11, ry + rh * 0.5 + 0.5);

    if (rt.icon === 'mountain') {
      drawMountainRangeIcon(ctx, x + w - 28, ry + rh * 0.5 + 1, 0.72, '#e2b668');
    }
  }

  // Dark navy bottom instruction strip inside card ("1 or 2   press 1 or 2")
  const footY = y + h - 42;
  ctx.fillStyle = '#18243c';
  ctx.beginPath();
  ctx.roundRect(x + 2, footY, w - 4, 40, [0, 0, 12, 12]);
  ctx.fill();

  const drawKeyCap = (kx, ky, label) => {
    ctx.fillStyle = '#f2ede2';
    ctx.beginPath();
    ctx.roundRect(kx, ky, 22, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#162034';
    ctx.font = `800 11px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, kx + 11, ky + 10.5);
  };

  drawKeyCap(x + 22, footY + 10, '1');
  ctx.fillStyle = '#d4dff2';
  ctx.font = `600 12px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('or', x + 52, footY + 20);
  drawKeyCap(x + 72, footY + 10, '2');

  ctx.fillStyle = '#f5f8ff';
  ctx.font = `700 12px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('press 1 or 2', x + 106, footY + 20);
}

// 3D world destination pins:
// - When route decision is open in chase view: clean circular icons + labels for BOTH Kelda Strip & The Light (like mock-v4)
// - Otherwise (cockpit / locked final): crisp active emerald destination pill
function drawWaypointPins(ctx, cam, state, width, height) {
  if (state.mode === 'title' || state.mode === 'debrief') return;

  if (state.cameraMode === 'chase' && state.routeDecisionOpen) {
    const routes = state.leg.routes;
    for (let ri = 0; ri < routes.length; ri++) {
      const rt = routes[ri];
      const rw = rt.runway;
      const anchor = { x: rw.x, y: rw.y + (ri === 0 ? 55 : 72), z: rw.z - rw.length * 0.28 };
      const sp = projectWorldPoint(cam, anchor);
      if (!sp) continue;

      const px = clamp(sp.x, 308, width - 110);
      const py = clamp(sp.y, 130, height - 220);

      ctx.save();
      ctx.translate(px, py);

      if (ri === 0) {
        // Circular airplane pin badge ("KELDA STRIP")
        ctx.fillStyle = 'rgba(18, 28, 44, 0.86)';
        ctx.beginPath();
        ctx.arc(0, -18, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = state.selectedRoute === 0 ? '#ffd862' : '#eef4fc';
        ctx.lineWidth = 2;
        ctx.stroke();
        drawSmallAirplaneIcon(ctx, 0, -18, 0.95, '#ffffff', 0.45);
      } else {
        // Mountain crest icon + golden "2" badge ("THE LIGHT")
        drawMountainRangeIcon(ctx, 0, -16, 1.15, '#fff0c4');
        ctx.fillStyle = '#f6c84c';
        ctx.beginPath();
        ctx.arc(0, -34, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#182034';
        ctx.font = `800 10px ${FONT_MONO}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('2', 0, -33.5);
      }

      // Crisp shadowed uppercase label + downward caret
      ctx.font = `800 12px ${FONT_MONO}`;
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
    }
    return;
  }

  // Standard active emerald waypoint pill (cockpit approach & post-selection chase)
  const route = getActiveRoute(state);
  const rw = route.runway;
  const p = state.plane;
  const distKm = Math.max(0.1, Math.hypot(rw.x - p.x, rw.z - p.z) / 1000);
  const label = `${route.name}  ${distKm.toFixed(1)} KM`;

  const anchor = { x: rw.x, y: rw.y + 108, z: rw.z - rw.length * 0.25 };
  const sp = projectWorldPoint(cam, anchor) || { x: width * 0.5, y: 175 };

  const pillW = 206;
  const pillH = 36;
  const px = clamp(sp.x, pillW * 0.5 + 24, width - pillW * 0.5 - 24);
  const py = clamp(sp.y, 142, height - 245);

  ctx.save();
  ctx.translate(px, py);

  ctx.fillStyle = 'rgba(12, 20, 32, 0.36)';
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5 + 2, -pillH * 0.5 + 4, pillW, pillH, 10);
  ctx.fill();

  ctx.fillStyle = 'rgba(22, 42, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 10);
  ctx.fill();
  ctx.strokeStyle = '#4ad47a';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.save();
  ctx.translate(-pillW * 0.5 + 16, 0);
  ctx.rotate(Math.PI * 0.25);
  ctx.fillStyle = '#38c76c';
  ctx.beginPath();
  ctx.roundRect(-13, -13, 26, 26, 5);
  ctx.fill();
  ctx.strokeStyle = '#c8ffe0';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  drawSmallAirplaneIcon(ctx, -pillW * 0.5 + 16, 0, 0.92, '#0c2618', 0);

  ctx.fillStyle = '#f4fcf6';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, -pillW * 0.5 + 40, 0.5);

  ctx.fillStyle = '#4ad47a';
  ctx.beginPath();
  ctx.moveTo(-6, pillH * 0.5 + 3);
  ctx.lineTo(6, pillH * 0.5 + 3);
  ctx.lineTo(0, pillH * 0.5 + 11);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Backlit round aviation dial (RPM x100 or VERT climb/descent indicator)
function drawAnalogDial(ctx, cx, cy, r, title, unit, valueNorm, ticks, opts = {}) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer sculpted steel bezel
  const bezGrad = ctx.createLinearGradient(0, -r - 5, 0, r + 5);
  bezGrad.addColorStop(0, '#364052');
  bezGrad.addColorStop(1, '#121620');
  ctx.fillStyle = bezGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a556a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Dial face with soft subtle backlight gradient
  const faceGrad = ctx.createRadialGradient(0, -r * 0.25, 4, 0, 0, r);
  faceGrad.addColorStop(0, '#18202c');
  faceGrad.addColorStop(1, '#090d14');
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  const a0 = Math.PI * 0.78;
  const span = Math.PI * 1.44;

  if (opts.coloredArc) {
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#34c46e';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, a0 + span * 0.22, a0 + span * 0.7);
    ctx.stroke();
    ctx.strokeStyle = '#f0b844';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, a0 + span * 0.7, a0 + span * 0.88);
    ctx.stroke();
    ctx.strokeStyle = '#e85a48';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, a0 + span * 0.88, a0 + span);
    ctx.stroke();
  }

  for (let i = 0; i <= ticks; i++) {
    const a = a0 + (i / ticks) * span;
    const major = i % 2 === 0;
    const rIn = r - (major ? 9.5 : 5.5);
    ctx.strokeStyle = major ? '#e2e9f5' : '#6c7990';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }

  ctx.fillStyle = '#aebcd4';
  ctx.font = `700 8px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, r * 0.34);
  ctx.fillStyle = '#7b8aa2';
  ctx.font = `600 7px ${FONT_MONO}`;
  ctx.fillText(unit, 0, r * 0.56);

  // Illuminated needle
  const an = a0 + clamp(valueNorm, 0, 1) * span;
  ctx.strokeStyle = '#ff6b4a';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-Math.cos(an) * 5, -Math.sin(an) * 5);
  ctx.lineTo(Math.cos(an) * (r - 8), Math.sin(an) * (r - 8));
  ctx.stroke();

  ctx.fillStyle = '#dce4f0';
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Artificial Horizon / Attitude Indicator dial
function drawAttitudeDial(ctx, cx, cy, r, pitch, roll) {
  ctx.save();
  ctx.translate(cx, cy);

  const bezGrad = ctx.createLinearGradient(0, -r - 5, 0, r + 5);
  bezGrad.addColorStop(0, '#3a4458');
  bezGrad.addColorStop(1, '#121620');
  ctx.fillStyle = bezGrad;
  ctx.beginPath();
  ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#505c74';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.rotate(-roll);
  const pitchPx = clamp(pitch * 66, -r * 0.72, r * 0.72);

  // Rich blue sky & warm brown earth sphere halves
  const skyG = ctx.createLinearGradient(0, -r, 0, pitchPx);
  skyG.addColorStop(0, '#2a62a4');
  skyG.addColorStop(1, '#5ca0d8');
  ctx.fillStyle = skyG;
  ctx.fillRect(-r * 1.6, -r * 1.8 + pitchPx, r * 3.2, r * 1.8);

  const gndG = ctx.createLinearGradient(0, pitchPx, 0, r);
  gndG.addColorStop(0, '#96623a');
  gndG.addColorStop(1, '#5a3822');
  ctx.fillStyle = gndG;
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.8);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 1;
  for (const off of [-14, -7, 7, 14]) {
    const w = Math.abs(off) === 14 ? 14 : 8;
    ctx.beginPath();
    ctx.moveTo(-w, pitchPx + off);
    ctx.lineTo(w, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();

  // Bank index ticks
  for (const deg of [-60, -30, 0, 30, 60]) {
    const a = ((deg - 90) * Math.PI) / 180;
    ctx.strokeStyle = deg === 0 ? '#f8c852' : '#d8e0ec';
    ctx.lineWidth = deg === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Fixed golden wing reference symbol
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

// Inline green status lamp indicator (WHEELS / WING / TAIL)
function drawCompactLamp(ctx, x, y, label, status) {
  const color = status === 'ok' ? '#3ae468' : status === 'warn' ? '#f6ba42' : '#ef5648';
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(x - 1.3, y - 1.3, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#c4d2e6';
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 9, y + 0.5);
}

// Circular topographic minimap in bottom-right corner
function drawMinimap(ctx, state, cx, cy, r) {
  const p = state.plane;
  const leg = state.leg;
  const activeRoute = getActiveRoute(state);
  const rw = activeRoute.runway;
  const range = 1650;

  ctx.save();

  // Sculpted brass-gold aviation ring bezel
  ctx.fillStyle = '#121824';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#9c8a5c';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Deep alpine valley topographic tint
  ctx.fillStyle = '#243a46';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  const mapCx = p.x * 0.65 + rw.x * 0.35;
  const mapCz = p.z * 0.65 + rw.z * 0.35;
  const toMap = (wx, wz) => ({
    x: cx + ((wx - mapCx) / range) * r,
    y: cy - ((wz - mapCz) / range) * r,
  });

  // Sunlit valley meadow landmass contours
  ctx.fillStyle = '#486c48';
  const valleyC = toMap(rw.x + 140, rw.z - 160);
  ctx.beginPath();
  ctx.ellipse(valleyC.x, valleyC.y, r * 0.72, r * 1.15, 0.14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#68864c';
  const hillC = toMap(leg.routes[1].runway.x, leg.routes[1].runway.z);
  ctx.beginPath();
  ctx.ellipse(hillC.x, hillC.y, r * 0.42, r * 0.58, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Winding turquoise river ribbon
  ctx.strokeStyle = '#42a8c8';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const wz = mapCz - range * 1.2 + (i / 26) * range * 2.4;
    const wx = riverCenterX(wz, leg.id);
    const mp = toMap(wx, wz);
    if (i === 0) ctx.moveTo(mp.x, mp.y);
    else ctx.lineTo(mp.x, mp.y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#7ed4ea';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Dashed postal route lines to both routes when deciding, or active route
  const pp = toMap(p.x, p.z);
  const routesToDraw = state.routeDecisionOpen ? leg.routes : [activeRoute];
  for (let ri = 0; ri < routesToDraw.length; ri++) {
    const rt = routesToDraw[ri];
    const isSel = rt.id === activeRoute.id;
    ctx.strokeStyle = isSel ? 'rgba(255, 224, 118, 0.9)' : 'rgba(220, 232, 248, 0.52)';
    ctx.lineWidth = isSel ? 1.8 : 1.3;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pp.x, pp.y);
    const rp = toMap(rt.runway.x, rt.runway.z);
    ctx.lineTo(rp.x, rp.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Runway strip icon
    ctx.save();
    ctx.translate(rp.x, rp.y);
    ctx.rotate(rt.runway.yaw);
    const rwLenPx = Math.max(14, (rt.runway.length / range) * r);
    ctx.fillStyle = '#18202c';
    ctx.fillRect(-3.2, -rwLenPx * 0.5, 6.4, rwLenPx);
    ctx.strokeStyle = isSel ? '#ffd862' : '#d0dcf0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -rwLenPx * 0.4);
    ctx.lineTo(0, rwLenPx * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  // Remaining golden rings on minimap
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const rp = toMap(ring.x, ring.z);
    ctx.fillStyle = '#ffd966';
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player aircraft white silhouette icon
  drawSmallAirplaneIcon(ctx, pp.x, pp.y, 1.05, '#ffffff', p.yaw);

  ctx.restore();

  // Crisp top "N" north compass badge
  ctx.fillStyle = '#18202e';
  ctx.beginPath();
  ctx.roundRect(cx - 11, cy - r - 11, 22, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#9c8a5c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#f8ecc8';
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - r - 3);

  ctx.restore();
}

// Bottom aviation console with 3 backlit analog dials, SPD/ALT/HDG/FUEL,
// THROTTLE with BEST 62% marker, WHEELS/WING/TAIL lamps, and circular minimap!
function drawBottomConsole(ctx, state, width, height) {
  const p = state.plane;
  const panelH = 92;
  const topY = height - panelH;

  // Sculpted matte-charcoal console hull (matches mock-v4 clean low profile!)
  const grad = ctx.createLinearGradient(0, topY - 16, 0, height);
  grad.addColorStop(0, '#222936');
  grad.addColorStop(0.24, '#141923');
  grad.addColorStop(1, '#0b0e14');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, topY - 14);
  ctx.lineTo(282, topY - 14);
  ctx.lineTo(300, topY + 2);
  ctx.lineTo(width - 196, topY + 2);
  ctx.lineTo(width - 172, topY + 26);
  ctx.lineTo(width, topY + 26);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(154, 178, 210, 0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, topY - 14);
  ctx.lineTo(282, topY - 14);
  ctx.lineTo(300, topY + 2);
  ctx.lineTo(width - 196, topY + 2);
  ctx.stroke();

  // Left: 3 round backlit analog dials (RPM x100, Attitude Horizon, VERT climb/sink)
  const spdKmh = Math.round(p.speed * 3.6);
  const altM = Math.max(0, Math.round(p.y));
  const hdg = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360;
  const rpmNorm = clamp((p.rpm - 600) / 2600, 0, 1);
  const vertNorm = clamp((p.vy + 15) / 30, 0, 1);

  drawAnalogDial(ctx, 50, height - 50, 38, 'RPM', 'x100', rpmNorm, 12, { coloredArc: true });
  drawAttitudeDial(ctx, 140, height - 52, 41, p.pitch, p.roll);
  drawAnalogDial(ctx, 230, height - 50, 38, 'VERT', 'M/S', vertNorm, 10, { coloredArc: false });

  // Center Telemetry Block (clean horizontal divider layout matching mock-v4)
  const bayY = topY + 14;
  const drawTelemetryCol = (x, label, value, unit, extra = null) => {
    ctx.fillStyle = '#8d9db6';
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x, bayY);

    ctx.fillStyle = '#f8fbff';
    ctx.font = `700 28px ${FONT_MONO}`;
    ctx.textBaseline = 'top';
    const valX = extra === 'fuel' ? x + 22 : x;
    if (extra === 'fuel') {
      drawFuelDropIcon(ctx, x + 9, bayY + 34, 1.05, '#38a8f0');
    }
    ctx.fillText(value, valX, bayY + 18);

    if (unit) {
      const vw = ctx.measureText(value).width;
      ctx.fillStyle = '#8b9cb6';
      ctx.font = `700 11px ${FONT_MONO}`;
      ctx.fillText(unit, valX + vw + 5, bayY + 34);
    }
  };

  drawTelemetryCol(316, 'SPD', String(spdKmh), 'KM/H');
  drawTelemetryCol(424, 'ALT', String(altM), 'M');

  // HDG column with small compass heading arc above digits
  drawTelemetryCol(514, 'HDG', `${String(hdg).padStart(3, '0')}°`, '');
  ctx.strokeStyle = 'rgba(154, 178, 210, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(566, bayY + 16, 18, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.fillStyle = '#f8c852';
  ctx.beginPath();
  ctx.arc(566, bayY - 1, 2, 0, Math.PI * 2);
  ctx.fill();

  drawTelemetryCol(604, 'FUEL', p.fuel.toFixed(1), 'L', 'fuel');

  // Vertical subtle divider before Throttle & Lamps
  ctx.strokeStyle = 'rgba(130, 154, 188, 0.2)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(702, bayY + 2);
  ctx.lineTo(702, height - 14);
  ctx.stroke();

  // THROTTLE bay with BEST 62% economy notch & crisp percentage
  const thrX = 716;
  const thrBarW = 114;
  const thrBarH = 14;
  const thrBarY = bayY + 24;

  ctx.fillStyle = '#8d9db6';
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('THROTTLE', thrX, bayY);

  // Track background
  ctx.fillStyle = '#222b3a';
  ctx.beginPath();
  ctx.roundRect(thrX, thrBarY, thrBarW, thrBarH, 3);
  ctx.fill();

  // Active golden throttle fill
  const fillW = Math.round(clamp(p.throttle, 0, 1) * thrBarW);
  const thrGrad = ctx.createLinearGradient(thrX, 0, thrX + thrBarW, 0);
  thrGrad.addColorStop(0, '#e69f2e');
  thrGrad.addColorStop(0.65, '#f6c84c');
  thrGrad.addColorStop(1, '#ef6a48');
  ctx.fillStyle = thrGrad;
  if (fillW > 2) {
    ctx.beginPath();
    ctx.roundRect(thrX, thrBarY, fillW, thrBarH, 3);
    ctx.fill();
  }

  // Crisp white BEST 62% marker notch + downward caret + label
  const bestX = thrX + Math.round(BEST_THROTTLE * thrBarW);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bestX - 1.5, thrBarY - 5, 3, thrBarH + 10);

  ctx.fillStyle = p.ecoCruise ? '#7cf0a2' : '#d8e4f6';
  ctx.font = `700 9px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('BEST 62%', bestX, thrBarY + thrBarH + 7);

  // Throttle numeric %
  ctx.fillStyle = '#f8fbff';
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(p.throttle * 100)}%`, thrX + thrBarW + 10, thrBarY + thrBarH * 0.5 + 1);

  // Status Lamps bay: WHEELS, WING, TAIL
  const lampBoxX = 892;
  ctx.fillStyle = 'rgba(11, 16, 26, 0.72)';
  ctx.beginPath();
  ctx.roundRect(lampBoxX, bayY + 14, 186, 36, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 152, 184, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawCompactLamp(ctx, lampBoxX + 14, bayY + 32, 'WHEELS', p.gearOk ? 'ok' : 'err');
  drawCompactLamp(ctx, lampBoxX + 82, bayY + 32, 'WING', !p.wingOk ? 'err' : p.stallWarning ? 'warn' : 'ok');
  drawCompactLamp(ctx, lampBoxX + 136, bayY + 32, 'TAIL', p.tailOk ? 'ok' : 'err');

  // Far right: circular topographic minimap
  drawMinimap(ctx, state, width - 86, height - 86, 72);
}

// Compact quiet keycap controls legend (clears top-left brand, route card, and cockpit A-pillars)
function drawControlsHint(ctx, state) {
  if (state.mode !== 'playing') return;
  const isCockpit = state.cameraMode === 'cockpit';
  // Hide top-left pill while parchment decision card is open so chase frame stays clean & uncluttered like mock-v4
  if (!isCockpit && state.routeDecisionOpen) return;

  const x = isCockpit ? 156 : 18;
  const y = isCockpit ? 88 : 92;
  const viewTag = isCockpit ? 'COCKPIT' : 'CHASE';
  const flapTag = state.plane.flaps ? 'FLAPS ON' : 'FLAPS OFF';
  const text = isCockpit
    ? `W/S Pitch · A/D Bank · Shift/Ctrl Thr · C ${viewTag} · G ${flapTag}`
    : `W/S Pitch · A/D Bank · Shift/Ctrl Throttle · 1/2 Route · C ${viewTag} · G ${flapTag}`;

  ctx.font = `600 11px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(13, 21, 38, 0.68)';
  ctx.beginPath();
  ctx.roundRect(x, y, tw + 20, 24, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 198, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#dce6f6';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10, y + 12);
}

function drawTransientBanner(ctx, state, width) {
  if (state.mode !== 'playing') return;
  let msg = '';
  let isWarn = false;
  if (state.plane.stallWarning && state.mode === 'playing') {
    msg = 'LOW AIRSPEED — INCREASE THROTTLE OR LOWER NOSE';
    isWarn = true;
  } else if (state.bannerTimer > 0 && state.bannerText) {
    msg = state.bannerText;
  }
  if (!msg) return;

  ctx.font = `700 12px ${FONT_MONO}`;
  const tw = ctx.measureText(msg).width;
  const bw = tw + 30;
  const bx = (width - bw) * 0.5;
  const by = 58;

  ctx.fillStyle = isWarn ? 'rgba(168, 38, 30, 0.9)' : 'rgba(14, 22, 42, 0.86)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 28, 8);
  ctx.fill();
  ctx.strokeStyle = isWarn ? '#ff9886' : '#f2c458';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.fillStyle = isWarn ? '#fff2ee' : '#ffebb0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, width * 0.5, by + 14.5);
}

// Live Title Screen overlay sitting calmly in the indigo upper sky above the cruising bush plane
function drawTitleOverlay(ctx, state, width) {
  const cx = width * 0.5;
  const cardW = 556;
  const cardH = 232;
  const cardX = cx - cardW * 0.5;
  const cardY = 82;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 26, 0.48)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(13, 20, 40, 0.78)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(248, 200, 82, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.stroke();

  drawMountainEmblem(ctx, cx - 21, cardY + 18);

  ctx.fillStyle = '#f8cb58';
  ctx.font = `800 50px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', cx, cardY + 48);

  ctx.fillStyle = '#dce6f6';
  ctx.font = `500 14px ${FONT_UI}`;
  ctx.fillText('Choose safe or risky alpine mail routes — manage fuel and land on strip', cx, cardY + 110);

  // 3 selectable legs
  const chipW = 158;
  const chipGap = 12;
  const startX = cx - (chipW * 3 + chipGap * 2) * 0.5;
  const chipY = cardY + 142;
  const labels = ['1. KELDA VALLEY', '2. KELDA / LIGHT', '3. FROSTHAVEN'];
  for (let i = 0; i < LEGS.length; i++) {
    const active = i === state.legIndex;
    const x = startX + i * (chipW + chipGap);
    ctx.fillStyle = active ? 'rgba(248, 200, 82, 0.24)' : 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.roundRect(x, chipY, chipW, 28, 8);
    ctx.fill();
    ctx.strokeStyle = active ? '#f8cb58' : 'rgba(180, 198, 224, 0.24)';
    ctx.lineWidth = active ? 1.6 : 1;
    ctx.stroke();

    ctx.fillStyle = active ? '#fff4cc' : '#b2c2da';
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labels[i], x + chipW * 0.5, chipY + 14);
  }

  // Primary CTA button
  const btnW = 252;
  const btnH = 40;
  const btnX = cx - btnW * 0.5;
  const btnY = cardY + 182;

  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 10);
  ctx.fill();

  ctx.fillStyle = '#121826';
  ctx.font = `800 15px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRESS ENTER TO LAUNCH', cx, btnY + btnH * 0.5);

  const tip = 'Keys 1/2 Choose Route  ·  W/S Pitch  ·  A/D Bank  ·  Shift/Ctrl Throttle (Best 62%)  ·  C Cockpit Yoke';
  ctx.font = `600 11px ${FONT_MONO}`;
  const tw = ctx.measureText(tip).width;
  const tipY = cardY + cardH + 12;
  ctx.fillStyle = 'rgba(13, 21, 38, 0.76)';
  ctx.beginPath();
  ctx.roundRect(cx - tw * 0.5 - 14, tipY, tw + 28, 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 200, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#dce6f6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tip, cx, tipY + 12);
}

function drawStar(ctx, cx, cy, outerR, filled) {
  const innerR = outerR * 0.44;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI * 0.5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#f8c848' : 'rgba(136, 154, 184, 0.24)';
  ctx.fill();
  ctx.strokeStyle = filled ? '#fff2b6' : 'rgba(156, 174, 204, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

// Landing Debrief Card
function drawDebriefOverlay(ctx, state, width) {
  const d = state.debrief;
  if (!d) return;

  const cx = width * 0.5;
  const cardW = 556;
  const cardH = 374;
  const x = cx - cardW * 0.5;
  const y = 72;

  ctx.save();
  ctx.shadowColor = 'rgba(8, 12, 26, 0.52)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = 'rgba(13, 20, 38, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 16);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = 'rgba(248, 200, 82, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 16);
  ctx.stroke();

  ctx.fillStyle = '#4ad47a';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('MAIL DELIVERED — DISPATCH CONFIRMED', cx, y + 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${FONT_UI}`;
  ctx.fillText(d.legName, cx, y + 38);

  if (d.routeTag) {
    ctx.fillStyle = '#9db4d6';
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.fillText(d.routeTag, cx, y + 72);
  }

  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx + (i - 1) * 52, y + 114, 19, i < d.stars);
  }

  ctx.fillStyle = 'rgba(248, 200, 82, 0.16)';
  ctx.beginPath();
  ctx.roundRect(cx - 104, y + 144, 208, 26, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffe594';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.grade, cx, y + 157);

  const stats = [
    { label: 'Touchdown Rate', val: `${d.sinkRate.toFixed(1)} m/s` },
    { label: 'Touchdown Speed', val: `${d.touchdownKmh} km/h` },
    { label: 'Centerline Offset', val: `${d.centerOffset.toFixed(1)} m` },
    { label: 'Golden Rings', val: `${d.ringsHit} / ${d.ringsTotal}` },
    { label: 'Fuel + Route Bonus', val: `${d.fuelLeft.toFixed(1)}L (+${d.fuelBonus || 6}L)` },
    { label: 'Postal Score', val: String(d.score) },
  ];

  const colW = 158;
  const rowH = 56;
  const gapX = 14;
  const gapY = 12;
  const gridX = cx - (colW * 3 + gapX * 2) * 0.5;
  const gridY = y + 186;

  for (let i = 0; i < stats.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const bx = gridX + col * (colW + gapX);
    const by = gridY + row * (rowH + gapY);

    ctx.fillStyle = '#141d30';
    ctx.beginPath();
    ctx.roundRect(bx, by, colW, rowH, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 174, 212, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#92a4c2';
    ctx.font = `600 11px ${FONT_UI}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(stats[i].label, bx + 12, by + 9);

    ctx.fillStyle = i === 5 ? '#f8cb58' : '#f4f8ff';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(stats[i].val, bx + 12, by + rowH - 9);
  }

  const btnY = y + 318;
  const nextLabel = state.legIndex < LEGS.length - 1 ? 'ENTER — NEXT MAIL LEG' : 'ENTER — NEW DAWN TOUR';
  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(cx - 216, btnY, 224, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#121826';
  ctx.font = `800 13px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nextLabel, cx - 104, btnY + 20);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.roundRect(cx + 24, btnY, 192, 40, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(186, 206, 236, 0.34)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#e6eefb';
  ctx.fillText('SPACE — REFLY LEG', cx + 120, btnY + 20);
}

function drawCrashedOrPaused(ctx, state, width, height) {
  if (state.mode !== 'crashed' && state.mode !== 'paused') return;
  const cx = width * 0.5;
  const cy = height * 0.44;
  ctx.fillStyle = 'rgba(12, 18, 32, 0.88)';
  ctx.beginPath();
  ctx.roundRect(cx - 220, cy - 72, 440, 144, 14);
  ctx.fill();
  ctx.strokeStyle = state.mode === 'crashed' ? '#e86852' : '#f2be42';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.mode === 'crashed' ? 'AIRCRAFT DOWN' : 'FLIGHT PAUSED', cx, cy - 26);

  ctx.fillStyle = '#c4d2e6';
  ctx.font = `500 14px ${FONT_UI}`;
  ctx.fillText(
    state.mode === 'crashed'
      ? state.bannerText || 'Touch down smoothly on a paved airstrip'
      : 'Press P to resume or Space to restart leg',
    cx,
    cy + 8
  );

  ctx.fillStyle = '#f8cb58';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.fillText(
    state.mode === 'crashed' ? 'PRESS SPACE OR ENTER TO RETRY' : 'P RESUME   ·   SPACE RESTART',
    cx,
    cy + 44
  );
}

export function renderHud(ctx, cam, state, width, height) {
  drawTopBar(ctx, state, width);
  drawWaypointPins(ctx, cam, state, width, height);
  drawRouteDecisionCard(ctx, state);
  drawControlsHint(ctx, state);
  drawTransientBanner(ctx, state, width);
  drawBottomConsole(ctx, state, width, height);

  if (state.mode === 'title') {
    drawTitleOverlay(ctx, state, width);
  } else if (state.mode === 'debrief') {
    drawDebriefOverlay(ctx, state, width);
  } else if (state.mode === 'crashed' || state.mode === 'paused') {
    drawCrashedOrPaused(ctx, state, width, height);
  }

  void getActiveTarget;
}
