import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Github } from '../components/typography/Icons'
import { SplitText } from '../components/typography/SplitText'
import { ProjectIndex } from '../components/projects/ProjectIndex'
import { projects, projectNumber } from '../data/projects'
import { evidence, flagshipSlugs } from '../data/evidence'

const isFlag = (slug: string) => (flagshipSlugs as readonly string[]).includes(slug)
const ordered = [...projects.filter((p) => isFlag(p.slug)), ...projects.filter((p) => !isFlag(p.slug))]
import { useMeta } from '../hooks/useMeta'

export default function Projects() {
  useMeta('Projects', 'Seven projects by Nirbhaya Shiwakoti: MCP security tooling in Rust, a provenance protocol, a Windows wallpaper switcher, a cipher workbench and a wind harp.')

  return (
    <>
      <section className="page-hero container" data-hero>
        <div className="page-hero__meta" data-stagger>
          <span className="mono">Index / {String(projects.length).padStart(2, '0')} entries</span>
          <span className="mono">Rust · TypeScript · JavaScript</span>
        </div>
        <SplitText as="h1" className="page-hero__title" text="Selected engineering, 2026." emphasis={['engineering']} />
        <p className="page-hero__lede" data-reveal data-delay="0.6">
          Each project is described from its own repository — what it does, how it's built, and what it deliberately
          does not do. Hover a row to preview; open one for the full case study.
        </p>
      </section>

      <section className="container section--tight" aria-label="Project index">
        <ProjectIndex />
      </section>

      <section className="spreads" aria-label="Project spreads">
        {ordered.map((p, i) => (
          <article key={p.slug} className={`spread ${i % 2 ? 'spread--flip' : ''}${isFlag(p.slug) ? ' spread--flag' : ''}`}>
            <div className="container spread__grid">
              <div className="spread__media" data-clip>
                <img src={p.previewImage} alt={p.previewAlt} loading="lazy" decoding="async" width={1440} height={900} data-parallax="8" />
              </div>
              <div className="spread__text">
                <span className="spread__num" aria-hidden="true">{projectNumber(p)}</span>
                <span className="mono">{p.category}</span>
                {isFlag(p.slug) && <span className="flag-badge">Flagship</span>}
                <h2 className="spread__title" data-reveal>
                  <Link to={`/projects/${p.slug}`}>{p.title}</Link>
                </h2>
                <p className="spread__kicker" data-reveal>{p.kicker}</p>
                <p data-reveal>{p.summary}</p>
                {isFlag(p.slug) && (
                  <ul className="flag__proof" data-stagger>
                    {evidence[p.slug].proof.slice(0, 3).map((x) => <li key={x.label}><b>{x.value}</b><span>{x.label}</span></li>)}
                  </ul>
                )}
                <ul className="tags" data-stagger>
                  {p.technologies.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
                <div className="spread__links" data-reveal>
                  <Link to={`/projects/${p.slug}`} className="btn btn--solid btn--sm">
                    Case study <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                  <a href={p.githubUrl} target="_blank" rel="noreferrer" className="ulink">
                    <Github size={14} aria-hidden="true" /> Source
                  </a>
                  {p.liveUrl ? (
                    <a href={p.liveUrl} target="_blank" rel="noreferrer" className="ulink">
                      Live demo <ArrowUpRight size={12} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="mono muted">No live demo — desktop app</span>
                  )}
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>
    </>
  )
}
