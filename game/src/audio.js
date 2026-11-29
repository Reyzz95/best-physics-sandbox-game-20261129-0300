// Runtuh — every sound is synthesized with WebAudio, no audio files.
// The context is created lazily on the first user gesture, so the game
// never asks for anything before the player touches it.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  tone(freq, dur, type = 'sine', vol = 0.15, slideTo = 0) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  noise(dur, vol = 0.2, freq = 800) {
    if (!this.ctx || !this.enabled) return;
    try {
      const t = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.value = vol;
      src.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      src.start(t);
    } catch {
      // Sound is garnish; a failure here must never break the game.
    }
  }

  click() {
    this.tone(700, 0.05, 'square', 0.06);
  }

  pop() {
    this.tone(500, 0.07, 'sine', 0.12, 900);
  }

  snap() {
    this.noise(0.12, 0.25, 2500);
    this.tone(180, 0.08, 'triangle', 0.12, 60);
  }

  creak() {
    this.tone(120, 0.25, 'sawtooth', 0.05, 90);
  }

  thud(s = 0.5) {
    this.tone(90, 0.18, 'sine', 0.1 + s * 0.2, 40);
    this.noise(0.08, 0.08 + s * 0.12, 400);
  }

  boom() {
    this.noise(0.7, 0.5, 300);
    this.tone(60, 0.6, 'sine', 0.35, 28);
  }

  chime() {
    this.tone(660, 0.15, 'sine', 0.15);
    setTimeout(() => this.tone(880, 0.25, 'sine', 0.15), 120);
    setTimeout(() => this.tone(1320, 0.35, 'sine', 0.12), 260);
  }
}
