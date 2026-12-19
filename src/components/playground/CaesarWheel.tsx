import { useMemo, useState } from 'react'

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

const caesar = (s: string, k: number) =>
  s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97
    return String.fromCharCode(((c.charCodeAt(0) - base + k + 26 * 10) % 26) + base)
  })

/** Two concentric alphabets; the inner ring rotates with the shift. */
export function CaesarWheel() {
  const [shift, setShift] = useState(3)
  const [text, setText] = useState('Simplicity is prerequisite for reliability.')
  const out = useMemo(() => caesar(text, shift), [text, shift])
  const R1 = 118
  const R2 = 86

  return (
    <div className="exp exp--caesar">
      <div className="caesar__wheel" aria-hidden="true">
        <svg viewBox="-150 -150 300 300">
          <circle r={R1 + 18} className="ring" />
          <circle r={R2 + 16} className="ring" />
          <circle r={R2 - 18} className="ring ring--inner" />
          {A.split('').map((c, i) => {
            const a = (i / 26) * Math.PI * 2 - Math.PI / 2
            return (
              <text key={c} x={Math.cos(a) * R1} y={Math.sin(a) * R1} className="outer">
                {c}
              </text>
            )
          })}
          <g style={{ transform: `rotate(${(-shift * 360) / 26}deg)` }} className="caesar__inner">
            {A.split('').map((c, i) => {
              const a = (i / 26) * Math.PI * 2 - Math.PI / 2
              return (
                <text key={c} x={Math.cos(a) * R2} y={Math.sin(a) * R2} className={`inner${i === 0 ? ' is-a' : ''}`}
                  style={{ transform: `rotate(${(shift * 360) / 26}deg)`, transformOrigin: `${Math.cos(a) * R2}px ${Math.sin(a) * R2}px` }}>
                  {c}
                </text>
              )
            })}
          </g>
          <line x1="0" y1={-R1 - 30} x2="0" y2={-R2 + 14} className="pointer" />
          <text y="6" className="center">{shift >= 0 ? `+${shift}` : shift}</text>
        </svg>
      </div>
      <div className="exp__controls">
        <label className="field">
          <span className="label">Shift · {shift}</span>
          <input type="range" min={-25} max={25} value={shift} onChange={(e) => setShift(Number(e.target.value))} />
        </label>
        <label className="field">
          <span className="label">Plaintext</span>
          <textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="field">
          <span className="label">Ciphertext</span>
          <output className="exp__out" aria-live="polite">{out}</output>
        </div>
        <p className="exp__hint">
          Outer ring: plaintext. Inner ring: what each letter becomes. ROT13 is just shift 13 — and applying it twice
          gets you back where you started.
        </p>
      </div>
    </div>
  )
}
