// Dawnwing parallax world renderer
// Approved dawn alpine-coastal valley with multi-stop gradients, rim lighting,
// animated props, strict z-order depth, and anti-tempelan spacing.

const W = 1280;
const H = 720;
const LOOP_W = 1600;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function mixHex(c1, c2, t) {
  const k = clamp(t, 0, 1);
  const r1 = parseInt(c1.slice(1, 3), 16);
  const g1 = parseInt(c1.slice(3, 5), 16);
  const b1 = parseInt(c1.slice(5, 7), 16);
  const r2 = parseInt(c2.slice(1, 3), 16);
  const g2 = parseInt(c2.slice(3, 5), 16);
  const b2 = parseInt(c2.slice(5, 7), 16);
  const r = Math.round(lerp(r1, r2, k));
  const g = Math.round(lerp(g1, g2, k));
  const b = Math.round(lerp(b1, b2, k));
  return `rgb(${r},${g},${b})`;
}

// Deterministic pseudo-random helper so landscapes & stars stay crisp and consistent
function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export class DawnWorld {
  constructor() {
    this.scroll = 0;
    this.time = 0;
    this.stormFactor = 0;
    this.windFactor = 0;
    this.starfallFactor = 0;
    this.goldenFactor = 0;

    // Precompute stars in the upper dawn sky
    this.stars = [];
    for (let i = 0; i < 88; i++) {
      this.stars.push({
        x: seeded(i * 3 + 1) * W,
        y: seeded(i * 3 + 2) * (H * 0.37) + 8,
        r: 0.7 + seeded(i * 3 + 3) * 1.5,
        phase: seeded(i * 5 + 4) * Math.PI * 2,
        speed: 1.4 + seeded(i * 5 + 7) * 2.2
      });
    }

    // Layered rose/lavender dawn clouds
    this.cloudsFar = [
      { x: 170, y: 126, s: 1.05, warm: 0.9 },
      { x: 520, y: 84, s: 0.92, warm: 0.75 },
      { x: 845, y: 158, s: 1.02, warm: 1.0 },
      { x: 1215, y: 108, s: 0.96, warm: 0.95 },
      { x: 1500, y: 146, s: 0.88, warm: 0.82 }
    ];

    this.cloudsMid = [
      { x: 310, y: 224, s: 0.74, warm: 0.95 },
      { x: 1175, y: 248, s: 0.78, warm: 1.0 },
      { x: 740, y: 215, s: 0.65, warm: 0.88 }
    ];

    // Fast wispy foreground clouds
    this.cloudsFore = [
      { x: 240, y: 65, w: 220, h: 36, alpha: 0.22 },
      { x: 960, y: 112, w: 260, h: 40, alpha: 0.18 },
      { x: 1460, y: 80, w: 200, h: 32, alpha: 0.2 }
    ];

    // Colorful drifting hot-air balloons (spaced away from ring corridors & birds)
    this.balloons = [
      { baseX: 148, baseY: 312, scale: 1.0, colors: ['#e8584a', '#f6c358', '#f9e7b2'], phase: 0.4 },
      { baseX: 626, baseY: 164, scale: 0.68, colors: ['#8b69c9', '#ea8ca8', '#fce4d4'], phase: 2.1 },
      { baseX: 1218, baseY: 222, scale: 0.84, colors: ['#3e89c9', '#88c9e8', '#f8f2e4'], phase: 4.0 },
      { baseX: 1495, baseY: 245, scale: 0.74, colors: ['#d86c58', '#f2a460', '#fff0d6'], phase: 5.2 }
    ];

    // Distant flapping ambient birds (placed in clear sky pockets away from balloons)
    this.ambientBirds = [
      { baseX: 335, baseY: 256, scale: 0.86, phase: 0.2 },
      { baseX: 378, baseY: 238, scale: 0.72, phase: 1.4 },
      { baseX: 742, baseY: 242, scale: 0.82, phase: 2.7 },
      { baseX: 786, baseY: 258, scale: 0.7, phase: 3.9 },
      { baseX: 1052, baseY: 264, scale: 0.8, phase: 5.1 },
      { baseX: 1380, baseY: 250, scale: 0.76, phase: 0.9 }
    ];

    // Raindrops for Squall Storm
    this.rain = [];
    for (let i = 0; i < 115; i++) {
      this.rain.push({
        x: seeded(i * 7 + 11) * W,
        y: seeded(i * 7 + 13) * H,
        len: 18 + seeded(i * 7 + 17) * 22,
        speed: 680 + seeded(i * 7 + 19) * 320
      });
    }

    // Wind ribbons for Tailwind Gust
    this.windRibbons = [];
    for (let i = 0; i < 16; i++) {
      this.windRibbons.push({
        x: seeded(i * 11 + 3) * W,
        y: 80 + seeded(i * 11 + 5) * 440,
        len: 90 + seeded(i * 11 + 7) * 140,
        speed: 440 + seeded(i * 11 + 9) * 240,
        amp: 4 + seeded(i * 11 + 11) * 7
      });
    }

    // Shooting stars for Starfall event
    this.shootingStars = [];
    for (let i = 0; i < 10; i++) {
      this.shootingStars.push({
        x: seeded(i * 13 + 2) * W,
        y: seeded(i * 13 + 4) * 260,
        speed: 380 + seeded(i * 13 + 6) * 220,
        len: 65 + seeded(i * 13 + 8) * 60,
        phase: seeded(i * 13 + 10) * 6
      });
    }

    // Precomputed wildflower field points (distributed outside the river channel)
    this.flowers = [];
    const flowerPalette = ['#f8e68a', '#f58c7a', '#fff7e8', '#c69df0', '#f6b868', '#8ad9ec'];
    for (let i = 0; i < 155; i++) {
      const fx = seeded(i * 9 + 1) * LOOP_W;
      // Keep river zone (620..820 in loop coordinates) clean of flowers
      if (fx > 615 && fx < 825) continue;
      const fy = 576 + seeded(i * 9 + 2) * 132;
      this.flowers.push({
        x: fx,
        y: fy,
        r: 2.1 + seeded(i * 9 + 3) * 2.1,
        color: flowerPalette[Math.floor(seeded(i * 9 + 4) * flowerPalette.length)],
        phase: seeded(i * 9 + 5) * Math.PI * 2
      });
    }
  }

  update(dt, speed, targets) {
    this.time += dt;
    this.scroll = (this.scroll + speed * dt) % LOOP_W;

    const rate = Math.min(1, dt * 2.2);
    this.stormFactor = lerp(this.stormFactor, targets.storm || 0, rate);
    this.windFactor = lerp(this.windFactor, targets.wind || 0, rate);
    this.starfallFactor = lerp(this.starfallFactor, targets.starfall || 0, rate);
    this.goldenFactor = lerp(this.goldenFactor, targets.golden || 0, rate);

    if (this.stormFactor > 0.02) {
      for (const drop of this.rain) {
        drop.x -= drop.speed * 0.32 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > H + 30) {
          drop.y = -30;
          drop.x = ((drop.x + W * 1.4) % (W + 160));
        }
      }
    }

    if (this.windFactor > 0.02) {
      for (const rib of this.windRibbons) {
        rib.x -= rib.speed * dt;
        if (rib.x + rib.len < -20) {
          rib.x = W + 40;
        }
      }
    }
  }

  setDeterministicState(scroll, time, targets) {
    this.scroll = ((scroll % LOOP_W) + LOOP_W) % LOOP_W;
    this.time = time;
    this.stormFactor = targets.storm || 0;
    this.windFactor = targets.wind || 0;
    this.starfallFactor = targets.starfall || 0;
    this.goldenFactor = targets.golden || 0;
  }

  renderBackdrop(ctx) {
    this._drawSky(ctx);
    this._drawStars(ctx);
    this._drawSunAndRays(ctx);
    this._drawCloudsLayer(ctx, this.cloudsFar, 0.06, 0.92);
    this._drawBalloons(ctx);
    this._drawCloudsLayer(ctx, this.cloudsMid, 0.11, 0.86);
    this._drawAmbientBirds(ctx);
    this._drawPurpleMountains(ctx);
    this._drawTealRidgesAndWaterfall(ctx);
    this._drawMeadowAndValley(ctx);
    this._drawWeatherBehindEntities(ctx);
  }

  renderForeground(ctx) {
    this._drawFastForeClouds(ctx);
    this._drawStormRain(ctx);
    this._drawForegroundFoliage(ctx);
  }

  _drawSky(ctx) {
    const s = this.stormFactor;
    const g = this.goldenFactor;
    const sky = ctx.createLinearGradient(0, 0, 0, H * 0.74);

    const cTop = mixHex('#141e4d', '#0d1329', s);
    const cUpper = mixHex('#23417e', '#1b2646', s);
    const cMid = mixHex('#3f729c', '#303f5d', s);
    const cWarm = mixHex(g > 0.2 ? '#f0ac74' : '#e29f7d', '#5c5973', s);
    const cHorizon = mixHex(g > 0.2 ? '#ffe6b0' : '#f9d8a7', '#7b6c7b', s);

    sky.addColorStop(0, cTop);
    sky.addColorStop(0.28, cUpper);
    sky.addColorStop(0.56, cMid);
    sky.addColorStop(0.8, cWarm);
    sky.addColorStop(1, cHorizon);

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }

  _drawStars(ctx) {
    const dim = 1 - this.stormFactor * 0.65;
    for (const st of this.stars) {
      const twinkle = 0.45 + 0.55 * Math.sin(this.time * st.speed + st.phase);
      const alpha = (0.28 + twinkle * 0.58) * dim;
      ctx.fillStyle = `rgba(255, 248, 232, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Starfall diagonal streaks during Starfall Shower event
    if (this.starfallFactor > 0.05) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const sh of this.shootingStars) {
        const cycle = (this.time * 0.55 + sh.phase) % 2.4;
        if (cycle > 1.2) continue;
        const p = cycle / 1.2;
        const x = (sh.x - p * 340 + W) % W;
        const y = sh.y + p * 185;
        const grad = ctx.createLinearGradient(x, y, x + sh.len, y - sh.len * 0.52);
        grad.addColorStop(0, `rgba(255, 244, 198, ${(0.85 * this.starfallFactor * (1 - p)).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(255, 244, 198, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + sh.len, y - sh.len * 0.52);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawSunAndRays(ctx) {
    const sunX = 956;
    const sunY = 342;
    const vis = 1 - this.stormFactor * 0.72;
    if (vis <= 0.05) return;

    ctx.save();
    // Wide radial dawn bloom
    const outerGlow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 360);
    outerGlow.addColorStop(0, `rgba(255, 245, 206, ${(0.62 * vis).toFixed(3)})`);
    outerGlow.addColorStop(0.24, `rgba(252, 207, 146, ${(0.42 * vis).toFixed(3)})`);
    outerGlow.addColorStop(0.55, `rgba(235, 161, 128, ${(0.18 * vis).toFixed(3)})`);
    outerGlow.addColorStop(1, 'rgba(235, 161, 128, 0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 360, 0, Math.PI * 2);
    ctx.fill();

    // Soft rotating dawn god rays
    const rayAngles = [-2.55, -2.18, -1.82, -1.42, -1.04, -0.66, -0.32];
    const drift = Math.sin(this.time * 0.25) * 0.04;
    for (let i = 0; i < rayAngles.length; i++) {
      const a = rayAngles[i] + drift;
      const spread = 0.075 + (i % 2) * 0.025;
      const len = 480 + (i % 3) * 90;
      const rayGrad = ctx.createLinearGradient(
        sunX,
        sunY,
        sunX + Math.cos(a) * len,
        sunY + Math.sin(a) * len
      );
      rayGrad.addColorStop(0, `rgba(255, 234, 184, ${(0.22 * vis).toFixed(3)})`);
      rayGrad.addColorStop(0.6, `rgba(248, 198, 152, ${(0.07 * vis).toFixed(3)})`);
      rayGrad.addColorStop(1, 'rgba(248, 198, 152, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(a - spread) * len, sunY + Math.sin(a - spread) * len);
      ctx.lineTo(sunX + Math.cos(a + spread) * len, sunY + Math.sin(a + spread) * len);
      ctx.closePath();
      ctx.fill();
    }

    // Sun disc
    const discGrad = ctx.createRadialGradient(sunX - 10, sunY - 12, 6, sunX, sunY, 64);
    discGrad.addColorStop(0, `rgba(255, 253, 240, ${(0.96 * vis).toFixed(3)})`);
    discGrad.addColorStop(0.62, `rgba(255, 232, 168, ${(0.9 * vis).toFixed(3)})`);
    discGrad.addColorStop(1, `rgba(252, 194, 130, 0)`);
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCloudsLayer(ctx, clouds, parallax, opacityScale) {
    const s = this.stormFactor;
    const offset = (this.scroll * parallax + this.time * (8 * parallax * 10)) % LOOP_W;
    const topTint = mixHex('#f7dfd4', '#6d7592', s);
    const midTint = mixHex('#dfafc4', '#4e5672', s);
    const botTint = mixHex('#b88fb8', '#383f58', s);
    const rimTint = mixHex('#ffe6c9', '#8e96b2', s);

    for (const c of clouds) {
      let cx = c.x - offset;
      while (cx < -220) cx += LOOP_W;
      while (cx > W + 220) cx -= LOOP_W;
      this._drawVolumetricCloud(ctx, cx, c.y, c.s, topTint, midTint, botTint, rimTint, opacityScale);
    }
  }

  _drawVolumetricCloud(ctx, x, y, scale, topTint, midTint, botTint, rimTint, opacityScale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const puffs = [
      { ox: -74, oy: 12, rx: 56, ry: 28 },
      { ox: 72, oy: 14, rx: 54, ry: 26 },
      { ox: -34, oy: -12, rx: 64, ry: 34 },
      { ox: 34, oy: -8, rx: 60, ry: 32 },
      { ox: 2, oy: -22, rx: 54, ry: 30 },
      { ox: 0, oy: 16, rx: 92, ry: 24 }
    ];

    // Base soft cloud body with vertical gradient
    const bodyGrad = ctx.createLinearGradient(0, -52, 0, 40);
    bodyGrad.addColorStop(0, topTint);
    bodyGrad.addColorStop(0.55, midTint);
    bodyGrad.addColorStop(1, botTint);

    ctx.globalAlpha = 0.86 * opacityScale;
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    for (const p of puffs) {
      ctx.moveTo(p.ox + p.rx, p.oy);
      ctx.ellipse(p.ox, p.oy, p.rx, p.ry, 0, 0, Math.PI * 2);
    }
    ctx.fill();

    // Sunlit warm under-highlight facing the dawn sun
    const highlight = ctx.createLinearGradient(-40, -18, 60, 34);
    highlight.addColorStop(0, 'rgba(255, 240, 224, 0)');
    highlight.addColorStop(0.55, rimTint);
    highlight.addColorStop(1, 'rgba(255, 232, 200, 0.15)');

    ctx.globalAlpha = 0.45 * opacityScale;
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.ellipse(14, 8, 78, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(-28, -4, 48, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawBalloons(ctx) {
    const offset = (this.scroll * 0.14) % LOOP_W;
    for (const b of this.balloons) {
      let x = b.baseX - offset;
      while (x < -90) x += LOOP_W;
      while (x > W + 90) x -= LOOP_W;
      const y = b.baseY + Math.sin(this.time * 0.9 + b.phase) * 9;
      this._drawBalloon(ctx, x, y, b.scale, b.colors, b.phase);
    }
  }

  _drawBalloon(ctx, x, y, s, colors, phase) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    ctx.globalAlpha = 1 - this.stormFactor * 0.35;

    // Suspension cables
    ctx.strokeStyle = 'rgba(72, 54, 46, 0.72)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, 26);
    ctx.lineTo(-5, 38);
    ctx.moveTo(7, 26);
    ctx.lineTo(5, 38);
    ctx.stroke();

    // Wicker basket with gradient
    const bGrad = ctx.createLinearGradient(-7, 38, 7, 48);
    bGrad.addColorStop(0, '#b98350');
    bGrad.addColorStop(1, '#6f4828');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.roundRect(-7, 37, 14, 10, 2);
    ctx.fill();

    // Burner glow inside throat
    const flame = 0.55 + 0.45 * Math.sin(this.time * 4.5 + phase);
    const glow = ctx.createRadialGradient(0, 28, 1, 0, 28, 10);
    glow.addColorStop(0, `rgba(255, 224, 130, ${(0.85 * flame).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255, 160, 70, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 28, 10, 0, Math.PI * 2);
    ctx.fill();

    // Envelope silhouette clip
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(28, -34, 30, 4, 11, 24);
    ctx.lineTo(-11, 24);
    ctx.bezierCurveTo(-30, 4, -28, -34, 0, -34);
    ctx.closePath();
    ctx.clip();

    // Base envelope gradient
    const envGrad = ctx.createLinearGradient(-26, -14, 26, 12);
    envGrad.addColorStop(0, colors[0]);
    envGrad.addColorStop(0.5, colors[1]);
    envGrad.addColorStop(1, colors[2]);
    ctx.fillStyle = envGrad;
    ctx.fillRect(-30, -36, 60, 64);

    // Curved vertical gores (stripes)
    ctx.fillStyle = colors[0];
    ctx.beginPath();
    ctx.ellipse(-15, -6, 9, 32, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colors[2];
    ctx.beginPath();
    ctx.ellipse(3, -6, 7.5, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = colors[1];
    ctx.beginPath();
    ctx.ellipse(17, -6, 8, 32, -0.14, 0, Math.PI * 2);
    ctx.fill();

    // Spherical lighting overlay (cool shadow left, warm dawn rim right)
    const shade = ctx.createLinearGradient(-28, -8, 28, 8);
    shade.addColorStop(0, 'rgba(28, 24, 62, 0.34)');
    shade.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(0.88, 'rgba(255, 236, 194, 0.36)');
    shade.addColorStop(1, 'rgba(255, 246, 220, 0.52)');
    ctx.fillStyle = shade;
    ctx.fillRect(-30, -36, 60, 64);
    ctx.restore();

    ctx.restore();
  }

  _drawAmbientBirds(ctx) {
    const offset = (this.scroll * 0.2 + this.time * 18) % LOOP_W;
    ctx.save();
    ctx.strokeStyle = mixHex('#2b365e', '#1a2038', this.stormFactor);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const b of this.ambientBirds) {
      let x = b.baseX - offset;
      while (x < -40) x += LOOP_W;
      while (x > W + 40) x -= LOOP_W;
      const flap = Math.sin(this.time * 5.2 + b.phase);
      const y = b.baseY + Math.sin(this.time * 1.4 + b.phase) * 5;
      const wing = 8.5 * b.scale;
      const lift = flap * 4.2 * b.scale;

      ctx.lineWidth = 1.8 * b.scale;
      ctx.beginPath();
      ctx.moveTo(x - wing, y - lift);
      ctx.quadraticCurveTo(x - wing * 0.45, y - 3.5 * b.scale - lift * 0.3, x, y);
      ctx.quadraticCurveTo(x + wing * 0.45, y - 3.5 * b.scale - lift * 0.3, x + wing, y - lift);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawPurpleMountains(ctx) {
    const offset = (this.scroll * 0.18) % LOOP_W;
    const s = this.stormFactor;

    // Seamless mountain ridge profile (y values over x in 0..LOOP_W)
    const pts = [
      [0, 396], [85, 364], [190, 412], [295, 392], [420, 434],
      [525, 356], [620, 384], [735, 286], [848, 276], [965, 336],
      [1082, 316], [1185, 386], [1295, 424], [1410, 358], [1515, 388], [1600, 396]
    ];

    const snowPeaks = [
      { idx: 1, depth: 30 },
      { idx: 5, depth: 36 },
      { idx: 7, depth: 46 },
      { idx: 8, depth: 42 },
      { idx: 10, depth: 34 },
      { idx: 13, depth: 32 }
    ];

    const mGrad = ctx.createLinearGradient(0, 270, 0, 560);
    mGrad.addColorStop(0, mixHex('#7c6ab8', '#3c4063', s));
    mGrad.addColorStop(0.5, mixHex('#5d5199', '#2b3050', s));
    mGrad.addColorStop(1, mixHex('#3e3b76', '#1e223d', s));

    const rimColor = mixHex('#f5cc9f', '#7884a6', s);

    for (let rep = -1; rep <= 1; rep++) {
      const dx = rep * LOOP_W - offset;
      if (dx > W + 40 || dx + LOOP_W < -40) continue;

      ctx.save();
      ctx.translate(dx, 0);

      // Main purple mountain silhouette
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], H);
      for (const [px, py] of pts) {
        ctx.lineTo(px, py);
      }
      ctx.lineTo(LOOP_W, H);
      ctx.closePath();
      ctx.fill();

      // Sunlit slope facets on right-facing ridges for sculptural depth
      const facetGrad = ctx.createLinearGradient(680, 275, 1180, 460);
      facetGrad.addColorStop(0, `rgba(246, 198, 166, ${(0.22 * (1 - s * 0.7)).toFixed(3)})`);
      facetGrad.addColorStop(1, 'rgba(130, 108, 190, 0)');
      ctx.fillStyle = facetGrad;
      for (const pk of snowPeaks) {
        const [px, py] = pts[pk.idx];
        const [nx, ny] = pts[pk.idx + 1];
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.lineTo(px + (nx - px) * 0.35, Math.max(ny, py + 115));
        ctx.closePath();
        ctx.fill();
      }

      // Properly seated snow caps (fitted directly to each ridge vertex)
      for (const pk of snowPeaks) {
        const [lx, ly] = pts[pk.idx - 1];
        const [px, py] = pts[pk.idx];
        const [rx, ry] = pts[pk.idx + 1];
        const tL = clamp(pk.depth / Math.max(18, ly - py), 0.16, 0.42);
        const tR = clamp(pk.depth / Math.max(18, ry - py), 0.16, 0.44);
        const sxL = lerp(px, lx, tL);
        const syL = lerp(py, ly, tL);
        const sxR = lerp(px, rx, tR);
        const syR = lerp(py, ry, tR);

        // Cool shadow half of snow cap
        const snowL = ctx.createLinearGradient(sxL, py, px, syL);
        snowL.addColorStop(0, mixHex('#e9e8f8', '#9ea6c4', s));
        snowL.addColorStop(1, mixHex('#c5c6e6', '#727a9c', s));
        ctx.fillStyle = snowL;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sxL, syL);
        ctx.lineTo(lerp(sxL, px, 0.55), syL + 8);
        ctx.lineTo(px, py + pk.depth * 0.65);
        ctx.closePath();
        ctx.fill();

        // Warm dawn-lit right half of snow cap
        const snowR = ctx.createLinearGradient(px, py, sxR, syR);
        snowR.addColorStop(0, mixHex('#fff8ee', '#c6cede', s));
        snowR.addColorStop(1, mixHex('#f9dec8', '#939cb8', s));
        ctx.fillStyle = snowR;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + pk.depth * 0.65);
        ctx.lineTo(lerp(px, sxR, 0.48), syR + 7);
        ctx.lineTo(sxR, syR);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp warm rim light along mountain crest
      ctx.strokeStyle = rimColor;
      ctx.globalAlpha = 0.72 * (1 - s * 0.55);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
        else ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawTealRidgesAndWaterfall(ctx) {
    const offset = (this.scroll * 0.34) % LOOP_W;
    const s = this.stormFactor;

    const ridgePts = [
      [0, 474], [110, 444], [210, 468], [320, 412], [435, 452],
      [545, 422], [655, 472], [735, 472], [845, 424], [960, 458],
      [1085, 434], [1205, 478], [1340, 436], [1470, 464], [1600, 474]
    ];

    const tealGrad = ctx.createLinearGradient(0, 405, 0, 620);
    tealGrad.addColorStop(0, mixHex('#3f8e8e', '#264454', s));
    tealGrad.addColorStop(0.55, mixHex('#2e757a', '#1d3646', s));
    tealGrad.addColorStop(1, mixHex('#215760', '#162938', s));

    for (let rep = -1; rep <= 1; rep++) {
      const dx = rep * LOOP_W - offset;
      if (dx > W + 40 || dx + LOOP_W < -40) continue;

      ctx.save();
      ctx.translate(dx, 0);

      // Midground teal ridge
      ctx.fillStyle = tealGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (const [rx, ry] of ridgePts) {
        ctx.lineTo(rx, ry);
      }
      ctx.lineTo(LOOP_W, H);
      ctx.closePath();
      ctx.fill();

      // Dawn rim light along teal ridge
      ctx.strokeStyle = mixHex('#e9d4a6', '#67849c', s);
      ctx.globalAlpha = 0.56 * (1 - s * 0.45);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < ridgePts.length; i++) {
        if (i === 0) ctx.moveTo(ridgePts[i][0], ridgePts[i][1]);
        else ctx.lineTo(ridgePts[i][0], ridgePts[i][1]);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Cascading waterfall in the cleft at x ~ 696
      this._drawWaterfall(ctx, 696, 472, 92, s);

      ctx.restore();
    }

    // Soft atmospheric valley mist separating mountains from the meadow
    const mist = ctx.createLinearGradient(0, 498, 0, 586);
    mist.addColorStop(0, 'rgba(250, 224, 200, 0)');
    mist.addColorStop(0.55, `rgba(248, 226, 206, ${(0.22 * (1 - s * 0.5)).toFixed(3)})`);
    mist.addColorStop(1, 'rgba(248, 226, 206, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 498, W, 88);
  }

  _drawWaterfall(ctx, cx, topY, height, s) {
    const wfGrad = ctx.createLinearGradient(cx, topY, cx, topY + height);
    wfGrad.addColorStop(0, mixHex('#dff7ff', '#9db8cc', s));
    wfGrad.addColorStop(0.55, mixHex('#8ad5ec', '#5d849c', s));
    wfGrad.addColorStop(1, mixHex('#c5effa', '#8aa5b8', s));

    ctx.fillStyle = wfGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 12, topY);
    ctx.lineTo(cx + 12, topY);
    ctx.lineTo(cx + 18, topY + height);
    ctx.lineTo(cx - 18, topY + height);
    ctx.closePath();
    ctx.fill();

    // Animated falling water streaks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      const sx = cx + i * 5;
      const dropY = ((this.time * 95 + (i + 3) * 19) % height);
      ctx.beginPath();
      ctx.moveTo(sx, topY + dropY);
      ctx.lineTo(sx, topY + Math.min(height, dropY + 18));
      ctx.stroke();
    }

    // Foam mist at base
    const puff = 3 + Math.sin(this.time * 4) * 1.5;
    const foamGrad = ctx.createRadialGradient(cx, topY + height, 4, cx, topY + height, 28 + puff);
    foamGrad.addColorStop(0, 'rgba(245, 252, 255, 0.85)');
    foamGrad.addColorStop(1, 'rgba(245, 252, 255, 0)');
    ctx.fillStyle = foamGrad;
    ctx.beginPath();
    ctx.ellipse(cx, topY + height, 30 + puff, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawMeadowAndValley(ctx) {
    const offset = (this.scroll * 0.56) % LOOP_W;
    const s = this.stormFactor;

    const backHillGrad = ctx.createLinearGradient(0, 520, 0, H);
    backHillGrad.addColorStop(0, mixHex('#58b468', '#2a5846', s));
    backHillGrad.addColorStop(0.48, mixHex('#3e9657', '#1f4438', s));
    backHillGrad.addColorStop(1, mixHex('#276c44', '#163029', s));

    const frontMeadowGrad = ctx.createLinearGradient(0, 575, 0, H);
    frontMeadowGrad.addColorStop(0, mixHex('#66be6a', '#2e604b', s));
    frontMeadowGrad.addColorStop(0.5, mixHex('#439a55', '#21483a', s));
    frontMeadowGrad.addColorStop(1, mixHex('#2b6f41', '#163128', s));

    // Props layout in 0..LOOP_W space (deliberately spaced — zero overlap!)
    const pinesBack = [
      { x: 58, y: 580, s: 0.92 },
      { x: 242, y: 586, s: 1.05 },
      { x: 432, y: 590, s: 1.02 },
      { x: 525, y: 592, s: 0.96 },
      { x: 912, y: 586, s: 1.04 },
      { x: 1005, y: 590, s: 0.95 },
      { x: 1288, y: 586, s: 1.02 },
      { x: 1472, y: 582, s: 0.94 }
    ];

    const cottages = [
      { x: 332, y: 618, roof: ['#d8654a', '#a53f2f'], s: 1.0, phase: 0.4 },
      { x: 1084, y: 634, roof: ['#5c74b8', '#3c4e87'], s: 0.94, phase: 2.0 },
      { x: 1184, y: 618, roof: ['#dc6d4c', '#a4432e'], s: 0.88, phase: 3.7 },
      { x: 1408, y: 626, roof: ['#d47d42', '#9c5228'], s: 0.92, phase: 5.1 }
    ];

    const pinesFront = [
      { x: 214, y: 636, s: 0.8 },
      { x: 472, y: 638, s: 0.86 },
      { x: 956, y: 636, s: 0.84 },
      { x: 1344, y: 640, s: 0.85 }
    ];

    for (let rep = -1; rep <= 1; rep++) {
      const dx = rep * LOOP_W - offset;
      if (dx > W + 120 || dx + LOOP_W < -120) continue;

      ctx.save();
      ctx.translate(dx, 0);

      // Rolling sunlit upper meadow hills
      ctx.fillStyle = backHillGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 566);
      ctx.quadraticCurveTo(180, 526, 360, 558);
      ctx.quadraticCurveTo(510, 582, 645, 554);
      ctx.lineTo(765, 554);
      ctx.quadraticCurveTo(920, 524, 1110, 558);
      ctx.quadraticCurveTo(1320, 584, 1480, 544);
      ctx.lineTo(LOOP_W, 566);
      ctx.lineTo(LOOP_W, H);
      ctx.closePath();
      ctx.fill();

      // Rim highlight along back hill ridge
      ctx.strokeStyle = mixHex('#c8e89e', '#588270', s);
      ctx.globalAlpha = 0.6 * (1 - s * 0.45);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 566);
      ctx.quadraticCurveTo(180, 526, 360, 558);
      ctx.quadraticCurveTo(510, 582, 645, 554);
      ctx.moveTo(765, 554);
      ctx.quadraticCurveTo(920, 524, 1110, 558);
      ctx.quadraticCurveTo(1320, 584, 1480, 544);
      ctx.lineTo(LOOP_W, 566);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Foreground lush meadow contour
      ctx.fillStyle = frontMeadowGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, 598);
      ctx.quadraticCurveTo(280, 574, 595, 598);
      ctx.lineTo(820, 598);
      ctx.quadraticCurveTo(1160, 570, LOOP_W, 598);
      ctx.lineTo(LOOP_W, H);
      ctx.closePath();
      ctx.fill();

      // Sparkling perspective river flowing from valley cleft
      this._drawSparklingRiver(ctx, 708, 556, s);

      // Wildflowers scattered across the meadow
      for (const fl of this.flowers) {
        const sway = Math.sin(this.time * 2.1 + fl.phase) * 1.2;
        ctx.fillStyle = fl.color;
        ctx.globalAlpha = 0.92 * (1 - s * 0.32);
        ctx.beginPath();
        ctx.arc(fl.x + sway, fl.y, fl.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Back row pine trees
      for (const p of pinesBack) {
        this._drawGradientPine(ctx, p.x, p.y, p.s, s);
      }

      // Spinning Windmill on left sunlit knoll
      this._drawWindmill(ctx, 116, 616, s);

      // Warm-window village cottages with animated chimney smoke
      for (const c of cottages) {
        this._drawCottage(ctx, c.x, c.y, c.roof, c.s, c.phase, s);
      }

      // Coastal/valley Lighthouse with sweeping golden beam on right bluff
      this._drawLighthouse(ctx, 1244, 622, s);

      // Front accent pines (spaced cleanly between buildings)
      for (const p of pinesFront) {
        this._drawGradientPine(ctx, p.x, p.y, p.s, s);
      }

      ctx.restore();
    }
  }

  _drawSparklingRiver(ctx, cx, topY, s) {
    // Soft riverbank grass bevel
    const bankGrad = ctx.createLinearGradient(cx - 125, topY, cx + 125, H);
    bankGrad.addColorStop(0, mixHex('#387a52', '#1d3c34', s));
    bankGrad.addColorStop(1, mixHex('#245a3a', '#152b25', s));

    ctx.fillStyle = bankGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 38, topY);
    ctx.lineTo(cx + 38, topY);
    ctx.quadraticCurveTo(cx + 76, 636, cx + 132, H);
    ctx.lineTo(cx - 132, H);
    ctx.quadraticCurveTo(cx - 76, 636, cx - 38, topY);
    ctx.closePath();
    ctx.fill();

    // River water multi-stop gradient reflecting dawn sky
    const waterGrad = ctx.createLinearGradient(cx, topY, cx, H);
    waterGrad.addColorStop(0, mixHex('#7fd2eb', '#4c738a', s));
    waterGrad.addColorStop(0.35, mixHex('#60b7dc', '#3a5d76', s));
    waterGrad.addColorStop(0.75, mixHex('#519ec9', '#2e4c64', s));
    waterGrad.addColorStop(1, mixHex('#3f84b4', '#243c52', s));

    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.moveTo(cx - 31, topY);
    ctx.lineTo(cx + 31, topY);
    ctx.quadraticCurveTo(cx + 66, 638, cx + 118, H);
    ctx.lineTo(cx - 118, H);
    ctx.quadraticCurveTo(cx - 66, 638, cx - 31, topY);
    ctx.closePath();
    ctx.fill();

    // Warm dawn reflection sheen down center of river
    const sheen = ctx.createLinearGradient(cx, topY, cx, H);
    sheen.addColorStop(0, `rgba(255, 232, 184, ${(0.35 * (1 - s * 0.7)).toFixed(3)})`);
    sheen.addColorStop(1, 'rgba(255, 232, 184, 0.04)');
    ctx.fillStyle = sheen;
    ctx.beginPath();
    ctx.moveTo(cx - 10, topY);
    ctx.lineTo(cx + 10, topY);
    ctx.lineTo(cx + 38, H);
    ctx.lineTo(cx - 38, H);
    ctx.closePath();
    ctx.fill();

    // Animated horizontal water sparkles
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const prog = ((i / 16) + this.time * 0.14) % 1;
      const y = lerp(topY + 8, H - 8, prog * prog);
      const halfSpan = lerp(22, 92, prog * prog);
      const wx = cx + Math.sin(i * 4.3 + this.time * 1.6) * halfSpan * 0.62;
      const wlen = lerp(10, 32, prog);
      const alpha = (0.35 + 0.45 * Math.sin(this.time * 3.2 + i)) * (1 - s * 0.35);
      ctx.strokeStyle = `rgba(255, 250, 234, ${clamp(alpha, 0.1, 0.85).toFixed(2)})`;
      ctx.lineWidth = lerp(1.4, 2.4, prog);
      ctx.beginPath();
      ctx.moveTo(wx - wlen * 0.5, y);
      ctx.lineTo(wx + wlen * 0.5, y);
      ctx.stroke();
    }
  }

  _drawGradientPine(ctx, x, baseY, scale, s) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);

    // Contact shadow on grass
    ctx.fillStyle = 'rgba(18, 42, 32, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered shaded trunk
    const trunkGrad = ctx.createLinearGradient(-5, -18, 5, 2);
    trunkGrad.addColorStop(0, mixHex('#664128', '#3c291d', s));
    trunkGrad.addColorStop(1, mixHex('#8a5a38', '#4d3525', s));
    ctx.fillStyle = trunkGrad;
    ctx.fillRect(-4.5, -20, 9, 22);

    // Three overlapping foliage tiers with clear left-shadow / right-sunlit gradient
    const tiers = [
      { y: -14, w: 30, h: 36 },
      { y: -38, w: 25, h: 34 },
      { y: -60, w: 19, h: 32 }
    ];
    for (const t of tiers) {
      const g = ctx.createLinearGradient(-t.w, t.y - t.h, t.w, t.y);
      g.addColorStop(0, mixHex('#235e46', '#16332c', s));
      g.addColorStop(0.52, mixHex('#368459', '#214c3c', s));
      g.addColorStop(1, mixHex('#60b46b', '#336850', s));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, t.y - t.h);
      ctx.lineTo(t.w, t.y);
      ctx.lineTo(-t.w, t.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWindmill(ctx, x, baseY, s) {
    ctx.save();
    ctx.translate(x, baseY);

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(18, 40, 30, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered cream plaster tower with directional shading
    const towerGrad = ctx.createLinearGradient(-22, -98, 24, 0);
    towerGrad.addColorStop(0, mixHex('#d7cbb8', '#7d808f', s));
    towerGrad.addColorStop(0.55, mixHex('#f5ead8', '#a3a6b4', s));
    towerGrad.addColorStop(1, mixHex('#fff6e6', '#bac0cf', s));
    ctx.fillStyle = towerGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -92);
    ctx.lineTo(14, -92);
    ctx.lineTo(24, 2);
    ctx.lineTo(-24, 2);
    ctx.closePath();
    ctx.fill();

    // Conical wooden cap
    const capGrad = ctx.createLinearGradient(-16, -110, 16, -90);
    capGrad.addColorStop(0, mixHex('#694532', '#3c2b26', s));
    capGrad.addColorStop(1, mixHex('#a56c4b', '#5d4238', s));
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(0, -110);
    ctx.lineTo(17, -91);
    ctx.lineTo(-17, -91);
    ctx.closePath();
    ctx.fill();

    // Arched door and warm upper window
    ctx.fillStyle = mixHex('#5d3c28', '#33241c', s);
    ctx.beginPath();
    ctx.roundRect(-7, -22, 14, 24, [7, 7, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffd57a';
    ctx.fillRect(-5, -56, 10, 11);

    // Rotating 4-blade timber + canvas sails
    ctx.save();
    ctx.translate(0, -90);
    ctx.rotate(this.time * (0.85 + this.windFactor * 1.4));
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI * 0.5);
      // Timber spar
      ctx.fillStyle = mixHex('#6b452c', '#3c2a20', s);
      ctx.fillRect(-2, -62, 4, 62);
      // Sail panel gradient
      const sailGrad = ctx.createLinearGradient(2, -58, 16, -14);
      sailGrad.addColorStop(0, mixHex('#fff7e6', '#b8becd', s));
      sailGrad.addColorStop(1, mixHex('#e7d1b2', '#8f96a8', s));
      ctx.fillStyle = sailGrad;
      ctx.beginPath();
      ctx.moveTo(2, -58);
      ctx.lineTo(16, -54);
      ctx.lineTo(13, -14);
      ctx.lineTo(2, -14);
      ctx.closePath();
      ctx.fill();
      // Cross slats
      ctx.strokeStyle = 'rgba(110, 74, 48, 0.45)';
      ctx.lineWidth = 1;
      for (let r = -48; r <= -22; r += 10) {
        ctx.beginPath();
        ctx.moveTo(2, r);
        ctx.lineTo(14, r + 1);
        ctx.stroke();
      }
    }
    // Hub cap
    ctx.fillStyle = '#4e3120';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawCottage(ctx, x, baseY, roofColors, scale, phase, s) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(16, 38, 28, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 3, 38, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stone chimney + animated curling smoke puffs
    ctx.fillStyle = mixHex('#857b78', '#4f5260', s);
    ctx.fillRect(14, -64, 9, 24);

    for (let i = 0; i < 4; i++) {
      const p = ((this.time * 0.48 + phase + i * 0.25) % 1);
      const sx = 18.5 + p * 18 + Math.sin(this.time * 2 + i + phase) * 3;
      const sy = -68 - p * 44;
      const sr = 3.2 + p * 6.5;
      ctx.fillStyle = `rgba(242, 238, 234, ${((1 - p) * 0.48).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stucco walls with sunlit right gradient
    const wallGrad = ctx.createLinearGradient(-30, -34, 30, 0);
    wallGrad.addColorStop(0, mixHex('#dfd2bc', '#7f8394', s));
    wallGrad.addColorStop(0.6, mixHex('#f7ebd5', '#a6abb9', s));
    wallGrad.addColorStop(1, mixHex('#fff6e4', '#bcc2d0', s));
    ctx.fillStyle = wallGrad;
    ctx.fillRect(-28, -36, 56, 38);

    // Sloped pitched roof with gradient
    const roofGrad = ctx.createLinearGradient(-36, -64, 36, -34);
    roofGrad.addColorStop(0, mixHex(roofColors[1], '#393d54', s));
    roofGrad.addColorStop(0.55, mixHex(roofColors[0], '#545873', s));
    roofGrad.addColorStop(1, mixHex('#f0a27a', '#6d7290', s));
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(0, -66);
    ctx.lineTo(36, -34);
    ctx.lineTo(-36, -34);
    ctx.closePath();
    ctx.fill();

    // Door
    ctx.fillStyle = mixHex('#6f442a', '#3b281e', s);
    ctx.fillRect(-6, -18, 12, 20);

    // Warm glowing amber windows with subtle glow halo
    const drawWindow = (wx, wy) => {
      const wGlow = ctx.createRadialGradient(wx + 5, wy + 5, 2, wx + 5, wy + 5, 16);
      wGlow.addColorStop(0, 'rgba(255, 214, 118, 0.55)');
      wGlow.addColorStop(1, 'rgba(255, 188, 92, 0)');
      ctx.fillStyle = wGlow;
      ctx.beginPath();
      ctx.arc(wx + 5, wy + 5, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffe08a';
      ctx.fillRect(wx, wy, 10, 10);
      ctx.strokeStyle = 'rgba(110, 68, 36, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx, wy, 10, 10);
    };
    drawWindow(-22, -26);
    drawWindow(12, -26);

    ctx.restore();
  }

  _drawLighthouse(ctx, x, baseY, s) {
    ctx.save();
    ctx.translate(x, baseY);

    // Sweeping golden light beam (drawn behind cupola glass)
    const sweep = Math.sin(this.time * 0.95) * 0.24;
    const beamAngle = Math.PI + 0.14 + sweep;
    const beamLen = 280;
    const beamGrad = ctx.createLinearGradient(
      0,
      -120,
      Math.cos(beamAngle) * beamLen,
      -120 + Math.sin(beamAngle) * beamLen
    );
    const beamIntensity = 0.32 + s * 0.22;
    beamGrad.addColorStop(0, `rgba(255, 240, 174, ${beamIntensity.toFixed(2)})`);
    beamGrad.addColorStop(0.55, `rgba(255, 226, 150, ${(beamIntensity * 0.38).toFixed(2)})`);
    beamGrad.addColorStop(1, 'rgba(255, 226, 150, 0)');

    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, -120);
    ctx.lineTo(
      Math.cos(beamAngle - 0.11) * beamLen,
      -120 + Math.sin(beamAngle - 0.11) * beamLen
    );
    ctx.lineTo(
      Math.cos(beamAngle + 0.11) * beamLen,
      -120 + Math.sin(beamAngle + 0.11) * beamLen
    );
    ctx.closePath();
    ctx.fill();

    // Grounded contact shadow
    ctx.fillStyle = 'rgba(16, 38, 28, 0.4)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tapered striped lighthouse tower
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-11, -108);
    ctx.lineTo(11, -108);
    ctx.lineTo(17, 2);
    ctx.lineTo(-17, 2);
    ctx.closePath();
    ctx.clip();

    const stripes = [
      { y: -108, h: 22, red: true },
      { y: -86, h: 22, red: false },
      { y: -64, h: 22, red: true },
      { y: -42, h: 22, red: false },
      { y: -20, h: 24, red: true }
    ];
    for (const st of stripes) {
      const g = ctx.createLinearGradient(-17, st.y, 17, st.y);
      if (st.red) {
        g.addColorStop(0, mixHex('#b53d34', '#63292b', s));
        g.addColorStop(0.6, mixHex('#e25849', '#8c3b3a', s));
        g.addColorStop(1, mixHex('#f68b72', '#a8544e', s));
      } else {
        g.addColorStop(0, mixHex('#d9d2c4', '#7e8392', s));
        g.addColorStop(0.6, mixHex('#f8f2e6', '#aab0bf', s));
        g.addColorStop(1, mixHex('#fffaf0', '#c4cada', s));
      }
      ctx.fillStyle = g;
      ctx.fillRect(-18, st.y, 36, st.h);
    }
    ctx.restore();

    // Gallery ledge
    ctx.fillStyle = mixHex('#38445e', '#242b3d', s);
    ctx.fillRect(-15, -112, 30, 5);

    // Glowing lantern chamber
    const lGlow = ctx.createRadialGradient(0, -120, 2, 0, -120, 20);
    lGlow.addColorStop(0, 'rgba(255, 248, 198, 0.95)');
    lGlow.addColorStop(1, 'rgba(255, 224, 130, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(0, -120, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff0a6';
    ctx.fillRect(-9, -127, 18, 15);

    // Slate roof dome
    const domeGrad = ctx.createLinearGradient(-12, -142, 12, -127);
    domeGrad.addColorStop(0, '#2a344c');
    domeGrad.addColorStop(1, '#4f6082');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(13, -127);
    ctx.lineTo(-13, -127);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawWeatherBehindEntities(ctx) {
    // Wind ribbons during Tailwind Gust
    if (this.windFactor > 0.04) {
      ctx.save();
      ctx.lineCap = 'round';
      for (const rib of this.windRibbons) {
        const grad = ctx.createLinearGradient(rib.x, rib.y, rib.x + rib.len, rib.y);
        grad.addColorStop(0, 'rgba(255, 248, 232, 0)');
        grad.addColorStop(0.5, `rgba(255, 248, 232, ${(0.34 * this.windFactor).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(255, 248, 232, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(rib.x, rib.y);
        ctx.quadraticCurveTo(
          rib.x + rib.len * 0.5,
          rib.y + Math.sin(this.time * 5 + rib.y) * rib.amp,
          rib.x + rib.len,
          rib.y
        );
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawFastForeClouds(ctx) {
    const offset = (this.scroll * 1.15) % (LOOP_W + 400);
    const tint = this.stormFactor > 0.4 ? '185, 198, 224' : '255, 240, 226';
    for (const fc of this.cloudsFore) {
      let x = fc.x - offset;
      while (x < -fc.w) x += LOOP_W + 400;
      const g = ctx.createRadialGradient(x, fc.y, fc.h * 0.12, x, fc.y, fc.w * 0.52);
      g.addColorStop(0, `rgba(${tint}, ${(fc.alpha * 0.65).toFixed(2)})`);
      g.addColorStop(0.55, `rgba(${tint}, ${(fc.alpha * 0.25).toFixed(2)})`);
      g.addColorStop(1, `rgba(${tint}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, fc.y, fc.w * 0.52, fc.h * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawStormRain(ctx) {
    if (this.stormFactor <= 0.04) return;
    ctx.save();
    ctx.strokeStyle = `rgba(205, 225, 248, ${(0.38 * this.stormFactor).toFixed(2)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (const drop of this.rain) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - drop.len * 0.32, drop.y + drop.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawForegroundFoliage(ctx) {
    // Subtle botanical leaf clusters tucked strictly at extreme corners so HUD and play area stay clear
    const sway = Math.sin(this.time * 1.8) * 3.5;
    const s = this.stormFactor;
    const leafDark = mixHex('#1d5e3d', '#113026', s);
    const leafMid = mixHex('#2e854e', '#1c4a38', s);
    const leafLight = mixHex('#56b462', '#2f6a4d', s);

    const drawCluster = (leaves) => {
      for (const lf of leaves) {
        const g = ctx.createLinearGradient(lf.x - lf.rx, lf.y - lf.ry, lf.x + lf.rx, lf.y + lf.ry);
        g.addColorStop(0, leafLight);
        g.addColorStop(0.55, leafMid);
        g.addColorStop(1, leafDark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(lf.x + sway * lf.sway, lf.y, lf.rx, lf.ry, lf.rot, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Bottom-left framing cluster
    drawCluster([
      { x: 18, y: H - 6, rx: 46, ry: 22, rot: -0.25, sway: 0.4 },
      { x: 74, y: H + 4, rx: 42, ry: 20, rot: -0.1, sway: 0.5 },
      { x: 12, y: H - 34, rx: 32, ry: 17, rot: -0.45, sway: 0.6 },
      { x: 52, y: H - 20, rx: 30, ry: 15, rot: -0.22, sway: 0.7 }
    ]);

    // Bottom-right framing cluster
    drawCluster([
      { x: W - 18, y: H - 6, rx: 46, ry: 22, rot: 0.25, sway: -0.4 },
      { x: W - 74, y: H + 4, rx: 42, ry: 20, rot: 0.1, sway: -0.5 },
      { x: W - 12, y: H - 34, rx: 32, ry: 17, rot: 0.45, sway: -0.6 },
      { x: W - 52, y: H - 20, rx: 30, ry: 15, rot: 0.22, sway: -0.7 }
    ]);

    // Extreme top-left & top-right edge sprigs (kept cleanly outside the top-16px HUD margin)
    drawCluster([
      { x: 8, y: 4, rx: 30, ry: 13, rot: 0.32, sway: 0.5 },
      { x: -2, y: 24, rx: 22, ry: 11, rot: 0.55, sway: 0.6 },
      { x: W - 8, y: 4, rx: 30, ry: 13, rot: -0.32, sway: -0.5 },
      { x: W + 2, y: 24, rx: 22, ry: 11, rot: -0.55, sway: -0.6 }
    ]);
  }
}
