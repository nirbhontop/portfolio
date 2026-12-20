import { lazy, Suspense, useState, type ReactNode } from 'react'
import { SplitText } from '../components/typography/SplitText'
const CaesarWheel = lazy(() => import('../components/playground/CaesarWheel').then((m) => ({ default: m.CaesarWheel })))
const Pathfinder = lazy(() => import('../components/playground/Pathfinder').then((m) => ({ default: m.Pathfinder })))
const SortingRace = lazy(() => import('../components/playground/SortingRace').then((m) => ({ default: m.SortingRace })))
const TypeTester = lazy(() => import('../components/playground/TypeTester').then((m) => ({ default: m.TypeTester })))
const PasswordLab = lazy(() => import('../components/playground/PasswordLab').then((m) => ({ default: m.PasswordLab })))
const UnicodeXray = lazy(() => import('../components/playground/UnicodeXray').then((m) => ({ default: m.UnicodeXray })))
const PluckStrings = lazy(() => import('../components/playground/PluckStrings').then((m) => ({ default: m.PluckStrings })))
import { useMeta } from '../hooks/useMeta'
import { ScrollTrigger } from '../lib/motion'

type Cat = 'Security' | 'Algorithms' | 'Sound & type'

const experiments: { id: string; title: string; tag: string; cat: Cat; blurb: ReactNode; el: ReactNode }[] = [
  {
    id: 'password',
    title: 'How fast would it crack?',
    tag: 'security · passwords',
    cat: 'Security',
    blurb: <>Type a password and see roughly how long four kinds of attacker would need to crack it, plus which patterns give it away. Or generate a passphrase that holds up.</>,
    el: <PasswordLab />,
  },
  {
    id: 'xray',
    title: 'Hidden Unicode X-ray',
    tag: 'ai security · prompt injection',
    cat: 'Security',
    blurb: <>Text can hide characters you can't see but an AI model reads perfectly. That's one way to sneak instructions into an agent. Paste anything here to expose them and strip them out.</>,
    el: <UnicodeXray />,
  },
  {
    id: 'pathfinding',
    title: 'Pathfinding, visualised',
    tag: 'algorithms · graphs',
    cat: 'Algorithms',
    blurb: <>Draw walls and mud, generate a maze, then watch A*, Dijkstra, BFS and Greedy search find their way. Same map, different strategies.</>,
    el: <Pathfinder />,
  },
  {
    id: 'caesar',
    title: 'Caesar wheel',
    tag: 'classical cipher',
    cat: 'Algorithms',
    blurb: <>Grab the inner ring and turn it to set the key. It's the oldest cipher there is, and it's also in CipherLab.</>,
    el: <CaesarWheel />,
  },
  {
    id: 'sorting',
    title: 'Sorting race',
    tag: 'algorithms · complexity',
    cat: 'Algorithms',
    blurb: <>Up to four sorting algorithms race on identical data. Change the starting order and watch the winner change.</>,
    el: <SortingRace />,
  },
  {
    id: 'strings',
    title: 'Pluck the strings',
    tag: 'web audio · physics',
    cat: 'Sound & type',
    blurb: <>A small wind harp. Sweep across the strings, change the tuning, or turn on the wind and let it play itself.</>,
    el: <PluckStrings />,
  },
  {
    id: 'type',
    title: 'Type & colour',
    tag: 'design system',
    cat: 'Sound & type',
    blurb: <>This site's typography and palette, unlocked. Try sizes, slant, spacing and colours with a live contrast check, then copy the CSS.</>,
    el: <TypeTester />,
  },
]

const cats: ('All' | Cat)[] = ['All', 'Security', 'Algorithms', 'Sound & type']

export default function Playground() {
  useMeta('Playground', 'Working browser experiments: a password crack-time lab, a hidden-Unicode X-ray, a pathfinding visualiser, a Caesar wheel, a sorting race, a wind harp and a type tester.')
  const [cat, setCat] = useState<(typeof cats)[number]>('All')
  const shown = experiments.filter((e) => cat === 'All' || e.cat === cat)

  const choose = (c: (typeof cats)[number]) => {
    setCat(c)
    // layout changes height; let ScrollTrigger re-measure reveal positions
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }

  return (
    <>
      <section className="page-hero container" data-hero>
        <div className="page-hero__meta" data-stagger>
          <span className="mono">Playground / {String(experiments.length).padStart(2, '0')} experiments</span>
          <span className="mono">all client-side · nothing leaves your browser</span>
        </div>
        <SplitText as="h1" className="page-hero__title" text="Small things that actually work." emphasis={['work']} />
        <p className="page-hero__lede" data-reveal data-delay="0.5">
          Seven small tools you can actually play with: security, algorithms, sound and type. Everything runs in your browser.
        </p>
        <div className="pg-filter" role="group" aria-label="Filter experiments" data-reveal data-delay="0.6">
          {cats.map((c) => (
            <button key={c} type="button" className={`chip${cat === c ? ' is-on' : ''}`} aria-pressed={cat === c} onClick={() => choose(c)}>
              {c}
              <span className="mono">{c === 'All' ? experiments.length : experiments.filter((e) => e.cat === c).length}</span>
            </button>
          ))}
        </div>
        <nav className="pg-toc" aria-label="Experiments" data-stagger data-delay="0.7">
          {shown.map((e) => (
            <a key={e.id} href={`#${e.id}`} className="pg-toc__item">
              <span className="mono">{String(experiments.indexOf(e) + 1).padStart(2, '0')}</span> {e.title}
            </a>
          ))}
        </nav>
      </section>

      {shown.map((e) => (
        <section key={e.id} id={e.id} className="pg container" aria-labelledby={`${e.id}-h`}>
          <header className="pg__head">
            <span className="pg__num" aria-hidden="true">{String(experiments.indexOf(e) + 1).padStart(2, '0')}</span>
            <div>
              <span className="mono">{e.tag}</span>
              <h2 id={`${e.id}-h`} className="h-lg">{e.title}</h2>
              <p>{e.blurb}</p>
            </div>
          </header>
          <Suspense fallback={<div className="exp exp--loading" aria-busy="true" />}>{e.el}</Suspense>
        </section>
      ))}
    </>
  )
}
