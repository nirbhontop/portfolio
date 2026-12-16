import * as THREE from 'three';
import { $, onFrame, watch, stickyProgress, range, clamp, lerp, damp, easeInOut, easeOut, DPR, isTouch, getJSON, el } from './util.js';

const KTM = { lat: 27.7172, lon: 85.324 };
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
const ll2v = (lat, lon, r = 1) => {
  const p = lat * D2R, l = lon * D2R;
  return new THREE.Vector3(Math.cos(p) * Math.sin(l) * r, Math.sin(p) * r, Math.cos(p) * Math.cos(l) * r);
};
const faceQ = (lat, lon) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler(lat * D2R, -lon * D2R, 0, 'XYZ'));

const PT_VS = `
attribute float aB; uniform float uSize, uOp, uPR, uTime; varying float vA; varying float vHot;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * position);
  vec3 v = normalize(cameraPosition - wp.xyz);
  float facing = dot(n, v);
  float hot = step(140.0, aB);
  vHot = hot;
  vA = (aB / 255.0) * smoothstep(-0.02, 0.3, facing) * uOp * (hot > 0.5 ? 0.55 + 0.15 * sin(uTime * 2.0 + position.x * 40.0) : 0.9);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = min(uSize * uPR * (1.0 + hot * 0.3) * (3.0 / -mv.z), 7.0 * uPR);
}`;
const PT_FS = `
varying float vA; varying float vHot;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.1, d);
  vec3 c = mix(vec3(0.82, 0.8, 0.76), vec3(1.0, 0.9, 0.72), vHot);
  gl_FragColor = vec4(c, a * vA);
}`;
const ATM_VS = `varying vec3 vN; varying vec3 vV; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const ATM_FS = `varying vec3 vN; varying vec3 vV; uniform float uOp;
void main(){ float f = 1.0 - abs(dot(vN, vV)); float a = pow(f, 4.0) * 1.4; gl_FragColor = vec4(vec3(0.62, 0.7, 0.86) * a, a * uOp); }`;
const GLOW_FS = `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = exp(-d * d * 18.0); gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, a * vA); }`;
const GLOW_VS = `attribute float aS; uniform float uTime, uPR, uOp; varying float vA;
void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vec3 n = normalize(mat3(modelMatrix) * position); float facing = dot(n, normalize(cameraPosition - wp.xyz));
  vA = smoothstep(0.0, 0.3, facing) * uOp * (0.75 + 0.25 * sin(uTime * 2.4 + aS * 6.0));
  vec4 mv = viewMatrix * wp; gl_Position = projectionMatrix * mv; gl_PointSize = min((26.0 + aS * 30.0) * uPR * (3.0 / -mv.z), 90.0 * uPR); }`;

const WX = {
  sun: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 18.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  part: '<path d="M8.5 6.2A3.6 3.6 0 0 1 14.6 8M6 4.6l.9.9M11 2.6v1.3M3.4 9.4h1.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M7.5 19.5h9a3.6 3.6 0 0 0 .4-7.2 5 5 0 0 0-9.6 1.2 3 3 0 0 0 .2 6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  rain: '<path d="M7 15.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 15.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  snow: '<path d="M7 15.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 15.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 19h.01M12 21h.01M15 19h.01" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  fog: '<path d="M4 9h16M6 13h12M4 17h16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  storm: '<path d="M7 15.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.4A3.3 3.3 0 0 0 7 15.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m12.5 16-2 3h3l-2 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
};
const wxIcon = (c) => (c === 0 ? 'sun' : c <= 2 ? 'part' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : c <= 67 || (c >= 80 && c <= 82) ? 'rain' : c <= 86 ? 'snow' : 'storm');
const wxName = (c) => ({ sun: 'clear', part: 'partly cloudy', cloud: 'overcast', fog: 'fog', rain: 'rain', snow: 'snow', storm: 'thunder' })[wxIcon(c)];

export class Geo {
  constructor(section) {
    this.sec = section;
    this.stage = $('.geo-stage', section);
    this.cv = $('.globe-cv', section);
    this.visible = false;
    this.ready = false;
    this.p = 0;
    this.rot = { x: 0.35, y: -1.2, vx: 0, vy: 0.06 };
    this.ui = {
      title: $('.geo-title', section), left: $('.here-left', section), right: $('.here-right', section), hud: $('.hud', section),
      alt: $('.alt-v', section), clouds: $('.clouds', section), labels: $('.map-labels', section), wx: $('.weather', section),
      hint: $('.geo-hint', section), target: $('.target', section), ret: $('.reticle', section), altBox: $('.alt', section),
    };
    watch(section, (v) => { this.visible = v; if (v && !this.ready) this.init(); }, '60%');
    onFrame((t, dt) => this.frame(t, dt));
    this.visits();
    this.weather();
  }

  async init() {
    this.ready = true;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(DPR, 1.5));
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
    this.globe = new THREE.Group();
    this.scene.add(this.globe);

    const buf = await (await fetch('assets/globe.bin')).arrayBuffer();
    const dv = new DataView(buf), n = dv.getUint32(0, true);
    const pos = new Float32Array(n * 3), br = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = 4 + i * 5;
      const v = ll2v(dv.getInt16(o, true) / 100, dv.getInt16(o + 2, true) / 100, 1.001);
      pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
      br[i] = dv.getUint8(o + 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(br, 1));
    this.ptU = { uSize: { value: 2.3 }, uOp: { value: 1 }, uPR: { value: r.getPixelRatio() }, uTime: { value: 0 } };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: PT_VS, fragmentShader: PT_FS, uniforms: this.ptU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.points.renderOrder = 1;
    this.globe.add(this.points);
    this.body = new THREE.Mesh(new THREE.SphereGeometry(0.992, 64, 48), new THREE.MeshBasicMaterial({ color: 0x080808, transparent: true }));
    this.body.renderOrder = 0;
    this.globe.add(this.body);
    this.atmU = { uOp: { value: 1 } };
    this.atm = new THREE.Mesh(new THREE.SphereGeometry(1.012, 64, 48), new THREE.ShaderMaterial({ vertexShader: ATM_VS, fragmentShader: ATM_FS, uniforms: this.atmU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.atm.renderOrder = 3;
    this.scene.add(this.atm);
    this.glowU = { uTime: { value: 0 }, uPR: { value: r.getPixelRatio() }, uOp: { value: 1 } };
    this.glows = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: this.glowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glows.renderOrder = 2;
    this.globe.add(this.glows);
    this.setGlows(this.visitPts || []);

    await this.buildMap();
    this.drag();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(this.stage);
    this.clouds();
  }

  setGlows(list) {
    this.visitPts = list;
    if (!this.glows) return;
    const pts = [[KTM.lat, KTM.lon, 1], ...list.map(([a, b]) => [a, b, Math.random() * 0.6])];
    const pos = new Float32Array(pts.length * 3), s = new Float32Array(pts.length);
    pts.forEach(([a, b, k], i) => { const v = ll2v(a, b, 1.004); pos.set([v.x, v.y, v.z], i * 3); s[i] = k; });
    this.glows.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.glows.geometry.setAttribute('aS', new THREE.BufferAttribute(s, 1));
  }

  async buildMap() {
    const d = await getJSON('assets/nepal.json');
    const k = 1, cl = Math.cos(KTM.lat * D2R);
    const P = (lon, lat) => [(lon - KTM.lon) * cl * k, 0, -(lat - KTM.lat) * k];
    this.P = P;
    const group = (this.map = new THREE.Group());
    const lines = (arr, color, op) => {
      const v = [];
      for (const ln of arr) for (let i = 0; i < ln.length - 1; i++) v.push(...P(...ln[i]), ...P(...ln[i + 1]));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const m = new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false });
      m.userData.base = op;
      group.add(new THREE.LineSegments(g, m));
    };
    const grid = [];
    for (let lon = 79; lon <= 90.5; lon += 0.5) grid.push([[lon, 25], [lon, 31.8]]);
    for (let lat = 25; lat <= 31.8; lat += 0.5) grid.push([[79, lat], [90.5, lat]]);
    lines(grid, 0xffffff, 0.05);
    lines(d.borders, 0xffffff, 0.3);
    lines(d.lakes, 0x9fb8ff, 0.45);
    lines(d.rivers, 0x8fa8d8, 0.55);
    lines(d.nepal, 0xffffff, 0.95);
    group.visible = false;
    this.scene.add(group);
    this.mapLabels = [];
    const box = this.ui.labels;
    const add = (cls, html, lon, lat) => { const s = el('span', cls); s.innerHTML = html; box.appendChild(s); this.mapLabels.push({ s, v: new THREE.Vector3(...P(lon, lat)) }); };
    add('ktm', 'kathmandu<i></i>', KTM.lon, KTM.lat + 0.05);
    for (const [name, lon, lat] of d.cities) if (name !== 'kathmandu' && Math.hypot(lon - KTM.lon, lat - KTM.lat) > 0.25) add('city', name, lon, lat);
    for (let lon = 82; lon <= 89; lon += 1) add('tick', `${lon}°00'e`, lon, 26.2);
  }

  drag() {
    let down = null;
    const cur = $('#cursor');
    this.cv.addEventListener('pointerenter', () => { if (this.p < 0.3) { cur.classList.add('has-label'); $('.c-label', cur).textContent = 'drag'; } });
    this.cv.addEventListener('pointerleave', () => cur.classList.remove('has-label'));
    this.cv.addEventListener('pointerdown', (e) => { if (this.p > 0.3) return; down = { x: e.clientX, y: e.clientY }; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      down = { x: e.clientX, y: e.clientY };
      this.rot.y += dx * 0.006;
      this.rot.x = clamp(this.rot.x + dy * 0.004, -1.2, 1.2);
      this.rot.vy = dx * 0.35;
      this.rot.vx = dy * 0.2;
    });
    const up = () => (down = null);
    this.cv.addEventListener('pointerup', up);
    this.cv.addEventListener('pointercancel', up);
    this.cv.style.touchAction = 'pan-y';
  }

  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.w = w;
    this.h = h;
  }

  clouds() {
    const W = 384, H = 192, c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d'), img = ctx.createImageData(W, H);
    const rnd = new Float32Array(64 * 64).map(() => Math.random());
    const vn = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const g = (a, b) => rnd[((b & 63) << 6) | (a & 63)];
      const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
      return lerp(lerp(g(xi, yi), g(xi + 1, yi), sx), lerp(g(xi, yi + 1), g(xi + 1, yi + 1), sx), sy);
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let f = 0, a = 0.5, fr = 1 / 28;
      for (let o = 0; o < 5; o++) { f += vn(x * fr, y * fr * 1.6) * a; a *= 0.5; fr *= 2; }
      const v = clamp((f - 0.42) * 2.6);
      const i = (y * W + x) * 4;
      const sh = 150 + v * 80 - (1 - y / H) * 30;
      img.data[i] = sh; img.data[i + 1] = sh; img.data[i + 2] = sh + 6; img.data[i + 3] = v * 255;
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL();
    this.ui.clouds.innerHTML = `<div style="position:absolute;inset:-20% -10%;background:url(${url}) center/cover;filter:blur(6px)"></div><div style="position:absolute;inset:-30% -20%;background:url(${url}) center/140% auto;filter:blur(14px);opacity:.8;transform:scaleX(-1)"></div>`;
  }

  async visits() {
    let sid = sessionStorage.getItem('sid');
    const first = !sid;
    if (!sid) { sid = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('sid', sid); }
    const beat = async (isFirst) => {
      try {
        const d = await getJSON('/api/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sid, first: isFirst }) });
        this.renderVisits(d);
      } catch { this.renderVisits(null); }
    };
    beat(first);
    setInterval(() => document.visibilityState === 'visible' && beat(false), 25000);
  }

  renderVisits(d) {
    const n = d?.here ?? 1;
    $('.here-n').textContent = n;
    $('.here-who').textContent = n <= 1 ? 'just you' : n === 2 ? 'you and 1 other' : `you and ${n - 1} others`;
    $('.here-total').textContent = d?.total ? `${d.total.toLocaleString('en-US')} visits so far` : 'live stats offline';
    const ul = $('.today');
    const key = JSON.stringify(d?.today || []);
    if (key !== this.lastToday) {
      this.lastToday = key;
      ul.textContent = '';
      const names = new Intl.DisplayNames(['en'], { type: 'region' });
      const rows = d?.today || [];
      rows.slice(0, 7).forEach(([cc, c], i) => {
        const li = el('li');
        li.style.animationDelay = i * 0.06 + 's';
        const f = el('img');
        f.src = `https://flagcdn.com/w40/${cc.toLowerCase()}.png`;
        f.alt = '';
        f.loading = 'lazy';
        let name = cc;
        try { name = names.of(cc.toUpperCase()).toLowerCase(); } catch {}
        li.append(f, el('span', '', name), el('b', '', c));
        ul.appendChild(li);
      });
      if (rows.length > 7) { const m = el('li', 'more', `+${rows.length - 7} more`); ul.appendChild(m); }
      if (!rows.length) ul.appendChild(el('li', 'more', 'no data yet'));
    }
    if (d?.points) this.setGlows(d.points);
  }

  async weather() {
    try {
      const d = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${KTM.lat}&longitude=${KTM.lon}&current=temperature_2m,weather_code,cloud_cover,wind_speed_10m&hourly=temperature_2m,weather_code&forecast_hours=8&timezone=Asia%2FKathmandu`);
      const c = d.current;
      $('.wx-now').textContent = `kathmandu · ${wxName(c.weather_code)} · clouds ${c.cloud_cover}% · ${Math.round(c.temperature_2m)}°c · wind ${Math.round(c.wind_speed_10m)} km/h`;
      $('.wx-hours').innerHTML = d.hourly.time.map((t, i) => `<div><span>${t.slice(11, 13)}</span><svg viewBox="0 0 24 24">${WX[wxIcon(d.hourly.weather_code[i])]}</svg><b>${Math.round(d.hourly.temperature_2m[i])}°</b></div>`).join('');
    } catch { $('.wx-now').textContent = 'kathmandu, nepal · 1,400 m'; }
  }

  frame(t, dt) {
    if (!this.visible) return;
    const p = (this.p = stickyProgress(this.sec));
    const ui = this.ui;
    // DOM phases
    const tIn = range(p, -0.02, 0.06), tOut = range(p, 0.08, 0.14);
    ui.title.style.opacity = 1 - tOut;
    ui.title.style.transform = `translateY(${-tOut * 80}px)`;
    const here = range(p, 0.08, 0.13) * (1 - range(p, 0.26, 0.31));
    ui.left.style.opacity = ui.right.style.opacity = here;
    ui.left.style.pointerEvents = ui.right.style.pointerEvents = here > 0.5 ? 'auto' : 'none';
    const hudA = range(p, 0.3, 0.36) * (1 - range(p, 0.56, 0.6));
    const mapA = range(p, 0.64, 0.7);
    ui.hud.style.opacity = Math.max(hudA, mapA);
    ui.ret.style.opacity = ui.target.style.opacity = hudA;
    ui.hint.textContent = p < 0.25 ? 'drag the earth to turn it' : p < 0.6 ? 'scroll to fly into kathmandu' : 'scroll to see what i\'m up to';
    ui.hint.style.opacity = p < 0.06 ? 0 : 1;
    if (p > 0.28 && $('.c-label').textContent === 'drag') $('#cursor').classList.remove('has-label');
    const cl = range(p, 0.55, 0.63) * (1 - range(p, 0.66, 0.74));
    ui.clouds.style.opacity = cl;
    ui.clouds.style.transform = `translateY(${(0.6 - p) * 140}vh) scale(${1 + range(p, 0.55, 0.74) * 0.6})`;
    ui.labels.style.opacity = mapA;
    const wxA = range(p, 0.86, 0.93);
    ui.wx.style.opacity = wxA;

    if (!this.renderer || !this.map) return;
    // globe: free spin → lock on kathmandu → zoom
    if (p < 0.3) {
      this.rot.y += (this.rot.vy * 0.016 + 0.05) * dt * 2;
      this.rot.vy *= 0.95;
      this.rot.vx *= 0.9;
    }
    const free = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.rot.x, this.rot.y, 0, 'XYZ'));
    const lock = easeInOut(range(p, 0.27, 0.42));
    this.globe.quaternion.copy(free).slerp(faceQ(KTM.lat, KTM.lon), lock);
    this.atm.position.copy(this.globe.position);

    const enter = easeOut(tIn);
    const zoom = easeInOut(range(p, 0.38, 0.62));
    const narrow = this.w / this.h < 0.8 ? 1.75 : 1;
    const dist = lerp(lerp(6.6, 4.9, enter) * narrow, 1.09, zoom);
    this.globe.position.set(0, lerp(-1.4, 0, enter), 0);
    this.cam.position.set(0, 0, dist);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(0, this.globe.position.y * 0.3, 0);
    const gOp = 1 - range(p, 0.6, 0.66);
    this.ptU.uOp.value = gOp;
    this.atmU.uOp.value = gOp;
    this.glowU.uOp.value = gOp;
    this.body.material.opacity = gOp;
    this.globe.visible = this.atm.visible = gOp > 0.001;
    this.ptU.uTime.value = this.glowU.uTime.value = t;
    const km = (dist - 1) * 6371;

    // map descent
    const m = range(p, 0.62, 1);
    this.map.visible = m > 0;
    let alt = km;
    if (this.map.visible) {
      const e = easeOut(m);
      for (const c of this.map.children) c.material.opacity = c.material.userData.base * range(p, 0.64, 0.72);
      const hgt = lerp(4.2, 0.55, e);
      this.cam.position.set(lerp(-0.6, 0, e), hgt, lerp(3.2, 1.2, e) + 0.0);
      this.cam.up.set(0, 1, 0);
      this.cam.lookAt(0, 0, lerp(0.4, -0.25, e));
      alt = lerp(18400, 1400, e) / 1000;
      if (gOp <= 0.001) this.cam.position.y = hgt;
    }
    if (p > 0.6) ui.alt.textContent = `${Math.round(alt * 1000).toLocaleString('en-US')} m`;
    else ui.alt.textContent = `${Math.round(km).toLocaleString('en-US')} km`;

    if (mapA > 0) {
      const v = new THREE.Vector3();
      this.cam.updateMatrixWorld();
      for (const L of this.mapLabels) {
        v.copy(L.v).project(this.cam);
        const vis = v.z < 1 && Math.abs(v.x) < 1.2 && Math.abs(v.y) < 1.2;
        L.s.style.display = vis ? '' : 'none';
        if (vis) L.s.style.transform = `translate(${((v.x + 1) / 2) * this.w}px, ${((1 - v.y) / 2) * this.h}px) translate(-50%, -50%)`;
      }
    }
    this.renderer.render(this.scene, this.cam);
  }
}
