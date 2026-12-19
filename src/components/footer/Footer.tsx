import { Link } from 'react-router-dom'
import { ArrowUp, ArrowUpRight } from 'lucide-react'
import { identity, navLinks, socials } from '../../data/site'
import { prefersReducedMotion } from '../../lib/motion'

const YEAR = new Date().getFullYear()

export function Footer() {
  const toTop = () => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })

  return (
    <footer className="footer">
      <div className="footer__top container">
        <p className="footer__quote" data-reveal>
          <span className="mono">// philosophy</span>
          {identity.philosophy}
        </p>

        <div className="footer__cols" data-stagger>
          <div>
            <h2 className="label">Index</h2>
            <ul>
              {navLinks.map((l) => (
                <li key={l.to}>
                  <Link className="ulink" to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="label">Write</h2>
            <ul>
              <li>
                <a className="ulink" href={`mailto:${identity.email}`}>{identity.email}</a>
              </li>
              <li>
                <a className="ulink" href="https://github.com/nirbhontop" target="_blank" rel="noreferrer">
                  github.com/nirbhontop
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <nav className="container" aria-label="Social links">
        <ul className="footer__socials" data-stagger>
          {socials.map((s) => (
            <li key={s.label}>
              <a className="fsocial" href={s.href} target="_blank" rel="noreferrer">
                <span className="fsocial__top">
                  <span className="fsocial__label">{s.label}</span>
                  <ArrowUpRight size={20} aria-hidden="true" />
                </span>
                <span className="mono fsocial__handle">{s.handle}</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="footer__brand">
          <Link to="/" className="footer__word" aria-label="nirbh. home">nirbh<span className="dot">.</span></Link>
          <a className="ulink mono fsocial__handle" href={`mailto:${identity.email}`}>{identity.email}</a>
        </div>
      </nav>

      <div className="footer__base container">
        <span>© {YEAR} Nirbhaya Shiwakoti</span>
        <span className="footer__made">Built with curiosity, caffeine, and questionable amounts of debugging.</span>
        <button type="button" className="totop" onClick={toTop}>
          Back to top <ArrowUp size={14} aria-hidden="true" />
        </button>
      </div>
    </footer>
  )
}
