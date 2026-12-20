import { useMemo, useState } from 'react'
import { Copy, Check, Eye, EyeOff, Dices } from 'lucide-react'

const COMMON = [
  'password', '123456', '12345678', 'qwerty', 'abc123', 'letmein', 'monkey', 'dragon', 'iloveyou', 'admin',
  'welcome', 'football', 'baseball', 'sunshine', 'princess', 'shadow', 'master', 'superman', 'trustno1', 'hello',
  'freedom', 'whatever', 'qazwsx', 'passw0rd', 'login', 'starwars', 'pokemon', 'secret', 'computer', 'summer',
]
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890']
const WORDS = ('amber anchor apple arrow atlas autumn badge bamboo banjo beacon birch bison blossom bramble breeze ' +
  'bronze cactus candle canyon carbon cedar chalk cherry cinder clover cobalt comet copper coral cotton crater ' +
  'crystal dahlia delta denim desert drift dune echo ember falcon feather fern fiddle fjord flint forest fossil ' +
  'galaxy garnet geyser ginger glacier granite gravel harbor hazel heron hollow honey horizon indigo iris island ' +
  'ivory jasper juniper kayak kernel lantern lava lemon lilac linen lotus lunar magnet maple marble meadow ' +
  'meteor mint mosaic moss nectar nickel nimbus oasis ocean olive onyx orbit orchid otter oyster paddle pebble ' +
  'pepper pine pixel planet plaza polar prism quartz quill radar raven reef ripple river rocket saffron salt ' +
  'sapphire scarlet shadow sierra silver sonnet spruce static stone summit sunset tango thistle thunder timber ' +
  'topaz tundra tulip velvet violet walnut willow winter yarrow zephyr zinc').split(' ')

const ATTACKS = [
  { name: 'Online, rate-limited', rate: 100 / 3600, note: '100 guesses / hour' },
  { name: 'Online, no limit', rate: 1e3, note: '1,000 / second' },
  { name: 'Offline, slow hash', rate: 1e5, note: 'bcrypt-ish, 100k / s' },
  { name: 'Offline, fast hash', rate: 1e11, note: 'GPU rig on MD5, 100B / s' },
]

function analyse(pw: string) {
  const findings: string[] = []
  if (!pw) return { bits: 0, findings }
  let pool = 0
  if (/[a-z]/.test(pw)) pool += 26
  if (/[A-Z]/.test(pw)) pool += 26
  if (/[0-9]/.test(pw)) pool += 10
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 33
  let bits = Math.log2(pool) * pw.length

  const lower = pw.toLowerCase().replace(/[@4]/g, 'a').replace(/3/g, 'e').replace(/[1!]/g, 'i').replace(/0/g, 'o').replace(/\$/g, 's')
  const hit = COMMON.find((c) => lower.includes(c))
  if (hit) { bits = Math.min(bits, 10 + (pw.length - hit.length) * 4); findings.push(`Contains a very common password (“${hit}”) — tried first by every attacker, even with l33t swaps.`) }
  if (/(.)\1{2,}/.test(pw)) { bits -= 8; findings.push('Repeated characters (like “aaa”) add almost nothing.') }
  const seq = 'abcdefghijklmnopqrstuvwxyz0123456789'
  for (let i = 0; i < lower.length - 3; i++) {
    const s = lower.slice(i, i + 4)
    if (seq.includes(s) || ROWS.some((r) => r.includes(s))) { bits -= 10; findings.push(`Sequence or keyboard run (“${s}”) is in every cracking ruleset.`); break }
  }
  if (/(19|20)\d{2}/.test(pw)) { bits -= 6; findings.push('Looks like a year — attackers append those automatically.') }
  if (/^[A-Z][a-z]+\d+[!.?]?$/.test(pw)) { bits -= 8; findings.push('“Capital + word + digits + !” is the single most predictable shape.') }
  if (pw.length < 10) findings.push('Under 10 characters: length matters more than symbols.')
  if (!findings.length && bits > 70) findings.push('No obvious patterns found. Length is doing the work.')
  return { bits: Math.max(0, bits), findings }
}

