import { useLayoutEffect, useRef, useState } from 'react'
import { gsap, EASE, prefersReducedMotion, introState } from '../../lib/motion'

/** One-time loading moment: the wordmark types itself, then the curtain lifts. Session-scoped. */
export function Intro() {
  const ref = useRef<HTMLDivElement>(null)
  const [done, setDone] = useState(() => {
    const skip = prefersReducedMotion() || sessionStorage.getItem('nirbh-intro') === '1'
    introState.pending = !skip
    return skip
  })

  useLayoutEffect(() => {
    if (done || !ref.current) return
    const ctx = gsap.context(() => {
      gsap
        .timeline({
          onComplete: () => {
            sessionStorage.setItem('nirbh-intro', '1')
            introState.pending = false
            setDone(true)
          },
        })
        .fromTo('.intro__ch', { yPercent: 120 }, { yPercent: 0, duration: 0.7, ease: EASE.out, stagger: 0.05 })
        .fromTo('.intro__bar i', { scaleX: 0 }, { scaleX: 1, duration: 0.7, ease: EASE.inOut }, '<0.1')
        .to('.intro__inner', { yPercent: -40, autoAlpha: 0, duration: 0.5, ease: EASE.inOut }, '+=0.05')
        .to(ref.current, { clipPath: 'inset(0% 0% 100% 0%)', duration: 0.8, ease: EASE.inOut }, '<0.1')
    }, ref)
    return () => ctx.revert()
  }, [done])

  if (done) return null
  return (
    <div className="intro" ref={ref} aria-hidden="true">
      <div className="intro__inner">
        <div className="intro__word">
          {'nirbh.'.split('').map((c, i) => (
            <span key={i} className="intro__mask">
              <span className={`intro__ch${c === '.' ? ' dot' : ''}`}>{c}</span>
            </span>
          ))}
        </div>
        <div className="intro__bar"><i /></div>
        <p className="mono">loading the interesting parts</p>
      </div>
    </div>
  )
}
