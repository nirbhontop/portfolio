import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/** A signed note: words, a doodle, or both. */
interface Note {
  id: string
  name: string
  text: string
  /** strokes of a doodle, each an array of [x,y] in 0..1 (canvas aspect 2:1) */
  strokes: [number, number][][]
  t: number
}

const KEY = 'nirbh.guestbook.v1'
const MAX = 140
const LIMIT = 80

const load = (): Note[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? (raw as Note[]).filter((n) => n && typeof n.id === 'string').slice(0, LIMIT) : []
  } catch {
    return []
  }
}
const save = (n: Note[]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(n.slice(0, LIMIT)))
  } catch {
    /* storage full / blocked: the wall simply stays for this session */
  }
}

const ago = (t: number) => {
  const s = Math.max(0, (Date.now() - t) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  return `${Math.round(s / 86400)}d ago`
}

const hash = (id: string) => {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}

function Doodle({ strokes }: { strokes: [number, number][][] }) {
  return (
    <svg viewBox="0 0 200 100" className="gb-doodle" aria-label="a drawing">
      {strokes.map((s, i) => (
        <polyline key={i} points={s.map(([x, y]) => `${(x * 200).toFixed(1)},${(y * 100).toFixed(1)}`).join(' ')} />
      ))}
    </svg>
  )
}

/** Pointer-driven drawing pad. Keeps strokes as normalised points so they scale to any note size. */
function Pad({ strokes, setStrokes }: { strokes: [number, number][][]; setStrokes: (s: [number, number][][]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const cur = useRef<[number, number][] | null>(null)
  const data = useRef(strokes)
  data.current = strokes

  const paint = useCallback(() => {
    const c = ref.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = c.clientWidth
    const h = c.clientHeight
    if (c.width !== Math.round(w * dpr)) {
      c.width = Math.round(w * dpr)
      c.height = Math.round(h * dpr)
    }
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    g.strokeStyle = getComputedStyle(c).color
    g.lineWidth = 2.4
    g.lineCap = g.lineJoin = 'round'
    const all = cur.current ? [...data.current, cur.current] : data.current
    for (const s of all) {
      if (!s.length) continue
      g.beginPath()
      g.moveTo(s[0][0] * w, s[0][1] * h)
      if (s.length === 1) g.lineTo(s[0][0] * w + 0.01, s[0][1] * h)
      for (const [x, y] of s) g.lineTo(x * w, y * h)
      g.stroke()
    }
  }, [])

  useEffect(() => {
    paint()
    const ro = new ResizeObserver(paint)
    if (ref.current) ro.observe(ref.current)
    return () => ro.disconnect()
  }, [paint, strokes])

  const pt = (e: React.PointerEvent): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect()
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))]
  }
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (data.current.reduce((n, s) => n + s.length, 0) > 1500) return
    e.currentTarget.setPointerCapture(e.pointerId)
    cur.current = [pt(e)]
    paint()
  }
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = cur.current
    if (!s) return
    const p = pt(e)
    const l = s[s.length - 1]
    if (Math.hypot(p[0] - l[0], (p[1] - l[1]) * 0.5) > 0.004) {
      s.push([Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000])
      paint()
    }
  }
  const up = () => {
    const s = cur.current
    cur.current = null
    if (s && s.length) setStrokes([...data.current, s])
  }
  return (
    <div className="gb-pad">
      <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="drawing pad" />
      <div className="gb-pad-tools">
        <button type="button" onClick={() => setStrokes(data.current.slice(0, -1))} disabled={!strokes.length}>
          undo
        </button>
        <button type="button" onClick={() => setStrokes([])} disabled={!strokes.length}>
          clear
        </button>
      </div>
      {!strokes.length && <span className="gb-pad-hint">draw something</span>}
    </div>
  )
}

