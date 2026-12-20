// Flight dynamics, dual-route choice system (1 Safe +6L / 2 Risky +9L),
// BEST 62% cruise economy fuel curve, autopilot for title screen, ring pass & particles,
// runway touchdown grading, and multi-leg postal progression.

import { clamp, lerp, basisFromEuler } from './math3d.js';
import { LEGS, buildWorld, sampleTerrainY, WATER_Y } from './world.js';

export const BEST_THROTTLE = 0.62;

export function getActiveRoute(state) {
  return state.leg.routes[state.selectedRoute] || state.leg.routes[0];
}

export function createGameState(legIndex = 0, mode = 'title') {
  const leg = LEGS[legIndex % LEGS.length];
  const world = buildWorld(leg);
  const defaultRoute = leg.routes[0];

  const state = {
    mode, // 'title' | 'playing' | 'paused' | 'debrief' | 'crashed'
    cameraMode: 'chase', // 'chase' | 'cockpit'
    legIndex: legIndex % LEGS.length,
    leg,
    world,
    selectedRoute: 0, // 0 = Kelda Strip (safe +6L), 1 = The Light (risky +9L)
    routeConfirmed: false,
    routeDecisionOpen: true,
    time: 0,
    timeRemaining: leg.timeLimit,
    plane: {
      x: leg.start.x,
      y: leg.start.y,
      z: leg.start.z,
      yaw: leg.start.yaw,
      pitch: leg.start.pitch,
      roll: leg.start.roll,
      speed: leg.start.speed, // m/s (1 m/s = 3.6 km/h -> 42.2 m/s ~ 152 km/h)
      vy: 0,
      throttle: BEST_THROTTLE,
      rpm: 2150,
      fuel: leg.fuelStart,
      fuelMax: 12.0,
      flaps: false,
      brakes: false,
      onGround: false,
      propAngle: 0,
      stallWarning: false,
      gearOk: true,
      wingOk: true,
      tailOk: true,
      ecoCruise: true,
    },
    camera: {
      eye: { x: leg.start.x - 10, y: leg.start.y + 7.5, z: leg.start.z - 22 },
      rollLag: 0,
      shake: 0,
    },
    rings: defaultRoute.rings.map((r, i) => ({
      ...r,
      index: i,
      passed: false,
      pulse: i * 1.1,
    })),
    nextRingIndex: 0,
    particles: [],
    windStreaks: [],
    trails: { left: [], right: [] },
    ringFlash: 0,
    bannerText: '',
    bannerTimer: 0,
    debrief: null,
    input: {
      pitchUp: false,
      pitchDown: false,
      rollLeft: false,
      rollRight: false,
      yawLeft: false,
      yawRight: false,
      throttleUp: false,
      throttleDown: false,
      brakes: false,
      mouseActive: false,
      mouseX: 0,
      mouseY: 0,
    },
    events: [],
  };

  for (let i = 0; i < 16; i++) {
    state.windStreaks.push({
      ox: Math.sin(i * 7.3) * 22,
      oy: Math.cos(i * 4.1) * 9,
      oz: 12 + (i / 16) * 58,
      len: 4 + (i % 4) * 2.2,
    });
  }

  return state;
}

export function selectRoute(state, routeIdx) {
  const clampedIdx = clamp(routeIdx, 0, state.leg.routes.length - 1);
  state.selectedRoute = clampedIdx;
  state.routeConfirmed = true;
  const route = state.leg.routes[clampedIdx];
  state.rings = route.rings.map((r, i) => ({
    ...r,
    index: i,
    passed: false,
    pulse: i * 1.1,
  }));
  state.nextRingIndex = 0;
  state.bannerText = `ROUTE ${route.id}: ${route.name} (+${route.fuelBonus}L ${route.riskLabel.toUpperCase()})`;
  state.bannerTimer = 2.6;
  state.events.push({ type: 'ring' });
}

export function resetLeg(state, legIndex = state.legIndex, mode = 'playing') {
  const next = createGameState(legIndex, mode);
  next.cameraMode = state.cameraMode;
  Object.assign(state, next);
}

