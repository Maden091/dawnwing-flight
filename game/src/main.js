// Dawnwing DOM & input bootstrap

import { SoundEngine } from './audio.js';
import { FlightGame } from './game.js';

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const scoreEl = document.getElementById('hud-score');
const comboEl = document.getElementById('hud-combo');
const bestEl = document.getElementById('hud-best');
const dashFillEl = document.getElementById('hud-dash-fill');
const hullEl = document.getElementById('hud-hull');
const eventBannerEl = document.getElementById('event-banner');
const eventDotEl = document.getElementById('event-dot');
const eventNameEl = document.getElementById('event-name');
const eventSubEl = document.getElementById('event-sub');
const controlsHintEl = document.getElementById('controls-hint');

const titleOverlay = document.getElementById('title-overlay');
const titleBestEl = document.getElementById('title-best');
const btnStart = document.getElementById('btn-start');

const gameoverOverlay = document.getElementById('gameover-overlay');
const goScoreEl = document.getElementById('go-score');
const goBestEl = document.getElementById('go-best');
const goComboEl = document.getElementById('go-combo');
const goRingsEl = document.getElementById('go-rings');
const btnRestart = document.getElementById('btn-restart');

const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

// Parse optional deterministic screenshot query (?shot=title|play|storm)
const params = new URLSearchParams(window.location.search);
const rawShot = params.get('shot');
const shotMode = ['title', 'play', 'storm'].includes(rawShot) ? rawShot : null;

const sound = new SoundEngine();

function formatNumber(n) {
  return Number(n).toLocaleString('en-US');
}

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(LOGICAL_W * dpr);
  canvas.height = Math.round(LOGICAL_H * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

function toLogicalCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * LOGICAL_W,
    y: ((clientY - rect.top) / rect.height) * LOGICAL_H
  };
}

const game = new FlightGame(
  canvas,
  sound,
  {
    onStateChange(nextState) {
      titleOverlay.classList.toggle('hidden', nextState !== 'title');
      gameoverOverlay.classList.toggle('hidden', nextState !== 'gameover');
      hudEl.classList.toggle('hidden', nextState === 'title');
      controlsHintEl.classList.toggle('hidden', nextState !== 'playing');
    },

    onHudUpdate(data) {
      scoreEl.textContent = formatNumber(data.score);
      comboEl.textContent = `x${data.combo}`;
      bestEl.textContent = formatNumber(data.best);
      titleBestEl.textContent = `Best ${formatNumber(data.best)}`;

      dashFillEl.style.width = `${Math.round(data.dashCharge * 100)}%`;
      dashFillEl.classList.toggle('recharging', !data.dashReady);

      const pips = hullEl.querySelectorAll('.hull-pip');
      pips.forEach((pip, idx) => {
        pip.classList.toggle('active', idx < data.hull);
      });
    },

    onEventChange(ev, visible) {
      eventDotEl.style.background = ev.dot;
      eventNameEl.textContent = ev.name;
      eventSubEl.textContent = ev.sub;
      eventBannerEl.classList.toggle('hidden', !visible);
    },

    onGameOver(summary) {
      goScoreEl.textContent = formatNumber(summary.score);
      goBestEl.textContent = formatNumber(summary.best);
      goComboEl.textContent = `x${summary.maxCombo}`;
      goRingsEl.textContent = formatNumber(summary.rings);
      gameoverOverlay.classList.remove('hidden');
      controlsHintEl.classList.add('hidden');
    }
  },
  shotMode
);

// UI buttons
btnStart.addEventListener('click', (e) => {
  e.stopPropagation();
  game.startGame();
});

btnRestart.addEventListener('click', (e) => {
  e.stopPropagation();
  game.startGame();
});

btnMute.addEventListener('click', (e) => {
  e.stopPropagation();
  sound.unlock();
  const muted = sound.toggleMute();
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});

// Pointer steering + click/tap to start or dash
canvas.addEventListener('pointermove', (e) => {
  if (game.state !== 'playing') return;
  const pt = toLogicalCoords(e.clientX, e.clientY);
  game.setPointer(pt.x, pt.y);
});

canvas.addEventListener('pointerdown', (e) => {
  sound.unlock();
  if (game.state === 'title') {
    game.startGame();
    return;
  }
  if (game.state === 'playing') {
    const pt = toLogicalCoords(e.clientX, e.clientY);
    game.setPointer(pt.x, pt.y);
    game.triggerDash();
  }
});

// Keyboard steering, dash, restart, mute
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  sound.unlock();

  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    iconSoundOn.classList.toggle('hidden', muted);
    iconSoundOff.classList.toggle('hidden', !muted);
    return;
  }

  if (game.state === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
    game.startGame();
    return;
  }

  if (game.state === 'gameover' && (e.code === 'KeyR' || e.code === 'Space' || e.code === 'Enter')) {
    game.startGame();
    return;
  }

  if (game.state === 'playing') {
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      game.triggerDash();
    } else {
      game.setKey(e.code, true);
    }
  }
});

window.addEventListener('keyup', (e) => {
  game.setKey(e.code, false);
});

// Main animation loop
let lastTs = performance.now();

function frame(now) {
  const dt = (now - lastTs) / 1000;
  lastTs = now;
  game.update(dt);
  game.render();
  requestAnimationFrame(frame);
}

// Render first frame synchronously so headless captures never see a blank frame
game.render();
requestAnimationFrame(frame);
