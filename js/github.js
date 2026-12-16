import { $, onFrame, watch, stickyProgress, range, easeOut, DPR, getJSON, clamp, damp } from './util.js';

const easeOutBack = (t) => { const c = 1.3; return t >= 1 ? 1 : 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

export class GitHub {
  constructor(section, user) {
    this.sec = section;
    this.cv = $('.gh-cv', section);
    this.ctx = this.cv.getContext('2d');
    this.tip = $('.gh-tip', section);
    this.title = $('.gh-title', section);
    this.cells = [];
    this.mouse = null;
    watch(section, (v) => (this.visible = v));
    new ResizeObserver(() => this.resize()).observe(this.cv);
    this.cv.addEventListener('pointermove', (e) => { const r = this.cv.getBoundingClientRect(); this.mouse = [e.clientX - r.left, e.clientY - r.top]; this.dirty = true; });
    this.cv.addEventListener('pointerleave', () => { this.mouse = null; this.dirty = true; });
    onFrame((t, dt) => this.frame(dt));
    this.load(user);
  }

  async load(user) {
    let days;
    try {
      const d = await getJSON(`https://github-contributions-api.jogruber.de/v4/${user}?y=last`);
      days = d.contributions;
      $('.gh-total', this.sec).textContent = d.total.lastYear.toLocaleString('en-US');
    } catch {
      days = [];
      $('.gh-total', this.sec).textContent = '—';
    }
    const first = days.length ? new Date(days[0].date + 'T00:00:00') : new Date();
    const lead = first.getDay();
    this.cells = days.map((d, i) => ({ ...d, col: Math.floor((i + lead) / 7), row: (i + lead) % 7 }));
    this.cols = this.cells.length ? this.cells[this.cells.length - 1].col + 1 : 53;
    this.max = Math.max(4, ...this.cells.map((c) => c.count));
    this.dirty = true;
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    this.w = r.width;
    this.h = r.height;
    this.cv.width = r.width * DPR;
    this.cv.height = r.height * DPR;
    this.dirty = true;
  }

  frame(dt) {
    if (!this.visible || !this.w) return;
    const target = stickyProgress(this.sec);
    // glide toward the scroll position instead of jumping with it
    this.sp = this.sp == null ? target : damp(this.sp, target, 5, dt);
    const p = this.sp;
    this.title.style.transform = `translate3d(${-p * 4}vw, -50%, 0)`;
    this.title.style.opacity = 1 - range(p, 0.6, 0.95) * 0.8;
    if (Math.abs(p - this.lastP) < 0.0002 && !this.dirty) return;
    this.lastP = p;
    this.dirty = false;
    this.draw(p);
  }

  draw(p) {
    const c = this.ctx, W = this.w, H = this.h;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);
    if (!this.cells.length) return;
    const cols = this.cols;
    const cw = Math.min((W * 0.62) / (cols + 7), 13);
    const ch = cw * 0.58;
    const ox = W * 0.6 - ((cols - 7) * cw) / 2 + (0.5 - p) * W * 0.06;
    const oy = H * 0.52 - ((cols + 7) * ch) / 4;
    const maxH = H * 0.13;
    const rise = range(p, 0.02, 0.55);
    let hit = null;
    const order = [...this.cells].sort((a, b) => a.col + a.row - (b.col + b.row));
    const today = this.cells[this.cells.length - 1];
    for (const cell of order) {
      // diagonal wave: each tower starts a little after its neighbour and settles with a soft spring
      const wave = easeOutBack(clamp(rise * 1.7 - ((cell.col + cell.row * 0.6) / (cols + 4)) * 0.7));
      const hgt = (cell.count ? 2 + Math.pow(cell.count / this.max, 0.7) * maxH : 1.2) * wave;
      const x = ox + (cell.col - cell.row) * cw;
      const y = oy + (cell.col + cell.row) * ch * 0.5;
      const s = cw * 0.86, sh = ch * 0.86;
      const top = [[x, y - hgt - sh / 2], [x + s, y - hgt], [x, y - hgt + sh / 2], [x - s, y - hgt]];
      const isToday = cell === today;
      const lvl = cell.level;
      const base = isToday ? [241, 220, 192] : lvl ? [236 - (4 - lvl) * 22, 232 - (4 - lvl) * 22, 226 - (4 - lvl) * 22] : [70, 68, 66];
      const a = lvl || isToday ? 1 : 0.55;
      if (hgt > 1.6) {
        c.fillStyle = `rgba(${base.map((v) => v * 0.42 | 0)},${a})`;
        c.beginPath(); c.moveTo(x - s, y - hgt); c.lineTo(x, y - hgt + sh / 2); c.lineTo(x, y + sh / 2); c.lineTo(x - s, y); c.closePath(); c.fill();
        c.fillStyle = `rgba(${base.map((v) => v * 0.62 | 0)},${a})`;
        c.beginPath(); c.moveTo(x + s, y - hgt); c.lineTo(x, y - hgt + sh / 2); c.lineTo(x, y + sh / 2); c.lineTo(x + s, y); c.closePath(); c.fill();
      }
      c.fillStyle = `rgba(${base},${a})`;
      c.beginPath(); top.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); c.fill();
      if (isToday) { c.shadowColor = 'rgba(255,220,180,.8)'; c.shadowBlur = 18; c.fill(); c.shadowBlur = 0; }
      if (this.mouse) {
        const [mx, my] = this.mouse;
        if (Math.abs(mx - x) / s + Math.abs(my - (y - hgt)) / (sh / 2) <= 1) hit = { cell, x, y: y - hgt - sh };
      }
    }
    if (hit) {
      const d = new Date(hit.cell.date + 'T00:00:00');
      this.tip.textContent = `${hit.cell.count} contribution${hit.cell.count === 1 ? '' : 's'} · ${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase()}`;
      this.tip.style.left = hit.x + 'px';
      this.tip.style.top = hit.y + 'px';
      this.tip.style.opacity = 1;
    } else this.tip.style.opacity = 0;
  }
}
