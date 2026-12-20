// Flight physics, dual-route branch selection (Safe +6L vs Risky +9L),
// BEST 62% cruise economy fuel burn, waypoint ring scoring, runway touchdown evaluation,
// and scenic title-screen autopilot for DAWNPOST v4.

import { clamp, lerp, basisFromEuler } from './math3d.js';
import { LEGS, buildWorld, sampleTerrainY, WATER_Y } from './world.js';

export const BEST_THROTTLE = 0.62;

const AERO_CONFIG = {
  pitchAgility: 1.08,
  rollAgility: 1.55,
  bankTurnFactor: 0.62,
  rudderFactor: 0.55,
  maxThrust: 24.5,
  dragCoeff: 0.0046,
  flapDragBonus: 0.014,
  gravitySlope: 14.2,
  gearClearance: 3.4,
};

export function getActiveRoute(state) {
  return state.leg.routes[state.selectedRoute] ?? state.leg.routes[0];
}

function createInitialWindStreaks() {
  return Array.from({ length: 16 }, (_, idx) => ({
    ox: Math.sin(idx * 7.3) * 22,
    oy: Math.cos(idx * 4.1) * 9,
    oz: 12 + (idx / 16) * 58,
    len: 4 + (idx % 4) * 2.2,
  }));
}

function hydrateRings(route) {
  return route.rings.map((spec, idx) => ({
    x: spec.x,
    y: spec.y,
    z: spec.z,
    radius: spec.radius,
    index: idx,
    passed: false,
    pulse: idx * 1.1,
  }));
}

export function createGameState(legIdx = 0, initialMode = 'title') {
  const safeIdx = ((legIdx % LEGS.length) + LEGS.length) % LEGS.length;
  const leg = LEGS[safeIdx];
  const world = buildWorld(leg);
  const initialRoute = leg.routes[0];

  return {
    mode: initialMode,
    cameraMode: 'chase',
    legIndex: safeIdx,
    leg,
    world,
    selectedRoute: 0,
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
      speed: leg.start.speed,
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
      eye: { x: leg.start.x - 11.2, y: leg.start.y + 9.4, z: leg.start.z - 31.5 },
      rollLag: 0,
      shake: 0,
    },
    rings: hydrateRings(initialRoute),
    nextRingIndex: 0,
    particles: [],
    windStreaks: createInitialWindStreaks(),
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
}

export function resetLeg(state, legIdx = state.legIndex, nextMode = 'playing') {
  const prevCamMode = state.cameraMode;
  const fresh = createGameState(legIdx, nextMode);
  fresh.cameraMode = prevCamMode;
  Object.assign(state, fresh);
}

export function selectRoute(state, branchIdx) {
  const chosen = clamp(branchIdx, 0, state.leg.routes.length - 1);
  const route = state.leg.routes[chosen];
  state.selectedRoute = chosen;
  state.routeConfirmed = true;
  state.rings = hydrateRings(route);
  state.nextRingIndex = 0;
  state.bannerText = `ROUTE ${route.id}: ${route.name} (+${route.fuelBonus}L ${route.riskLabel.toUpperCase()})`;
  state.bannerTimer = 2.6;
  state.events.push({ type: 'ring' });
}

export function toggleCamera(state) {
  state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
  state.bannerText = state.cameraMode === 'cockpit' ? 'COCKPIT VIEW' : 'CHASE VIEW';
  state.bannerTimer = 1.4;
}

export function spawnBurst(state, cx, cy, cz, rgb, particleCount = 28, spreadSpeed = 28) {
  for (let i = 0; i < particleCount; i++) {
    const azim = (i / particleCount) * Math.PI * 2 + (i % 3) * 0.25;
    const pitch = ((i % 5) - 2) * 0.34;
    const vMag = spreadSpeed * (0.45 + ((i * 37) % 100) / 140);
    state.particles.push({
      x: cx,
      y: cy,
      z: cz,
      vx: Math.cos(azim) * Math.cos(pitch) * vMag,
      vy: Math.sin(pitch) * vMag + 4,
      vz: Math.sin(azim) * Math.cos(pitch) * vMag,
      life: 1.0,
      maxLife: 0.75 + ((i * 19) % 10) * 0.06,
      size: 4 + (i % 4) * 2.2,
      color: rgb,
    });
  }
}

export function runwayLocalCoords(craft, strip) {
  const dx = craft.x - strip.x;
  const dz = craft.z - strip.z;
  const c = Math.cos(-strip.yaw);
  const s = Math.sin(-strip.yaw);
  return {
    lx: dx * c - dz * s,
    lz: dx * s + dz * c,
  };
}

