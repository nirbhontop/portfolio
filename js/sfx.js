// Synthesized black-hole sound (no files). Built to be audible on laptop
// speakers too: a resonant saw drone + roaring noise sweep up while you hold,
// a rising whine for tension, then an implosion and a boom when you enter.
export class HoleSound {
  constructor() {
    this.ctx = null;
  }

  // must be called from inside a pointerdown / keydown handler
  init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) this.build(new AC());
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  build(c) {
    this.ctx = c;
    const master = (this.master = c.createGain());
    master.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master.connect(comp).connect(c.destination);

    // noise buffer (brown-ish), shared by roar + boom
    const len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5 + w * 0.08; }
    this.noiseBuf = buf;

    // 1. drone: detuned saws through a resonant lowpass that opens up
    this.dlp = c.createBiquadFilter();
    this.dlp.type = 'lowpass';
    this.dlp.frequency.value = 260;
    this.dlp.Q.value = 9;
    this.droneG = c.createGain();
    this.droneG.gain.value = 0.32;
    this.dlp.connect(this.droneG).connect(master);
    this.oscs = [[110, 0.5], [110.9, 0.5], [164.8, 0.32], [55, 0.6]].map(([f, g], i) => {
      const o = c.createOscillator(), gn = c.createGain();
      o.type = i === 3 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      gn.gain.value = g;
      o.connect(gn).connect(i === 3 ? master : this.dlp);
      o.start();
      return { o, base: f };
    });
    // swirl: LFO on the filter, speeds up as you hold
    this.lfo = c.createOscillator();
    const lfoG = c.createGain();
    this.lfo.frequency.value = 0.6;
    lfoG.gain.value = 180;
    this.lfo.connect(lfoG).connect(this.dlp.frequency);
    this.lfo.start();

    // 2. roar: noise through a sweeping bandpass (the "suction")
    const n = c.createBufferSource();
    n.buffer = buf;
    n.loop = true;
    this.bp = c.createBiquadFilter();
    this.bp.type = 'bandpass';
    this.bp.frequency.value = 350;
    this.bp.Q.value = 0.9;
    this.roarG = c.createGain();
    this.roarG.gain.value = 0;
    n.connect(this.bp).connect(this.roarG).connect(master);
    n.start();

    // 3. tension whine
    this.whine = c.createOscillator();
    this.whine.type = 'triangle';
    this.whine.frequency.value = 330;
    this.whineG = c.createGain();
    this.whineG.gain.value = 0;
    this.whine.connect(this.whineG).connect(master);
    this.whine.start();
  }

  // p: hold progress 0..1, called every frame while the intro is up
  set(p, holding) {
    if (!this.ctx || this.gone) return;
    const t = this.ctx.currentTime, k = 0.06;
    this.master.gain.setTargetAtTime(holding ? 0.55 + p * 0.35 : p * 0.6, t, holding ? 0.05 : 0.3);
    this.dlp.frequency.setTargetAtTime(260 + p * p * 2600, t, k);
    this.oscs.forEach(({ o, base }) => o.frequency.setTargetAtTime(base * (1 + p * 0.5), t, k));
    this.lfo.frequency.setTargetAtTime(0.6 + p * 9, t, k);
    this.bp.frequency.setTargetAtTime(350 + p * p * 3200, t, k);
    this.roarG.gain.setTargetAtTime(0.25 + p * 0.55, t, k);
    this.whine.frequency.setTargetAtTime(330 + p * p * 900, t, k);
    this.whineG.gain.setTargetAtTime(p * p * 0.05, t, k);
  }

  // implosion: everything rushes up and cuts, then the boom
  collapse(dur = 0.75) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    this.gone = true;
    const ramp = (param, to, end = t + dur) => { param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.exponentialRampToValueAtTime(to, end); };
    this.oscs.forEach(({ o }) => ramp(o.frequency, 880));
    ramp(this.bp.frequency, 7000);
    ramp(this.dlp.frequency, 6000);
    ramp(this.whine.frequency, 2400);
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(1, t + dur * 0.92);
    this.master.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    this.boom(t + dur + 0.35);
  }

  boom(at) {
    const c = this.ctx;
    const out = c.createGain();
    out.gain.value = 0.9;
    out.connect(c.destination);
    // body: pitched thump
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, at);
    o.frequency.exponentialRampToValueAtTime(38, at + 1.2);
    og.gain.setValueAtTime(0, at);
    og.gain.linearRampToValueAtTime(1, at + 0.015);
    og.gain.exponentialRampToValueAtTime(0.001, at + 2.2);
    o.connect(og).connect(out);
    o.start(at);
    o.stop(at + 2.3);
    // blast: lowpassed noise burst
    const n = c.createBufferSource(), lp = c.createBiquadFilter(), ng = c.createGain();
    n.buffer = this.noiseBuf;
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2400, at);
    lp.frequency.exponentialRampToValueAtTime(120, at + 1.6);
    ng.gain.setValueAtTime(0, at);
    ng.gain.linearRampToValueAtTime(1.2, at + 0.01);
    ng.gain.exponentialRampToValueAtTime(0.001, at + 1.8);
    n.connect(lp).connect(ng).connect(out);
    n.start(at);
    n.stop(at + 2);
    // shimmer of the portal
    const s = c.createBufferSource(), hp = c.createBiquadFilter(), sg = c.createGain();
    s.buffer = this.noiseBuf;
    hp.type = 'highpass';
    hp.frequency.value = 3000;
    sg.gain.setValueAtTime(0, at);
    sg.gain.linearRampToValueAtTime(0.25, at + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.001, at + 1.8);
    s.connect(hp).connect(sg).connect(out);
    s.start(at);
    s.stop(at + 2);
    setTimeout(() => c.close(), (at - c.currentTime + 2.6) * 1000);
  }
}
