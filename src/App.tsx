import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { createHole, BlackHoleOverlay, type HoleState } from './components/BlackHole'
import Starfield from './components/Starfield'
import Cursor from './components/Cursor'
import Intro from './components/Intro'
import TopBar from './components/TopBar'
import Hero from './components/Hero'
import Player, { PlayFlash } from './components/Player'
import { FullscreenLyrics, LyricCaption } from './components/Lyrics'
import SideNav from './components/SideNav'
import { PlayerProvider, usePlayer } from './lib/player'
import { ScrollProvider, useScroll } from './lib/scroll'
import { useReducedMotion } from './lib/hooks'
import { useTheme } from './lib/theme'
import { tween } from './lib/clock'
import { useScrollFx } from './lib/scrollFx'

const Earth = lazy(() => import('./components/Earth'))
const Weather = lazy(() => import('./components/Weather'))
const Discord = lazy(() => import('./components/Discord'))
const Github = lazy(() => import('./components/Github'))
const Projects = lazy(() => import('./components/Projects'))
const Stack = lazy(() => import('./components/Stack'))
const Guestbook = lazy(() => import('./components/Guestbook'))
const Contact = lazy(() => import('./components/Contact'))

const gap = (vh: number) => <div style={{ height: `${vh}vh` }} aria-hidden="true" />
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)
const easeIn = (t: number) => t * t * t
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Toggles `body.on-scene` while a coloured project scene is under the viewport centre. */
function useSceneTone() {
  useEffect(() => {
    const active = new Set<Element>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) e.isIntersecting ? active.add(e.target) : active.delete(e.target)
        document.body.classList.toggle('on-scene', active.size > 0)
      },
      { rootMargin: '-48% 0px -48% 0px' },
    )
    const scan = () => document.querySelectorAll('.scene').forEach((el) => io.observe(el))
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
      document.body.classList.remove('on-scene')
    }
  }, [])
}

function Shell({ entered, setEntered }: { entered: boolean; setEntered: (v: boolean) => void }) {
  const { theme } = useTheme()
  const reduced = useReducedMotion()
  const player = usePlayer()
  const { scrollTo, lock, unlock } = useScroll()
  const hole = useRef<HoleState>(createHole())
  hole.current.light = theme === 'light'
  const [webgl, setWebgl] = useState(true)
  const [mounted, setMounted] = useState(false) // heavy sections may start loading
  const [introDone, setIntroDone] = useState(false)
  const warping = useRef(false)
  useSceneTone()
  useScrollFx(entered)

  const onFail = useCallback(() => setWebgl(false), [])
  const { entryStart, entryProgress, entryAbort, entryComplete } = player
  const onStart = useCallback(
    (sound: boolean) => {
      setMounted(true)
      if (sound) entryStart() // the music starts on the very first press, not after the hold
    },
    [entryStart],
  )
  const onComplete = useCallback(
    (sound: boolean) => {
      setMounted(true)
      setEntered(true)
      lock()
      if (sound) entryComplete()
    },
    [setEntered, lock, entryComplete],
  )
  const onDone = useCallback(() => {
    setIntroDone(true)
    unlock()
  }, [unlock])

  // warm the lazy chunks while the user is still holding
  useEffect(() => {
    if (!mounted) return
    void Promise.all([
      import('./components/Earth'), import('./components/Weather'), import('./components/Discord'), import('./components/Github'),
      import('./components/Projects'), import('./components/Stack'), import('./components/Guestbook'), import('./components/Contact'),
    ])
  }, [mounted])

  const warp = useCallback(
    async (x: number, y: number) => {
      if (warping.current) return
      warping.current = true
      const h = hole.current
      lock()
      if (reduced || !webgl) {
        scrollTo(0, { immediate: true })
        unlock()
        warping.current = false
        return
      }
      h.cx = x
      h.cy = y
      h.hold = 1
      h.reveal = 1.2
      h.active = true
      await tween(1.2, 0, 1350, easeIn, (v) => (h.reveal = v)) // the page is swallowed
      scrollTo(0, { immediate: true })
      window.scrollTo(0, 0)
      await sleep(500)
      h.cx = window.innerWidth / 2
      h.cy = window.innerHeight * 0.42
      await tween(0, 1.2, 1900, easeInOut, (v) => (h.reveal = v)) // and the start opens back up
      h.active = false
      h.reveal = 0
      h.hold = 0
      unlock()
      warping.current = false
    },
    [lock, unlock, scrollTo, reduced, webgl],
  )

  return (
    <>
      <Starfield />
      {entered && (
        <>
          <TopBar />
          <main>
            <Hero entered={entered} />
            <Suspense fallback={gap(340)}>
              <Earth />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Weather />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Discord />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Github />
            </Suspense>
            <Suspense fallback={gap(400)}>
              <Projects />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Stack />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Guestbook />
            </Suspense>
            <Suspense fallback={gap(100)}>
              <Contact onWarp={warp} />
            </Suspense>
          </main>
          <SideNav />
          <LyricCaption />
          <Player />
          <FullscreenLyrics />
          <PlayFlash />
        </>
      )}
      <BlackHoleOverlay state={hole} onFail={onFail} />
      {!introDone && <Intro hole={hole} webgl={webgl} onStart={onStart} onProgress={entryProgress} onAbort={entryAbort} onComplete={onComplete} onDone={onDone} />}
      <Cursor />
    </>
  )
}

export default function App() {
  const reduced = useReducedMotion()
  const [entered, setEntered] = useState(false)
  return (
    <ScrollProvider reduced={reduced}>
      {/* Space is "hold to enter" during the intro and play/pause afterwards */}
      <PlayerProvider enabled={entered}>
        <Shell entered={entered} setEntered={setEntered} />
      </PlayerProvider>
    </ScrollProvider>
  )
}
