import { useEffect, useMemo, useRef, useState } from 'react'
import { track } from '../config/lyrics'
import { usePlayer } from '../lib/player'
import { fmt } from '../lib/lyricsEngine'
import { useRaf } from '../lib/hooks'

const BARS = 56
const heights = (() => {
  // deterministic pseudo-waveform (decorative; progress is real)
  let s = 7
  return Array.from({ length: BARS }, (_, i) => {
    s = (s * 9301 + 49297) % 233280
    const r = s / 233280
    return 0.22 + 0.78 * Math.abs(Math.sin(i * 0.37) * 0.55 + r * 0.45)
  })
})()

const Icon = {
  play: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />
    </svg>
  ),
  pause: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <rect x="6" y="5" width="4.2" height="14" rx="1.2" />
      <rect x="13.8" y="5" width="4.2" height="14" rx="1.2" />
    </svg>
  ),
  mic: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.5 4.5a3.5 3.5 0 0 1 5 5L10 19l-5 1 1-5z" />
      <path d="M13 6l5 5" />
    </svg>
  ),
  vol: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10v4h3.5L12 18V6L7.5 10z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  ),
  mute: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10v4h3.5L12 18V6L7.5 10z" />
      <path d="M16 9.5l4 5M20 9.5l-4 5" />
    </svg>
  ),
}

export default function Player() {
  const p = usePlayer()
  const barRef = useRef<HTMLDivElement>(null)
  const timeRef = useRef<HTMLSpanElement>(null)
  const barEls = useRef<HTMLSpanElement[]>([])
  const lastFill = useRef(-1)
  const [showVol, setShowVol] = useState(false)
  const unavailable = p.status === 'unavailable'

  useRaf(() => {
    const t = p.getTime()
    const frac = Math.min(1, t / p.duration)
    const filled = Math.round(frac * BARS)
    if (filled !== lastFill.current) {
      lastFill.current = filled
      barEls.current.forEach((el, i) => {
        if (el) el.classList.toggle('on', i < filled)
      })
    }
    if (timeRef.current) {
      const txt = `${fmt(t)} / ${fmt(p.duration)}`
      if (timeRef.current.textContent !== txt) timeRef.current.textContent = txt
    }
  }, true)

  const scrub = (e: React.PointerEvent<HTMLDivElement>) => {
    if (unavailable) return
    const r = barRef.current!.getBoundingClientRect()
    const apply = (cx: number) => p.seek(Math.max(0, Math.min(1, (cx - r.left) / r.width)) * p.duration)
    apply(e.clientX)
    const move = (ev: PointerEvent) => apply(ev.clientX)
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') p.seek(p.getTime() + 5)
    if (e.key === 'ArrowLeft') p.seek(p.getTime() - 5)
  }

  const bars = useMemo(
    () =>
      heights.map((h, i) => (
        <span key={i} ref={(el) => { if (el) barEls.current[i] = el }} style={{ height: `${h * 100}%` }} />
      )),
    [],
  )

  return (
    <div className={`player ${p.playing ? 'is-playing' : ''}`} role="region" aria-label="music player">
      <img className="player-art" src={track.cover} alt="" width={40} height={40} />
      <div className="player-meta">
        <b>{track.title}</b>
        <span>{track.artist}</span>
      </div>
      <div
        ref={barRef}
        className="player-wave"
        role="slider"
        aria-label="seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(p.duration)}
        tabIndex={0}
        onPointerDown={scrub}
        onKeyDown={onKey}
        data-cursor="seek"
      >
        {bars}
      </div>
      <span ref={timeRef} className="player-time">
        0:00 / {fmt(p.duration)}
      </span>
      {p.isClip && (
        <span className="player-tag" title="Full track file not found — playing the short reference clip (see README)">
          clip
        </span>
      )}
      <button className="p-btn" aria-label="open lyrics" onClick={() => p.setLyricsOpen(true)} data-cursor="lyrics">
        {Icon.mic}
      </button>
      <div className="vol" onPointerEnter={() => setShowVol(true)} onPointerLeave={() => setShowVol(false)}>
        <button className="p-btn" aria-label={p.muted ? 'unmute' : 'mute'} onClick={p.toggleMute}>
          {p.muted || p.volume === 0 ? Icon.mute : Icon.vol}
        </button>
        <input
          className={`vol-range ${showVol ? 'open' : ''}`}
          type="range"
          min={0}
          max={1}
          step={0.02}
          value={p.muted ? 0 : p.volume}
          aria-label="volume"
          onChange={(e) => p.setVolume(parseFloat(e.target.value))}
        />
      </div>
      <button
        className="p-play"
        aria-label={p.playing ? 'pause' : 'play'}
        onClick={p.toggle}
        disabled={unavailable}
        title={unavailable ? 'audio file not found' : 'space'}
      >
        {p.playing ? Icon.pause : Icon.play}
      </button>
      {unavailable && <span className="player-err">audio unavailable</span>}
    </div>
  )
}

/** Brief centre-screen pulse whenever playback toggles (spacebar feedback). */
export function PlayFlash() {
  const { flash } = usePlayer()
  const [vis, setVis] = useState(false)
  useEffect(() => {
    if (!flash.n) return
    setVis(true)
    const id = window.setTimeout(() => setVis(false), 650)
    return () => window.clearTimeout(id)
  }, [flash])
  if (!vis) return null
  return (
    <div className="play-flash" key={flash.n} aria-hidden="true">
      {flash.kind === 'play' ? Icon.play : Icon.pause}
    </div>
  )
}
