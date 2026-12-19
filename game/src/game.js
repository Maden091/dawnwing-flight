// Core simulation, rhythm phase director, input, and shot presets for STORMPOST

const W = 1280;
const H = 720;

export const PHASES = [
  { id: 'calm', title: 'Calm Delivery', sub: 'Drop mail on lit cottage roofs', duration: 15, stormTarget: 0.28 },
  { id: 'gulls', title: 'Gull Crossing', sub: 'Weave past swooping coastal flocks', duration: 15, stormTarget: 0.42 },
  { id: 'lightning', title: 'Lightning Alley', sub: 'Dodge crackling sky charge columns', duration: 16, stormTarget: 0.72 },
  { id: 'tailwind', title: 'Tailwind Sprint', sub: 'Chain golden rings to outrun the squall', duration: 15, stormTarget: 0.25 },
  { id: 'surge', title: 'Storm Surge', sub: 'Squall closing in — dash and deliver', duration: 16, stormTarget: 0.88 },
];

export class StormpostGame {
  constructor(sound, onHudUpdate) {
    this.sound = sound;
    this.onHudUpdate = onHudUpdate;
    this.keys = new Set();
    this.pointer = { active: false, x: 560, y: 270 };
    this.shotMode = null;
    this.idSeq = 1;
    this.reset(1, true);
  }

  reset(route = 1, resetScore = true) {
    const prevScore = resetScore ? 0 : this.state.score;
    const prevBestCombo = resetScore ? 1 : this.state.bestCombo;
    const speedScale = 1 + (route - 1) * 0.14;

    this.state = {
      status: 'playing', // 'playing' | 'won' | 'gameover'
      route,
      routeLength: 1800 + (route - 1) * 450,
      parcelGoal: 8,
      time: 0,
      worldX: 0,
      distance: 0,
      baseSpeed: 295 * speedScale,
      speed: 295 * speedScale,
      speedScale,
      score: prevScore,
      deliveries: 0,
      combo: 1,
      comboTimer: 0,
      bestCombo: prevBestCombo,

      stormWallX: 168,
      stormIntensity: 0.3,
      forceStormVeins: false,
      forceLighthouseX: null,

      phaseIndex: 0,
      phaseId: PHASES[0].id,
      phaseElapsed: 0,
      bannerTitle: '',
      bannerSub: '',
      bannerTimer: 0,
      hintTimer: 4.2,

      dashCharge: 1.0,
      dashActive: 0,
      slowMo: 0,
      shake: 0,
      lightningFlash: 0,
      hitFlash: 0,

      plane: {
        x: 520,
        y: 268,
        vx: 0,
        vy: 0,
        tilt: 0,
        hull: 3,
        maxHull: 3,
        invuln: 0,
        cargo: 3,
        maxCargo: 3,
        reloadTimer: 0,
        exhaustTimer: 0,
        scarf: Array.from({ length: 8 }, (_, i) => ({ x: 520 - 10 - i * 11, y: 250 })),
      },

      houses: [],
      windmills: [],
      rings: [],
      gulls: [],
      parcels: [],
      lightnings: [],
      particles: [],
      stamps: [],

      timers: {
        house: 0.6,
        ring: 1.4,
        gull: 4.0,
        windmill: 5.5,
        lightning: 3.0,
      },
    };

    // Populate immediate lively coastal village & first ring so second 0 is rich and inviting!
    this._seedInitialWorld();
    this._announcePhase(PHASES[0], 3.1);
    this._emitHud();
  }

  _seedInitialWorld() {
    const startHouses = [
      { x: 340, isTarget: false },
      { x: 640, isTarget: true },
      { x: 960, isTarget: false },
      { x: 1180, isTarget: true },
    ];
    for (const h of startHouses) {
      this.state.houses.push(this._makeHouse(h.x, h.isTarget));
    }
    this.state.rings.push(this._makeRing(860, 235));
    this.state.rings.push(this._makeRing(1160, 290));
  }

  _makeHouse(x, isTarget) {
    return {
      id: this.idSeq++,
      x,
      y: 576 + Math.sin(x * 0.015) * 8,
      w: isTarget ? 92 : 76,
      h: isTarget ? 66 : 56,
      isTarget,
      delivered: false,
    };
  }

  _makeRing(x, y) {
    return {
      id: this.idSeq++,
      x,
      y,
      radius: 46,
      phase: Math.random() * Math.PI * 2,
      collected: false,
      collectTimer: 0,
    };
  }

  _makeWindmill(x) {
    const baseY = 578;
    const hubY = 474;
    return {
      id: this.idSeq++,
      x,
      baseY,
      hubY,
      bladeRadius: 68,
      angle: Math.random() * Math.PI * 2,
      spinSpeed: 1.9 + Math.random() * 0.7,
      nearMissed: false,
    };
  }

