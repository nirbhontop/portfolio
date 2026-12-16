import { DPR, onFrame, damp, tween, watch, easeInOut } from './util.js';

const VS = 'attribute vec2 p; varying vec2 vUv; void main(){ vUv = p * 0.5 + 0.5; vUv.y = 1.0 - vUv.y; gl_Position = vec4(p, 0.0, 1.0); }';
const FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform float uP, uTime, uHover, uSeed, uCell, uInvert, uSpread;
uniform vec2 uMouse, uRes;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
void main() {
  vec2 px = vUv * uRes;
  vec2 dm = px - uMouse;
  float md = length(dm);
  float rad = uRes.y * 0.22;
  float infl = uHover * exp(-md * md / (2.0 * rad * rad));
  vec2 disp = (dm / max(md, 1.0)) * infl * uRes.y * 0.06;
  disp.y += infl * uRes.y * 0.035 * sin(px.x * 0.04 + uTime * 4.0);
  vec4 tex = texture2D(uTex, (px - disp) / uRes);
  vec2 cell = floor(px / uCell);
  float n = h(cell);
  float flick = h(cell + floor(uTime * 22.0) * 1.37);
  float spread = 1.0 - clamp(uP, 0.0, 1.0);
  vec2 jit = (vec2(h(cell + 3.1), h(cell + 9.7)) - 0.5) * spread * uRes.y * 0.5 * uSpread;
  float a2 = texture2D(uTex, (px + jit - disp) / uRes).a;
  float p = uP * 1.15 - 0.1;
  float solid = step(n, p);
  solid = uInvert > 0.5 ? max(solid, smoothstep(0.25, 0.6, infl)) : solid * (1.0 - smoothstep(0.35, 0.9, infl));
  float a = tex.a * solid;
  float sa = a2 * step(0.5, flick) * (1.0 - solid) * (0.55 + 0.45 * spread);
  vec3 col = tex.rgb * solid + vec3(0.93) * sa * (1.0 - a);
  gl_FragColor = vec4(col, max(a, sa));
}`;

const CHROME = [[0, '#ffffff'], [0.34, '#ececec'], [0.47, '#a3a3a3'], [0.55, '#8a8a8a'], [0.62, '#c9c9c9'], [0.8, '#f7f7f7'], [1, '#bdbdbd']];
const CREAM = [[0, '#fff7ea'], [0.5, '#f3dfc4'], [1, '#d8bd98']];

export class Dissolve {
  constructor(host, opts = {}) {
    this.host = host;
    this.o = { weight: 800, stretch: 'expanded', pad: [0.06, 0.12], palette: CHROME, cell: 2, invert: false, fill: 0.9, spread: 1, ...opts };
    this.text = opts.text ?? host.dataset.text ?? '';
    this.p = opts.p ?? 0;
    this.hover = 0;
    this.hoverT = 0;
    this.mouse = [-1e4, -1e4];
    this.visible = false;
    this.cv = document.createElement('canvas');
    host.appendChild(this.cv);
    const gl = (this.gl = this.cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }));
    if (!gl) { this.fallback(); return; }
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = (this.pr = gl.createProgram());
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const k of ['uTex', 'uP', 'uTime', 'uHover', 'uSeed', 'uCell', 'uInvert', 'uSpread', 'uMouse', 'uRes']) this.u[k] = gl.getUniformLocation(pr, k);
    gl.uniform1f(this.u.uSeed, Math.random() * 100);
    gl.uniform1f(this.u.uInvert, this.o.invert ? 1 : 0);
    gl.uniform1f(this.u.uSpread, this.o.spread);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.off = document.createElement('canvas');

    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(host);
    watch(host, (v) => (this.visible = v), '20%');
    addEventListener('pointermove', (e) => {
      const r = this.cv.getBoundingClientRect();
      this.mouse = [(e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr];
      const inside = e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      this.hoverT = inside ? 1 : 0;
    }, { passive: true });
    onFrame((t, dt) => this.frame(t, dt));
  }

  fallback() {
    this.cv.remove();
    const s = document.createElement('div');
    s.textContent = this.text;
    s.style.cssText = "font:800 9vw var(--display);font-stretch:125%;text-align:center;color:#eee";
    this.host.appendChild(s);
  }

  layout() {
    const r = this.host.getBoundingClientRect();
    if (!r.width) return;
    this.dpr = Math.min(DPR, 1.75);
    const [px, py] = this.o.pad;
    const W = Math.round(r.width * (1 + px * 2) * this.dpr);
    const H = Math.round(r.height * (1 + py * 2) * this.dpr);
    this.cv.style.cssText = `position:absolute;left:${-px * 100}%;top:${-py * 100}%;width:${(1 + px * 2) * 100}%;height:${(1 + py * 2) * 100}%;display:block`;
    this.cv.width = this.off.width = W;
    this.cv.height = this.off.height = H;
    this.innerW = r.width * this.dpr;
    this.innerH = r.height * this.dpr;
    this.draw();
  }

  font(size) {
    return `${this.o.weight} ${size}px Archivo, 'Arial Black', sans-serif`;
  }

  draw() {
    const c = this.off.getContext('2d');
    const W = this.off.width, H = this.off.height;
    c.clearRect(0, 0, W, H);
    if (!this.text) return this.upload();
    if ('fontStretch' in c) c.fontStretch = this.o.stretch;
    c.font = this.font(100);
    const m = c.measureText(this.text);
    const k = Math.min((this.innerW * this.o.fill) / m.width, (this.innerH * 0.98) / ((m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 100));
    const size = 100 * k;
    c.font = this.font(size);
    if ('fontStretch' in c) c.fontStretch = this.o.stretch;
    const mm = c.measureText(this.text);
    const asc = mm.actualBoundingBoxAscent, desc = mm.actualBoundingBoxDescent;
    const base = H / 2 + (asc - desc) / 2;
    const g = c.createLinearGradient(0, base - asc, 0, base + desc);
    for (const [o, col] of this.o.palette) g.addColorStop(o, col);
    c.fillStyle = g;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillText(this.text, W / 2, base);
    c.globalCompositeOperation = 'source-atop';
    const sh = c.createLinearGradient(W * 0.2, 0, W * 0.8, H);
    sh.addColorStop(0, 'rgba(255,255,255,0)');
    sh.addColorStop(0.5, 'rgba(255,255,255,0.16)');
    sh.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = sh;
    c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'source-over';
    this.upload();
  }

  upload() {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.off);
    gl.viewport(0, 0, this.cv.width, this.cv.height);
    this.dirty = true;
  }

  setText(t) {
    this.text = t;
    if (this.off.width) this.draw();
  }

  to(p, dur = 1, ease = easeInOut) {
    const from = this.p;
    this.anim = (this.anim || 0) + 1;
    const id = this.anim;
    return tween(dur, (e) => { if (id === this.anim) this.p = from + (p - from) * e; }, ease);
  }

  frame(t, dt) {
    if (!this.gl || !this.visible || !this.cv.width) return;
    this.hover = damp(this.hover, this.hoverT, 5, dt);
    const busy = this.p < 0.999 || this.hover > 0.003 || this.dirty || this.lastP !== this.p;
    if (!busy) return;
    this.dirty = false;
    this.lastP = this.p;
    const gl = this.gl, u = this.u;
    gl.uniform1f(u.uP, this.p);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uHover, this.hover);
    gl.uniform1f(u.uCell, Math.max(1, Math.round(this.o.cell * this.dpr)));
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.uniform2f(u.uRes, this.cv.width, this.cv.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

Dissolve.CREAM = CREAM;
