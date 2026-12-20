import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { SplitText } from '../components/typography/SplitText'
import { TechExplorer } from '../components/interactions/TechExplorer'
import { ProjectIndex } from '../components/projects/ProjectIndex'
import { identity, exploring } from '../data/site'
import { projects } from '../data/projects'
import { flagshipSlugs } from '../data/evidence'
import { useMeta } from '../hooks/useMeta'

const approach = [
  ['Read the problem twice', 'It\'s easy to solve a slightly different problem than the real one. I try to write down what "done" means before writing code.'],
  ['Make failure explicit', 'A gap node, a 502 send_ambiguous, a message marked "not fully inspected". I would rather a system say "I don\'t know" than guess quietly.'],
  ['Measure honestly', 'If a benchmark only ran on one machine with a warm cache, the README says so. Numbers are more useful with their caveats attached.'],
  ['Keep it small', 'Three files if three files will do. Every dependency is something else to trust, update and understand.'],
  ['Care how it feels', 'Correct isn\'t the finish line. Type, spacing, motion and silence — Sora opens without sound on purpose — are part of the work too.'],
]

export default function About() {
  useMeta('About', 'About Nirbhaya Shiwakoti — interests, approach to software, languages in use and languages being learned.')

  return (
    <>
      <section className="page-hero container about-hero" data-hero>
        <div className="page-hero__meta" data-stagger>
          <span className="mono">About / {identity.name}</span>
          <span className="mono">a.k.a. nirbh · iststuffchat</span>
        </div>
        <SplitText as="h1" className="page-hero__title" text="Curious first. Careful always." emphasis={['careful']} />
        <div className="about-hero__cols">
          <p className="lede" data-reveal data-delay="0.6">
            I'm a developer who enjoys understanding how things work, from the interfaces people interact with to the
            systems running underneath them.
          </p>
          <p data-reveal data-delay="0.7">
            My interests span frontend development, backend engineering, systems programming, security, developer
            tooling and experimental software. I enjoy building useful things, exploring new technologies and solving
            problems that are both technically interesting and practical. I'm constantly learning, experimenting, and
            looking for the next interesting problem.
          </p>
        </div>
      </section>

      <section className="about-band" aria-hidden="true">
        <p data-scrub-x="-18">frontend ✳ backend ✳ systems ✳ security ✳ tooling ✳ experiments ✳ frontend ✳ backend ✳</p>
        <p data-scrub-x="14" className="outline">reliable ✳ simple ✳ honest ✳ considered ✳ reliable ✳ simple ✳ honest ✳</p>
      </section>

      <section className="section container about-story">
        <span className="mono sec-head__idx">01 — What I gravitate toward</span>
        <div className="about-story__grid">
          <h2 className="h-lg" data-reveal>Security tooling for the agent era, and the occasional instrument.</h2>
          <div>
            <p data-reveal>
              A lot of my recent work lives around the Model Context Protocol — the way AI assistants call tools. It's
              a young surface with real risks: configs that expose a whole filesystem, rule files with invisible
              characters, agents that can be talked into sending a secret somewhere. So I build the boring, careful
              pieces: a proxy that checks post-quantum signatures, a static auditor, a canary system, a lineage protocol.
            </p>
            <p data-reveal>
              Then, for balance, things like a wind harp that plays itself in the browser, or a native wallpaper switcher
              whose wallpaper changes open as a growing circle under the desktop icons. Different problems, same habit: understand it end to end.
            </p>
          </div>
        </div>
      </section>

      <section className="philo philo--compact">
        <div className="container">
          <span className="mono">02 — Philosophy</span>
          <blockquote className="about-quote" data-reveal>
            <p>“{identity.philosophy}”</p>
          </blockquote>
          <p className="about-quote__note" data-reveal>
            Reliability isn't something you add at the end. It falls out of systems small enough to hold in your head,
            with every failure mode named.
          </p>
        </div>
      </section>

      <section className="section container" aria-labelledby="approach-h">
        <header className="sec-head">
          <span className="mono sec-head__idx">03 — Approach</span>
          <SplitText as="h2" id="approach-h" className="h-xl" text="How I like to work." emphasis={['work']} />
        </header>
        <ol className="approach" data-stagger>
          {approach.map(([t, d], i) => (
            <li key={t}>
              <span className="approach__n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{t}</h3>
              <p>{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="section container" aria-labelledby="lang-h">
        <header className="sec-head">
          <span className="mono sec-head__idx">04 — Languages</span>
          <SplitText as="h2" id="lang-h" className="h-xl" text="What I use, and what I'm learning." emphasis={['learning']} />
        </header>
        <TechExplorer />
      </section>

      <section className="section container" aria-labelledby="journey-h">
        <header className="sec-head">
          <span className="mono sec-head__idx">05 — Learning journey</span>
          <SplitText as="h2" id="journey-h" className="h-xl" text="On the desk right now." emphasis={['now']} />
          <p className="sec-head__aside" data-reveal>Lua at a basic level; C, C# and C++ as active exploration.</p>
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

      <section className="section container" aria-labelledby="sel-h">
        <header className="sec-head">
          <span className="mono sec-head__idx">06 — Selected work</span>
          <SplitText as="h2" id="sel-h" className="h-xl" text="A few things I've made." emphasis={['made']} />
        </header>
        <ProjectIndex items={projects.filter((p) => (flagshipSlugs as readonly string[]).includes(p.slug))} />
        <Link to="/projects" className="ulink ulink--arrow about-more" data-reveal>
          All projects <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </section>
    </>
  )
}
