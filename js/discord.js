import { $, $$, ago, fmtTime, getJSON, el, onFrame, watch, clamp, damp, range, stickyProgress, easeInOut } from './util.js';

const easeOutBack = (t) => { const c = 1.45; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

export const DISCORD_ID = '1242864721967845387';
const LABEL = { online: 'online', idle: 'idle', dnd: 'do not disturb', offline: 'offline' };

const assetUrl = (appId, img) => {
  if (!img) return null;
  if (img.startsWith('mp:external/')) return `https://media.discordapp.net/external/${img.slice(12)}`;
  if (img.startsWith('spotify:')) return `https://i.scdn.co/image/${img.slice(8)}`;
  if (img.startsWith('mp:')) return `https://media.discordapp.net/${img.slice(3)}`;
  return appId ? `https://cdn.discordapp.com/app-assets/${appId}/${img}.png` : null;
};

// Only music: spotify, or any "Listening to" activity (type 2).
export function musicOf(p) {
  if (!p) return null;
  if (p.listening_to_spotify && p.spotify) {
    const s = p.spotify;
    return { song: s.song, artist: (s.artist || '').replace(/;/g, ','), album: s.album, art: s.album_art_url, url: s.track_id ? `https://open.spotify.com/track/${s.track_id}` : null, start: s.timestamps?.start, end: s.timestamps?.end, src: 'spotify' };
  }
  const a = (p.activities || []).find((x) => x.type === 2 && x.details);
  if (!a) return null;
  return { song: a.details, artist: a.state || a.name, album: a.assets?.large_text || '', art: assetUrl(a.application_id, a.assets?.large_image), url: null, start: a.timestamps?.start, end: a.timestamps?.end, src: a.name?.toLowerCase() };
}

function otherActivity(p) {
  const a = (p.activities || []).find((x) => x.type === 0 || x.type === 1 || x.type === 3);
  if (a) return `${['playing', 'streaming', '', 'watching'][a.type]} ${a.name}${a.details ? ' · ' + a.details : ''}`.toLowerCase();
  const c = (p.activities || []).find((x) => x.type === 4 && x.state);
  return c ? c.state : '';
}

export class Discord {
  constructor() {
    this.sec = $('#discord');
    this.p = null;
    this.server = null;
    this.live = null;
    this.lastSync = 0;
    this.local = JSON.parse(localStorage.getItem('lastTrack') || 'null');
    watch(this.sec, (v) => { this.visible = v; if (v) this.lazyMedia(); });
    this.connect();
    this.loadServer();
    setInterval(() => this.renderWhen(), 30000);
    onFrame(() => this.tick());
    this.art = $('.dc-art');
    this.rows = $$('.dc-info > *');
    this.rx = this.ry = 0;
    onFrame((t, dt) => this.visible && this.scrollFx(dt));
    this.tilt();
  }

  connect(delay = 0) {
    setTimeout(() => {
      let hb;
      const ws = new WebSocket('wss://api.lanyard.rest/socket');
      ws.onmessage = (m) => {
        const msg = JSON.parse(m.data);
        if (msg.op === 1) {
          ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_ID } }));
          hb = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({ op: 3 })), msg.d.heartbeat_interval);
        } else if (msg.op === 0 && (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE')) this.update(msg.d);
      };
      ws.onclose = () => { clearInterval(hb); this.connect(Math.min(30000, (delay || 1000) * 2)); };
      ws.onerror = () => { ws.close(); if (!this.p) this.rest(); };
    }, delay);
  }

  async rest() {
    try { this.update((await getJSON(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`)).data); } catch {}
  }

  async loadServer(sync = false) {
    try {
      this.server = await getJSON('/api/discord', sync ? { method: 'POST' } : undefined);
      this.renderMusic();
      this.renderTimeline();
    } catch { this.renderTimeline(); }
  }

  update(p) {
    this.p = p;
    const st = p.discord_status || 'offline';
    for (const n of $$('.me-dot, .dnd, .dc-status, .dc-av i')) n.dataset.status = st;
    $('.dnd span').textContent = `${LABEL[st]} on discord`;
    $('.dc-status em').textContent = LABEL[st];
    this.renderUser(p);
    const m = musicOf(p);
    const changed = (m && m.song) !== (this.live && this.live.song);
    this.live = m;
    if (m) {
      this.local = { ...m, ts: Date.now() };
      localStorage.setItem('lastTrack', JSON.stringify(this.local));
      if (changed && Date.now() - this.lastSync > 20000) { this.lastSync = Date.now(); this.loadServer(true); }
    } else if (changed) this.loadServer(true);
    this.renderMusic();
    this.renderTimeline();
  }

  renderUser(p) {
    const u = p.discord_user;
    if (!u) return;
    const anim = u.avatar?.startsWith('a_');
    const av = u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${anim ? 'gif' : 'webp'}?size=128` : 'https://cdn.discordapp.com/embed/avatars/0.png';
    for (const i of $$('.me-img, .dc-avi')) if (i.src !== av) i.src = av;
    const deco = u.avatar_decoration_data?.asset;
    for (const i of $$('.me-deco, .dc-deco')) deco ? (i.src = `https://cdn.discordapp.com/avatar-decoration-presets/${deco}.png?size=160&passthrough=true`) : i.removeAttribute('src');
    $('.dc-name').textContent = u.global_name || u.display_name || u.username;
    $('.dc-user').textContent = u.username;
    const cols = u.display_name_styles?.colors;
    const nm = $('.dc-name');
    if (cols?.length) nm.style.setProperty('--namegrad', `linear-gradient(90deg, ${cols.map((c) => '#' + c.toString(16).padStart(6, '0')).join(', ')}${cols.length === 1 ? ', #' + cols[0].toString(16).padStart(6, '0') : ''})`);
    const g = u.primary_guild;
    const tag = $('.dc-tag');
    if (g?.tag && g.identity_enabled) {
      tag.hidden = false;
      $('em', tag).textContent = g.tag;
      $('img', tag).src = `https://cdn.discordapp.com/clan-badges/${g.identity_guild_id}/${g.badge}.png?size=32`;
    } else tag.hidden = true;
    this.plate = u.collectibles?.nameplate?.asset || null;
    if (this.visible) this.lazyMedia();
    $('.dc-act').textContent = otherActivity(p);
    const dev = p.active_on_discord_mobile && !p.active_on_discord_desktop ? '#i-phone' : '#i-screen';
    $('.dc-dev use').setAttribute('href', dev);
  }

  lazyMedia() {
    const v = $('.dc-plate');
    if (this.plate && !v.dataset.src) {
      v.dataset.src = this.plate;
      v.poster = `https://cdn.discordapp.com/assets/collectibles/${this.plate}static.png`;
      v.src = `https://cdn.discordapp.com/assets/collectibles/${this.plate}asset.webm`;
      v.play().catch(() => {});
    }
  }

  current() {
    if (this.live) return { ...this.live, live: true };
    const s = this.server?.last, l = this.local;
    const best = s && l ? (s.ts >= l.ts ? s : l) : s || l;
    return best ? { ...best, live: false } : null;
  }

  renderMusic() {
    const m = this.current();
    this.sec.classList.toggle('live', !!m?.live);
    $('.dc-song').textContent = m ? m.song.toLowerCase() : 'nothing yet';
    $('.dc-artist').textContent = m ? m.artist.toLowerCase() : 'no music recorded yet';
    $('.dc-k').textContent = m?.live ? `listening now${m.src ? ' on ' + m.src : ''}` : 'last listened to';
    this.renderWhen();
    const img = $('.dc-art img:not(.ghost)');
    const key = m ? m.song + '|' + m.artist : '';
    if (this.shownKey != null && key && key !== this.shownKey) this.switchAnim(img.classList.contains('ok') ? img.src : null);
    if (key) this.shownKey = key;
    if (m?.art && img.dataset.src !== m.art) {
      img.dataset.src = m.art;
      img.classList.remove('ok');
      img.onload = () => { img.classList.add('ok'); this.tint(img); };
      img.src = m.art;
    }
    const recent = (this.server?.recent || []).filter((r) => !m || r.song !== m.song).slice(0, 4);
    const ol = $('.dc-recent ol');
    ol.textContent = '';
    for (const r of recent) {
      const li = el('li');
      const i = el('img');
      i.alt = '';
      i.loading = 'lazy';
      if (r.art) i.src = r.art;
      li.append(i, el('span', '', `${r.song.toLowerCase()} · ${r.artist.toLowerCase()}`), el('em', '', ago(r.ts)));
      ol.appendChild(li);
    }
  }

  renderWhen() {
    const m = this.current();
    $('.dc-when').textContent = !m ? '—' : m.live ? 'right now' : ago(m.ts);
  }

  tint(img) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 8;
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, 8, 8);
      const d = x.getImageData(0, 0, 8, 8).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      const n = d.length / 4, k = 120 / Math.max(60, (r + g + b) / n / 3);
      this.sec.querySelector('.dc-bg').style.setProperty('--tint', `${clamp((r / n) * k * 0.6, 0, 255) | 0} ${clamp((g / n) * k * 0.6, 0, 255) | 0} ${clamp((b / n) * k * 0.6, 0, 255) | 0}`);
    } catch {}
  }

  tick() {
    if (!this.visible || !this.live?.start || !this.live?.end) return;
    const { start, end } = this.live, now = Date.now();
    const p = clamp((now - start) / (end - start));
    $('.dc-bar i').style.width = p * 100 + '%';
    $('.dc-t1').textContent = fmtTime((now - start) / 1000);
    $('.dc-t2').textContent = fmtTime((end - start) / 1000);
  }

  renderTimeline() {
    const box = $('.dc-tl');
    const now = Date.now(), from = now - 864e5;
    const pts = [...(this.server?.timeline || [])].filter(([t]) => t >= from - 36e5).sort((a, b) => a[0] - b[0]);
    if (this.p) pts.push([now, this.p.discord_status]);
    box.textContent = '';
    for (let i = 0; i < pts.length; i++) {
      const [t, s] = pts[i];
      const t2 = pts[i + 1] ? pts[i + 1][0] : now;
      if (t2 - t > 20 * 60e3 && i < pts.length - 1) continue; // gap with no samples: leave unknown
      const a = Math.max(t, from), b = Math.min(t2, now);
      if (b <= a) continue;
      const seg = el('i');
      seg.dataset.status = s;
      seg.style.left = ((a - from) / 864e5) * 100 + '%';
      seg.style.width = Math.max(0.3, ((b - a) / 864e5) * 100) + '%';
      box.appendChild(seg);
    }
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', timeZone: 'Asia/Kathmandu' });
    $('.dc-tl-x').innerHTML = [0, 0.25, 0.5, 0.75].map((f) => `<span>${fmt.format(from + f * 864e5)}</span>`).join('') + '<span>now</span>';
  }

  // scroll: the album art drops in from the top, the text follows it down line by line
  scrollFx(dt) {
    const p = stickyProgress(this.sec);
    this.sp = this.sp == null ? p : damp(this.sp, p, 9, dt);
    const sp = this.sp, vh = innerHeight;
    this.srx = damp(this.srx || 0, this.rx, 6, dt);
    this.sry = damp(this.sry || 0, this.ry, 6, dt);
    const out = easeInOut(range(sp, 0.8, 1));
    const a = range(sp, 0.0, 0.3), e = a >= 1 ? 1 : easeOutBack(a);
    this.art.style.transform = `perspective(900px) translate3d(0, ${(1 - e) * -vh * 0.95 + out * vh * 0.12}px, 0) rotate(${(1 - e) * -14}deg) scale(${1 + (1 - e) * 0.25 - out * 0.08}) rotateY(${this.sry}deg) rotateX(${this.srx}deg)`;
    this.art.style.opacity = Math.min(1, a * 3) * (1 - out);
    this.rows.forEach((r, i) => {
      const k = easeOutCubic(range(sp, 0.1 + i * 0.035, 0.32 + i * 0.035));
      r.style.transform = `translate3d(0, ${(1 - k) * -80 + out * (40 + i * 14)}px, 0)`;
      r.style.opacity = k * (1 - out);
    });
  }

  tilt() {
    this.sec.addEventListener('pointermove', (e) => {
      const r = this.art.getBoundingClientRect();
      this.ry = ((e.clientX - (r.left + r.width / 2)) / innerWidth) * 18;
      this.rx = (-(e.clientY - (r.top + r.height / 2)) / innerHeight) * 14;
    });
    this.sec.addEventListener('pointerleave', () => { this.rx = this.ry = 0; });
  }

  // a new song: the old cover falls out the bottom, the new one drops in from the top
  switchAnim(oldSrc) {
    const ease = 'cubic-bezier(.22,1,.36,1)';
    if (oldSrc) {
      const g = el('img', 'ghost');
      g.src = oldSrc;
      g.alt = '';
      this.art.appendChild(g);
      g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(110%) rotate(8deg)', opacity: 0.2 }], { duration: 750, easing: 'cubic-bezier(.55,0,.75,.2)' }).onfinish = () => g.remove();
    }
    $('.dc-art img:not(.ghost)').animate([{ transform: 'translateY(-110%) rotate(-8deg)' }, { transform: 'translateY(6%)', offset: 0.75 }, { transform: 'none' }], { duration: 900, easing: ease, delay: 120, fill: 'backwards' });
    ['.dc-kicker', '.dc-song', '.dc-artist'].forEach((q, i) => $(q).animate([{ transform: 'translateY(-36px)', opacity: 0, filter: 'blur(6px)' }, { transform: 'none', opacity: 1, filter: 'blur(0)' }], { duration: 700, easing: ease, delay: 160 + i * 70, fill: 'backwards' }));
  }
}
