import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Shuffle } from 'lucide-react'

type Op = { c?: [number, number]; s?: [number, number]; w?: [number, number] } // compare, swap, write(index, value)
type Algo = { id: string; name: string; big: string; fn: (a: number[]) => Generator<Op> }

function* bubble(a: number[]): Generator<Op> {
  for (let n = a.length; n > 1; n--) {
    let swapped = false
    for (let i = 1; i < n; i++) {
      yield { c: [i - 1, i] }
      if (a[i - 1] > a[i]) { [a[i - 1], a[i]] = [a[i], a[i - 1]]; swapped = true; yield { s: [i - 1, i] } }
    }
    if (!swapped) return
  }
}
function* insertion(a: number[]): Generator<Op> {
  for (let i = 1; i < a.length; i++)
    for (let j = i; j > 0; j--) {
      yield { c: [j - 1, j] }
      if (a[j - 1] <= a[j]) break
      ;[a[j - 1], a[j]] = [a[j], a[j - 1]]
      yield { s: [j - 1, j] }
    }
}
function* selection(a: number[]): Generator<Op> {
  for (let i = 0; i < a.length - 1; i++) {
    let m = i
    for (let j = i + 1; j < a.length; j++) { yield { c: [m, j] }; if (a[j] < a[m]) m = j }
    if (m !== i) { [a[i], a[m]] = [a[m], a[i]]; yield { s: [i, m] } }
  }
}
function* merge(a: number[], lo = 0, hi = a.length): Generator<Op> {
  if (hi - lo < 2) return
  const mid = (lo + hi) >> 1
  yield* merge(a, lo, mid)
  yield* merge(a, mid, hi)
  const tmp: number[] = []
  let i = lo, j = mid
  while (i < mid && j < hi) { yield { c: [i, j] }; tmp.push(a[i] <= a[j] ? a[i++] : a[j++]) }
  while (i < mid) tmp.push(a[i++])
  while (j < hi) tmp.push(a[j++])
  for (let k = 0; k < tmp.length; k++) { a[lo + k] = tmp[k]; yield { w: [lo + k, tmp[k]] } }
}
function* quick(a: number[], lo = 0, hi = a.length - 1): Generator<Op> {
  if (lo >= hi) return
  const m = (lo + hi) >> 1
  ;[a[m], a[hi]] = [a[hi], a[m]]
  yield { s: [m, hi] }
  let p = lo
  for (let i = lo; i < hi; i++) {
    yield { c: [i, hi] }
    if (a[i] < a[hi]) { [a[i], a[p]] = [a[p], a[i]]; yield { s: [i, p] }; p++ }
  }
  ;[a[p], a[hi]] = [a[hi], a[p]]
  yield { s: [p, hi] }
  yield* quick(a, lo, p - 1)
  yield* quick(a, p + 1, hi)
}
function* heap(a: number[]): Generator<Op> {
  const n = a.length
  function* sift(i: number, end: number): Generator<Op> {
    for (;;) {
      const l = 2 * i + 1, r = l + 1
      let m = i
      if (l < end) { yield { c: [m, l] }; if (a[l] > a[m]) m = l }
      if (r < end) { yield { c: [m, r] }; if (a[r] > a[m]) m = r }
      if (m === i) return
      ;[a[i], a[m]] = [a[m], a[i]]
      yield { s: [i, m] }
      i = m
    }
  }
  for (let i = (n >> 1) - 1; i >= 0; i--) yield* sift(i, n)
  for (let end = n - 1; end > 0; end--) { [a[0], a[end]] = [a[end], a[0]]; yield { s: [0, end] }; yield* sift(0, end) }
}

const ALGOS: Algo[] = [
  { id: 'bubble', name: 'Bubble', big: 'O(n²)', fn: bubble },
  { id: 'insertion', name: 'Insertion', big: 'O(n²)', fn: insertion },
  { id: 'selection', name: 'Selection', big: 'O(n²)', fn: selection },
  { id: 'merge', name: 'Merge', big: 'O(n log n)', fn: (a) => merge(a) },
  { id: 'quick', name: 'Quick', big: 'O(n log n)', fn: (a) => quick(a) },
  { id: 'heap', name: 'Heap', big: 'O(n log n)', fn: heap },
]
type Shape = 'random' | 'nearly' | 'reversed' | 'few'

