// Dawnwing gameplay entity renderers: aircraft, 2-pass sky rings, stars,
// storm clouds with telegraphed lightning, crosswind gulls, particles & popups.

export function drawContrails(ctx, trail, isDashing) {
  if (trail.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < trail.length; i++) {
    const p0 = trail[i - 1];
    const p1 = trail[i];
    const t = i / trail.length;
    const alpha = t * (isDashing ? 0.62 : 0.36);

    // Upper and lower wingtip contrails
    ctx.strokeStyle = isDashing
      ? `rgba(255, 232, 168, ${alpha.toFixed(3)})`
      : `rgba(250, 246, 240, ${alpha.toFixed(3)})`;
    ctx.lineWidth = (isDashing ? 4.2 : 2.6) * t;

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - 13);
    ctx.lineTo(p1.x, p1.y - 13);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y + 13);
    ctx.lineTo(p1.x, p1.y + 13);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawPlane(ctx, plane, time) {
  ctx.save();
  ctx.translate(plane.x, plane.y);

  // Invulnerability blink after hit
  if (plane.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const tilt = plane.tilt;
  const bank = Math.max(-1, Math.min(1, plane.vy / 360));
  ctx.rotate(tilt);

  // Dash sonic ring & warm exhaust flame
  if (plane.dashTimer > 0) {
    const dp = plane.dashTimer / 0.36;
    const flameLen = 28 + Math.sin(time * 55) * 8;
    const fGrad = ctx.createLinearGradient(-44, 0, -44 - flameLen, 0);
    fGrad.addColorStop(0, 'rgba(255, 250, 224, 0.96)');
    fGrad.addColorStop(0.45, 'rgba(255, 184, 88, 0.82)');
    fGrad.addColorStop(1, 'rgba(232, 92, 64, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-38, -8);
    ctx.lineTo(-42 - flameLen, 0);
    ctx.lineTo(-38, 8);
    ctx.closePath();
    ctx.fill();

    // Expanding sonic boost ring around fuselage
    ctx.strokeStyle = `rgba(255, 236, 180, ${(dp * 0.72).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(-8 + (1 - dp) * 18, 0, 12, 34 + (1 - dp) * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Far (upper) swept wing — subtly foreshortens with banking
  const upperWingH = 33 - bank * 7;
  const uWingGrad = ctx.createLinearGradient(-6, -upperWingH, 16, -6);
  uWingGrad.addColorStop(0, '#f38c5c');
  uWingGrad.addColorStop(0.55, '#dc533d');
  uWingGrad.addColorStop(1, '#a83428');
  ctx.fillStyle = uWingGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -8);
  ctx.lineTo(8, -upperWingH);
  ctx.lineTo(18, -upperWingH + 4);
  ctx.lineTo(14, -6);
  ctx.closePath();
  ctx.fill();

  // Tail fins (upper and lower)
  const tailGrad = ctx.createLinearGradient(-44, -22, -24, 18);
  tailGrad.addColorStop(0, '#f07c52');
  tailGrad.addColorStop(1, '#b63b2d');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-32, -5);
  ctx.lineTo(-46, -22);
  ctx.lineTo(-35, -20);
  ctx.lineTo(-22, -5);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-32, 5);
  ctx.lineTo(-44, 19);
  ctx.lineTo(-34, 18);
  ctx.lineTo(-22, 5);
  ctx.closePath();
  ctx.fill();

  // Fuselage main body with multi-stop pearl-ivory to ice-blue lighting gradient
  const bodyGrad = ctx.createLinearGradient(0, -17, 0, 18);
  bodyGrad.addColorStop(0, '#fffaf0');
  bodyGrad.addColorStop(0.45, '#f2f5fa');
  bodyGrad.addColorStop(0.82, '#c8dcee');
  bodyGrad.addColorStop(1, '#9ab6d4');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(46, 1);
  ctx.bezierCurveTo(36, -15, 6, -16, -24, -10);
  ctx.bezierCurveTo(-36, -7, -42, -3, -42, 0);
  ctx.bezierCurveTo(-42, 4, -36, 9, -24, 11);
  ctx.bezierCurveTo(6, 15, 36, 14, 46, 1);
  ctx.closePath();
  ctx.fill();

  // Dawn sunlight warm dorsal rim highlight
  const dorsalGrad = ctx.createLinearGradient(-26, -15, 34, -8);
  dorsalGrad.addColorStop(0, '#f5b064');
  dorsalGrad.addColorStop(0.65, '#ffe6b0');
  dorsalGrad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.strokeStyle = dorsalGrad;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-24, -10);
  ctx.quadraticCurveTo(8, -15, 36, -6);
  ctx.stroke();

  // Vermilion side racing stripe
  const stripeGrad = ctx.createLinearGradient(-32, 2, 34, 2);
  stripeGrad.addColorStop(0, '#d84e39');
  stripeGrad.addColorStop(1, '#f4864f');
  ctx.fillStyle = stripeGrad;
  ctx.beginPath();
  ctx.moveTo(-34, 1);
  ctx.quadraticCurveTo(4, 3.5, 36, 1.5);
  ctx.lineTo(34, 4.5);
  ctx.quadraticCurveTo(4, 6.5, -34, 3.5);
  ctx.closePath();
  ctx.fill();

  // Cabin portholes + glazed cockpit canopy
  const glassGrad = ctx.createLinearGradient(16, -10, 32, 2);
  glassGrad.addColorStop(0, '#85d0f2');
  glassGrad.addColorStop(0.5, '#2d6ea8');
  glassGrad.addColorStop(1, '#183660');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.ellipse(24, -3.5, 11, 5.2, 0.16, 0, Math.PI * 2);
  ctx.fill();

  // Cockpit specular glint
  ctx.fillStyle = 'rgba(255, 252, 240, 0.78)';
  ctx.beginPath();
  ctx.ellipse(25, -5.5, 5.5, 1.6, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Small passenger portholes
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#2b679e';
    ctx.beginPath();
    ctx.arc(-6 + i * 7.5, -2.5, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Near (lower) swept wing — foreground side with crisp shadow & sunlit edge
  const lowerWingH = 34 + bank * 7;
  const lWingGrad = ctx.createLinearGradient(-8, 6, 16, lowerWingH);
  lWingGrad.addColorStop(0, '#ee774e');
  lWingGrad.addColorStop(0.5, '#d44835');
  lWingGrad.addColorStop(1, '#8c2822');
  ctx.fillStyle = lWingGrad;
  ctx.beginPath();
  ctx.moveTo(-10, 7);
  ctx.lineTo(15, 6);
  ctx.lineTo(14, lowerWingH - 3);
  ctx.lineTo(3, lowerWingH);
  ctx.closePath();
  ctx.fill();

  // Brass nose spinner
  const noseGrad = ctx.createLinearGradient(42, -4, 52, 5);
  noseGrad.addColorStop(0, '#ffe89c');
  noseGrad.addColorStop(0.6, '#d9983a');
  noseGrad.addColorStop(1, '#8c5a1e');
  ctx.fillStyle = noseGrad;
  ctx.beginPath();
  ctx.moveTo(43, -4.5);
  ctx.quadraticCurveTo(53, 1, 43, 6.5);
  ctx.closePath();
  ctx.fill();

  // Spinning translucent propeller disc + blades
  const propSpin = time * (plane.dashTimer > 0 ? 58 : 34);
  const bladeH = 14 + Math.abs(Math.sin(propSpin)) * 10;
  ctx.fillStyle = 'rgba(255, 248, 232, 0.24)';
  ctx.beginPath();
  ctx.ellipse(49, 1, 3.2, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 246, 224, 0.85)';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(49, 1 - bladeH);
  ctx.lineTo(49, 1 + bladeH);
  ctx.stroke();

  ctx.restore();
}

// 2-pass Sky Rings so the plane genuinely flies THROUGH the hoop!
export function drawRingHalf(ctx, ring, half, time) {
  ctx.save();
  ctx.translate(ring.x, ring.y);

  const rx = ring.radius * 0.34;
  const ry = ring.radius;
  const pulse = 1 + Math.sin(time * 4 + ring.phase) * 0.03;
  ctx.scale(pulse, pulse);

  const isGolden = ring.golden;
  const alpha = ring.cleared ? Math.max(0, 1 - ring.clearAge * 2.4) : 1;
  if (alpha <= 0.01) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = alpha;

  const expand = ring.cleared ? 1 + ring.clearAge * 0.55 : 1;
  ctx.scale(expand, expand);

  // Back half is the right side (angle -PI/2 to PI/2), Front half is left side (PI/2 to 3PI/2)
  // Wait: plane approaches from left to right! When plane is inside the ellipse,
  // the FAR edge (right/away) is behind the plane, and the NEAR edge (left/closest to viewer) is in front.
  const startA = half === 'back' ? -Math.PI * 0.5 : Math.PI * 0.5;
  const endA = half === 'back' ? Math.PI * 0.5 : Math.PI * 1.5;

  // Soft radiant halo
  const haloGrad = ctx.createRadialGradient(0, 0, ry * 0.5, 0, 0, ry * 1.25);
  if (isGolden) {
    haloGrad.addColorStop(0, 'rgba(255, 226, 128, 0.24)');
    haloGrad.addColorStop(1, 'rgba(255, 192, 82, 0)');
  } else {
    haloGrad.addColorStop(0, 'rgba(255, 242, 206, 0.16)');
    haloGrad.addColorStop(1, 'rgba(255, 220, 160, 0)');
  }
  if (half === 'back') {
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 1.6, ry * 1.25, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer metallic rim gradient
  const rimGrad = ctx.createLinearGradient(0, -ry, 0, ry);
  if (isGolden) {
    rimGrad.addColorStop(0, '#fff7cf');
    rimGrad.addColorStop(0.35, '#f6be4f');
    rimGrad.addColorStop(0.75, '#d6822a');
    rimGrad.addColorStop(1, '#fce08b');
  } else {
    rimGrad.addColorStop(0, '#fffaf0');
    rimGrad.addColorStop(0.4, '#f2c777');
    rimGrad.addColorStop(0.8, '#d48d56');
    rimGrad.addColorStop(1, '#fbe6bd');
  }

  // Subtle dark backing stroke for contrast against bright dawn sky
  ctx.strokeStyle = 'rgba(24, 28, 52, 0.42)';
  ctx.lineWidth = isGolden ? 12 : 9.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startA, endA);
  ctx.stroke();

  // Main luminous ring band
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = isGolden ? 8.2 : 6.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, startA, endA);
  ctx.stroke();

  // Crisp inner highlight thread
  ctx.strokeStyle = 'rgba(255, 253, 242, 0.85)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 1.5, ry - 2.5, 0, startA, endA);
  ctx.stroke();

  // Top & bottom jewel markers on Golden Gates (drawn on front pass)
  if (isGolden && half === 'front') {
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.moveTo(0, dir * (ry + 9));
      ctx.lineTo(5.5, dir * ry);
      ctx.lineTo(0, dir * (ry - 7));
      ctx.lineTo(-5.5, dir * ry);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawStar(ctx, star, time) {
  ctx.save();
  ctx.translate(star.x, star.y);
  const pulse = 1 + Math.sin(time * 5 + star.phase) * 0.1;
  ctx.scale(pulse, pulse);
  ctx.rotate(Math.sin(time * 2.2 + star.phase) * 0.18);

  // Soft dawn sparkle halo
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  glow.addColorStop(0, 'rgba(255, 240, 174, 0.65)');
  glow.addColorStop(1, 'rgba(255, 210, 118, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fill();

  // Faceted 5-point golden star
  const sGrad = ctx.createLinearGradient(-12, -12, 12, 12);
  sGrad.addColorStop(0, '#fffce0');
  sGrad.addColorStop(0.5, '#ffd468');
  sGrad.addColorStop(1, '#e69738');
  ctx.fillStyle = sGrad;

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 12.5 : 5.4;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(130, 74, 24, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

export function drawStormCloud(ctx, storm, time) {
  ctx.save();
  ctx.translate(storm.x, storm.y);

  const r = storm.radius;
  const striking = storm.strikeTimer > 0;
  const telegraphing = storm.telegraph > 0 && !striking;

  // Telegraphed lightning warning shimmer or active lightning bolt below cloud
  if (telegraphing) {
    const pulse = 0.35 + 0.45 * Math.sin(time * 28);
    ctx.strokeStyle = `rgba(255, 232, 146, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(0, r * 0.45);
    ctx.lineTo(0, storm.boltLen);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (striking) {
    // Luminous lightning bolt glow + core
    const boltPts = [
      [0, r * 0.35],
      [-12, storm.boltLen * 0.32],
      [10, storm.boltLen * 0.56],
      [-9, storm.boltLen * 0.8],
      [4, storm.boltLen]
    ];

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(166, 224, 255, 0.52)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    boltPts.forEach(([bx, by], i) => (i === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)));
    ctx.stroke();

    ctx.strokeStyle = '#fff9d6';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    boltPts.forEach(([bx, by], i) => (i === 0 ? ctx.moveTo(bx, by) : ctx.lineTo(bx, by)));
    ctx.stroke();
  }

  // Brooding multi-puff thunderhead with dramatic violet-slate gradient
  const cGrad = ctx.createLinearGradient(0, -r * 0.9, 0, r * 0.85);
  cGrad.addColorStop(0, '#5a6287');
  cGrad.addColorStop(0.45, '#363c5c');
  cGrad.addColorStop(1, '#1d2038');

  const puffs = [
    { ox: -r * 0.62, oy: r * 0.14, rx: r * 0.52, ry: r * 0.38 },
    { ox: r * 0.62, oy: r * 0.16, rx: r * 0.5, ry: r * 0.36 },
    { ox: -r * 0.24, oy: -r * 0.24, rx: r * 0.56, ry: r * 0.46 },
    { ox: r * 0.26, oy: -r * 0.18, rx: r * 0.52, ry: r * 0.44 },
    { ox: 0, oy: r * 0.24, rx: r * 0.82, ry: r * 0.34 }
  ];

  ctx.fillStyle = cGrad;
  ctx.beginPath();
  for (const p of puffs) {
    ctx.moveTo(p.ox + p.rx, p.oy);
    ctx.ellipse(p.ox, p.oy, p.rx, p.ry, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  // Internal electric charge glow inside cloud belly
  const chargeGlow = striking ? 0.88 : telegraphing ? 0.55 : 0.22;
  const inner = ctx.createRadialGradient(0, r * 0.12, 4, 0, r * 0.12, r * 0.8);
  inner.addColorStop(0, `rgba(255, 236, 152, ${chargeGlow.toFixed(2)})`);
  inner.addColorStop(0.55, `rgba(148, 198, 255, ${(chargeGlow * 0.45).toFixed(2)})`);
  inner.addColorStop(1, 'rgba(148, 198, 255, 0)');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.ellipse(0, r * 0.12, r * 0.8, r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Electric silver-gold rim highlight along top edge
  ctx.strokeStyle = 'rgba(218, 228, 255, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-r * 0.24, -r * 0.24, r * 0.46, Math.PI * 1.1, Math.PI * 1.85);
  ctx.stroke();

  ctx.restore();
}

export function drawHazardBird(ctx, bird, time) {
  ctx.save();
  ctx.translate(bird.x, bird.y);

  const flap = Math.sin(time * 11 + bird.phase);
  const wingLift = flap * 16;

  // Sleek crimson-tipped coastal storm gull (faces left toward player)
  const bodyGrad = ctx.createLinearGradient(-22, -8, 22, 8);
  bodyGrad.addColorStop(0, '#272c48');
  bodyGrad.addColorStop(0.6, '#434b70');
  bodyGrad.addColorStop(1, '#20243a');

  // Far wing
  ctx.fillStyle = '#2d3354';
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.quadraticCurveTo(6, -12 - wingLift * 0.7, 18, -8 - wingLift);
  ctx.lineTo(10, 1);
  ctx.closePath();
  ctx.fill();

  // Streamlined body with clear dawn-lit dorsal edge for contrast against dark storm mountains
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 6.5, -0.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(248, 214, 168, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -1, 16.5, 5.2, -0.05, Math.PI * 1.05, Math.PI * 1.92);
  ctx.stroke();

  // Sharp amber beak pointing left
  ctx.fillStyle = '#f2a84b';
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.lineTo(-26, 1);
  ctx.lineTo(-16, 3.5);
  ctx.closePath();
  ctx.fill();

  // Bright alert eye glint
  ctx.fillStyle = '#ffdf7e';
  ctx.beginPath();
  ctx.arc(-11, -1.6, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Foreground wing with unmistakable vermilion warning tip
  const wingGrad = ctx.createLinearGradient(-4, 0, 18, -wingLift);
  wingGrad.addColorStop(0, '#3b4368');
  wingGrad.addColorStop(0.65, '#b8443c');
  wingGrad.addColorStop(1, '#ee6d52');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-6, 1);
  ctx.quadraticCurveTo(6, -14 - wingLift, 21, -6 - wingLift * 1.15);
  ctx.quadraticCurveTo(10, 4 - wingLift * 0.3, 4, 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export function drawParticles(ctx, particles) {
  ctx.save();
  for (const p of particles) {
    const t = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = t * p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.6, p.size * (0.4 + t * 0.6)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPopups(ctx, popups) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const pop of popups) {
    const t = Math.max(0, pop.life / pop.maxLife);
    const alpha = Math.min(1, t * 2.2);
    const scale = pop.big ? 1 + (1 - t) * 0.14 : 1;

    ctx.save();
    ctx.translate(pop.x, pop.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;

    ctx.font = pop.big
      ? '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
      : '600 16px ui-monospace, "SFMono-Regular", Menlo, monospace';

    // Quiet dark ink halo for guaranteed readability on bright dawn sky
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(16, 20, 38, 0.82)';
    ctx.strokeText(pop.text, 0, 0);

    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}
