import { useMemo, useRef, useState } from 'react'

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const STEP = 360 / 26
const mod = (n: number, m: number) => ((n % m) + m) % m

const caesar = (s: string, k: number) =>
  s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(mod(c.charCodeAt(0) - base + k, 26) + base)
  })

/** Two concentric alphabets. Grab the inner ring and turn it — it snaps to the nearest letter. */
export function CaesarWheel() {
  const [angle, setAngle] = useState(-3 * STEP) // inner ring rotation in degrees (continuous while dragging)
  const [dragging, setDragging] = useState(false)
  const [decode, setDecode] = useState(false)
  const [text, setText] = useState('Simplicity is prerequisite for reliability.')
  const svgRef = useRef<SVGSVGElement>(null)
  const grab = useRef<{ start: number; base: number } | null>(null)

  const shift = mod(Math.round(-angle / STEP), 26)
  const out = useMemo(() => caesar(text, decode ? -shift : shift), [text, shift, decode])
  const R1 = 118
  const R2 = 86

  const pointerAngle = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect()
    return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
  }
  const onDown = (e: React.PointerEvent) => {
    svgRef.current!.setPointerCapture(e.pointerId)
    grab.current = { start: pointerAngle(e), base: angle }
    setDragging(true)
  }
  const onMove = (e: React.PointerEvent) => {
    if (!grab.current) return
    let d = pointerAngle(e) - grab.current.start
    if (d > 180) d -= 360
    if (d < -180) d += 360
    grab.current.start += d
    grab.current.base += d
    setAngle(grab.current.base)
  }
  const onUp = () => {
    if (!grab.current) return
    grab.current = null
    setDragging(false)
    setAngle((a) => Math.round(a / STEP) * STEP) // snap
  }
  const setShift = (k: number) => setAngle((a) => {
    // move to the target shift via the shortest turn from the current angle
    const cur = Math.round(-a / STEP)
    let d = mod(k - cur, 26)
    if (d > 13) d -= 26
    return -(cur + d) * STEP
  })
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setAngle((a) => Math.round(a / STEP) * STEP - STEP) }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setAngle((a) => Math.round(a / STEP) * STEP + STEP) }
  }

  return (
    <div className="exp exp--caesar">
      <div className="caesar__wheel">
        <svg
          ref={svgRef}
          viewBox="-150 -150 300 300"
          className={dragging ? 'is-dragging' : ''}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onKeyDown={onKey}
          tabIndex={0}
          role="slider"
          aria-label="Cipher wheel. Drag to turn, or use the arrow keys."
          aria-valuemin={0}
          aria-valuemax={25}
          aria-valuenow={shift}
          aria-valuetext={`Shift ${shift}: A becomes ${A[shift]}`}
        >
          <circle r={R1 + 18} className="ring" />
          <circle r={R2 + 16} className="ring ring--grab" />
          <circle r={R2 - 18} className="ring ring--inner" />
          {A.split('').map((c, i) => {
            const a = (i / 26) * Math.PI * 2 - Math.PI / 2
            return <text key={c} x={Math.cos(a) * R1} y={Math.sin(a) * R1} className={`outer${i === 0 ? ' is-top' : ''}`}>{c}</text>
          })}
          <g style={{ transform: `rotate(${angle}deg)` }} className="caesar__inner">
            {A.split('').map((c, i) => {
              const a = (i / 26) * Math.PI * 2 - Math.PI / 2
              const x = Math.cos(a) * R2, y = Math.sin(a) * R2
              return (
                <text key={c} x={x} y={y} className={`inner${i === shift ? ' is-a' : ''}`} style={{ transform: `rotate(${-angle}deg)`, transformOrigin: `${x}px ${y}px` }}>
                  {c}
                </text>
              )
            })}
            <circle cx={0} cy={-R2 - 16} r={4} className="caesar__knob" />
          </g>
          <line x1="0" y1={-R1 - 30} x2="0" y2={-R2 + 14} className="pointer" />
          <text y="-4" className="center">{shift === 0 ? '0' : `+${shift}`}</text>
          <text y="16" className="center-sub">{dragging ? 'turning…' : 'drag me'}</text>
        </svg>
      </div>
      <div className="exp__controls">
        <div className="field">
          <span className="label">Shift · A → {A[shift]}</span>
          <div className="type__btns">
            <button type="button" className="chip" onClick={() => setShift(shift - 1)} aria-label="Shift down">−</button>
            <button type="button" className="chip" onClick={() => setShift(shift + 1)} aria-label="Shift up">+</button>
            <button type="button" className={`chip${shift === 3 ? ' is-on' : ''}`} onClick={() => setShift(3)}>Caesar (3)</button>
            <button type="button" className={`chip${shift === 13 ? ' is-on' : ''}`} onClick={() => setShift(13)}>ROT13</button>
            <button type="button" className={`chip${decode ? ' is-on' : ''}`} aria-pressed={decode} onClick={() => setDecode((d) => !d)}>{decode ? 'Decoding' : 'Encoding'}</button>
          </div>
        </div>
        <label className="field">
          <span className="label">{decode ? 'Ciphertext' : 'Plaintext'}</span>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="field">
          <span className="label">{decode ? 'Plaintext' : 'Ciphertext'}</span>
          <output className="exp__out" aria-live="polite">{out}</output>
        </div>
        <div className="type__btns">
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setText(out)}>⇅ Use output as input</button>
        </div>
        <p className="exp__hint">
          Grab the inner ring and turn it. The outer ring is the plaintext and the inner ring is what each letter
          becomes. With only 25 possible keys, anyone can try them all in seconds. That's why it's a puzzle, not security.
        </p>
      </div>
    </div>
  )
}
