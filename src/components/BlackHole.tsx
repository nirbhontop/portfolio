import { useEffect, useRef } from 'react'

/** Mutable state shared between the orchestrator (Intro / warp) and the renderers. */
export interface HoleState {
  active: boolean
  /** centre in CSS px (smoothed by the orchestrator so the hole glides after the cursor) */
  cx: number
  cy: number
  /** 0..1 – hold progress (hole grows, disk brightens, gravity strengthens, progress ring fills) */
  hold: number
  /** 0..1.2 – radius of the transparent window that reveals the page. 0 = sealed. */
  reveal: number
  light: boolean
}

export const createHole = (): HoleState => ({
  active: false,
  cx: window.innerWidth / 2,
  cy: window.innerHeight / 2,
  hold: 0,
  reveal: 0,
  light: false,
})

/** CSS-pixel scale shared by the shader and the particle layer. */
const uiScale = () => Math.min(window.innerWidth, window.innerHeight * 1.7) / 1300
/** Apparent radius of the shadow in CSS px (identical to the formula in the shader). */
export const holeRadius = (s: HoleState) => (24 + 26 * s.hold) * uiScale() * (1 + s.reveal * 2.2)

const VERT = `attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }`

/**
 * Light is traced through Schwarzschild spacetime (units: Rs = 1) by integrating the null geodesic
 *      d²x/dλ² = -1.5 · h² · x / |x|⁵ ,   h = |x × v|
 * for every pixel near the hole. A ray ends in one of three ways: it crosses the disk plane (the accretion disk,
 * seen directly and as its lensed image arching over/under the shadow), it falls below the horizon, or it escapes
 * and is shown the (lensed) star field. The disk is shaded with relativistic Doppler beaming + gravitational redshift.
 */
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec2 uC; uniform float uT; uniform float uHold; uniform float uReveal;
uniform float uScale; uniform float uLight;

const float PI = 3.14159265;
const float RIN = 3.0;
const float ROUT = 12.5;
const float CAMD = 60.0;
const float BMAX = 16.0;
const float RSTART = 22.0;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float stars(vec2 p){
  float s = 0.0;
  for(int i=0;i<3;i++){
    float cell = (34.0 + float(i)*30.0) * uScale;
    vec2 g = p / cell; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
    float h = hash(id + float(i)*17.0);
    vec2 o = (vec2(hash(id+3.1), hash(id+7.7)) - 0.5) * 0.7;
    float d = length(f - o);
    float size = 0.014 + 0.028*hash(id+9.0);
    float tw = 0.65 + 0.35*sin(uT*(0.8+h*2.5) + h*40.0);
    s += step(0.80, h) * smoothstep(size, 0.0, d) * tw * (0.55 + float(i)*0.3);
  }
  return s;
}

// black-body-ish ramp, kept slightly desaturated so it sits in the monochrome page
vec3 ramp(float t){
  vec3 c0 = vec3(0.50, 0.09, 0.03);
  vec3 c1 = vec3(1.00, 0.47, 0.15);
  vec3 c2 = vec3(1.00, 0.86, 0.64);
  vec3 c3 = vec3(0.93, 0.95, 1.00);
  vec3 c = mix(c0, c1, smoothstep(0.08, 0.50, t));
  c = mix(c, c2, smoothstep(0.45, 0.95, t));
  c = mix(c, c3, smoothstep(0.95, 1.50, t));
  return mix(vec3(dot(c, vec3(0.30, 0.59, 0.11))), c, 0.82);
}

// emission of the disk at a plane crossing; returns premultiplied rgb and opacity
vec4 diskAt(vec3 hit, vec3 v){
  float r = length(hit.xz);
  if (r < RIN || r > ROUT) return vec4(0.0);
  vec3 vd = normalize(vec3(hit.z, 0.0, -hit.x));           // orbital direction: the left side approaches us
  float beta = sqrt(0.5 / (r - 1.0));                         // circular-orbit speed (c = 1)
  float cosT = dot(vd, -v);
  float g = sqrt(1.0 - beta*beta) / (1.0 - beta*cosT) * sqrt(1.0 - 1.0/r);   // Doppler × gravitational shift
  float rad = pow(RIN / r, 2.1);
  float edgeIn = smoothstep(RIN, RIN + 0.55, r);
  float edgeOut = 1.0 - smoothstep(ROUT - 4.5, ROUT, r);
  float ph = atan(hit.z, hit.x) + uT * 3.0 * pow(r, -1.5);
  float n = 0.55 * vnoise(vec2(ph*4.0, r*3.2)) + 0.45 * vnoise(vec2(ph*13.0 + 3.0, r*7.5));
  float gr = hash(floor(vec2(ph*150.0, r*64.0)) + 11.0);
  float em = rad * pow(g, 2.7) * (0.35 + 1.15*n) * mix(0.62, 1.0, gr) * 4.6;
  float T = g * pow(RIN / r, 0.5) * 1.18;
  float a = 0.9 * edgeIn * edgeOut;
  return vec4(ramp(T) * em * a, a);
}

