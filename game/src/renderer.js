// Layered painterly Canvas 2D renderer for STORMPOST
// Consistent lighting: warm coastal dawn sun on the right, dark slate squall on the left.

const W = 1280;
const H = 720;

export class WorldRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.grainPattern = this._buildGrainPattern();
  }

  _buildGrainPattern() {
    const off = document.createElement('canvas');
    off.width = 160;
    off.height = 160;
    const g = off.getContext('2d');
    const img = g.createImageData(160, 160);
    let seed = 1337;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = (seed & 255);
      img.data[i] = v;
      img.data[i + 1] = v > 128 ? v : Math.max(0, v - 8);
      img.data[i + 2] = Math.max(0, v - 14);
      img.data[i + 3] = 18;
    }
    g.putImageData(img, 0, 0);
    return this.ctx.createPattern(off, 'repeat');
  }

  render(state) {
    const ctx = this.ctx;
    ctx.save();

    // Camera shake & subtle FOV stretch when dashing
    const shakeX = state.shake > 0 ? (Math.sin(state.time * 67) * state.shake) : 0;
    const shakeY = state.shake > 0 ? (Math.cos(state.time * 59) * state.shake * 0.7) : 0;
    const dashStretch = state.dashActive > 0 ? 1 + state.dashActive * 0.022 : 1;

    if (dashStretch > 1.001) {
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(dashStretch, 1 + (dashStretch - 1) * 0.35);
      ctx.translate(-W * 0.5, -H * 0.5);
    }
    ctx.translate(shakeX, shakeY);

    this._drawSkyAndSun(ctx, state);
    this._drawHighClouds(ctx, state);
    this._drawFarMountains(ctx, state);
    this._drawCoastalBay(ctx, state);
    this._drawMidHills(ctx, state);
    this._drawLighthouseLandmark(ctx, state);
    this._drawVillageLayer(ctx, state);

    // Mid-air interactives
    this._drawRings(ctx, state);
    this._drawWindmills(ctx, state);
    this._drawGulls(ctx, state);
    this._drawParcels(ctx, state);
    this._drawLightning(ctx, state);

    // Hero biplane & particles
    this._drawParticles(ctx, state, 'back');
    this._drawHeroBiplane(ctx, state);
    this._drawParticles(ctx, state, 'front');

    // Living storm wall on left
    this._drawStormWall(ctx, state);

    // Fast foreground silhouettes along bottom border
    this._drawForegroundSilhouettes(ctx, state);

    // Speed lines, rain, lightning flash & postal stamps
    this._drawRainAndSpeedLines(ctx, state);
    this._drawStamps(ctx, state);

    if (state.lightningFlash > 0.01) {
      ctx.fillStyle = `rgba(246, 240, 224, ${Math.min(0.45, state.lightningFlash * 0.45)})`;
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }

    if (state.hitFlash > 0.01) {
      ctx.fillStyle = `rgba(217, 66, 54, ${Math.min(0.32, state.hitFlash * 0.32)})`;
      ctx.fillRect(-30, -30, W + 60, H + 60);
    }

    // Tactile paper grain & subtle atmospheric vignette
    if (this.grainPattern) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    this._drawEdgeVignette(ctx, state);
    ctx.restore();
  }

  _drawSkyAndSun(ctx, state) {
    const storm = state.stormIntensity; // 0..1
    const skyGrad = ctx.createLinearGradient(0, 0, W, H * 0.78);
    skyGrad.addColorStop(0, storm > 0.55 ? '#182438' : '#233657');
    skyGrad.addColorStop(0.36, storm > 0.55 ? '#354966' : '#4a648a');
    skyGrad.addColorStop(0.68, storm > 0.55 ? '#7e6c6f' : '#c68a6d');
    skyGrad.addColorStop(1, storm > 0.55 ? '#cf9363' : '#f3c17a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, W + 40, H + 40);

    // Warm horizon band on the right
    const warmWash = ctx.createRadialGradient(1080, 265, 25, 1040, 280, 620);
    const sunBoost = Math.max(0.45, 1 - storm * 0.45);
    warmWash.addColorStop(0, `rgba(255, 236, 178, ${0.72 * sunBoost})`);
    warmWash.addColorStop(0.32, `rgba(246, 178, 107, ${0.42 * sunBoost})`);
    warmWash.addColorStop(0.7, `rgba(218, 126, 94, ${0.14 * sunBoost})`);
    warmWash.addColorStop(1, 'rgba(218, 126, 94, 0)');
    ctx.fillStyle = warmWash;
    ctx.fillRect(0, 0, W, H);

    // Coastal sun disc
    const sunX = 1075;
    const sunY = 235;
    const sunDisc = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 64);
    sunDisc.addColorStop(0, '#fff7dd');
    sunDisc.addColorStop(0.62, '#ffd98e');
    sunDisc.addColorStop(1, 'rgba(255, 198, 114, 0)');
    ctx.fillStyle = sunDisc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal sunbeams sweeping right-to-left across the bay
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rayAlpha = (state.phaseId === 'tailwind' ? 0.13 : 0.08) * sunBoost;
    for (let i = 0; i < 4; i += 1) {
      const baseAngle = 2.42 + i * 0.14 + Math.sin(state.time * 0.25 + i) * 0.015;
      const spread = 0.055 + i * 0.01;
      const len = 840;
      const rg = ctx.createLinearGradient(sunX, sunY, sunX + Math.cos(baseAngle) * len, sunY + Math.sin(baseAngle) * len);
      rg.addColorStop(0, `rgba(255, 230, 172, ${rayAlpha})`);
      rg.addColorStop(1, 'rgba(255, 230, 172, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(baseAngle - spread) * len, sunY + Math.sin(baseAngle - spread) * len);
      ctx.lineTo(sunX + Math.cos(baseAngle + spread) * len, sunY + Math.sin(baseAngle + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawHighClouds(ctx, state) {
    const scroll = state.worldX * 0.065;
    const clouds = [
      { base: 140, y: 112, scale: 1.05, shade: 0.72 },
      { base: 430, y: 84, scale: 0.92, shade: 0.56 },
      { base: 760, y: 132, scale: 1.18, shade: 0.35 },
      { base: 1090, y: 98, scale: 0.98, shade: 0.2 },
      { base: 1420, y: 152, scale: 0.85, shade: 0.28 },
    ];
    const span = 1660;
    for (const c of clouds) {
      let x = ((c.base - scroll) % span + span) % span - 180;
      const y = c.y + Math.sin(state.time * 0.35 + c.base) * 3;
      const s = c.scale;

      // Cool underside
      const under = ctx.createLinearGradient(x, y - 28 * s, x + 60 * s, y + 26 * s);
      under.addColorStop(0, `rgba(54, 69, 98, ${0.55 + c.shade * 0.22})`);
      under.addColorStop(1, 'rgba(136, 114, 128, 0.38)');
      ctx.fillStyle = under;
      this._cloudBlob(ctx, x - 6 * s, y + 7 * s, s);

      // Sunlit cream-apricot top-right crown
      const lit = ctx.createLinearGradient(x - 65 * s, y + 18 * s, x + 78 * s, y - 34 * s);
      lit.addColorStop(0, 'rgba(148, 134, 152, 0.72)');
      lit.addColorStop(0.55, 'rgba(235, 198, 174, 0.82)');
      lit.addColorStop(1, 'rgba(255, 236, 204, 0.92)');
      ctx.fillStyle = lit;
      this._cloudBlob(ctx, x, y, s);
    }
  }

  _cloudBlob(ctx, x, y, s) {
    ctx.beginPath();
    ctx.arc(x - 48 * s, y + 8 * s, 26 * s, 0, Math.PI * 2);
    ctx.arc(x - 16 * s, y - 8 * s, 36 * s, 0, Math.PI * 2);
    ctx.arc(x + 26 * s, y - 4 * s, 32 * s, 0, Math.PI * 2);
    ctx.arc(x + 60 * s, y + 9 * s, 23 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawFarMountains(ctx, state) {
    const scroll = state.worldX * 0.13;
    const ridgeW = 420;
    const startIdx = Math.floor(scroll / ridgeW) - 1;

    // Distant blue-violet mountain range
    const farGrad = ctx.createLinearGradient(0, 290, 0, 510);
    farGrad.addColorStop(0, '#5a5f86');
    farGrad.addColorStop(0.55, '#4c5478');
    farGrad.addColorStop(1, '#3a4c68');
    ctx.fillStyle = farGrad;
    ctx.beginPath();
    ctx.moveTo(-20, 520);
    for (let i = startIdx; i <= startIdx + 5; i += 1) {
      const x0 = i * ridgeW - scroll;
      const peakH = 318 + Math.sin(i * 1.9 + 0.5) * 44;
      const midH = 368 + Math.cos(i * 2.4) * 28;
      ctx.lineTo(x0, 445);
      ctx.lineTo(x0 + ridgeW * 0.34, peakH);
      ctx.lineTo(x0 + ridgeW * 0.58, midH);
      ctx.lineTo(x0 + ridgeW * 0.8, peakH + 22);
      ctx.lineTo(x0 + ridgeW, 445);
    }
    ctx.lineTo(W + 40, 520);
    ctx.closePath();
    ctx.fill();

    // Warm sunlit eastern facets on mountain slopes
    ctx.fillStyle = 'rgba(248, 198, 146, 0.16)';
    for (let i = startIdx; i <= startIdx + 5; i += 1) {
      const x0 = i * ridgeW - scroll;
      const peakH = 318 + Math.sin(i * 1.9 + 0.5) * 44;
      const midH = 368 + Math.cos(i * 2.4) * 28;
      ctx.beginPath();
      ctx.moveTo(x0 + ridgeW * 0.34, peakH);
      ctx.lineTo(x0 + ridgeW * 0.58, midH);
      ctx.lineTo(x0 + ridgeW * 0.44, 460);
      ctx.closePath();
      ctx.fill();
    }

    // Soft coastal haze band separating mountains and sea
    const haze = ctx.createLinearGradient(0, 420, 0, 488);
    haze.addColorStop(0, 'rgba(232, 188, 152, 0)');
    haze.addColorStop(0.6, 'rgba(234, 196, 158, 0.24)');
    haze.addColorStop(1, 'rgba(195, 178, 168, 0.08)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 420, W, 68);
  }

  _drawCoastalBay(ctx, state) {
    const seaY = 472;
    const seaH = 98;
    const seaGrad = ctx.createLinearGradient(0, seaY, W, seaY + seaH);
    seaGrad.addColorStop(0, '#1d3247');
    seaGrad.addColorStop(0.45, '#2b556b');
    seaGrad.addColorStop(0.82, '#447989');
    seaGrad.addColorStop(1, '#799993');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaY, W, seaH);

    // Sun reflection path across the bay on the right
    const refl = ctx.createLinearGradient(880, seaY, 1240, seaY + seaH);
    refl.addColorStop(0, 'rgba(255, 206, 134, 0)');
    refl.addColorStop(0.55, 'rgba(255, 214, 146, 0.34)');
    refl.addColorStop(1, 'rgba(255, 232, 176, 0.2)');
    ctx.fillStyle = refl;
    ctx.fillRect(860, seaY, 420, seaH);

    // Animated wave glints
    const scroll = state.worldX * 0.24;
    ctx.strokeStyle = 'rgba(255, 238, 198, 0.42)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 26; i += 1) {
      const gx = ((i * 78 - scroll) % (W + 140) + (W + 140)) % (W + 140) - 70;
      const gy = seaY + 12 + (i % 5) * 15 + Math.sin(state.time * 2.2 + i) * 1.6;
      const len = 14 + (i % 3) * 12;
      ctx.globalAlpha = gx > 720 ? 0.55 : 0.22;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + len, gy);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Distant tiny sailboats
    const boatScroll = state.worldX * 0.2;
    for (let i = 0; i < 2; i += 1) {
      const bx = ((520 + i * 640 - boatScroll) % 1560 + 1560) % 1560 - 120;
      const by = seaY + 26 + i * 16 + Math.sin(state.time * 2.4 + i) * 2;
      ctx.fillStyle = '#2c3747';
      ctx.beginPath();
      ctx.moveTo(bx - 10, by);
      ctx.lineTo(bx + 10, by);
      ctx.lineTo(bx + 7, by + 4);
      ctx.lineTo(bx - 7, by + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8ecd4';
      ctx.beginPath();
      ctx.moveTo(bx, by - 16);
      ctx.lineTo(bx + 9, by - 1);
      ctx.lineTo(bx, by - 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawMidHills(ctx, state) {
    const scroll = state.worldX * 0.32;
    const hillW = 360;
    const startIdx = Math.floor(scroll / hillW) - 1;

    const hillGrad = ctx.createLinearGradient(0, 468, 0, 595);
    hillGrad.addColorStop(0, '#366559');
    hillGrad.addColorStop(0.55, '#2a534c');
    hillGrad.addColorStop(1, '#1d3c3a');
    ctx.fillStyle = hillGrad;

    ctx.beginPath();
    ctx.moveTo(-20, 620);
    for (let i = startIdx; i <= startIdx + 5; i += 1) {
      const x0 = i * hillW - scroll;
      const h1 = 508 + Math.sin(i * 1.7) * 24;
      const h2 = 486 + Math.cos(i * 2.1) * 22;
      ctx.quadraticCurveTo(x0 + hillW * 0.28, h1, x0 + hillW * 0.55, h2);
      ctx.quadraticCurveTo(x0 + hillW * 0.82, h2 + 24, x0 + hillW, 520);
    }
    ctx.lineTo(W + 40, 620);
    ctx.closePath();
    ctx.fill();

    // Warm rim edge along upper hillside
    ctx.strokeStyle = 'rgba(246, 206, 138, 0.26)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  _drawLighthouseLandmark(ctx, state) {
    const remaining = state.routeLength - state.distance;
    const visible = state.forceLighthouseX !== null || remaining < 480;
    if (!visible) return;

    const lx = state.forceLighthouseX !== null
      ? state.forceLighthouseX
      : 1090 + (remaining - 60) * 1.1;
    const ly = 548;

    ctx.save();
    // Craggy headland rock
    const rockGrad = ctx.createLinearGradient(lx - 85, ly - 24, lx + 95, ly + 82);
    rockGrad.addColorStop(0, '#364151');
    rockGrad.addColorStop(0.65, '#4b5563');
    rockGrad.addColorStop(1, '#6f6b64');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 90, ly + 72);
    ctx.lineTo(lx - 66, ly + 4);
    ctx.lineTo(lx - 26, ly - 16);
    ctx.lineTo(lx + 42, ly - 12);
    ctx.lineTo(lx + 88, ly + 18);
    ctx.lineTo(lx + 106, ly + 72);
    ctx.closePath();
    ctx.fill();

    // Rotating lighthouse light beam
    const beamAngle = -0.32 + Math.sin(state.time * 1.35) * 0.22;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const bLen = 460;
    const bx = lx + 4;
    const by = ly - 134;
    const bg = ctx.createLinearGradient(bx, by, bx - Math.cos(beamAngle) * bLen, by + Math.sin(beamAngle) * bLen);
    bg.addColorStop(0, 'rgba(255, 240, 178, 0.52)');
    bg.addColorStop(0.55, 'rgba(255, 218, 128, 0.16)');
    bg.addColorStop(1, 'rgba(255, 218, 128, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx - Math.cos(beamAngle - 0.12) * bLen, by + Math.sin(beamAngle - 0.12) * bLen);
    ctx.lineTo(bx - Math.cos(beamAngle + 0.12) * bLen, by + Math.sin(beamAngle + 0.12) * bLen);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Striped stone lighthouse tower
    const towerGrad = ctx.createLinearGradient(lx - 24, ly - 120, lx + 28, ly - 120);
    towerGrad.addColorStop(0, '#a89f91');
    towerGrad.addColorStop(0.55, '#ede4d3');
    towerGrad.addColorStop(1, '#fff6e3');
    ctx.fillStyle = towerGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 24, ly - 8);
    ctx.lineTo(lx - 15, ly - 122);
    ctx.lineTo(lx + 17, ly - 122);
    ctx.lineTo(lx + 27, ly - 8);
    ctx.closePath();
    ctx.fill();

    // Crimson bands
    const bandColor = ctx.createLinearGradient(lx - 24, 0, lx + 27, 0);
    bandColor.addColorStop(0, '#8d2a26');
    bandColor.addColorStop(0.65, '#cc3f38');
    bandColor.addColorStop(1, '#e65b4c');
    ctx.fillStyle = bandColor;
    [
      { y1: -102, y2: -80, w1: 17, w2: 19 },
      { y1: -58, y2: -34, w1: 21, w2: 23 },
    ].forEach((b) => {
      ctx.beginPath();
      ctx.moveTo(lx - b.w1, ly + b.y1);
      ctx.lineTo(lx + b.w1 + 2, ly + b.y1);
      ctx.lineTo(lx + b.w2 + 2, ly + b.y2);
      ctx.lineTo(lx - b.w2, ly + b.y2);
      ctx.closePath();
      ctx.fill();
    });

    // Gallery deck & brass lantern room
    ctx.fillStyle = '#253142';
    ctx.fillRect(lx - 21, ly - 126, 44, 6);
    const lantern = ctx.createRadialGradient(lx + 1, ly - 135, 2, lx + 1, ly - 135, 20);
    lantern.addColorStop(0, '#fffce2');
    lantern.addColorStop(0.5, '#ffd76f');
    lantern.addColorStop(1, 'rgba(255, 185, 72, 0)');
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(lx + 1, ly - 135, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffeeb0';
    ctx.fillRect(lx - 11, ly - 144, 24, 18);
    ctx.fillStyle = '#263244';
    ctx.beginPath();
    ctx.moveTo(lx - 15, ly - 144);
    ctx.lineTo(lx + 1, ly - 160);
    ctx.lineTo(lx + 17, ly - 144);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawVillageLayer(ctx, state) {
    // Rolling lush meadow terrain
    const groundGrad = ctx.createLinearGradient(0, 540, 0, H);
    groundGrad.addColorStop(0, '#4f8054');
    groundGrad.addColorStop(0.35, '#3b6a48');
    groundGrad.addColorStop(0.75, '#274c39');
    groundGrad.addColorStop(1, '#19322a');
    ctx.fillStyle = groundGrad;

    const scroll = state.worldX * 0.65;
    const seg = 220;
    const start = Math.floor(scroll / seg) - 1;

    ctx.beginPath();
    ctx.moveTo(-20, H + 20);
    for (let i = start; i <= start + 8; i += 1) {
      const x0 = i * seg - scroll;
      const y0 = 562 + Math.sin(i * 1.45) * 14;
      const y1 = 554 + Math.cos(i * 1.85) * 12;
      ctx.quadraticCurveTo(x0 + seg * 0.5, y1, x0 + seg, y0);
    }
    ctx.lineTo(W + 30, H + 20);
    ctx.closePath();
    ctx.fill();

    // Sunlit meadow edge highlight
    ctx.strokeStyle = 'rgba(241, 211, 134, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Meadow wildflower & grass speckle
    for (let i = 0; i < 36; i += 1) {
      const fx = ((i * 64 - scroll * 1.05) % (W + 120) + (W + 120)) % (W + 120) - 60;
      const fy = 588 + ((i * 37) % 86);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(248, 212, 118, 0.45)' : 'rgba(130, 178, 116, 0.32)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Background pine trees along the village terrace
    const treeScroll = state.worldX * 0.72;
    const treeSpacing = 148;
    const tStart = Math.floor(treeScroll / treeSpacing) - 1;
    for (let i = tStart; i <= tStart + 11; i += 1) {
      const tx = i * treeSpacing - treeScroll + Math.sin(i * 3.1) * 26;
      const ty = 568 + Math.cos(i * 1.9) * 10;
      const scale = 0.78 + (Math.abs(Math.sin(i * 2.3)) * 0.34);
      this._drawPineTree(ctx, tx, ty, scale);
    }

    // Delivery cottages (world-aligned interactive houses)
    for (const house of state.houses) {
      if (house.x < -140 || house.x > W + 140) continue;
      this._drawCottage(ctx, house, state.time);
    }
  }

  _drawPineTree(ctx, x, y, s) {
    // Contact shadow
    ctx.fillStyle = 'rgba(16, 30, 24, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4 * s, 20 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Trunk
    ctx.fillStyle = '#563928';
    ctx.fillRect(x - 4 * s, y - 12 * s, 8 * s, 16 * s);

    // Three layered shaded boughs (shadow left, sunlit right)
    const tiers = [
      { top: -64, bot: -30, half: 18 },
      { top: -46, bot: -16, half: 24 },
      { top: -28, bot: -4, half: 29 },
    ];
    for (const t of tiers) {
      const g = ctx.createLinearGradient(x - t.half * s, y + t.top * s, x + t.half * s, y + t.bot * s);
      g.addColorStop(0, '#1e4236');
      g.addColorStop(0.55, '#2e634a');
      g.addColorStop(1, '#588c5b');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x, y + t.top * s);
      ctx.lineTo(x + t.half * s, y + t.bot * s);
      ctx.lineTo(x - t.half * s, y + t.bot * s);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawCottage(ctx, house, time) {
    const x = house.x;
    const y = house.y;
    const w = house.w;
    const h = house.h;

    ctx.save();

    // Soft rising amber beacon column for active undelivered mail targets
    if (house.isTarget && !house.delivered) {
      const pulse = 0.72 + Math.sin(time * 4.5 + house.id) * 0.22;
      const beam = ctx.createLinearGradient(x, y - h - 130, x, y - h + 6);
      beam.addColorStop(0, 'rgba(255, 212, 118, 0)');
      beam.addColorStop(0.55, `rgba(255, 204, 108, ${0.14 * pulse})`);
      beam.addColorStop(1, `rgba(255, 220, 134, ${0.34 * pulse})`);
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(x - w * 0.28, y - h - 130);
      ctx.lineTo(x + w * 0.28, y - h - 130);
      ctx.lineTo(x + w * 0.46, y - h + 4);
      ctx.lineTo(x - w * 0.46, y - h + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Contact shadow grounding cottage on hill
    ctx.fillStyle = 'rgba(13, 25, 20, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, w * 0.62, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chimney + gentle smoke curls
    const chimX = x + w * 0.24;
    const chimY = y - h - 24;
    ctx.fillStyle = '#6c524b';
    ctx.fillRect(chimX, chimY, 12, 26);
    ctx.fillStyle = '#8b6d62';
    ctx.fillRect(chimX - 2, chimY, 16, 4);

    for (let s = 0; s < 3; s += 1) {
      const p = ((time * 0.6 + s * 0.33 + house.id * 0.17) % 1);
      const sx = chimX + 6 - p * 26;
      const sy = chimY - 6 - p * 34;
      ctx.fillStyle = house.delivered
        ? `rgba(255, 232, 178, ${(1 - p) * 0.45})`
        : `rgba(225, 222, 216, ${(1 - p) * 0.34})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 4 + p * 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cottage walls (left shaded plaster, right warm sunlit cream)
    const wallGrad = ctx.createLinearGradient(x - w * 0.5, y - h, x + w * 0.5, y);
    wallGrad.addColorStop(0, '#b5a897');
    wallGrad.addColorStop(0.5, '#dfd3bd');
    wallGrad.addColorStop(1, '#f4e7cf');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(x - w * 0.46, y - h * 0.68, w * 0.92, h * 0.68);

    // Timber base plinth
    ctx.fillStyle = '#53433b';
    ctx.fillRect(x - w * 0.47, y - 8, w * 0.94, 8);

    // Door
    ctx.fillStyle = '#663c2a';
    ctx.fillRect(x - 9, y - 30, 18, 28);
    ctx.fillStyle = '#e8b35a';
    ctx.beginPath();
    ctx.arc(x + 4, y - 16, 2, 0, Math.PI * 2);
    ctx.fill();

    // Mullioned windows (flare warm amber once delivered!)
    const litGlow = house.delivered ? 1 : (house.isTarget ? 0.85 : 0.42);
    const winPositions = [x - w * 0.29, x + w * 0.16];
    for (const wx of winPositions) {
      if (house.delivered) {
        const halo = ctx.createRadialGradient(wx + 7, y - h * 0.38, 2, wx + 7, y - h * 0.38, 24);
        halo.addColorStop(0, 'rgba(255, 215, 112, 0.55)');
        halo.addColorStop(1, 'rgba(255, 215, 112, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(wx + 7, y - h * 0.38, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = litGlow > 0.7 ? '#ffd675' : '#8596a3';
      ctx.fillRect(wx, y - h * 0.48, 15, 16);
      ctx.strokeStyle = '#5a4334';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(wx, y - h * 0.48, 15, 16);
      ctx.beginPath();
      ctx.moveTo(wx + 7.5, y - h * 0.48);
      ctx.lineTo(wx + 7.5, y - h * 0.48 + 16);
      ctx.moveTo(wx, y - h * 0.48 + 8);
      ctx.lineTo(wx + 15, y - h * 0.48 + 8);
      ctx.stroke();
    }

    // Pitched shingle roof (terracotta for target roofs, slate for background cottages)
    const roofGrad = ctx.createLinearGradient(x - w * 0.56, y - h, x + w * 0.56, y - h * 0.6);
    if (house.isTarget) {
      roofGrad.addColorStop(0, '#8d3629');
      roofGrad.addColorStop(0.55, '#c74c37');
      roofGrad.addColorStop(1, '#e6724c');
    } else {
      roofGrad.addColorStop(0, '#3a4a62');
      roofGrad.addColorStop(0.6, '#506480');
      roofGrad.addColorStop(1, '#70849c');
    }
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.56, y - h * 0.64);
    ctx.lineTo(x, y - h - 14);
    ctx.lineTo(x + w * 0.56, y - h * 0.64);
    ctx.closePath();
    ctx.fill();

    // Roof warm sunlight rim on right slope
    ctx.strokeStyle = 'rgba(255, 224, 164, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - h - 14);
    ctx.lineTo(x + w * 0.56, y - h * 0.64);
    ctx.stroke();

    // Target rooftop landing pad & warm mail lantern OR delivered parcel badge
    if (house.isTarget && !house.delivered) {
      const bob = Math.sin(time * 5.2 + house.id) * 4;
      // Crisp postal drop chevron above roof
      ctx.fillStyle = '#fff1cc';
      ctx.strokeStyle = '#9c2f27';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - h - 22 + bob);
      ctx.lineTo(x - 11, y - h - 36 + bob);
      ctx.lineTo(x + 11, y - h - 36 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing target mat at ridge
      ctx.fillStyle = '#ffe599';
      ctx.fillRect(x - 16, y - h * 0.85, 32, 6);
      ctx.fillStyle = '#c83e36';
      ctx.fillRect(x - 8, y - h * 0.85, 16, 6);
    } else if (house.delivered) {
      // Resting delivered parcel on roof + celebration lantern flare
      ctx.fillStyle = '#c88c52';
      ctx.fillRect(x - 9, y - h - 18, 18, 13);
      ctx.strokeStyle = '#d94438';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - h - 18);
      ctx.lineTo(x, y - h - 5);
      ctx.moveTo(x - 9, y - h - 11.5);
      ctx.lineTo(x + 9, y - h - 11.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawWindmills(ctx, state) {
    for (const mill of state.windmills) {
      if (mill.x < -120 || mill.x > W + 120) continue;
      const x = mill.x;
      const baseY = mill.baseY;
      const hubY = mill.hubY;

      ctx.save();
      // Ground shadow
      ctx.fillStyle = 'rgba(13, 26, 20, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, baseY + 5, 36, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tapered stone-and-plaster windmill tower
      const tw = ctx.createLinearGradient(x - 24, hubY, x + 26, baseY);
      tw.addColorStop(0, '#8d8072');
      tw.addColorStop(0.58, '#d4c6b0');
      tw.addColorStop(1, '#f0e2c8');
      ctx.fillStyle = tw;
      ctx.beginPath();
      ctx.moveTo(x - 26, baseY);
      ctx.lineTo(x - 15, hubY);
      ctx.lineTo(x + 15, hubY);
      ctx.lineTo(x + 26, baseY);
      ctx.closePath();
      ctx.fill();

      // Conical timber cap
      ctx.fillStyle = '#5e3c2d';
      ctx.beginPath();
      ctx.moveTo(x - 18, hubY + 2);
      ctx.lineTo(x, hubY - 22);
      ctx.lineTo(x + 18, hubY + 2);
      ctx.closePath();
      ctx.fill();

      // Spinning 4-blade timber-and-sail rotor
      ctx.translate(x, hubY);
      ctx.rotate(mill.angle);
      const r = mill.bladeRadius;

      // Subtle swept danger arc
      ctx.strokeStyle = 'rgba(248, 224, 178, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      for (let b = 0; b < 4; b += 1) {
        ctx.rotate(Math.PI * 0.5);
        // Timber spar
        ctx.fillStyle = '#523424';
        ctx.fillRect(-3, 0, 6, r);
        // Cream canvas sail lattice
        const sailGrad = ctx.createLinearGradient(2, 14, 18, r - 4);
        sailGrad.addColorStop(0, '#e8d7b7');
        sailGrad.addColorStop(1, '#c8ae82');
        ctx.fillStyle = sailGrad;
        ctx.fillRect(3, 18, 15, r - 22);
        ctx.strokeStyle = 'rgba(82, 52, 36, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(3, 18, 15, r - 22);
        for (let rib = 32; rib < r - 8; rib += 16) {
          ctx.beginPath();
          ctx.moveTo(3, rib);
          ctx.lineTo(18, rib);
          ctx.stroke();
        }
      }

      // Brass hub
      ctx.fillStyle = '#c88d3a';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffdf9a';
      ctx.beginPath();
      ctx.arc(2, -2, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawRings(ctx, state) {
    for (const ring of state.rings) {
      if (ring.x < -80 || ring.x > W + 80) continue;
      const x = ring.x;
      const y = ring.y + Math.sin(state.time * 3.2 + ring.phase) * 6;
      const rx = 20;
      const ry = ring.radius;

      ctx.save();
      if (ring.collected) {
        const fade = Math.max(0, 1 - ring.collectTimer * 2.6);
        const expand = 1 + ring.collectTimer * 1.4;
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#ffe28c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, y, rx * expand, ry * expand, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Soft warm golden glow inside the ring
      const glow = ctx.createRadialGradient(x, y, 4, x, y, ry * 1.15);
      glow.addColorStop(0, 'rgba(255, 224, 130, 0.24)');
      glow.addColorStop(0.65, 'rgba(235, 172, 62, 0.1)');
      glow.addColorStop(1, 'rgba(235, 172, 62, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(x, y, rx * 1.9, ry * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Brass/gold ring torus with metallic highlight
      const ringGrad = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
      ringGrad.addColorStop(0, '#b57424');
      ringGrad.addColorStop(0.42, '#f5c458');
      ringGrad.addColorStop(0.68, '#fff1b3');
      ringGrad.addColorStop(1, '#c9872b');

      ctx.lineWidth = 8;
      ctx.strokeStyle = '#6f4212';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineWidth = 5.2;
      ctx.strokeStyle = ringGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Fluttering crimson airmail ribbon streamer at top & bottom of ring
      const wave = Math.sin(state.time * 8 + ring.phase) * 5;
      ctx.strokeStyle = '#d9483b';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - 4, y - ry + 2);
      ctx.quadraticCurveTo(x - 18, y - ry - 4 + wave, x - 34, y - ry + 2 - wave * 0.5);
      ctx.moveTo(x - 4, y + ry - 2);
      ctx.quadraticCurveTo(x - 18, y + ry + 4 - wave, x - 32, y + ry - 2 + wave * 0.5);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawGulls(ctx, state) {
    for (const gull of state.gulls) {
      if (gull.x < -60 || gull.x > W + 60) continue;
      const flap = Math.sin(state.time * 13 + gull.phase);
      const wingY = flap * 12;

      ctx.save();
      ctx.translate(gull.x, gull.y);
      ctx.scale(gull.scale, gull.scale);

      // Rear wing
      ctx.strokeStyle = '#9aa8b8';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.quadraticCurveTo(6, -12 - wingY * 0.7, 16, -5 - wingY);
      ctx.stroke();

      // Gull body (warm sunlit cream top, cool belly)
      ctx.fillStyle = '#f6efe4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 5.5, -0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#aeb9c7';
      ctx.beginPath();
      ctx.ellipse(1, 2.2, 9, 3, -0.05, 0, Math.PI);
      ctx.fill();

      // Beak (facing left into flight path)
      ctx.fillStyle = '#e59a3a';
      ctx.beginPath();
      ctx.moveTo(-11, -1);
      ctx.lineTo(-18, 1.2);
      ctx.lineTo(-10, 3);
      ctx.closePath();
      ctx.fill();

      // Front wing with dark charcoal wingtip
      ctx.strokeStyle = '#fff9f0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.quadraticCurveTo(3, -10 + wingY * 0.85, 16, -2 + wingY);
      ctx.stroke();
      ctx.strokeStyle = '#364354';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, -5 + wingY * 0.9);
      ctx.lineTo(17, -2 + wingY);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawParcels(ctx, state) {
    // Parcel drop arc trail behind falling parcels
    for (const p of state.parcels) {
      if (p.trail && p.trail.length > 1) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 240, 204, 0.45)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.moveTo(p.trail[0].x, p.trail[0].y);
        for (let i = 1; i < p.trail.length; i += 1) {
          ctx.lineTo(p.trail[i].x, p.trail[i].y);
        }
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }

    for (const p of state.parcels) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1.16, 1.16);
      const sway = Math.sin(state.time * 5.5 + p.id) * 0.14 * p.chuteOpen;
      ctx.rotate(sway);

      // Deploying striped silk parachute
      if (p.chuteOpen > 0.04) {
        const s = p.chuteOpen;
        const canopyY = -30 * s;
        const canopyR = 22 * s;

        // Shroud strings
        ctx.strokeStyle = 'rgba(246, 236, 214, 0.82)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-canopyR + 2, canopyY + 4);
        ctx.lineTo(-5, -6);
        ctx.moveTo(0, canopyY + 2);
        ctx.lineTo(0, -6);
        ctx.moveTo(canopyR - 2, canopyY + 4);
        ctx.lineTo(5, -6);
        ctx.stroke();

        // Canopy dome (cream & crimson stripes)
        const cGrad = ctx.createLinearGradient(-canopyR, canopyY - canopyR, canopyR, canopyY + 4);
        cGrad.addColorStop(0, '#d8ccb8');
        cGrad.addColorStop(0.55, '#faf0dc');
        cGrad.addColorStop(1, '#fff9ec');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(0, canopyY + 5, canopyR, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();

        // Center crimson stripe on canopy
        ctx.fillStyle = '#cf3f36';
        ctx.beginPath();
        ctx.moveTo(-canopyR * 0.34, canopyY + 5);
        ctx.quadraticCurveTo(0, canopyY - canopyR * 1.12, canopyR * 0.34, canopyY + 5);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(92, 46, 36, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, canopyY + 5, canopyR, Math.PI, 0, false);
        ctx.stroke();
      }

      // Kraft-paper parcel crate with red postal twine & wax seal
      const boxGrad = ctx.createLinearGradient(-11, -9, 11, 9);
      boxGrad.addColorStop(0, '#a66e3c');
      boxGrad.addColorStop(0.55, '#d6995b');
      boxGrad.addColorStop(1, '#ebb577');
      ctx.fillStyle = boxGrad;
      ctx.fillRect(-11, -9, 22, 18);
      ctx.strokeStyle = '#6c421f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-11, -9, 22, 18);

      // Twine cross & crimson seal
      ctx.strokeStyle = '#f6e7c8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 9);
      ctx.moveTo(-11, 0);
      ctx.lineTo(11, 0);
      ctx.stroke();

      ctx.fillStyle = '#d13c34';
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  _drawLightning(ctx, state) {
    for (const bolt of state.lightnings) {
      ctx.save();
      const x = bolt.x;
      const topY = bolt.topY || 96;

      // Dark billowing storm thunderhead cloud cluster positioned cleanly below top HUD
      const puffs = [
        { dx: -36, dy: 4, r: 44 },
        { dx: 0, dy: -6, r: 54 },
        { dx: 38, dy: 4, r: 42 },
      ];
      for (const pf of puffs) {
        const pod = ctx.createRadialGradient(x + pf.dx, topY + pf.dy, 6, x + pf.dx, topY + pf.dy, pf.r);
        pod.addColorStop(0, 'rgba(20, 30, 48, 0.88)');
        pod.addColorStop(0.58, 'rgba(34, 48, 72, 0.52)');
        pod.addColorStop(1, 'rgba(34, 48, 72, 0)');
        ctx.fillStyle = pod;
        ctx.beginPath();
        ctx.arc(x + pf.dx, topY + pf.dy, pf.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (bolt.state === 'telegraph') {
        const urgency = 1 - bolt.timer / bolt.telegraphDuration;
        const pulse = 0.55 + Math.sin(state.time * 28) * 0.35;

        // Vertical charge warning corridor
        const col = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
        col.addColorStop(0, 'rgba(255, 226, 150, 0)');
        col.addColorStop(0.5, `rgba(255, 226, 154, ${0.14 + urgency * 0.22})`);
        col.addColorStop(1, 'rgba(255, 226, 150, 0)');
        ctx.fillStyle = col;
        ctx.fillRect(x - 28, topY + 6, 56, 565 - topY);

        // Crackling dashed preview line
        ctx.strokeStyle = `rgba(255, 236, 178, ${(0.48 + urgency * 0.48) * pulse})`;
        ctx.lineWidth = 2.2 + urgency * 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.moveTo(x, topY + 8);
        ctx.lineTo(x, 565);
        ctx.stroke();
        ctx.setLineDash([]);

        // Warning spark ring at thunderhead base
        ctx.strokeStyle = `rgba(255, 234, 168, ${0.78 * pulse})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(x, topY + 14, 11 + urgency * 9, 0, Math.PI * 2);
        ctx.stroke();
      } else if (bolt.state === 'strike') {
        const alpha = Math.min(1, bolt.timer / 0.16);
        const pts = bolt.segments;

        // Thunderhead internal discharge glow
        const headGlow = ctx.createRadialGradient(x, topY + 6, 4, x, topY + 6, 62);
        headGlow.addColorStop(0, `rgba(245, 250, 255, ${0.75 * alpha})`);
        headGlow.addColorStop(0.5, `rgba(162, 206, 255, ${0.35 * alpha})`);
        headGlow.addColorStop(1, 'rgba(162, 206, 255, 0)');
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(x, topY + 6, 62, 0, Math.PI * 2);
        ctx.fill();

        // Outer electric glow
        ctx.strokeStyle = `rgba(170, 212, 255, ${0.58 * alpha})`;
        ctx.lineWidth = 20;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        this._traceBolt(ctx, pts);
        ctx.stroke();

        // Warm pale-gold mid glow
        ctx.strokeStyle = `rgba(255, 240, 186, ${0.88 * alpha})`;
        ctx.lineWidth = 8.5;
        this._traceBolt(ctx, pts);
        ctx.stroke();

        // Brilliant white core
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = 3.4;
        this._traceBolt(ctx, pts);
        ctx.stroke();

        // Secondary fork branches
        ctx.strokeStyle = `rgba(235, 244, 255, ${0.8 * alpha})`;
        ctx.lineWidth = 2.6;
        for (const br of bolt.branches) {
          this._traceBolt(ctx, br);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  _traceBolt(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  }

  _drawHeroBiplane(ctx, state) {
    const p = state.plane;
    const invBlink = p.invuln > 0 && Math.floor(state.time * 18) % 2 === 0;

    ctx.save();
    if (invBlink) ctx.globalAlpha = 0.65;

    // Draw dynamic flowing pilot scarf in world coordinates first
    this._drawScarf(ctx, p.scarf);

    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);

    // Subtle banking & wing-flex offsets
    const bankY = Math.max(-9, Math.min(9, p.vy * 0.022));
    const flex = Math.max(-5, Math.min(5, -p.vy * 0.012));

    // Scale ensures hero plane spans ~208px from tail rudder to prop spinner!
    const s = 1.32;
    ctx.scale(s, s);

    // Wingtip dash slipstream ribbons
    if (state.dashActive > 0.05) {
      ctx.save();
      const da = Math.min(0.85, state.dashActive);
      const rg = ctx.createLinearGradient(-155, 0, 18, 0);
      rg.addColorStop(0, 'rgba(255, 224, 146, 0)');
      rg.addColorStop(1, `rgba(255, 232, 162, ${da * 0.72})`);
      ctx.strokeStyle = rg;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-14, -24 + flex);
      ctx.quadraticCurveTo(-80, -28 + Math.sin(state.time * 24) * 4, -152, -22);
      ctx.moveTo(-14, 18 - flex * 0.5);
      ctx.quadraticCurveTo(-82, 22 - Math.sin(state.time * 24) * 4, -148, 18);
      ctx.stroke();
      ctx.restore();
    }

    // 1. Under-fuselage wooden mail crate sling (visibly holds remaining parcels!)
    ctx.save();
    ctx.translate(4, 21);
    // Struts holding crate
    ctx.strokeStyle = '#533522';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -9);
    ctx.lineTo(-14, 2);
    ctx.moveTo(16, -9);
    ctx.lineTo(14, 2);
    ctx.stroke();

    // Crate wooden tray
    ctx.fillStyle = '#714729';
    ctx.fillRect(-19, 1, 38, 12);
    ctx.strokeStyle = '#3f2616';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-19, 1, 38, 12);

    // Individual parcels visible inside the crate (0..3)
    for (let i = 0; i < p.cargo; i += 1) {
      const px = -14 + i * 11;
      ctx.fillStyle = '#dc9f62';
      ctx.fillRect(px, -3, 9.5, 9);
      ctx.strokeStyle = '#7d4a22';
      ctx.lineWidth = 1;
      ctx.strokeRect(px, -3, 9.5, 9);
      ctx.fillStyle = '#cf3b32';
      ctx.fillRect(px + 3.5, -3, 2, 9);
    }

    // Front slat rails across crate
    ctx.fillStyle = '#99643c';
    ctx.fillRect(-19, 5, 38, 3);
    ctx.restore();

    // 2. Landing gear wheels (classic strut + spoked rubber tire)
    ctx.strokeStyle = '#3c2a21';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(22, 12);
    ctx.lineTo(31, 31);
    ctx.moveTo(39, 11);
    ctx.lineTo(31, 31);
    ctx.stroke();
    ctx.fillStyle = '#21252e';
    ctx.beginPath();
    ctx.arc(31, 32, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9b57e';
    ctx.beginPath();
    ctx.arc(31, 32, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 3. Rear horizontal stabilizer & lower wing (far side / shaded)
    const lowWingGrad = ctx.createLinearGradient(-10, 8, 38, 22);
    lowWingGrad.addColorStop(0, '#8d1e1e');
    lowWingGrad.addColorStop(0.55, '#c2312c');
    lowWingGrad.addColorStop(1, '#dc4c3f');
    ctx.fillStyle = lowWingGrad;
    ctx.beginPath();
    ctx.roundRect(-14, 9 - bankY * 0.25, 56, 10, 5);
    ctx.fill();
    ctx.strokeStyle = '#5e1415';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 4. Tail fin & rudder with cream postal stripe
    const tailGrad = ctx.createLinearGradient(-76, -24, -48, 8);
    tailGrad.addColorStop(0, '#962221');
    tailGrad.addColorStop(0.65, '#d43c34');
    tailGrad.addColorStop(1, '#eb5b49');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-54, -2);
    ctx.quadraticCurveTo(-63, -27, -75, -24);
    ctx.quadraticCurveTo(-81, -10, -76, 4);
    ctx.lineTo(-50, 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#601516';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Cream stripe on rudder
    ctx.fillStyle = '#f8ebd0';
    ctx.beginPath();
    ctx.moveTo(-68, -22);
    ctx.lineTo(-63, -20);
    ctx.lineTo(-66, 3);
    ctx.lineTo(-71, 3);
    ctx.closePath();
    ctx.fill();

    // 5. Fuselage body (rich curved crimson gradient, warm highlight top, deep burgundy belly)
    const fuseGrad = ctx.createLinearGradient(0, -16, 0, 20);
    fuseGrad.addColorStop(0, '#f2624e');
    fuseGrad.addColorStop(0.32, '#d83a32');
    fuseGrad.addColorStop(0.75, '#a62322');
    fuseGrad.addColorStop(1, '#6f1618');
    ctx.fillStyle = fuseGrad;
    ctx.beginPath();
    ctx.moveTo(-72, -1);
    ctx.quadraticCurveTo(-24, -14, 24, -14);
    ctx.lineTo(58, -11);
    ctx.quadraticCurveTo(67, -1, 58, 12);
    ctx.lineTo(18, 15);
    ctx.quadraticCurveTo(-28, 14, -72, 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5e1416';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cream airmail racing stripe & brass emblem along fuselage
    ctx.fillStyle = '#f7e9cc';
    ctx.beginPath();
    ctx.moveTo(-64, 1);
    ctx.lineTo(44, -3);
    ctx.lineTo(44, 3);
    ctx.lineTo(-64, 4);
    ctx.closePath();
    ctx.fill();

    // Brass postal circle badge on fuselage side
    ctx.fillStyle = '#e4a94b';
    ctx.beginPath();
    ctx.arc(-26, 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d2420';
    ctx.beginPath();
    ctx.arc(-26, 1, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Warm sun rim light along top spine of fuselage
    ctx.strokeStyle = 'rgba(255, 224, 174, 0.6)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-45, -8);
    ctx.quadraticCurveTo(10, -13.5, 52, -10.5);
    ctx.stroke();

    // Brass radial engine cowling & louvres
    const cowlGrad = ctx.createLinearGradient(48, -12, 66, 12);
    cowlGrad.addColorStop(0, '#b57b33');
    cowlGrad.addColorStop(0.45, '#f1c26d');
    cowlGrad.addColorStop(1, '#855320');
    ctx.fillStyle = cowlGrad;
    ctx.beginPath();
    ctx.roundRect(47, -11.5, 16, 23, [3, 8, 8, 3]);
    ctx.fill();
    ctx.strokeStyle = '#5a3614';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Exhaust manifold pipe
    ctx.strokeStyle = '#47362e';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(48, -4);
    ctx.lineTo(31, -6);
    ctx.stroke();

    // 6. Open cockpit + leather-capped pilot silhouette + brass goggles
    ctx.fillStyle = '#251a18';
    ctx.beginPath();
    ctx.ellipse(-6, -12, 13, 5.5, 0, Math.PI, 0, false);
    ctx.fill();

    // Windscreen glass glint
    ctx.strokeStyle = 'rgba(232, 245, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(5, -13);
    ctx.lineTo(1, -21);
    ctx.stroke();

    // Pilot head & leather flying helmet
    ctx.fillStyle = '#5c3723';
    ctx.beginPath();
    ctx.arc(-5, -18, 6.8, 0, Math.PI * 2);
    ctx.fill();
    // Goggles glint
    ctx.fillStyle = '#ffd982';
    ctx.beginPath();
    ctx.ellipse(-0.5, -19, 3.2, 2.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0.4, -19.6, 1, 0, Math.PI * 2);
    ctx.fill();

    // 7. Interplane spruce struts & cross-bracing wires
    const upperY = -28 + bankY * 0.45 + flex;
    ctx.strokeStyle = 'rgba(248, 224, 184, 0.48)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, upperY + 5);
    ctx.lineTo(30, 12);
    ctx.moveTo(30, upperY + 5);
    ctx.lineTo(0, 12);
    ctx.stroke();

    ctx.strokeStyle = '#c99352';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, upperY + 4);
    ctx.lineTo(6, 13);
    ctx.moveTo(31, upperY + 4);
    ctx.lineTo(33, 13);
    ctx.stroke();

    // 8. Broad upper wing with warm top sunlight rim & fabric rib lines
    const upWingGrad = ctx.createLinearGradient(-16, upperY - 6, 46, upperY + 12);
    upWingGrad.addColorStop(0, '#c02d28');
    upWingGrad.addColorStop(0.5, '#e8493c');
    upWingGrad.addColorStop(1, '#ff8761');
    ctx.fillStyle = upWingGrad;
    ctx.beginPath();
    ctx.roundRect(-18, upperY - 4, 66, 11.5, 5.5);
    ctx.fill();
    ctx.strokeStyle = '#6c1818';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Subtle fabric rib highlights & sunlit leading edge
    ctx.strokeStyle = 'rgba(255, 226, 178, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-12, upperY - 2.6);
    ctx.lineTo(43, upperY - 2.6);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(110, 22, 22, 0.25)';
    ctx.lineWidth = 1;
    for (let rx = -8; rx <= 38; rx += 9) {
      ctx.beginPath();
      ctx.moveTo(rx, upperY - 3);
      ctx.lineTo(rx - 2, upperY + 6.5);
      ctx.stroke();
    }

    // 9. Spinning propeller motion-blur disc + flashing twin blades + brass spinner
    const propX = 68;
    const propSpin = state.time * 48;
    const propH = 34 + Math.sin(propSpin) * 3;

    const blurGrad = ctx.createRadialGradient(propX, 0, 2, propX, 0, propH);
    blurGrad.addColorStop(0, 'rgba(255, 240, 200, 0.52)');
    blurGrad.addColorStop(0.55, 'rgba(230, 224, 212, 0.28)');
    blurGrad.addColorStop(1, 'rgba(230, 224, 212, 0)');
    ctx.fillStyle = blurGrad;
    ctx.beginPath();
    ctx.ellipse(propX, 0, 6.5, propH, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic flashing propeller blades
    const bladeLen = Math.cos(propSpin) * 31;
    ctx.strokeStyle = 'rgba(255, 245, 220, 0.85)';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(propX, -bladeLen);
    ctx.lineTo(propX, bladeLen);
    ctx.stroke();

    // Central brass spinner cone
    ctx.fillStyle = '#e7b355';
    ctx.beginPath();
    ctx.moveTo(62, -5.5);
    ctx.quadraticCurveTo(75, 0, 62, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#6c4519';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.restore();
  }

  _drawScarf(ctx, nodes) {
    if (!nodes || nodes.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Dark outline for crisp contrast against bright sky
    ctx.strokeStyle = 'rgba(84, 34, 24, 0.55)';
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i += 1) {
      ctx.lineTo(nodes[i].x, nodes[i].y);
    }
    ctx.stroke();

    // Cream silk scarf body
    const g = ctx.createLinearGradient(nodes[0].x, nodes[0].y, nodes[nodes.length - 1].x, nodes[nodes.length - 1].y);
    g.addColorStop(0, '#fff5de');
    g.addColorStop(0.65, '#f3c66c');
    g.addColorStop(1, '#dc5a44');
    ctx.strokeStyle = g;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y);
    for (let i = 1; i < nodes.length; i += 1) {
      ctx.lineTo(nodes[i].x, nodes[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  _drawStormWall(ctx, state) {
    const edgeX = state.stormWallX; // Typically 115..330 px from left edge
    ctx.save();

    // 1. Atmospheric rain-shadow mist spilling ahead of the storm front
    const mistGrad = ctx.createLinearGradient(0, 0, edgeX + 165, 0);
    mistGrad.addColorStop(0, 'rgba(11, 18, 30, 0.86)');
    mistGrad.addColorStop(0.55, 'rgba(20, 31, 49, 0.56)');
    mistGrad.addColorStop(0.82, 'rgba(32, 46, 68, 0.22)');
    mistGrad.addColorStop(1, 'rgba(32, 46, 68, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(-20, -20, edgeX + 185, H + 40);

    // 2. Soft backlit cumulus wisps along the leading edge (painterly volumetric puffs)
    const count = 9;
    for (let i = 0; i <= count; i += 1) {
      const y = (i / count) * (H + 90) - 45;
      const sway = Math.sin(state.time * 0.9 + i * 1.35) * 24 + Math.cos(state.time * 0.65 - i * 0.9) * 14;
      const r = 74 + (i % 3) * 18;
      const cx = edgeX + sway - 8;

      const puff = ctx.createRadialGradient(cx + r * 0.28, y - r * 0.12, r * 0.1, cx, y, r);
      puff.addColorStop(0, 'rgba(164, 152, 154, 0.52)');
      puff.addColorStop(0.45, 'rgba(58, 76, 104, 0.72)');
      puff.addColorStop(0.82, 'rgba(24, 36, 56, 0.88)');
      puff.addColorStop(1, 'rgba(18, 28, 44, 0)');
      ctx.fillStyle = puff;
      ctx.beginPath();
      ctx.arc(cx, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Solid deep indigo-charcoal cumulonimbus body
    const bodyGrad = ctx.createLinearGradient(0, 0, edgeX + 12, 0);
    bodyGrad.addColorStop(0, '#090f1a');
    bodyGrad.addColorStop(0.58, '#131e31');
    bodyGrad.addColorStop(0.9, '#22334f');
    bodyGrad.addColorStop(1, 'rgba(38, 55, 82, 0.86)');
    ctx.fillStyle = bodyGrad;
    this._stormCloudCurtain(ctx, edgeX - 18, state.time * 1.15 + 1.2, 0.92);

    // 4. Rolling darker inner storm lobes for layered depth
    for (let i = 0; i <= 7; i += 1) {
      const y = (i / 7) * (H + 60) - 30;
      const sway = Math.cos(state.time * 1.3 + i * 1.6) * 18;
      const r = 64 + (i % 2) * 22;
      const cx = edgeX - 58 + sway;
      const innerPuff = ctx.createRadialGradient(cx + 18, y - 10, 8, cx, y, r);
      innerPuff.addColorStop(0, 'rgba(48, 66, 94, 0.52)');
      innerPuff.addColorStop(0.65, 'rgba(16, 25, 40, 0.82)');
      innerPuff.addColorStop(1, 'rgba(10, 16, 28, 0)');
      ctx.fillStyle = innerPuff;
      ctx.beginPath();
      ctx.arc(cx, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Internal flickering sheet-lightning veins glowing THROUGH the storm wall!
    const flicker = Math.sin(state.time * 17) * Math.sin(state.time * 6.3);
    const veinAlpha = state.forceStormVeins ? 0.92 : (flicker > 0.32 ? (flicker - 0.32) * 1.45 : 0);
    if (veinAlpha > 0.04) {
      const gx = edgeX - 72;
      const gy = 278 + Math.sin(state.time * 2.1) * 48;

      const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, 155);
      glow.addColorStop(0, `rgba(218, 236, 255, ${veinAlpha * 0.62})`);
      glow.addColorStop(0.45, `rgba(116, 162, 228, ${veinAlpha * 0.32})`);
      glow.addColorStop(1, 'rgba(116, 162, 228, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(gx, gy, 155, 0, Math.PI * 2);
      ctx.fill();

      // Main glowing electric vein
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(168, 212, 255, ${veinAlpha * 0.55})`;
      ctx.lineWidth = 8;
      this._stormVeinPath(ctx, gx, gy);
      ctx.stroke();

      ctx.strokeStyle = `rgba(244, 250, 255, ${veinAlpha * 0.95})`;
      ctx.lineWidth = 2.4;
      this._stormVeinPath(ctx, gx, gy);
      ctx.stroke();

      // Fork twigs
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx + 14, gy - 44);
      ctx.lineTo(gx + 52, gy - 12);
      ctx.lineTo(gx + 68, gy + 14);
      ctx.moveTo(gx - 16, gy + 4);
      ctx.lineTo(gx - 54, gy + 38);
      ctx.moveTo(gx + 20, gy + 54);
      ctx.lineTo(gx + 54, gy + 88);
      ctx.stroke();
    }

    // 6. Swirling wind gusts & tumbling storm debris peeling off the squall front
    ctx.strokeStyle = 'rgba(202, 222, 244, 0.32)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const p = ((state.time * 0.85 + i * 0.17) % 1);
      const wx = edgeX - 28 + p * 168;
      const wy = 92 + i * 88 + Math.sin(p * 6 + i) * 14;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.48;
      ctx.beginPath();
      ctx.moveTo(wx - 48, wy + 12);
      ctx.quadraticCurveTo(wx, wy - 8, wx + 44, wy + 4);
      ctx.stroke();

      // Tumbling leaf / spray speck carried by squall gust
      ctx.fillStyle = 'rgba(28, 42, 56, 0.72)';
      ctx.beginPath();
      ctx.ellipse(wx + 24, wy - 4, 4.5, 2.1, p * 5 + i, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  _stormVeinPath(ctx, gx, gy) {
    ctx.beginPath();
    ctx.moveTo(gx - 28, gy - 118);
    ctx.lineTo(gx + 14, gy - 44);
    ctx.lineTo(gx - 16, gy + 4);
    ctx.lineTo(gx + 20, gy + 54);
    ctx.lineTo(gx - 12, gy + 122);
  }

  _stormCloudCurtain(ctx, edgeX, t, radiusScale) {
    ctx.beginPath();
    ctx.moveTo(-40, -40);
    ctx.lineTo(edgeX + 10, -40);
    const count = 9;
    for (let i = 0; i <= count; i += 1) {
      const y = (i / count) * (H + 80) - 40;
      const sway = Math.sin(t + i * 1.25) * 26 + Math.cos(t * 0.7 - i * 0.8) * 14;
      const r = (62 + (i % 3) * 16) * radiusScale;
      const cx = edgeX + sway - (i === 0 || i === count ? 8 : 0);
      ctx.arc(cx, y, r, -Math.PI * 0.5, Math.PI * 0.5, false);
    }
    ctx.lineTo(-40, H + 40);
    ctx.closePath();
    ctx.fill();
  }

  _drawForegroundSilhouettes(ctx, state) {
    // Fast-passing bottom-border silhouettes (pine crowns & telegraph poles) strictly in bottom 11%
    const scroll = state.worldX * 1.48;
    ctx.save();

    // Telegraph wires dipping between poles along the very bottom rim
    const poleSpacing = 520;
    const pStart = Math.floor(scroll / poleSpacing) - 1;
    ctx.strokeStyle = 'rgba(13, 21, 30, 0.72)';
    ctx.lineWidth = 1.8;
    for (let i = pStart; i <= pStart + 4; i += 1) {
      const x1 = i * poleSpacing - scroll;
      const x2 = (i + 1) * poleSpacing - scroll;
      const topY = 648;
      // Pole
      ctx.fillStyle = '#111b24';
      ctx.fillRect(x1 - 4, topY, 8, H - topY + 12);
      ctx.fillRect(x1 - 15, topY + 6, 30, 4);

      // Dipping telegraph wire
      ctx.beginPath();
      ctx.moveTo(x1, topY + 8);
      ctx.quadraticCurveTo((x1 + x2) * 0.5, topY + 34, x2, topY + 8);
      ctx.stroke();
    }

    // Fast dark coastal pine crown silhouettes hugging bottom edge
    const crownSpacing = 195;
    const cStart = Math.floor(scroll / crownSpacing) - 1;
    ctx.fillStyle = '#0e191f';
    for (let i = cStart; i <= cStart + 9; i += 1) {
      const cx = i * crownSpacing - scroll + Math.sin(i * 2.7) * 32;
      const h = 44 + (Math.abs(Math.sin(i * 1.9)) * 34);
      ctx.beginPath();
      ctx.moveTo(cx, H - h);
      ctx.lineTo(cx + 38, H + 12);
      ctx.lineTo(cx - 38, H + 12);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _drawParticles(ctx, state, layer) {
    for (const pt of state.particles) {
      if (pt.layer !== layer) continue;
      const lifeRatio = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = lifeRatio * pt.alpha;

      if (pt.kind === 'smoke') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.8 - lifeRatio * 0.8), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'feather') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = '#fff9ee';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'spark') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - pt.vx * 0.03, pt.y - pt.vy * 0.03);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawRainAndSpeedLines(ctx, state) {
    ctx.save();

    // Organic scattered diagonal rain streaks heavier near the storm wall
    const rainCount = Math.floor(65 + state.stormIntensity * 125);
    ctx.lineWidth = 1.25;
    for (let i = 0; i < rainCount; i += 1) {
      const h1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
      const h2 = Math.sin(i * 78.233 + 1.618) * 43758.5453;
      const u = h1 - Math.floor(h1);
      const v = h2 - Math.floor(h2);
      const rx = ((u * (W + 240) + state.time * (540 + (i % 5) * 45)) % (W + 240)) - 120;
      const ry = ((v * (H + 140) + state.time * (860 + (i % 4) * 60)) % (H + 140)) - 70;
      const inStormZone = rx < state.stormWallX + 240;
      if (!inStormZone && state.stormIntensity < 0.35 && i % 3 !== 0) continue;
      const len = inStormZone ? 26 + (i % 3) * 8 : 16 + (i % 3) * 5;
      ctx.strokeStyle = inStormZone ? 'rgba(208, 228, 250, 0.36)' : 'rgba(218, 232, 248, 0.2)';
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - len * 0.38, ry + len);
      ctx.stroke();
    }

    // High-speed tailwind / dash streaks along top & bottom periphery
    const speedFactor = Math.max(state.dashActive, state.phaseId === 'tailwind' ? 0.55 : 0);
    if (speedFactor > 0.08) {
      ctx.strokeStyle = `rgba(255, 240, 198, ${speedFactor * 0.34})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 18; i += 1) {
        const sx = W - (((state.time * 1650 + i * 193) % (W + 320)) - 160);
        const sy = i % 2 === 0 ? 74 + (i * 19) % 130 : 480 + (i * 23) % 160;
        const slen = 65 + (i % 4) * 32;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - slen, sy);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawStamps(ctx, state) {
    for (const st of state.stamps) {
      const t = Math.max(0, Math.min(1, st.life / st.maxLife));
      const scale = st.life > st.maxLife - 0.14
        ? 0.72 + ((st.maxLife - st.life) / 0.14) * 0.36
        : 1;
      const alpha = t < 0.25 ? t / 0.25 : 1;

      ctx.save();
      ctx.translate(st.x, st.y);
      ctx.rotate(st.angle);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      ctx.font = '700 15px Georgia, "Times New Roman", serif';
      const tw = ctx.measureText(st.text).width;
      const padX = 12;
      const bw = tw + padX * 2;
      const bh = 28;

      // Cream airmail stamp parchment tag with notched border
      ctx.fillStyle = st.bg || '#fbf0d9';
      ctx.strokeStyle = st.border || '#c23b31';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-bw * 0.5, -bh * 0.5, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      // Inner cancellation hairline
      ctx.strokeStyle = 'rgba(194, 59, 49, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-bw * 0.5 + 3, -bh * 0.5 + 3, bw - 6, bh - 6);

      ctx.fillStyle = st.color || '#9a261f';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.text, 0, 1);

      ctx.restore();
    }
  }

  _drawEdgeVignette(ctx, state) {
    const vig = ctx.createRadialGradient(W * 0.54, H * 0.5, H * 0.42, W * 0.5, H * 0.5, W * 0.72);
    vig.addColorStop(0, 'rgba(10, 15, 24, 0)');
    vig.addColorStop(1, `rgba(10, 15, 24, ${0.28 + state.stormIntensity * 0.16})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
}
