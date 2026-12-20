// DAWNPOST v4 browser entrypoint: configures a 2x-capped HiDPI antialiased 1280x720 canvas,
// maps keyboard & pointer inputs (including route choice keys 1/2, clickable route card,
// and cockpit yoke toggle C), unlocks Web Audio, and drives the simulation loop.

import { createGameState, resetLeg, selectRoute, stepGame, toggleCamera, renderFrame } from './engine.js';
import { ROUTE_CARD_BOUNDS } from './hud.js';
import { LEGS } from './world.js';
import { createAudio } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 720;

const stageCanvas = document.getElementById('game-canvas');
const drawCtx = stageCanvas.getContext('2d', { alpha: false });
const simState = createGameState(1, 'title');
const soundEngine = createAudio();

window.__DAWNPOST__ = {
  state: simState,
  resetLeg,
  selectRoute,
  stepGame,
  toggleCamera,
  render: () => renderFrame(drawCtx, simState, VIEW_W, VIEW_H),
};

function syncHiDpiSurface() {
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  stageCanvas.width = Math.round(VIEW_W * scale);
  stageCanvas.height = Math.round(VIEW_H * scale);
  drawCtx.setTransform(scale, 0, 0, scale, 0, 0);
  drawCtx.imageSmoothingEnabled = true;
  drawCtx.imageSmoothingQuality = 'high';
}

syncHiDpiSurface();
window.addEventListener('resize', syncHiDpiSurface);

const FLIGHT_KEY_BINDINGS = {
  KeyW: 'pitchDown',
  ArrowUp: 'pitchDown',
  KeyS: 'pitchUp',
  ArrowDown: 'pitchUp',
  KeyA: 'rollLeft',
  ArrowLeft: 'rollLeft',
  KeyD: 'rollRight',
  ArrowRight: 'rollRight',
  KeyQ: 'yawLeft',
  KeyE: 'yawRight',
  ShiftLeft: 'throttleUp',
  ShiftRight: 'throttleUp',
  KeyR: 'throttleUp',
  ControlLeft: 'throttleDown',
  ControlRight: 'throttleDown',
  KeyF: 'throttleDown',
  KeyB: 'brakes',
};

function applyHoldKey(code, pressed) {
  const axis = FLIGHT_KEY_BINDINGS[code];
  if (axis) simState.input[axis] = pressed;
}

window.addEventListener('keydown', (evt) => {
  soundEngine.unlock();
  if (evt.code === 'Space' || evt.code === 'Tab' || evt.code.startsWith('Arrow')) {
    evt.preventDefault();
  }

  if (evt.code === 'Enter') {
    if (simState.mode === 'title' || simState.mode === 'crashed') {
      resetLeg(simState, simState.legIndex, 'playing');
      return;
    }
    if (simState.mode === 'debrief') {
      resetLeg(simState, (simState.legIndex + 1) % LEGS.length, 'playing');
      return;
    }
  }

  if (evt.code === 'Space' && (simState.mode === 'debrief' || simState.mode === 'crashed' || simState.mode === 'paused')) {
    resetLeg(simState, simState.legIndex, 'playing');
    return;
  }

  if (simState.mode === 'title') {
    if (evt.code === 'Digit1') resetLeg(simState, 0, 'title');
    if (evt.code === 'Digit2') resetLeg(simState, 1, 'title');
    if (evt.code === 'Digit3') resetLeg(simState, 2, 'title');
    return;
  }

  if (simState.mode === 'playing' && !evt.repeat) {
    if (evt.code === 'Digit1') {
      selectRoute(simState, 0);
      return;
    }
    if (evt.code === 'Digit2') {
      selectRoute(simState, 1);
      return;
    }
    if (evt.code === 'Tab') {
      simState.routeDecisionOpen = !simState.routeDecisionOpen;
      return;
    }
  }

  if (evt.code === 'KeyC' && !evt.repeat) {
    toggleCamera(simState);
    return;
  }

  if (evt.code === 'KeyG' && !evt.repeat && simState.mode === 'playing') {
    simState.plane.flaps = !simState.plane.flaps;
    simState.bannerText = simState.plane.flaps ? 'LANDING FLAPS DEPLOYED' : 'FLAPS RETRACTED';
    simState.bannerTimer = 1.5;
    return;
  }

  if (evt.code === 'KeyP' && !evt.repeat && (simState.mode === 'playing' || simState.mode === 'paused')) {
    simState.mode = simState.mode === 'playing' ? 'paused' : 'playing';
    return;
  }

  if (evt.code === 'KeyM' && !evt.repeat) {
    const isMuted = soundEngine.toggleMute();
    simState.bannerText = isMuted ? 'AUDIO MUTED' : 'AUDIO ENABLED';
    simState.bannerTimer = 1.2;
    return;
  }

  applyHoldKey(evt.code, true);
});

