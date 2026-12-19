import { useMemo, useState } from 'react'

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

/** Shows the actual bit regrouping behind Base64: 3 bytes → 24 bits → 4 sextets → 4 characters. */
export function Base64Inspector() {
  const [text, setText] = useState('nirbh.')
  const bytes = useMemo(() => Array.from(new TextEncoder().encode(text.slice(0, 18))), [text])

  const bits = bytes.map((b) => b.toString(2).padStart(8, '0')).join('')
  const sextets: { bits: string; char: string; pad: boolean }[] = []
  for (let i = 0; i < bits.length; i += 6) {
    const chunk = bits.slice(i, i + 6).padEnd(6, '0')
    sextets.push({ bits: chunk, char: ALPHA[parseInt(chunk, 2)], pad: false })
  }
  const padCount = (3 - (bytes.length % 3)) % 3
  for (let i = 0; i < padCount; i++) sextets.push({ bits: '------', char: '=', pad: true })
  const encoded = sextets.map((s) => s.char).join('')
  const native = useMemo(() => {
    let bin = ''
    bytes.forEach((b) => (bin += String.fromCharCode(b)))
    return btoa(bin)
  }, [bytes])

  return (
    <div className="exp exp--b64">
      <label className="field">
        <span className="label">Input (first 18 bytes, UTF-8)</span>
        <input type="text" value={text} onChange={(e) => setText(e.target.value)} maxLength={40} />
      </label>

      <div className="b64__rows" aria-live="polite">
        <div className="b64__row">
          <span className="label">Bytes</span>
          <div className="b64__cells">
            {bytes.map((b, i) => (
              <span key={i} className={`cell cell--byte g${Math.floor(i / 3) % 2}`}>
                <b>{b.toString(16).padStart(2, '0')}</b>
                <small>{b.toString(2).padStart(8, '0')}</small>
              </span>
            ))}
          </div>
        </div>
        <div className="b64__row">
          <span className="label">6-bit groups</span>
          <div className="b64__cells">
            {sextets.map((s, i) => (
              <span key={i} className={`cell cell--sext g${Math.floor(i / 4) % 2}${s.pad ? ' is-pad' : ''}`}>
                <small>{s.bits}</small>
                <b>{s.char}</b>
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="exp__out mono">{encoded || '∅'}</p>
      <p className="exp__hint">
        Every three bytes become four characters, so Base64 is ~33% larger than its input. Padding "=" marks a
        short final group. Cross-checked against the browser's own btoa():{' '}
        <strong className={encoded === native ? 'ok' : 'bad'}>{encoded === native ? 'match' : 'mismatch'}</strong>.
      </p>
    </div>
  )
}
