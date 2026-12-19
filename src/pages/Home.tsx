import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react'
import { SplitText } from '../components/typography/SplitText'
import { TechExplorer } from '../components/interactions/TechExplorer'
import { CopyEmail } from '../components/interactions/CopyEmail'
import { featuredProjects, projects, projectNumber } from '../data/projects'
import { identity, exploring } from '../data/site'
import { useMeta } from '../hooks/useMeta'
import { gsap, prefersReducedMotion } from '../lib/motion'

export default function Home() {
  useMeta('', 'Nirbhaya Shiwakoti (nirbh) — developer building security tooling, protocols and carefully made interfaces.')

  return (
    <>
      <Hero />
      <Marquee />
      <Intro />
      <Featured />
      <section className="section container" aria-labelledby="tech-h">
        <header className="sec-head">
          <span className="mono sec-head__idx">03 — Stack</span>
          <SplitText as="h2" id="tech-h" className="h-xl" text="The tools I reach for." emphasis={['reach']} />
          <p className="sec-head__aside" data-reveal>
            No percentages, no progress bars. Just what I use day to day, and what I'm still learning.
          </p>
        </header>
        <TechExplorer />
      </section>
      <Philosophy />
      <Exploring />
      <ContactTeaser />
    </>
  )
}

function Hero() {
  return (
    <section className="hero container" data-hero aria-labelledby="hero-h">
      <div className="hero__meta" data-stagger>
        <span className="mono">Independent developer / Software engineering</span>
        <span className="mono hero__aliases">nirbh / iststuffchat</span>
        <span className="mono hero__count">{String(projects.length).padStart(2, '0')} projects · index ↓</span>
      </div>

      <SplitText
        as="h1"
        id="hero-h"
        className="hero__title"
        text={identity.tagline}
        emphasis={['machines', 'love']}
      />

      <div className="hero__lower">
        <p className="hero__lede" data-reveal data-delay="0.9">
          I'm <strong>Nirbhaya Shiwakoti</strong> — a developer who enjoys building software, exploring systems,
          and turning interesting ideas into reliable products.
        </p>
        <div className="hero__actions" data-reveal data-delay="1.05">
          <Link to="/projects" className="btn btn--solid">
            Explore my work <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link to="/contact" className="btn btn--ghost">
            Get in touch
          </Link>
        </div>
        <RotatingBadge />
      </div>

      <div className="hero__foot" data-reveal data-delay="1.2">
        <span className="mono">frontend · backend · systems · security · tooling</span>
        <a href="#intro" className="scroll-cue">
          <span className="mono">Scroll</span>
          <span className="scroll-cue__track" aria-hidden="true"><i /></span>
          <ArrowDown size={14} aria-hidden="true" />
        </a>
      </div>
    </section>
  )
}

function RotatingBadge() {
  const text = 'simplicity · reliability · curiosity · craft · '
  return (
    <div className="badge" aria-hidden="true" data-reveal data-delay="1.3">
      <svg viewBox="0 0 120 120">
        <defs>
          <path id="circ" d="M60,60 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0" />
        </defs>
        <text>
          <textPath href="#circ">{text}</textPath>
        </text>
      </svg>
      <span className="badge__core">n.</span>
    </div>
  )
}

