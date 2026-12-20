import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { Github } from '../components/typography/Icons'
import { SplitText } from '../components/typography/SplitText'
import { FlowDiagram } from '../components/projects/FlowDiagram'
import { Terminal } from '../components/projects/evidence/Terminal'
import { Clip } from '../components/projects/evidence/Clip'
import { EvidenceDiagram } from '../components/projects/evidence/Diagrams'
import { getProject, projects, projectNumber } from '../data/projects'
import { evidence, flagshipSlugs } from '../data/evidence'
import { useMeta } from '../hooks/useMeta'
import NotFound from './NotFound'

export default function ProjectDetail() {
  const { slug = '' } = useParams()
  const p = getProject(slug)
  useMeta(p?.title ?? 'Not found', p?.summary)
  if (!p) return <NotFound />

  const ev = evidence[p.slug]
  const flagship = (flagshipSlugs as readonly string[]).includes(p.slug)
  const order = [
    'Overview',
    ev && 'Why it matters',
    'The problem',
    'How it works',
    ev?.diagram && 'Try it',
    ev?.terminal && 'In the terminal',
    'Architecture',
    p.snippet && 'In detail',
    'Verified features',
    'Engineering decisions',
    p.tradeoffs.length > 0 && 'Limits & trade-offs',
  ].filter(Boolean) as string[]
  const idx = (label: string) => `${String(order.indexOf(label) + 1).padStart(2, '0')} / ${label}`
  const i = projects.indexOf(p)
  const prev = projects[(i - 1 + projects.length) % projects.length]
  const next = projects[(i + 1) % projects.length]
  const related = projects
    .filter((x) => x !== p)
    .map((x) => ({ x, score: x.technologies.filter((t) => p.technologies.includes(t)).length + (x.category.split(' / ')[0] === p.category.split(' / ')[0] ? 1 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((r) => r.x)

  return (
    <article className="case" style={{ ['--accent-p' as string]: p.accent }}>
      <header className="case-hero container" data-hero>
        <nav className="crumbs mono" aria-label="Breadcrumb" data-reveal>
          <Link to="/projects" className="ulink">Projects</Link> <span aria-hidden="true">/</span> <span>{projectNumber(p)}</span>
          {flagship && <span className="flag-badge">Flagship</span>}
        </nav>
        <div className="case-hero__row">
          <span className="case-hero__num" aria-hidden="true">{projectNumber(p)}</span>
          <SplitText as="h1" className="case-hero__title" text={p.title} />
        </div>
        <div className="case-hero__lower">
          <p className="case-hero__kicker" data-reveal data-delay="0.5">{p.kicker}</p>
          <dl className="case-meta" data-stagger data-delay="0.6">
            <div><dt className="label">Category</dt><dd>{p.category}</dd></div>
            <div><dt className="label">Built with</dt><dd>{p.technologies.join(', ')}</dd></div>
            <div>
              <dt className="label">Links</dt>
              <dd className="case-meta__links">
                <a href={p.githubUrl} target="_blank" rel="noreferrer" className="ulink">
                  <Github size={14} aria-hidden="true" /> GitHub repository
                </a>
                {p.liveUrl ? (
                  <a href={p.liveUrl} target="_blank" rel="noreferrer" className="ulink">
                    Live demo <ArrowUpRight size={12} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="muted">No live demo (Windows desktop app)</span>
                )}
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <figure className="case-shot container">
        <div className="case-shot__frame" data-clip>
          <img src={p.previewImage} alt={p.previewAlt} width={1440} height={900} decoding="async" />
        </div>
        <figcaption className="mono">
          {p.liveUrl ? `Captured from ${new URL(p.liveUrl).host}` : 'Screenshot from the repository (docs/preview.png)'}
        </figcaption>
      </figure>

      {ev && (
        <section className="proof container" aria-label="Key numbers">
          <ul data-stagger>
            {ev.proof.map((x) => (
              <li key={x.label}>
                <b>{x.value}</b>
                <span>{x.label}</span>
              </li>
            ))}
          </ul>
          <p className="mono proof__src">Source: the project's README</p>
        </section>
      )}

      <section className="case-sec container case-overview">
        <span className="mono case-sec__idx">{idx('Overview')}</span>
        <p className="case-overview__text" data-reveal>{p.description}</p>
      </section>

      {ev && (
        <section className="case-sec scenario-sec">
          <div className="container case-split">
            <span className="mono case-sec__idx">{idx('Why it matters')}</span>
            <div>
              <h2 className="h-lg" data-reveal>{ev.scenario.title}</h2>
              <p className="scenario__setup" data-reveal>{ev.scenario.setup}</p>
              <div className="scenario" data-stagger>
                <div className="scenario__col scenario__col--without">
                  <span className="label">Without {p.title}</span>
                  <ul>{ev.scenario.without.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
                <div className="scenario__col scenario__col--with">
                  <span className="label">With {p.title}</span>
                  <ul>{ev.scenario.with.map((x) => <li key={x}>{x}</li>)}</ul>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {ev?.clip && (
        <section className="case-sec container">
          <Clip {...ev.clip} />
        </section>
      )}

      <section className="case-sec container case-split">
        <span className="mono case-sec__idx">{idx('The problem')}</span>
        <div>
          <h2 className="h-lg" data-reveal>{p.problem.heading}</h2>
          {p.problem.body.map((b) => <p key={b} data-reveal>{b}</p>)}
        </div>
      </section>

      <section className="case-sec container case-split">
        <span className="mono case-sec__idx">{idx('How it works')}</span>
        <div>
          <h2 className="h-lg" data-reveal>{p.howItWorks.heading}</h2>
          {p.howItWorks.body.map((b) => <p key={b} data-reveal>{b}</p>)}
        </div>
      </section>

      {ev?.diagram && (
        <section className="case-sec container">
          <span className="mono case-sec__idx dg__idx">{idx('Try it')}</span>
          <EvidenceDiagram kind={ev.diagram} />
        </section>
      )}

      <section className="case-sec container">
        <FlowDiagram title={p.flow.title} steps={p.flow.steps} />
      </section>

      {ev?.terminal && (
        <section className="case-sec container case-split">
          <span className="mono case-sec__idx">{idx('In the terminal')}</span>
          <Terminal {...ev.terminal} />
        </section>
      )}

      <section className="case-sec case-arch">
        <div className="container case-split">
          <span className="mono case-sec__idx">{idx('Architecture')}</span>
          <div>
            <h2 className="h-lg" data-reveal>Inside the repository</h2>
            <dl className="modules" data-stagger>
              {p.modules.map((m) => (
                <div key={m.name}>
                  <dt className="mono">{m.name}</dt>
                  <dd>{m.role}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {p.snippet && (
        <section className="case-sec container case-split">
          <span className="mono case-sec__idx">{idx('In detail')}</span>
          <figure className="code" data-reveal>
            <figcaption className="mono">{p.snippet.label}</figcaption>
            <pre><code>{p.snippet.code}</code></pre>
          </figure>
        </section>
      )}

      <section className="case-sec container case-split">
        <span className="mono case-sec__idx">{idx('Verified features')}</span>
        <ul className="checks" data-stagger>
          {p.verifiedFeatures.map((f) => <li key={f}>{f}</li>)}
        </ul>
      </section>

      <section className="case-sec container">
        <span className="mono case-sec__idx">{idx('Engineering decisions')}</span>
        <ol className="decisions" data-stagger>
          {p.decisions.map((d, k) => (
            <li key={d.title}>
              <span className="mono">{String(k + 1).padStart(2, '0')}</span>
              <h3>{d.title}</h3>
              <p>{d.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {p.tradeoffs.length > 0 && (
        <section className="case-sec container case-split">
          <span className="mono case-sec__idx">{idx('Limits & trade-offs')}</span>
          <ul className="tradeoffs" data-stagger>
            {p.tradeoffs.map((t) => <li key={t}>{t}</li>)}
          </ul>
        </section>
      )}

      <section className="case-cta container" data-reveal>
        <a href={p.githubUrl} target="_blank" rel="noreferrer" className="btn btn--solid">
          <Github size={16} aria-hidden="true" /> Read the source
        </a>
        {p.liveUrl && (
          <a href={p.liveUrl} target="_blank" rel="noreferrer" className="btn btn--ghost">
            Open the live demo <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        )}
      </section>

      <section className="case-sec container related" aria-labelledby="rel-h">
        <h2 id="rel-h" className="label">Related projects</h2>
        <ul data-stagger>
          {related.map((r) => (
            <li key={r.slug}>
              <Link to={`/projects/${r.slug}`} className="related__card">
                <span className="related__img"><img src={r.previewImage} alt="" loading="lazy" width={1440} height={900} /></span>
                <span className="mono">{projectNumber(r)}</span>
                <strong>{r.title}</strong>
                <span className="muted">{r.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <nav className="pager" aria-label="More projects">
        <Link to={`/projects/${prev.slug}`} className="pager__item">
          <span className="mono"><ArrowLeft size={14} aria-hidden="true" /> Previous</span>
          <strong>{prev.title}</strong>
        </Link>
        <Link to={`/projects/${next.slug}`} className="pager__item pager__item--next">
          <span className="mono">Next <ArrowRight size={14} aria-hidden="true" /></span>
          <strong>{next.title}</strong>
        </Link>
      </nav>
    </article>
  )
}
