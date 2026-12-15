import { useEffect, useRef, useState } from 'react'
import { profile } from '../config/profile'
import { useContributions } from '../lib/github'
import { useRaf, useReducedMotion, useVisible, fitCanvas, clamp } from '../lib/hooks'
import { useTheme } from '../lib/theme'
import { GithubIcon, ArrowUpRight } from './Icons'

const USER = 'nirbhontop'

export default function GithubSection() {
  const ref = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const visible = useVisible(ref, '200px')
  const { data, error } = useContributions(USER, visible)
  const reduced = useReducedMotion()
  const { theme } = useTheme()
  const themeRef = useRef(theme)
  themeRef.current = theme
  const view = useRef({ yaw: -0.3, pitch: 0.92, ty: -0.3, tp: 0.92, drag: false, lx: 0, ly: 0, mx: -1, my: -1, dirty: true, grow: 0 })
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null)
  const cells = useRef<{ sx: number; sy: number; col: number; row: number; i: number }[]>([])

  useEffect(() => {
    view.current.dirty = true
    view.current.grow = reduced ? 1 : 0
  }, [data, theme, reduced])

  useEffect(() => {
    const c = canvasRef.current!
    const v = view.current
    const down = (e: PointerEvent) => {
      v.drag = true
      v.lx = e.clientX
      v.ly = e.clientY
      c.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      v.mx = e.clientX - r.left
      v.my = e.clientY - r.top
      if (v.drag) {
        v.ty = clamp(v.ty + (e.clientX - v.lx) * 0.004, -1.2, 0.2)
        v.tp = clamp(v.tp - (e.clientY - v.ly) * 0.004, 0.45, 1.25)
        v.lx = e.clientX
        v.ly = e.clientY
      }
      v.dirty = true
    }
    const up = (e: PointerEvent) => {
      v.drag = false
      try {
        c.releasePointerCapture(e.pointerId)
      } catch {
        /* noop */
      }
    }
    const leave = () => {
      v.mx = v.my = -1
      setTip(null)
    }
    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    c.addEventListener('pointerleave', leave)
    return () => {
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
      c.removeEventListener('pointerleave', leave)
    }
  }, [])

  useRaf((dt) => {
    const c = canvasRef.current
    const d = data
    if (!c || !d) return
    const v = view.current
    if (v.grow < 1) {
      v.grow = Math.min(1, v.grow + dt / 1.6)
      v.dirty = true
    }
    const dy = v.ty - v.yaw
    const dp = v.tp - v.pitch
    if (Math.abs(dy) > 0.0005 || Math.abs(dp) > 0.0005) {
      v.yaw += dy * Math.min(1, dt * 8)
      v.pitch += dp * Math.min(1, dt * 8)
      v.dirty = true
    }
    if (!v.dirty) return
    v.dirty = false

    const { w, h, dpr } = fitCanvas(c, 1.75)
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const light = themeRef.current === 'light'
    const ink = light ? [12, 12, 18] : [255, 255, 255]

    const days = d.days
    const startDow = new Date(days[0].date + 'T00:00:00Z').getUTCDay()
    const cols = Math.ceil((days.length + startDow) / 7)
    const cy = Math.cos(v.yaw)
    const sy = Math.sin(v.yaw)
    const cell = (w * 0.84) / (cols * Math.abs(cy) + 7 * Math.abs(sy))
    const sp = Math.sin(v.pitch)
    const cp = Math.cos(v.pitch)
    const max = Math.max(1, ...days.map((x) => x.count))
    const proj = (gx: number, gy: number, gz: number) => {
      const X = gx * cy - gy * sy
      const Y = gx * sy + gy * cy
      return [w / 2 + X * cell, h * 0.5 + (Y * sp - gz * cp) * cell, Y] as const
    }
    const order: { i: number; col: number; row: number; depth: number }[] = []
    days.forEach((_, i) => {
      const k = i + startDow
      const col = Math.floor(k / 7)
      const row = k % 7
      const [, , depth] = proj(col - cols / 2, row - 3, 0)
      order.push({ i, col, row, depth })
    })
    order.sort((a, b) => b.depth - a.depth)
    cells.current = []
    const rgba = (a: number) => `rgba(${ink[0]},${ink[1]},${ink[2]},${a})`
    for (const o of order) {
      const day = days[o.i]
      const gx = o.col - cols / 2
      const gy = o.row - 3
      const bar = day.count === 0 ? 0.06 : 0.25 + Math.sqrt(day.count / max) * 3.4
      const ht = bar * (v.grow < 1 ? Math.min(1, Math.max(0, v.grow * 1.6 - (o.col / cols) * 0.6)) : 1)
      const s = 0.86
      const x0 = gx + (1 - s) / 2
      const y0 = gy + (1 - s) / 2
      const p = [proj(x0, y0, ht), proj(x0 + s, y0, ht), proj(x0 + s, y0 + s, ht), proj(x0, y0 + s, ht)]
      const b = [proj(x0, y0, 0), proj(x0 + s, y0, 0), proj(x0 + s, y0 + s, 0), proj(x0, y0 + s, 0)]
      const lvl = day.count === 0 ? 0 : 0.35 + day.level * 0.16
      const hover = v.mx >= 0 && Math.hypot(v.mx - (p[0][0] + p[2][0]) / 2, v.my - (p[0][1] + p[2][1]) / 2) < cell * 0.5
      const top = day.count === 0 ? 0.05 : Math.min(1, lvl + (hover ? 0.2 : 0))
      // side faces (visible ones)
      const faces: [number, number, number][] = [
        [0, 1, 0.55],
        [1, 2, 0.75],
        [2, 3, 0.45],
        [3, 0, 0.65],
      ]
      if (ht > 0.1) {
        for (const [a, bb, sh] of faces) {
          const nx = (p[bb][0] - p[a][0]) * (b[a][1] - p[a][1]) - (p[bb][1] - p[a][1]) * (b[a][0] - p[a][0])
          if (nx > 0) continue
          ctx.fillStyle = rgba(top * sh * 0.8)
          ctx.beginPath()
          ctx.moveTo(p[a][0], p[a][1])
          ctx.lineTo(p[bb][0], p[bb][1])
          ctx.lineTo(b[bb][0], b[bb][1])
          ctx.lineTo(b[a][0], b[a][1])
          ctx.closePath()
          ctx.fill()
        }
      }
      ctx.fillStyle = rgba(top)
      ctx.beginPath()
      ctx.moveTo(p[0][0], p[0][1])
      for (let k = 1; k < 4; k++) ctx.lineTo(p[k][0], p[k][1])
      ctx.closePath()
      ctx.fill()
      if (hover) {
        const mid = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2]
        const dt = new Date(day.date + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
        cells.current.push({ sx: mid[0], sy: mid[1], col: day.count, row: 0, i: o.i })
        setTip({ x: mid[0], y: mid[1], text: `${day.count} contribution${day.count === 1 ? '' : 's'} · ${dt.toLowerCase()}` })
      }
    }
    if (v.mx >= 0 && cells.current.length === 0) setTip(null)
  }, visible && !!data)

  return (
    <section id="github" ref={ref} className="github" data-section>
      <div className="sec-label">
        <GithubIcon /> github
      </div>
      <a className="gh-user" href={profile.links.github} target="_blank" rel="noreferrer" data-cursor="open">
        {USER} <ArrowUpRight />
      </a>
      <div className="gh-count">
        <h2>{data ? data.total.toLocaleString('en-US') : error ? '—' : '···'}</h2>
        <span>{error ? 'contribution data is unavailable right now' : 'contributions in the last year'}</span>
      </div>
      <div className="gh-stage">
        <canvas ref={canvasRef} className="gh-canvas" data-cursor="drag" aria-label="isometric contribution graph for the last year" />
        {tip && (
          <div className="gh-tip" style={{ transform: `translate(${tip.x}px, ${tip.y - 40}px)` }}>
            {tip.text}
          </div>
        )}
      </div>
      <p className="hint">scroll into the work</p>
    </section>
  )
}