function Marquee() {
  const items = projects.map((p) => p.title)
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee__track">
        {[0, 1].map((k) => (
          <span key={k}>
            {items.map((t) => (
              <span key={t + k}>
                {t} <i>✳</i>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  )
}

function Intro() {
  const interests = [
    ['Frontend', 'Interfaces that feel considered: type, motion, and the small details that make software pleasant to use.'],
    ['Backend', 'Services that stay boring under pressure — explicit inputs, clear failure modes.'],
    ['Systems', 'Rust, mostly. Memory, concurrency, and making something fast without making it fragile.'],
    ['Security', 'Policy enforcement, signatures, tamper-evident logs. Assuming the input is hostile.'],
    ['Tooling', 'CLIs and checkers that make other developers safer without slowing them down.'],
    ['Experiments', 'A wind harp in the browser. A cipher workbench. Things built because they were interesting.'],
  ]
  return (
    <section id="intro" className="section container intro-sec" aria-labelledby="intro-h">
      <div className="intro-sec__grid">
        <div className="intro-sec__left">
          <span className="mono sec-head__idx">01 — Hello</span>
          <SplitText
            as="h2"
            id="intro-h"
            className="h-xl"
            text="I like knowing how things work — all the way down."
            emphasis={['down']}
          />
        </div>
        <div className="intro-sec__right">
          <p className="lede" data-reveal>
            From the interface someone taps on to the proxy quietly checking signatures underneath it, I want to understand
            the whole path. That curiosity is most of how I learn: pick something that seems interesting, build it
            properly, and find out where it breaks.
          </p>
          <p data-reveal data-delay="0.1">
            Lately that has meant a lot of security tooling around the Model Context Protocol, written in Rust — and,
            for balance, a few things that exist just because they're beautiful to use.
          </p>
          <Link to="/about" className="ulink ulink--arrow" data-reveal data-delay="0.2">
            More about me <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <ul className="interests" data-stagger>
        {interests.map(([t, d], i) => (
          <li key={t}>
            <span className="mono">{String(i + 1).padStart(2, '0')}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Featured() {
  return (
    <section className="section featured" aria-labelledby="feat-h">
      <div className="container">
        <header className="sec-head">
          <span className="mono sec-head__idx">02 — Selected work</span>
          <SplitText as="h2" id="feat-h" className="h-xl" text="Things I've built and taken seriously." emphasis={['seriously']} />
          <p className="sec-head__aside" data-reveal>
            Four of seven. Security infrastructure, a provenance protocol, and an instrument made of wind.
          </p>
        </header>

        <div className="feat-grid">
          {featuredProjects.map((p, i) => (
            <article key={p.slug} className={`feat feat--${i}`}>
              <Link to={`/projects/${p.slug}`} className="feat__link">
                <div className="feat__media" data-clip>
                  <img src={p.previewImage} alt={p.previewAlt} loading="lazy" decoding="async" width={1440} height={900} />
                  <span className="feat__view mono">View case study <ArrowUpRight size={14} aria-hidden="true" /></span>
                </div>
                <div className="feat__body" data-reveal>
                  <span className="mono feat__num">{projectNumber(p)}</span>
                  <h3 className="feat__title">{p.title}</h3>
                  <p className="feat__sum">{p.summary}</p>
                  <ul className="tags">
                    {p.technologies.slice(0, 4).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              </Link>
            </article>
          ))}
        </div>

        <Link to="/projects" className="all-work" data-reveal>
          <span className="mono">All {projects.length} projects</span>
          <span className="all-work__big">See the full index</span>
          <ArrowRight className="all-work__arrow" size={40} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

function Philosophy() {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    if (!ref.current || prefersReducedMotion()) return
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.philo__q .pw',
        { opacity: 0.12 },
        {
          opacity: 1,
          stagger: 0.3,
          ease: 'none',
          scrollTrigger: { trigger: '.philo__q', start: 'top 80%', end: 'bottom 45%', scrub: true },
        },
      )
    }, ref)
    return () => ctx.revert()
  }, [])

  return (
    <section className="philo" ref={ref} aria-labelledby="philo-h">
      <div className="container">
        <div className="philo__top">
          <span className="mono">04 — Philosophy</span>
          <span className="mono">a principle, not a slogan</span>
        </div>
        <h2 id="philo-h" className="philo__q" aria-label={identity.philosophy}>
          {identity.philosophy.split(' ').map((w, i) => (
            <span key={i} className={`pw${w.startsWith('reliab') ? ' em' : ''}`} aria-hidden="true">
              {w}{' '}
            </span>
          ))}
        </h2>
        <div className="philo__grid" data-stagger>
          <p><span className="mono">i.</span> Fewer moving parts means fewer ways to fail. CipherLab is three files on purpose.</p>
          <p><span className="mono">ii.</span> Fail closed. If q-sentinel can't record a rejection, it doesn't quietly let the request through.</p>
          <p><span className="mono">iii.</span> Say what it doesn't do. Every serious project here ships with its limitations written down.</p>
        </div>
      </div>
    </section>
  )
}

function Exploring() {
  return (
    <section className="section container exploring" aria-labelledby="exp-h">
      <header className="sec-head">
        <span className="mono sec-head__idx">05 — Currently exploring</span>
        <SplitText as="h2" id="exp-h" className="h-xl" text="Still learning, on purpose." emphasis={['learning']} />
      </header>
      <ol className="explore-list" data-stagger>
        {exploring.map((e, i) => (
          <li key={e.topic}>
            <span className="mono">{String(i + 1).padStart(2, '0')}</span>
            <strong>{e.topic}</strong>
            <span>{e.detail}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}

function ContactTeaser() {
  return (
    <section className="teaser" aria-labelledby="teaser-h">
      <div className="container">
        <span className="mono">06 — Contact</span>
        <SplitText as="h2" id="teaser-h" className="teaser__h" text="Have something interesting in mind?" emphasis={['interesting']} />
        <div className="teaser__row" data-reveal>
          <a href={`mailto:${identity.email}`} className="teaser__mail">
            {identity.email} <ArrowUpRight size={28} aria-hidden="true" />
          </a>
          <div className="teaser__actions">
            <CopyEmail />
            <Link to="/contact" className="btn btn--ghost btn--light">All the ways to reach me</Link>
          </div>
        </div>
      </div>
    </section>
  )
}
