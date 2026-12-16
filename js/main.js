import { $, $$, startLoop, onFrame, damp, isTouch, sleep, stickyProgress, tween, easeInOut, easeOut, reducedMotion } from './util.js';
import { HoleSound } from './sfx.js';
import { Space } from './space.js';
import { Intro } from './intro.js';
import { Dissolve } from './dissolve.js';
import { Music } from './music.js';
import { Geo } from './geo.js';
import { Discord } from './discord.js';
import { GitHub } from './github.js';
import { initWork } from './work.js';
import { Stack } from './stack.js';
import { Guestbook } from './guestbook.js';

const body = document.body;
if (isTouch) body.classList.add('is-touch');
history.scrollRestoration = 'manual';
scrollTo(0, 0);

const lenis = window.Lenis ? new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true }) : null;
window.__lenis = lenis;
lenis?.stop();

const space = new Space($('#space'));
startLoop((t) => lenis?.raf(t));
onFrame((t, dt) => space.frame(t, dt));

const music = new Music();
const hero = new Dissolve($('.hero .wordmark'), { p: 0 });
const footMark = new Dissolve($('.foot-mark'), { p: 0, invert: true, spread: 0.035, cell: 2.5 });

const ready = Promise.race([
  Promise.all([document.fonts.ready, document.fonts.load("800 100px Archivo"), fetch('assets/globe.bin').then((r) => r.arrayBuffer())]),
  sleep(5000),
]).then(() => { hero.draw?.(); footMark.draw?.(); });

new Intro(space, {
  ready,
  onUnlock: () => music.unlock(),
  onRelease: () => music.release(),
  onEnter: async () => {
    music.enter();
    body.classList.remove('is-locked');
    lenis?.start();
    await sleep(350);
    hero.to(1, 2.2);
  },
});

new Geo($('#here'));
new Discord();
new GitHub($('#github'), 'nirbhontop');
initWork();
new Stack($('#stack'));
new Guestbook($('#guestbook'));

/* ---------- cursor ---------- */
const cur = $('#cursor'), label = $('.c-label');
const cp = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };
addEventListener('pointermove', (e) => { cp.tx = e.clientX; cp.ty = e.clientY; }, { passive: true });
onFrame((t, dt) => {
  cp.x = damp(cp.x, cp.tx, 22, dt);
  cp.y = damp(cp.y, cp.ty, 22, dt);
  cur.style.transform = `translate3d(${cp.x}px, ${cp.y}px, 0)`;
});
document.addEventListener('pointerover', (e) => {
  const a = e.target.closest('a, button, input, textarea, [data-label]');
  cur.classList.toggle('is-link', !!a);
  const l = a?.dataset.label;
  if (l) { label.textContent = l; cur.classList.add('has-label'); } else if (!e.target.closest('.globe-cv')) cur.classList.remove('has-label');
});

/* ---------- clock ---------- */
const clock = $('.clock');
const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kathmandu' });
const tick = () => (clock.textContent = fmt.format(new Date()));
tick();
setInterval(tick, 5000);

/* ---------- favicon cycle ---------- */
const favs = ['cat_03', 'cat_01', 'cat_02', 'demon', 'L'].map((n) => `assets/img/fav-${n}.png`);
favs.forEach((src) => (new Image().src = src));
let fi = 0;
setInterval(() => { fi = (fi + 1) % favs.length; $('#favicon').href = favs[fi]; }, 2400);

/* ---------- copy + toast ---------- */
const toast = $('.toast');
const say = (txt) => { toast.textContent = txt; toast.classList.add('on'); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove('on'), 1800); };
for (const b of $$('[data-copy]')) b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); say(`copied ${b.dataset.copy}`); } catch { say(b.dataset.copy); }
});

/* ---------- anchors ---------- */
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  if (a.classList.contains('top-btn')) { e.preventDefault(); warpHome(a); return; }
  const t = $(a.getAttribute('href'));
  if (!t) return;
  e.preventDefault();
  const at = +(a.dataset.at || 0);
  const y = t.getBoundingClientRect().top + scrollY + (t.offsetHeight - innerHeight) * at + (at ? 0 : t.id === 'here' ? innerHeight * 0.6 : 0);
  lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo({ top: y, behavior: 'smooth' });
});

