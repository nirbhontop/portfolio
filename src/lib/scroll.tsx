import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import Lenis from 'lenis'

interface Ctx {
  scrollTo: (target: string | number, opts?: { immediate?: boolean }) => void
  lock: () => void
  unlock: () => void
}
const ScrollCtx = createContext<Ctx>({ scrollTo: () => {}, lock: () => {}, unlock: () => {} })

export function ScrollProvider({ children, reduced }: { children: ReactNode; reduced: boolean }) {
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    if (reduced) return
    // lerp-based smoothing: it keeps following the wheel (no rubber-band at the end of a notch) and stays
    // responsive; touch keeps native momentum so it feels like the platform.
    const lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true, touchMultiplier: 1.4, syncTouch: false })
    lenisRef.current = lenis
    let id = 0
    const raf = (t: number) => {
      lenis.raf(t)
      id = requestAnimationFrame(raf)
    }
    id = requestAnimationFrame(raf)
    return () => {
      cancelAnimationFrame(id)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reduced])

  const value = useMemo<Ctx>(
    () => ({
      scrollTo: (target, opts) => {
        const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : null
        const y = typeof target === 'number' ? target : el ? el.getBoundingClientRect().top + window.scrollY : 0
        const l = lenisRef.current
        // longer trips take a little longer, with a soft start and end
        const dist = Math.abs(y - window.scrollY)
        const duration = Math.min(2.8, Math.max(1.0, 0.8 + dist / 4200))
        if (l) l.scrollTo(y, { immediate: opts?.immediate, duration, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) })
        else window.scrollTo({ top: y, behavior: opts?.immediate ? 'auto' : 'smooth' })
      },
      lock: () => {
        document.documentElement.classList.add('locked')
        lenisRef.current?.stop()
      },
      unlock: () => {
        document.documentElement.classList.remove('locked')
        lenisRef.current?.start()
      },
    }),
    [],
  )
  return <ScrollCtx.Provider value={value}>{children}</ScrollCtx.Provider>
}

export const useScroll = () => useContext(ScrollCtx)
