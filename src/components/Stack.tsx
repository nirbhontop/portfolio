import { useEffect, useRef, useState } from 'react'
import {
  siC, siCplusplus, siCss, siExpress, siHtml5, siJavascript, siNodedotjs, siPhp, siPython, siReact, siRust, siTypescript, siLua,
} from 'simple-icons'
import { skills } from '../config/profile'
import { clamp, lerp, smooth, useRaf, useVisible } from '../lib/hooks'

/**
 * "the stack": a scroll-pinned stack of plates. Scrolling first fans the plates apart, then walks through the skills one by
 * one – the active plate lifts and glows, a connector runs to its row, and its name is shown large on the left.
 * Everything is drawn in one SVG with a hand-written isometric projection, so plates, glyphs and connectors share a
 * single coordinate system with the HTML list that sits over it.
 */

// canvas (SVG user units)
const VBW = 1000
const VBH = 820
const CX = 320 // plate centre x
const W = 190 // half-diagonal (x) of a plate
const H = 95 // half-diagonal (y)
const LX = 640 // x where the list column starts
const MID = 404
const GAP0 = 7
const GAP1 = 44

interface Def {
  key: string
  color: string
  path?: string
  text?: string
}

/** brand colours / glyphs, top of the stack first */
const DEFS: Def[] = [
  { key: 'html', color: '#ff6a3d', path: siHtml5.path },
  { key: 'css', color: '#9d7bff', path: siCss.path },
  { key: 'javascript', color: '#f7df1e', path: siJavascript.path },
  { key: 'typescript', color: '#4a90e2', path: siTypescript.path },
  { key: 'react', color: '#61dafb', path: siReact.path },
  { key: 'node.js', color: '#6cc24a', path: siNodedotjs.path },
  { key: 'express.js', color: '#9c9ca8', path: siExpress.path },
  { key: 'php', color: '#8f94d6', path: siPhp.path },
  { key: 'rust', color: '#ff7a3c', path: siRust.path },
  { key: 'python', color: '#ffd343', path: siPython.path },
  { key: 'lua', color: '#6f74ff', path: siLua.path },
  { key: 'c', color: '#a8b9cc', path: siC.path },
  { key: 'c++', color: '#4c9be8', path: siCplusplus.path },
  { key: 'c#', color: '#b57dd8', text: 'C#' },
]

const N = DEFS.length + 1 // + the cap plate
const rowY = (j: number) => MID - 7 * GAP1 + (j + 1) * GAP1 // j: index into DEFS

