import { useEffect, useRef } from 'react'
import { useTheme, palette } from '../lib/theme'
import { useIsMobile, useReducedMotion } from '../lib/hooks'

interface Star {
  x: number
  y: number
  z: number
  r: number
  tw: number
  ph: number
}

/** Fixed full-viewport starfield. Three parallax depths, twinkle, pointer + scroll parallax. */
export default function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)
  const { theme } = useTheme()
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const themeRef = useRef(theme)
  themeRef.current = theme

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    let w = 0
    let h = 0
    let dpr = 1
    let stars: Star[] = []
    const ptr = { x: 0, y: 0, tx: 0, ty: 0 }
    let raf = 0

    const build = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      const density = mobile ? 1 / 5200 : 1 / 3400
      const n = Math.min(900, Math.round(w * h * density))
      stars = Array.from({ length: n }, () => {
        const z = Math.random()
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          z,
          r: 0.35 + z * z * 1.5 + (Math.random() < 0.04 ? 0.9 : 0),
          tw: 0.4 + Math.random() * 1.8,
          ph: Math.random() * 6.28,
        }
      })
    }
    build()

    const onMove = (e: PointerEvent) => {
      ptr.tx = (e.clientX / w - 0.5) * 2
      ptr.ty = (e.clientY / h - 0.5) * 2
    }
    window.addEventListener('resize', build)
    window.addEventListener('pointermove', onMove, { passive: true })

    const draw = (t: number, still: boolean) => {
      ptr.x += (ptr.tx - ptr.x) * 0.04
      ptr.y += (ptr.ty - ptr.y) * 0.04
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      const rgb = palette[themeRef.current].star
      const light = themeRef.current === 'light'
      const sy = window.scrollY
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i]
        const par = 4 + s.z * 26
        let x = s.x + ptr.x * par * -0.6
        let y = s.y - ((sy * (0.015 + s.z * 0.05)) % h) + ptr.y * par * -0.6
        y = ((y % h) + h) % h
        x = ((x % w) + w) % w
        const a = still ? 0.55 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.tw + s.ph))
        ctx.fillStyle = `rgba(${rgb},${(light ? 0.55 : 0.85) * a * (0.35 + s.z * 0.65)})`
        const r = s.r
        ctx.fillRect(x - r / 2, y - r / 2, r, r)
      }
    }

    if (reduced) {
      draw(0, true)
      const redraw = () => draw(0, true)
      window.addEventListener('resize', redraw)
      return () => {
        window.removeEventListener('resize', build)
        window.removeEventListener('resize', redraw)
        window.removeEventListener('pointermove', onMove)
      }
    }

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (document.hidden) return
      draw(now / 1000, false)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', build)
      window.removeEventListener('pointermove', onMove)
    }
  }, [reduced, mobile])

  return <canvas ref={ref} className="starfield" aria-hidden="true" />
}
