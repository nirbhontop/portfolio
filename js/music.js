import { $, $$, onFrame, fmtTime, clamp, DPR, isTouch, tween, el } from './util.js';
import { Dissolve } from './dissolve.js';

const SRC = 'assets/audio/fall-for-you.mp3';
const LRC = 'assets/audio/fall-for-you.lrc';
const LRCLIB_ID = 34543937;
const DURATION = 150.3;
const ENTER_AT = 8.4; // where the song drops in when you enter
// line start times (seconds) for the LRCLIB plain lyrics, keyed by line index; timed from the reference recording
const TIMES = {
  0: 0.4, 1: 3.0, 2: 6.4, 3: 9.8, 5: 13.5, 6: 17.0, 7: 20.5, 8: 24.5, 10: 29.0, 11: 30.9, 12: 34.4, 13: 37.9, 14: 41.4,
  15: 44.9, 16: 48.4, 17: 51.9, 19: 58.9, 20: 61.5, 21: 64.9, 22: 68.3, 24: 72.0, 25: 75.5, 26: 79.0, 27: 83.0,
  29: 87.5, 30: 91.0, 31: 94.5, 32: 98.0, 34: 102.0, 35: 104.6, 36: 108.0, 37: 111.4, 39: 115.1, 40: 118.6, 41: 122.1, 42: 126.1,
};
const PLAIN_LINES = 43;
// per-word start times (seconds), keyed by line index, aligned to the mp3 with speech recognition.
// [line index]: [[word start...], line end]
const WORDS = {};

function parseLRC(s) {
  const out = [];
  for (const raw of s.split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: +m[1] * 60 + +m[2], text });
  }
  return out.sort((a, b) => a.t - b.t);
}

