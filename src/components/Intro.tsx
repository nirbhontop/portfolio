import { useEffect, useRef, useState } from 'react'
import type { HoleState } from './BlackHole'
import { SoundIcon } from './Icons'
import { useRaf, useReducedMotion, clamp } from '../lib/hooks'
import { tween } from '../lib/clock'

interface Props {
  hole: React.MutableRefObject<HoleState>
  webgl: boolean
  /** first press (audio must start here, inside the gesture) */
  onStart: (sound: boolean) => void
  /** hold progress 0..1 every frame */
  onProgress: (h: number) => void
  /** released early and the hole fully collapsed */
  onAbort: () => void
  onComplete: (sound: boolean) => void
  onDone: () => void
}

const HOLD_SECONDS = 2.4
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

/** "hold to enter": press and hold to feed a black hole; at 100% the page opens through it. */
export default function Intro({ hole, webgl, onStart, onProgress, onAbort, onComplete, onDone }: Props) {
  const reduced = useReducedMotion()
  const [sound, setSound] = useState(true)
  const soundRef = useRef(true)
  soundRef.current = sound
  const [phase, setPhase] = useState<'gate' | 'opening'>('gate')
  const phaseRef = useRef<'gate' | 'opening'>('gate')
  const holding = useRef(false)
  const pointer = useRef({ x: window.innerWidth / 2, y: window.innerHeight / 2, seen: false })
  const textRef = useRef<HTMLDivElement>(null)
  const dontRef = useRef<HTMLDivElement>(null)
  const started = useRef(false)
  const simple = reduced || !webgl

  useEffect(() => {
    document.documentElement.classList.add('locked')
    hole.current.active = !simple
    return () => {
      document.documentElement.classList.remove('locked')
    }
  }, [hole, simple])

  const open = async () => {
    if (phaseRef.current !== 'gate') return
    phaseRef.current = 'opening'
    setPhase('opening')
    holding.current = false
    onComplete(soundRef.current)
    const h = hole.current
    if (simple) {
      h.active = false
      window.setTimeout(onDone, 650)
      return
    }
    h.hold = 1
    await tween(0, 1.2, 2300, easeInOut, (v) => (h.reveal = v))
    h.active = false
    h.reveal = 0
    h.hold = 0
    onDone()
  }

  useEffect(() => {
    if (simple) return
    const begin = () => {
      if (started.current) return
      started.current = true
      onStart(soundRef.current)
    }
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('[data-nohold]')) return
      pointer.current = { x: e.clientX, y: e.clientY, seen: true }
      holding.current = true
      begin()
    }
    const move = (e: PointerEvent) => {
      pointer.current.x = e.clientX
      pointer.current.y = e.clientY
      pointer.current.seen = true
    }
    const up = () => (holding.current = false)
    const kd = (e: KeyboardEvent) => {
      if ((e.code === 'Space' || e.code === 'Enter') && !(e.target as HTMLElement).closest?.('[data-nohold]')) {
        e.preventDefault()
        holding.current = true
        begin()
      }
    }
    const ku = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') holding.current = false
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [simple, onStart]) // eslint-disable-line react-hooks/exhaustive-deps

  const lastT = useRef(performance.now())
  useRaf(() => {
    if (phaseRef.current !== 'gate') return
    const nowT = performance.now()
    const dt = Math.min(0.25, (nowT - lastT.current) / 1000) // real elapsed time, not the capped frame delta
    lastT.current = nowT
    const h = hole.current
    const p = pointer.current
    // the hole glides after the cursor (critically damped spring: smooth start, no overshoot) and sits
    // in the middle of the screen until the pointer has been seen
    const tx = p.seen ? p.x : window.innerWidth / 2
    const ty = p.seen ? p.y : window.innerHeight / 2
    const k = 1 - Math.exp(-dt * (holding.current ? 7 : 5.5))
    h.cx += (tx - h.cx) * k
    h.cy += (ty - h.cy) * k
    h.hold = clamp(h.hold + (holding.current ? dt / HOLD_SECONDS : -dt / 0.9))
    if (started.current) {
      onProgress(h.hold)
      if (!holding.current && h.hold <= 0) {
        started.current = false // collapsed completely: the music fades out, the next press starts afresh
        onAbort()
      }
    }
    const t = textRef.current
    const dn = dontRef.current
    if (t) t.style.opacity = String(1 - clamp(h.hold * 6))
    if (dn) {
      dn.style.opacity = String(clamp((h.hold - 0.04) * 6))
      dn.style.transform = `translate(${h.cx + 34 + h.hold * 80}px, ${h.cy + 26 + h.hold * 6}px)`
    }
    if (h.hold >= 1) void open()
  }, phase === 'gate' && !simple)

  return (
    <div className={`intro ${phase === 'opening' ? 'opening' : ''}`} data-phase={phase}>
      {simple && (
        <div className="intro-simple">
          <p>kathmandu, nepal</p>
          <button
            className="enter-btn"
            data-nohold
            onClick={() => {
              onStart(soundRef.current)
              void open()
            }}
          >
            enter
          </button>
        </div>
      )}
      <div ref={textRef} className="intro-text">
        {!simple && <span className="intro-hold">hold to enter</span>}
        <button
          className="intro-sound"
          data-nohold
          onClick={() => setSound((s) => !s)}
          aria-pressed={sound}
          aria-label={sound ? 'sound on' : 'sound off'}
        >
          <SoundIcon on={sound} /> sound {sound ? 'on' : 'off'}
        </button>
      </div>
      <div ref={dontRef} className="intro-dont" style={{ opacity: 0 }}>
        don't let go
      </div>
    </div>
  )
}
