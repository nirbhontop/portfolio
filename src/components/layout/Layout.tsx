import { useLayoutEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Nav } from '../navigation/Nav'
import { Footer } from '../footer/Footer'
import { Intro } from './Intro'
import { usePageMotion } from '../../hooks/usePageMotion'
import { gsap, EASE, prefersReducedMotion } from '../../lib/motion'

export function Layout() {
  const { pathname, hash } = useLocation()
  const shellRef = useRef<HTMLDivElement>(null)
  const sweepRef = useRef<HTMLDivElement>(null)
  const first = useRef(true)

  // Route transition: reset scroll, then a short sweep + content rise. Browser back/forward untouched.
  useLayoutEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    if (first.current) {
      first.current = false
      return
    }
    if (prefersReducedMotion()) return
    const main = shellRef.current?.querySelector('main')
    gsap
      .timeline()
      .fromTo(sweepRef.current, { scaleX: 0, transformOrigin: 'left' }, { scaleX: 1, duration: 0.45, ease: EASE.inOut })
      .set(sweepRef.current, { transformOrigin: 'right' })
      .to(sweepRef.current, { scaleX: 0, duration: 0.45, ease: EASE.inOut })
    if (main) gsap.fromTo(main, { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: EASE.out })
  }, [pathname, hash])

  usePageMotion(shellRef, pathname)

  return (
    <div ref={shellRef} className="shell">
      <Intro />
      <div className="route-sweep" ref={sweepRef} aria-hidden="true" />
      <Nav />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
