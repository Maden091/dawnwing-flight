// Offline procedural Web Audio synthesizer for Dawnwing

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.unlocked = true;
    } catch {
      // Ignore audio init restrictions in headless/sandboxed environments
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _ready() {
    return !this.muted && this.ctx && this.ctx.state === 'running';
  }

  playRing(combo = 1, isGolden = false) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const baseHz = isGolden ? 587.33 : 440;
    const semitones = Math.min(combo - 1, 10) * 2;
    const freq = baseHz * Math.pow(2, semitones / 12);

    this._tone(freq, 'triangle', 0.14, 0.22, now);
    this._tone(freq * 1.5, 'sine', 0.09, 0.28, now + 0.035);
    if (isGolden) {
      this._tone(freq * 2, 'sine', 0.08, 0.34, now + 0.07);
    }
  }

  playStar() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    this._tone(880, 'sine', 0.08, 0.12, now);
    this._tone(1318.5, 'sine', 0.06, 0.14, now + 0.04);
  }

  playDash() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.26);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.Q.value = 1.4;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playNearMiss() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    this._tone(523.25, 'sine', 0.1, 0.24, now);
    this._tone(783.99, 'triangle', 0.09, 0.32, now + 0.06);
  }

  playHit() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  playThunder() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(86, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playEventShift() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    this._tone(392, 'sine', 0.07, 0.22, now);
    this._tone(587.33, 'sine', 0.07, 0.26, now + 0.09);
  }

  _tone(freq, type, volume, duration, startTime) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }
}
