import { fitCanvas } from './hooks'

export interface TextSpec {
  lines: string[]
  font: string
  lineHeight: number
  align?: CanvasTextAlign
  letterSpacing?: string
}

export interface PointerState {
  x: number
  y: number
  active: boolean
}

/**
 * Canvas particle field. Text is rasterised, sampled to a point cloud, and a fixed pool of particles
 * springs towards those targets. Changing the text re-targets the same particles (morph); `scatter`
 * dissolves them into a cloud; the pointer repels them.
 */
export class ParticleField {
  readonly canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private cap: number
  x: Float32Array
  y: Float32Array
  vx: Float32Array
  vy: Float32Array
  tx: Float32Array
  ty: Float32Array
  rx: Float32Array // scatter direction * radius
  ry: Float32Array
  private count = 0
  w = 0
  h = 0
  dpr = 1
  /** 0 = on the glyphs, 1 = full cloud */
  scatter = 0
  /** pointer repulsion radius in px */
  radius = 90
  /** grain shimmer in px */
  shimmer = 0.5
  size = 1.25
  maxDpr = 2
  private off = document.createElement('canvas')

  constructor(canvas: HTMLCanvasElement, cap = 12000) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d', { alpha: true })!
    this.cap = cap
    this.x = new Float32Array(cap)
    this.y = new Float32Array(cap)
    this.vx = new Float32Array(cap)
    this.vy = new Float32Array(cap)
    this.tx = new Float32Array(cap)
    this.ty = new Float32Array(cap)
    this.rx = new Float32Array(cap)
    this.ry = new Float32Array(cap)
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2
      const r = Math.sqrt(Math.random())
      this.rx[i] = Math.cos(a) * r
      this.ry[i] = Math.sin(a) * r
    }
  }

  get particles() {
    return this.count
  }

  resize() {
    const { w, h, dpr } = fitCanvas(this.canvas, this.maxDpr)
    this.w = w
    this.h = h
    this.dpr = dpr
  }

  /** Rasterise text (anchored at ax, ay = centre of block, or left edge for 'left') and retarget particles. */
  setText(spec: TextSpec, ax: number, ay: number, opts: { snap?: boolean; cloud?: number } = {}) {
    const W = Math.max(8, Math.ceil(this.w))
    const H = Math.max(8, Math.ceil(this.h))
    const off = this.off
    // rasterise at reduced scale for speed on big canvases
    const sc = 1
    off.width = W * sc
    off.height = H * sc
    const c = off.getContext('2d', { willReadFrequently: true })!
    c.clearRect(0, 0, off.width, off.height)
    c.scale(sc, sc)
    c.font = spec.font
    c.fillStyle = '#fff'
    c.textBaseline = 'middle'
    c.textAlign = spec.align ?? 'center'
    if (spec.letterSpacing) (c as any).letterSpacing = spec.letterSpacing
    const n = spec.lines.length
    const top = ay - ((n - 1) * spec.lineHeight) / 2
    spec.lines.forEach((l, i) => c.fillText(l, ax, top + i * spec.lineHeight))
    const data = c.getImageData(0, 0, off.width, off.height).data

    const sample = (gap: number) => {
      const pts: number[] = []
      for (let yy = 0; yy < H; yy += gap) {
        for (let xx = 0; xx < W; xx += gap) {
          const jx = xx + Math.random() * gap
          const jy = yy + Math.random() * gap
          const ix = Math.min(off.width - 1, Math.floor(jx * sc))
          const iy = Math.min(off.height - 1, Math.floor(jy * sc))
          if (data[(iy * off.width + ix) * 4 + 3] > 120) pts.push(jx, jy)
        }
      }
      return pts
    }
    let gap = 2.4
    let pts = sample(gap)
    if (pts.length / 2 > this.cap) {
      gap *= Math.sqrt(pts.length / 2 / this.cap) * 1.02
      pts = sample(gap)
    }
    const m = Math.min(this.cap, pts.length / 2)

    // Order targets and the active particles by x so the morph flows coherently.
    const tIdx = Array.from({ length: m }, (_, i) => i)
    tIdx.sort((a, b) => pts[a * 2] - pts[b * 2])
    const pIdx = Array.from({ length: m }, (_, i) => i)
    pIdx.sort((a, b) => this.x[a] - this.x[b])
    const cloud = opts.cloud ?? 0
    for (let k = 0; k < m; k++) {
      const p = pIdx[k]
      const t = tIdx[k]
      this.tx[p] = pts[t * 2]
      this.ty[p] = pts[t * 2 + 1]
      if (opts.snap) {
        this.x[p] = this.tx[p]
        this.y[p] = this.ty[p]
        this.vx[p] = this.vy[p] = 0
      } else if (cloud > 0) {
        this.x[p] += this.rx[p] * cloud
        this.y[p] += this.ry[p] * cloud * 0.5
      }
    }
    this.count = m
  }

  /** Move all particles instantly onto a random cloud (used before the first formation). */
  explode(amount: number, cx: number, cy: number) {
    for (let i = 0; i < this.cap; i++) {
      this.x[i] = cx + this.rx[i] * amount
      this.y[i] = cy + this.ry[i] * amount * 0.55
      this.vx[i] = this.vy[i] = 0
    }
  }

  step(dt: number, ptr: PointerState, stiffness = 55, damping = 9) {
    if (dt > 0.034) {
      this.step(dt / 2, ptr, stiffness, damping)
      dt /= 2
    }
    const n = this.count
    const sc = this.scatter
    const sr = Math.max(this.w, this.h) * 0.22
    const R = this.radius
    const R2 = R * R
    const sh = this.shimmer
    const k = stiffness
    const damp = Math.exp(-damping * dt)
    for (let i = 0; i < n; i++) {
      let hx = this.tx[i]
      let hy = this.ty[i]
      if (sc > 0.001) {
        hx += this.rx[i] * sr * sc
        hy += this.ry[i] * sr * sc * 0.6
      }
      if (sh > 0) {
        hx += (Math.random() - 0.5) * sh
        hy += (Math.random() - 0.5) * sh
      }
      let ax = (hx - this.x[i]) * k
      let ay = (hy - this.y[i]) * k
      if (ptr.active) {
        const dx = this.x[i] - ptr.x
        const dy = this.y[i] - ptr.y
        const d2 = dx * dx + dy * dy
        if (d2 < R2 && d2 > 0.01) {
          const d = Math.sqrt(d2)
          const f = (1 - d / R) * 2600
          ax += (dx / d) * f
          ay += (dy / d) * f
        }
      }
      this.vx[i] = (this.vx[i] + ax * dt) * damp
      this.vy[i] = (this.vy[i] + ay * dt) * damp
      this.x[i] += this.vx[i] * dt
      this.y[i] += this.vy[i] * dt
    }
  }

  draw(rgb: string, alpha = 1) {
    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    if (alpha <= 0.003) return
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = `rgba(${rgb},${alpha})`
    const s = this.size
    const n = this.count
    for (let i = 0; i < n; i++) ctx.fillRect(this.x[i], this.y[i], s, s)
  }

  clear() {
    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
  }

  dispose() {
    this.off.width = this.off.height = 0
    this.clear()
  }
}
