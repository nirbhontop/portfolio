import { useEffect, useRef, useState } from 'react'
import { place, profile } from '../config/profile'
import { ParticleField } from '../lib/particles'
import { useRaf, useReducedMotion, useVisible, useIsMobile, clamp } from '../lib/hooks'
import { useTheme, palette } from '../lib/theme'
import { useScroll } from '../lib/scroll'
import { useLanyard } from '../lib/lanyard'
import { LyricTicker } from './Lyrics'
import { usePlayer } from '../lib/player'
import { ArrowUpRight, CopyIcon, DiscordIcon, GithubIcon, InstagramIcon, MailIcon, YoutubeIcon } from './Icons'

/** Wordmark: solid chrome text that dissolves into grain particles around the pointer and on entry. */
export function Wordmark({ text, className = '', intro = false, grain = false }: { text: string; className?: string; intro?: boolean; grain?: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const hRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fieldRef = useRef<ParticleField | null>(null)
  const reduced = useReducedMotion()
  const mobile = useIsMobile()
  const { theme } = useTheme()
  const themeRef = useRef(theme)
  themeRef.current = theme
  const visible = useVisible(wrapRef, '200px')
  const d = useRef(1)
  const born = useRef(performance.now())
  const ptr = useRef({ x: 0, y: 0, active: false, inside: false })
  const ready = useRef(false)

  const retarget = (cloud: number, snap: boolean) => {
    const f = fieldRef.current
    const h = hRef.current
    if (!f || !h || !f.w) return
    const cs = getComputedStyle(h)
    const font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
    const hr = h.getBoundingClientRect()
    const cr = canvasRef.current!.getBoundingClientRect()
    const cx = hr.left - cr.left + hr.width / 2
    const cy = hr.top - cr.top + hr.height / 2
    f.setText({ lines: [text], font, lineHeight: 1, letterSpacing: cs.letterSpacing === 'normal' ? undefined : cs.letterSpacing }, cx, cy + parseFloat(cs.fontSize) * 0.02, { cloud, snap })
    ready.current = true
  }

  useEffect(() => {
    if (reduced) return
    const canvas = canvasRef.current!
    const f = new ParticleField(canvas, mobile ? 6500 : 15000)
    f.size = 1.35
    f.radius = mobile ? 55 : 95
    f.shimmer = 0.9
    f.maxDpr = 1.5
    fieldRef.current = f
    const ro = new ResizeObserver(() => {
      f.resize()
      retarget(0, true)
    })
    ro.observe(canvas)
    f.resize()
    document.fonts?.ready.then(() => {
      f.resize()
      retarget(intro ? Math.min(f.w * 0.5, 600) : 0, !intro)
    })
    const move = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      const hr = hRef.current!.getBoundingClientRect()
      ptr.current.x = e.clientX - r.left
      ptr.current.y = e.clientY - r.top
      ptr.current.active = true
      ptr.current.inside = e.clientX > hr.left - 30 && e.clientX < hr.right + 30 && e.clientY > hr.top - 20 && e.clientY < hr.bottom + 20
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('pointermove', move)
      f.dispose()
      fieldRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, mobile, text])

  useRaf((dt) => {
    const f = fieldRef.current
    const h = hRef.current
    if (!f || !h || !ready.current) return
    const introOn = intro && performance.now() - born.current < 2200
    const target = grain || introOn || ptr.current.inside ? 1 : 0
    d.current += (target - d.current) * clamp(dt * (target ? 9 : 3.4), 0, 1)
    const dv = d.current
    if (dv < 0.004 && target === 0) {
      if (h.style.opacity !== '1') h.style.opacity = '1'
      f.clear()
      // keep particles parked on the glyphs while hidden
      return
    }
    f.step(dt, ptr.current, 60, 9)
    h.style.opacity = String(1 - clamp(dv * 1.15))
    f.draw(palette[themeRef.current].fg, clamp(dv * 1.2))
  }, visible && !reduced)

  return (
    <div ref={wrapRef} className={`wordmark-wrap ${className}`}>
      <h1 ref={hRef as React.RefObject<HTMLHeadingElement>} className="wordmark">
        {text}
      </h1>
      <canvas ref={canvasRef} className="wordmark-canvas" aria-hidden="true" />
    </div>
  )
}

export default function Hero({ entered }: { entered: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const visible = useVisible(ref, '0px')
  const { scrollTo } = useScroll()
  const lan = useLanyard()
  const { lyricsOpen } = usePlayer()
  const [copied, setCopied] = useState(false)
  const username = lan.data?.discord_user.username ?? profile.discordUsername

  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 1400)
    return () => window.clearTimeout(id)
  }, [copied])

  const copy = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(username)
      setCopied(true)
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <section id="top" ref={ref} className="hero" data-section>
      {entered && <Wordmark text={profile.handle} intro />}
      <p className="tagline">{profile.tagline}</p>
      <nav className="pills" aria-label="links">
        <a className="pill" href={profile.links.discord} target="_blank" rel="noreferrer" data-cursor="open">
          <DiscordIcon /> {username}
          <button className="pill-copy" onClick={copy} aria-label="copy discord username" data-cursor="copy">
            {copied ? 'copied' : <CopyIcon />}
          </button>
        </a>
        <a className="pill" href={profile.links.github} target="_blank" rel="noreferrer" data-cursor="open">
          <GithubIcon /> github
        </a>
        <a className="pill" href={profile.links.instagram} target="_blank" rel="noreferrer" data-cursor="open">
          <InstagramIcon /> instagram
        </a>
        <a className="pill" href={profile.links.youtube} target="_blank" rel="noreferrer" data-cursor="open">
          <YoutubeIcon /> youtube
        </a>
        <a className="pill" href={`mailto:${profile.links.email}`} data-cursor="mail">
          <MailIcon /> mail
        </a>
      </nav>
      <LyricTicker active={visible && entered && !lyricsOpen} />
      <button className="scroll-cue" onClick={() => scrollTo('#earth')} aria-label="scroll down" data-cursor="scroll">
        <svg viewBox="0 0 100 100" className="cue-ring" aria-hidden="true">
          <defs>
            <path id="cue" d="M50,50 m-38,0 a38,38 0 1,1 76,0 a38,38 0 1,1 -76,0" />
          </defs>
          <text>
            <textPath href="#cue">scroll · {place.city} · scroll · {place.city} ·</textPath>
          </text>
        </svg>
        <ArrowUpRight className="cue-arrow" />
      </button>
    </section>
  )
}