vec3 shade(vec2 d, float R, float el){
  float f = R * CAMD / 2.598;                                // focal length so the shadow has radius R px
  vec3 cam = CAMD * vec3(0.0, sin(el), cos(el));
  vec3 fwd = -normalize(cam);
  vec3 right = vec3(1.0, 0.0, 0.0);
  vec3 up = vec3(0.0, cos(el), -sin(el));
  vec3 dir = normalize(right*d.x + up*d.y + fwd*f);

  vec3 acc = vec3(0.0);
  float trans = 1.0;
  float captured = 0.0;
  vec3 vOut = dir;
  float b = length(cross(cam, dir));

  if (b > BMAX) {
    // weak field: straight line + analytic deflection towards the hole
    vec3 pc = cam - dir * dot(cam, dir);
    vec3 nrm = normalize(pc);
    float alpha = 2.0 / b + 2.945 / (b*b);
    vOut = normalize(dir - nrm * alpha);
  } else {
    float cd = dot(cam, dir);
    float tt = -cd - sqrt(cd*cd - CAMD*CAMD + RSTART*RSTART);
    vec3 p = cam + dir * tt;
    vec3 v = dir;
    vec3 cr = cross(p, v);
    float h2 = dot(cr, cr);
    float escaped = 0.0;
    for (int i = 0; i < 128; i++) {
      float r2 = dot(p, p);
      float r = sqrt(r2);
      float dt = 0.035 + 0.04 * r;
      vec3 a = -1.5 * h2 * p / (r2 * r2 * r);
      v = normalize(v + a * dt);
      vec3 pn = p + v * dt;
      if (p.y * pn.y < 0.0) {
        float k = p.y / (p.y - pn.y);
        vec4 dk = diskAt(mix(p, pn, k), v);
        acc += trans * dk.rgb;
        trans *= 1.0 - dk.a * 0.78;
      }
      p = pn;
      if (r < 1.0) { captured = 1.0; break; }
      if (r > RSTART && dot(p, v) > 0.0) { escaped = 1.0; break; }
    }
    if (escaped < 0.5) captured = 1.0;
    vOut = v;
  }

  float rho = length(d) / R;
  // star field seen through the lens: re-project the outgoing ray through the same camera
  float sky = 0.0;
  if (captured < 0.5) {
    float vs = dot(vOut, fwd);
    vec2 sp;
    if (vs > 0.02) sp = vec2(dot(vOut, right), dot(vOut, up)) * f / vs;
    else sp = vec2(atan(vOut.x, vOut.z), vOut.y) * 900.0 * uScale;
    float tw = uHold * 1.1 * exp(-length(d) / (R * 14.0));  // the sky is dragged around as the hole feeds
    float cs = cos(tw), sn = sin(tw);
    sp = mat2(cs, -sn, sn, cs) * sp;
    float starVis = 0.22 + 0.78 * smoothstep(0.0, 0.2, uHold);
    sky = stars(uC + sp) * starVis * trans;
  }

  float fade = 1.0 - smoothstep(0.0, 0.9, uReveal);
  float vis = mix(1.0, fade, step(0.5, rho));
  float diskGain = (0.16 + 0.84 * smoothstep(0.0, 0.3, uHold)) * vis;
  sky *= vis;

  float photon = exp(-pow((rho - 1.01) / 0.024, 2.0)) * (0.35 + 0.95 * uHold) * vis;
  vec3 dsk = 1.0 - exp(-(acc * diskGain + vec3(photon * 0.95, photon * 0.86, photon * 0.72)) * 1.35);

  vec3 bgD = vec3(0.020, 0.020, 0.024);
  vec3 bgL = vec3(0.91, 0.90, 0.875);
  vec3 colD = bgD + vec3(sky) * vec3(0.98, 0.95, 0.90) + dsk;
  float lum = dot(dsk, vec3(0.33));
  vec3 colL = bgL * (1.0 - sky * 0.9) * exp(-vec3(2.3, 2.5, 2.9) * lum * 1.6);
  vec3 col = mix(colD, colL, uLight);
  return mix(col, vec3(0.012), captured * (1.0 - clamp(photon * 1.6, 0.0, 0.6)));
}

