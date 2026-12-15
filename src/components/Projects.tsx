import { useEffect, useRef } from 'react'
import { projects, type Project } from '../config/profile'
import { ago, useRepo } from '../lib/github'
import { ArrowRight, ArrowUpRight } from './Icons'

/** The project's real screenshot in a window frame, with a README excerpt overlapping its corner. */
function Preview({ p }: { p: Project }) {
  return (
    <div className="art">
      <div className="shot">
        <div className="shot-bar">
          <i /> <i /> <i />
          <span>{p.shot.url}</span>
        </div>
        <img src={p.shot.src} alt={p.shot.alt} loading="lazy" decoding="async" style={{ aspectRatio: p.shot.ratio }} />
        <div className="shot-gloss" aria-hidden="true" />
      </div>
      <figure className={`note note-${p.note.kind}`}>
        <figcaption>{p.note.title}</figcaption>
        {p.note.kind === 'term' ? (
          <pre>
            {p.note.lines.map((l, i) => (
              <span key={i} className={/^\[CRITICAL\]/.test(l) ? 'bad' : /^\[HIGH\]/.test(l) ? 'warn' : 'ok'}>
                {l}
              </span>
            ))}
          </pre>
        ) : (
          <blockquote>{p.note.lines.join(' ')}</blockquote>
        )}
      </figure>
    </div>
  )
}

function Scene({ p, i, total, next }: { p: Project; i: number; total: number; next?: Project }) {
  const ref = useRef<HTMLElement>(null)
  const info = useRepo(p.repo)
  const language = info?.language ?? p.fallback.language
  const license = info?.license ?? p.fallback.license
  const updated = ago(info?.pushedAt ?? null)
  const site = info?.homepage ?? p.homepage

  // pointer tilt for the preview (batched into one rAF)
  useEffect(() => {
    const el = ref.current!
    let raf = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        el.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 8}deg`)
        el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`)
      })
    }
    el.addEventListener('pointermove', move, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('pointermove', move)
    }
  }, [])

  return (
    <section
      id={p.id}
      ref={ref}
      className={`scene ${i === 0 ? 'scene-first' : ''} ${i === total - 1 ? 'scene-last' : ''}`}
      data-section
      style={{
        ['--bg' as string]: p.bg,
        ['--bg2' as string]: p.bg2,
        ['--accent' as string]: p.accent,
        // long single words (wallswitcher) get a slightly smaller title so they never break mid-word
        ['--tfs' as string]: Math.max(...p.name.split(' ').map((w) => w.length)) > 10 ? 'clamp(2.1rem, 3.6vw, 4.4rem)' : undefined,
      }}
    >
      <div className="scene-bg" aria-hidden="true" />
      <div className="scene-grid">
        <div className="scene-copy">
          <p className="scene-kicker mono">
            0{i + 1} / 0{total} <span>{p.kind}</span>
          </p>
          <h2 className="scene-title">{p.name}</h2>
          <p className="scene-desc">{p.description}</p>
          <dl className="scene-stats">
            {p.stats.map((s) => (
              <div key={s.v}>
                <dt>{s.v}</dt>
                <dd>{s.label}</dd>
              </div>
            ))}
          </dl>
          <p className="scene-facts mono">
            <span>{language.toLowerCase()}</span>
            <span>{license.toLowerCase()}</span>
            {updated && <span>pushed {updated}</span>}
          </p>
          <div className="scene-actions">
            <a className="btn-solid" href={`https://github.com/${p.repo}`} target="_blank" rel="noreferrer" data-cursor="open">
              view on github <ArrowRight />
            </a>
            {site && (
              <a className="btn-link" href={site} target="_blank" rel="noreferrer" data-cursor="open">
                {site.replace(/^https?:\/\//, '').replace(/\/$/, '')} <ArrowUpRight />
              </a>
            )}
          </div>
        </div>
        <div className="scene-art">
          <Preview p={p} />
        </div>
      </div>
      {next && <p className="scene-next mono">next: {next.name}</p>}
    </section>
  )
}

export default function Projects() {
  return (
    <>
      {projects.map((p, i) => (
        <Scene key={p.id} p={p} i={i} total={projects.length} next={projects[i + 1]} />
      ))}
    </>
  )
}