window.addEventListener('keyup', (evt) => applyHoldKey(evt.code, false));

function pointerToLogical(evt) {
  const box = stageCanvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - box.left) / box.width) * VIEW_W,
    y: ((evt.clientY - box.top) / box.height) * VIEW_H,
  };
}

let yokeDragActive = false;

stageCanvas.addEventListener('pointerdown', (evt) => {
  soundEngine.unlock();
  const pos = pointerToLogical(evt);

  // Top-right pause icon
  if (pos.y >= 12 && pos.y <= 58 && pos.x >= VIEW_W - 60 && (simState.mode === 'playing' || simState.mode === 'paused')) {
    simState.mode = simState.mode === 'playing' ? 'paused' : 'playing';
    return;
  }

  if (simState.mode === 'title') {
    const rowTop = 224;
    if (pos.y >= rowTop && pos.y <= rowTop + 30) {
      const chipW = 158;
      const gap = 12;
      const startX = VIEW_W * 0.5 - (chipW * 3 + gap * 2) * 0.5;
      for (let i = 0; i < LEGS.length; i++) {
        const cx = startX + i * (chipW + gap);
        if (pos.x >= cx && pos.x <= cx + chipW) {
          resetLeg(simState, i, 'title');
          return;
        }
      }
    }
    resetLeg(simState, simState.legIndex, 'playing');
    return;
  }

  if (simState.mode === 'debrief') {
    const nextLeg = pos.x < VIEW_W * 0.5 + 16 ? (simState.legIndex + 1) % LEGS.length : simState.legIndex;
    resetLeg(simState, nextLeg, 'playing');
    return;
  }

  if (simState.mode === 'crashed') {
    resetLeg(simState, simState.legIndex, 'playing');
    return;
  }

  // Interactive click hit-boxes for the Route Decision Card options
  if (simState.mode === 'playing' && simState.cameraMode === 'chase' && simState.routeDecisionOpen) {
    const card = ROUTE_CARD_BOUNDS;
    if (pos.x >= card.x + 10 && pos.x <= card.x + card.w - 10) {
      if (pos.y >= card.opt1Y && pos.y <= card.opt1Y + card.optH) {
        selectRoute(simState, 0);
        return;
      }
      if (pos.y >= card.opt2Y && pos.y <= card.opt2Y + card.optH) {
        selectRoute(simState, 1);
        return;
      }
    }
  }

  if (simState.mode === 'playing') {
    yokeDragActive = true;
    simState.input.mouseActive = true;
    simState.input.mouseX = (pos.x / VIEW_W - 0.5) * 2;
    simState.input.mouseY = (pos.y / VIEW_H - 0.5) * 2;
  }
});

window.addEventListener('pointermove', (evt) => {
  if (!yokeDragActive || simState.mode !== 'playing') return;
  const pos = pointerToLogical(evt);
  simState.input.mouseX = (pos.x / VIEW_W - 0.5) * 2;
  simState.input.mouseY = (pos.y / VIEW_H - 0.5) * 2;
});

window.addEventListener('pointerup', () => {
  yokeDragActive = false;
  simState.input.mouseActive = false;
  simState.input.mouseX = 0;
  simState.input.mouseY = 0;
});

let prevFrameMs = performance.now();
function tick(nowMs) {
  if (!window.__DAWNPOST_FROZEN__) {
    const delta = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) / 1000));
    prevFrameMs = nowMs;
    stepGame(simState, delta);
    soundEngine.update(simState);
    renderFrame(drawCtx, simState, VIEW_W, VIEW_H);
  }
  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