export function getActiveTarget(state) {
  const activeRoute = getActiveRoute(state);
  const nextRing = state.rings.find((item) => !item.passed);
  if (nextRing) {
    return { kind: 'ring', x: nextRing.x, y: nextRing.y, z: nextRing.z, label: activeRoute.name };
  }
  const strip = activeRoute.runway;
  return {
    kind: 'runway',
    x: strip.x,
    y: strip.y + 14,
    z: strip.z - strip.length * 0.22,
    label: activeRoute.name,
  };
}

function advanceEnvironment(state, dt) {
  for (const cloud of state.world.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 2200) cloud.x = -2200;
  }

  state.ringFlash = Math.max(0, state.ringFlash - dt * 1.9);
  state.bannerTimer = Math.max(0, state.bannerTimer - dt);
  state.camera.shake = Math.max(0, state.camera.shake - dt * 3.5);

  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z += pt.vz * dt;
    pt.vy -= 9.5 * dt;
    pt.life -= dt / pt.maxLife;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }
}

function stepScenicAutopilot(state, dt) {
  const craft = state.plane;
  const targetBank = Math.sin(state.time * 0.36) * 0.22 + 0.14;
  const targetNose = Math.sin(state.time * 0.25 + 0.4) * 0.04;
  craft.roll = lerp(craft.roll, targetBank, clamp(dt * 2.2, 0, 1));
  craft.pitch = lerp(craft.pitch, targetNose, clamp(dt * 2.0, 0, 1));
  craft.yaw += craft.roll * 0.12 * dt;
  craft.speed = lerp(craft.speed, 42.2, dt);
  craft.throttle = BEST_THROTTLE;
  craft.rpm = 1200 + craft.throttle * 1550;

  const basis = basisFromEuler(craft.yaw, craft.pitch, craft.roll);
  craft.x += basis.forward.x * craft.speed * dt;
  craft.y = clamp(craft.y + basis.forward.y * craft.speed * dt, 185, 290);
  craft.z += basis.forward.z * craft.speed * dt;

  if (craft.z > 420) {
    craft.x = state.leg.start.x;
    craft.y = state.leg.start.y;
    craft.z = state.leg.start.z;
    craft.yaw = state.leg.start.yaw;
    state.trails.left.length = 0;
    state.trails.right.length = 0;
  }
}

function syncChaseCamera(state, dt) {
  const craft = state.plane;
  const basis = basisFromEuler(craft.yaw, craft.pitch, craft.roll);
  const backDist = state.mode === 'debrief' ? 35 : 31.5;
  const upLift = state.mode === 'debrief' ? 10.2 : 9.4;
  const sideOffset = state.mode === 'debrief' ? -5.8 : -5.4;

  const goalEye = {
    x: craft.x - basis.forward.x * backDist + basis.right.x * sideOffset + basis.up.x * upLift * 0.34,
    y: craft.y + upLift - basis.forward.y * backDist * 0.42,
    z: craft.z - basis.forward.z * backDist + basis.right.z * sideOffset + basis.up.z * upLift * 0.34,
  };
  const blend = clamp(dt * 8.5, 0, 1);
  state.camera.eye.x = lerp(state.camera.eye.x, goalEye.x, blend);
  state.camera.eye.y = lerp(state.camera.eye.y, goalEye.y, blend);
  state.camera.eye.z = lerp(state.camera.eye.z, goalEye.z, blend);
  state.camera.rollLag = lerp(state.camera.rollLag, craft.roll * 0.2, clamp(dt * 5.0, 0, 1));
}

