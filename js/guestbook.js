import { $, $$, ago, el, getJSON } from './util.js';

// Notes that couldn't reach the server wait here and are retried.
const PENDING = 'gb-pending';
const readPending = () => { try { return JSON.parse(localStorage.getItem(PENDING)) || []; } catch { return []; } };
const writePending = (a) => { try { localStorage.setItem(PENDING, JSON.stringify(a.slice(0, 10))); } catch {} };

export class Guestbook {
  constructor(sec) {
    this.sec = sec;
    this.wall = $('.gb-wall', sec);
    this.form = $('.gb-form', sec);
    this.msg = $('.gb-msg', sec);
    this.more = $('.gb-more', sec);
    this.left = $('.gb-left', sec);
    this.btn = $('button[type=submit]', this.form);
    this.notes = [];
    this.cursor = null;
    const ta = this.form.elements.text;
    ta.addEventListener('input', () => { const n = 140 - ta.value.length; this.left.textContent = n; this.left.style.color = n < 15 ? '#ffb3b3' : ''; });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) this.form.requestSubmit(); });
    this.form.addEventListener('submit', (e) => { e.preventDefault(); this.sign(); });
    this.more.addEventListener('click', () => this.load(true));
    let rw;
    addEventListener('resize', () => { clearTimeout(rw); rw = setTimeout(() => this.layout(), 150); });
    this.load().then(() => this.flush());
  }

  async load(older = false) {
    try {
      const d = await getJSON('/api/guestbook' + (older && this.cursor != null ? `?before=${this.cursor}` : ''));
      this.online = true;
      d.notes.forEach((n) => this.add(n));
      this.cursor = d.next;
      this.more.hidden = d.next == null;
    } catch {
      this.online = false;
    }
    if (!older) readPending().forEach((n) => this.add({ ...n, pending: true }, true));
    this.empty();
  }

  empty() {
    $('.gb-empty', this.wall)?.remove();
    if (this.notes.length) return;
    this.wall.appendChild(el('p', 'gb-empty', this.online === false ? 'the wall is offline right now. your note will be saved here and posted when it’s back.' : 'no notes yet. be the first.'));
  }

  add(n, top = false) {
    $('.gb-empty', this.wall)?.remove();
    const note = el('article', 'note' + (n.pending ? ' pending' : ''));
    note.append(el('p', '', n.t));
    const f = el('footer');
    f.append(el('span', '', `— ${n.n || 'anon'}`), el('span', 'when', n.pending ? 'pending' : ago(n.ts)));
    note.appendChild(f);
    note._n = n;
    note._seed = ((n.ts % 997) + 997) % 997 / 997;
    this.draggable(note);
    this.wall.appendChild(note);
    top ? this.notes.unshift(note) : this.notes.push(note);
    this.layout();
    if (top) {
      note.animate([
        { opacity: 0, transform: 'translateY(-60px) scale(1.25) rotate(-6deg)', filter: 'blur(6px)' },
        { opacity: 1, transform: 'translateY(6px) scale(.97)', filter: 'blur(0)', offset: 0.7 },
        { opacity: 1, transform: 'none' },
      ], { duration: 750, easing: 'cubic-bezier(.22,1,.36,1)' });
    } else {
      note.animate([{ opacity: 0, transform: 'translateY(20px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'cubic-bezier(.22,1,.36,1)', delay: Math.min(this.notes.length, 12) * 40, fill: 'backwards' });
    }
    return note;
  }

  // Scattered grid; notes the visitor moved keep their spot.
  layout() {
    const W = this.wall.clientWidth || 600;
    const cols = Math.max(1, Math.floor(W / 215));
    const cw = W / cols;
    this.notes.forEach((note, i) => {
      if (note._moved) return;
      const s = note._seed, col = i % cols, row = Math.floor(i / cols);
      note.style.left = `${Math.min(col * cw + s * 14, W - 205)}px`;
      note.style.top = `${row * 160 + s * 30}px`;
      note.style.rotate = `${(s - 0.5) * 8}deg`;
    });
    this.wall.style.minHeight = `${Math.ceil(this.notes.length / cols) * 160 + 80}px`;
  }

  draggable(n) {
    let s = null;
    n.addEventListener('pointerdown', (e) => {
      s = { x: e.clientX, y: e.clientY, l: n.offsetLeft, t: n.offsetTop };
      n.setPointerCapture(e.pointerId);
      n.classList.add('drag');
      this.z = (this.z || 10) + 1;
      n.style.zIndex = this.z;
    });
    n.addEventListener('pointermove', (e) => {
      if (!s) return;
      n._moved = true;
      n.style.left = s.l + e.clientX - s.x + 'px';
      n.style.top = s.t + e.clientY - s.y + 'px';
    });
    const up = () => { s = null; n.classList.remove('drag'); };
    n.addEventListener('pointerup', up);
    n.addEventListener('pointercancel', up);
  }

  async post(name, text) {
    const r = await fetch('/api/guestbook', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, text }) });
    let d = {};
    try { d = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error(d.error || 'offline'), { status: r.status });
    return d.note;
  }

  async sign() {
    const name = this.form.elements.name.value.trim(), text = this.form.elements.text.value.trim();
    if (!text) { this.msg.textContent = 'write something first'; this.form.elements.text.focus(); return; }
    this.msg.textContent = 'signing…';
    this.btn.disabled = true;
    try {
      const note = await this.post(name, text);
      this.add(note, true);
      this.done('thank you ♡');
    } catch (e) {
      if (e.status === 429) this.msg.textContent = 'slow down a little, try again in 30s';
      else if (e.status === 400) this.msg.textContent = e.message === 'no links' ? 'no links please' : 'that note can’t be posted';
      else {
        // server unreachable or storage not set up: keep it and retry later
        const n = { n: name.slice(0, 24), t: text.slice(0, 140), ts: Date.now() };
        writePending([n, ...readPending()]);
        this.add({ ...n, pending: true }, true);
        this.done('saved. it’ll post when the wall is back online');
        this.retry();
      }
    } finally {
      this.btn.disabled = false;
    }
  }

  done(msg) {
    this.form.reset();
    this.left.textContent = 140;
    this.left.style.color = '';
    this.msg.textContent = msg;
  }

  retry() {
    clearTimeout(this.rt);
    this.rt = setTimeout(() => this.flush(), 30000);
  }

  async flush() {
    const list = readPending();
    if (!list.length) return;
    const left = [];
    for (const n of list.reverse()) {
      try {
        const saved = await this.post(n.n, n.t);
        const card = this.notes.find((x) => x._n.pending && x._n.ts === n.ts);
        if (card) { card.classList.remove('pending'); $('.when', card).textContent = ago(saved.ts); card._n = saved; }
      } catch (e) {
        if (e.status === 400) continue; // rejected for good, drop it
        left.unshift(n);
      }
    }
    writePending(left);
    if (left.length) this.retry();
  }
}
