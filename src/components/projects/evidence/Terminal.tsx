import { useEffect, useRef, useState } from 'react'
import { Copy, Check, RotateCcw } from 'lucide-react'
import type { TermLine } from '../../../data/evidence'
import { prefersReducedMotion } from '../../../lib/motion'

/** A terminal that types its commands when scrolled into view. Output appears line by line. */
export function Terminal({ title, lines }: { title: string; lines: TermLine[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? lines.length : 0))
  const [chars, setChars] = useState(0)
  const [started, setStarted] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (prefersReducedMotion() || !ref.current) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setStarted(true), { threshold: 0.35 })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!started || shown >= lines.length) return
    const line = lines[shown]
    if (line.k === 'cmd' && chars < line.t.length) {
      const id = setTimeout(() => setChars((c) => Math.min(line.t.length, c + 2)), 14)
      return () => clearTimeout(id)
    }
    const id = setTimeout(() => { setShown((s) => s + 1); setChars(0) }, line.k === 'cmd' ? 260 : 60)
    return () => clearTimeout(id)
  }, [started, shown, chars, lines])

  const replay = () => { setShown(0); setChars(0); setStarted(true) }
  const copy = async () => {
    const cmds = lines.filter((l) => l.k === 'cmd').map((l) => l.t).join('\n')
    await navigator.clipboard.writeText(cmds).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <figure className="term" ref={ref}>
      <figcaption className="term__bar">
        <span className="term__dots" aria-hidden="true"><i /><i /><i /></span>
        <span className="term__title">{title}</span>
        <span className="term__actions">
          <button type="button" onClick={replay} aria-label="Replay"><RotateCcw size={13} /></button>
          <button type="button" onClick={copy} aria-label="Copy commands">{copied ? <Check size={13} /> : <Copy size={13} />}</button>
        </span>
      </figcaption>
      {/* Full text for screen readers; the animated copy is decorative */}
      <pre className="sr-only">{lines.map((l) => (l.k === 'cmd' && !l.t.startsWith('  ') ? '$ ' : '') + l.t).join('\n')}</pre>
      <pre className="term__body" aria-hidden="true">
        {lines.map((l, i) => {
          if (i > shown) return null
          const text = i === shown && l.k === 'cmd' ? l.t.slice(0, chars) : i === shown && l.k !== 'cmd' ? '' : l.t
          if (i === shown && l.k !== 'cmd') return null
          return (
            <div key={i} className={`term__line term__line--${l.k}${l.tone ? ' is-' + l.tone : ''}`}>
              {l.k === 'cmd' && <span className="term__prompt" style={l.t.startsWith('  ') ? { visibility: 'hidden' } : undefined}>$</span>}
              <span>{text || '\u00a0'}</span>
              {i === shown && l.k === 'cmd' && <span className="term__caret" />}
            </div>
          )
        })}
        {shown >= lines.length && (
          <div className="term__line term__line--cmd"><span className="term__prompt">$</span><span className="term__caret" /></div>
        )}
      </pre>
    </figure>
  )
}
