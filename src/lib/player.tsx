import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { track } from '../config/lyrics'
import { EntryAudio } from './entryAudio'

type Status = 'probing' | 'ready' | 'unavailable'

interface PlayerCtx {
  status: Status
  playing: boolean
  muted: boolean
  volume: number
  isClip: boolean
  duration: number
  /** bumps on every play/pause so the UI can flash feedback */
  flash: { kind: 'play' | 'pause'; n: number }
  lyricsOpen: boolean
  setLyricsOpen: (v: boolean) => void
  toggle: () => void
  play: () => void
  pause: () => void
  seek: (songTime: number) => void
  setVolume: (v: number) => void
  toggleMute: () => void
  /** current song time in seconds (audio position + source offset). Safe to call every frame. */
  getTime: () => number
  /** "hold to enter": first press – start the music right away, muffled, with the synthesised pull */
  entryStart: () => void
  /** hold progress 0..1, called every frame while the gate is up */
  entryProgress: (h: number) => void
  /** released before the hole completed: fade out and rewind */
  entryAbort: () => void
  /** the hole completed: open the music up (it keeps playing) */
  entryComplete: () => void
}

const Ctx = createContext<PlayerCtx | null>(null)

const isEditable = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  if (!el || !el.tagName) return false
  const tag = el.tagName
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase()
    return !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color', 'file'].includes(type)
  }
  return (
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    el.isContentEditable ||
    el.getAttribute?.('role') === 'textbox'
  )
}

