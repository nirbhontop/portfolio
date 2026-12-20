import { useCallback, useEffect, useRef, useState } from 'react'
import { Play, Eraser, Shuffle, RotateCcw } from 'lucide-react'

type Algo = 'astar' | 'dijkstra' | 'bfs' | 'greedy'
type Tool = 'wall' | 'weight' | 'erase'
const ALGOS: { id: Algo; name: string; note: string }[] = [
  { id: 'astar', name: 'A*', note: 'Cost so far + distance left. Shortest path, explores little.' },
  { id: 'dijkstra', name: 'Dijkstra', note: 'Expands by cost so far. Shortest path, respects weights.' },
  { id: 'bfs', name: 'BFS', note: 'Ripples outward evenly. Shortest by steps, ignores weights.' },
  { id: 'greedy', name: 'Greedy', note: 'Rushes toward the goal. Fast, but not always shortest.' },
]
const EMPTY = 0, WALL = 1, WEIGHT = 2
const WEIGHT_COST = 5

/** Binary heap keyed by priority — keeps Dijkstra/A* honest on bigger grids. */
class Heap {
  a: [number, number][] = []
  push(p: number, v: number) {
    const a = this.a
    a.push([p, v])
    let i = a.length - 1
    while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j }
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop()!
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = i * 2 + 1, r = l + 1
        let m = i
        if (l < a.length && a[l][0] < a[m][0]) m = l
        if (r < a.length && a[r][0] < a[m][0]) m = r
        if (m === i) break
        ;[a[i], a[m]] = [a[m], a[i]]; i = m
      }
    }
    return top[1]
  }
  get size() { return this.a.length }
}

function solve(grid: Uint8Array, cols: number, rows: number, s: number, t: number, algo: Algo) {
  const n = cols * rows
  const dist = new Float64Array(n).fill(Infinity)
  const prev = new Int32Array(n).fill(-1)
  const done = new Uint8Array(n)
  const order: number[] = []
  const h = (i: number) => Math.abs((i % cols) - (t % cols)) + Math.abs(((i / cols) | 0) - ((t / cols) | 0))
  const cost = (i: number) => (algo === 'bfs' ? 1 : grid[i] === WEIGHT ? WEIGHT_COST : 1)
  const heap = new Heap()
  dist[s] = 0
  heap.push(0, s)
  while (heap.size) {
    const u = heap.pop()
    if (done[u]) continue
    done[u] = 1
    order.push(u)
    if (u === t) break
    const x = u % cols, y = (u / cols) | 0
    const nb = [x > 0 ? u - 1 : -1, x < cols - 1 ? u + 1 : -1, y > 0 ? u - cols : -1, y < rows - 1 ? u + cols : -1]
    for (const v of nb) {
      if (v < 0 || grid[v] === WALL || done[v]) continue
      const nd = dist[u] + cost(v)
      if (nd < dist[v]) {
        dist[v] = nd
        prev[v] = u
        const p = algo === 'astar' ? nd + h(v) : algo === 'greedy' ? h(v) : algo === 'bfs' ? nd + order.length * 1e-9 : nd
        heap.push(p, v)
      }
    }
  }
  const path: number[] = []
  if (prev[t] !== -1 || s === t) for (let c = t; c !== -1; c = prev[c]) path.unshift(c)
  let pathCost = 0
  for (const c of path.slice(1)) pathCost += grid[c] === WEIGHT ? WEIGHT_COST : 1
  return { order, path, pathCost }
}

/** Recursive division: split the area with a wall, leave one gap, recurse into both halves. */
function makeMaze(cols: number, rows: number, s: number, t: number) {
  const gr = new Uint8Array(cols * rows)
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const divide = (x: number, y: number, w: number, h: number) => {
    if (w < 3 || h < 3) return
    const horiz = w < h ? true : h < w ? false : rnd(2) === 0
    if (horiz) {
      const wy = y + 1 + 2 * rnd(Math.max(1, (h - 2) >> 1))
      const gx = x + 2 * rnd(Math.max(1, (w + 1) >> 1))
      for (let i = x; i < x + w; i++) if (i !== gx && wy < y + h) gr[wy * cols + i] = WALL
      divide(x, y, w, wy - y)
      divide(x, wy + 1, w, y + h - wy - 1)
    } else {
      const wx = x + 1 + 2 * rnd(Math.max(1, (w - 2) >> 1))
      const gy = y + 2 * rnd(Math.max(1, (h + 1) >> 1))
      for (let j = y; j < y + h; j++) if (j !== gy && wx < x + w) gr[j * cols + wx] = WALL
      divide(x, y, wx - x, h)
      divide(wx + 1, y, x + w - wx - 1, h)
    }
  }
  divide(0, 0, cols, rows)
  gr[s] = gr[t] = EMPTY
  return gr
}

