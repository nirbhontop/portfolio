import { $, $$, onFrame, watch, stickyProgress, range, lerp, easeOut, easeInOut, sleep, tween, damp } from './util.js';

const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[(Math.random() * 16) | 0]).join('');
const easeOutQuart = (t) => 1 - Math.pow(1 - t, 4);

// Part of the unit square where k <= x + y <= m, as a clip-path polygon (diagonal wipes).
function band(k, m) {
  const pts = [];
  const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const inside = ([x, y]) => x + y >= k - 1e-6 && x + y <= m + 1e-6;
  const cut = (a, b, c) => { const t = (c - a[0] - a[1]) / (b[0] + b[1] - a[0] - a[1]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  for (let i = 0; i < 4; i++) {
    const a = sq[i], b = sq[(i + 1) % 4];
    if (inside(a)) pts.push(a);
    const sa = a[0] + a[1], sb = b[0] + b[1];
    for (const c of sa < sb ? [k, m] : [m, k]) if ((sa - c) * (sb - c) < 0) pts.push(cut(a, b, c));
  }
  if (pts.length < 3) return 'polygon(100% 100%, 100% 100%, 100% 100%)';
  return `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(',')})`;
}

class Work {
  constructor(sec) {
    this.sec = sec;
    this.side = sec.classList.contains('side-r') ? -1 : 1;
    // the first project wipes in over the intro, the last wipes out to the stack;
    // the ones in between are revealed by the previous card sliding up, and slide up themselves
    this.first = !sec.previousElementSibling?.classList.contains('work');
    this.last = !sec.nextElementSibling?.classList.contains('work');
    this.o = this.first ? 0 : 0.12;
    this.panel = $('.work-panel', sec);
    this.pat = $('.work-pat', sec);
    this.copy = $('.work-copy', sec);
    this.main = $('.main', sec);
    this.pgA = $('.pg-a', sec);
    this.pgB = $('.pg-b', sec);
    this.layers = $$('.lay', sec).map((el) => ({ el, d: +el.dataset.d || 1 }));
    this.mx = this.my = this.smx = this.smy = 0;
    this.typed = false;
    watch(sec, (v) => { this.visible = v; v ? this.start?.() : this.stop?.(); }, '0%');
    sec.addEventListener('pointermove', (e) => { this.mx = e.clientX / innerWidth - 0.5; this.my = e.clientY / innerHeight - 0.5; });
    onFrame((t, dt) => this.visible && this.frame(t, dt));
  }

  frame(t, dt) {
    // smoothed progress: every motion glides at the same pace however the wheel moves
    const target = stickyProgress(this.sec);
    this.sp = this.sp == null ? target : damp(this.sp, target, 6, dt);
    const p = this.sp;
    const k = Math.min(1, dt * 3.5);
    this.smx += (this.mx - this.smx) * k;
    this.smy += (this.my - this.smy) * k;
    const mx = this.smx, my = this.smy, vh = innerHeight, S = this.side;

    // colour panel: wipes in diagonally from the bottom-right, leaves the same way
    const pin = this.first ? easeInOut(range(p, 0.0, 0.2)) : 1, pout = this.last ? easeInOut(range(p, 0.84, 1)) : 0;
    this.panel.style.clipPath = band(lerp(2.02, -0.02, pin), lerp(2.02, -0.02, pout));
    this.pat.style.setProperty('--px', `${-p * 160}px`);
    this.pat.style.setProperty('--py', `${-p * 90}px`);

    const on = p > 0.1 + this.o && (p < 0.9 || !this.last);
    if (on !== this.on) {
      this.on = on;
      this.sec.classList.toggle('in', on);
      if (on && !this.typed) this.type();
      this.onToggle?.(on);
    }

    // the collage flies in out of depth, layer by layer, then drifts at its own depth
    const exit = this.last ? easeInOut(range(p, 0.8, 0.97)) : 0;
    const fade = this.last ? 1 - range(p, 0.9, 0.99) : 1;
    for (const { el, d } of this.layers) {
      const a = easeOutQuart(range(p, 0.05 + this.o + d * 0.035, 0.3 + this.o + d * 0.035));
      const y = (1 - a) * vh * (0.45 + d * 0.12) + (0.5 - p) * 70 * d - exit * vh * (0.55 + d * 0.15) + my * d * -12;
      const x = (1 - a) * S * 140 * d + mx * d * -20;
      const z = (1 - a) * -500 + d * 30;
      const ry = S * -(13 - d * 2.5) + mx * 7 + (1 - a) * S * -18;
      const rx = 7 - my * 5 + (1 - a) * 26 - exit * 16;
      el.style.transform = `translate3d(${x}px, ${y}px, ${z}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${(1 - a) * S * -4}deg)`;
      el.style.opacity = Math.min(1, a * 1.6) * fade;
    }
    if (this.main) this.main.style.setProperty('--glare', `${lerp(-70, 70, p)}%`);

    // inside the browser: slow scroll, then the next page wipes up
    const f = easeInOut(range(p, 0.42, 0.62));
    if (this.pgA) this.pgA.style.transform = `scale(${1.04 + f * 0.05}) translateY(${-p * 2.5 - f * 3}%)`;
    if (this.pgB) {
      this.pgB.style.clipPath = `inset(${(1 - f) * 100}% 0 0 0)`;
      this.pgB.style.transform = `scale(${1.1 - f * 0.06}) translateY(${(1 - f) * 7 - p * 1.5}%)`;
    }

    this.copy.style.transform = `translate3d(0, ${(0.5 - p) * 60 - exit * vh * 0.25}px, 0)`;
    this.copy.style.opacity = this.last ? 1 - range(p, 0.88, 0.98) : 1;
  }

  async type() {
    this.typed = true;
    const t = $('.type', this.sec), s = t.dataset.text;
    await sleep(250);
    for (let i = 0; i <= s.length; i++) { t.textContent = s.slice(0, i); await sleep(60 + Math.random() * 60); }
    for (const c of $$('.count', this.sec)) {
      const to = +c.dataset.to, dec = +(c.dataset.dec || 0);
      tween(1.6, (e) => (c.textContent = (to * e).toFixed(dec)), easeOut);
    }
  }
}

class QSentinel extends Work {
  constructor(sec) {
    super(sec);
    this.blocked = $('.qs-blocked', sec);
    this.n = 0;
  }
  start() { if (!this.timer) this.timer = setInterval(() => { if (this.on && Math.random() < 0.45) this.bump(); }, 1100); }
  stop() { clearInterval(this.timer); this.timer = null; }
  bump() {
    this.blocked.textContent = ++this.n;
    this.blocked.parentElement.animate([{ boxShadow: '0 0 0 0 rgba(255,90,90,.6)' }, { boxShadow: '0 0 0 14px rgba(255,90,90,0)' }], { duration: 700 });
  }
}

class McpGuard extends Work {
  constructor(sec) {
    super(sec);
    this.log = $('.mg-log', sec);
    this.scan = $('.mg-scan', sec);
  }
  start() { if (!this.running) this.loop(); }
  stop() { this.running = false; }
  async loop() {
    this.running = true;
    const R = [
      ['mcp.json', 'bad', '✗ high', 'unpinned package'],
      ['CLAUDE.md', 'warn', '! med ', 'skip confirmation'],
      ['AGENTS.md', 'ok', '✓ ok  ', ''],
      ['.cursorrules', 'ok', '✓ ok  ', ''],
      ['.env', 'bad', '✗ high', 'secret-looking value'],
    ];
    while (this.running) {
      this.log.innerHTML = '<span class="dim"># sample run</span>\n<span class="k">$</span> mcp-guard scan .\n';
      const H = this.log.parentElement.clientHeight;
      tween(2.4, (e) => (this.scan.style.transform = `translateY(${e * (H - 2)}px)`), easeInOut);
      await sleep(600);
      for (const [f, cls, sev, msg] of R) {
        if (!this.running) return;
        this.log.innerHTML += `${f.padEnd(13)}<span class="${cls}">${sev}</span> ${msg}\n`;
        await sleep(380);
      }
      this.log.innerHTML += '<span class="s">score 62 / 100</span>\n';
      await sleep(3400);
    }
  }
}

class WallSwitcher extends Work {
  constructor(sec) {
    super(sec);
    this.video = $('.ws-video', sec);
  }
  onToggle(on) {
    const v = this.video;
    if (on) {
      if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
      v.play().catch(() => {});
    } else v.pause();
  }
  stop() { this.video.pause(); }
}

class Provenance extends Work {
  constructor(sec) {
    super(sec);
    this.state = $('.pv-state', sec);
    this.hash = $('.pv-hash', sec);
    this.cycle = 0;
  }
  start() { if (!this.running) this.loop(); }
  stop() { this.running = false; }
  async loop() {
    this.running = true;
    while (this.running) {
      const tamper = this.cycle++ % 3 === 2;
      this.state.textContent = 'verifying…';
      this.state.style.color = '';
      for (let i = 0; i < 5 && this.running; i++) { this.hash.textContent = 'blake3 · ' + hex(16); await sleep(260); }
      this.state.textContent = tamper ? 'tamper detected ✗' : 'lineage verified ✓';
      this.state.style.color = tamper ? '#ff8a8a' : '';
      await sleep(2600);
    }
  }
}

// "work." — the big outlined word slides through, four coloured bars rise
class WorkIntro {
  constructor(sec) {
    this.sec = sec;
    this.word = $('.wi-word', sec);
    this.bars = $$('.wi-bars i', sec);
    this.sub = $('.wi-sub', sec);
    this.h = [0.62, 0.84, 0.48, 0.95];
    watch(sec, (v) => (this.visible = v), '0%');
    onFrame(() => this.visible && this.frame());
  }
  frame() {
    const r = this.sec.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (this.sec.offsetHeight + innerHeight * 0.2)));
    const a = easeOut(range(p, 0.1, 0.45)), out = easeInOut(range(p, 0.62, 0.95));
    this.word.style.transform = `translate3d(${lerp(45, -4, a) - out * 70}vw, -50%, 0) scale(${lerp(1.15, 1, a)})`;
    this.word.style.opacity = a * (1 - out * 0.9);
    this.bars.forEach((b, i) => {
      const g = easeOutQuart(range(p, 0.25 + i * 0.05, 0.55 + i * 0.05));
      b.style.transform = `translate3d(0, ${-out * innerHeight * (0.7 + i * 0.15)}px, 0) scaleY(${g * this.h[i]})`;
      b.style.opacity = 1 - out;
    });
    this.sub.style.opacity = range(p, 0.35, 0.5) * (1 - range(p, 0.6, 0.72));
  }
}

export function initWork() {
  new WorkIntro($('#work'));
  new QSentinel($('#w-qsentinel'));
  new McpGuard($('#w-mcpguard'));
  new WallSwitcher($('#w-wallswitcher'));
  new Provenance($('#w-provenance'));
}