export function PlayerProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const offsetRef = useRef(0)
  const entryRef = useRef<EntryAudio | null>(null)
  const pendingRef = useRef(false)
  const startRef = useRef<() => void>(() => undefined)
  const abortTimer = useRef(0)
  const levelRef = useRef({ volume: 0.8, muted: false })
  const [status, setStatus] = useState<Status>('probing')
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVol] = useState(0.8)
  const [isClip, setIsClip] = useState(false)
  const [duration, setDuration] = useState(track.duration)
  const [flash, setFlash] = useState<{ kind: 'play' | 'pause'; n: number }>({ kind: 'play', n: 0 })
  const [lyricsOpen, setLyricsOpen] = useState(false)

  // Locate the first source that really exists (a missing file would otherwise return index.html with 200).
  useEffect(() => {
    let dead = false
    const audio = new Audio()
    audio.preload = 'auto'
    audio.volume = 0.8
    audioRef.current = audio
    ;(async () => {
      for (const s of track.sources) {
        try {
          const r = await fetch(s.src, { method: 'HEAD' })
          const ct = r.headers.get('content-type') ?? ''
          if (r.ok && /audio|mpeg|ogg|mp4|octet/i.test(ct) && !/html/i.test(ct)) {
            if (dead) return
            audio.src = s.src
            audio.loop = s.clip // the reference clip is short: loop it so the music never just stops
            offsetRef.current = s.offset
            setIsClip(s.clip)
            setStatus('ready')
            if (pendingRef.current) startRef.current() // the user was already holding
            return
          }
        } catch {
          /* try next */
        }
      }
      if (!dead) setStatus('unavailable')
    })()

    const onPlay = () => setPlaying(true)
    const onPause = () => setPlaying(false)
    const onMeta = () => {
      // For the full track show its true length; for a clip, the song length of the track.
      setDuration(track.duration)
    }
    audio.addEventListener('play', onPlay)
    audio.addEventListener('pause', onPause)
    audio.addEventListener('ended', onPause)
    audio.addEventListener('loadedmetadata', onMeta)
    audio.addEventListener('error', () => setStatus((s) => (s === 'ready' ? 'unavailable' : s)))
    return () => {
      dead = true
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      audio.removeEventListener('play', onPlay)
      audio.removeEventListener('pause', onPause)
      audio.removeEventListener('ended', onPause)
      audio.removeEventListener('loadedmetadata', onMeta)
      window.clearTimeout(abortTimer.current)
      entryRef.current?.dispose()
      entryRef.current = null
      audioRef.current = null
    }
  }, [])

  const play = useCallback(() => {
    const a = audioRef.current
    if (!a || !a.src) return
    if (a.ended) a.currentTime = 0
    a.play().catch(() => setPlaying(false))
    setFlash((f) => ({ kind: 'play', n: f.n + 1 }))
  }, [])
  const pause = useCallback(() => {
    audioRef.current?.pause()
    setFlash((f) => ({ kind: 'pause', n: f.n + 1 }))
  }, [])
  const toggle = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    if (a.paused || a.ended) play()
    else pause()
  }, [play, pause])
  const seek = useCallback((songTime: number) => {
    const a = audioRef.current
    if (!a) return
    const t = songTime - offsetRef.current
    const max = isFinite(a.duration) ? a.duration : t
    a.currentTime = Math.max(0, Math.min(max, t))
  }, [])
  const applyLevel = useCallback(() => {
    const a = audioRef.current
    const { volume: v, muted: m } = levelRef.current
    if (entryRef.current) entryRef.current.setLevel(m ? 0 : v) // the element itself stays at 1 once it feeds the graph
    else if (a) {
      a.volume = v
      a.muted = m
    }
  }, [])
  const setVolume = useCallback(
    (v: number) => {
      levelRef.current = { volume: v, muted: v === 0 }
      applyLevel()
      setVol(v)
      setMuted(v === 0)
    },
    [applyLevel],
  )
  const toggleMute = useCallback(() => {
    levelRef.current = { ...levelRef.current, muted: !levelRef.current.muted }
    applyLevel()
    setMuted(levelRef.current.muted)
  }, [applyLevel])

  // ── "hold to enter" choreography ──────────────────────────────────────────────────────────────
  const makeGraph = useCallback(() => {
    const a = audioRef.current
    if (!a || entryRef.current) return
    try {
      entryRef.current = new EntryAudio(a) // created inside the user gesture so the context may start
      a.volume = 1
      applyLevel()
    } catch {
      entryRef.current = null
    }
  }, [applyLevel])
  const entryStart = useCallback(() => {
    const a = audioRef.current
    if (!a) return
    window.clearTimeout(abortTimer.current)
    makeGraph()
    if (!a.src) {
      pendingRef.current = true // still resolving the source: start the moment it is known
      void entryRef.current?.begin()
      return
    }
    pendingRef.current = false
    a.currentTime = Math.max(0, track.startAt - offsetRef.current)
    void entryRef.current?.begin()
    a.play().catch(() => setPlaying(false))
  }, [makeGraph])
  startRef.current = entryStart
  const entryProgress = useCallback((h: number) => entryRef.current?.progress(h), [])
  const entryAbort = useCallback(() => {
    pendingRef.current = false
    const a = audioRef.current
    entryRef.current?.fadeOut(380)
    window.clearTimeout(abortTimer.current)
    abortTimer.current = window.setTimeout(() => {
      if (!a) return
      a.pause()
      a.currentTime = Math.max(0, track.startAt - offsetRef.current)
    }, 420)
  }, [])
  const entryComplete = useCallback(() => {
    const a = audioRef.current
    window.clearTimeout(abortTimer.current)
    if (pendingRef.current && a?.src) {
      pendingRef.current = false
      startRef.current()
    }
    entryRef.current?.finish()
    if (a && a.paused && a.src) a.play().catch(() => setPlaying(false))
  }, [])
  const getTime = useCallback(() => (audioRef.current ? audioRef.current.currentTime + offsetRef.current : 0), [])

  // Spacebar toggles playback everywhere except while typing.
  useEffect(() => {
    if (!enabled) return
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (isEditable(e.target)) return
      e.preventDefault()
      toggle()
    }
    const up = (e: KeyboardEvent) => {
      // stop a focused button from also "clicking" on Space release
      if (e.code === 'Space' && !isEditable(e.target)) e.preventDefault()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [enabled, toggle])

  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      artwork: [{ src: track.cover, sizes: '600x600', type: 'image/jpeg' }],
    })
    navigator.mediaSession.setActionHandler('play', play)
    navigator.mediaSession.setActionHandler('pause', pause)
    return () => {
      navigator.mediaSession.setActionHandler('play', null)
      navigator.mediaSession.setActionHandler('pause', null)
    }
  }, [play, pause])

  const value = useMemo<PlayerCtx>(
    () => ({
      status, playing, muted, volume, isClip, duration, flash, lyricsOpen, setLyricsOpen,
      toggle, play, pause, seek, setVolume, toggleMute, getTime, entryStart, entryProgress, entryAbort, entryComplete,
    }),
    [status, playing, muted, volume, isClip, duration, flash, lyricsOpen, toggle, play, pause, seek, setVolume, toggleMute, getTime, entryStart, entryProgress, entryAbort, entryComplete],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePlayer(): PlayerCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePlayer outside provider')
  return v
}