export default function Guestbook() {
  const [notes, setNotes] = useState<Note[]>(load)
  const [mode, setMode] = useState<'words' | 'drawing'>('words')
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [strokes, setStrokes] = useState<[number, number][][]>([])
  const [sent, setSent] = useState(false)
  const [, tick] = useState(0)
  const last = useRef(0)
  const fresh = useRef<string | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 60000) // keep "3m ago" honest
    const onStorage = (e: StorageEvent) => e.key === KEY && setNotes(load())
    window.addEventListener('storage', onStorage) // another tab signed
    return () => {
      window.clearInterval(id)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const left = MAX - text.length
  const canSign = (text.trim().length > 0 || strokes.length > 0) && !sent

  const sign = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSign || Date.now() - last.current < 4000) return
    last.current = Date.now()
    const n: Note = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      name: name.replace(/\s+/g, ' ').trim().slice(0, 24) || 'anon',
      text: text.replace(/\s+/g, ' ').trim().slice(0, MAX),
      strokes: strokes.slice(0, 40),
      t: Date.now(),
    }
    fresh.current = n.id
    const next = [n, ...notes].slice(0, LIMIT)
    setNotes(next)
    save(next)
    setText('')
    setStrokes([])
    setSent(true)
    window.setTimeout(() => setSent(false), 1800)
  }
  const remove = (id: string) => {
    const next = notes.filter((n) => n.id !== id)
    setNotes(next)
    save(next)
  }

  const tilts = useMemo(() => new Map(notes.map((n) => [n.id, (hash(n.id) - 0.5) * 3.2])), [notes])

  return (
    <section id="guestbook" className="gb" data-section>
      <h2 className="gb-title">
        guestbook<i className="gb-caret" aria-hidden="true" />
      </h2>
      <p className="gb-sub mono">leave a note or a doodle on the wall.</p>

      <div className="gb-grid">
        <form className="gb-card" onSubmit={sign}>
          <div className="gb-head">
            <h3>sign the wall</h3>
            <div className="gb-seg" role="tablist" aria-label="note type">
              <button type="button" role="tab" aria-selected={mode === 'words'} className={mode === 'words' ? 'on' : ''} onClick={() => setMode('words')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14M12 5v14" /></svg>
                words
              </button>
              <button type="button" role="tab" aria-selected={mode === 'drawing'} className={mode === 'drawing' ? 'on' : ''} onClick={() => setMode('drawing')}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16l-1 4z" /></svg>
                drawing
              </button>
            </div>
          </div>
          <input
            className="gb-input"
            type="text"
            placeholder="name (optional)"
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="off"
            aria-label="name (optional)"
          />
          {mode === 'drawing' && <Pad strokes={strokes} setStrokes={setStrokes} />}
          <textarea
            className="gb-input gb-text"
            placeholder={mode === 'drawing' ? 'add a caption (optional)' : 'say something nice'}
            maxLength={MAX}
            rows={mode === 'drawing' ? 2 : 4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="your note"
          />
          <div className="gb-foot">
            <span className={`gb-count mono ${left < 20 ? 'low' : ''}`}>{left}</span>
            <button className="gb-sign" type="submit" disabled={!canSign} data-cursor="sign">
              {sent ? (
                'signed ✓'
              ) : (
                <>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
                  sign
                </>
              )}
            </button>
          </div>
          <p className="gb-local mono">notes are saved in this browser only, there is no account and nothing is sent.</p>
        </form>

        <div className="gb-wall" aria-live="polite">
          {notes.length === 0 && <p className="gb-empty mono">the wall is empty. be the first to sign.</p>}
          {notes.map((n) => (
            <article
              key={n.id}
              className={`gb-note ${fresh.current === n.id ? 'fresh' : ''}`}
              style={{ ['--tilt' as string]: `${tilts.get(n.id) ?? 0}deg` }}
            >
              {n.strokes.length > 0 && <Doodle strokes={n.strokes} />}
              {n.text && <p>{n.text}</p>}
              <footer className="mono">
                <span>- {n.name}</span>
                <time>{ago(n.t)}</time>
              </footer>
              <button className="gb-del" onClick={() => remove(n.id)} aria-label="remove this note" title="remove">
                ×
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
