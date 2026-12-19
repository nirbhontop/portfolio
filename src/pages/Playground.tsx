import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { SplitText } from '../components/typography/SplitText'
import { CaesarWheel } from '../components/playground/CaesarWheel'
import { Base64Inspector } from '../components/playground/Base64Inspector'
import { HashChain } from '../components/playground/HashChain'
import { TypeTester } from '../components/playground/TypeTester'
import { useMeta } from '../hooks/useMeta'

const experiments: { id: string; title: string; tag: string; blurb: ReactNode; el: ReactNode }[] = [
  {
    id: 'hash-chain',
    title: 'Tamper-evident log',
    tag: 'crypto · integrity',
    blurb: <>The idea behind the audit logs in <Link className="ulink" to="/projects/q-sentinel">Q-Sentinel</Link> and <Link className="ulink" to="/projects/mcp-canary">MCP Canary</Link>, small enough to poke at.</>,
    el: <HashChain />,
  },
  {
    id: 'caesar',
    title: 'Caesar wheel',
    tag: 'classical cipher',
    blurb: <>The oldest trick in <Link className="ulink" to="/projects/cipherlab">CipherLab</Link>, drawn as the wheel it used to be.</>,
    el: <CaesarWheel />,
  },
  {
    id: 'base64',
    title: 'Base64, bit by bit',
    tag: 'encoding',
    blurb: <>What actually happens to your bytes when they become text.</>,
    el: <Base64Inspector />,
  },
  {
    id: 'type',
    title: 'Type & colour',
    tag: 'design system',
    blurb: <>This site's typography and palette, unlocked. Click the specimen to edit it.</>,
    el: <TypeTester />,
  },
]

export default function Playground() {
  useMeta('Playground', 'Small, working interactive experiments: a tamper-evident hash chain, a Caesar cipher wheel, a Base64 bit inspector and a type tester.')

  return (
    <>
      <section className="page-hero container" data-hero>
        <div className="page-hero__meta" data-stagger>
          <span className="mono">Playground / {String(experiments.length).padStart(2, '0')} experiments</span>
          <span className="mono">all client-side · nothing leaves your browser</span>
        </div>
        <SplitText as="h1" className="page-hero__title" text="Small things that actually work." emphasis={['work']} />
        <nav className="pg-toc" aria-label="Experiments" data-stagger data-delay="0.5">
          {experiments.map((e, i) => (
            <a key={e.id} href={`#${e.id}`} className="pg-toc__item">
              <span className="mono">{String(i + 1).padStart(2, '0')}</span> {e.title}
            </a>
          ))}
        </nav>
      </section>

      {experiments.map((e, i) => (
        <section key={e.id} id={e.id} className="pg container" aria-labelledby={`${e.id}-h`}>
          <header className="pg__head">
            <span className="pg__num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <div>
              <span className="mono">{e.tag}</span>
              <h2 id={`${e.id}-h`} className="h-lg" data-reveal>{e.title}</h2>
              <p data-reveal>{e.blurb}</p>
            </div>
          </header>
          <div data-reveal>{e.el}</div>
        </section>
      ))}
    </>
  )
}
