import { SoundEngine } from './audio.js';
import { WorldRenderer } from './renderer.js';
import { StormpostGame } from './game.js';

const canvas = document.getElementById('game-canvas');
const stage = document.getElementById('stage');

const hudEls = {
  route: document.getElementById('hud-route'),
  hearts: Array.from(document.querySelectorAll('#hud-hull .heart')),
  dashFill: document.getElementById('hud-dash-fill'),
  parcels: document.getElementById('hud-parcels'),
  distance: document.getElementById('hud-distance'),
  stormGap: document.getElementById('hud-storm-gap'),
  stormBar: document.getElementById('hud-storm-bar'),
  planePip: document.getElementById('hud-plane-pip'),
  score: document.getElementById('hud-score'),
  combo: document.getElementById('hud-combo'),
  banner: document.getElementById('phase-banner'),
  bannerTitle: document.getElementById('phase-title'),
  bannerSub: document.getElementById('phase-sub'),
  hint: document.getElementById('controls-hint'),
  overlay: document.getElementById('overlay-card'),
  overlayBadge: document.getElementById('overlay-badge'),
  overlayHeading: document.getElementById('overlay-heading'),
  overlaySummary: document.getElementById('overlay-summary'),
  endParcels: document.getElementById('end-parcels'),
  endDistance: document.getElementById('end-distance'),
  endCombo: document.getElementById('end-combo'),
  endScore: document.getElementById('end-score'),
  btnContinue: document.getElementById('btn-continue'),
  btnRetry: document.getElementById('btn-retry'),
  btnMute: document.getElementById('btn-mute'),
  btnRestart: document.getElementById('btn-restart'),
  iconSoundOn: document.querySelector('#btn-mute .icon-sound-on'),
  iconSoundOff: document.querySelector('#btn-mute .icon-sound-off'),
};

const sound = new SoundEngine();
const renderer = new WorldRenderer(canvas);

function syncHud(h) {
  hudEls.route.textContent = `Route ${h.route}`;
  hudEls.hearts.forEach((el, idx) => {
    const full = idx < h.hull;
    el.classList.toggle('is-full', full);
    el.classList.toggle('is-empty', !full);
  });

  hudEls.dashFill.style.width = `${Math.round(h.dashCharge * 100)}%`;
  hudEls.parcels.textContent = `${h.deliveries}/${h.parcelGoal}`;
  hudEls.distance.textContent = `${h.distance.toLocaleString('en-US')} m`;
  hudEls.stormGap.textContent = `${h.stormGapMeters} m`;
  hudEls.stormGap.classList.toggle('is-danger', h.stormGapMeters < 65);

  hudEls.stormBar.style.width = `${Math.round(h.stormFrac * 100)}%`;
  const pipPct = Math.max(Math.round(h.stormFrac * 100) + 6, Math.round(h.planeFrac * 94));
  hudEls.planePip.style.left = `${Math.min(95, pipPct)}%`;

  hudEls.score.textContent = h.score.toLocaleString('en-US');
  if (h.combo > 1) {
    hudEls.combo.hidden = false;
    hudEls.combo.textContent = `x${h.combo}`;
  } else {
    hudEls.combo.hidden = true;
  }

  if (h.bannerTitle) {
    hudEls.banner.hidden = false;
    hudEls.bannerTitle.textContent = h.bannerTitle;
    hudEls.bannerSub.textContent = h.bannerSub;
  } else {
    hudEls.banner.hidden = true;
  }

  hudEls.hint.classList.toggle('is-faded', !h.showHint);

  if (h.status === 'won') {
    hudEls.overlay.hidden = false;
    hudEls.overlayBadge.textContent = `Route ${h.route} Complete`;
    hudEls.overlayHeading.textContent = 'Lighthouse Reached';
    hudEls.overlaySummary.textContent = h.deliveries >= h.parcelGoal
      ? 'Every coastal cottage received its mail before the squall broke.'
      : 'You outran the squall and reached the headland beacon safely.';
    hudEls.endParcels.textContent = `${h.deliveries} / ${h.parcelGoal}`;
    hudEls.endDistance.textContent = `${h.distance.toLocaleString('en-US')} m`;
    hudEls.endCombo.textContent = `x${h.bestCombo}`;
    hudEls.endScore.textContent = h.score.toLocaleString('en-US');
    hudEls.btnContinue.hidden = false;
  } else if (h.status === 'gameover') {
    hudEls.overlay.hidden = false;
    hudEls.overlayBadge.textContent = 'Squall Overtaken';
    hudEls.overlayHeading.textContent = 'Mail Plane Down';
    hudEls.overlaySummary.textContent = 'The storm front caught your biplane. Launch another mail run right away.';
    hudEls.endParcels.textContent = `${h.deliveries} / ${h.parcelGoal}`;
    hudEls.endDistance.textContent = `${h.distance.toLocaleString('en-US')} m`;
    hudEls.endCombo.textContent = `x${h.bestCombo}`;
    hudEls.endScore.textContent = h.score.toLocaleString('en-US');
    hudEls.btnContinue.hidden = true;
  } else {
    hudEls.overlay.hidden = true;
  }
}

const game = new StormpostGame(sound, syncHud);

function toCanvasCoords(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * 1280,
    y: ((evt.clientY - rect.top) / rect.height) * 720,
  };
}

canvas.addEventListener('pointermove', (e) => {
  const pos = toCanvasCoords(e);
  game.onPointerMove(pos.x, pos.y);
});

canvas.addEventListener('pointerdown', (e) => {
  const pos = toCanvasCoords(e);
  game.onPointerDown(pos.x, pos.y);
});

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'KeyM') {
    const muted = sound.toggleMute();
    hudEls.iconSoundOn.hidden = muted;
    hudEls.iconSoundOff.hidden = !muted;
    return;
  }
  game.onKeyDown(e.code);
});

window.addEventListener('keyup', (e) => {
  game.onKeyUp(e.code);
});

hudEls.btnMute.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  hudEls.iconSoundOn.hidden = muted;
  hudEls.iconSoundOff.hidden = !muted;
});

hudEls.btnRestart.addEventListener('click', () => {
  sound.unlock();
  game.reset(1, true);
});

hudEls.btnRetry.addEventListener('click', () => {
  sound.unlock();
  game.reset(1, true);
});

hudEls.btnContinue.addEventListener('click', () => {
  sound.unlock();
  game.nextRoute();
});

// Check for deterministic screenshot mode (?shot=1|2|3)
const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');

if (shotParam === '1' || shotParam === '2' || shotParam === '3') {
  game.applyShotPreset(shotParam);
  renderer.render(game.state);
  stage.dataset.shotReady = shotParam;
} else {
  let lastTs = performance.now();
  function frame(now) {
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    game.update(dt);
    renderer.render(game.state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
