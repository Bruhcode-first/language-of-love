// Soft ambient pad + chimes, generated live (no audio files, no copyrighted music).

const CHORDS = [
  [53, 57, 60, 64], // Fmaj7
  [50, 53, 57, 60], // Dm7
  [46, 50, 53, 57], // Bbmaj7
  [48, 52, 55, 59], // Cmaj7
];
const CHIME = [72, 74, 76, 79, 81, 84];
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Ambient {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.timers = [];
  }

  start() {
    if (this.ctx) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = (this.ctx = new Ctx());
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    // simple echo for space
    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.38;
    const wet = ctx.createGain();
    wet.gain.value = 0.45;
    this.delay.connect(fb).connect(this.delay);
    this.delay.connect(wet).connect(this.master);

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 900;
    this.filter.connect(this.master);

    this._fadeTo(this.muted ? 0 : 0.22, 3);
    let i = 0;
    const playChord = () => this._chord(CHORDS[i++ % CHORDS.length]);
    playChord();
    this.timers.push(setInterval(playChord, 6000));
    this.timers.push(setInterval(() => Math.random() < 0.7 && this._chime(), 1400));
  }

  _fadeTo(v, secs) {
    const g = this.master.gain, now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(v, now + secs);
  }

  _chord(notes) {
    const ctx = this.ctx, now = ctx.currentTime;
    notes.forEach((m) => {
      [-6, 6].forEach((detune) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz(m);
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(0.028, now + 2.2);
        g.gain.linearRampToValueAtTime(0, now + 7.5);
        o.connect(g).connect(this.filter);
        o.start(now);
        o.stop(now + 7.6);
      });
    });
  }

  _chime() {
    const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = hz(CHIME[Math.floor(Math.random() * CHIME.length)]);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.05, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    o.connect(g);
    g.connect(this.master);
    g.connect(this.delay);
    o.start(now);
    o.stop(now + 2.5);
  }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this._fadeTo(m ? 0 : 0.22, 0.6);
  }

  stop() {
    this.timers.forEach(clearInterval);
    this.timers = [];
    this.ctx?.close();
    this.ctx = null;
  }
}