function checkRingIntersections(state) {
  const craft = state.plane;
  const activeRoute = getActiveRoute(state);
  for (const ring of state.rings) {
    if (ring.passed) continue;
    if (Math.hypot(craft.x - ring.x, craft.y - ring.y, craft.z - ring.z) < ring.radius + 11) {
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
}

function evaluateSurfaceContact(state) {
  const craft = state.plane;
  const surfaceElev = Math.max(WATER_Y, sampleTerrainY(craft.x, craft.z, state.leg));
  if (craft.y > surfaceElev + AERO_CONFIG.gearClearance) return;

  craft.y = surfaceElev + AERO_CONFIG.gearClearance;
  const sinkSpeed = Math.abs(Math.min(0, craft.vy));
  const wingsLevel = Math.abs(craft.roll) < 0.36;

  let touchdownRoute = null;
  let stripPos = null;
  for (let i = 0; i < state.leg.routes.length; i++) {
    const candidate = state.leg.routes[i];
    const coords = runwayLocalCoords(craft, candidate.runway);
    if (Math.abs(coords.lx) <= candidate.runway.width * 0.58 && Math.abs(coords.lz) <= candidate.runway.length * 0.54) {
      touchdownRoute = candidate;
      stripPos = coords;
      state.selectedRoute = i;
      break;
    }
  }

  if (touchdownRoute && sinkSpeed < 14.5 && wingsLevel) {
    craft.onGround = true;
    craft.stallWarning = false;
    craft.roll = 0;
    craft.pitch = 0.02;
    state.camera.shake = 0.35;
    spawnBurst(state, craft.x, surfaceElev + 1.5, craft.z, [242, 236, 224], 22, 14);
    state.events.push({ type: 'touchdown' });

    const cleared = state.rings.filter((r) => r.passed).length;
    const total = state.rings.length;
    const offsetM = Math.abs(stripPos.lx);
    const gradeLabel = sinkSpeed < 4.2 ? 'BUTTER SMOOTH' : sinkSpeed < 7.8 ? 'CRISP LANDING' : 'FIRM TOUCHDOWN';

    let stars = 1;
    if (cleared >= Math.max(1, total - 1) && sinkSpeed < 9.5 && offsetM < 18) stars = 2;
    if (cleared === total && sinkSpeed < 6.2 && offsetM < 12) stars = 3;

    const bonusFuel = touchdownRoute.fuelBonus;
    const totalScore = Math.round(
      cleared * 450 +
        bonusFuel * 65 +
        Math.max(0, 420 - sinkSpeed * 38) +
        Math.max(0, 260 - offsetM * 10) +
        state.timeRemaining * 4 +
        craft.fuel * 28
    );

    state.debrief = {
      legName: touchdownRoute.name,
      legSubtitle: state.leg.subtitle,
      routeTag: `${touchdownRoute.distanceLabel} · +${bonusFuel}L (${touchdownRoute.riskLabel})`,
      stars,
      grade: gradeLabel,
      sinkRate: Number(sinkSpeed.toFixed(1)),
      touchdownKmh: Math.round(craft.speed * 3.6),
      centerOffset: Number(offsetM.toFixed(1)),
      ringsHit: cleared,
      ringsTotal: total,
      fuelLeft: Number(craft.fuel.toFixed(1)),
      fuelBonus: bonusFuel,
      timeLeft: Math.round(state.timeRemaining),
      score: totalScore,
    };
    state.mode = 'debrief';
    return;
  }

  craft.gearOk = false;
  state.mode = 'crashed';
  state.camera.shake = 0.8;
  state.events.push({ type: 'crash' });

  if (surfaceElev <= WATER_Y + 0.5) {
    state.bannerText = 'WATER DITCHING — PRESS SPACE TO RETRY';
    spawnBurst(state, craft.x, WATER_Y + 2, craft.z, [170, 232, 245], 28, 22);
  } else {
    craft.wingOk = sinkSpeed < 18;
    state.bannerText = touchdownRoute
      ? 'HARD IMPACT — FLARE GENTLY BEFORE TOUCHDOWN'
      : 'OFF-STRIP IMPACT — LAND ON A PAVED RUNWAY';
    spawnBurst(state, craft.x, surfaceElev + 2, craft.z, [242, 168, 92], 26, 20);
  }
  state.bannerTimer = 5;
}

export function stepGame(state, elapsedSec) {
  const dt = clamp(elapsedSec, 0.001, 0.05);
  state.events.length = 0;
  if (state.mode === 'paused') return;

  state.time += dt;
  advanceEnvironment(state, dt);

  const craft = state.plane;
  craft.propAngle += (18 + craft.throttle * 36) * dt;

  if (state.mode === 'title') {
    stepScenicAutopilot(state, dt);
    syncChaseCamera(state, dt);
    return;
  }

  if (state.mode === 'debrief' || state.mode === 'crashed') {
    craft.throttle = lerp(craft.throttle, 0.08, dt * 2.5);
    craft.rpm = lerp(craft.rpm, 900, dt * 2.5);
    craft.speed = Math.max(0, craft.speed - 14 * dt);
    const rollOutBasis = basisFromEuler(craft.yaw, 0, 0);
    craft.x += rollOutBasis.forward.x * craft.speed * dt;
    craft.z += rollOutBasis.forward.z * craft.speed * dt;
    syncChaseCamera(state, dt);
    return;
  }

  // Active flight timer
  state.timeRemaining = Math.max(0, state.timeRemaining - dt);
  if (state.timeRemaining <= 0) {
    state.mode = 'crashed';
    state.bannerText = 'MAIL DISPATCH WINDOW MISSED';
    state.bannerTimer = 4;
    return;
  }

  const ctrl = state.input;
  if (ctrl.throttleUp) craft.throttle = clamp(craft.throttle + 0.55 * dt, 0, 1);
  if (ctrl.throttleDown) craft.throttle = clamp(craft.throttle - 0.55 * dt, 0, 1);

  // BEST 62% cruise economy fuel curve
  const ecoBand = Math.abs(craft.throttle - BEST_THROTTLE) <= 0.055;
  craft.ecoCruise = ecoBand;
  const burnFactor = ecoBand ? 0.72 : 1.0 + Math.max(0, craft.throttle - BEST_THROTTLE) * 0.9;
  craft.fuel = Math.max(0, craft.fuel - (0.036 + craft.throttle * 0.11) * burnFactor * dt);
  const liveThrottle = craft.fuel > 0 ? craft.throttle : 0;
  craft.rpm = lerp(craft.rpm, 850 + liveThrottle * 1950 + (craft.speed / 60) * 180, clamp(dt * 4, 0, 1));

  let pitchAxis = (ctrl.pitchUp ? 1 : 0) - (ctrl.pitchDown ? 1 : 0);
  let rollAxis = (ctrl.rollRight ? 1 : 0) - (ctrl.rollLeft ? 1 : 0);
  const yawAxis = (ctrl.yawRight ? 1 : 0) - (ctrl.yawLeft ? 1 : 0);
  if (ctrl.mouseActive) {
    rollAxis = clamp(rollAxis + ctrl.mouseX * 0.95, -1, 1);
    pitchAxis = clamp(pitchAxis - ctrl.mouseY * 0.85, -1, 1);
  }

  craft.pitch = Math.abs(pitchAxis) > 0.02
    ? clamp(craft.pitch + pitchAxis * AERO_CONFIG.pitchAgility * dt, -0.58, 0.55)
    : lerp(craft.pitch, craft.onGround ? 0 : -0.015, clamp(dt * 1.4, 0, 1));

  craft.roll = Math.abs(rollAxis) > 0.02
    ? clamp(craft.roll + rollAxis * AERO_CONFIG.rollAgility * dt, -0.88, 0.88)
    : lerp(craft.roll, 0, clamp(dt * 2.1, 0, 1));

  craft.yaw += (Math.sin(craft.roll) * AERO_CONFIG.bankTurnFactor + yawAxis * AERO_CONFIG.rudderFactor) * dt;

  const thrustForce = liveThrottle * AERO_CONFIG.maxThrust;
  const dragForce = AERO_CONFIG.dragCoeff * craft.speed * craft.speed + (craft.flaps ? AERO_CONFIG.flapDragBonus * craft.speed * craft.speed * 0.12 : 0);
  const brakeForce = craft.onGround && ctrl.brakes ? 24 : 0;
  const slopeAccel = -Math.sin(craft.pitch) * AERO_CONFIG.gravitySlope;
  craft.speed = clamp(craft.speed + (thrustForce - dragForce + slopeAccel - brakeForce) * dt, craft.onGround ? 0 : 19, craft.flaps ? 48 : 66);

  const stallLimit = craft.flaps ? 23 : 27;
  craft.stallWarning = !craft.onGround && craft.speed < stallLimit;
  const sinkPenalty = craft.stallWarning ? (stallLimit - craft.speed) * 1.1 : 0;

  const basis = basisFromEuler(craft.yaw, craft.pitch, craft.roll);
  const oldY = craft.y;
  craft.x = clamp(craft.x + basis.forward.x * craft.speed * dt, -1650, 1650);
  craft.z = clamp(craft.z + basis.forward.z * craft.speed * dt, -1250, 2350);
  craft.y = Math.min(760, craft.y + (basis.forward.y * craft.speed - sinkPenalty - (craft.flaps ? 1.4 : 0)) * dt);
  craft.vy = (craft.y - oldY) / dt;

  // Wingtip vapor ribbons & speed wind streaks
  if (craft.speed > 34 && !craft.onGround) {
    state.trails.left.push({ x: craft.x - basis.right.x * 16.5, y: craft.y - basis.right.y * 16.5 + 2.6, z: craft.z - basis.right.z * 16.5 });
    state.trails.right.push({ x: craft.x + basis.right.x * 16.5, y: craft.y + basis.right.y * 16.5 + 2.6, z: craft.z + basis.right.z * 16.5 });
    if (state.trails.left.length > 20) state.trails.left.shift();
    if (state.trails.right.length > 20) state.trails.right.shift();
  }
  for (const streak of state.windStreaks) {
    streak.oz -= (craft.speed * 0.72 + 12) * dt;
    if (streak.oz < 4) {
      streak.oz = 68;
      streak.ox = Math.sin(state.time * 5.1 + streak.len * 9) * 24;
      streak.oy = Math.cos(state.time * 3.7 + streak.len * 4) * 11;
    }
  }

  if (state.routeConfirmed && craft.z > 220) {
    state.routeDecisionOpen = false;
  }

  checkRingIntersections(state);
  evaluateSurfaceContact(state);
  syncChaseCamera(state, dt);
}
