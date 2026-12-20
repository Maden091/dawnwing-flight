// Browser bootstrap for DAWNPOST v4: HiDPI antialiased 1280x720 canvas (devicePixelRatio cap 2),
// keyboard & mouse flight controls, interactive Route Decision Card (press 1 or 2 or click),
// cockpit yoke toggle (C), Web Audio unlock, and fixed-step requestAnimationFrame loop.

import { createGameState, resetLeg, selectRoute, stepGame, toggleCamera, renderFrame } from './engine.js';
import { ROUTE_CARD_BOUNDS } from './hud.js';
import { LEGS } from './world.js';
import { createAudio } from './audio.js';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const state = createGameState(1, 'title');
const audio = createAudio();

// Expose clean hook for deterministic browser screenshot capture without affecting normal play
window.__DAWNPOST__ = { state, resetLeg, selectRoute, stepGame, toggleCamera, render: () => renderFrame(ctx, state, LOGICAL_W, LOGICAL_H) };

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(LOGICAL_W * dpr);
  canvas.height = Math.round(LOGICAL_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function setKey(code, down) {
  const inp = state.input;
  if (code === 'KeyW' || code === 'ArrowUp') inp.pitchDown = down;
  if (code === 'KeyS' || code === 'ArrowDown') inp.pitchUp = down;
  if (code === 'KeyA' || code === 'ArrowLeft') inp.rollLeft = down;
  if (code === 'KeyD' || code === 'ArrowRight') inp.rollRight = down;
  if (code === 'KeyQ') inp.yawLeft = down;
  if (code === 'KeyE') inp.yawRight = down;
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyR') inp.throttleUp = down;
  if (code === 'ControlLeft' || code === 'ControlRight' || code === 'KeyF') inp.throttleDown = down;
  if (code === 'KeyB') inp.brakes = down;
}

window.addEventListener('keydown', (e) => {
  audio.unlock();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
    e.preventDefault();
  }

  if (e.code === 'Enter') {
    if (state.mode === 'title') {
      resetLeg(state, state.legIndex, 'playing');
      return;
    }
    if (state.mode === 'debrief') {
      const nextIdx = (state.legIndex + 1) % LEGS.length;
      resetLeg(state, nextIdx, 'playing');
      return;
    }
    if (state.mode === 'crashed') {
      resetLeg(state, state.legIndex, 'playing');
      return;
    }
  }

  if (e.code === 'Space') {
    if (state.mode === 'debrief' || state.mode === 'crashed' || state.mode === 'paused') {
      resetLeg(state, state.legIndex, 'playing');
      return;
    }
  }

  if (state.mode === 'title') {
    if (e.code === 'Digit1') resetLeg(state, 0, 'title');
    if (e.code === 'Digit2') resetLeg(state, 1, 'title');
    if (e.code === 'Digit3') resetLeg(state, 2, 'title');
    return;
  }

  // Interactive route choice while flying: press 1 (Kelda Strip +6L safe) or 2 (The Light +9L risky)
  if (state.mode === 'playing' && !e.repeat) {
    if (e.code === 'Digit1') {
      selectRoute(state, 0);
      return;
    }
    if (e.code === 'Digit2') {
      selectRoute(state, 1);
      return;
    }
    if (e.code === 'Tab') {
      state.routeDecisionOpen = !state.routeDecisionOpen;
      return;
    }
  }

  if (e.code === 'KeyC' && !e.repeat) {
    toggleCamera(state);
    return;
  }

  if (e.code === 'KeyG' && !e.repeat && state.mode === 'playing') {
    state.plane.flaps = !state.plane.flaps;
    state.bannerText = state.plane.flaps ? 'LANDING FLAPS DEPLOYED' : 'FLAPS RETRACTED';
    state.bannerTimer = 1.5;
    return;
  }

  if (e.code === 'KeyP' && !e.repeat && (state.mode === 'playing' || state.mode === 'paused')) {
    state.mode = state.mode === 'playing' ? 'paused' : 'playing';
    return;
  }

  if (e.code === 'KeyM' && !e.repeat) {
    const muted = audio.toggleMute();
    state.bannerText = muted ? 'AUDIO MUTED' : 'AUDIO ENABLED';
    state.bannerTimer = 1.2;
    return;
  }

  setKey(e.code, true);
});

window.addEventListener('keyup', (e) => {
  setKey(e.code, false);
});

function canvasCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * LOGICAL_W,
    y: ((e.clientY - rect.top) / rect.height) * LOGICAL_H,
  };
}

let draggingYoke = false;

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const pt = canvasCoords(e);

  // Top-right pause button click
  if (pt.y >= 12 && pt.y <= 58 && pt.x >= LOGICAL_W - 60 && (state.mode === 'playing' || state.mode === 'paused')) {
    state.mode = state.mode === 'playing' ? 'paused' : 'playing';
    return;
  }

  if (state.mode === 'title') {
    const chipY = 82 + 142;
    if (pt.y >= chipY && pt.y <= chipY + 30) {
      const chipW = 158;
      const chipGap = 12;
      const startX = LOGICAL_W * 0.5 - (chipW * 3 + chipGap * 2) * 0.5;
      for (let i = 0; i < LEGS.length; i++) {
        const x = startX + i * (chipW + chipGap);
        if (pt.x >= x && pt.x <= x + chipW) {
          resetLeg(state, i, 'title');
          return;
        }
      }
    }
    resetLeg(state, state.legIndex, 'playing');
    return;
  }

  if (state.mode === 'debrief') {
    if (pt.x < LOGICAL_W * 0.5 + 16) {
      resetLeg(state, (state.legIndex + 1) % LEGS.length, 'playing');
    } else {
      resetLeg(state, state.legIndex, 'playing');
    }
    return;
  }

  if (state.mode === 'crashed') {
    resetLeg(state, state.legIndex, 'playing');
    return;
  }

  // Clickable Route Decision Card options (1 Kelda Strip / 2 The Light)
  if (state.mode === 'playing' && state.cameraMode === 'chase' && state.routeDecisionOpen) {
    const rc = ROUTE_CARD_BOUNDS;
    if (pt.x >= rc.x + 10 && pt.x <= rc.x + rc.w - 10) {
      if (pt.y >= rc.opt1Y && pt.y <= rc.opt1Y + rc.optH) {
        selectRoute(state, 0);
        return;
      }
      if (pt.y >= rc.opt2Y && pt.y <= rc.opt2Y + rc.optH) {
        selectRoute(state, 1);
        return;
      }
    }
  }

  if (state.mode === 'playing') {
    draggingYoke = true;
    state.input.mouseActive = true;
    state.input.mouseX = (pt.x / LOGICAL_W - 0.5) * 2;
    state.input.mouseY = (pt.y / LOGICAL_H - 0.5) * 2;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!draggingYoke || state.mode !== 'playing') return;
  const pt = canvasCoords(e);
  state.input.mouseX = (pt.x / LOGICAL_W - 0.5) * 2;
  state.input.mouseY = (pt.y / LOGICAL_H - 0.5) * 2;
});

window.addEventListener('pointerup', () => {
  draggingYoke = false;
  state.input.mouseActive = false;
  state.input.mouseX = 0;
  state.input.mouseY = 0;
});

let lastTs = performance.now();
function loop(ts) {
  if (!window.__DAWNPOST_FROZEN__) {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;
    stepGame(state, dt);
    audio.update(state);
    renderFrame(ctx, state, LOGICAL_W, LOGICAL_H);
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
