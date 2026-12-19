import { useLayoutEffect, useRef, useState } from 'react'
import { techGroups } from '../../data/site'
import { gsap, EASE, prefersReducedMotion } from '../../lib/motion'

/** Tabbed technology explorer. Groups switch with a masked type transition; hovering a name reveals its note. */
export function TechExplorer() {
  const [active, setActive] = useState(techGroups[0].id)
  const [hover, setHover] = useState<string | null>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const group = techGroups.find((g) => g.id === active)!
  const note = group.items.find((t) => t.name === hover)?.note ?? group.blurb

  useLayoutEffect(() => {
    if (!listRef.current || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.tech__name > span',
        { yPercent: 105 },
        { yPercent: 0, duration: 0.8, ease: EASE.out, stagger: 0.06, clearProps: 'transform' },
      )
    }, listRef)
    return () => ctx.revert()
  }, [active])

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = techGroups[(i + dir + techGroups.length) % techGroups.length]
    setActive(next.id)
    document.getElementById(`tab-${next.id}`)?.focus()
  }

  return (
    <div className="tech">
      <div className="tech__tabs" role="tablist" aria-label="Technology groups">
        {techGroups.map((g, i) => (
          <button
            key={g.id}
            id={`tab-${g.id}`}
            role="tab"
            aria-selected={g.id === active}
            aria-controls="tech-panel"
            tabIndex={g.id === active ? 0 : -1}
            className="tech__tab"
            onClick={() => setActive(g.id)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span className="mono">{g.index}</span>
            {g.label}
            <span className="mono tech__count">{g.items.length}</span>
          </button>
        ))}
      </div>

      <div id="tech-panel" role="tabpanel" aria-labelledby={`tab-${active}`} className="tech__panel">
        <ul ref={listRef} className="tech__list" key={active}>
          {group.items.map((t) => (
            <li
              key={t.name}
              onMouseEnter={() => setHover(t.name)}
              onMouseLeave={() => setHover(null)}
              className={t.status === 'learning' ? 'is-learning' : ''}
            >
              <button
                type="button"
                className="tech__name"
                onFocus={() => setHover(t.name)}
                onBlur={() => setHover(null)}
                aria-describedby="tech-note"
              >
                <span>{t.name}</span>
              </button>
              <span className="mono tech__status">{t.status === 'use' ? 'in use' : 'learning'}</span>
            </li>
          ))}
        </ul>
        <aside className="tech__aside">
          <p className="mono label">{hover ? `> ${hover.toLowerCase()}` : `> ${group.label.toLowerCase()}`}</p>
          <p id="tech-note" className="tech__note" aria-live="polite">{note}</p>
          <p className="tech__legend mono">
            <span><i className="legend-dot" /> in use</span>
            <span><i className="legend-dot is-learning" /> learning</span>
          </p>
        </aside>
      </div>
    </div>
  )
}
