import { Link } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, Wind, Music } from 'lucide-react'

const NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const SCALES: Record<string, { name: string; steps: number[] }> = {
  penta: { name: 'Pentatonic', steps: [0, 2, 4, 7, 9] },
  hira: { name: 'Hirajoshi', steps: [0, 2, 3, 7, 8] },
  minor: { name: 'Minor', steps: [0, 2, 3, 5, 7, 8, 10] },
  lydian: { name: 'Lydian', steps: [0, 2, 4, 6, 7, 9, 11] },
  whole: { name: 'Whole-tone', steps: [0, 2, 4, 6, 8, 10] },
}
const ROOT = 50 // MIDI D3

function notesFor(scale: string, n: number) {
  const st = SCALES[scale].steps
  return Array.from({ length: n }, (_, i) => ROOT + 12 * Math.floor(i / st.length) + st[i % st.length])
}
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12)
const nameOf = (m: number) => NOTE[m % 12] + (Math.floor(m / 12) - 1)

/** Karplus–Strong plucked string. `damp` closer to 0.5 rings longer. */
function pluckBuffer(ctx: AudioContext, freq: number, sustain: number) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * (1.2 + sustain * 3))
  const buf = ctx.createBuffer(1, len, sr)
  const d = buf.getChannelData(0)
  const period = Math.max(2, Math.round(sr / freq))
  const ring = new Float32Array(period).map(() => Math.random() * 2 - 1)
  const damp = 0.494 + sustain * 0.0055
  for (let i = 0; i < len; i++) {
    const k = i % period
    const v = ring[k]
    ring[k] = damp * (v + ring[(k + 1) % period])
    d[i] = v * 0.33
  }
  return buf
}
function impulse(ctx: AudioContext, seconds: number) {
  const len = Math.floor(ctx.sampleRate * seconds)
  const b = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  return b
}

interface Ring { x: number; y: number; r: number; a: number }
interface Mote { x: number; y: number; v: number; l: number }

