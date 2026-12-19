// Dawnwing core game engine, physics, 20-second event director,
// near-miss slow-mo, localStorage persistence, and deterministic ?shot modes.

import { DawnWorld } from './world.js';
import {
  drawContrails,
  drawPlane,
  drawRingHalf,
  drawStar,
  drawStormCloud,
  drawHazardBird,
  drawParticles,
  drawPopups
} from './entities.js';

const W = 1280;
const H = 720;
const BEST_KEY = 'dawnwing_best_score_v1';

export const EVENTS = [
  {
    id: 'calm',
    name: 'Dawn Calm',
    sub: 'Thread consecutive rings',
    dot: '#f4b860',
    targets: { storm: 0, wind: 0, starfall: 0, golden: 0 },
    speedMult: 1.0
  },
  {
    id: 'gust',
    name: 'Tailwind Gust',
    sub: 'High speed · rapid rings',
    dot: '#7cc4d9',
    targets: { storm: 0, wind: 1, starfall: 0, golden: 0 },
    speedMult: 1.24
  },
  {
    id: 'starfall',
    name: 'Starfall Shower',
    sub: 'Catch the golden ribbons',
    dot: '#ffe07d',
    targets: { storm: 0, wind: 0.25, starfall: 1, golden: 0.35 },
    speedMult: 1.08
  },
  {
    id: 'golden',
    name: 'Golden Gates',
    sub: 'Triple points per ring',
    dot: '#f7c548',
    targets: { storm: 0, wind: 0.15, starfall: 0.25, golden: 1 },
    speedMult: 1.12
  },
  {
    id: 'storm',
    name: 'Squall Storm',
    sub: 'Graze bolts for slow-mo',
    dot: '#e86f52',
    targets: { storm: 1, wind: 0.65, starfall: 0, golden: 0 },
    speedMult: 1.16
  }
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    const val = parseInt(raw || '0', 10);
    return Number.isFinite(val) && val > 0 ? val : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export class FlightGame {
  constructor(canvas, sound, callbacks, shotMode = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sound = sound;
    this.cb = callbacks;
    this.shotMode = shotMode; // null | 'title' | 'play' | 'storm'

    this.world = new DawnWorld();
    this.state = 'title'; // 'title' | 'playing' | 'gameover'

    this.score = 0;
    this.bestScore = loadBestScore();
    this.combo = 1;
    this.maxCombo = 1;
    this.ringsCleared = 0;
    this.hull = 3;

    this.elapsed = 0;
    this.eventIndex = 0;
    this.eventTimer = 20;
    this.bannerTimer = 0;

    this.slowMoTimer = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.flashAlpha = 0;
    this.flashColor = '255, 240, 190';

    this.plane = {
      x: 290,
      y: 315,
      vx: 0,
      vy: 0,
      tilt: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0
    };

    this.pointer = { active: false, x: 320, y: 315 };
    this.keys = { up: false, down: false, left: false, right: false };

    this.trail = [];
    this.rings = [];
    this.stars = [];
    this.storms = [];
    this.birds = [];
    this.particles = [];
    this.popups = [];

    this.ringSpawnTimer = 0.8;
    this.starSpawnTimer = 1.4;
    this.hazardSpawnTimer = 2.0;
    this.lastRingY = 280;

    this.demoFreeze = false;
    this._setupInitialMode();
  }

  _setupInitialMode() {
    if (this.shotMode === 'title') {
      this._setupShotTitle();
    } else if (this.shotMode === 'play') {
      this._setupShotPlay();
    } else if (this.shotMode === 'storm') {
      this._setupShotStorm();
    } else {
      this._initTitleShowcase();
    }
    this._emitHud();
  }

  _initTitleShowcase() {
    this.state = 'title';
    this.world.setDeterministicState(28, 3.2, EVENTS[0].targets);
    this.plane.x = 318;
    this.plane.y = 356;
    this.plane.vy = -12;
    this.plane.tilt = -0.05;
    this.plane.dashTimer = 0;
    this.trail = [];
    for (let i = 0; i < 16; i++) {
      this.trail.push({
        x: this.plane.x - 36 - (15 - i) * 14,
        y: this.plane.y + Math.sin(i * 0.25) * 4
      });
    }
    this.rings = [
      { x: 655, y: 392, radius: 68, golden: false, cleared: false, clearAge: 0, missed: false, phase: 0.4 },
      { x: 1025, y: 342, radius: 74, golden: true, cleared: false, clearAge: 0, missed: false, phase: 1.8 }
    ];
    this.stars = [
      { x: 765, y: 376, phase: 0.2, collected: false },
      { x: 835, y: 364, phase: 0.7, collected: false },
      { x: 905, y: 354, phase: 1.2, collected: false }
    ];
    this.storms = [];
    this.birds = [];
    this.particles = [];
    this.popups = [];
    this.cb.onStateChange('title');
  }

  _setupShotTitle() {
    this._initTitleShowcase();
    this.bestScore = Math.max(this.bestScore, 4820);
    this.demoFreeze = true;
    this.cb.onStateChange('title');
  }

  _setupShotPlay() {
    this.state = 'playing';
    this.eventIndex = 3; // Golden Gates
    this.score = 3840;
    this.bestScore = Math.max(this.bestScore, 5290);
    this.combo = 5;
    this.maxCombo = 5;
    this.ringsCleared = 11;
    this.hull = 3;
    this.bannerTimer = 8;

    this.world.setDeterministicState(42, 4.1, EVENTS[3].targets);
    this.plane = {
      x: 374,
      y: 288,
      vx: 0,
      vy: -38,
      tilt: -0.1,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0
    };

    this.trail = [];
    for (let i = 0; i < 20; i++) {
      this.trail.push({
        x: this.plane.x - 38 - (19 - i) * 14,
        y: this.plane.y + (19 - i) * 2.2
      });
    }

    this.rings = [
      { x: 282, y: 302, radius: 78, golden: true, cleared: true, clearAge: 0.14, missed: false, phase: 0.3 },
      { x: 735, y: 256, radius: 80, golden: true, cleared: false, clearAge: 0, missed: false, phase: 1.5 },
      { x: 1048, y: 348, radius: 72, golden: false, cleared: false, clearAge: 0, missed: false, phase: 2.7 }
    ];

    this.stars = [
      { x: 500, y: 266, phase: 0.2, collected: false },
      { x: 570, y: 254, phase: 0.9, collected: false },
      { x: 640, y: 252, phase: 1.5, collected: false },
      { x: 855, y: 292, phase: 2.1, collected: false },
      { x: 930, y: 318, phase: 2.8, collected: false }
    ];

    this.birds = [
      { x: 890, y: 422, vy: -8, phase: 0.9, grazed: false }
    ];
    this.storms = [];

    this.particles = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      this.particles.push({
        x: 292 + Math.cos(a) * (30 + (i % 4) * 14),
        y: 300 + Math.sin(a) * (44 + (i % 3) * 16),
        vx: Math.cos(a) * 40,
        vy: Math.sin(a) * 40,
        size: 3 + (i % 3) * 1.4,
        color: i % 2 === 0 ? '#ffe588' : '#fff8dc',
        life: 0.6,
        maxLife: 0.8,
        alpha: 0.92
      });
    }

    this.popups = [
      { x: 368, y: 184, vy: -24, text: 'GOLDEN GATE +450', color: '#ffe37a', life: 0.95, maxLife: 1.1, big: true },
      { x: 368, y: 214, vy: -20, text: 'COMBO x5', color: '#fff8ea', life: 0.95, maxLife: 1.1, big: false }
    ];

    this.demoFreeze = true;
    this.cb.onStateChange('playing');
    this.cb.onEventChange(EVENTS[3], true);
  }

  _setupShotStorm() {
    this.state = 'playing';
    this.eventIndex = 4; // Squall Storm
    this.score = 6420;
    this.bestScore = Math.max(this.bestScore, 6420);
    this.combo = 6;
    this.maxCombo = 6;
    this.ringsCleared = 17;
    this.hull = 2;
    this.bannerTimer = 8;
    this.slowMoTimer = 0.25;

    this.world.setDeterministicState(96, 6.4, EVENTS[4].targets);
    this.plane = {
      x: 348,
      y: 332,
      vx: 0,
      vy: 42,
      tilt: 0.09,
      dashTimer: 0.24,
      dashCooldown: 1.8,
      invulnTimer: 0
    };

    this.trail = [];
    for (let i = 0; i < 20; i++) {
      this.trail.push({
        x: this.plane.x - 42 - (19 - i) * 15,
        y: this.plane.y - (19 - i) * 1.8
      });
    }

    this.storms = [
      { x: 468, y: 170, radius: 64, boltLen: 230, telegraph: 0, strikeTimer: 0.35, cycle: 0, grazed: true },
      { x: 942, y: 186, radius: 70, boltLen: 260, telegraph: 0, strikeTimer: 0.3, cycle: 0, grazed: false }
    ];

    this.birds = [
      { x: 618, y: 416, vy: -12, phase: 2.1, grazed: false }
    ];

    this.rings = [
      { x: 762, y: 290, radius: 76, golden: true, cleared: false, clearAge: 0, missed: false, phase: 0.8 },
      { x: 1098, y: 368, radius: 70, golden: false, cleared: false, clearAge: 0, missed: false, phase: 2.2 }
    ];

    this.stars = [
      { x: 595, y: 312, phase: 0.4, collected: false },
      { x: 668, y: 298, phase: 1.1, collected: false }
    ];

    this.particles = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      this.particles.push({
        x: 356 + Math.cos(a) * (28 + (i % 4) * 12),
        y: 326 + Math.sin(a) * (24 + (i % 3) * 14),
        vx: -60,
        vy: 0,
        size: 2.6 + (i % 3) * 1.2,
        color: i % 2 === 0 ? '#a8e2ff' : '#ffe588',
        life: 0.55,
        maxLife: 0.8,
        alpha: 0.9
      });
    }

    this.popups = [
      { x: 344, y: 264, vy: -16, text: 'NEAR MISS +300', color: '#a8e8ff', life: 0.95, maxLife: 1.1, big: true }
    ];

    this.demoFreeze = true;
    this.cb.onStateChange('playing');
    this.cb.onEventChange(EVENTS[4], true);
  }

  startGame() {
    this.demoFreeze = false;
    this.shotMode = null;
    this.sound.unlock();
    this.state = 'playing';
    this.score = 0;
    this.combo = 1;
    this.maxCombo = 1;
    this.ringsCleared = 0;
    this.hull = 3;
    this.elapsed = 0;
    this.eventIndex = 0;
    this.eventTimer = 18;
    this.bannerTimer = 4.2;
    this.slowMoTimer = 0;
    this.shakeTimer = 0;
    this.flashAlpha = 0;

    this.plane = {
      x: 280,
      y: 310,
      vx: 0,
      vy: 0,
      tilt: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnTimer: 0.6
    };

    this.trail = [];
    this.rings = [
      { x: 780, y: 300, radius: 78, golden: false, cleared: false, clearAge: 0, missed: false, phase: 0.3 },
      { x: 1160, y: 250, radius: 76, golden: false, cleared: false, clearAge: 0, missed: false, phase: 1.4 }
    ];
    this.stars = [
      { x: 920, y: 278, phase: 0.2, collected: false },
      { x: 985, y: 264, phase: 0.7, collected: false },
      { x: 1050, y: 254, phase: 1.2, collected: false }
    ];
    this.storms = [];
    this.birds = [];
    this.particles = [];
    this.popups = [];
    this.ringSpawnTimer = 1.6;
    this.starSpawnTimer = 2.4;
    this.hazardSpawnTimer = 3.2;
    this.lastRingY = 250;

    this.cb.onStateChange('playing');
    this.cb.onEventChange(EVENTS[0], true);
    this._emitHud();
  }

  triggerDash() {
    if (this.state !== 'playing') return;
    if (this.plane.dashCooldown > 0 || this.plane.dashTimer > 0) return;

    this.sound.unlock();
    this.plane.dashTimer = 0.36;
    this.plane.dashCooldown = 2.3;
    this.shakeTimer = 0.14;
    this.shakeMag = 4;
    this.sound.playDash();

    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: this.plane.x - 32,
        y: this.plane.y + (Math.random() - 0.5) * 20,
        vx: -260 - Math.random() * 180,
        vy: (Math.random() - 0.5) * 110,
        size: 3 + Math.random() * 3,
        color: i % 2 === 0 ? '#ffe694' : '#f4864f',
        life: 0.36 + Math.random() * 0.2,
        maxLife: 0.56,
        alpha: 0.9
      });
    }
  }

  setPointer(x, y) {
    this.pointer.active = true;
    this.pointer.x = x;
    this.pointer.y = y;
  }

  setKey(code, isDown) {
    if (code === 'ArrowUp' || code === 'KeyW') this.keys.up = isDown;
    if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = isDown;
    if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = isDown;
    if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = isDown;
    if (isDown && (this.keys.up || this.keys.down || this.keys.left || this.keys.right)) {
      this.pointer.active = false;
    }
  }

  update(rawDt) {
    const dt = Math.min(rawDt, 0.05);

    // In deterministic screenshot preview mode, keep gentle ambient animation (propeller, windmill, sparkles)
    // without moving choreographed gameplay positions out of frame.
    if (this.demoFreeze) {
      this.world.time += dt * 0.6;
      return;
    }

    if (this.state === 'title') {
      this._updateTitleDemo(dt);
      return;
    }

    if (this.state === 'gameover') {
      this.world.update(dt, 90, EVENTS[this.eventIndex].targets);
      this._updateParticlesAndPopups(dt);
      return;
    }

    // Active play state
    let timeScale = 1;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      timeScale = 0.34;
    }
    const simDt = dt * timeScale;
    this.elapsed += simDt;

    // 20-second weather/event director
    this.eventTimer -= simDt;
    if (this.eventTimer <= 0) {
      this.eventIndex = (this.eventIndex + 1) % EVENTS.length;
      this.eventTimer = 20;
      this.bannerTimer = 4.6;
      this.sound.playEventShift();
      this.cb.onEventChange(EVENTS[this.eventIndex], true);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.cb.onEventChange(EVENTS[this.eventIndex], false);
      }
    }

    const ev = EVENTS[this.eventIndex];
    const progression = 1 + Math.min(0.65, this.elapsed / 140);
    const dashBoost = this.plane.dashTimer > 0 ? 1.72 : 1.0;
    const speed = 320 * progression * ev.speedMult * dashBoost;

    this.world.update(simDt, speed, ev.targets);

    // Update plane steering
    const targetXBase = this.plane.dashTimer > 0 ? 395 : 295;
    let targetX = targetXBase;
    let targetY = this.plane.y;

    if (this.pointer.active) {
      targetX = clamp(this.pointer.x * 0.42 + 165, 195, 435) + (this.plane.dashTimer > 0 ? 55 : 0);
      targetY = clamp(this.pointer.y, 92, H - 148);
      const dx = targetX - this.plane.x;
      const dy = targetY - this.plane.y;
      this.plane.vx += (dx * 7.5 - this.plane.vx) * Math.min(1, simDt * 12);
      this.plane.vy += (dy * 8.2 - this.plane.vy) * Math.min(1, simDt * 12);
    } else {
      const ix = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      const iy = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
      const desiredVx = ix !== 0 ? ix * 290 : (targetXBase - this.plane.x) * 3.2;
      const desiredVy = iy * 390;
      this.plane.vx += (desiredVx - this.plane.vx) * Math.min(1, simDt * 10);
      this.plane.vy += (desiredVy - this.plane.vy) * Math.min(1, simDt * 11);
    }

    this.plane.x = clamp(this.plane.x + this.plane.vx * simDt, 165, 465);
    this.plane.y = clamp(this.plane.y + this.plane.vy * simDt, 88, H - 142);

    const desiredTilt = clamp(this.plane.vy / 820, -0.34, 0.34);
    this.plane.tilt += (desiredTilt - this.plane.tilt) * Math.min(1, simDt * 14);

    if (this.plane.dashTimer > 0) this.plane.dashTimer = Math.max(0, this.plane.dashTimer - dt);
    if (this.plane.dashCooldown > 0) this.plane.dashCooldown = Math.max(0, this.plane.dashCooldown - dt);
    if (this.plane.invulnTimer > 0) this.plane.invulnTimer = Math.max(0, this.plane.invulnTimer - dt);

    // Passive distance score
    this.score += speed * simDt * 0.045;

    // Update contrail
    this.trail.push({ x: this.plane.x - 30, y: this.plane.y });
    for (const pt of this.trail) {
      pt.x -= speed * simDt;
    }
    while (this.trail.length > 22) this.trail.shift();

    // Gentle exhaust puffs
    if (Math.random() < simDt * 24) {
      this.particles.push({
        x: this.plane.x - 36,
        y: this.plane.y + (Math.random() - 0.5) * 6,
        vx: -speed * 0.35,
        vy: (Math.random() - 0.5) * 24,
        size: 2.5 + Math.random() * 2.2,
        color: this.plane.dashTimer > 0 ? '#ffe394' : '#f7f2ea',
        life: 0.42,
        maxLife: 0.42,
        alpha: 0.42
      });
    }

    // Spawn entities according to current event
    this._spawnDirector(simDt, ev);
    this._updateRings(simDt, speed);
    this._updateStars(simDt, speed);
    this._updateHazards(simDt, speed);
    this._updateParticlesAndPopups(simDt);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);

    if (this.score > this.bestScore) {
      this.bestScore = Math.floor(this.score);
    }

    this._emitHud();
  }

  _updateTitleDemo(dt) {
    this.world.update(dt, 185, EVENTS[0].targets);
    this.plane.y = 356 + Math.sin(this.world.time * 1.6) * 22;
    this.plane.vy = Math.cos(this.world.time * 1.6) * 35;
    this.plane.tilt = clamp(this.plane.vy / 460, -0.14, 0.14);

    this.trail.push({ x: this.plane.x - 32, y: this.plane.y });
    for (const pt of this.trail) pt.x -= 185 * dt;
    while (this.trail.length > 18) this.trail.shift();

    for (const ring of this.rings) {
      ring.x -= 185 * dt;
      if (!ring.cleared && Math.abs(ring.x - this.plane.x) < 26 && Math.abs(ring.y - this.plane.y) < ring.radius) {
        ring.cleared = true;
      }
      if (ring.cleared) ring.clearAge += dt;
      if (ring.x < -120) {
        ring.x = W + 160;
        ring.y = 320 + Math.sin(this.world.time * 1.1) * 45;
        ring.cleared = false;
        ring.clearAge = 0;
      }
    }

    for (const st of this.stars) {
      st.x -= 185 * dt;
      if (st.x < -40) st.x = W + 120;
    }
  }

  _spawnDirector(dt, ev) {
    this.ringSpawnTimer -= dt;
    if (this.ringSpawnTimer <= 0) {
      const isGolden = ev.id === 'golden' || Math.random() < 0.22;
      const nextY = clamp(this.lastRingY + (Math.random() - 0.5) * 210, 145, H - 220);
      this.lastRingY = nextY;
      this.rings.push({
        x: W + 90,
        y: nextY,
        radius: isGolden ? 80 : 72,
        golden: isGolden,
        cleared: false,
        clearAge: 0,
        missed: false,
        phase: Math.random() * Math.PI * 2
      });

      // Spawn a guiding star ribbon approaching the ring
      const starCount = ev.id === 'starfall' ? 5 : 3;
      for (let i = 0; i < starCount; i++) {
        this.stars.push({
          x: W - 130 + i * 54,
          y: clamp(nextY + Math.sin(i * 0.7) * 26, 110, H - 190),
          phase: i * 0.6,
          collected: false
        });
      }

      this.ringSpawnTimer = ev.id === 'gust' ? 1.55 : ev.id === 'golden' ? 1.8 : 2.15;
    }

    if (ev.id === 'starfall') {
      this.starSpawnTimer -= dt;
      if (this.starSpawnTimer <= 0) {
        const sy = 120 + Math.random() * 340;
        for (let i = 0; i < 4; i++) {
          this.stars.push({
            x: W + 40 + i * 48,
            y: sy + i * 18,
            phase: i,
            collected: false
          });
        }
        this.starSpawnTimer = 1.65;
      }
    }

    this.hazardSpawnTimer -= dt;
    if (this.hazardSpawnTimer <= 0) {
      const spawnStorm = ev.id === 'storm' ? Math.random() < 0.7 : Math.random() < 0.42;
      if (spawnStorm) {
        // Place storm cloud in upper/mid corridor without overlapping a freshly spawned ring
        const sy = 135 + Math.random() * 170;
        this.storms.push({
          x: W + 110,
          y: sy,
          radius: 58 + Math.random() * 16,
          boltLen: 195 + Math.random() * 75,
          telegraph: 0.7,
          strikeTimer: 0,
          cycle: 1.2 + Math.random() * 0.8,
          grazed: false
        });
      } else {
        const by = 140 + Math.random() * 330;
        this.birds.push({
          x: W + 70,
          y: by,
          vy: (Math.random() - 0.5) * 36,
          phase: Math.random() * Math.PI * 2,
          grazed: false
        });
      }

      const baseGap = ev.id === 'storm' ? 1.55 : 2.35;
      this.hazardSpawnTimer = Math.max(1.15, baseGap - this.elapsed * 0.005);
    }
  }

  _updateRings(dt, speed) {
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.x -= speed * dt;

      if (r.cleared) {
        r.clearAge += dt;
      } else if (!r.missed) {
        const dx = Math.abs(r.x - this.plane.x);
        const dy = Math.abs(r.y - this.plane.y);
        if (dx < 30 && dy < r.radius * 0.92) {
          r.cleared = true;
          this.ringsCleared += 1;
          this.combo = Math.min(8, this.combo + 1);
          this.maxCombo = Math.max(this.maxCombo, this.combo);

          const basePts = r.golden ? 150 : 50;
          const earned = basePts * this.combo;
          this.score += earned;

          this.flashAlpha = r.golden ? 0.22 : 0.12;
          this.flashColor = r.golden ? '255, 224, 128' : '255, 245, 214';
          this.sound.playRing(this.combo, r.golden);

          this.popups.push({
            x: this.plane.x + 12,
            y: this.plane.y - 44,
            vy: -42,
            text: r.golden ? `GOLDEN GATE +${earned}` : `+${earned} x${this.combo}`,
            color: r.golden ? '#ffe37a' : '#fff7e6',
            life: 0.95,
            maxLife: 0.95,
            big: r.golden
          });

          for (let p = 0; p < (r.golden ? 20 : 12); p++) {
            const a = (p / (r.golden ? 20 : 12)) * Math.PI * 2;
            this.particles.push({
              x: r.x,
              y: r.y + (Math.random() - 0.5) * r.radius,
              vx: Math.cos(a) * (90 + Math.random() * 120),
              vy: Math.sin(a) * (90 + Math.random() * 120),
              size: 3 + Math.random() * 2.5,
              color: r.golden ? '#ffe174' : '#fff5d8',
              life: 0.55 + Math.random() * 0.25,
              maxLife: 0.8,
              alpha: 0.95
            });
          }
        } else if (r.x < this.plane.x - 42) {
          r.missed = true;
          if (this.combo > 1) {
            this.combo = 1;
          }
        }
      }

      if (r.x < -140 || r.clearAge > 0.65) {
        this.rings.splice(i, 1);
      }
    }
  }

  _updateStars(dt, speed) {
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      s.x -= speed * dt;
      const dist = Math.hypot(s.x - this.plane.x, s.y - this.plane.y);
      if (dist < 44) {
        const earned = 25 * this.combo;
        this.score += earned;
        this.sound.playStar();
        this.popups.push({
          x: s.x,
          y: s.y - 22,
          vy: -36,
          text: `+${earned}`,
          color: '#ffe68a',
          life: 0.65,
          maxLife: 0.65,
          big: false
        });
        for (let p = 0; p < 8; p++) {
          const a = (p / 8) * Math.PI * 2;
          this.particles.push({
            x: s.x,
            y: s.y,
            vx: Math.cos(a) * 95,
            vy: Math.sin(a) * 95,
            size: 2.5,
            color: '#fff2b0',
            life: 0.4,
            maxLife: 0.4,
            alpha: 0.9
          });
        }
        this.stars.splice(i, 1);
      } else if (s.x < -50) {
        this.stars.splice(i, 1);
      }
    }
  }

  _updateHazards(dt, speed) {
    const px = this.plane.x;
    const py = this.plane.y;
    const safeDash = this.plane.dashTimer > 0;

    // Storm clouds & telegraphed lightning
    for (let i = this.storms.length - 1; i >= 0; i--) {
      const st = this.storms[i];
      st.x -= speed * 0.92 * dt;

      if (st.strikeTimer > 0) {
        st.strikeTimer = Math.max(0, st.strikeTimer - dt);
      } else if (st.telegraph > 0) {
        st.telegraph -= dt;
        if (st.telegraph <= 0) {
          st.strikeTimer = 0.42;
          st.cycle = 1.35;
          this.sound.playThunder();
        }
      } else {
        st.cycle -= dt;
        if (st.cycle <= 0) {
          st.telegraph = 0.68;
        }
      }

      const dCloud = Math.hypot(px - st.x, py - st.y);
      const hitCloud = dCloud < st.radius * 0.72;
      const inBoltY = py > st.y && py < st.y + st.boltLen;
      const dxBolt = Math.abs(px - st.x);
      const hitBolt = st.strikeTimer > 0 && inBoltY && dxBolt < 28;

      if ((hitCloud || hitBolt) && !safeDash && this.plane.invulnTimer <= 0) {
        this._takeHit();
        st.grazed = true;
      } else if (!st.grazed) {
        const nearCloud = dCloud < st.radius + 48;
        const nearBolt = st.strikeTimer > 0 && inBoltY && dxBolt < 74;
        if (nearCloud || nearBolt) {
          st.grazed = true;
          this._triggerNearMiss(px, py);
        }
      }

      if (st.x < -160) this.storms.splice(i, 1);
    }

    // Crosswind gulls
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.x -= (speed * 1.18) * dt;
      b.y += Math.sin(this.elapsed * 3 + b.phase) * 24 * dt + b.vy * dt;
      b.y = clamp(b.y, 100, H - 170);

      const d = Math.hypot(px - b.x, py - b.y);
      if (d < 34 && !safeDash && this.plane.invulnTimer <= 0) {
        this._takeHit();
        b.grazed = true;
      } else if (!b.grazed && d < 78) {
        b.grazed = true;
        this._triggerNearMiss(px, py);
      }

      if (b.x < -80) this.birds.splice(i, 1);
    }
  }

  _triggerNearMiss(x, y) {
    const bonus = 150 + this.combo * 25;
    this.score += bonus;
    this.slowMoTimer = 0.44;
    this.shakeTimer = 0.2;
    this.shakeMag = 5.5;
    this.plane.dashCooldown = 0; // Reward daring flight with instant dash recharge!
    this.flashAlpha = 0.16;
    this.flashColor = '164, 228, 255';
    this.sound.playNearMiss();

    this.popups.push({
      x: x + 16,
      y: y - 52,
      vy: -34,
      text: `NEAR MISS +${bonus}`,
      color: '#a8e8ff',
      life: 1.05,
      maxLife: 1.05,
      big: true
    });

    for (let p = 0; p < 14; p++) {
      const a = (p / 14) * Math.PI * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * 140,
        vy: Math.sin(a) * 140,
        size: 3,
        color: '#a8e8ff',
        life: 0.45,
        maxLife: 0.45,
        alpha: 0.9
      });
    }
  }

  _takeHit() {
    this.hull -= 1;
    this.combo = 1;
    this.plane.invulnTimer = 1.45;
    this.shakeTimer = 0.32;
    this.shakeMag = 9;
    this.flashAlpha = 0.28;
    this.flashColor = '232, 96, 76';
    this.sound.playHit();

    for (let p = 0; p < 18; p++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: this.plane.x,
        y: this.plane.y,
        vx: Math.cos(a) * (80 + Math.random() * 140),
        vy: Math.sin(a) * (80 + Math.random() * 140),
        size: 3.5 + Math.random() * 2.5,
        color: p % 2 === 0 ? '#f47b5c' : '#ffe394',
        life: 0.55,
        maxLife: 0.55,
        alpha: 0.95
      });
    }

    if (this.hull <= 0) {
      this.state = 'gameover';
      if (this.score > this.bestScore) {
        this.bestScore = Math.floor(this.score);
      }
      saveBestScore(this.bestScore);
      this.cb.onGameOver({
        score: Math.floor(this.score),
        best: this.bestScore,
        maxCombo: this.maxCombo,
        rings: this.ringsCleared
      });
    }
  }

  _updateParticlesAndPopups(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }
  }

  _emitHud() {
    const dashReady = this.plane.dashCooldown <= 0 ? 1 : clamp(1 - this.plane.dashCooldown / 2.3, 0, 1);
    this.cb.onHudUpdate({
      score: Math.floor(this.score),
      best: this.bestScore,
      combo: this.combo,
      hull: this.hull,
      dashCharge: dashReady,
      dashReady: this.plane.dashCooldown <= 0
    });
  }

  render() {
    const ctx = this.ctx;
    ctx.save();

    // Subtle camera shake on near-miss / hit / dash
    if (this.shakeTimer > 0) {
      const mag = this.shakeMag * (this.shakeTimer / 0.32);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // 1. Dawn parallax landscape backdrop
    this.world.renderBackdrop(ctx);

    // 2. Collectibles & hazards behind plane
    for (const s of this.stars) drawStar(ctx, s, this.world.time);
    for (const st of this.storms) drawStormCloud(ctx, st, this.world.time);
    for (const b of this.birds) drawHazardBird(ctx, b, this.world.time);

    // 3. Sky rings BACK half (behind plane)
    for (const r of this.rings) drawRingHalf(ctx, r, 'back', this.world.time);

    // 4. Contrails + Hero Aircraft
    drawContrails(ctx, this.trail, this.plane.dashTimer > 0);
    drawPlane(ctx, this.plane, this.world.time);

    // 5. Sky rings FRONT half (in front of plane for authentic 3D pass-through)
    for (const r of this.rings) drawRingHalf(ctx, r, 'front', this.world.time);

    // 6. Particles & foreground weather/foliage
    drawParticles(ctx, this.particles);
    this.world.renderForeground(ctx);

    // 7. Near-miss slow-mo subtle vignette + ring flash tint
    if (this.slowMoTimer > 0) {
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.25, W * 0.5, H * 0.5, W * 0.65);
      vig.addColorStop(0, 'rgba(164, 226, 255, 0)');
      vig.addColorStop(1, 'rgba(18, 32, 62, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.flashAlpha > 0.01) {
      ctx.fillStyle = `rgba(${this.flashColor}, ${this.flashAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 8. Floating score & near-miss callouts on top of world
    drawPopups(ctx, this.popups);

    ctx.restore();
  }
}
