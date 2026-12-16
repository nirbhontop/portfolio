import { HoleSound } from './sfx.js';
import { $, onFrame, damp, clamp, tween, sleep, easeInOut, easeOut, reducedMotion } from './util.js';

const HOLD = 1.6;

export class Intro {
  constructor(space, { onUnlock, onRelease, onEnter, ready }) {
    this.s = space;
    this.cb = { onUnlock, onRelease, onEnter };
    this.root = $('#intro');
    this.ring = $('.intro-ring');
    this.ringFg = $('.ring-fg');
    this.label = $('.hold');
    this.p = 0;
    this.holding = false;
    this.done = false;
    this.sfx = new HoleSound();
    this.target = { x: innerWidth / 2 - 40, y: innerHeight / 2 };
    const H = space.hole;
    H.show = true;
    H.x = this.target.x;
    H.y = this.target.y;
    document.body.classList.add('in-intro');

    this.loader(ready);

    const move = (e) => { this.target.x = e.clientX; this.target.y = e.clientY; };
    this.root.addEventListener('pointermove', move);
    this.root.addEventListener('pointerdown', (e) => {
      move(e);
      this.pressed = true;
      this.sfx.init(); // audio has to start inside the gesture itself
      this.root.setPointerCapture?.(e.pointerId);
      if (!this.loading) this.start();
    });
    const up = () => { this.pressed = false; this.stop(); };
    this.root.addEventListener('pointerup', up);
    this.root.addEventListener('pointercancel', up);
    addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !this.done) { e.preventDefault(); this.pressed = true; this.sfx.init(); if (!this.loading) this.start(); } });
    addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') { this.pressed = false; this.stop(); } });
    this.off = onFrame((t, dt) => this.frame(t, dt));
  }

  async loader(ready) {
    this.loading = true;
    const cnt = $('.intro-count');
    let shown = 0, real = 0, finished = false;
    ready.then(() => (finished = true));
    const t0 = performance.now();
    while (shown < 100) {
      const el = (performance.now() - t0) / 1000;
      real = finished ? 100 : Math.min(92, el * 70);
      shown = Math.min(100, Math.max(shown, Math.min(real, el * 85)));
      cnt.textContent = String(Math.floor(shown)).padStart(3, '0');
      await sleep(16);
    }
    this.loading = false;
    document.body.classList.remove('is-loading');
    if (this.pressed) this.start();
  }

  setLabel(txt) {
    if (this.label.textContent === txt) return;
    this.label.classList.remove('swap');
    void this.label.offsetWidth;
    this.label.classList.add('swap');
    setTimeout(() => (this.label.textContent = txt), 220);
  }

  start() {
    if (this.done || this.holding) return;
    this.holding = true;
    this.sfx.init();
    this.cb.onUnlock();
    this.setLabel(this.label.dataset.b);
  }

  stop() {
    if (!this.holding || this.done) return;
    this.holding = false;
    clearTimeout(this.lt);
    this.lt = setTimeout(() => !this.holding && !this.done && this.setLabel(this.label.dataset.a), 500);
    this.cb.onRelease();
  }

  frame(t) {
    const now = performance.now() / 1000;
    const dt = Math.min(0.25, now - (this.lastT || now));
    this.lastT = now;
    const H = this.s.hole;
    H.x = damp(H.x, this.target.x, 9, dt);
    H.y = damp(H.y, this.target.y, 9, dt);
    this.ring.style.transform = `translate3d(${H.x}px, ${H.y}px, 0)`;
    if (this.done) return;
    this.p = clamp(this.p + (this.holding ? dt / HOLD : -dt / 0.9));
    const e = easeOut(this.p);
    H.grow = damp(H.grow, e, 8, dt);
    H.pull = H.grow * 0.9;
    this.ringFg.style.strokeDasharray = `${this.p} 1`;
    this.ring.style.opacity = this.p > 0 || this.holding ? 1 : 0.5;
    this.sfx.set(this.p, this.holding);
    if (this.p >= 1) this.enter();
  }

  async enter() {
    this.done = true;
    const H = this.s.hole;
    const fast = reducedMotion ? 0.35 : 1;
    $('.intro-ui').style.opacity = 0;
    this.ring.style.opacity = 0;
    // 1. collapse: disk spirals in and stars are swallowed
    this.sfx.collapse(0.75 * fast);
    await tween(0.75 * fast, (e) => { H.collapse = e; H.grow = 1 - e * 0.6; this.s.dim = 1 - e; }, easeInOut);
    H.fade = 0;
    await sleep(380 * fast);
    // 2. portal opens from the singularity
    const app = $('#app'), portal = $('#portal'), ring = $('.portal-ring');
    const x = H.x, y = H.y;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 60;
    H.show = false;
    H.collapse = 0;
    document.body.classList.remove('in-intro');
    this.root.classList.add('is-gone');
    app.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    portal.style.display = 'block';
    ring.style.left = x + 'px';
    ring.style.top = y + 'px';
    this.cb.onEnter();
    await tween(1.6 * fast, (e) => {
      const r = e * R;
      app.style.clipPath = `circle(${r}px at ${x}px ${y}px)`;
      ring.style.width = ring.style.height = r * 2 + 'px';
      ring.style.opacity = 1 - Math.max(0, e - 0.7) / 0.3;
      this.s.dim = Math.min(1, e * 1.6);
    }, (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2) * 0.35 + easeOut(p) * 0.65);
    app.style.clipPath = '';
    portal.style.display = 'none';
    this.s.dim = 1;
    this.off();
  }
}
