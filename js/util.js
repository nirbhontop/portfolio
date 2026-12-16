export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isTouch = matchMedia('(hover: none)').matches;
export const DPR = Math.min(window.devicePixelRatio || 1, 2);

export const fmtTime = (s) => {
  s = Math.max(0, s | 0);
  return `${(s / 60) | 0}:${String(s % 60).padStart(2, '0')}`;
};

export const ago = (ts) => {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

const frames = new Set();
export const onFrame = (fn) => (frames.add(fn), () => frames.delete(fn));
let last = performance.now();
export function startLoop(pre) {
  const loop = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    pre && pre(t);
    for (const fn of frames) fn(t / 1000, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Fires cb(true/false) as an element enters/leaves the viewport (with margin).
export function watch(el, cb, margin = '10%') {
  const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: margin });
  io.observe(el);
  return io;
}

// 0..1 progress of a tall section scrolling past its sticky stage.
export function stickyProgress(el) {
  const r = el.getBoundingClientRect();
  const span = r.height - innerHeight;
  return span <= 0 ? range(-r.top, -innerHeight, innerHeight) : clamp(-r.top / span);
}

export const tween = (dur, fn, ease = easeOut) =>
  new Promise((res) => {
    const t0 = performance.now();
    const step = (t) => {
      const p = clamp((t - t0) / (dur * 1000));
      fn(ease(p), p);
      p < 1 ? requestAnimationFrame(step) : res();
    };
    requestAnimationFrame(step);
  });

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function getJSON(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export const flag = (cc) =>
  cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '🏳';