export function toggleCamera(state) {
  state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  state.bannerText = state.cameraMode === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW';
  state.bannerTimer = 1.4;
}

export function spawnBurst(state, x, y, z, color, count = 28, speed = 28) {
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2 + (i % 3) * 0.25;
    const elev = ((i % 5) - 2) * 0.34;
    const spd = speed * (0.45 + ((i * 37) % 100) / 140);
    state.particles.push({
      x,
      y,
      z,
      vx: Math.cos(theta) * Math.cos(elev) * spd,
      vy: Math.sin(elev) * spd + 4,
      vz: Math.sin(theta) * Math.cos(elev) * spd,
      life: 1.0,
      maxLife: 0.75 + ((i * 19) % 10) * 0.06,
      size: 4 + (i % 4) * 2.2,
      color,
    });
  }
}

export function runwayLocalCoords(plane, rw) {
  const dx = plane.x - rw.x;
  const dz = plane.z - rw.z;
  const cy = Math.cos(-rw.yaw);
  const sy = Math.sin(-rw.yaw);
  return {
    lx: dx * cy - dz * sy,
    lz: dx * sy + dz * cy,
  };
}

export function getActiveTarget(state) {
  const route = getActiveRoute(state);
  const ring = state.rings.find((r) => !r.passed);
  if (ring) {
    return {
      kind: 'ring',
      x: ring.x,
      y: ring.y,
      z: ring.z,
      label: route.name,
    };
  }
  const rw = route.runway;
  return {
    kind: 'runway',
    x: rw.x,
    y: rw.y + 14,
    z: rw.z - rw.length * 0.22,
    label: route.name,
  };
}

function updateAutopilot(state, dt) {
  const p = state.plane;
  const t = state.time;
  const targetRoll = Math.sin(t * 0.36) * 0.22 + 0.14;
  const targetPitch = Math.sin(t * 0.25 + 0.4) * 0.04;
  p.roll = lerp(p.roll, targetRoll, clamp(dt * 2.2, 0, 1));
  p.pitch = lerp(p.pitch, targetPitch, clamp(dt * 2.0, 0, 1));
  p.yaw += p.roll * 0.12 * dt;
  p.speed = lerp(p.speed, 42.2, dt);
  p.throttle = BEST_THROTTLE;
  p.rpm = 1200 + p.throttle * 1550;

  const basis = basisFromEuler(p.yaw, p.pitch, p.roll);
  p.x += basis.forward.x * p.speed * dt;
  p.y = clamp(p.y + basis.forward.y * p.speed * dt, 185, 290);
  p.z += basis.forward.z * p.speed * dt;
  if (p.z > 420) {
    p.z = state.leg.start.z;
    p.x = state.leg.start.x;
    p.y = state.leg.start.y;
    p.yaw = state.leg.start.yaw;
    state.trails.left = [];
    state.trails.right = [];
  }
}