export default function Stack() {
  const trackRef = useRef<HTMLElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const plateRefs = useRef<(SVGGElement | null)[]>([])
  const lineRefs = useRef<(SVGPathElement | null)[]>([])
  const visible = useVisible(stickyRef, '0px')
  const [auto, setAuto] = useState(-1)
  const [hover, setHover] = useState<number | null>(null)
  const active = hover ?? auto
  const activeRef = useRef(active)
  activeRef.current = active
  const sm = useRef({ s: 0, lift: new Array<number>(N).fill(0), line: new Array<number>(N).fill(0), spin: 0 })
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // map the skills.profile entries by name so role / group still come from the config
  const byName = new Map(skills.map((s) => [s.name, s]))

  useRaf((dt) => {
    const track = trackRef.current
    if (!track) return
    const r = track.getBoundingClientRect()
    const span = Math.max(1, r.height - window.innerHeight)
    const p = clamp(-r.top / span)
    const st = sm.current
    const targetS = smooth(0.03, 0.2, p)
    const k = reduced ? 1 : 1 - Math.exp(-dt * 7)
    st.s = lerp(st.s, targetS, k)

    // which skill is "current" – advance through the list after the plates have fanned out
    const idx = p < 0.22 ? -1 : Math.min(DEFS.length - 1, Math.floor(((p - 0.22) / 0.76) * DEFS.length))
    if (idx !== (hover ?? auto) && hover === null) setAuto(idx)

    const gap = lerp(GAP0, GAP1, st.s)
    const top = MID - 7 * gap
    const a = activeRef.current
    for (let i = 0; i < N; i++) {
      const j = i - 1
      const wantLift = j === a && st.s > 0.85 ? 16 : 0
      st.lift[i] = lerp(st.lift[i], wantLift, 1 - Math.exp(-dt * 10))
      const y = top + i * gap - st.lift[i]
      plateRefs.current[i]?.setAttribute('transform', `translate(${CX} ${y.toFixed(2)})`)
      if (j >= 0) {
        const line = lineRefs.current[j]
        if (line) {
          const x0 = CX + W - 4
          const wantLine = j === a && st.s > 0.85 ? 1 : 0
          st.line[i] = lerp(st.line[i], wantLine, 1 - Math.exp(-dt * 9))
          line.setAttribute('d', `M${x0} ${y.toFixed(1)} L${LX - 14} ${rowY(j)}`)
          line.style.opacity = String(smooth(0.6, 1, st.s) * (0.22 + 0.78 * st.line[i]))
        }
      }
    }
    boxRef.current?.style.setProperty('--s', st.s.toFixed(3))
  }, visible)

  useEffect(() => {
    // initial pose before the first frame so nothing "pops"
    sm.current.s = 0
  }, [])

  const cur = active >= 0 ? DEFS[active] : DEFS[0]
  const curSkill = byName.get(cur.key)
  const roleOf = (key: string) => {
    const s = byName.get(key)
    return s ? (s.group === 'learning' ? 'learning' : s.role) : ''
  }

  return (
    <section id="stack" ref={trackRef} className="stack" data-section>
      <div ref={stickyRef} className="stack-sticky">
        <div className="stack-head">
          <h2>stack</h2>
          <p>what all of it is built on</p>
        </div>

        <div className="sk-stage">
          <div ref={boxRef} className="sk-box" style={{ ['--s' as string]: 0 }}>
            <svg viewBox={`0 0 ${VBW} ${VBH}`} className="sk-svg" role="img" aria-label="isometric stack of the technologies used">
              <g className="sk-lines" fill="none" strokeLinecap="round">
                {DEFS.map((d, j) => (
                  <path
                    key={d.key}
                    ref={(el) => {
                      lineRefs.current[j] = el
                    }}
                    className={active === j ? 'on' : ''}
                    style={{ ['--c' as string]: d.color, opacity: 0 }}
                    d={`M${CX + W} ${rowY(j)} L${LX} ${rowY(j)}`}
                  />
                ))}
              </g>
              {/* bottom plate first so the top plate paints last */}
              {Array.from({ length: N }, (_, n) => N - 1 - n).map((i) => {
                const j = i - 1
                const d = j >= 0 ? DEFS[j] : null
                const learning = j >= 11
                return (
                  <g
                    key={i}
                    ref={(el) => {
                      plateRefs.current[i] = el
                    }}
                    className={`sk-plate ${active === j && j >= 0 ? 'on' : ''} ${learning ? 'learning' : ''} ${d ? '' : 'cap'}`}
                    style={{ ['--c' as string]: d ? d.color : '#9a9aa6' }}
                    transform={`translate(${CX} ${MID - 7 * GAP0 + i * GAP0})`}
                  >
                    <g transform={`matrix(${W / 2} ${H / 2} ${-W / 2} ${H / 2} 0 0)`}>
                      <rect x="-1" y="-1" width="2" height="2" rx="0.16" vectorEffect="non-scaling-stroke" />
                      {d?.path && (
                        <path className="glyph" d={d.path} transform="translate(0.66 0.66) scale(0.0155) translate(-12 -12)" />
                      )}
                      {d?.text && (
                        <text className="glyph-text" x="0.66" y="0.78" textAnchor="middle" fontSize="0.4">
                          {d.text}
                        </text>
                      )}
                      {!d && (
                        <text className="cap-text" x="0" y="0.1" textAnchor="middle" fontSize="0.2">
                          nirbh
                        </text>
                      )}
                    </g>
                  </g>
                )
              })}
            </svg>

            <ul className="sk-rows">
              {DEFS.map((d, j) => (
                <li key={d.key} style={{ top: `${(rowY(j) / VBH) * 100}%`, left: `${(LX / VBW) * 100}%`, ['--c' as string]: d.color }}>
                  <button
                    className={`${active === j ? 'on' : ''} ${j >= 11 ? 'learning' : ''}`}
                    onPointerEnter={() => setHover(j)}
                    onPointerLeave={() => setHover(null)}
                    onFocus={() => setHover(j)}
                    onBlur={() => setHover(null)}
                    data-cursor={d.key}
                  >
                    <i className="sk-ico" aria-hidden="true">
                      {d.path ? (
                        <svg viewBox="0 0 24 24">
                          <path d={d.path} />
                        </svg>
                      ) : (
                        <b>C#</b>
                      )}
                    </i>
                    <span className="sk-name-row">{d.key}</span>
                    <small>{roleOf(d.key)}</small>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <ul className="sk-chips" aria-hidden="true">
          {DEFS.map((d, j) => (
            <li key={d.key} className={`${active === j ? 'on' : ''} ${j >= 11 ? 'learning' : ''}`} style={{ ['--c' as string]: d.color }}>
              {d.key}
            </li>
          ))}
        </ul>

        <div className={`sk-big ${active < 0 ? 'ghost' : ''}`} aria-live="polite">
          <b key={cur.key} style={{ ['--c' as string]: cur.color }}>
            {cur.key}
          </b>
          <span key={cur.key + 'r'}>{curSkill ? (curSkill.group === 'learning' ? 'currently learning' : curSkill.role) : ''}</span>
        </div>
      </div>
    </section>
  )
}
