import { useLayoutEffect, useRef } from 'react'
import type { FlowStep } from '../../data/projects'
import { gsap, EASE, prefersReducedMotion } from '../../lib/motion'

/** A numbered pipeline drawn as nodes on a rail; the rail draws itself and a packet travels along it. */
export function FlowDiagram({ title, steps }: { title: string; steps: FlowStep[] }) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 75%', once: true } })
      tl.fromTo('.flow__rail i', { scaleX: 0, scaleY: 0 }, { scaleX: 1, scaleY: 1, duration: 1.4, ease: EASE.inOut })
        .fromTo('.flow__node', { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.7, ease: EASE.out }, 0.15)
        .fromTo('.flow__dot', { scale: 0 }, { scale: 1, stagger: 0.12, duration: 0.5, ease: 'back.out(3)' }, 0.25)
      // CSS maps --p to left (desktop rail) or top (mobile rail)
      gsap.fromTo('.flow__packet', { '--p': 0 }, {
        '--p': 1,
        duration: 4.5,
        ease: 'none',
        repeat: -1,
        delay: 1.6,
      })
    }, el)
    return () => ctx.revert()
  }, [steps])

  return (
    <figure className="flow" ref={ref} style={{ ['--n' as string]: steps.length }}>
      <figcaption className="label">{title}</figcaption>
      <div className="flow__track">
        <div className="flow__rail" aria-hidden="true">
          <i />
          <span className="flow__packet" />
        </div>
        <ol>
          {steps.map((s, i) => (
            <li className="flow__node" key={s.label}>
              <span className="flow__dot" aria-hidden="true" />
              <span className="mono flow__idx">{String(i + 1).padStart(2, '0')}</span>
              <strong>{s.label}</strong>
              <span className="flow__note">{s.note}</span>
            </li>
          ))}
        </ol>
      </div>
    </figure>
  )
}
