// Procedural Web Audio engine: piston-propeller drone, alpine wind rush,
// golden ring pass chime, touchdown thump & chord. Offline, zero audio files.

export function createAudio() {
  let ctx = null;
  let propOsc = null;
  let propSub = null;
  let propGain = null;
  let windGain = null;
  let started = false;
  let muted = false;

  function unlock() {
    if (started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      // Piston-propeller warm low-pass saw + sub triangle
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      propGain = ctx.createGain();
      propGain.gain.value = 0.0;

      propOsc = ctx.createOscillator();
      propOsc.type = 'sawtooth';
      propOsc.frequency.value = 68;

      propSub = ctx.createOscillator();
      propSub.type = 'triangle';
      propSub.frequency.value = 34;

      propOsc.connect(filter);
      propSub.connect(filter);
      filter.connect(propGain);
      propGain.connect(ctx.destination);
      propOsc.start();
      propSub.start();

      // Filtered white noise for alpine wind rush
      const bufSize = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 520;
      windFilter.Q.value = 0.7;

      windGain = ctx.createGain();
      windGain.gain.value = 0.0;

      noise.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();

      started = true;
    } catch {
      started = false;
    }
  }

  function playTone(freq, dur, vol = 0.14, type = 'sine', delay = 0) {
    if (!started || muted || !ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function update(state) {
    if (!started || !ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const p = state.plane;
    const now = ctx.currentTime;
    const active = state.mode === 'playing' || state.mode === 'title';
    const volScale = muted ? 0 : active ? (state.mode === 'title' ? 0.35 : 1.0) : 0.15;

    const baseHz = 54 + p.throttle * 48 + (p.speed / 60) * 18;
    propOsc.frequency.setTargetAtTime(baseHz, now, 0.08);
    propSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.08);
    propGain.gain.setTargetAtTime(0.055 * volScale * (0.4 + p.throttle * 0.6), now, 0.1);
    windGain.gain.setTargetAtTime(0.032 * volScale * Math.min(1, p.speed / 55), now, 0.12);

    for (const ev of state.events) {
      if (ev.type === 'ring') {
        playTone(587.33, 0.24, 0.14, 'triangle', 0);
        playTone(880.0, 0.32, 0.12, 'triangle', 0.07);
        playTone(1174.66, 0.4, 0.1, 'sine', 0.14);
      } else if (ev.type === 'touchdown') {
        playTone(92, 0.28, 0.18, 'triangle', 0);
        playTone(523.25, 0.45, 0.11, 'sine', 0.12);
        playTone(659.25, 0.55, 0.1, 'sine', 0.22);
        playTone(783.99, 0.65, 0.11, 'sine', 0.32);
      } else if (ev.type === 'crash') {
        playTone(130, 0.38, 0.18, 'sawtooth', 0);
        playTone(72, 0.5, 0.16, 'triangle', 0.06);
      }
    }
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, update, toggleMute };
}
