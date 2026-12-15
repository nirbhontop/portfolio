import { useEffect, useMemo, useRef, useState } from 'react'
import { lyrics, track } from '../config/lyrics'
import { ParticleField } from '../lib/particles'
import { activeIndex, wordIndexAt, words } from '../lib/lyricsEngine'
import { usePlayer } from '../lib/player'
import { useIsMobile, useReducedMotion, useRaf, clamp, smooth } from '../lib/hooks'
import { useTheme, palette } from '../lib/theme'

function paintWords(els: (HTMLElement | null)[], cur: number, done: boolean) {
  els.forEach((el, i) => {
    if (!el) return
    const cls = done || i < cur ? 'w past' : i === cur ? 'w cur' : 'w'
    if (el.className !== cls) el.className = cls
  })
}

/** One quiet line of the current lyric above the player on every section (the hero has its own large ticker). */
export function LyricCaption() {
  const p = usePlayer()
  const [i, setI] = useState(-1)
  const ref = useRef(-1)
  useRaf(() => {
    const n = activeIndex(p.getTime())
    if (n !== ref.current) {
      ref.current = n
      setI(n)
    }
  }, p.playing)
  const on = p.playing && i >= 0
  return (
    <div className={`lyric-cap ${on ? 'on' : ''}`} aria-hidden="true">
      <span key={i}>{i >= 0 ? lyrics[i].text : ''}</span>
    </div>
  )
}

/** Hero lyric line: karaoke word highlight, particle morph between lines, next line preview. */
export function LyricTicker({ active }: { active: boolean }) {
  const player = usePlayer()
  const { theme } = useTheme()
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const tickerRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wordEls = useRef<(HTMLElement | null)[]>([])
  const fieldRef = useRef<ParticleField | null>(null)
  const [idx, setIdx] = useState(-1)
  const idxRef = useRef(-2)
  const morph = useRef({ t0: -10, on: false })
  const themeRef = useRef(theme)
  themeRef.current = theme

  useEffect(() => {
    document.body.classList.toggle('hero-lyrics', active)
    return () => document.body.classList.remove('hero-lyrics')
  }, [active])

  const showIdx = idx >= 0 ? idx : -1
  const line = showIdx >= 0 ? lyrics[showIdx] : null
  const next = showIdx >= 0 ? lyrics[showIdx + 1] : lyrics[0]
  const ws = useMemo(() => (line ? words(line) : []), [line])

  useEffect(() => {
    const canvas = canvasRef.current!
    const f = new ParticleField(canvas, mobile ? 2200 : 4200)
    f.size = 1.3
    f.radius = 60
    f.shimmer = 0.2
    fieldRef.current = f
    const fit = () => {
      const t = tickerRef.current
      if (!t) return
      const longest = Math.max(...lyrics.map((l) => l.text.length))
      const fs = Math.max(15, Math.min(42, (t.clientWidth * 0.96) / (longest * 0.6)))
      t.style.setProperty('--lyric-fs', `${fs}px`)
    }
    fit()
    const ro = new ResizeObserver(() => {
      fit()
      f.resize()
      idxRef.current = -2 // force re-target on next frame
    })
    ro.observe(canvas)
    if (tickerRef.current) ro.observe(tickerRef.current)
    f.resize()
    return () => {
      ro.disconnect()
      f.dispose()
      fieldRef.current = null
    }
  }, [mobile])

  const ptr = useRef({ x: 0, y: 0, active: false })
  useEffect(() => {
    const c = canvasRef.current!
    const move = (e: PointerEvent) => {
      const r = c.getBoundingClientRect()
      ptr.current = { x: e.clientX - r.left, y: e.clientY - r.top, active: true }
    }
    const leave = () => (ptr.current.active = false)
    window.addEventListener('pointermove', move, { passive: true })
    c.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      c.removeEventListener('pointerleave', leave)
    }
  }, [])

  useRaf((dt, now) => {
    const f = fieldRef.current
    const main = mainRef.current
    if (!f || !main) return
    const t = player.getTime()
    const i = activeIndex(t)
    if (i !== idxRef.current) {
      const first = idxRef.current === -2
      idxRef.current = i
      setIdx(i)
      const text = i >= 0 ? lyrics[i].text : '♪'
      const cs = getComputedStyle(main)
      const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      f.setText({ lines: [text], font, lineHeight: parseFloat(cs.fontSize) * 1.2 }, f.w / 2, f.h / 2, {
        cloud: first ? 0 : Math.min(130, f.w * 0.14),
        snap: first || reduced,
      })
      morph.current = { t0: now, on: !first && !reduced }
    }
    const m = morph.current
    const el = now - m.t0
    const prog = m.on ? clamp(el / 1.15) : 1
    f.step(dt, ptr.current, 40, 7.5)
    // particles visible while morphing; DOM text takes over near the end
    const domA = smooth(0.62, 0.95, prog)
    const partA = (1 - smooth(0.7, 1.0, prog)) * (m.on ? 1 : 0)
    if (m.on && prog >= 1) m.on = false
    if (partA > 0.01 || ptr.current.active) f.draw(palette[themeRef.current].fg, Math.max(partA, ptr.current.active ? 0.0 : 0))
    else f.clear()
    main.style.opacity = String(m.on ? domA : 1)
    if (line) {
      const wi = wordIndexAt(lyrics[i >= 0 ? i : 0], t)
      if (i >= 0) paintWords(wordEls.current, wi, false)
    }
  }, active)

  return (
    <div ref={tickerRef} className="lyric-ticker" aria-live="off">
      <div className="lyric-line">
      <canvas ref={canvasRef} className="lyric-canvas" aria-hidden="true" />
      <div ref={mainRef} className="lyric-main">
        {line ? (
          ws.map((w, i) => (
            <span key={showIdx + '-' + i} ref={(el) => { wordEls.current[i] = el }} className="w">
              {w}{' '}
            </span>
          ))
        ) : (
          <span className="w past">♪</span>
        )}
      </div>
      </div>
      <div className="lyric-next">{next ? next.text : ''}</div>
    </div>
  )
}

