import { useEffect, useState } from 'react'
import { RotateCcw } from 'lucide-react'

const GENESIS = '0'.repeat(64)
const initial = [
  'reject path=/admin reason=path_not_allowed',
  'reject header=X-Skip-Verify reason=override',
  'reject nonce=9f2c… reason=replay',
  'accept method=tools/call key=sha3:ab41…',
]

async function sha256(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

interface Link {
  entry: string
  prev: string
  hash: string
}

async function build(entries: string[]): Promise<Link[]> {
  const out: Link[] = []
  let prev = GENESIS
  for (const entry of entries) {
    const hash = await sha256(prev + '\n' + entry)
    out.push({ entry, prev, hash })
    prev = hash
  }
  return out
}

/**
 * A miniature of the hash-chained audit logs used in q-sentinel and mcp-canary.
 * The chain is "sealed" once; edit any entry and the verifier recomputes from genesis
 * and shows exactly where the stored hashes stop matching.
 */
export function HashChain() {
  const [entries, setEntries] = useState(initial)
  const [sealed, setSealed] = useState<Link[]>([])
  const [current, setCurrent] = useState<Link[]>([])

  useEffect(() => {
    build(initial).then((l) => {
      setSealed(l)
      setCurrent(l)
    })
  }, [])
  useEffect(() => {
    let live = true
    build(entries).then((l) => live && setCurrent(l))
    return () => {
      live = false
    }
  }, [entries])

  const firstBad = current.findIndex((l, i) => sealed[i] && l.hash !== sealed[i].hash)
  const reset = () => setEntries(initial)

  return (
    <div className="exp exp--chain">
      <ol className="chain">
        {entries.map((e, i) => {
          const bad = firstBad !== -1 && i >= firstBad
          return (
            <li key={i} className={`chain__link${bad ? ' is-bad' : ''}`}>
              <div className="chain__head mono">
                <span>#{i}</span>
                <span className="chain__state">{sealed.length === 0 ? '…' : bad ? (i === firstBad ? 'tampered' : 'chain broken') : 'verified'}</span>
              </div>
              <label className="sr-only" htmlFor={`entry-${i}`}>Log entry {i}</label>
              <input id={`entry-${i}`} className="chain__entry mono" value={e}
                onChange={(ev) => setEntries((xs) => xs.map((x, k) => (k === i ? ev.target.value : x)))} />
              <div className="chain__hashes mono">
                <span>prev {current[i]?.prev.slice(0, 16) ?? '…'}…</span>
                <span>hash {current[i]?.hash.slice(0, 16) ?? '…'}…</span>
                {bad && sealed[i] && <span className="chain__expected">stored {sealed[i].hash.slice(0, 16)}…</span>}
              </div>
            </li>
          )
        })}
      </ol>
      <div className="chain__foot">
        <p className="exp__hint">
          Each record's hash covers the previous hash. Change one character anywhere and every later link stops matching
          the sealed chain — real SHA-256 via the Web Crypto API.
        </p>
        <button type="button" className="btn btn--ghost btn--sm" onClick={reset} disabled={firstBad === -1}>
          <RotateCcw size={14} aria-hidden="true" /> Restore
        </button>
      </div>
    </div>
  )
}