function human(sec: number) {
  if (!isFinite(sec) || sec > 1e15 * 3.15e7) return 'longer than the universe'
  const units: [number, string][] = [[3.15e7 * 1e9, 'billion years'], [3.15e7 * 1e6, 'million years'], [3.15e7, 'years'], [86400, 'days'], [3600, 'hours'], [60, 'minutes'], [1, 'seconds']]
  if (sec < 1) return 'instantly'
  for (const [s, n] of units) if (sec >= s) return `${Math.round(sec / s).toLocaleString()} ${n}`
  return 'instantly'
}

const pick = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n

/** Rough, honest crack-time estimate plus a passphrase generator. Nothing is sent anywhere. */
export function PasswordLab() {
  const [pw, setPw] = useState('Summer2024!')
  const [show, setShow] = useState(true)
  const [words, setWords] = useState(5)
  const [copied, setCopied] = useState(false)
  const { bits, findings } = useMemo(() => analyse(pw), [pw])
  const guesses = Math.pow(2, bits) / 2
  const score = bits < 28 ? 0 : bits < 45 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4
  const labels = ['Very weak', 'Weak', 'Fair', 'Strong', 'Excellent']

  const generate = () => {
    const ws = Array.from({ length: words }, () => WORDS[pick(WORDS.length)])
    setPw(ws.join('-') + '-' + pick(100))
    setShow(true)
  }
  const copy = async () => {
    await navigator.clipboard.writeText(pw).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="exp exp--pw">
      <div className="pw__input">
        <label htmlFor="pw-in" className="sr-only">Password to test</label>
        <input id="pw-in" type={show ? 'text' : 'password'} value={pw} spellCheck={false} autoComplete="off" onChange={(e) => setPw(e.target.value)} placeholder="Type a password…" />
        <button type="button" className="pw__icon" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
        <button type="button" className="pw__icon" onClick={copy} aria-label="Copy password">{copied ? <Check size={16} /> : <Copy size={16} />}</button>
      </div>

      <div className="pw__meter" data-score={score} aria-live="polite">
        <div className="pw__bars" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={i <= score && pw ? 'on' : ''} />)}</div>
        <strong>{pw ? labels[score] : '—'}</strong>
        <span className="mono">≈ {Math.round(bits)} bits · {pw.length} chars</span>
      </div>

      <div className="pw__grid">
        <div>
          <span className="label">Time to crack, on average</span>
          <ul className="pw__attacks">
            {ATTACKS.map((a) => (
              <li key={a.name}>
                <span><strong>{a.name}</strong><small className="mono">{a.note}</small></span>
                <span className="pw__time">{pw ? human(guesses / a.rate) : '—'}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <span className="label">What an attacker notices</span>
          <ul className="pw__findings">{(pw ? findings : ['Type something to analyse it.']).map((f) => <li key={f}>{f}</li>)}</ul>
          <div className="pw__gen">
            <span className="label">Passphrase generator · {words} words</span>
            <input type="range" min={3} max={8} value={words} onChange={(e) => setWords(+e.target.value)} aria-label="Number of words" />
            <button type="button" className="btn btn--solid btn--sm" onClick={generate}><Dices size={14} aria-hidden="true" /> Generate</button>
          </div>
        </div>
      </div>
      <p className="exp__hint">
        Estimates are deliberately rough: character-pool entropy, then penalties for the patterns real cracking tools
        try first. Random words from {WORDS.length} options give ~{Math.log2(WORDS.length).toFixed(1)} bits each, picked
        with <code>crypto.getRandomValues</code>. Don't paste a password you actually use — even though nothing leaves this page.
      </p>
    </div>
  )
}