export function PluckStrings() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [count, setCount] = useState(9)
  const [scale, setScale] = useState('penta')
  const [sustain, setSustain] = useState(0.5)
  const [reverb, setReverb] = useState(0.35)
  const [wind, setWind] = useState(false)
  const [sound, setSound] = useState(false)
  const [lastNote, setLastNote] = useState('—')
  const [plucks, setPlucks] = useState(0)

  const amp = useRef(new Float32Array(13))
  const phase = useRef(new Float32Array(13))
  const rings = useRef<Ring[]>([])
  const motes = useRef<Mote[]>([])
  const last = useRef<{ x: number; t: number } | null>(null)
  const audio = useRef<{ ctx: AudioContext; dry: GainNode; wet: GainNode; bufs: AudioBuffer[] } | null>(null)
  const notes = notesFor(scale, count)
  const live = useRef({ count, notes, wind })
  useEffect(() => { live.current = { count, notes, wind } })

  // (Re)build note buffers when tuning, count or sustain changes
  useEffect(() => {
    const a = audio.current
    if (a) a.bufs = notes.map((m) => pluckBuffer(a.ctx, hz(m), sustain))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scale, count, sustain])
  useEffect(() => {
    const a = audio.current
    if (a) { a.wet.gain.value = reverb; a.dry.gain.value = 1 - reverb * 0.5 }
  }, [reverb])

  const pluck = (i: number, strength = 1, y?: number) => {
    const { count: n, notes: ns } = live.current
    if (i < 0 || i >= n) return
    amp.current[i] = Math.min(1, amp.current[i] + 0.9 * strength)
    const c = canvasRef.current
    if (c) rings.current.push({ x: ((i + 0.5) / n) * c.clientWidth, y: y ?? c.clientHeight / 2, r: 4, a: 0.8 * strength + 0.2 })
    setPlucks((p) => p + 1)
    setLastNote(nameOf(ns[i]))
    const a = audio.current
    if (a && a.ctx.state === 'running' && a.bufs[i]) {
      const src = a.ctx.createBufferSource()
      const g = a.ctx.createGain()
      const pan = a.ctx.createStereoPanner()
      pan.pan.value = (i / Math.max(1, n - 1)) * 1.2 - 0.6
      g.gain.value = 0.25 + 0.6 * strength
      src.buffer = a.bufs[i]
      src.connect(g).connect(pan)
      pan.connect(a.dry)
      pan.connect(a.wet)
      src.start()
    }
  }

  const toggleSound = async () => {
    if (!audio.current) {
      const ctx = new AudioContext()
      const comp = ctx.createDynamicsCompressor()
      comp.connect(ctx.destination)
      const dry = ctx.createGain()
      const wet = ctx.createGain()
      const conv = ctx.createConvolver()
      conv.buffer = impulse(ctx, 2.6)
      dry.connect(comp)
      wet.connect(conv).connect(comp)
      wet.gain.value = reverb
      dry.gain.value = 1 - reverb * 0.5
      audio.current = { ctx, dry, wet, bufs: notes.map((m) => pluckBuffer(ctx, hz(m), sustain)) }
    }
    const { ctx } = audio.current
    if (sound) await ctx.suspend()
    else await ctx.resume()
    setSound(ctx.state === 'running')
  }
  useEffect(() => () => void audio.current?.ctx.close(), [])

  const strum = (down = true) => {
    const n = live.current.count
    for (let k = 0; k < n; k++) setTimeout(() => pluck(down ? k : n - 1 - k, 0.7), k * 45)
  }

  // Render + wind loop
  useEffect(() => {
    const cvs = canvasRef.current!
    const g = cvs.getContext('2d')!
    let raf = 0
    let visible = true
    let gustT = 0
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      cancelAnimationFrame(raf)
      if (visible) raf = requestAnimationFrame(draw)
    })
    io.observe(cvs)
    const draw = () => {
      const { count: n, notes: ns, wind: w } = live.current
      const dpr = Math.min(devicePixelRatio, 2)
      const W = cvs.clientWidth, H = cvs.clientHeight
      if (cvs.width !== Math.round(W * dpr) || cvs.height !== Math.round(H * dpr)) { cvs.width = W * dpr; cvs.height = H * dpr }
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)

      // flat pale disc behind the strings (no glow)
      g.fillStyle = 'rgba(117,132,90,0.09)'
      g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.42, 0, Math.PI * 2); g.fill()

      // wind motes
      if (w) {
        if (motes.current.length < 90) motes.current.push({ x: -10, y: Math.random() * H, v: 1.5 + Math.random() * 3, l: 8 + Math.random() * 18 })
        gustT += 0.016
        if (Math.random() < 0.025 + Math.sin(gustT) * 0.015) pluck(Math.floor(Math.random() * n), 0.25 + Math.random() * 0.4, Math.random() * H)
      }
      g.strokeStyle = 'rgba(32,33,30,0.22)'
      g.lineWidth = 1
      motes.current = motes.current.filter((m) => {
        m.x += m.v * (w ? 1 : 2.5)
        g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.l, m.y + Math.sin(m.x / 40) * 2); g.stroke()
        return m.x - m.l < W
      })

      // strings
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n) * W
        const a = amp.current[i]
        phase.current[i] += 0.5 + i * 0.035
        amp.current[i] *= 0.968
        g.beginPath()
        for (let y = 16; y <= H - 26; y += 5) {
          const env = Math.sin(((y - 16) / (H - 42)) * Math.PI)
          g.lineTo(x + Math.sin(phase.current[i]) * a * 20 * env, y)
        }
        g.strokeStyle = a > 0.04 ? `rgba(117,132,90,${0.55 + a * 0.45})` : '#20211E'
        g.lineWidth = 1 + a * 2
        g.stroke()
                g.fillStyle = '#20211E'
        g.beginPath(); g.arc(x, 14, 2.2, 0, Math.PI * 2); g.fill()
        g.fillStyle = '#77776F'
        g.font = '10px "Geist Mono Variable", monospace'
        g.textAlign = 'center'
        g.fillText(nameOf(ns[i]), x, H - 8)
      }

      // pluck rings
      rings.current = rings.current.filter((r) => {
        r.r += 2.2; r.a *= 0.94
        g.strokeStyle = `rgba(182,110,77,${r.a})`
        g.lineWidth = 1.2
        g.beginPath(); g.arc(r.x, r.y, r.r, 0, Math.PI * 2); g.stroke()
        return r.a > 0.03
      })
      if (visible) raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); io.disconnect() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onMove = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect()
    const x = e.clientX - r.left
    const t = performance.now()
    const prev = last.current
    const n = live.current.count
    if (prev) {
      for (let i = 0; i < n; i++) {
        const sx = ((i + 0.5) / n) * r.width
        // half-open interval so a sample landing exactly on a string still counts, once
        if ((prev.x < sx && x >= sx) || (prev.x > sx && x <= sx)) {
          const speed = Math.abs(x - prev.x) / Math.max(1, t - prev.t)
          pluck(i, Math.min(1, 0.35 + speed * 0.4), e.clientY - r.top)
        }
      }
    }
    last.current = { x, t }
  }
  const KEYS = '1234567890qwe'
  const onKey = (e: React.KeyboardEvent) => {
    const i = KEYS.indexOf(e.key.toLowerCase())
    if (i >= 0 && i < count) { e.preventDefault(); pluck(i) }
    if (e.key === ' ') { e.preventDefault(); strum() }
  }

  return (
    <div className="exp exp--pluck">
      <div className="path__bar">
        <div className="field">
          <span className="label">Tuning</span>
          <div className="type__btns">
            {Object.entries(SCALES).map(([id, s]) => (
              <button key={id} type="button" className={`chip${scale === id ? ' is-on' : ''}`} aria-pressed={scale === id} onClick={() => setScale(id)}>{s.name}</button>
            ))}
          </div>
        </div>
        <label className="field"><span className="label">Strings · {count}</span><input type="range" min={5} max={13} value={count} onChange={(e) => setCount(+e.target.value)} /></label>
        <label className="field"><span className="label">Sustain</span><input type="range" min={0} max={1} step={0.05} value={sustain} onChange={(e) => setSustain(+e.target.value)} /></label>
        <label className="field"><span className="label">Room</span><input type="range" min={0} max={0.9} step={0.05} value={reverb} onChange={(e) => setReverb(+e.target.value)} /></label>
      </div>

      <div className="pluck__stage">
        <canvas
          ref={canvasRef}
          className="pluck__canvas"
          tabIndex={0}
          role="application"
          aria-label={`${count} strings. Drag across them, press 1 to ${KEYS[count - 1]} to pluck, or Space to strum.`}
          onPointerMove={onMove}
          onPointerLeave={() => (last.current = null)}
          onPointerDown={(e) => { last.current = null; onMove(e) }}
          onKeyDown={onKey}
        />
        <div className="pluck__readout mono" aria-live="polite">
          <span>note <b>{lastNote}</b></span>
          <span>plucks <b>{plucks}</b></span>
          {!sound && <span className="pluck__muted">sound is off</span>}
        </div>
      </div>

      <div className="path__foot">
        <div className="type__btns">
          <button type="button" className={`btn btn--sm ${sound ? 'btn--solid' : 'btn--ghost'}`} aria-pressed={sound} onClick={toggleSound}>
            {sound ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />} Sound {sound ? 'on' : 'off'}
          </button>
          <button type="button" className={`btn btn--sm ${wind ? 'btn--solid' : 'btn--ghost'}`} aria-pressed={wind} onClick={() => setWind((w) => !w)}>
            <Wind size={14} aria-hidden="true" /> Wind {wind ? 'on' : 'off'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => strum(true)}><Music size={14} aria-hidden="true" /> Strum</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => strum(false)}>Strum ↑</button>
        </div>
      </div>
      <p className="exp__hint">
        Drag across the strings: a fast sweep plucks hard, a slow one plucks softly. Keys 1–0 (then Q W E) pluck single
        strings and Space strums. Turn on wind and the strings play themselves. The sound is a Karplus–Strong pluck
        through a generated room, all in your browser. The full instrument is <Link className="ulink" to="/projects/sora">Sora</Link>.
      </p>
    </div>
  )
}