const C = { bg: '#F7F6F2', line: '#E5E3DC', wall: '#20211E', weight: '#E8D6C9', visit: '#DCE2CF', front: '#B9C6A0', path: '#B66E4D', s: '#75845A', t: '#B66E4D' }

export function Pathfinder() {
  const cvs = useRef<HTMLCanvasElement>(null)
  // real size is set by the ResizeObserver on mount
  const dims = useRef({ cols: 0, rows: 0, cell: 20 })
  const grid = useRef(new Uint8Array(0))
  const ends = useRef({ s: 0, t: 1 })
  const visited = useRef(new Set<number>())
  const pathCells = useRef<number[]>([])
  const anim = useRef(0)
  const drag = useRef<null | 'paint' | 's' | 't'>(null)
  const [algo, setAlgo] = useState<Algo>('astar')
  const [tool, setTool] = useState<Tool>('wall')
  const [speed, setSpeed] = useState(4)
  const [stats, setStats] = useState<{ visited: number; length: number; cost: number; found: boolean } | null>(null)
  const [running, setRunning] = useState(false)

  const draw = useCallback(() => {
    const c = cvs.current
    if (!c) return
    const { cols, rows, cell } = dims.current
    const dpr = Math.min(devicePixelRatio, 2)
    c.width = cols * cell * dpr
    c.height = rows * cell * dpr
    const g = c.getContext('2d')!
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.fillStyle = C.bg
    g.fillRect(0, 0, cols * cell, rows * cell)
    const onPath = new Set(pathCells.current)
    for (let i = 0; i < cols * rows; i++) {
      const x = (i % cols) * cell, y = ((i / cols) | 0) * cell
      let f: string | null = null
      if (grid.current[i] === WALL) f = C.wall
      else if (onPath.has(i)) f = C.path
      else if (visited.current.has(i)) f = C.visit
      else if (grid.current[i] === WEIGHT) f = C.weight
      if (f) { g.fillStyle = f; g.fillRect(x, y, cell, cell) }
      if (grid.current[i] === WEIGHT && grid.current[i] !== WALL) {
        g.fillStyle = onPath.has(i) ? '#F7F6F2' : '#8a4a2e'
        g.font = `${cell * 0.5}px "Geist Mono Variable", monospace`
        g.textAlign = 'center'; g.textBaseline = 'middle'
        g.fillText(String(WEIGHT_COST), x + cell / 2, y + cell / 2 + 1)
      }
    }
    g.strokeStyle = C.line
    g.lineWidth = 1
    g.beginPath()
    for (let x = 0; x <= cols; x++) { g.moveTo(x * cell + 0.5, 0); g.lineTo(x * cell + 0.5, rows * cell) }
    for (let y = 0; y <= rows; y++) { g.moveTo(0, y * cell + 0.5); g.lineTo(cols * cell, y * cell + 0.5) }
    g.stroke()
    for (const [k, col, label] of [['s', C.s, 'S'], ['t', C.t, 'T']] as const) {
      const i = ends.current[k]
      const x = (i % cols) * cell + cell / 2, y = ((i / cols) | 0) * cell + cell / 2
      g.fillStyle = col
      g.beginPath(); g.arc(x, y, cell * 0.42, 0, Math.PI * 2); g.fill()
      g.fillStyle = '#F7F6F2'
      g.font = `600 ${cell * 0.5}px "Geist Variable", sans-serif`
      g.textAlign = 'center'; g.textBaseline = 'middle'
      g.fillText(label, x, y + 1)
    }
  }, [])

  const clearRun = useCallback(() => {
    cancelAnimationFrame(anim.current)
    visited.current = new Set()
    pathCells.current = []
    setStats(null)
    setRunning(false)
  }, [])

  // Fit the grid to the container width
  useEffect(() => {
    const c = cvs.current!
    const fit = () => {
      const w = c.parentElement!.clientWidth
      const cell = w < 500 ? 18 : 22
      const cols = Math.max(14, Math.floor(w / cell))
      const rows = w < 500 ? 22 : 18
      if (cols === dims.current.cols && rows === dims.current.rows) return draw()
      dims.current = { cols, rows, cell: w / cols }
      const mid = (rows / 2) | 0
      ends.current = { s: mid * cols + 2, t: mid * cols + cols - 3 }
      grid.current = makeMaze(cols, rows, ends.current.s, ends.current.t) // open on a maze, not an empty grid
      clearRun()
      draw()
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(c.parentElement!)
    return () => { ro.disconnect(); cancelAnimationFrame(anim.current) }
  }, [draw, clearRun])

  const cellAt = (e: React.PointerEvent) => {
    const r = cvs.current!.getBoundingClientRect()
    const { cols, rows } = dims.current
    const x = Math.floor(((e.clientX - r.left) / r.width) * cols)
    const y = Math.floor(((e.clientY - r.top) / r.height) * rows)
    return x < 0 || y < 0 || x >= cols || y >= rows ? -1 : y * cols + x
  }
  const paint = (i: number) => {
    if (i < 0 || i === ends.current.s || i === ends.current.t) return
    grid.current[i] = tool === 'wall' ? WALL : tool === 'weight' ? WEIGHT : EMPTY
  }
  const onDown = (e: React.PointerEvent) => {
    if (running) return
    const i = cellAt(e)
    if (i < 0) return
    cvs.current!.setPointerCapture(e.pointerId)
    clearRun()
    drag.current = i === ends.current.s ? 's' : i === ends.current.t ? 't' : 'paint'
    if (drag.current === 'paint') paint(i)
    draw()
  }
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const i = cellAt(e)
    if (i < 0) return
    if (drag.current === 'paint') paint(i)
    else if (grid.current[i] !== WALL && i !== ends.current[drag.current === 's' ? 't' : 's']) ends.current[drag.current] = i
    draw()
  }

  const run = () => {
    clearRun()
    const { cols, rows } = dims.current
    const { order, path, pathCost } = solve(grid.current, cols, rows, ends.current.s, ends.current.t, algo)
    setRunning(true)
    let k = 0
    const perFrame = [1, 2, 4, 8, 20, 60][speed]
    const step = () => {
      for (let j = 0; j < perFrame && k < order.length; j++) visited.current.add(order[k++])
      if (k < order.length) { draw(); anim.current = requestAnimationFrame(step); return }
      let p = 0
      const walk = () => {
        pathCells.current = path.slice(0, ++p)
        draw()
        if (p < path.length) anim.current = requestAnimationFrame(walk)
        else { setRunning(false); setStats({ visited: order.length, length: Math.max(0, path.length - 1), cost: pathCost, found: path.length > 0 }) }
      }
      walk()
    }
    step()
  }

  const maze = () => {
    clearRun()
    const { cols, rows } = dims.current
    grid.current = makeMaze(cols, rows, ends.current.s, ends.current.t)
    draw()
  }
  const scatter = () => {
    clearRun()
    grid.current = grid.current.map((v, i) => (i === ends.current.s || i === ends.current.t ? EMPTY : Math.random() < 0.12 ? WEIGHT : v === WEIGHT ? EMPTY : v))
    draw()
  }
  const reset = () => { clearRun(); grid.current = new Uint8Array(grid.current.length); draw() }

  const current = ALGOS.find((a) => a.id === algo)!

  return (
    <div className="exp exp--path">
      <div className="path__bar">
        <div className="field">
          <span className="label">Algorithm</span>
          <div className="type__btns">
            {ALGOS.map((a) => (
              <button key={a.id} type="button" className={`chip${algo === a.id ? ' is-on' : ''}`} aria-pressed={algo === a.id} onClick={() => { setAlgo(a.id); clearRun(); draw() }}>{a.name}</button>
            ))}
          </div>
        </div>
        <div className="field">
          <span className="label">Brush</span>
          <div className="type__btns">
            {(['wall', 'weight', 'erase'] as Tool[]).map((t) => (
              <button key={t} type="button" className={`chip${tool === t ? ' is-on' : ''}`} aria-pressed={tool === t} onClick={() => setTool(t)}>
                {t === 'wall' ? 'Wall' : t === 'weight' ? `Mud (cost ${WEIGHT_COST})` : 'Erase'}
              </button>
            ))}
          </div>
        </div>
        <label className="field path__speed">
          <span className="label">Speed</span>
          <input type="range" min={0} max={5} value={speed} onChange={(e) => setSpeed(+e.target.value)} />
        </label>
      </div>

      <div className="path__stage">
        <canvas ref={cvs} className="path__canvas" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
          role="img" aria-label="Pathfinding grid. Drag to draw walls; drag S or T to move start and target." />
      </div>

      <div className="path__foot">
        <div className="type__btns">
          <button type="button" className="btn btn--solid btn--sm" onClick={run} disabled={running}><Play size={14} aria-hidden="true" /> Find path</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={maze} disabled={running}><Shuffle size={14} aria-hidden="true" /> Maze</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={scatter} disabled={running}>Scatter mud</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => { clearRun(); draw() }} disabled={running}><RotateCcw size={14} aria-hidden="true" /> Clear path</button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={reset} disabled={running}><Eraser size={14} aria-hidden="true" /> Clear all</button>
        </div>
        <div className="path__stats mono" aria-live="polite">
          {stats ? (stats.found ? <>explored <b>{stats.visited}</b> · steps <b>{stats.length}</b> · cost <b>{stats.cost}</b></> : <>explored <b>{stats.visited}</b> · <b className="bad">no path</b></>) : current.note}
        </div>
      </div>
      <p className="exp__hint">
        Drag on the grid to draw walls or mud. Drag the <b>S</b> and <b>T</b> dots to move them. Then run each algorithm
        on the same map and compare how many cells it explores (green) before it finds the path (orange).
      </p>
    </div>
  )
}
