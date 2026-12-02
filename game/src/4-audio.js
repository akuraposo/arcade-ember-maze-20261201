// EMBER MAZE — 4-audio.js
// All sound is synthesized live with WebAudio oscillators — no audio files,
// no network. A tiny synth: short blips, arpeggios and sweeps, all original.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  /** Must be called from a user gesture at least once; safe to call anytime. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  }

  tone(freq, dur, type = 'sine', vol = 1, slideTo = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Ember collected: pitch climbs with the combo chain. */
  collect(combo) {
    const base = 520 + Math.min(combo, 12) * 32;
    this.tone(base, 0.09, 'sine', 0.9);
    this.tone(base * 1.5, 0.07, 'triangle', 0.4, 0, 0.02);
  }

  /** Risk ember (near a warden): a brighter double-chime. */
  risk(combo) {
    const base = 660 + Math.min(combo, 12) * 32;
    this.tone(base, 0.1, 'square', 0.35);
    this.tone(base * 2, 0.14, 'sine', 0.7, 0, 0.05);
  }

  /** Lantern flare picked up: rising arpeggio. */
  flare() {
    [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.8, 0, i * 0.07));
  }

  /** Shield picked up: warm major chord. */
  shield() {
    [330, 415, 494].forEach((f) => this.tone(f, 0.3, 'sine', 0.6));
  }

  /** Warden eaten during a flare: quick descending zap. */
  eat() {
    this.tone(880, 0.22, 'sawtooth', 0.5, 110);
    this.tone(1760, 0.12, 'sine', 0.4, 0, 0.02);
  }

  /** Player caught: low falling wail. */
  death() {
    this.tone(320, 0.7, 'sawtooth', 0.55, 55);
    this.tone(160, 0.8, 'triangle', 0.5, 40, 0.08);
  }

  /** Round cleared: short victory fanfare. */
  clear() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.8, 0, i * 0.1));
    this.tone(1319, 0.4, 'sine', 0.5, 0, 0.42);
  }

  /** Game start blip. */
  start() {
    this.tone(440, 0.1, 'triangle', 0.7);
    this.tone(660, 0.14, 'triangle', 0.7, 0, 0.09);
  }
}
