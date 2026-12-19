import { useState } from 'react'

const swatches = [
  { name: 'Paper', bg: '#F7F6F2', fg: '#20211E' },
  { name: 'Olive', bg: '#75845A', fg: '#F7F6F2' },
  { name: 'Clay', bg: '#B66E4D', fg: '#F7F6F2' },
  { name: 'Ink', bg: '#20211E', fg: '#EFEDE6' },
]

/** The site's own type system, exposed: variable weight, size, tracking and palette. */
export function TypeTester() {
  const [weight, setWeight] = useState(560)
  const [size, setSize] = useState(72)
  const [track, setTrack] = useState(-3)
  const [mono, setMono] = useState(false)
  const [sw, setSw] = useState(0)
  const s = swatches[sw]

  return (
    <div className="exp exp--type">
      <div
        className="type__stage"
        style={{ background: s.bg, color: s.fg }}
      >
        <p
          contentEditable
          suppressContentEditableWarning
          spellCheck={false}
          aria-label="Editable type specimen"
          style={{
            fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
            fontWeight: weight,
            fontSize: `clamp(28px, ${size / 14}vw, ${size}px)`,
            letterSpacing: `${track / 100}em`,
          }}
        >
          Machines understand. Humans love.
        </p>
        <span className="type__spec mono">
          {mono ? 'Geist Mono' : 'Geist'} · {weight} · {size}px · {track / 100}em · {s.bg}
        </span>
      </div>
      <div className="exp__controls exp__controls--grid">
        <label className="field">
          <span className="label">Weight · {weight}</span>
          <input type="range" min={100} max={900} step={10} value={weight} onChange={(e) => setWeight(+e.target.value)} />
        </label>
        <label className="field">
          <span className="label">Size · {size}px</span>
          <input type="range" min={24} max={140} value={size} onChange={(e) => setSize(+e.target.value)} />
        </label>
        <label className="field">
          <span className="label">Tracking · {track / 100}em</span>
          <input type="range" min={-8} max={20} value={track} onChange={(e) => setTrack(+e.target.value)} />
        </label>
        <div className="field">
          <span className="label">Face & colour</span>
          <div className="type__btns">
            <button type="button" className={`chip${!mono ? ' is-on' : ''}`} aria-pressed={!mono} onClick={() => setMono(false)}>Sans</button>
            <button type="button" className={`chip${mono ? ' is-on' : ''}`} aria-pressed={mono} onClick={() => setMono(true)}>Mono</button>
            {swatches.map((x, i) => (
              <button key={x.name} type="button" className={`swatch${sw === i ? ' is-on' : ''}`} aria-pressed={sw === i}
                style={{ background: x.bg }} onClick={() => setSw(i)}>
                <span className="sr-only">{x.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
