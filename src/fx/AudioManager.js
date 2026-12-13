// Tamamen sentezlenmiş ses (asset yok) — prototip için yeterli, gerçek ses dosyalarıyla
// değiştirmek kolay: aynı metod adları korunur.
//  • Sürekli fırça sesi: beyaz gürültü → filtre → kazanç. Alet değişince filtre değişir,
//    parmak hızı sesi açar ("ne kadar hızlı sürtersen o kadar köpürür" hissi).
//  • Para: ardışık toplamalarda perde yükselir (tatmin merdiveni).
const TOOL_SOUND = {
  hose:    { type: 'bandpass', freq: 1400, q: 0.8, vol: 0.35, mod: 900 },
  foam:    { type: 'bandpass', freq: 3200, q: 2.5, vol: 0.2,  mod: 1500 },
  grinder: { type: 'highpass', freq: 2500, q: 0.7, vol: 0.18, mod: 2000, tone: 170 },
  spray:   { type: 'highpass', freq: 5000, q: 0.5, vol: 0.2,  mod: 1500 },
  polish:  { type: 'lowpass',  freq: 500,  q: 1,   vol: 0.4,  mod: 300 },
};

export class AudioManager {
  constructor() { this.ctx = null; this.coinStep = 0; this.lastCoin = 0; this.muted = false; }

  /** Kullanıcı dokunuşunda çağrılmalı (mobil tarayıcı kuralı). */
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(ctx.destination);

    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    this.filter = ctx.createBiquadFilter();
    this.brushGain = ctx.createGain(); this.brushGain.gain.value = 0;
    src.connect(this.filter).connect(this.brushGain).connect(this.master); src.start();

    this.osc = ctx.createOscillator(); this.osc.type = 'sawtooth'; this.osc.frequency.value = 170;
    this.oscGain = ctx.createGain(); this.oscGain.gain.value = 0;
    this.osc.connect(this.oscGain).connect(this.master); this.osc.start();
  }

  setBrush(tool, intensity) {
    if (!this.ctx || this.muted) return;
    const p = TOOL_SOUND[tool] || TOOL_SOUND.hose, t = this.ctx.currentTime;
    this.filter.type = p.type; this.filter.Q.value = p.q;
    this.filter.frequency.setTargetAtTime(p.freq + p.mod * intensity, t, 0.05);
    this.brushGain.gain.setTargetAtTime(p.vol * (0.35 + 0.65 * intensity), t, 0.04);
    this.oscGain.gain.setTargetAtTime(p.tone ? 0.045 : 0, t, 0.05);
    if (p.tone) this.osc.frequency.setTargetAtTime(p.tone + 60 * intensity, t, 0.05);
  }

  stopBrush() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.brushGain.gain.setTargetAtTime(0, t, 0.08);
    this.oscGain.gain.setTargetAtTime(0, t, 0.06);
  }

  blip(freq, dur, type = 'sine', vol = 0.25, when = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  coin() {
    const now = performance.now();
    this.coinStep = now - this.lastCoin < 260 ? Math.min(this.coinStep + 1, 14) : 0;
    this.lastCoin = now;
    const f = 1046 * Math.pow(2, this.coinStep / 12);
    this.blip(f, 0.08, 'square', 0.05);
    this.blip(f * 1.5, 0.12, 'sine', 0.12, 0.03);
  }

  stageDone() { this.blip(660, 0.1, 'triangle', 0.2); this.blip(990, 0.16, 'triangle', 0.2, 0.08); }
  chime() { [523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.22, 'triangle', 0.18, i * 0.07)); }
  pop() { this.blip(420, 0.06, 'sine', 0.25); this.blip(840, 0.08, 'sine', 0.15, 0.03); }
  angry() { this.blip(233, 0.18, 'square', 0.07); this.blip(196, 0.25, 'square', 0.07, 0.15); }
  deny() { this.blip(160, 0.12, 'square', 0.06); }
  // v0.2
  perfect() { [784, 988, 1175, 1568].forEach((f, i) => this.blip(f, 0.16, 'sine', 0.16, 0.25 + i * 0.06)); }
  clank() { this.blip(180, 0.09, 'square', 0.1); this.blip(95, 0.18, 'triangle', 0.18, 0.02); }
  // v0.5 — atölye sesleri
  glass() { this.blip(2200, 0.05, 'triangle', 0.08); this.blip(3100, 0.07, 'sine', 0.06, 0.03); }
  thud() { this.blip(110, 0.12, 'triangle', 0.28); this.blip(70, 0.1, 'sine', 0.2, 0.02); }
  weld() { for (let i = 0; i < 4; i++) this.blip(1800 + Math.random() * 1600, 0.025, 'square', 0.035, i * 0.02); }
  install() { this.blip(520, 0.06, 'triangle', 0.2); this.blip(1040, 0.12, 'sine', 0.16, 0.05); }
  rev(p = 0.5) { this.blip(90 + p * 260, 0.09, 'sawtooth', 0.05); }
  dynoWin() { [392, 523, 659, 784, 1046].forEach((f, i) => this.blip(f, 0.14, 'sawtooth', 0.07, i * 0.05)); }
  click() { this.blip(1400, 0.04, 'square', 0.06); this.blip(700, 0.08, 'triangle', 0.14, 0.03); }
  rush() { [440, 554, 659, 880].forEach((f, i) => this.blip(f, 0.12, 'sawtooth', 0.06, i * 0.08)); }
}