  _spawnGullFlock(startX, centerY) {
    const count = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i += 1) {
      const row = Math.ceil(i / 2);
      const sign = i % 2 === 0 ? -1 : 1;
      this.state.gulls.push({
        id: this.idSeq++,
        x: startX + row * 34 + Math.random() * 10,
        y: Math.max(96, Math.min(445, centerY + sign * row * 24)),
        vx: -(120 + Math.random() * 55),
        vy: Math.sin(i) * 18,
        scale: 0.92 + Math.random() * 0.25,
        phase: Math.random() * Math.PI * 2,
        nearMissed: false,
        scattered: false,
      });
    }
  }

  _spawnLightning(x) {
    const segs = [];
    const branches = [];
    const topY = 96;
    let cx = x;
    const steps = 10;
    for (let i = 0; i <= steps; i += 1) {
      const py = topY + (i / steps) * (562 - topY);
      const jitter = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 44;
      cx = x + jitter;
      segs.push({ x: cx, y: py });
      if (i > 2 && i < steps - 2 && Math.random() < 0.42) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        branches.push([
          { x: cx, y: py },
          { x: cx + dir * (28 + Math.random() * 24), y: py + 36 },
          { x: cx + dir * (48 + Math.random() * 28), y: py + 78 },
        ]);
      }
    }

    this.state.lightnings.push({
      id: this.idSeq++,
      x,
      topY,
      state: 'telegraph',
      telegraphDuration: 1.25,
      timer: 1.25,
      segments: segs,
      branches,
      nearMissed: false,
      hitApplied: false,
    });
  }

  _announcePhase(phase, duration = 3.2) {
    this.state.bannerTitle = phase.title;
    this.state.bannerSub = phase.sub;
    this.state.bannerTimer = duration;
  }

  addStamp(x, y, text, style = {}) {
    this.state.stamps.push({
      x,
      y,
      vy: -36,
      text,
      angle: style.angle ?? ((Math.random() - 0.5) * 0.14),
      bg: style.bg || '#fbf0d9',
      border: style.border || '#c23b31',
      color: style.color || '#9a261f',
      life: 1.35,
      maxLife: 1.35,
    });
  }

  spawnBurst(x, y, count, color, kind = 'spark', layer = 'front', speed = 190) {
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.45 + Math.random() * 0.8);
      this.state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: kind === 'feather' ? 5 + Math.random() * 3 : 2.5 + Math.random() * 2.5,
        color,
        alpha: 0.95,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 7,
        kind,
        layer,
      });
    }
  }

  // Controls API
  onKeyDown(code) {
    this.sound.unlock();
    this.keys.add(code);
    if (code === 'Space') {
      this.dropParcel();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.triggerDash();
    } else if (code === 'KeyR') {
      this.reset(1, true);
    }
  }

  onKeyUp(code) {
    this.keys.delete(code);
  }

  onPointerMove(x, y) {
    this.pointer.active = true;
    this.pointer.x = x;
    this.pointer.y = y;
  }

  onPointerDown(x, y) {
    this.sound.unlock();
    this.pointer.active = true;
    this.pointer.x = x;
    this.pointer.y = y;
    if (this.state.status === 'playing') {
      this.dropParcel();
    }
  }

  dropParcel() {
    if (this.state.status !== 'playing') return;
    const p = this.state.plane;
    if (p.cargo <= 0) return;
    p.cargo -= 1;
    p.reloadTimer = 1.05;

    this.state.parcels.push({
      id: this.idSeq++,
      x: p.x + 8,
      y: p.y + 30,
      vx: 72 + this.state.dashActive * 55,
      vy: 42,
      age: 0,
      chuteOpen: 0,
    });
    this.sound.playDrop();
    this.spawnBurst(p.x + 6, p.y + 28, 6, '#f7e4bc', 'smoke', 'front', 60);
  }

  triggerDash() {
    if (this.state.status !== 'playing') return;
    if (this.state.dashCharge < 0.35 || this.state.dashActive > 0.2) return;
    this.state.dashCharge = Math.max(0, this.state.dashCharge - 0.55);
    this.state.dashActive = 0.95;
    this.state.shake = Math.max(this.state.shake, 4.5);
    this.sound.playDash();
    this.spawnBurst(this.state.plane.x - 58, this.state.plane.y, 12, '#ffe194', 'spark', 'back', 220);
  }

  nextRoute() {
    this.reset(this.state.route + 1, false);
  }

  update(rawDt) {
    if (this.shotMode) return;
    const clamped = Math.min(0.05, Math.max(0.001, rawDt));
    const s = this.state;

    if (s.slowMo > 0) {
      s.slowMo = Math.max(0, s.slowMo - clamped);
    }
    const dt = s.slowMo > 0 ? clamped * 0.42 : clamped;
    s.time += dt;

    if (s.hintTimer > 0) {
      s.hintTimer = Math.max(0, s.hintTimer - clamped);
    }
    if (s.bannerTimer > 0) {
      s.bannerTimer = Math.max(0, s.bannerTimer - clamped);
    }
    if (s.shake > 0) s.shake = Math.max(0, s.shake - clamped * 22);
    if (s.lightningFlash > 0) s.lightningFlash = Math.max(0, s.lightningFlash - clamped * 2.8);
    if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - clamped * 2.5);

    if (s.status !== 'playing') {
      this._updateParticles(dt);
      this._updateStamps(dt);
      this.sound.updateFlightBed(0.5, s.stormIntensity, false);
      this._emitHud();
      return;
    }

    // Phase director (~15-16s per distinct rhythm)
    const curPhase = PHASES[s.phaseIndex];
    s.phaseElapsed += dt;
    if (s.phaseElapsed >= curPhase.duration) {
      s.phaseElapsed = 0;
      s.phaseIndex = (s.phaseIndex + 1) % PHASES.length;
      const next = PHASES[s.phaseIndex];
      s.phaseId = next.id;
      this._announcePhase(next, 3.1);
    }
    s.stormIntensity += (PHASES[s.phaseIndex].stormTarget - s.stormIntensity) * Math.min(1, dt * 1.1);

    // Dash decay & recharge
    if (s.dashActive > 0) {
      s.dashActive = Math.max(0, s.dashActive - dt * 1.15);
    } else {
      s.dashCharge = Math.min(1, s.dashCharge + dt * 0.14);
    }

    // Combo decay
    if (s.combo > 1) {
      s.comboTimer -= dt;
      if (s.comboTimer <= 0) {
        s.combo = 1;
      }
    }

    // World forward speed
    const phaseSpeedBoost = s.phaseId === 'tailwind' ? 1.24 : (s.phaseId === 'surge' ? 1.1 : 1.0);
    const targetSpeed = s.baseSpeed * phaseSpeedBoost * (1 + s.dashActive * 0.52);
    s.speed += (targetSpeed - s.speed) * Math.min(1, dt * 5);
    s.worldX += s.speed * dt;
    s.distance += (s.speed * dt) / 14;
    s.score += Math.floor(s.speed * dt * 0.045);

    // Storm wall dynamics: steadily advances, retreats when dashing or high speed
    const creepRate = (s.phaseId === 'surge' ? 30 : 18) * s.speedScale;
    const retreatRate = s.dashActive > 0 ? 74 : (s.phaseId === 'tailwind' ? 20 : 0);
    s.stormWallX = Math.max(105, Math.min(430, s.stormWallX + (creepRate - retreatRate) * dt));

    this._updatePlane(dt);
    this._updateSpawners(dt);
    this._updateEntities(dt);
    this._updateParticles(dt);
    this._updateStamps(dt);

    // Lighthouse victory check
    if (s.distance >= s.routeLength) {
      s.distance = s.routeLength;
      s.status = 'won';
      s.score += 1000 + s.deliveries * 150;
      this.sound.playFanfare();
      this.spawnBurst(1080, 390, 28, '#ffd773', 'spark', 'front', 260);
      this.spawnBurst(960, 310, 22, '#f26a52', 'spark', 'front', 230);
    }

    this.sound.updateFlightBed(s.speed / 295, s.stormIntensity, true);
    this._emitHud();
  }

  _updatePlane(dt) {
    const s = this.state;
    const p = s.plane;

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    // Cargo reload
    if (p.cargo < p.maxCargo) {
      p.reloadTimer -= dt;
      if (p.reloadTimer <= 0) {
        p.cargo += 1;
        p.reloadTimer = 1.05;
      }
    }

    // Keyboard steering overrides pointer temporarily
    let kx = 0;
    let ky = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) kx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) kx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) ky -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) ky += 1;

    const minX = Math.max(210, s.stormWallX + 42);
    const maxX = 955;
    const minY = 96;
    const maxY = 482;

    if (kx !== 0 || ky !== 0) {
      this.pointer.active = false;
      const moveSpeed = 420;
      p.vx += (kx * moveSpeed - p.vx) * Math.min(1, dt * 10);
      p.vy += (ky * moveSpeed - p.vy) * Math.min(1, dt * 10);
    } else if (this.pointer.active) {
      const tx = Math.max(minX, Math.min(maxX, this.pointer.x));
      const ty = Math.max(minY, Math.min(maxY, this.pointer.y));
      p.vx = (tx - p.x) * 6.4;
      p.vy = (ty - p.y) * 6.8;
    } else {
      // Gentle living idle cruise motion so plane never looks frozen
      const idleY = 268 + Math.sin(s.time * 2.1) * 18;
      p.vx *= Math.pow(0.08, dt);
      p.vy = (idleY - p.y) * 2.2;
    }

    p.x = Math.max(150, Math.min(maxX, p.x + p.vx * dt));
    p.y = Math.max(minY, Math.min(maxY, p.y + p.vy * dt));

    const targetTilt = Math.max(-0.34, Math.min(0.32, p.vy * 0.00085 + (s.dashActive > 0 ? -0.04 : 0)));
    p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 11);

    // Exhaust smoke puffs from cowling manifold
    p.exhaustTimer -= dt;
    if (p.exhaustTimer <= 0) {
      p.exhaustTimer = s.dashActive > 0 ? 0.032 : 0.068;
      s.particles.push({
        x: p.x + 34,
        y: p.y - 6,
        vx: -s.speed * 0.55 - 40,
        vy: -14 + (Math.random() - 0.5) * 16,
        size: s.dashActive > 0 ? 6.5 : 5,
        color: s.dashActive > 0 ? 'rgba(255, 224, 168, 0.72)' : 'rgba(232, 226, 218, 0.52)',
        alpha: 0.65,
        life: 0.42,
        maxLife: 0.42,
        rot: 0,
        vrot: 0,
        kind: 'smoke',
        layer: 'back',
      });
    }

    // Update trailing physics scarf attached behind pilot's neck
    const anchorX = p.x - 14;
    const anchorY = p.y - 23;
    p.scarf[0].x = anchorX;
    p.scarf[0].y = anchorY;
    for (let i = 1; i < p.scarf.length; i += 1) {
      const prev = p.scarf[i - 1];
      const cur = p.scarf[i];
      const targetX = prev.x - 13.5 - s.dashActive * 4;
      const flutter = Math.sin(s.time * 22 - i * 0.85) * (3.8 + i * 0.65);
      const targetY = prev.y + flutter * 0.45 - p.vy * 0.014;
      cur.x += (targetX - cur.x) * Math.min(1, dt * 26);
      cur.y += (targetY - cur.y) * Math.min(1, dt * 22);
    }

    // Storm wall catch-up damage check
    if (s.stormWallX > p.x - 76 && p.invuln <= 0) {
      this._damagePlane('SQUALL BURN', true);
      s.stormWallX = Math.max(120, s.stormWallX - 65);
      p.x = Math.min(maxX, p.x + 56);
    }
  }

  _updateSpawners(dt) {
    const s = this.state;
    const remaining = s.routeLength - s.distance;
    if (remaining < 95) return; // Clear approach to the lighthouse!

    // Village cottages (alternating normal & glowing delivery targets)
    s.timers.house -= dt;
    if (s.timers.house <= 0) {
      s.timers.house = 1.65 + Math.random() * 0.75;
      const isTarget = Math.random() < 0.66;
      s.houses.push(this._makeHouse(W + 110, isTarget));
    }

    // Golden wind rings
    s.timers.ring -= dt;
    if (s.timers.ring <= 0) {
      const isTailwind = s.phaseId === 'tailwind';
      s.timers.ring = isTailwind ? 0.95 : (2.35 + Math.random() * 1.1);
      const ry = 148 + Math.random() * 245;
      s.rings.push(this._makeRing(W + 90, ry));
    }

    // Spinning wooden windmills
    s.timers.windmill -= dt;
    if (s.timers.windmill <= 0) {
      s.timers.windmill = s.phaseId === 'tailwind' ? 7.5 : (4.8 + Math.random() * 2.5);
      s.windmills.push(this._makeWindmill(W + 120));
    }

    // Gull flocks
    s.timers.gull -= dt;
    if (s.timers.gull <= 0) {
      const heavyGulls = s.phaseId === 'gulls' || s.phaseId === 'surge';
      s.timers.gull = heavyGulls ? (2.1 + Math.random() * 1.2) : (5.5 + Math.random() * 2.6);
      this._spawnGullFlock(W + 80, 145 + Math.random() * 240);
    }

    // Lightning telegraphs (frequent in Lightning Alley & Storm Surge)
    if (s.phaseId === 'lightning' || s.phaseId === 'surge') {
      s.timers.lightning -= dt;
      if (s.timers.lightning <= 0) {
        s.timers.lightning = s.phaseId === 'lightning' ? (1.85 + Math.random() * 0.8) : (2.6 + Math.random() * 1.0);
        const lx = Math.max(s.stormWallX + 140, Math.min(W - 140, s.plane.x + 120 + (Math.random() - 0.35) * 320));
        this._spawnLightning(lx);
      }
    }
  }

  _updateEntities(dt) {
    const s = this.state;
    const p = s.plane;
    const worldDx = s.speed * dt;

    // Houses
    for (let i = s.houses.length - 1; i >= 0; i -= 1) {
      const h = s.houses[i];
      h.x -= worldDx * 0.72;
      if (h.x < -160) s.houses.splice(i, 1);
    }

    // Windmills
    for (let i = s.windmills.length - 1; i >= 0; i -= 1) {
      const m = s.windmills[i];
      m.x -= worldDx * 0.78;
      m.angle += m.spinSpeed * dt;

      const dist = Math.hypot(p.x - m.x, p.y - m.hubY);
      if (dist < m.bladeRadius + 24 && p.invuln <= 0) {
        this._damagePlane('BLADE CLIP');
      } else if (!m.nearMissed && dist < m.bladeRadius + 66 && m.x < p.x - 10) {
        m.nearMissed = true;
        this._triggerNearMiss(p.x, p.y - 44, '#ffe194');
      }

      if (m.x < -140) s.windmills.splice(i, 1);
    }

    // Golden Mail Rings
    for (let i = s.rings.length - 1; i >= 0; i -= 1) {
      const r = s.rings[i];
      r.x -= worldDx * 0.92;
      if (r.collected) {
        r.collectTimer += dt;
        if (r.collectTimer > 0.45) s.rings.splice(i, 1);
        continue;
      }

      const ry = r.y + Math.sin(s.time * 3.2 + r.phase) * 6;
      if (Math.abs(p.x + 28 - r.x) < 42 && Math.abs(p.y - ry) < r.radius + 16) {
        r.collected = true;
        s.combo = Math.min(8, s.combo + 1);
        s.bestCombo = Math.max(s.bestCombo, s.combo);
        s.comboTimer = 5.5;
        const pts = 120 * s.combo;
        s.score += pts;
        s.dashCharge = Math.min(1, s.dashCharge + 0.34);
        s.dashActive = Math.max(s.dashActive, 0.58);
        s.stormWallX = Math.max(105, s.stormWallX - 48);
        p.cargo = Math.min(p.maxCargo, p.cargo + 1);

        this.sound.playRing(s.combo);
        this.spawnBurst(r.x, ry, 16, '#ffd872', 'spark', 'front', 210);
        this.addStamp(r.x, ry - 48, `TAILWIND +${pts}`, { bg: '#fff3d2', border: '#c98828', color: '#7d4a0f' });
      }
      if (r.x < -90) s.rings.splice(i, 1);
    }

    // Seagull Flocks
    for (let i = s.gulls.length - 1; i >= 0; i -= 1) {
      const g = s.gulls[i];
      g.x += (g.vx - worldDx * 0.45) * dt;
      g.y += g.vy * dt + Math.sin(s.time * 4 + g.phase) * 14 * dt;

      const dist = Math.hypot(p.x + 12 - g.x, p.y - g.y);
      if (dist < 34 && p.invuln <= 0) {
        this._damagePlane('GULL STRIKE');
        this.spawnBurst(g.x, g.y, 10, '#fff9ee', 'feather', 'front', 160);
        s.gulls.splice(i, 1);
        continue;
      }
      if (!g.scattered && dist < 86) {
        g.scattered = true;
        g.vy = g.y < p.y ? -155 : 155;
        this.spawnBurst(g.x, g.y, 5, '#fff9ee', 'feather', 'front', 110);
        if (!g.nearMissed && p.invuln <= 0) {
          g.nearMissed = true;
          this._triggerNearMiss(p.x + 10, p.y - 48, '#fff7e4');
        }
      }
      if (g.x < -80 || g.y < -60 || g.y > H + 40) s.gulls.splice(i, 1);
    }

    // Dropped Parcels
    for (let i = s.parcels.length - 1; i >= 0; i -= 1) {
      const pc = s.parcels[i];
      pc.age += dt;
      if (pc.age > 0.16) {
        pc.chuteOpen = Math.min(1, pc.chuteOpen + dt * 5.2);
      }
      const fallTarget = pc.chuteOpen > 0.5 ? 148 : 340;
      pc.vy += (fallTarget - pc.vy) * Math.min(1, dt * 4.5);
      pc.vx *= Math.pow(0.42, dt);
      pc.x += (pc.vx - worldDx * 0.32) * dt;
      pc.y += pc.vy * dt;

      // Check delivery hit against target rooftops
      let landed = false;
      for (const h of s.houses) {
        if (!h.isTarget || h.delivered) continue;
        if (Math.abs(pc.x - h.x) < h.w * 0.64 && pc.y >= h.y - h.h - 24 && pc.y <= h.y + 8) {
          h.delivered = true;
          landed = true;
          s.deliveries += 1;
          s.combo = Math.min(8, s.combo + 1);
          s.bestCombo = Math.max(s.bestCombo, s.combo);
          s.comboTimer = 6.0;
          const pts = 250 * s.combo;
          s.score += pts;
          s.dashCharge = Math.min(1, s.dashCharge + 0.25);
          s.stormWallX = Math.max(105, s.stormWallX - 24);

          this.sound.playDelivered(s.combo);
          this.spawnBurst(h.x, h.y - h.h - 8, 20, '#ffd874', 'spark', 'front', 210);
          this.spawnBurst(h.x, h.y - h.h - 14, 10, '#f26a52', 'spark', 'front', 140);
          this.addStamp(h.x, h.y - h.h - 54, `DELIVERED +${pts}`);
          break;
        }
      }

      if (landed || pc.y > H - 45) {
        if (!landed) {
          this.spawnBurst(pc.x, H - 55, 6, '#c7b59a', 'smoke', 'front', 65);
        }
        s.parcels.splice(i, 1);
      }
    }

    // Lightning Telegraphs & Strikes
    for (let i = s.lightnings.length - 1; i >= 0; i -= 1) {
      const lt = s.lightnings[i];
      lt.x -= worldDx * 0.42;
      for (const pt of lt.segments) pt.x -= worldDx * 0.42;
      for (const br of lt.branches) {
        for (const pt of br) pt.x -= worldDx * 0.42;
      }

      lt.timer -= dt;
      if (lt.state === 'telegraph' && lt.timer <= 0) {
        lt.state = 'strike';
        lt.timer = 0.28;
        s.lightningFlash = 0.72;
        s.shake = Math.max(s.shake, 7.5);
        this.sound.playThunder();
        this.spawnBurst(lt.x, 555, 14, '#fff2c2', 'spark', 'front', 240);
      } else if (lt.state === 'strike') {
        const dx = Math.abs(p.x - lt.x);
        if (!lt.hitApplied && dx < 42 && p.invuln <= 0) {
          lt.hitApplied = true;
          this._damagePlane('LIGHTNING HIT');
        } else if (!lt.nearMissed && dx >= 42 && dx < 126 && p.invuln <= 0) {
          lt.nearMissed = true;
          this._triggerNearMiss(p.x, p.y - 52, '#d8ebff');
        }
        if (lt.timer <= 0) s.lightnings.splice(i, 1);
      }
    }
  }

  _triggerNearMiss(x, y, sparkColor) {
    const s = this.state;
    s.slowMo = 0.24;
    s.shake = Math.max(s.shake, 5.2);
    const pts = 120 + (s.combo - 1) * 30;
    s.score += pts;
    s.dashCharge = Math.min(1, s.dashCharge + 0.16);
    this.sound.playNearMiss();
    this.spawnBurst(x, y + 25, 10, sparkColor, 'spark', 'front', 165);
    this.addStamp(x, y, `CLOSE CALL +${pts}`, { bg: '#f2f7ff', border: '#3e6aa3', color: '#214573' });
  }

  _damagePlane(reason, fromStorm = false) {
    const s = this.state;
    const p = s.plane;
    p.hull -= 1;
    p.invuln = 1.4;
    s.combo = 1;
    s.hitFlash = 0.85;
    s.shake = 10.5;
    if (!fromStorm) {
      s.stormWallX = Math.min(410, s.stormWallX + 44);
    }
    this.sound.playHit();
    this.spawnBurst(p.x, p.y, 18, '#ff9468', 'spark', 'front', 220);
    this.addStamp(p.x, p.y - 54, reason, { bg: '#fbe0dc', border: '#a82521', color: '#7d1613' });

    if (p.hull <= 0) {
      s.status = 'gameover';
    }
  }

  _updateParticles(dt) {
    const pts = this.state.particles;
    for (let i = pts.length - 1; i >= 0; i -= 1) {
      const pt = pts[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'feather') {
        pt.vy += 45 * dt;
        pt.vx *= Math.pow(0.4, dt);
        pt.rot += pt.vrot * dt;
      } else if (pt.kind === 'spark') {
        pt.vy += 260 * dt;
      }
      if (pt.life <= 0) pts.splice(i, 1);
    }
  }

  _updateStamps(dt) {
    const st = this.state.stamps;
    for (let i = st.length - 1; i >= 0; i -= 1) {
      st[i].life -= dt;
      st[i].y += st[i].vy * dt;
      st[i].vy *= Math.pow(0.35, dt);
      if (st[i].life <= 0) st.splice(i, 1);
    }
  }

  _emitHud() {
    if (!this.onHudUpdate) return;
    const s = this.state;
    const stormGapPx = Math.max(0, Math.round((s.plane.x - 76) - s.stormWallX));
    this.onHudUpdate({
      status: s.status,
      route: s.route,
      hull: s.plane.hull,
      maxHull: s.plane.maxHull,
      dashCharge: s.dashCharge,
      deliveries: s.deliveries,
      parcelGoal: s.parcelGoal,
      distance: Math.round(s.distance),
      routeLength: s.routeLength,
      stormGapMeters: Math.round(stormGapPx * 0.45),
      stormFrac: Math.min(0.86, Math.max(0.08, (s.stormWallX - 80) / 480)),
      planeFrac: Math.min(0.92, Math.max(0.18, s.distance / s.routeLength)),
      score: s.score,
      combo: s.combo,
      bestCombo: s.bestCombo,
      bannerTitle: s.bannerTimer > 0 ? s.bannerTitle : '',
      bannerSub: s.bannerTimer > 0 ? s.bannerSub : '',
      showHint: s.hintTimer > 0 && !this.shotMode,
    });
  }

  // Deterministic staged screenshot scenes (?shot=1, ?shot=2, ?shot=3)
  applyShotPreset(shotId) {
    this.shotMode = shotId;
    this.reset(1, true);
    const s = this.state;
    s.hintTimer = 0;
    s.bannerTimer = 0;
    s.houses = [];
    s.rings = [];
    s.windmills = [];
    s.gulls = [];
    s.parcels = [];
    s.lightnings = [];
    s.particles = [];
    s.stamps = [];

    const setScarf = (px, py, stretch = 15, lift = -24) => {
      s.plane.scarf = Array.from({ length: 8 }, (_, i) => ({
        x: px - 14 - i * stretch,
        y: py + lift - i * 1.4 + Math.sin(i * 0.9) * (4.5 + i * 0.7),
      }));
    };

    const burstOutward = (x, y, count, color, kind, speed, stepSec = 0.14) => {
      const before = s.particles.length;
      this.spawnBurst(x, y, count, color, kind, 'front', speed);
      for (let i = before; i < s.particles.length; i += 1) {
        const pt = s.particles[i];
        pt.x += pt.vx * stepSec;
        pt.y += pt.vy * stepSec + (kind === 'spark' ? 0.5 * 260 * stepSec * stepSec : 0);
      }
    };

    if (shotId === '1') {
      // Shot 1: Mid-action parcel delivery + storm wall close
      s.time = 12.4;
      s.worldX = 6400;
      s.distance = 1120;
      s.deliveries = 5;
      s.score = 2840;
      s.combo = 3;
      s.bestCombo = 3;
      s.dashCharge = 0.82;
      s.stormWallX = 288;
      s.stormIntensity = 0.54;
      s.forceStormVeins = true;
      s.phaseId = 'calm';

      s.plane.x = 618;
      s.plane.y = 242;
      s.plane.vy = 32;
      s.plane.tilt = 0.07;
      s.plane.cargo = 2;
      setScarf(618, 242, 15.5, -24);

      // Village cottages: one freshly delivered behind, one glowing active target directly under parachute!
      const deliveredHouse = this._makeHouse(464, true);
      deliveredHouse.delivered = true;
      const targetHouse = this._makeHouse(768, true);
      s.houses.push(deliveredHouse, targetHouse, this._makeHouse(1028, false));

      // Parachute parcel descending right onto target roof with graceful drop trail
      s.parcels.push({
        id: 901,
        x: 752,
        y: 396,
        vx: 12,
        vy: 140,
        age: 0.9,
        chuteOpen: 1.0,
        trail: [
          { x: 642, y: 274 },
          { x: 682, y: 306 },
          { x: 718, y: 344 },
          { x: 742, y: 374 },
        ],
      });

      // Golden ring gleaming cleanly left of the sun + spinning windmill on far right coast
      s.rings.push(this._makeRing(938, 212));
      const wm = this._makeWindmill(1152);
      wm.angle = 0.48;
      s.windmills.push(wm);

      // Exhaust puffs + delivery roof celebration sparks + stamp
      for (let i = 0; i < 6; i += 1) {
        s.particles.push({
          x: 592 - i * 34,
          y: 234 + i * 2.5,
          vx: -140,
          vy: -8,
          size: 5.5 + i * 1.2,
          color: 'rgba(238, 230, 218, 0.56)',
          alpha: 0.65 - i * 0.08,
          life: 0.35,
          maxLife: 0.42,
          kind: 'smoke',
          layer: 'back',
        });
      }
      burstOutward(464, 496, 22, '#ffd974', 'spark', 220, 0.16);
      burstOutward(464, 502, 10, '#f0674f', 'spark', 155, 0.14);
      s.stamps.push({
        x: 468,
        y: 432,
        vy: 0,
        text: 'DELIVERED +750',
        angle: -0.05,
        bg: '#fbf0d9',
        border: '#c23b31',
        color: '#9a261f',
        life: 1.1,
        maxLife: 1.35,
      });
    } else if (shotId === '2') {
      // Shot 2: Lightning Alley near-miss
      s.time = 24.8;
      s.worldX = 11200;
      s.distance = 890;
      s.deliveries = 4;
      s.score = 2160;
      s.combo = 2;
      s.bestCombo = 3;
      s.plane.hull = 2;
      s.dashCharge = 0.64;
      s.stormWallX = 264;
      s.stormIntensity = 0.78;
      s.forceStormVeins = true;
      s.phaseId = 'lightning';
      s.lightningFlash = 0.14;
      this._announcePhase(PHASES[2], 3.0);

      s.plane.x = 556;
      s.plane.y = 270;
      s.plane.vy = -175;
      s.plane.tilt = -0.22;
      s.plane.cargo = 3;
      setScarf(556, 270, 15.5, -24);

      // Active dramatic jagged lightning strike cleanly right of the banner!
      const boltX = 824;
      s.lightnings.push({
        id: 910,
        x: boltX,
        topY: 132,
        state: 'strike',
        telegraphDuration: 1.25,
        timer: 0.24,
        segments: [
          { x: boltX, y: 132 },
          { x: boltX - 18, y: 186 },
          { x: boltX + 16, y: 244 },
          { x: boltX - 24, y: 306 },
          { x: boltX + 20, y: 368 },
          { x: boltX - 16, y: 432 },
          { x: boltX + 14, y: 496 },
          { x: boltX - 4, y: 560 },
        ],
        branches: [
          [{ x: boltX + 16, y: 244 }, { x: boltX + 54, y: 278 }, { x: boltX + 76, y: 316 }],
          [{ x: boltX - 24, y: 306 }, { x: boltX - 62, y: 344 }, { x: boltX - 84, y: 382 }],
          [{ x: boltX + 20, y: 368 }, { x: boltX + 56, y: 406 }, { x: boltX + 72, y: 446 }],
        ],
      });
      // Second crackling telegraph column cleanly below top-right Score panel
      s.lightnings.push({
        id: 911,
        x: 1036,
        topY: 132,
        state: 'telegraph',
        telegraphDuration: 1.25,
        timer: 0.42,
        segments: [],
        branches: [],
      });

      // Scattering coastal gull flock cleanly placed between strike & telegraph
      const gullCoords = [
        [912, 294], [946, 266], [954, 322], [986, 286], [992, 344],
      ];
      gullCoords.forEach(([gx, gy], idx) => {
        s.gulls.push({ id: 920 + idx, x: gx, y: gy, vx: -130, vy: 0, scale: 1.06, phase: idx * 0.9 });
      });
      s.houses.push(this._makeHouse(430, false), this._makeHouse(655, true), this._makeHouse(1118, true));

      // Outward near-miss sparks + scattered gull feathers + CLOSE CALL stamp
      burstOutward(670, 268, 18, '#d8ebff', 'spark', 200, 0.14);
      burstOutward(824, 548, 20, '#fff0b8', 'spark', 240, 0.15);
      burstOutward(655, 292, 9, '#fff8ea', 'feather', 145, 0.18);
      s.stamps.push({
        x: 554,
        y: 174,
        vy: 0,
        text: 'CLOSE CALL +150',
        angle: -0.06,
        bg: '#f2f7ff',
        border: '#3e6aa3',
        color: '#214573',
        life: 1.15,
        maxLife: 1.35,
      });
    } else if (shotId === '3') {
      // Shot 3: Tailwind Sprint rings toward the coastal lighthouse
      s.time = 36.2;
      s.worldX = 16800;
      s.distance = 1520;
      s.deliveries = 7;
      s.score = 4380;
      s.combo = 4;
      s.bestCombo = 4;
      s.dashCharge = 0.92;
      s.dashActive = 0.92;
      s.stormWallX = 166;
      s.stormIntensity = 0.24;
      s.forceStormVeins = true;
      s.forceLighthouseX = 1152;
      s.phaseId = 'tailwind';
      this._announcePhase(PHASES[3], 3.0);

      s.plane.x = 534;
      s.plane.y = 266;
      s.plane.vy = -24;
      s.plane.tilt = -0.05;
      s.plane.cargo = 3;
      setScarf(534, 266, 16.5, -24);

      // Ring just threaded (bursting golden halo) + two glowing rings arcing ahead toward the lighthouse
      const r1 = this._makeRing(512, 268);
      r1.collected = true;
      r1.collectTimer = 0.14;
      const r2 = this._makeRing(774, 224);
      r2.phase = 0;
      const r3 = this._makeRing(962, 264);
      r3.phase = 1.1;
      s.rings.push(r1, r2, r3);

      // Sunlit village & windmill below
      const h1 = this._makeHouse(388, true);
      h1.delivered = true;
      s.houses.push(h1, this._makeHouse(654, true), this._makeHouse(918, false));
      const wm = this._makeWindmill(810);
      wm.angle = 0.95;
      s.windmills.push(wm);

      burstOutward(518, 268, 26, '#ffde7d', 'spark', 245, 0.16);
      burstOutward(518, 268, 12, '#f26a52', 'spark', 180, 0.14);
      for (let i = 0; i < 6; i += 1) {
        s.particles.push({
          x: 494 - i * 38,
          y: 256 + (i % 2 === 0 ? -4 : 4),
          vx: -180,
          vy: 0,
          size: 6 + i * 0.9,
          color: 'rgba(255, 226, 168, 0.62)',
          alpha: 0.7 - i * 0.09,
          life: 0.36,
          maxLife: 0.42,
          kind: 'smoke',
          layer: 'back',
        });
      }
      s.stamps.push({
        x: 472,
        y: 172,
        vy: 0,
        text: 'TAILWIND +480',
        angle: -0.04,
        bg: '#fff3d2',
        border: '#c98828',
        color: '#7d4a0f',
        life: 1.15,
        maxLife: 1.35,
      });
    }

    this._emitHud();
  }
}