/** Full-screen particle lyrics. */
export function FullscreenLyrics() {
  const player = usePlayer()
  const { theme } = useTheme()
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const rootRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fieldRef = useRef<ParticleField | null>(null)
  const idxRef = useRef(-2)
  const wordEls = useRef<(HTMLElement | null)[]>([])
  const [idx, setIdx] = useState(-1)
  const [list, setList] = useState(false)
  const ptr = useRef({ x: 0, y: 0, active: false })
  const themeRef = useRef(theme)
  themeRef.current = theme
  const open = player.lyricsOpen

  const line = idx >= 0 ? lyrics[idx] : null
  const ws = useMemo(() => (line ? words(line) : []), [line])

  useEffect(() => {
    if (!open) return
    const root = rootRef.current!
    const canvas = canvasRef.current!
    const f = new ParticleField(canvas, mobile ? 7000 : 20000)
    f.size = mobile ? 1.4 : 1.5
    f.radius = 110
    f.shimmer = 0.35
    f.maxDpr = 1.5
    fieldRef.current = f
    const ro = new ResizeObserver(() => {
      f.resize()
      idxRef.current = -2
    })
    ro.observe(canvas)
    f.resize()

    const wheel = (e: WheelEvent) => e.preventDefault()
    root.addEventListener('wheel', wheel, { passive: false })
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      ptr.current = { x: e.clientX - r.left, y: e.clientY - r.top, active: true }
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') player.setLyricsOpen(false)
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('keydown', key)
    root.focus()
    return () => {
      ro.disconnect()
      root.removeEventListener('wheel', wheel)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('keydown', key)
      f.dispose()
      fieldRef.current = null
      idxRef.current = -2
    }
  }, [open, mobile, player])

  const wrap = (text: string, maxW: number, font: string) => {
    const c = document.createElement('canvas').getContext('2d')!
    c.font = font
    const out: string[] = []
    let cur = ''
    for (const w of text.split(' ')) {
      const t = cur ? cur + ' ' + w : w
      if (c.measureText(t).width > maxW && cur) {
        out.push(cur)
        cur = w
      } else cur = t
    }
    if (cur) out.push(cur)
    return out
  }

  const morphT0 = useRef(0)
  useRaf((dt, now) => {
    const f = fieldRef.current
    if (!f) return
    const t = player.getTime()
    const i = activeIndex(t)
    if (i !== idxRef.current) {
      const first = idxRef.current === -2
      idxRef.current = i
      setIdx(i)
      const text = i >= 0 ? lyrics[i].text : '♪'
      const size = Math.max(44, Math.min(f.w * (mobile ? 0.13 : 0.085), 150))
      const font = `800 ${size}px Syne, system-ui, sans-serif`
      const lines = wrap(text, f.w * 0.84, font)
      f.setText({ lines, font, lineHeight: size * 1.08 }, f.w / 2, f.h * 0.46, {
        cloud: first ? f.w * 0.5 : f.w * 0.35,
        snap: reduced,
      })
      morphT0.current = now
    }
    // gentle breathing scatter right after a line change so the cloud reads as dissolving
    const since = now - morphT0.current
    f.scatter = reduced ? 0 : Math.max(0, 0.22 * (1 - smooth(0, 1.4, since))) + 0.012 * Math.sin(now * 1.3)
    f.step(dt, ptr.current, 34, 7)
    f.draw(palette[themeRef.current].fg, 0.92)
    if (i >= 0) paintWords(wordEls.current, wordIndexAt(lyrics[i], t), false)
  }, open && !list)

  if (!open) return null
  return (
    <div ref={rootRef} className="lyrics-full" role="dialog" aria-label="lyrics" tabIndex={-1}>
      <div className="lyrics-glow" />
      <canvas ref={canvasRef} className="lyrics-canvas" aria-hidden="true" style={{ display: list ? 'none' : 'block' }} />
      <header className="lyrics-head">
        <img src={track.cover} alt="" width={36} height={36} />
        <div>
          <b>{track.title}</b>
          <span>{track.artist}</span>
        </div>
        <div className="grow" />
        <button className="icon-btn" aria-label={list ? 'particle view' : 'lyric list'} onClick={() => setList((v) => !v)} data-cursor={list ? 'particles' : 'list'}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M4 6h12M4 12h12M4 18h8M19 15v5M19 15l-2.5 2.5M19 15l2.5 2.5" opacity="0" />
            <path d="M4 6h16M4 12h16M4 18h10" />
          </svg>
        </button>
        <button className="icon-btn" aria-label="close lyrics" onClick={() => player.setLyricsOpen(false)} data-cursor="close">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>
      {list && (
        <ol className="lyrics-list">
          {lyrics.map((l, i) => (
            <li key={i} className={i === idx ? 'on' : ''}>
              <button onClick={() => player.seek(l.start)}>{l.text}</button>
            </li>
          ))}
        </ol>
      )}
      <div className="lyrics-foot" aria-live="off">
        {ws.map((w, i) => (
          <span key={idx + '-' + i} ref={(el) => { wordEls.current[i] = el }} className="w">
            {w}{' '}
          </span>
        ))}
      </div>
    </div>
  )
}