function buildWords(lines) {
  return lines.map((l, i) => {
    const next = lines[i + 1] ? lines[i + 1].t : l.t + 4;
    const span = Math.min(next - l.t, 0.55 + l.text.length * 0.11) * 0.92;
    const words = l.text.split(/\s+/).filter(Boolean);
    const total = words.reduce((s, w) => s + w.length + 1.5, 0);
    const wt = l.wt && l.wt.length === words.length ? l.wt : null;
    let acc = l.t;
    const clean = (w) => w.toLowerCase().replace(/[^a-z']/g, '');
    let key = -1, best = 4;
    words.forEach((w, j) => { const c = clean(w).replace(/'/g, ''); if (c.length >= best) { best = c.length; key = j; } });
    return {
      t: l.t, end: l.end ? Math.min(next, l.end) : next, text: l.text,
      words: words.map((w, j) => { const o = { w: w.toLowerCase(), t: wt ? wt[j] : acc, key: j === key }; acc += ((w.length + 1.5) / total) * span; return o; }),
      key: key >= 0 ? clean(words[key]) : null,
    };
  });
}

export class Music {
  constructor() {
    this.a = new Audio();
    this.a.preload = 'auto';
    this.a.loop = true;
    this.a.crossOrigin = 'anonymous';
    this.a.src = SRC;
    this.virtual = false;
    this.vt = 0;
    this.playing = false;
    this.vol = +localStorage.getItem('vol') || 0.6;
    this.lines = [];
    this.cur = -2;
    this.peaks = null;
    this.a.addEventListener('error', () => { this.virtual = true; console.info('[music] add your mp3 at', SRC, '— running a silent clock meanwhile'); });
    this.a.addEventListener('play', () => this.setPlaying(true));
    this.a.addEventListener('pause', () => !this.virtual && this.setPlaying(false));

    this.ui();
    this.loadLyrics();
    this.loadPeaks();
    onFrame((t, dt) => this.frame(t, dt));
    this.syncTool();
  }

  get time() { return this.virtual ? this.vt : this.a.currentTime; }
  set time(v) { this.virtual ? (this.vt = v) : (this.a.currentTime = v); }
  get duration() { return this.virtual ? DURATION : this.a.duration || DURATION; }

  unlock() {
    this.a.muted = true;
    this.a.play().catch(() => {});
  }
  release() {
    if (!this.entered) this.a.pause();
  }

  async enter() {
    this.entered = true;
    this.time = ENTER_AT;
    this.a.muted = false;
    this.a.volume = 0;
    await this.play();
    tween(2.2, (e) => { if (!this.virtual) this.a.volume = this.vol * e; });
  }

  async play() {
    if (this.virtual) return this.setPlaying(true);
    try { await this.a.play(); } catch { this.virtual = true; this.setPlaying(true); }
  }
  pause() { this.virtual ? this.setPlaying(false) : this.a.pause(); }
  toggle() { this.playing ? this.pause() : this.play(); }

  setPlaying(v) {
    this.playing = v;
    document.body.classList.toggle('is-playing', v);
    for (const u of $$('.pl-play use, .lyfs-play use')) u.setAttribute('href', v ? '#i-pause' : '#i-play');
    document.title = v ? '▶ fall for you - hei, wishuweree' : 'nxisi';
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = v ? 'playing' : 'paused';
  }

  ui() {
    this.player = $('#player');
    this.wave = $('.pl-wave');
    this.wctx = this.wave.getContext('2d');
    this.curEl = $('.pl-cur');
    this.durEl = $('.pl-dur');
    this.lyCur = $('.ly-cur');
    this.lyNext = $('.ly-next');
    this.fsLine = $('.lyfs-line');
    this.fs = $('#lyfs');
    this.fsBar = $('.lyfs-bar i');
    for (const b of $$('.pl-play, .lyfs-play')) b.addEventListener('click', () => this.toggle());
    $('.pl-full').addEventListener('click', () => this.openFS());
    $('.lyfs-close').addEventListener('click', () => this.closeFS());
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeFS(); });

    const vr = $('.pl-volr');
    vr.value = this.vol;
    vr.addEventListener('input', () => { this.vol = +vr.value; this.a.volume = this.vol; this.a.muted = false; localStorage.setItem('vol', this.vol); this.player.classList.toggle('muted', this.vol === 0); });
    $('.pl-vol').addEventListener('click', () => { this.a.muted = !this.a.muted; this.player.classList.toggle('muted', this.a.muted); });

    const seek = (e) => {
      const r = this.wave.getBoundingClientRect();
      this.time = clamp((e.clientX - r.left) / r.width) * this.duration;
      this.cur = -2;
    };
    this.wave.addEventListener('click', seek);
    this.wave.addEventListener('pointermove', (e) => { const r = this.wave.getBoundingClientRect(); this.hoverX = (e.clientX - r.left) / r.width; });
    this.wave.addEventListener('pointerleave', () => (this.hoverX = null));
    new ResizeObserver(() => this.sizeWave()).observe(this.wave);

    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'fall for you', artist: 'Hei, wishuweree',
        artwork: [{ src: 'https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/11/35/1c/11351c4d-a263-ccf5-226d-8d83045580b8/artwork.jpg/512x512bb.jpg', sizes: '512x512', type: 'image/jpeg' }],
      });
      navigator.mediaSession.setActionHandler('play', () => this.play());
      navigator.mediaSession.setActionHandler('pause', () => this.pause());
    }
    this.keyMark = new Dissolve($('.ly-key'), { text: '', palette: Dissolve.CREAM, pad: [0.04, 0.2], cell: 2, fill: 0.98 });
  }

  sizeWave() {
    const r = this.wave.getBoundingClientRect();
    this.wave.width = Math.round(r.width * DPR);
    this.wave.height = Math.round(r.height * DPR);
    this.lastDraw = -1;
  }

  async loadPeaks() {
    try {
      const buf = await (await fetch(SRC)).arrayBuffer();
      const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 2, 44100);
      const data = (await ctx.decodeAudioData(buf)).getChannelData(0);
      const N = 400, step = Math.floor(data.length / N), p = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let j = 0; j < step; j += 16) s += Math.abs(data[i * step + j]);
        p[i] = s / (step / 16);
      }
      const max = Math.max(...p);
      this.peaks = p.map((v) => Math.pow(v / max, 0.8));
    } catch {
      const p = new Float32Array(400);
      for (let i = 0; i < 400; i++) p[i] = 0.25 + 0.55 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.071 + 1)) + Math.random() * 0.2;
      this.peaks = p;
    }
    this.lastDraw = -1;
  }

  level(t) {
    if (!this.peaks) return 0;
    return this.peaks[Math.floor((t / this.duration) * this.peaks.length) % this.peaks.length] || 0;
  }

  async loadLyrics() {
    let lines = null;
    try {
      const r = await fetch(LRC);
      if (r.ok) lines = parseLRC(await r.text());
    } catch {}
    if (!lines || !lines.length) {
      try {
        const d = await (await fetch(`https://lrclib.net/api/get/${LRCLIB_ID}`)).json();
        if (d.syncedLyrics) lines = parseLRC(d.syncedLyrics);
        else if (d.plainLyrics) {
          const raw = d.plainLyrics.split(/\r?\n/);
          if (raw.length === PLAIN_LINES) lines = raw.map((text, i) => {
            if (!text.trim()) return null;
            if (WORDS[i]) return { t: WORDS[i][0][0], wt: WORDS[i][0], end: WORDS[i][1], text: text.trim() };
            return TIMES[i] != null ? { t: TIMES[i], text: text.trim() } : null;
          }).filter(Boolean);
          else {
            const ls = raw.filter((x) => x.trim());
            lines = ls.map((text, i) => ({ t: 0.4 + (i * 128) / ls.length, text }));
          }
        }
      } catch {}
    }
    this.lines = buildWords((lines || []).filter((l) => l.text));
    this.cur = -2;
  }

  lineAt(t) {
    const L = this.lines;
    let i = -1;
    for (let k = 0; k < L.length; k++) { if (L[k].t <= t) i = k; else break; }
    if (i >= 0 && t > L[i].end + 0.2 && (!L[i + 1] || L[i + 1].t - L[i].end > 1)) return -1;
    return i;
  }

  renderLine(host, line) {
    host.textContent = '';
    if (!line) return [];
    return line.words.map((w) => { const s = el('span', 'w' + (w.key ? ' key' : ''), w.w); host.appendChild(s); host.appendChild(document.createTextNode(' ')); return s; });
  }

  frame(t, dt) {
    if (this.virtual && this.playing) {
      this.vt += dt;
      if (this.vt > DURATION) this.vt = 0;
    }
    const time = this.time;
    const i = this.lineAt(time);
    if (i !== this.cur) {
      const prev = this.cur;
      this.cur = i;
      const line = this.lines[i];
      if (prev >= 0 && this.spans && this.spans.length) {
        this.lyCur.classList.add('out');
        setTimeout(() => { if (this.cur === i) { this.lyCur.classList.remove('out'); this.spans = this.renderLine(this.lyCur, line); } }, 260);
      } else this.spans = this.renderLine(this.lyCur, line);
      this.fsSpans = this.renderLine(this.fsLine, line);
      const nxt = this.lines[i + 1] || this.lines[0];
      this.lyNext.textContent = nxt && (i >= 0 || time < (nxt?.t ?? 0)) ? nxt.text.toLowerCase().replace(/[,]/g, '') : '';
      this.keyShown = false;
      if (this.keyMark.p > 0) this.keyMark.to(0, 0.35);
      if (this.fsOpen) this.fsTarget(line ? line.text.toLowerCase() : '');
    }
    const line = this.lines[i];
    if (line) {
      line.words.forEach((w, j) => {
        const on = time >= w.t;
        if (this.spans && this.spans[j]) this.spans[j].classList.toggle('on', on);
        if (this.fsSpans && this.fsSpans[j]) this.fsSpans[j].classList.toggle('on', on);
        if (w.key && on && !this.keyShown && line.key && line.key.length >= 5) {
          this.keyShown = true;
          this.keyMark.setText(line.key);
          this.keyMark.p = 0;
          this.keyMark.to(1, 0.7);
        }
      });
    }
    // waveform + time
    const prog = time / this.duration;
    const px = Math.round(prog * 600);
    if (px !== this.lastDraw || this.hoverX != null) { this.lastDraw = px; this.drawWave(prog); }
    const sec = time | 0;
    if (sec !== this.lastSec) {
      this.lastSec = sec;
      this.curEl.textContent = fmtTime(sec);
      this.durEl.textContent = fmtTime(this.duration);
    }
    if (this.fsOpen) { this.fsFrame(t, dt, time); this.fsBar.style.width = prog * 100 + '%'; }
  }

  drawWave(prog) {
    const c = this.wctx, W = this.wave.width, H = this.wave.height;
    if (!W || !this.peaks) return;
    c.clearRect(0, 0, W, H);
    const bw = 2 * DPR, gap = 2.2 * DPR, n = Math.floor(W / (bw + gap));
    for (let i = 0; i < n; i++) {
      const v = this.peaks[Math.floor((i / n) * this.peaks.length)];
      const h = Math.max(2 * DPR, v * H * 0.95);
      const f = i / n;
      c.fillStyle = f <= prog ? '#f4f1ec' : this.hoverX != null && f <= this.hoverX ? 'rgba(244,241,236,.5)' : 'rgba(244,241,236,.26)';
      c.fillRect(i * (bw + gap), (H - h) / 2, bw, h);
    }
  }

  /* ---------- fullscreen lyrics (particles) ---------- */
  openFS() {
    this.fsOpen = true;
    this.fs.classList.add('on');
    document.body.classList.add('fs-open');
    if (!this.fsCv) this.fsInit();
    this.fsResize();
    const line = this.lines[this.cur];
    this.fsTarget(line ? line.text.toLowerCase() : '');
  }
  closeFS() {
    if (!this.fsOpen) return;
    this.fsOpen = false;
    this.fs.classList.remove('on');
    document.body.classList.remove('fs-open');
  }
  fsInit() {
    this.fsCv = $('.lyfs-cv');
    this.fsCtx = this.fsCv.getContext('2d');
    const N = isTouch ? 2600 : 5200;
    this.P = new Float32Array(N * 6); // x y vx vy tx ty
    for (let i = 0; i < N; i++) {
      this.P[i * 6] = Math.random() * innerWidth;
      this.P[i * 6 + 1] = Math.random() * innerHeight;
      this.P[i * 6 + 4] = -1;
    }
    this.N = N;
    addEventListener('resize', () => this.fsOpen && this.fsResize());
  }
  fsResize() {
    this.fsCv.width = innerWidth * DPR;
    this.fsCv.height = innerHeight * DPR;
  }
  fsTarget(text) {
    const W = innerWidth, H = innerHeight, off = document.createElement('canvas');
    const s = 0.5;
    off.width = W * s;
    off.height = H * s;
    const c = off.getContext('2d');
    const pts = [];
    if (text) {
      const words = text.split(' ');
      const rows = words.length > 4 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [text];
      let size = 200;
      if ('fontStretch' in c) c.fontStretch = 'expanded';
      c.font = `800 ${size}px Archivo`;
      const wmax = Math.max(...rows.map((r) => c.measureText(r).width));
      size = Math.min(size * ((W * s * 0.84) / wmax), (H * s * 0.3) / rows.length);
      c.font = `800 ${size}px Archivo`;
      c.fillStyle = '#fff';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      rows.forEach((r, k) => c.fillText(r, (W * s) / 2, (H * s) * 0.44 + (k - (rows.length - 1) / 2) * size * 1.05));
      const d = c.getImageData(0, 0, off.width, off.height).data;
      for (let y = 0; y < off.height; y += 2) for (let x = 0; x < off.width; x += 2) if (d[(y * off.width + x) * 4 + 3] > 128) pts.push(x / s, y / s);
    }
    const P = this.P, n = pts.length / 2;
    for (let i = 0; i < this.N; i++) {
      if (n && i < this.N * 0.94) {
        const k = Math.floor(Math.random() * n);
        P[i * 6 + 4] = pts[k * 2] + (Math.random() - 0.5) * 2;
        P[i * 6 + 5] = pts[k * 2 + 1] + (Math.random() - 0.5) * 2;
        P[i * 6 + 2] += (Math.random() - 0.5) * 14;
        P[i * 6 + 3] += (Math.random() - 0.5) * 14;
      } else P[i * 6 + 4] = -1;
    }
  }
  fsFrame(t, dt, time) {
    const c = this.fsCtx, P = this.P;
    const k = DPR;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.fsCv.width, this.fsCv.height);
    c.setTransform(k, 0, 0, k, 0, 0);
    const lvl = this.level(time);
    const kick = this.playing ? lvl * lvl * 1.6 : 0;
    c.fillStyle = 'rgba(238,228,212,0.82)';
    for (let i = 0; i < this.N; i++) {
      const o = i * 6;
      let x = P[o], y = P[o + 1], vx = P[o + 2], vy = P[o + 3];
      const tx = P[o + 4];
      if (tx >= 0) {
        vx += (tx - x) * 0.012;
        vy += (P[o + 5] - y) * 0.012;
        vx *= 0.86;
        vy *= 0.86;
        vx += (Math.random() - 0.5) * kick;
        vy += (Math.random() - 0.5) * kick;
      } else {
        vx = vx * 0.97 + Math.sin(y * 0.01 + t) * 0.03;
        vy = vy * 0.97 - 0.05;
        if (y < -10) { y = innerHeight + 10; x = Math.random() * innerWidth; }
      }
      x += vx;
      y += vy;
      P[o] = x; P[o + 1] = y; P[o + 2] = vx; P[o + 3] = vy;
      c.fillRect(x, y, 1.5, 1.5);
    }
  }

  // Shift+L starts timing the lyrics; press ] at the start of each line; Shift+L again downloads an .lrc you can drop in assets/audio/
  syncTool() {
    let rec = null;
    addEventListener('keydown', (e) => {
      if (e.shiftKey && e.key === 'L') {
        if (!rec) { rec = []; this.time = 0; this.play(); console.info('[lrc] recording, press ] at each line start'); }
        else {
          const src = this.lines.map((l) => l.text);
          const body = rec.map((t, i) => `[${String((t / 60) | 0).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]${src[i] ?? ''}`).join('\n');
          const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([body], { type: 'text/plain' })), download: 'fall-for-you.lrc' });
          a.click();
          rec = null;
        }
      } else if (rec && e.key === ']') rec.push(this.time);
    });
  }
}
