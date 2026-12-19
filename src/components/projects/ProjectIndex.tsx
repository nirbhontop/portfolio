import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { projects, projectNumber, type Project } from '../../data/projects'
import { gsap, prefersReducedMotion } from '../../lib/motion'

/**
 * Editorial index of projects. On fine pointers a preview image follows the cursor and
 * cross-fades between projects; on touch the rows simply link through.
 */
export function ProjectIndex({ items = projects }: { items?: Project[] }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const floatRef = useRef<HTMLDivElement>(null)
  const xTo = useRef<((v: number) => void) | null>(null)
  const yTo = useRef<((v: number) => void) | null>(null)

  const fine = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches

  const onMove = (e: React.PointerEvent) => {
    if (!fine() || !floatRef.current || !wrapRef.current) return
    if (!xTo.current) {
      xTo.current = gsap.quickTo(floatRef.current, 'x', { duration: 0.6, ease: 'power3' })
      yTo.current = gsap.quickTo(floatRef.current, 'y', { duration: 0.6, ease: 'power3' })
    }
    const r = wrapRef.current.getBoundingClientRect()
    xTo.current(e.clientX - r.left)
    yTo.current!(e.clientY - r.top)
  }

  const show = (slug: string) => {
    const f = floatRef.current
    if (!f || !fine()) return
    f.querySelectorAll<HTMLElement>('[data-slug]').forEach((img) => {
      img.classList.toggle('is-on', img.dataset.slug === slug)
    })
    gsap.to(f, { autoAlpha: 1, scale: 1, duration: prefersReducedMotion() ? 0 : 0.4, ease: 'power3.out' })
  }
  const hide = () => {
    if (floatRef.current) gsap.to(floatRef.current, { autoAlpha: 0, scale: 0.85, duration: 0.3 })
  }

  return (
    <div className="pindex" ref={wrapRef} onPointerMove={onMove} onPointerLeave={hide}>
      <ol data-stagger>
        {items.map((p) => (
          <li key={p.slug}>
            <Link
              to={`/projects/${p.slug}`}
              className="pindex__row"
              onPointerEnter={() => show(p.slug)}
              onFocus={() => show(p.slug)}
              onBlur={hide}
            >
              <span className="pindex__num mono">{projectNumber(p)}</span>
              <span className="pindex__title">{p.title}</span>
              <span className="pindex__cat mono">{p.category.split(' / ').slice(0, 2).join(' / ')}</span>
              <span className="pindex__stack mono">{p.technologies.slice(0, 2).join(' · ')}</span>
              <span className="pindex__go" aria-hidden="true">
                <ArrowUpRight size={20} />
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="pindex__float" ref={floatRef} aria-hidden="true">
        {items.map((p) => (
          <img key={p.slug} data-slug={p.slug} src={p.previewImage} alt="" loading="lazy" decoding="async" width={1440} height={900} />
        ))}
      </div>
    </div>
  )
}
