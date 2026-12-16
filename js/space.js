import * as THREE from 'three';
import { DPR, isTouch } from './util.js';

const STAR_VS = /* glsl */ `
attribute float aSize; attribute float aSeed; attribute float aBright;
uniform float uTime, uPR, uPull, uAspect, uDim, uCollapse;
uniform vec2 uHole;
varying float vA; varying float vWarm;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  vec2 ndc = gl_Position.xy / gl_Position.w;
  vec2 d = uHole - ndc; d.x *= uAspect;
  float dist = max(length(d), 1e-4);
  float pull = uPull + uCollapse * 4.0;
  float f = pull * 0.035 / (dist * dist + 0.025);
  float m = min(f, dist * 0.985);
  vec2 dir = d / dist;
  vec2 off = dir * m + vec2(-dir.y, dir.x) * m * 0.55;
  off.x /= uAspect;
  gl_Position.xy = (ndc + off) * gl_Position.w;
  float tw = 0.72 + 0.28 * sin(uTime * (0.6 + aSeed * 2.2) + aSeed * 40.0);
  float eaten = mix(1.0, smoothstep(0.0, 0.06, dist - m), clamp(pull, 0.0, 1.0));
  vA = aBright * tw * eaten * uDim;
  vWarm = aSeed;
  gl_PointSize = aSize * uPR * (260.0 / -mv.z) * (1.0 + m * 2.0);
}`;
const STAR_FS = /* glsl */ `
varying float vA; varying float vWarm;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  a *= a;
  vec3 c = mix(vec3(0.86, 0.9, 1.0), vec3(1.0, 0.93, 0.82), vWarm);
  gl_FragColor = vec4(c, a * vA);
}`;

const BG_FS = /* glsl */ `
varying vec2 vUv; uniform float uDim; uniform float uScroll;
void main() {
  vec2 p = vUv;
  vec3 col = vec3(0.043);
  col += vec3(0.07, 0.085, 0.11) * smoothstep(0.9, 0.0, distance(p, vec2(0.85, 0.15 + uScroll)));
  col += vec3(0.05, 0.04, 0.035) * smoothstep(0.8, 0.0, distance(p, vec2(0.1, 0.9)));
  gl_FragColor = vec4(col * uDim + vec3(0.0), 1.0);
}`;

const DISK_VS = /* glsl */ `
attribute float aR; attribute float aA; attribute float aSeed; attribute float aSize; attribute float aY;
uniform float uTime, uGrow, uRad, uTilt, uFront, uCollapse, uPR;
varying float vA; varying float vHot;
void main() {
  float appear = smoothstep(aSeed, aSeed + 0.18, uGrow * 1.2);
  float r = mix(aR + (1.0 - appear) * 2.5, 1.0, uCollapse * uCollapse);
  float ang = aA + uTime * (1.6 / pow(r, 1.5)) * (1.0 + uCollapse * 5.0);
  float s = sin(ang);
  float vis = (uFront > 0.0 ? step(s, 0.0) : step(0.0, s)) * appear;
  vec2 p = vec2(cos(ang) * r, s * r * uTilt + aY * r * 0.09) * uRad;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
  float doppler = 0.55 + 0.45 * cos(ang + 0.6);
  vHot = smoothstep(3.2, 1.2, r);
  vA = vis * doppler * (0.34 + 0.56 * vHot) * (1.0 - smoothstep(0.85, 1.0, uCollapse));
  gl_PointSize = aSize * uPR * vis * (0.7 + vHot * 0.6);
}`;
const DISK_FS = /* glsl */ `
varying float vA; varying float vHot;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  vec3 c = mix(vec3(0.72, 0.7, 0.66), vec3(0.96, 0.93, 0.88), vHot);
  gl_FragColor = vec4(c, a * vA);
}`;

const HOLE_VS = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const HOLE_FS = /* glsl */ `
varying vec2 vUv; uniform float uGrow, uFade, uTilt;
void main() {
  float d = length(vUv) * 4.0;
  float inside = 1.0 - smoothstep(0.96, 1.0, d);
  float ring = exp(-pow((d - 1.07) / (0.025 + 0.012 * uGrow), 2.0)) * (0.25 + 0.75 * uGrow);
  float glow = exp(-max(d - 1.0, 0.0) * 4.0) * 0.12 * uGrow;
  vec2 q = vUv * 4.0; q.y /= 0.62;
  float arc = exp(-pow((length(q) - 1.55) / 0.07, 2.0)) * smoothstep(0.0, 0.9, vUv.y * 4.0) * 0.3 * uGrow;
  vec3 col = vec3(1.0, 0.96, 0.9) * (ring + glow + arc);
  float a = max(inside, clamp(ring + glow + arc, 0.0, 1.0));
  gl_FragColor = vec4(col * (1.0 - inside), a * uFade);
}`;