function makeData(n: number, shape: Shape) {
  const a = Array.from({ length: n }, (_, i) => i + 1)
  const r = (k: number) => Math.floor(Math.random() * k)
  if (shape === 'reversed') return a.reverse()
  if (shape === 'few') return a.map(() => (r(4) + 1) * Math.ceil(n / 4))
  if (shape === 'nearly') { for (let k = 0; k < Math.max(2, n / 12); k++) { const i = r(n), j = Math.min(n - 1, i + 1 + r(3)); [a[i], a[j]] = [a[j], a[i]] } return a }
  for (let i = n - 1; i > 0; i--) { const j = r(i + 1); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

interface Lane { algo: Algo; arr: number[]; gen: Generator<Op>; comps: number; swaps: number; done: boolean; hl: number[]; place?: number }
type LaneView = { id: string; name: string; big: string; comps: number; swaps: number; done: boolean; place?: number }

function buildLanes(picked: string[], size: number, shape: Shape): Lane[] {
  const data = makeData(size, shape)
  return ALGOS.filter((a) => picked.includes(a.id)).map((algo) => {
    const arr = data.slice()
    return { algo, arr, gen: algo.fn(arr), comps: 0, swaps: 0, done: false, hl: [] }
  })
}
const snapshot = (ls: Lane[]): LaneView[] =>
  ls.map((l) => ({ id: l.algo.id, name: l.algo.name, big: l.algo.big, comps: l.comps, swaps: l.swaps, done: l.done, place: l.place }))

/** Several algorithms sort identical data at the same "operations per frame" budget. */
export function SortingRace() {
  const [picked, setPicked] = useState(['bubble', 'insertion', 'merge', 'quick'])
  const [size, setSize] = useState(60)
  const [shape, setShape] = useState<Shape>('random')
  const [speed, setSpeed] = useState(3)
  const [playing, setPlaying] = useState(false)
  const [initial] = useState(() => buildLanes(['bubble', 'insertion', 'merge', 'quick'], 60, 'random'))
  const lanes = useRef<Lane[]>(initial)
  const [view, setView] = useState<LaneView[]>(() => snapshot(initial))
  const canvases = useRef<(HTMLCanvasElement | null)[]>([])
  const finished = useRef(0)
  const raf = useRef(0)

  // Rebuilt from event handlers (not an effect) whenever racers, size or data shape change
  const setup = (p = picked, n = size, sh = shape) => {
    cancelAnimationFrame(raf.current)
    setPlaying(false)
    finished.current = 0
    lanes.current = buildLanes(p, n, sh)
    setView(snapshot(lanes.current))
  }

  const paint = () => {
    lanes.current.forEach((l, k) => {
      const c = canvases.current[k]
      if (!c) return
      const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio, 2)
      if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr }
      const g = c.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      const n = l.arr.length, bw = w / n, max = Math.max(...l.arr)
      for (let i = 0; i < n; i++) {
        const bh = (l.arr[i] / max) * (h - 4)
        g.fillStyle = l.done ? '#75845A' : l.hl.includes(i) ? '#B66E4D' : '#20211E'
        g.fillRect(i * bw + (bw > 4 ? 1 : 0), h - bh, Math.max(1, bw - (bw > 4 ? 2 : 0)), bh)
      }
    })
  }
  useEffect(paint)

  useEffect(() => {
    if (!playing) return
    const ops = [1, 2, 5, 12, 30, 80][speed]
    const tick = () => {
      let alive = false
      for (const l of lanes.current) {
        if (l.done) continue
        alive = true
        for (let k = 0; k < ops; k++) {
          const r = l.gen.next()
          if (r.done) { l.done = true; l.hl = []; l.place = ++finished.current; break }
          const op = r.value
          if (op.c) { l.comps++; l.hl = op.c }
          if (op.s) { l.swaps++; l.hl = op.s }
          if (op.w) { l.swaps++; l.hl = [op.w[0]] }
        }
      }
      paint()
      setView(snapshot(lanes.current))
      if (alive) raf.current = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, speed])

  const toggle = (id: string) => {
    const next = picked.includes(id) ? (picked.length > 1 ? picked.filter((x) => x !== id) : picked) : picked.length < 4 ? [...picked, id] : picked
    setPicked(next)
    setup(next)
  }
  const allDone = view.length > 0 && view.every((l) => l.done)

  return (
    <div className="exp exp--sort">
      <div className="path__bar">
        <div className="field">
          <span className="label">Racers (pick up to 4)</span>
          <div className="type__btns">
            {ALGOS.map((a) => (
              <button key={a.id} type="button" className={`chip${picked.includes(a.id) ? ' is-on' : ''}`} aria-pressed={picked.includes(a.id)} onClick={() => toggle(a.id)}>{a.name}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Starting data</span>
          <div className="type__btns">
            {(['random', 'nearly', 'reversed', 'few'] as Shape[]).map((s) => (
              <button key={s} type="button" className={`chip${shape === s ? ' is-on' : ''}`} aria-pressed={shape === s} onClick={() => { setShape(s); setup(picked, size, s) }}>
                {s === 'nearly' ? 'Nearly sorted' : s === 'few' ? 'Few unique' : s[0].toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>
        <label className="field"><span className="label">Items · {size}</span><input type="range" min={10} max={160} step={10} value={size} onChange={(e) => { setSize(+e.target.value); setup(picked, +e.target.value) }} /></label>
        <label className="field"><span className="label">Speed</span><input type="range" min={0} max={5} value={speed} onChange={(e) => setSpeed(+e.target.value)} /></label>
      </div>

      <div className="sort__lanes" style={{ ['--lanes' as string]: view.length }}>
        {view.map((l, k) => (
          <div key={l.id} className={`sort__lane${l.done ? ' is-done' : ''}`}>
            <div className="sort__head">
              <strong>{l.name}</strong>
              <span className="mono">{l.big}</span>
              {l.place && <span className={`sort__place p${l.place}`}>{['', '1st', '2nd', '3rd', '4th'][l.place]}</span>}
            </div>
            <canvas ref={(el) => { canvases.current[k] = el }} className="sort__canvas" aria-hidden="true" />
            <div className="sort__stats mono"><span>compares <b>{l.comps}</b></span><span>moves <b>{l.swaps}</b></span></div>
          </div>
        ))}
      </div>

      <div className="path__foot">
        <div className="type__btns">
          <button type="button" className="btn btn--solid btn--sm" onClick={() => (allDone ? (setup(), setTimeout(() => setPlaying(true), 0)) : setPlaying((p) => !p))}>
            {playing ? <><Pause size={14} aria-hidden="true" /> Pause</> : <><Play size={14} aria-hidden="true" /> {allDone ? 'Race again' : 'Start race'}</>}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setup()}><Shuffle size={14} aria-hidden="true" /> New data</button>
        </div>
        <p className="path__stats mono">every lane gets the same number of operations per frame</p>
      </div>
      <p className="exp__hint">
        Try “Nearly sorted”: insertion sort suddenly wins, because it only does work where things are out of place.
        Then try “Reversed”, where it does the most work possible. Big-O describes the trend, not every race.
      </p>
    </div>
  )
}
