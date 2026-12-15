import { useEffect, useRef, useState } from 'react'
import { geoGraticule, geoOrthographic, geoPath, geoCentroid, geoEquirectangular } from 'd3-geo'
import { feature, mesh, merge } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import countriesTopo from 'world-atlas/countries-50m.json'
import { place } from '../config/profile'
import { useClock } from '../lib/clock'
import { useIsMobile, useRaf, useReducedMotion, useVisible, fitCanvas, clamp, lerp, smooth } from '../lib/hooks'
import { useTheme } from '../lib/theme'
import { Wordmark } from './Hero'

const R_EARTH = 6371
const ALT_START = 12681
const ALT_END = 303
const DEG = Math.PI / 180

const fmtNum = (n: number) => Math.round(n).toLocaleString('en-US')
const dms = (v: number, pos: string, neg: string) => {
  const a = Math.abs(v)
  const d = Math.floor(a)
  const m = Math.floor((a - d) * 60)
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}′${v >= 0 ? pos : neg}`
}
const wrapLon = (l: number) => ((((l + 180) % 360) + 360) % 360) - 180
const shortest = (from: number, to: number) => from + wrapLon(to - from)

interface World {
  cl: Float32Array
  sl: Float32Array
  cp: Float32Array
  sp: Float32Array
  n: number
  land: any
  borders: any
  countries: any[]
  /** geometry restricted to the Himalayan region; far cheaper to draw when zoomed in */
  regionLand: any
  regionBorders: any
}

let worldCache: World | null = null
function buildWorld(points: number): World {
  if (worldCache && worldCache.n > 0) return worldCache
  const topo = countriesTopo as unknown as Topology
  const land = feature(topo, (topo.objects as any).land)
  const countries = (feature(topo, (topo.objects as any).countries) as any).features
  const borders = mesh(topo, (topo.objects as any).countries, (a: any, b: any) => a !== b)
  const region = ['Nepal', 'India', 'China', 'Bhutan', 'Bangladesh', 'Myanmar', 'Pakistan', 'Afghanistan', 'Tajikistan', 'Kyrgyzstan', 'Sri Lanka']
  const geoms = (topo.objects as any).countries.geometries as any[]
  const inRegion = (g: any) => region.includes(g.properties?.name)
  const regionLand = merge(topo, geoms.filter(inRegion) as any)
  const regionBorders = mesh(topo, (topo.objects as any).countries, (a: any, b: any) => a !== b && inRegion(a) && inRegion(b))
  // rasterise land into an equirectangular mask, then sample a Fibonacci sphere against it
  const W = 2048
  const H = 1024
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const proj = geoEquirectangular().scale(W / (2 * Math.PI)).translate([W / 2, H / 2])
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  geoPath(proj, ctx)(land as any)
  ctx.fill()
  const data = ctx.getImageData(0, 0, W, H).data
  const cl: number[] = []
  const sl: number[] = []
  const cp: number[] = []
  const sp: number[] = []
  const g = Math.PI * (3 - Math.sqrt(5))
  for (let i = 0; i < points; i++) {
    const z = 1 - (2 * (i + 0.5)) / points
    const lat = Math.asin(z)
    const lon = wrapLon((i * g) / DEG)
    const px = Math.min(W - 1, Math.floor(((lon + 180) / 360) * W))
    const py = Math.min(H - 1, Math.floor(((90 - lat / DEG) / 180) * H))
    if (data[(py * W + px) * 4 + 3] > 128) {
      cl.push(Math.cos(lon * DEG))
      sl.push(Math.sin(lon * DEG))
      cp.push(Math.cos(lat))
      sp.push(Math.sin(lat))
    }
  }
  c.width = c.height = 0
  worldCache = {
    cl: Float32Array.from(cl),
    sl: Float32Array.from(sl),
    cp: Float32Array.from(cp),
    sp: Float32Array.from(sp),
    n: cl.length,
    land,
    borders,
    countries,
    regionLand,
    regionBorders,
  }
  return worldCache
}

export default function Earth() {
  const secRef = useRef<HTMLElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const altRef = useRef<HTMLSpanElement>(null)
  const coordRef = useRef<HTMLSpanElement>(null)
  const scaleRef = useRef<HTMLDivElement>(null)
  const scaleLabel = useRef<HTMLSpanElement>(null)
  const infoRef = useRef<HTMLDivElement>(null)
  const hudRef = useRef<HTMLDivElement>(null)
  const dragHint = useRef<HTMLDivElement>(null)
  const stickRef = useRef<HTMLDivElement>(null)
  const visible = useVisible(stickRef, '0px')
  const vecCache = useRef<{ canvas: HTMLCanvasElement | null; key: string }>({ canvas: null, key: '' })
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const { theme } = useTheme()
  const themeRef = useRef(theme)
  themeRef.current = theme
  const time = useClock(place.timeZone)
  const [ready, setReady] = useState(false)
  const world = useRef<World | null>(null)

  const st = useRef({
    spin: place.lon - 150,
    offX: 0, // drag offset (deg lon)
    offY: 0,
    velX: 0,
    velY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    panLon: 0,
    panLat: 0,
    z: 0,
    lastText: 0,
    inside: false,
  })

  useEffect(() => {
    // build the dotted-land point cloud off the critical path
    const id = window.setTimeout(() => {
      world.current = buildWorld(mobile ? 34000 : 64000)
      setReady(true)
    }, 30)
    return () => window.clearTimeout(id)
  }, [mobile])

  // Pointer drag: rotate globe / pan map
  useEffect(() => {
    const c = canvasRef.current!
    const s = st.current
    const down = (e: PointerEvent) => {
      s.dragging = true
      s.lastX = e.clientX
      s.lastY = e.clientY
      s.velX = s.velY = 0
      c.setPointerCapture(e.pointerId)
      c.classList.add('grabbing')
    }
    const move = (e: PointerEvent) => {
      if (!s.dragging) return
      const dx = e.clientX - s.lastX
      const dy = e.clientY - s.lastY
      s.lastX = e.clientX
      s.lastY = e.clientY
      const R = (s as any).R || 300
      const k = (1 / (R * Math.max(0.2, Math.cos(place.lat * DEG)))) / DEG
      if (s.z < 0.8) {
        s.offX -= dx * k * 0.9
        s.offY += dy * k * 0.9
        s.velX = -dx * k * 0.9
        s.velY = dy * k * 0.9
      } else {
        s.panLon -= dx * k
        s.panLat += dy * (1 / R / DEG)
      }
    }
    const up = (e: PointerEvent) => {
      s.dragging = false
      c.classList.remove('grabbing')
      try {
        c.releasePointerCapture(e.pointerId)
      } catch {
        /* not captured */
      }
    }
    c.addEventListener('pointerdown', down)
    c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up)
    c.addEventListener('pointercancel', up)
    return () => {
      c.removeEventListener('pointerdown', down)
      c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up)
      c.removeEventListener('pointercancel', up)
    }
  }, [])

  useRaf((dt, now) => {
    const sec = trackRef.current
    const canvas = canvasRef.current
    const wd = world.current
    if (!sec || !canvas || !wd) return
    const s = st.current
    const rect = sec.getBoundingClientRect()
    const p = clamp(-rect.top / Math.max(1, rect.height - window.innerHeight))
    const z = smooth(0.22, 0.88, p)
    s.z = z
    const { w, h, dpr } = fitCanvas(canvas, 1.75)
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const light = themeRef.current === 'light'
    const ink = light ? '12,12,18' : '255,255,255'

    // ---- view parameters -----------------------------------------------------------------
    if (!s.dragging) {
      s.offX += s.velX
      s.offY += s.velY
      s.velX *= Math.pow(0.04, dt)
      s.velY *= Math.pow(0.04, dt)
      if (z > 0.8) {
        s.panLon *= Math.pow(0.9999, dt)
      }
    }
    if (!reduced && !s.dragging && z < 0.35) s.spin += dt * 5.5 * (1 - z / 0.35)
    const wCenter = smooth(0.12, 0.6, p)
    // drag offsets relax as we lock onto Nepal
    if (z > 0.2 && !s.dragging) {
      s.offX *= Math.pow(0.2, dt * (0.3 + z * 2))
      s.offY *= Math.pow(0.2, dt * (0.3 + z * 2))
    }
    const idleLat = 18
    const baseLon = s.spin + s.offX
    const lam0 = lerp(baseLon, shortest(baseLon, place.lon) + s.panLon, wCenter)
    const phi0 = clamp(lerp(idleLat + s.offY, place.lat + s.panLat, wCenter), -85, 85)
    const R0 = Math.min(w, h) * (mobile ? 0.36 : 0.34)
    const Zmax = 26
    const R = R0 * Math.exp(Math.log(Zmax) * z)
    ;(s as any).R = R
    const cx = lerp(w * (mobile ? 0.5 : 0.47), w * 0.5, z)
    const cy = lerp(h * (mobile ? 0.46 : 0.5), h * 0.5, z)

    // ---- globe body -----------------------------------------------------------------------
    const bodyA = 1 - smooth(0.35, 0.7, z)
    if (bodyA > 0.01) {
      const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R)
      g.addColorStop(0, light ? 'rgba(255,255,255,0.55)' : 'rgba(30,30,38,0.55)')
      g.addColorStop(1, light ? 'rgba(210,207,198,0.35)' : 'rgba(4,4,6,0.85)')
      ctx.globalAlpha = bodyA
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, R, 0, Math.PI * 2)
      ctx.fill()
      // atmosphere rim
      const rim = ctx.createRadialGradient(cx, cy, R * 0.94, cx, cy, R * 1.06)
      rim.addColorStop(0, `rgba(${ink},0)`)
      rim.addColorStop(0.55, `rgba(${ink},0.16)`)
      rim.addColorStop(1, `rgba(${ink},0)`)
      ctx.fillStyle = rim
      ctx.beginPath()
      ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = 1
    }

    // ---- dotted land ----------------------------------------------------------------------
    const dotsA = 1 - smooth(0.2, 0.5, z)
    const l0 = lam0 * DEG
    const cl0 = Math.cos(l0)
    const sl0 = Math.sin(l0)
    const cp0 = Math.cos(phi0 * DEG)
    const sp0 = Math.sin(phi0 * DEG)
    // is Kathmandu on the hemisphere facing us? (d3 does not clip single points)
    const pl = place.lat * DEG
    const markerVisible = sp0 * Math.sin(pl) + cp0 * Math.cos(pl) * Math.cos((place.lon - lam0) * DEG) > 0.04
    if (dotsA > 0.01) {
      const size = Math.max(1.15, R / 230)
      for (let band = 0; band < 3; band++) {
        const a = [0.28, 0.55, 0.95][band] * dotsA
        ctx.fillStyle = `rgba(${ink},${a})`
        const lo = [0.0, 0.18, 0.5][band]
        const hi = [0.18, 0.5, 1.01][band]
        for (let i = 0; i < wd.n; i++) {
          const cd = wd.cl[i] * cl0 + wd.sl[i] * sl0 // cos(dλ)
          const sd = wd.sl[i] * cl0 - wd.cl[i] * sl0 // sin(dλ)
          const depth = sp0 * wd.sp[i] + cp0 * wd.cp[i] * cd
          if (depth <= lo || depth > hi) continue
          const x = wd.cp[i] * sd
          const y = cp0 * wd.sp[i] - sp0 * wd.cp[i] * cd
          const sx = cx + R * x
          const sy = cy - R * y
          if (sx < -4 || sx > w + 4 || sy < -4 || sy > h + 4) continue
          ctx.fillRect(sx, sy, size, size)
        }
      }
    }

    // ---- vector layers (graticule, borders, coastline) — cached; redrawn only when the view changes ----
    const vecA = smooth(0.12, 0.5, z)
    // marker visibility / hemisphere helpers are drawn each frame (cheap); the heavy paths are cached
    if (vecA > 0.01) {
      const key = [lam0.toFixed(3), phi0.toFixed(3), R.toFixed(1), w, h, dpr, themeRef.current, vecA.toFixed(2), z > 0.45 ? smooth(0.45, 0.8, z).toFixed(2) : 0, z > 0.7 ? 1 : 0, s.panLon.toFixed(3), s.panLat.toFixed(3)].join('|')
      const cache = vecCache.current
      if (cache.key !== key) {
        if (!cache.canvas) cache.canvas = document.createElement('canvas')
        const oc = cache.canvas
        oc.width = canvas.width
        oc.height = canvas.height
        const vctx = oc.getContext('2d')!
        vctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        const zoomed = R > 1500
        const proj = geoOrthographic().rotate([-lam0, -phi0]).scale(R).translate([cx, cy]).clipAngle(90).precision(zoomed ? 2.5 : 0.7)
        if (R > 600) proj.clipExtent([[-20, -20], [w + 20, h + 20]])
        const path = geoPath(proj, vctx)
        vctx.lineWidth = 1
        vctx.strokeStyle = `rgba(${ink},${0.1 * vecA})`
        vctx.beginPath()
        path(geoGraticule().step([z > 0.55 ? 5 : 15, z > 0.55 ? 5 : 15])())
        vctx.stroke()
        if (z > 0.7) {
          vctx.strokeStyle = `rgba(${ink},${0.07 * smooth(0.7, 0.95, z)})`
          vctx.beginPath()
          path(geoGraticule().extent([[place.lon - 14 + s.panLon, Math.max(-85, place.lat - 10 + s.panLat)], [place.lon + 14 + s.panLon, Math.min(85, place.lat + 10 + s.panLat)]]).step([1, 1])())
          vctx.stroke()
        }
        vctx.strokeStyle = `rgba(${ink},${0.42 * vecA})`
        vctx.lineWidth = 1.1
        vctx.beginPath()
        path(zoomed ? wd.regionLand : wd.land)
        vctx.stroke()
        vctx.strokeStyle = `rgba(${ink},${0.3 * vecA})`
        vctx.lineWidth = 0.9
        vctx.setLineDash([5, 4])
        vctx.beginPath()
        path(zoomed ? wd.regionBorders : wd.borders)
        vctx.stroke()
        vctx.setLineDash([])
        if (z > 0.45) {
          const nep = wd.countries.find((f: any) => f.properties.name === 'Nepal')
          if (nep) {
            vctx.strokeStyle = `rgba(${ink},${0.85 * smooth(0.45, 0.8, z)})`
            vctx.lineWidth = 1.5
            vctx.beginPath()
            path(nep)
            vctx.stroke()
          }
        }
        if (z > 0.72) {
          const la = smooth(0.72, 0.92, z)
          vctx.font = '500 11px "JetBrains Mono", monospace'
          vctx.textAlign = 'center'
          vctx.fillStyle = `rgba(${ink},${0.55 * la})`
          for (const f of wd.countries) {
            const nm: string = f.properties.name
            if (!['Nepal', 'India', 'China', 'Bhutan', 'Bangladesh', 'Myanmar', 'Pakistan'].includes(nm)) continue
            const c = nm === 'India' ? [80.5, 24.5] : nm === 'China' ? [86, 32.2] : geoCentroid(f)
            const pt = proj(c as [number, number])
            if (!pt) continue
            if (pt[0] < 30 || pt[0] > w - 30 || pt[1] < 30 || pt[1] > h - 30) continue
            vctx.fillText(nm.toLowerCase().split('').join(nm === 'Nepal' ? ' ' : ''), pt[0], pt[1])
          }
        }
        cache.key = key
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(cache.canvas!, 0, 0)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const proj = geoOrthographic().rotate([-lam0, -phi0]).scale(R).translate([cx, cy]).clipAngle(90)
      // marker
      const mp = proj([place.lon, place.lat])
      if (mp && markerVisible) drawMarker(ctx, mp[0], mp[1], now, ink, 1)
      // HUD figures
      if (now - s.lastText > 0.1) {
        s.lastText = now
        const alt = ALT_START * Math.pow(ALT_END / ALT_START, z)
        if (altRef.current) altRef.current.textContent = `${fmtNum(alt)} km`
        const kmPerPx = R_EARTH / R
        const denom = Math.round((kmPerPx * 1e6) / 0.2646 / 1000) * 1000
        const pxs = [1, 2, 5].flatMap((m) => [10, 100, 1000, 10000].map((b) => m * b)).sort((a, b) => a - b)
        const nice = pxs.find((km) => km / kmPerPx >= 60) ?? 1000
        if (scaleRef.current) scaleRef.current.style.width = `${nice / kmPerPx}px`
        if (scaleLabel.current) scaleLabel.current.textContent = `1:${denom.toLocaleString('en-US')} · ${fmtNum(nice)} km`
        if (coordRef.current) coordRef.current.textContent = `${dms(phi0, 'n', 's')} ${dms(wrapLon(lam0), 'e', 'w')}`
      }
    } else {
      const proj = geoOrthographic().rotate([-lam0, -phi0]).scale(R).translate([cx, cy]).clipAngle(90)
      const mp = proj([place.lon, place.lat])
      if (mp && markerVisible) drawMarker(ctx, mp[0], mp[1], now, ink, 1)
      if (now - s.lastText > 0.1) {
        s.lastText = now
        if (altRef.current) altRef.current.textContent = `${fmtNum(ALT_START)} km`
      }
    }

    // ---- DOM fades (cheap style writes) --------------------------------------------------
    if (infoRef.current) {
      const o = 1 - smooth(0.12, 0.34, p)
      infoRef.current.style.opacity = String(o)
      infoRef.current.style.transform = `translateY(${(1 - o) * -16}px)`
      infoRef.current.style.pointerEvents = o < 0.3 ? 'none' : ''
    }
    if (hudRef.current) hudRef.current.style.opacity = String(smooth(0.5, 0.8, z))
    if (dragHint.current) dragHint.current.style.opacity = String(smooth(0.7, 0.9, z))
  }, visible && ready)

  return (
    <section id="earth" ref={secRef} className="earth" data-section>
      <div className="earth-now">
        <Wordmark text="now." className="now-mark" grain />
      </div>
      <div ref={trackRef} className="earth-track">
      <div ref={stickRef} className="earth-stick">
        <canvas ref={canvasRef} className="earth-canvas" data-cursor="drag" aria-label={`interactive globe centred on ${place.city}, ${place.country}`} />
        <div className="earth-alt">
          <small>altitude</small>
          <span ref={altRef}>12,681 km</span>
        </div>
        <div ref={infoRef} className="earth-info">
          <div className="here">
            <small>here · {place.area}</small>
            <div className="here-time">{time}</div>
            <p>
              {place.city}, {place.country}
            </p>
            <em>local time · utc+5:45</em>
          </div>
          <dl className="loc">
            <dt>country</dt>
            <dd>{place.country}</dd>
            <dt>city</dt>
            <dd>{place.city}</dd>
            <dt>area</dt>
            <dd>{place.area}</dd>
            <dt>coordinates</dt>
            <dd>
              {place.lat.toFixed(3)}° n, {place.lon.toFixed(3)}° e
            </dd>
            <dt>time zone</dt>
            <dd>{place.timeZone.toLowerCase()}</dd>
          </dl>
        </div>
        <div ref={hudRef} className="earth-hud">
          <span ref={coordRef} className="hud-coord" />
          <div className="hud-scale">
            <div ref={scaleRef} className="bar" />
            <span ref={scaleLabel} />
          </div>
        </div>
        <div ref={dragHint} className="earth-drag" aria-hidden="true">
          drag to explore
        </div>
        {!ready && <div className="earth-loading">mapping the planet…</div>}
      </div>
      </div>
    </section>
  )
}

function drawMarker(ctx: CanvasRenderingContext2D, x: number, y: number, now: number, ink: string, a: number) {
  const pulse = (now % 2.4) / 2.4
  ctx.save()
  ctx.globalAlpha = a
  ctx.strokeStyle = `rgba(255,120,60,${0.7 * (1 - pulse)})`
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(x, y, 5 + pulse * 26, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(255,120,60,0.18)'
  ctx.beginPath()
  ctx.arc(x, y, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ff7a3c'
  ctx.beginPath()
  ctx.arc(x, y, 4, 0, Math.PI * 2)
  ctx.fill()
  // label pill
  ctx.font = '500 11px "JetBrains Mono", monospace'
  const label = `${place.label} · ${place.city}`
  const tw = ctx.measureText(label).width
  ctx.fillStyle = ink.startsWith('255') ? 'rgba(255,255,255,0.92)' : 'rgba(12,12,18,0.92)'
  const px = x + 14
  const py = y - 11
  ctx.beginPath()
  ctx.roundRect(px, py, tw + 18, 22, 11)
  ctx.fill()
  ctx.fillStyle = ink.startsWith('255') ? '#09090b' : '#f4f2ec'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, px + 9, py + 11.5)
  ctx.restore()
}
