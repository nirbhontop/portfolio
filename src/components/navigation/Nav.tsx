import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { navLinks, identity, socials } from '../../data/site'
import { gsap, EASE, prefersReducedMotion } from '../../lib/motion'

const isActive = (path: string, to: string) => (to === '/' ? path === '/' : path.startsWith(to))

export function Nav() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)

  // Sliding active indicator
  const movePill = (target: HTMLElement | null, instant = false) => {
    const pill = pillRef.current
    const list = listRef.current
    if (!pill || !list) return
    if (!target) {
      gsap.to(pill, { autoAlpha: 0, duration: 0.2 })
      return
    }
    const a = target.getBoundingClientRect()
    const b = list.getBoundingClientRect()
    gsap.to(pill, {
      x: a.left - b.left,
      width: a.width,
      autoAlpha: 1,
      duration: instant || prefersReducedMotion() ? 0 : 0.55,
      ease: EASE.out,
    })
  }
  const activeEl = () => listRef.current?.querySelector<HTMLElement>('a[aria-current="page"]') ?? null

  useLayoutEffect(() => {
    movePill(activeEl(), true)
    const onResize = () => movePill(activeEl(), true)
    window.addEventListener('resize', onResize)
    document.fonts?.ready.then(onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => movePill(activeEl()), [pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Mobile menu timeline
  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const ctx = gsap.context(() => {
      tl.current = gsap
        .timeline({ paused: true })
        .set(panel, { visibility: 'visible' })
        .fromTo(panel, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: EASE.inOut })
        .fromTo('.m-link > span', { yPercent: 110 }, { yPercent: 0, duration: 0.8, ease: EASE.out, stagger: 0.06 }, '-=0.35')
        .fromTo('.m-foot', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, '-=0.5')
    }, panel)
    return () => ctx.revert()
  }, [])

  useEffect(() => {
    const t = tl.current
    if (!t) return
    if (prefersReducedMotion()) t.progress(open ? 1 : 0).pause()
    else if (open) t.timeScale(1).play()
    else t.timeScale(1.6).reverse()
    document.documentElement.classList.toggle('menu-open', open)
    if (open) panelRef.current?.querySelector<HTMLElement>('a')?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        toggleRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className={`nav${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <a className="skip" href="#main">Skip to content</a>
      <div className="nav__bar">
        <Link to="/" className="wordmark" aria-label={`${identity.wordmark} home`}>
          nirbh<span className="dot">.</span>
        </Link>

        <nav aria-label="Primary" className="nav__primary">
          <ul ref={listRef} onMouseLeave={() => movePill(activeEl())}>
            <span className="nav__pill" ref={pillRef} aria-hidden="true" />
            {navLinks.map((l, i) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.to === '/'}
                  onMouseEnter={(e) => movePill(e.currentTarget)}
                  onFocus={(e) => movePill(e.currentTarget)}
                  onBlur={() => movePill(activeEl())}
                >
                  <sup>{String(i).padStart(2, '0')}</sup>
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <Link to="/contact" className="nav__cta">
          <span className="nav__status" aria-hidden="true" />
          Say hello <ArrowUpRight size={14} aria-hidden="true" />
        </Link>

        <button
          ref={toggleRef}
          className="nav__toggle"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          <span className="sr-only">{open ? 'Close menu' : 'Open menu'}</span>
          <span className="nav__burger" aria-hidden="true">
            <i />
            <i />
          </span>
          <span className="nav__toggle-label" aria-hidden="true">{open ? 'Close' : 'Menu'}</span>
        </button>
      </div>

      <div id="mobile-menu" className="m-panel" ref={panelRef} onClick={(e) => (e.target as HTMLElement).closest('a') && setOpen(false)} aria-hidden={!open} inert={!open}>
        <nav aria-label="Mobile">
          <ol>
            {navLinks.map((l, i) => (
              <li key={l.to}>
                <Link
                  to={l.to}
                  className={`m-link${isActive(pathname, l.to) ? ' is-active' : ''}`}
                  aria-current={isActive(pathname, l.to) ? 'page' : undefined}
                >
                  <span>
                    <em>{String(i).padStart(2, '0')}</em>
                    {l.label}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <div className="m-foot">
          <a href={`mailto:${identity.email}`}>{identity.email}</a>
          <div>
            {socials.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noreferrer">
                {s.label}
              </a>
            ))}
          </div>
        </div>
      </div>
    </header>
  )
}
