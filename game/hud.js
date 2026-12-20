// DAWNPOST Aviation HUD, Cockpit Instrument Console, Topographic Minimap,
// Live Title Overlay, and Landing Debrief Results Card.
// Crisp Canvas 2D vector layout on a 4px grid, zero overlaps, tabular figures.

import { clamp, projectWorldPoint } from './math3d.js';
import { LEGS, riverCenterX, riverHalfWidth } from './world.js';
import { getActiveTarget } from './flight.js';

const FONT_UI = '"Liberation Sans", "DejaVu Sans", system-ui, sans-serif';
const FONT_MONO = '"Liberation Mono", "DejaVu Sans Mono", ui-monospace, monospace';

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function drawMountainEmblem(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  // Stylized twin-peak alpine golden crest
  ctx.fillStyle = '#f2b840';
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(14, 2);
  ctx.lineTo(24, 18);
  ctx.lineTo(31, 9);
  ctx.lineTo(44, 26);
  ctx.lineTo(34, 26);
  ctx.lineTo(29, 17);
  ctx.lineTo(23, 25);
  ctx.lineTo(14, 11);
  ctx.lineTo(6, 26);
  ctx.closePath();
  ctx.fill();

  // Warm snow highlight on main peak
  ctx.fillStyle = '#fff0b8';
  ctx.beginPath();
  ctx.moveTo(14, 2);
  ctx.lineTo(18, 9);
  ctx.lineTo(14, 7.5);
  ctx.lineTo(10.5, 9.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTopBar(ctx, state, width) {
  const barH = 48;

  // Deep navy beveled aviation top strip
  const bg = ctx.createLinearGradient(0, 0, 0, barH);
  bg.addColorStop(0, '#131d36');
  bg.addColorStop(1, '#0d1528');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, barH);

  // Angled decorative outer shoulder notches (matching approved layout)
  ctx.fillStyle = '#0a1120';
  ctx.beginPath();
  ctx.moveTo(0, barH);
  ctx.lineTo(240, barH);
  ctx.lineTo(222, barH + 10);
  ctx.lineTo(0, barH + 10);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(width, barH);
  ctx.lineTo(width - 216, barH);
  ctx.lineTo(width - 198, barH + 10);
  ctx.lineTo(width, barH + 10);
  ctx.closePath();
  ctx.fill();

  // Crisp subtle bottom hairline + gold corner accents
  ctx.strokeStyle = 'rgba(148, 178, 224, 0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, barH + 0.5);
  ctx.lineTo(width, barH + 0.5);
  ctx.stroke();

  ctx.fillStyle = '#f2b840';
  ctx.fillRect(16, barH + 7, 176, 2.5);
  ctx.fillRect(width - 192, barH + 7, 176, 2.5);

  // Left: Mountain emblem + DAWNPOST wordmark
  drawMountainEmblem(ctx, 16, 11);
  ctx.fillStyle = '#f8c852';
  ctx.font = `700 23px ${FONT_UI}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', 68, 7);

  ctx.fillStyle = '#8fa6cc';
  ctx.font = `600 10px ${FONT_MONO}`;
  ctx.fillText('LOW-POLY FLIGHT', 70, 34);

  // Center: Mail icon + Leg mission title + Rings progress
  const cx = width * 0.5;
  const missionText = state.leg.subtitle;
  ctx.font = `600 15px ${FONT_UI}`;
  const tw = ctx.measureText(missionText).width;
  const iconX = cx - tw * 0.5 - 26;

  // Envelope vector icon
  ctx.save();
  ctx.strokeStyle = '#d8e4f6';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(iconX, 16, 18, 13);
  ctx.beginPath();
  ctx.moveTo(iconX, 16);
  ctx.lineTo(iconX + 9, 23);
  ctx.lineTo(iconX + 18, 16);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#eef4fc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(missionText, iconX + 26, 23);

  // Subtle center underline
  ctx.fillStyle = 'rgba(130, 166, 224, 0.45)';
  ctx.fillRect(cx - 110, barH - 4, 220, 2);

  // Rings cleared subtle badge to right of mission
  const ringsHit = state.rings.filter((r) => r.passed).length;
  const ringBadgeX = cx + tw * 0.5 + 18;
  if (state.mode !== 'title') {
    ctx.fillStyle = 'rgba(248, 200, 82, 0.14)';
    ctx.beginPath();
    ctx.roundRect(ringBadgeX, 13, 86, 22, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 200, 82, 0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f8d274';
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`RINGS ${ringsHit}/${state.rings.length}`, ringBadgeX + 43, 24);
  }

  // Right: Clock icon + Countdown timer + Pause indicator
  const timerX = width - 92;
  ctx.strokeStyle = '#e8eef8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(timerX - 42, 20, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(timerX - 42, 20);
  ctx.lineTo(timerX - 42, 15);
  ctx.moveTo(timerX - 42, 20);
  ctx.lineTo(timerX - 38, 22);
  ctx.stroke();

  ctx.fillStyle = state.timeRemaining < 30 ? '#ff7c68' : '#ffffff';
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(formatClock(state.timeRemaining), timerX - 26, 20);

  ctx.fillStyle = '#8fa6cc';
  ctx.font = `600 9px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('TIME TO LAND', timerX - 4, 39);

  // Pause double-bar button on far right
  ctx.fillStyle = 'rgba(186, 204, 232, 0.72)';
  ctx.fillRect(width - 24, 15, 3.5, 16);
  ctx.fillRect(width - 16, 15, 3.5, 16);
}

// Floating 3D-projected destination pill (e.g., "KELDA STRIP  2.8 KM")
function drawWaypointPill(ctx, cam, state, width, height) {
  if (state.mode === 'title' || state.mode === 'debrief') return;

  const rw = state.leg.runway;
  const p = state.plane;
  const distKm = Math.max(0.1, Math.hypot(rw.x - p.x, rw.z - p.z) / 1000);
  const label = `${state.leg.name}  ${distKm.toFixed(1)} KM`;

  // Anchor slightly above the runway threshold / active approach
  const anchor = {
    x: rw.x,
    y: rw.y + 115,
    z: rw.z - rw.length * 0.25,
  };
  let sp = projectWorldPoint(cam, anchor);
  if (!sp) {
    sp = { x: width * 0.65, y: 200 };
  }

  // Clamp cleanly into upper-mid sky safe box so it NEVER overlaps top bar or instrument console
  const pillW = 204;
  const pillH = 38;
  const px = clamp(sp.x, pillW * 0.5 + 24, width - pillW * 0.5 - 24);
  const py = clamp(sp.y, 82, height - 220);

  ctx.save();
  ctx.translate(px, py);

  // Soft shadow for separation from bright dawn horizon
  ctx.fillStyle = 'rgba(12, 20, 32, 0.34)';
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5 + 2, -pillH * 0.5 + 4, pillW, pillH, 10);
  ctx.fill();

  // Pill body (crisp forest-slate with emerald border)
  ctx.fillStyle = 'rgba(26, 46, 44, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH, 10);
  ctx.fill();
  ctx.strokeStyle = '#4ad47a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Left emerald diamond airplane badge
  ctx.save();
  ctx.translate(-pillW * 0.5 + 16, 0);
  ctx.rotate(Math.PI * 0.25);
  ctx.fillStyle = '#38c76c';
  ctx.beginPath();
  ctx.roundRect(-14, -14, 28, 28, 5);
  ctx.fill();
  ctx.strokeStyle = '#c8ffe0';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  // Plane silhouette inside diamond
  ctx.save();
  ctx.translate(-pillW * 0.5 + 16, 0);
  ctx.fillStyle = '#0c2618';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(2.4, -2);
  ctx.lineTo(9, 1.5);
  ctx.lineTo(9, 3.5);
  ctx.lineTo(2.4, 2);
  ctx.lineTo(2.4, 6.5);
  ctx.lineTo(5, 8);
  ctx.lineTo(5, 9.5);
  ctx.lineTo(0, 8.2);
  ctx.lineTo(-5, 9.5);
  ctx.lineTo(-5, 8);
  ctx.lineTo(-2.4, 6.5);
  ctx.lineTo(-2.4, 2);
  ctx.lineTo(-9, 3.5);
  ctx.lineTo(-9, 1.5);
  ctx.lineTo(-2.4, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp label
  ctx.fillStyle = '#f4fcf6';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, -pillW * 0.5 + 42, 0);

  // Downward green pointer caret below pill
  ctx.fillStyle = '#4ad47a';
  ctx.beginPath();
  ctx.moveTo(-7, pillH * 0.5 + 3);
  ctx.lineTo(7, pillH * 0.5 + 3);
  ctx.lineTo(0, pillH * 0.5 + 13);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// Round analog aviation gauge (Airspeed or Altimeter)
function drawAnalogDial(ctx, cx, cy, r, title, unit, valueNorm, ticks, needle2Norm = null) {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer machined dark bezel
  ctx.fillStyle = '#1d222c';
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#384152';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dial face
  ctx.fillStyle = '#0c1018';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Colored operating arc on Airspeed
  if (title === 'AIRSPEED') {
    const startA = Math.PI * 0.78;
    const sweep = Math.PI * 1.44;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#34c46e';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, startA + sweep * 0.18, startA + sweep * 0.72);
    ctx.stroke();
    ctx.strokeStyle = '#f0b844';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, startA + sweep * 0.72, startA + sweep * 0.9);
    ctx.stroke();
    ctx.strokeStyle = '#e85a48';
    ctx.beginPath();
    ctx.arc(0, 0, r - 6, startA + sweep * 0.9, startA + sweep);
    ctx.stroke();
  }

  // Tick marks
  const a0 = Math.PI * 0.78;
  const span = Math.PI * 1.44;
  for (let i = 0; i <= ticks; i++) {
    const a = a0 + (i / ticks) * span;
    const major = i % 2 === 0;
    const rIn = r - (major ? 10 : 6);
    ctx.strokeStyle = major ? '#d8e0ec' : '#6c778c';
    ctx.lineWidth = major ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }

  // Labels
  ctx.fillStyle = '#9aa8be';
  ctx.font = `700 8px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 0, -r * 0.34);
  ctx.fillStyle = '#738299';
  ctx.font = `600 7px ${FONT_MONO}`;
  ctx.fillText(unit, 0, r * 0.48);

  // Secondary short needle (e.g. 1000m hand on altimeter)
  if (needle2Norm !== null) {
    const a2 = a0 + clamp(needle2Norm, 0, 1) * span;
    ctx.strokeStyle = '#f0b844';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a2) * (r * 0.48), Math.sin(a2) * (r * 0.48));
    ctx.stroke();
  }

  // Main white needle
  const an = a0 + clamp(valueNorm, 0, 1) * span;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-Math.cos(an) * 6, -Math.sin(an) * 6);
  ctx.lineTo(Math.cos(an) * (r - 8), Math.sin(an) * (r - 8));
  ctx.stroke();

  // Center pin
  ctx.fillStyle = '#e86852';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Artificial Horizon / Attitude Indicator dial
function drawAttitudeDial(ctx, cx, cy, r, pitch, roll) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = '#1d222c';
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#384152';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Clip interior sky/earth horizon sphere
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.rotate(-roll);
  const pitchPx = clamp(pitch * 68, -r * 0.75, r * 0.75);

  // Sky upper half
  ctx.fillStyle = '#3a6ea8';
  ctx.fillRect(-r * 1.6, -r * 1.8 + pitchPx, r * 3.2, r * 1.8);
  // Earth lower half
  ctx.fillStyle = '#8a5838';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.8);

  // Horizon white line & pitch ladder
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-r, pitchPx);
  ctx.lineTo(r, pitchPx);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.62)';
  ctx.lineWidth = 1;
  for (const off of [-14, -7, 7, 14]) {
    const w = Math.abs(off) === 14 ? 14 : 8;
    ctx.beginPath();
    ctx.moveTo(-w, pitchPx + off);
    ctx.lineTo(w, pitchPx + off);
    ctx.stroke();
  }
  ctx.restore();

  // Outer bank tick marks
  for (const deg of [-60, -30, 0, 30, 60]) {
    const a = ((deg - 90) * Math.PI) / 180;
    ctx.strokeStyle = deg === 0 ? '#f8c852' : '#d8e0ec';
    ctx.lineWidth = deg === 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Fixed amber miniature aircraft wings reference symbol
  ctx.strokeStyle = '#f8b840';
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
  ctx.fillStyle = '#f8b840';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Recessed digital telemetry bay
function drawDigitalBay(ctx, x, y, w, h, label, value, unit, barOpts = null) {
  ctx.fillStyle = '#121822';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 152, 184, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Top label
  ctx.fillStyle = '#9aa8be';
  ctx.font = `700 11px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, x + w * 0.5, y + 7);

  // Main large tabular figure
  ctx.fillStyle = '#f6f9ff';
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x + w * 0.5 - (unit ? 8 : 0), y + (barOpts ? 42 : 48));

  // Unit subscript
  if (unit) {
    ctx.fillStyle = '#8b9ab2';
    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(unit, x + w - 8, y + (barOpts ? 52 : h - 8));
  }

  // Optional segmented gauge bar (Fuel / Throttle)
  if (barOpts) {
    const segs = 8;
    const pad = 10;
    const gap = 3;
    const segW = (w - pad * 2 - gap * (segs - 1)) / segs;
    const segY = y + h - 16;
    const filled = Math.round(clamp(barOpts.ratio, 0, 1) * segs);
    for (let i = 0; i < segs; i++) {
      let col = '#263042';
      if (i < filled) {
        if (barOpts.kind === 'fuel') {
          col = i < 2 ? '#e85a48' : i < 4 ? '#f2be42' : '#42d474';
        } else {
          col = i >= 6 ? '#e86848' : '#f2ae3d';
        }
      }
      ctx.fillStyle = col;
      ctx.fillRect(x + pad + i * (segW + gap), segY, segW, 8);
    }
  }
}