export class Space {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(DPR, 1.5));
    r.autoClear = false;
    this.hole = { x: innerWidth / 2, y: innerHeight / 2, grow: 0, pull: 0, collapse: 0, fade: 1, show: false };
    this.dim = 1;
    this.scroll = 0;
    this.active = true;

    // background haze
    this.bgScene = new THREE.Scene();
    this.bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.bgMat = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: BG_FS, uniforms: { uDim: { value: 1 }, uScroll: { value: 0 } }, depthWrite: false,
    });
    this.bgScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bgMat));

    // stars
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.1, 2000);
    const N = isTouch ? 4200 : 9000;
    const pos = new Float32Array(N * 3), size = new Float32Array(N), seed = new Float32Array(N), bright = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const z = -40 - Math.random() * 900;
      const spread = -z * 1.25;
      pos[i * 3] = (Math.random() - 0.5) * spread * 2.2;
      pos[i * 3 + 1] = (Math.random() - 0.5) * spread * 3.2;
      pos[i * 3 + 2] = z;
      const big = Math.random() < 0.035;
      size[i] = big ? 2.6 + Math.random() * 3.2 : 0.9 + Math.random() * 1.5;
      seed[i] = Math.random();
      bright[i] = big ? 0.95 : 0.25 + Math.random() * 0.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aBright', new THREE.BufferAttribute(bright, 1));
    this.starU = {
      uTime: { value: 0 }, uPR: { value: r.getPixelRatio() }, uPull: { value: 0 }, uAspect: { value: 1 },
      uHole: { value: new THREE.Vector2(0, 0) }, uDim: { value: 1 }, uCollapse: { value: 0 },
    };
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({
      vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: this.starU,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);

    // black hole overlay (pixel-space ortho)
    this.bhScene = new THREE.Scene();
    this.bhCam = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
    this.bh = new THREE.Group();
    this.bhScene.add(this.bh);
    const D = isTouch ? 5000 : 11000;
    const aR = new Float32Array(D), aA = new Float32Array(D), aS = new Float32Array(D), aZ = new Float32Array(D), aY = new Float32Array(D);
    for (let i = 0; i < D; i++) {
      const t = Math.random();
      aR[i] = 1.3 + Math.pow(t, 1.1) * 3.9;
      aA[i] = Math.random() * Math.PI * 2;
      aS[i] = Math.random();
      aZ[i] = 0.7 + Math.random() * 1.5;
      aY[i] = (Math.random() - 0.5) * 2;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(D * 3), 3));
    dg.setAttribute('aR', new THREE.BufferAttribute(aR, 1));
    dg.setAttribute('aA', new THREE.BufferAttribute(aA, 1));
    dg.setAttribute('aSeed', new THREE.BufferAttribute(aS, 1));
    dg.setAttribute('aSize', new THREE.BufferAttribute(aZ, 1));
    dg.setAttribute('aY', new THREE.BufferAttribute(aY, 1));
    this.diskU = {
      uTime: { value: 0 }, uGrow: { value: 0 }, uRad: { value: 20 }, uTilt: { value: 0.32 }, uFront: { value: -1 },
      uCollapse: { value: 0 }, uPR: { value: r.getPixelRatio() },
    };
    const mk = (front, order) => {
      const m = new THREE.ShaderMaterial({
        vertexShader: DISK_VS, fragmentShader: DISK_FS, transparent: true, depthWrite: false, depthTest: false,
        blending: THREE.AdditiveBlending,
        uniforms: { ...this.diskU, uFront: { value: front } },
      });
      const p = new THREE.Points(dg, m);
      p.frustumCulled = false;
      p.renderOrder = order;
      return p;
    };
    this.diskBack = mk(-1, 0);
    this.diskFront = mk(1, 2);
    this.holeU = { uGrow: { value: 0 }, uFade: { value: 1 }, uTilt: { value: 0.32 } };
    this.holeMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: HOLE_VS, fragmentShader: HOLE_FS, uniforms: this.holeU, transparent: true, depthTest: false, depthWrite: false,
    }));
    this.holeMesh.renderOrder = 1;
    this.bh.add(this.diskBack, this.holeMesh, this.diskFront);

    this.mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    addEventListener('pointermove', (e) => {
      this.mouse.x = e.clientX / innerWidth - 0.5;
      this.mouse.y = e.clientY / innerHeight - 0.5;
    }, { passive: true });
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.bhCam.right = w;
    this.bhCam.bottom = -h;
    this.bhCam.updateProjectionMatrix();
    this.starU.uAspect.value = w / h;
    this.w = w;
    this.h = h;
  }

  frame(t, dt) {
    if (!this.active) return;
    const m = this.mouse;
    m.sx += (m.x - m.sx) * Math.min(1, dt * 2);
    m.sy += (m.y - m.sy) * Math.min(1, dt * 2);
    this.cam.position.x = m.sx * 14;
    this.cam.position.y = -m.sy * 10 - this.scroll * 0.06;
    this.cam.rotation.z = t * 0.004;
    this.starU.uTime.value = t;
    this.starU.uDim.value = this.dim;
    this.bgMat.uniforms.uDim.value = this.dim;
    this.bgMat.uniforms.uScroll.value = (this.scroll / Math.max(1, this.h)) * 0.02;

    const H = this.hole;
    this.starU.uHole.value.set((H.x / this.w) * 2 - 1, -((H.y / this.h) * 2 - 1));
    this.starU.uPull.value = H.show ? H.pull : 0;
    this.starU.uCollapse.value = H.show ? H.collapse : 0;

    const r = this.renderer;
    r.clear();
    r.render(this.bgScene, this.bgCam);
    r.render(this.scene, this.cam);
    if (H.show) {
      const rad = 7 + H.grow * 15 - H.collapse * 18;
      this.bh.position.set(H.x, -H.y, 0);
      this.holeMesh.scale.setScalar(Math.max(2, rad) * 8);
      this.diskU.uTime.value = t;
      this.diskU.uGrow.value = H.grow;
      this.diskU.uRad.value = Math.max(2, 7 + H.grow * 15);
      this.diskU.uCollapse.value = H.collapse;
      this.holeU.uGrow.value = H.grow;
      this.holeU.uFade.value = H.fade;
      r.render(this.bhScene, this.bhCam);
    }
  }
}