export function stepGame(state, rawDt) {
  const dt = clamp(rawDt, 0.001, 0.05);
  state.events.length = 0;

  if (state.mode === 'paused') return;

  state.time += dt;

  // Drift clouds gently on all screens so the dawn world stays alive
  for (const c of state.world.clouds) {
    c.x += c.speed * dt;
    if (c.x > 2200) c.x = -2200;
  }

  if (state.ringFlash > 0) state.ringFlash = Math.max(0, state.ringFlash - dt * 1.9);
  if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  if (state.camera.shake > 0) state.camera.shake = Math.max(0, state.camera.shake - dt * 3.5);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vy -= 9.5 * dt;
    pt.life -= dt / pt.maxLife;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  const p = state.plane;
  p.propAngle += (18 + p.throttle * 36) * dt;

  if (state.mode === 'title') {
    updateAutopilot(state, dt);
    updateCamera(state, dt);
    return;
  }

  if (state.mode === 'debrief' || state.mode === 'crashed') {
    p.throttle = lerp(p.throttle, 0.08, dt * 2.5);
    p.rpm = lerp(p.rpm, 900, dt * 2.5);
    p.speed = Math.max(0, p.speed - 14 * dt);
    const basis = basisFromEuler(p.yaw, 0, 0);
    p.x += basis.forward.x * p.speed * dt;
    p.z += basis.forward.z * p.speed * dt;
    updateCamera(state, dt);
    return;
  }

  // Playing mode
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  if (state.timeRemaining <= 0) {
    state.mode = 'crashed';
    state.bannerText = 'MAIL DISPATCH WINDOW MISSED';
    state.bannerTimer = 4;
    return;
  }

  const inp = state.input;

  if (inp.throttleUp) p.throttle = clamp(p.throttle + 0.55 * dt, 0, 1);
  if (inp.throttleDown) p.throttle = clamp(p.throttle - 0.55 * dt, 0, 1);

  // BEST 62% throttle economy efficiency curve
  const ecoDist = Math.abs(p.throttle - BEST_THROTTLE);
  p.ecoCruise = ecoDist <= 0.055;
  const ecoMultiplier = p.ecoCruise ? 0.72 : 1.0 + Math.max(0, p.throttle - BEST_THROTTLE) * 0.9;
  const burnRate = (0.036 + p.throttle * 0.11) * ecoMultiplier;
  p.fuel = Math.max(0, p.fuel - burnRate * dt);
  const effectiveThrottle = p.fuel > 0 ? p.throttle : 0;
  p.rpm = lerp(p.rpm, 850 + effectiveThrottle * 1950 + (p.speed / 60) * 180, clamp(dt * 4, 0, 1));

  // Pitch, roll, yaw controls
  let pitchCmd = (inp.pitchUp ? 1 : 0) - (inp.pitchDown ? 1 : 0);
  let rollCmd = (inp.rollRight ? 1 : 0) - (inp.rollLeft ? 1 : 0);
  let yawCmd = (inp.yawRight ? 1 : 0) - (inp.yawLeft ? 1 : 0);

  if (inp.mouseActive) {
    rollCmd = clamp(rollCmd + inp.mouseX * 0.95, -1, 1);
    pitchCmd = clamp(pitchCmd - inp.mouseY * 0.85, -1, 1);
  }

  const pitchRate = 1.08;
  const rollRate = 1.55;
  if (Math.abs(pitchCmd) > 0.02) {
    p.pitch = clamp(p.pitch + pitchCmd * pitchRate * dt, -0.58, 0.55);
  } else {
    p.pitch = lerp(p.pitch, p.onGround ? 0 : -0.015, clamp(dt * 1.4, 0, 1));
  }

  if (Math.abs(rollCmd) > 0.02) {
    p.roll = clamp(p.roll + rollCmd * rollRate * dt, -0.88, 0.88);
  } else {
    p.roll = lerp(p.roll, 0, clamp(dt * 2.1, 0, 1));
  }

  p.yaw += (Math.sin(p.roll) * 0.62 + yawCmd * 0.55) * dt;

  const flapDrag = p.flaps ? 0.014 : 0;
  const brakeDrag = p.onGround && inp.brakes ? 24 : 0;
  const thrust = effectiveThrottle * 24.5;
  const aeroDrag = 0.0046 * p.speed * p.speed + flapDrag * p.speed * p.speed * 0.12;
  const gravityAccel = -Math.sin(p.pitch) * 14.2;
  const accel = thrust - aeroDrag + gravityAccel - brakeDrag;

  const minSpd = p.onGround ? 0 : 19;
  const maxSpd = p.flaps ? 48 : 66;
  p.speed = clamp(p.speed + accel * dt, minSpd, maxSpd);

  const stallSpeed = p.flaps ? 23 : 27;
  p.stallWarning = !p.onGround && p.speed < stallSpeed;
  const stallSink = p.stallWarning ? (stallSpeed - p.speed) * 1.1 : 0;

  const basis = basisFromEuler(p.yaw, p.pitch, p.roll);
  const prevY = p.y;
  p.x += basis.forward.x * p.speed * dt;
  p.z += basis.forward.z * p.speed * dt;
  p.y += (basis.forward.y * p.speed - stallSink - (p.flaps ? 1.4 : 0)) * dt;
  p.vy = (p.y - prevY) / dt;

  p.x = clamp(p.x, -1650, 1650);
  p.z = clamp(p.z, -1250, 2350);
  p.y = Math.min(p.y, 760);

  // Wingtip vapor trails
  if (p.speed > 34 && !p.onGround) {
    const lt = {
      x: p.x - basis.right.x * 16.5,
      y: p.y - basis.right.y * 16.5 + 2.6,
      z: p.z - basis.right.z * 16.5,
    };
    const rt = {
      x: p.x + basis.right.x * 16.5,
      y: p.y + basis.right.y * 16.5 + 2.6,
      z: p.z + basis.right.z * 16.5,
    };
    state.trails.left.push(lt);
    state.trails.right.push(rt);
    if (state.trails.left.length > 20) state.trails.left.shift();
    if (state.trails.right.length > 20) state.trails.right.shift();
  }

  for (const ws of state.windStreaks) {
    ws.oz -= (p.speed * 0.72 + 12) * dt;
    if (ws.oz < 4) {
      ws.oz = 68;
      ws.ox = Math.sin(state.time * 5.1 + ws.len * 9) * 24;
      ws.oy = Math.cos(state.time * 3.7 + ws.len * 4) * 11;
    }
  }

  // Auto-collapse decision overlay once well past the fork zone and confirmed
  if (state.routeConfirmed && p.z > 220) {
    state.routeDecisionOpen = false;
  }

  // Golden ring pass detection
  const activeRoute = getActiveRoute(state);
  for (const ring of state.rings) {
    if (ring.passed) continue;
    const d = Math.hypot(p.x - ring.x, p.y - ring.y, p.z - ring.z);
    if (d < ring.radius + 11) {
      ring.passed = true;
      state.routeConfirmed = true;
      state.routeDecisionOpen = false;
      state.nextRingIndex = state.rings.filter((r) => r.passed).length;
      state.ringFlash = 1.0;
      state.camera.shake = 0.25;
      state.bannerText =
        state.nextRingIndex === state.rings.length
          ? `ALL RINGS CLEARED — ALIGN FOR ${activeRoute.name}`
          : `WAYPOINT RING ${state.nextRingIndex}/${state.rings.length} CLEARED`;
      state.bannerTimer = 2.4;
      spawnBurst(state, ring.x, ring.y, ring.z, [255, 224, 114], 32, 34);
      state.events.push({ type: 'ring' });
    }
  }

  // Ground / runway / water contact detection (supports landing on EITHER route runway!)
  const groundY = Math.max(WATER_Y, sampleTerrainY(p.x, p.z, state.leg));
  const gearClearance = 3.4;

  let landedRoute = null;
  let landedLocal = null;
  for (let ri = 0; ri < state.leg.routes.length; ri++) {
    const rt = state.leg.routes[ri];
    const loc = runwayLocalCoords(p, rt.runway);
    if (Math.abs(loc.lx) <= rt.runway.width * 0.58 && Math.abs(loc.lz) <= rt.runway.length * 0.54) {
      landedRoute = rt;
      landedLocal = loc;
      state.selectedRoute = ri;
      break;
    }
  }

  if (p.y <= groundY + gearClearance) {
    p.y = groundY + gearClearance;
    const sinkRate = Math.abs(Math.min(0, p.vy));
    const bankOk = Math.abs(p.roll) < 0.36;

    if (landedRoute && sinkRate < 14.5 && bankOk) {
      p.onGround = true;
      p.stallWarning = false;
      p.roll = 0;
      p.pitch = 0.02;
      state.camera.shake = 0.35;
      spawnBurst(state, p.x, groundY + 1.5, p.z, [242, 236, 224], 22, 14);
      state.events.push({ type: 'touchdown' });

      const ringsHit = state.rings.filter((r) => r.passed).length;
      const ringsTotal = state.rings.length;
      const centerOffset = Math.abs(landedLocal.lx);
      const touchdownGrade =
        sinkRate < 4.2 ? 'BUTTER SMOOTH' : sinkRate < 7.8 ? 'CRISP LANDING' : 'FIRM TOUCHDOWN';

      let stars = 1;
      if (ringsHit >= Math.max(1, ringsTotal - 1) && sinkRate < 9.5 && centerOffset < 18) stars = 2;
      if (ringsHit === ringsTotal && sinkRate < 6.2 && centerOffset < 12) stars = 3;

      const fuelBonus = landedRoute.fuelBonus;
      const score = Math.round(
        ringsHit * 450 +
          fuelBonus * 65 +
          Math.max(0, 420 - sinkRate * 38) +
          Math.max(0, 260 - centerOffset * 10) +
          state.timeRemaining * 4 +
          p.fuel * 28
      );

      state.debrief = {
        legName: landedRoute.name,
        legSubtitle: state.leg.subtitle,
        routeTag: `${landedRoute.distanceLabel} · +${fuelBonus}L (${landedRoute.riskLabel})`,
        stars,
        grade: touchdownGrade,
        sinkRate: Number(sinkRate.toFixed(1)),
        touchdownKmh: Math.round(p.speed * 3.6),
        centerOffset: Number(centerOffset.toFixed(1)),
        ringsHit,
        ringsTotal,
        fuelLeft: Number(p.fuel.toFixed(1)),
        fuelBonus,
        timeLeft: Math.round(state.timeRemaining),
        score,
      };
      state.mode = 'debrief';
    } else if (groundY <= WATER_Y + 0.5) {
      p.gearOk = false;
      state.mode = 'crashed';
      state.camera.shake = 0.8;
      state.bannerText = 'WATER DITCHING — PRESS SPACE TO RETRY';
      state.bannerTimer = 5;
      spawnBurst(state, p.x, WATER_Y + 2, p.z, [170, 232, 245], 28, 22);
      state.events.push({ type: 'crash' });
    } else {
      p.gearOk = false;
      p.wingOk = sinkRate < 18;
      state.mode = 'crashed';
      state.camera.shake = 0.8;
      state.bannerText = landedRoute
        ? 'HARD IMPACT — FLARE GENTLY BEFORE TOUCHDOWN'
        : 'OFF-STRIP IMPACT — LAND ON A PAVED RUNWAY';
      state.bannerTimer = 5;
      spawnBurst(state, p.x, groundY + 2, p.z, [242, 168, 92], 26, 20);
      state.events.push({ type: 'crash' });
    }
  }

  updateCamera(state, dt);
}