// Green status lamp indicator (WHEELS / WING / TAIL)
function drawStatusLamp(ctx, cx, cy, label, status) {
  const color = status === 'ok' ? '#3be268' : status === 'warn' ? '#f6ba42' : '#ef5648';
  const glow = status === 'ok' ? 'rgba(59, 226, 104, 0.35)' : status === 'warn' ? 'rgba(246, 186, 66, 0.35)' : 'rgba(239, 86, 72, 0.38)';

  // Recessed socket
  ctx.fillStyle = '#0d1118';
  ctx.beginPath();
  ctx.arc(cx, cy, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#30394a';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Subtle LED halo
  const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 12);
  g.addColorStop(0, color);
  g.addColorStop(0.65, glow);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();

  // Lamp core
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 2, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#b4c2d6';
  ctx.font = `700 9px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, cx, cy + 18);
}

// Circular topographic minimap in bottom-right corner
function drawMinimap(ctx, state, cx, cy, r) {
  const p = state.plane;
  const leg = state.leg;
  const rw = leg.runway;
  const range = 1650; // world meters visible to edge

  ctx.save();

  // Outer brass-slate ring bezel
  ctx.fillStyle = '#151b26';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8e7e56';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Clip circle map area
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  // Valley topographic base color
  ctx.fillStyle = '#3e625a';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // World-to-minimap transform (North up, centered between player & runway)
  const mapCx = p.x * 0.65 + rw.x * 0.35;
  const mapCz = p.z * 0.65 + rw.z * 0.35;
  const toMap = (wx, wz) => ({
    x: cx + ((wx - mapCx) / range) * r,
    y: cy - ((wz - mapCz) / range) * r,
  });

  // Highland contour tint
  ctx.fillStyle = '#5c7c54';
  const valleyC = toMap(rw.x + 120, rw.z - 120);
  ctx.beginPath();
  ctx.ellipse(valleyC.x, valleyC.y, r * 0.72, r * 1.1, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Winding turquoise river ribbon
  ctx.strokeStyle = '#5cc6d8';
  ctx.lineWidth = 11;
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

  // Thin river highlight
  ctx.strokeStyle = '#92e2ee';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Dashed postal route line from player -> remaining rings -> runway
  ctx.strokeStyle = 'rgba(255, 224, 118, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  const pp = toMap(p.x, p.z);
  ctx.moveTo(pp.x, pp.y);
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const rp = toMap(ring.x, ring.z);
    ctx.lineTo(rp.x, rp.y);
  }
  const rwp = toMap(rw.x, rw.z);
  ctx.lineTo(rwp.x, rwp.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Runway strip rectangle
  ctx.save();
  ctx.translate(rwp.x, rwp.y);
  ctx.rotate(rw.yaw);
  const rwLenPx = Math.max(16, (rw.length / range) * r);
  ctx.fillStyle = '#1e2430';
  ctx.fillRect(-3.5, -rwLenPx * 0.5, 7, rwLenPx);
  ctx.strokeStyle = '#f2f4f8';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -rwLenPx * 0.42);
  ctx.lineTo(0, rwLenPx * 0.42);
  ctx.stroke();
  ctx.restore();

  // Remaining golden rings on minimap
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const rp = toMap(ring.x, ring.z);
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rp.x, rp.y, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Destination code label (offset right of runway so it never touches the river)
  ctx.fillStyle = 'rgba(13, 22, 30, 0.75)';
  ctx.font = `700 9px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(leg.code, rwp.x + 11, rwp.y - 5);
  ctx.fillStyle = '#f2faf2';
  ctx.fillText(leg.code, rwp.x + 10, rwp.y - 6);

  // Player aircraft heading arrow
  ctx.save();
  ctx.translate(pp.x, pp.y);
  ctx.rotate(p.yaw);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#111824';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  ctx.restore(); // end clip

  // Subtle compass tick marks & "N" pill at top
  ctx.fillStyle = '#1b2330';
  ctx.beginPath();
  ctx.roundRect(cx - 11, cy - r - 11, 22, 16, 4);
  ctx.fill();
  ctx.strokeStyle = '#8e7e56';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#f8f0d8';
  ctx.font = `700 10px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', cx, cy - r - 3);

  ctx.restore();
}

// Complete bottom matte-black cockpit instrument console
function drawBottomConsole(ctx, state, width, height) {
  const p = state.plane;
  const panelH = 104;
  const topY = height - panelH;

  // Beveled dark charcoal console hull
  const grad = ctx.createLinearGradient(0, topY - 12, 0, height);
  grad.addColorStop(0, '#1e2430');
  grad.addColorStop(0.22, '#141821');
  grad.addColorStop(1, '#0c0f15');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, topY - 14);
  ctx.lineTo(298, topY - 14);
  ctx.lineTo(318, topY + 2);
  ctx.lineTo(width - 210, topY + 2);
  ctx.lineTo(width - 184, topY + 26);
  ctx.lineTo(width, topY + 26);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();

  // Crisp top bezel highlight
  ctx.strokeStyle = 'rgba(150, 174, 206, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, topY - 14);
  ctx.lineTo(298, topY - 14);
  ctx.lineTo(318, topY + 2);
  ctx.lineTo(width - 210, topY + 2);
  ctx.stroke();

  // Left: 3 analog round dials (Airspeed, Altitude, Attitude Horizon)
  const spdKmh = Math.round(p.speed * 3.6);
  const altM = Math.max(0, Math.round(p.y));
  const hdg = ((Math.round((p.yaw * 180) / Math.PI) % 360) + 360) % 360;

  drawAnalogDial(ctx, 56, height - 56, 39, 'AIRSPEED', 'x100 KM/H', spdKmh / 240, 12);
  drawAnalogDial(ctx, 148, height - 56, 39, 'ALTITUDE', 'M', (altM % 500) / 500, 10, altM / 1000);
  drawAttitudeDial(ctx, 240, height - 56, 41, p.pitch, p.roll);

  // Center: 5 crisp digital telemetry bays
  const bayY = topY + 12;
  const bayH = 82;
  drawDigitalBay(ctx, 326, bayY, 108, bayH, 'SPD', String(spdKmh), 'KM/H');
  drawDigitalBay(ctx, 442, bayY, 104, bayH, 'ALT', String(altM), 'M');
  drawDigitalBay(ctx, 554, bayY, 104, bayH, 'HDG', `${String(hdg).padStart(3, '0')}°`, '');
  drawDigitalBay(ctx, 666, bayY, 118, bayH, 'FUEL', p.fuel.toFixed(1), 'L', {
    kind: 'fuel',
    ratio: p.fuel / p.fuelMax,
  });
  drawDigitalBay(ctx, 792, bayY, 118, bayH, 'THROTTLE', `${Math.round(p.throttle * 100)}%`, '', {
    kind: 'throttle',
    ratio: p.throttle,
  });

  // Status lamps bay: WHEELS, WING, TAIL
  ctx.fillStyle = '#121822';
  ctx.beginPath();
  ctx.roundRect(920, bayY, 174, bayH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(130, 152, 184, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  drawStatusLamp(ctx, 954, bayY + 34, 'WHEELS', p.gearOk ? 'ok' : 'err');
  drawStatusLamp(ctx, 1008, bayY + 34, 'WING', !p.wingOk ? 'err' : p.stallWarning ? 'warn' : 'ok');
  drawStatusLamp(ctx, 1062, bayY + 34, 'TAIL', p.tailOk ? 'ok' : 'err');

  // Far right: circular topographic minimap
  drawMinimap(ctx, state, width - 92, height - 88, 72);
}

// Compact quiet keycap controls legend (clears cockpit A-pillar & center compass strut)
function drawControlsHint(ctx, state) {
  if (state.mode !== 'playing') return;
  const isCockpit = state.cameraMode === 'cockpit';
  const x = isCockpit ? 156 : 16;
  const y = 66;
  const viewTag = isCockpit ? 'COCKPIT' : 'CHASE';
  const flapTag = state.plane.flaps ? 'FLAPS ON' : 'FLAPS OFF';
  const text = isCockpit
    ? `W/S Pitch · A/D Bank · Shift/Ctrl Thr · C ${viewTag} · G ${flapTag}`
    : `W/S Pitch  ·  A/D Bank  ·  Shift/Ctrl Throttle  ·  C View (${viewTag})  ·  G ${flapTag}`;

  ctx.font = `600 11px ${FONT_MONO}`;
  const tw = ctx.measureText(text).width;
  ctx.fillStyle = 'rgba(13, 21, 38, 0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, tw + 20, 24, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 198, 232, 0.2)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#dce6f6';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + 10, y + 12);
}

// Transient status banner (ring cleared, stall alert, camera switch)
function drawTransientBanner(ctx, state, width) {
  let msg = '';
  let isWarn = false;
  if (state.plane.stallWarning && state.mode === 'playing') {
    msg = 'LOW AIRSPEED — INCREASE THROTTLE OR LOWER NOSE';
    isWarn = true;
  } else if (state.bannerTimer > 0 && state.bannerText) {
    msg = state.bannerText;
  }
  if (!msg) return;

  ctx.font = `700 13px ${FONT_MONO}`;
  const tw = ctx.measureText(msg).width;
  const bw = tw + 32;
  const bx = (width - bw) * 0.5;
  const by = 66;

  ctx.fillStyle = isWarn ? 'rgba(168, 38, 30, 0.88)' : 'rgba(16, 26, 46, 0.84)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 30, 8);
  ctx.fill();
  ctx.strokeStyle = isWarn ? '#ff9886' : '#f2c458';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = isWarn ? '#fff2ee' : '#ffebb0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, width * 0.5, by + 15);
}

// Live Title Screen overlay — sits in calm upper sky above the cruising bush plane
function drawTitleOverlay(ctx, state, width, height) {
  const cx = width * 0.5;

  // Quiet translucent navy band behind headline only (leaves the entire dawn valley & plane bright & alive!)
  const cardW = 540;
  const cardH = 228;
  const cardX = cx - cardW * 0.5;
  const cardY = 82;

  ctx.fillStyle = 'rgba(13, 21, 38, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Mountain crest icon centered above wordmark
  drawMountainEmblem(ctx, cx - 22, cardY + 18);

  // Title wordmark
  ctx.fillStyle = '#f8cb58';
  ctx.font = `700 52px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('DAWNPOST', cx, cardY + 50);

  // Plain, specific subtitle
  ctx.fillStyle = '#dce6f6';
  ctx.font = `500 15px ${FONT_UI}`;
  ctx.fillText('Alpine mail runs across dawn valleys — thread golden rings and land on strip', cx, cardY + 112);

  // 3 selectable route leg chips
  const chipW = 152;
  const chipGap = 12;
  const startX = cx - (chipW * 3 + chipGap * 2) * 0.5;
  const chipY = cardY + 144;
  for (let i = 0; i < LEGS.length; i++) {
    const active = i === state.legIndex;
    const x = startX + i * (chipW + chipGap);
    ctx.fillStyle = active ? 'rgba(248, 200, 82, 0.22)' : 'rgba(255, 255, 255, 0.06)';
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
    ctx.fillText(`${i + 1}. ${LEGS[i].code}`, x + chipW * 0.5, chipY + 14);
  }

  // Primary CTA button (Enter to Fly)
  const btnW = 248;
  const btnH = 40;
  const btnX = cx - btnW * 0.5;
  const btnY = cardY + 182;

  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(btnX, btnY, btnW, btnH, 10);
  ctx.fill();

  ctx.fillStyle = '#121826';
  ctx.font = `700 15px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRESS ENTER TO LAUNCH', cx, btnY + btnH * 0.5);

  // Quiet controls bar tucked neatly below the title card (keeps lower dawn valley & plane 100% clear)
  const tip = 'Keys 1-3 Select Route  ·  W/S Pitch  ·  A/D Bank  ·  Shift/Ctrl Throttle  ·  C Cockpit View';
  ctx.font = `600 11px ${FONT_MONO}`;
  const tw = ctx.measureText(tip).width;
  const tipY = cardY + cardH + 12;
  ctx.fillStyle = 'rgba(13, 21, 38, 0.72)';
  ctx.beginPath();
  ctx.roundRect(cx - tw * 0.5 - 14, tipY, tw + 28, 24, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180, 200, 232, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#d8e4f6';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tip, cx, tipY + 12);
  void height;
}

// Star vector polygon for debrief rating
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

// Landing Debrief Results Card
function drawDebriefOverlay(ctx, state, width, height) {
  const d = state.debrief;
  if (!d) return;

  const cx = width * 0.5;
  const cardW = 540;
  const cardH = 356;
  const x = cx - cardW * 0.5;
  const y = 64;

  // Crisp matte-navy dispatch debrief card (leaves landed plane visible below/behind)
  ctx.fillStyle = 'rgba(13, 20, 36, 0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Header strip
  ctx.fillStyle = '#4ad47a';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('MAIL DELIVERED — DISPATCH CONFIRMED', cx, y + 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 28px ${FONT_UI}`;
  ctx.fillText(d.legName, cx, y + 40);

  // 3 Stars
  for (let i = 0; i < 3; i++) {
    drawStar(ctx, cx + (i - 1) * 52, y + 98, 20, i < d.stars);
  }

  // Touchdown rating pill
  ctx.fillStyle = 'rgba(248, 200, 82, 0.16)';
  ctx.beginPath();
  ctx.roundRect(cx - 104, y + 128, 208, 28, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(248, 200, 82, 0.48)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#ffe594';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(d.grade, cx, y + 142);

  // 2x3 structured telemetry stat grid
  const stats = [
    { label: 'Touchdown Rate', val: `${d.sinkRate.toFixed(1)} m/s` },
    { label: 'Touchdown Speed', val: `${d.touchdownKmh} km/h` },
    { label: 'Centerline Offset', val: `${d.centerOffset.toFixed(1)} m` },
    { label: 'Golden Rings', val: `${d.ringsHit} / ${d.ringsTotal}` },
    { label: 'Fuel Remaining', val: `${d.fuelLeft.toFixed(1)} L` },
    { label: 'Postal Score', val: String(d.score) },
  ];

  const colW = 152;
  const rowH = 58;
  const gapX = 14;
  const gapY = 12;
  const gridX = cx - (colW * 3 + gapX * 2) * 0.5;
  const gridY = y + 174;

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
    ctx.fillText(stats[i].label, bx + 12, by + 10);

    ctx.fillStyle = i === 5 ? '#f8cb58' : '#f4f8ff';
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.textBaseline = 'bottom';
    ctx.fillText(stats[i].val, bx + 12, by + rowH - 10);
  }

  // Primary & Secondary actions
  const btnY = y + 302;
  const nextLabel = state.legIndex < LEGS.length - 1 ? 'ENTER — NEXT MAIL LEG' : 'ENTER — NEW DAWN TOUR';
  ctx.fillStyle = '#f2be42';
  ctx.beginPath();
  ctx.roundRect(cx - 216, btnY, 224, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#121826';
  ctx.font = `700 13px ${FONT_UI}`;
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

  void height;
}

function drawCrashedOrPaused(ctx, state, width, height) {
  if (state.mode !== 'crashed' && state.mode !== 'paused') return;
  const cx = width * 0.5;
  const cy = height * 0.44;
  ctx.fillStyle = 'rgba(12, 18, 32, 0.86)';
  ctx.beginPath();
  ctx.roundRect(cx - 220, cy - 72, 440, 144, 14);
  ctx.fill();
  ctx.strokeStyle = state.mode === 'crashed' ? '#e86852' : '#f2be42';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 24px ${FONT_UI}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.mode === 'crashed' ? 'AIRCRAFT DOWN' : 'FLIGHT PAUSED', cx, cy - 26);

  ctx.fillStyle = '#c4d2e6';
  ctx.font = `500 14px ${FONT_UI}`;
  ctx.fillText(
    state.mode === 'crashed'
      ? state.bannerText || 'Touch down smoothly on the asphalt strip'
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
  drawWaypointPill(ctx, cam, state, width, height);
  drawControlsHint(ctx, state);
  drawTransientBanner(ctx, state, width);
  drawBottomConsole(ctx, state, width, height);

  if (state.mode === 'title') {
    drawTitleOverlay(ctx, state, width, height);
  } else if (state.mode === 'debrief') {
    drawDebriefOverlay(ctx, state, width, height);
  } else if (state.mode === 'crashed' || state.mode === 'paused') {
    drawCrashedOrPaused(ctx, state, width, height);
  }

  // Expose active target for debug/telemetry if needed
  void getActiveTarget;
}
