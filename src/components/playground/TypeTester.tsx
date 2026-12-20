import { useEffect, useState } from 'react'
import { AlignLeft, AlignCenter, AlignRight, Copy, Check, Shuffle } from 'lucide-react'

const swatches = [
  { name: 'Paper', bg: '#F7F6F2', fg: '#20211E' },
  { name: 'Stone', bg: '#EFEDE6', fg: '#5F6C48' },
  { name: 'Olive', bg: '#75845A', fg: '#F7F6F2' },
  { name: 'Clay', bg: '#B66E4D', fg: '#F7F6F2' },
  { name: 'Ink', bg: '#20211E', fg: '#EFEDE6' },
  { name: 'Night', bg: '#20211E', fg: '#B9C6A0' },
]
const presets = [
  'Machines understand. Humans love.',
  'Simplicity is prerequisite for reliability.',
  'The quick brown fox jumps over the lazy dog.',
  'fn main() { println!("hello, nirbh"); }',
  '0123456789 → ≠ ≤ ≥ ± × ÷ © & @ # %',
]
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&@#?!%(){}[]<>→←*+=/'.split('')
type Mode = 'specimen' | 'waterfall' | 'glyphs'
type Case = 'none' | 'uppercase' | 'lowercase' | 'capitalize'

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

/** The site's own type system, exposed — weight, size, spacing, slant, colour, with live WCAG contrast. */
export function TypeTester() {
  const [mode, setMode] = useState<Mode>('specimen')
  const [text, setText] = useState(presets[0])
  const [weight, setWeight] = useState(560)
  const [size, setSize] = useState(72)
  const [track, setTrack] = useState(-3)
  const [lead, setLead] = useState(105)
  const [slant, setSlant] = useState(0)
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('left')
  const [tcase, setCase] = useState<Case>('none')
  const [mono, setMono] = useState(false)
  const [bg, setBg] = useState(swatches[0].bg)
  const [fg, setFg] = useState(swatches[0].fg)
  const [breathe, setBreathe] = useState(false)
  const [glyph, setGlyph] = useState('g')
  const [copied, setCopied] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!breathe) return
    let raf = 0
    const loop = () => { setTick(performance.now()); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [breathe])

  const w = breathe ? Math.round(500 + Math.sin(tick / 700) * 400) : weight
  const ratio = contrast(bg, fg)
  const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA large' : 'Fail'
  const style: React.CSSProperties = {
    fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
    fontWeight: w,
    letterSpacing: `${track / 100}em`,
    lineHeight: lead / 100,
    fontStyle: slant ? `oblique ${slant}deg` : 'normal',
    textAlign: align,
    textTransform: tcase,
  }
  const css = `font-family: ${mono ? '"Geist Mono"' : '"Geist"'}, sans-serif;
font-weight: ${w};
font-size: ${size}px;
letter-spacing: ${track / 100}em;
line-height: ${lead / 100};${slant ? `\nfont-style: oblique ${slant}deg;` : ''}${tcase !== 'none' ? `\ntext-transform: ${tcase};` : ''}
color: ${fg};
background: ${bg};`

  const copyCss = async () => {
    await navigator.clipboard.writeText(css).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  const randomise = () => {
    const s = swatches[Math.floor(Math.random() * swatches.length)]
    setBg(s.bg); setFg(s.fg)
    setWeight(100 + Math.round(Math.random() * 80) * 10)
    setTrack(Math.round(Math.random() * 14) - 6)
    setSlant(Math.random() < 0.3 ? 10 : 0)
    setText(presets[Math.floor(Math.random() * presets.length)])
  }

  return (
    <div className="exp exp--type">
      <div className="type__top">
        <div className="type__btns" role="group" aria-label="View">
          {(['specimen', 'waterfall', 'glyphs'] as Mode[]).map((m) => (
            <button key={m} type="button" className={`chip${mode === m ? ' is-on' : ''}`} aria-pressed={mode === m} onClick={() => setMode(m)}>{m[0].toUpperCase() + m.slice(1)}</button>
          ))}
        </div>
        <div className="type__btns">
          <span className={`type__badge mono ${grade === 'Fail' ? 'is-bad' : ''}`} title="WCAG contrast ratio">{ratio.toFixed(2)}:1 · {grade}</span>
          <button type="button" className="chip" onClick={randomise}><Shuffle size={12} aria-hidden="true" /> Surprise me</button>
          <button type="button" className="chip" onClick={copyCss}>{copied ? <Check size={12} /> : <Copy size={12} />} Copy CSS</button>
        </div>
      </div>

      <div className="type__stage" style={{ background: bg, color: fg }}>
        {mode === 'specimen' && (
          <p contentEditable suppressContentEditableWarning spellCheck={false} aria-label="Editable type specimen"
            style={{ ...style, fontSize: `clamp(24px, ${size / 14}vw, ${size}px)` }}
            onBlur={(e) => setText(e.currentTarget.textContent ?? '')} key={text}>
            {text}
          </p>
        )}
        {mode === 'waterfall' && (
          <div className="type__fall">
            {[96, 72, 48, 32, 24, 16, 12].map((s) => (
              <div key={s} className="type__fall-row">
                <span className="mono">{s}</span>
                <span style={{ ...style, fontSize: `clamp(10px, ${s / 14}vw, ${s}px)`, lineHeight: 1.15 }}>{text}</span>
              </div>
            ))}
          </div>
        )}
        {mode === 'glyphs' && (
          <div className="type__glyphs">
            <div className="type__big" style={{ ...style, textAlign: 'center', textTransform: 'none' }} aria-live="polite">{glyph}</div>
            <div className="type__grid">
              {GLYPHS.map((g) => (
                <button key={g} type="button" className={g === glyph ? 'is-on' : ''} style={{ fontFamily: style.fontFamily, fontWeight: w }} onClick={() => setGlyph(g)} aria-label={`Show ${g}`}>{g}</button>
              ))}
            </div>
          </div>
        )}
        <span className="type__spec mono">
          {mono ? 'Geist Mono' : 'Geist'} · {w} · {size}px · {track / 100}em · lh {lead / 100}{slant ? ` · ${slant}°` : ''}
        </span>
      </div>

      <div className="exp__controls exp__controls--grid">
        <label className="field"><span className="label">Weight · {w}</span><input type="range" min={100} max={900} step={10} value={weight} disabled={breathe} onChange={(e) => setWeight(+e.target.value)} /></label>
        <label className="field"><span className="label">Size · {size}px</span><input type="range" min={16} max={160} value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        <label className="field"><span className="label">Tracking · {track / 100}em</span><input type="range" min={-10} max={30} value={track} onChange={(e) => setTrack(+e.target.value)} /></label>
        <label className="field"><span className="label">Line height · {lead / 100}</span><input type="range" min={80} max={200} step={5} value={lead} onChange={(e) => setLead(+e.target.value)} /></label>
        <label className="field"><span className="label">Slant · {slant}°</span><input type="range" min={0} max={14} value={slant} onChange={(e) => setSlant(+e.target.value)} /></label>

        <div className="field">
          <span className="label">Face & motion</span>
          <div className="type__btns">
            <button type="button" className={`chip${!mono ? ' is-on' : ''}`} aria-pressed={!mono} onClick={() => setMono(false)}>Sans</button>
            <button type="button" className={`chip${mono ? ' is-on' : ''}`} aria-pressed={mono} onClick={() => setMono(true)}>Mono</button>
            <button type="button" className={`chip${breathe ? ' is-on' : ''}`} aria-pressed={breathe} onClick={() => setBreathe((b) => !b)}>Breathe</button>
          </div>
        </div>
        <div className="field">
          <span className="label">Align & case</span>
          <div className="type__btns">
            {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([a, Icon]) => (
              <button key={a} type="button" className={`chip${align === a ? ' is-on' : ''}`} aria-pressed={align === a} aria-label={`Align ${a}`} onClick={() => setAlign(a)}><Icon size={13} /></button>
            ))}
            {([['none', 'Aa'], ['uppercase', 'AA'], ['lowercase', 'aa'], ['capitalize', 'Ab']] as const).map(([c, l]) => (
              <button key={c} type="button" className={`chip${tcase === c ? ' is-on' : ''}`} aria-pressed={tcase === c} aria-label={`Case: ${c}`} onClick={() => setCase(c)}>{l}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Palette</span>
          <div className="type__btns">
            {swatches.map((x) => (
              <button key={x.name} type="button" className={`swatch${bg === x.bg && fg === x.fg ? ' is-on' : ''}`} aria-pressed={bg === x.bg && fg === x.fg}
                style={{ background: `linear-gradient(135deg, ${x.bg} 50%, ${x.fg} 50%)` }} onClick={() => { setBg(x.bg); setFg(x.fg) }}>
                <span className="sr-only">{x.name}</span>
              </button>
            ))}
            <label className="type__color" title="Text colour"><input type="color" value={fg} onChange={(e) => setFg(e.target.value.toUpperCase())} /><span className="mono">text</span></label>
            <label className="type__color" title="Background colour"><input type="color" value={bg} onChange={(e) => setBg(e.target.value.toUpperCase())} /><span className="mono">bg</span></label>
          </div>
        </div>
      </div>

      <div className="field type__presets">
        <span className="label">Sample text</span>
        <div className="type__btns">
          {presets.map((p) => (
            <button key={p} type="button" className={`chip${text === p ? ' is-on' : ''}`} onClick={() => setText(p)}>{p.length > 26 ? p.slice(0, 24) + '…' : p}</button>
          ))}
        </div>
      </div>
      <p className="exp__hint">Click the specimen to type your own words. The contrast badge uses the WCAG formula: AA needs 4.5:1 for body text, AAA needs 7:1.</p>
    </div>
  )
}
