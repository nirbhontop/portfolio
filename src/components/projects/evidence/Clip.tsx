import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { prefersReducedMotion } from '../../../lib/motion'

/** Muted looping clip. Plays only while on screen, never under reduced motion, and has its own pause control. */
export function Clip({ src, poster, caption }: { src: string; poster: string; caption: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(true)
  const userPaused = useRef(prefersReducedMotion())

  useEffect(() => {
    const v = ref.current!
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !userPaused.current) v.play().catch(() => {})
      else v.pause()
    }, { threshold: 0.4 })
    io.observe(v)
    return () => io.disconnect()
  }, [])

  const toggle = () => {
    const v = ref.current!
    if (v.paused) { userPaused.current = false; v.play().catch(() => {}) }
    else { userPaused.current = true; v.pause() }
  }

  return (
    <figure className="clip">
      <div className="clip__frame" data-clip>
        <video ref={ref} src={src} poster={poster} muted loop playsInline preload="none"
          onPlay={() => setPaused(false)} onPause={() => setPaused(true)} aria-label={caption} />
        <button type="button" className="clip__btn" onClick={toggle} aria-label={paused ? 'Play clip' : 'Pause clip'}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      </div>
      <figcaption className="mono">▶ {caption}</figcaption>
    </figure>
  )
}