void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 d = frag - uC;
  float r = length(d);
  float R = (24.0 + 26.0*uHold) * uScale * (1.0 + uReveal*2.2);
  float el = 0.17 + 0.035 * uHold + 0.012 * sin(uT * 0.4);

  // anti-alias the horizon edge: only pixels hugging it get extra samples
  float edge = abs(r - R);
  vec3 col = vec3(0.0);
  if (edge < 1.8 * uScale + 1.0) {
    for (int s = 0; s < 4; s++) {
      vec2 o = vec2(mod(float(s), 2.0) - 0.5, floor(float(s) * 0.5) - 0.5) * 0.9;
      col += shade(d + o, R, el);
    }
    col *= 0.25;
  } else {
    col = shade(d, R, el);
  }

  // progress ring
  float Rg = R * (5.5 + 1.2*uHold);
  float ringD = abs(r - Rg);
  float a01 = mod(atan(d.x, d.y) + 6.2831853, 6.2831853) / 6.2831853;
  float fade = 1.0 - smoothstep(0.0, 0.9, uReveal);
  float ringAA = 1.0 - smoothstep(0.6*uScale, 1.6*uScale, ringD);
  float ring = ringAA * (0.10 + 0.9*step(a01, uHold)) * smoothstep(0.0, 0.04, uHold) * fade;
  col = mix(col, mix(vec3(0.98, 0.95, 0.90), vec3(0.04, 0.04, 0.06), uLight), clamp(ring, 0.0, 1.0));

  // vignette + film grain
  vec2 uv = frag / uRes;
  float vig = smoothstep(1.1, 0.25, length(uv - 0.5));
  col *= mix(0.78, 1.0, vig);
  col += (hash(frag + fract(uT)*91.0) - 0.5) * 0.02;

  // reveal window
  float far = length(max(uC, uRes - uC)) * 1.08;
  float W = pow(uReveal, 1.6) * far;
  float e = 6.0*uScale + W*0.012;
  float inside = 1.0 - smoothstep(W - e, W + e, r);
  float rim = exp(-pow((r - W) / (e*2.4 + 8.0*uScale), 2.0)) * smoothstep(0.0, 0.06, uReveal) * (1.0 - smoothstep(1.05, 1.25, uReveal));
  float glow = exp(-pow((r - W) / (e*10.0 + 30.0*uScale), 2.0)) * 0.55 * smoothstep(0.0, 0.05, uReveal) * (1.0 - smoothstep(0.95, 1.2, uReveal));
  float bright = clamp(rim*1.1, 0.0, 1.0);
  vec3 rimCol = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.96, 0.88), bright);
  rimCol = mix(rimCol, mix(vec3(0.95,0.5,0.2), vec3(0.1,0.1,0.12), 0.7), uLight*0.6);
  vec3 outc = mix(col, rimCol, clamp(rim + glow*0.5, 0.0, 1.0));
  float alpha = max(1.0 - inside, clamp(rim + glow*0.4, 0.0, 1.0) * step(0.0001, uReveal));
  if (uReveal < 0.0001) alpha = 1.0;
  gl_FragColor = vec4(outc * alpha, alpha);
}
`

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s)
    gl.deleteShader(s)
    throw new Error('shader: ' + log)
  }
  return s
}

/* ──────────────────────────── infalling matter ──────────────────────────── */

/**
 * Matter falling into the hole. Each particle is a test mass under Newtonian gravity (softened) with a little
 * angular momentum, so it spirals inwards on an orbit instead of being pulled in a straight line. An accretion
 * drag that only acts close to the hole bleeds angular momentum, which is what turns the near-circular orbits into
 * the inspiral. Brightness rises with speed, the streak is the real displacement of the last few milliseconds, and
 * the light is redshifted/dimmed as the particle nears the horizon, so it fades out instead of popping.
 */
function useDust(canvasRef: React.RefObject<HTMLCanvasElement | null>, state: React.MutableRefObject<HoleState>) {
  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const mobile = window.innerWidth < 800
    const N = mobile ? 420 : 1100
    const px = new Float32Array(N)
    const py = new Float32Array(N)
    const vx = new Float32Array(N)
    const vy = new Float32Array(N)
    const age = new Float32Array(N)
    const sz = new Float32Array(N)
    const alive = new Uint8Array(N)
    const T = 9 // points kept per trail (sampled by distance, so the streak follows the real, curved path)
    const hx = new Float32Array(N * T)
    const hy = new Float32Array(N * T)
    const hn = new Uint8Array(N)
    let carry = 0
    let raf = 0
    let last = performance.now()
    let W = 0
    let H = 0
    let dpr = 1

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      W = window.innerWidth
      H = window.innerHeight
      canvas.width = Math.round(W * dpr)
      canvas.height = Math.round(H * dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    const mu = (hold: number, boost: number) => {
      const s = Math.min(W, H) / 900
      return 5.2e7 * s * s * s * (0.16 + 0.84 * Math.pow(hold, 1.15)) * boost
    }

    const spawn = (i: number, hold: number, boost: number) => {
      const s = state.current
      const span = Math.hypot(W, H) * 0.5
      const rs = span * (0.3 + 0.55 * Math.random())
      const th = Math.random() * Math.PI * 2
      const x = Math.cos(th)
      const y = Math.sin(th)
      px[i] = s.cx + x * rs
      py[i] = s.cy + y * rs
      const vc = Math.sqrt(mu(Math.max(hold, 0.25), boost) / rs)
      const tang = vc * (0.18 + 0.5 * Math.random()) // sub-circular → eccentric orbit that dives in
      // clockwise on screen, matching the disk (the left edge of the disk approaches)
      vx[i] = -y * tang - x * vc * 0.05
      vy[i] = x * tang - y * vc * 0.05
      age[i] = 0
      sz[i] = 0.7 + Math.random() * 1.3
      alive[i] = 1
      hn[i] = 1
      hx[i * T] = px[i]
      hy[i * T] = py[i]
    }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const s = state.current
      const realDt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (document.hidden) return
      const running = s.active
      if (!running) {
        if (canvas.style.visibility !== 'hidden') {
          canvas.style.visibility = 'hidden'
          alive.fill(0)
          carry = 0
        }
        return
      }
      if (canvas.style.visibility !== 'visible') canvas.style.visibility = 'visible'

      const R = holeRadius(s)
      const boost = 1 + Math.min(1.2, s.reveal) * 0.9
      const hold = s.hold

      // spawn (more matter the longer you hold)
      carry += realDt * (26 + 360 * Math.pow(hold, 1.1)) * (s.reveal > 0.05 ? 0.2 : 1)
      for (let i = 0; i < N && carry >= 1; i++) {
        if (!alive[i]) {
          spawn(i, hold, boost)
          carry -= 1
        }
      }
      carry = Math.min(carry, 12)

      const M = mu(hold, boost)
      const soft2 = (R * 0.55) * (R * 0.55)
      const steps = Math.max(1, Math.ceil(realDt / (1 / 100)))
      const dt = realDt / steps
      const lim = Math.hypot(W, H) * 0.75
      for (let k = 0; k < steps; k++) {
        for (let i = 0; i < N; i++) {
          if (!alive[i]) continue
          const rx = px[i] - s.cx
          const ry = py[i] - s.cy
          const r2 = rx * rx + ry * ry
          const r = Math.sqrt(r2)
          if (r < R * 1.03 || r > lim * 1.4) {
            alive[i] = 0
            continue
          }
          const inv = M / Math.pow(r2 + soft2, 1.5)
          // accretion drag, only effective close to the hole
          const drag = (0.12 + 0.95 * hold) * Math.exp(-r / (R * 11)) * 1
          vx[i] += (-rx * inv - vx[i] * drag) * dt
          vy[i] += (-ry * inv - vy[i] * drag) * dt
          px[i] += vx[i] * dt
          py[i] += vy[i] * dt
          age[i] += dt
          // record the path (newest point first) every ~2.5px travelled
          const o = i * T
          const ddx = px[i] - hx[o]
          const ddy = py[i] - hy[o]
          if (ddx * ddx + ddy * ddy > 6.25) {
            const n = Math.min(hn[i] + 1, T)
            for (let j = n - 1; j > 0; j--) {
              hx[o + j] = hx[o + j - 1]
              hy[o + j] = hy[o + j - 1]
            }
            hx[o] = px[i]
            hy[o] = py[i]
            hn[i] = n
          }
        }
      }

      // draw
      const light = s.light
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      ctx.globalCompositeOperation = light ? 'source-over' : 'lighter'
      ctx.lineCap = 'round'
      const reveal = 1 - Math.min(1, s.reveal / 0.45)
      const gate = Math.min(1, 0.25 + hold * 1.6) * reveal
      for (let i = 0; i < N; i++) {
        if (!alive[i]) continue
        const rx = px[i] - s.cx
        const ry = py[i] - s.cy
        const r = Math.sqrt(rx * rx + ry * ry)
        const sp = Math.hypot(vx[i], vy[i])
        const nr = r / R
        // dims as it nears the horizon (gravitational redshift), fades in after spawning
        const red = Math.min(1, Math.max(0, (nr - 1.03) / 1.1))
        const a = Math.min(1, age[i] / 0.6) * red * gate
        if (a < 0.01) continue
        const heat = Math.min(1, Math.max(0, 1.5 - nr * 0.22)) // 0 far … 1 close
        const base = 0.28 + 0.5 * Math.min(1, sp / 700)
        const alpha = Math.min(1, base * a * (0.8 + heat * 0.7))
        if (light) ctx.strokeStyle = `rgba(${30 + heat * 60 | 0},${24 + heat * 18 | 0},22,${alpha})`
        else ctx.strokeStyle = `rgba(255,${244 - heat * 60 | 0},${232 - heat * 110 | 0},${alpha})`
        ctx.lineWidth = sz[i] * (0.8 + heat * 0.5)
        ctx.beginPath()
        ctx.moveTo(px[i], py[i])
        const o = i * T
        for (let j = 0; j < hn[i]; j++) ctx.lineTo(hx[o + j], hy[o + j])
        ctx.stroke()
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [canvasRef, state])
}

export function BlackHoleOverlay({ state, onFail }: { state: React.MutableRefObject<HoleState>; onFail?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const dustRef = useRef<HTMLCanvasElement>(null)
  useDust(dustRef, state)

  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, powerPreference: 'high-performance' })
    if (!gl) {
      onFail?.()
      return
    }
    let prog: WebGLProgram, buf: WebGLBuffer, vs: WebGLShader, fs: WebGLShader
    try {
      vs = compile(gl, gl.VERTEX_SHADER, VERT)
      fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
    } catch (e) {
      console.error(e)
      onFail?.()
      return
    }
    prog = gl.createProgram()!
    gl.attachShader(prog, vs)
    gl.attachShader(prog, fs)
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(prog))
      onFail?.()
      return
    }
    gl.useProgram(prog)
    buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const U = (n: string) => gl.getUniformLocation(prog, n)
    const u = { res: U('uRes'), c: U('uC'), t: U('uT'), hold: U('uHold'), reveal: U('uReveal'), scale: U('uScale'), light: U('uLight') }

    let raf = 0
    let w = 0
    let h = 0
    let dpr = 1
    const resize = () => {
      // the ray tracer is per-pixel work: keep the buffer near 1x
      dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      w = Math.round(window.innerWidth * dpr)
      h = Math.round(window.innerHeight * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      gl.viewport(0, 0, w, h)
    }
    resize()
    window.addEventListener('resize', resize)

    const t0 = performance.now()
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const s = state.current
      if (!s.active || document.hidden) {
        if (canvas.style.visibility !== 'hidden') canvas.style.visibility = 'hidden'
        return
      }
      if (canvas.style.visibility !== 'visible') canvas.style.visibility = 'visible'
      gl.uniform2f(u.res, w, h)
      gl.uniform2f(u.c, s.cx * dpr, h - s.cy * dpr)
      gl.uniform1f(u.t, (performance.now() - t0) / 1000)
      gl.uniform1f(u.hold, s.hold)
      gl.uniform1f(u.reveal, s.reveal)
      gl.uniform1f(u.scale, uiScale() * dpr)
      gl.uniform1f(u.light, s.light ? 1 : 0)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    raf = requestAnimationFrame(frame)

    const lost = (e: Event) => e.preventDefault()
    canvas.addEventListener('webglcontextlost', lost)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      canvas.removeEventListener('webglcontextlost', lost)
      gl.deleteBuffer(buf)
      gl.deleteProgram(prog)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
    }
  }, [state, onFail])

  return (
    <>
      <canvas ref={ref} className="hole-canvas" aria-hidden="true" style={{ visibility: 'hidden' }} />
      <canvas ref={dustRef} className="hole-dust" aria-hidden="true" style={{ visibility: 'hidden' }} />
    </>
  )
}
