import { useEffect, useRef } from 'react'
import { useFinePointer, useReducedMotion } from '../lib/hooks'

/** Dot cursor with a comet tail and context labels via `data-cursor="drag|open|…"`. */
export default function Cursor() {
  const fine = useFinePointer()
  const reduced = useReducedMotion()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!fine) return
    document.documentElement.classList.add('has-cursor')
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    const label = labelRef.current!
    let w = 0
    let h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const size = () => {
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
    }
    size()
    window.addEventListener('resize', size)

    const trail: { x: number; y: number }[] = []
    const mouse = { x: -100, y: -100, seen: false }
    const dot = { x: -100, y: -100 }
    let down = false
    let raf = 0
    let curLabel = ''
    let hot = false
    let big = 0

    const onMove = (e: PointerEvent) => {
      mouse.x = e.clientX
      mouse.y = e.clientY
      if (!mouse.seen) {
        mouse.seen = true
        dot.x = e.clientX
        dot.y = e.clientY
      }
      const el = (e.target as Element | null)?.closest?.('[data-cursor], a, button, [role="button"], input, [data-hot]') as HTMLElement | null
      const l = el?.dataset?.cursor ?? ''
      hot = !!el
      if (l !== curLabel) {
        curLabel = l
        label.textContent = l
        label.style.opacity = l ? '1' : '0'
      }
    }
    const onDown = () => (down = true)
    const onUp = () => (down = false)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('pointerup', onUp)

    const frame = () => {
      raf = requestAnimationFrame(frame)
      if (document.hidden) return
      dot.x += (mouse.x - dot.x) * (reduced ? 1 : 0.35)
      dot.y += (mouse.y - dot.y) * (reduced ? 1 : 0.35)
      big += ((hot ? 1 : 0) + (down ? 0.6 : 0) - big) * 0.2
      const last = trail[trail.length - 1]
      if (last && Math.hypot(last.x - dot.x, last.y - dot.y) > 160) trail.length = 0
      trail.push({ x: dot.x, y: dot.y })
      if (trail.length > (reduced ? 1 : 16)) trail.shift()
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      if (!mouse.seen) return
      // tail
      for (let i = 1; i < trail.length; i++) {
        const a = i / trail.length
        ctx.strokeStyle = `rgba(255,255,255,${a * 0.55})`
        ctx.lineWidth = a * 5
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y)
        ctx.lineTo(trail[i].x, trail[i].y)
        ctx.stroke()
      }
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(dot.x, dot.y, 5 + big * 4, 0, Math.PI * 2)
      ctx.fill()
      label.style.transform = `translate(${dot.x + 16}px, ${dot.y + 12}px)`
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      document.documentElement.classList.remove('has-cursor')
      window.removeEventListener('resize', size)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [fine, reduced])

  if (!fine) return null
  return (
    <>
      <canvas ref={canvasRef} className="cursor-canvas" aria-hidden="true" />
      <div ref={labelRef} className="cursor-label" aria-hidden="true" style={{ opacity: 0 }} />
    </>
  )
}