/* ---------- scroll state: rail, mini player, background pause ---------- */
const heroEl = $('#home');
const railLinks = $$('.rail a');
const opaque = $$('.work .work-stage, .dc');
const secs = ['here', 'discord', 'github', 'w-qsentinel', 'w-mcpguard', 'w-wallswitcher', 'w-provenance', 'stack', 'guestbook'].map((id) => $('#' + id));
let lastKey = '';
onFrame(() => {
  const y = scrollY;
  space.scroll = y;
  const hb = heroEl.getBoundingClientRect().bottom;
  body.classList.toggle('show-mini', hb < innerHeight * 0.35 && !body.classList.contains('in-intro'));
  body.classList.toggle('show-rail', hb < innerHeight * 0.5);
  space.active = !opaque.some((o) => { const r = o.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });
  const mid = innerHeight * 0.5;
  let cur = null;
  for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom > mid) cur = s; }
  let key = cur ? cur.id : '';
  if (key === 'here') key += stickyProgress(cur) > 0.36 ? ':k' : ':h';
  if (key === lastKey) return;
  lastKey = key;
  let seen = false;
  railLinks.forEach((a, i) => {
    const on = a.dataset.sec === key.split(':')[0] && (key[0] !== 'h' || (key.endsWith(':k') ? i === 1 : i === 0));
    a.classList.toggle('on', on);
    if (on) seen = true;
    a.classList.toggle('past', !seen);
  });
  if (!railLinks.some((a) => a.classList.contains('on'))) railLinks.forEach((a) => a.classList.remove('past'));
});

/* ---------- back to the start: the page falls into a black hole, a portal reopens at the top ---------- */
let warping = false;
async function warpHome(btn) {
  if (warping) return;
  if (reducedMotion) { lenis ? lenis.scrollTo(0, { duration: 1.2 }) : scrollTo({ top: 0, behavior: 'smooth' }); return; }
  warping = true;
  const app = $('#app'), portal = $('#portal'), ring = $('.portal-ring');
  const b = btn.getBoundingClientRect();
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const far = (px, py) => Math.hypot(Math.max(px, innerWidth - px), Math.max(py, innerHeight - py)) + 60;
  const H = space.hole;
  const sfx = new HoleSound();
  sfx.init();
  lenis?.stop();
  body.classList.add('warping');
  Object.assign(H, { x, y, grow: 0, pull: 0, collapse: 0, fade: 1, show: true });
  space.active = true;

  // 1. the hole opens on the button and the page is pulled in (shrinking circle + spin)
  const ar = app.getBoundingClientRect();
  const R0 = far(x, y), foot = $('#contact'), fr = foot.getBoundingClientRect();
  foot.style.transformOrigin = `${x - fr.left}px ${y - fr.top}px`;
  await tween(1.5, (e) => {
    H.grow = easeOut(Math.min(1, e * 1.6));
    H.pull = H.grow * 0.9;
    sfx.set(e, true);
    const k = easeInOut(e);
    app.style.clipPath = `circle(${R0 * (1 - k) + 18 * k}px at ${x - ar.left}px ${y - ar.top}px)`;
    foot.style.transform = `rotate(${k * k * 28}deg) scale(${1 - k * 0.75})`;
    foot.style.opacity = 1 - k * 0.6;
  }, (p) => p * p);
  app.style.visibility = 'hidden';

  // 2. collapse to a point
  sfx.collapse(0.7);
  await tween(0.7, (e) => { H.collapse = e; H.grow = 1 - e * 0.6; space.dim = 1 - e; }, easeInOut);
  H.fade = 0;
  // jump to the top while the screen is black
  lenis ? lenis.scrollTo(0, { immediate: true, force: true }) : scrollTo(0, 0);
  hero.to(0, 0.01);
  await sleep(380);

  // 3. portal opens in the middle of the screen, hero resolves from static
  const cx = innerWidth / 2, cy = innerHeight * 0.45, R = far(cx, cy);
  H.show = false;
  H.collapse = 0;
  foot.style.transform = foot.style.opacity = '';
  app.style.visibility = '';
  app.style.clipPath = `circle(0px at ${cx}px ${cy}px)`;
  portal.style.display = 'block';
  ring.style.left = cx + 'px';
  ring.style.top = cy + 'px';
  setTimeout(() => hero.to(1, 2), 300);
  await tween(1.5, (e) => {
    const r = e * R;
    app.style.clipPath = `circle(${r}px at ${cx}px ${cy}px)`;
    ring.style.width = ring.style.height = r * 2 + 'px';
    ring.style.opacity = 1 - Math.max(0, e - 0.7) / 0.3;
    space.dim = Math.min(1, e * 1.6);
  }, (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2) * 0.35 + easeOut(p) * 0.65);
  app.style.clipPath = '';
  portal.style.display = 'none';
  space.dim = 1;
  body.classList.remove('warping');
  lenis?.start();
  warping = false;
}