function updateCamera(state, dt) {
  const p = state.plane;
  const basis = basisFromEuler(p.yaw, p.pitch, p.roll);

  // Balanced heroic 3/4 chase framing: full DP-27 plane (wings, tail, fuselage, gear) sits cleanly centered above HUD
  const distBack = state.mode === 'debrief' ? 35 : 31.5;
  const heightUp = state.mode === 'debrief' ? 10.2 : 9.4;
  const sideShift = state.mode === 'debrief' ? -5.8 : -5.4;
  const desiredEye = {
    x: p.x - basis.forward.x * distBack + basis.right.x * sideShift + basis.up.x * heightUp * 0.34,
    y: p.y + heightUp - basis.forward.y * distBack * 0.42,
    z: p.z - basis.forward.z * distBack + basis.right.z * sideShift + basis.up.z * heightUp * 0.34,
  };

  const smooth = clamp(dt * 8.5, 0, 1);
  state.camera.eye.x = lerp(state.camera.eye.x, desiredEye.x, smooth);
  state.camera.eye.y = lerp(state.camera.eye.y, desiredEye.y, smooth);
  state.camera.eye.z = lerp(state.camera.eye.z, desiredEye.z, smooth);
  state.camera.rollLag = lerp(state.camera.rollLag, p.roll * 0.2, clamp(dt * 5.0, 0, 1));
}
