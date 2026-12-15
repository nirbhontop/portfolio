import { useEffect } from 'react'

/** Elements that fade/rise in the first time they scroll into view (staggered by their position in the parent). */
const REVEAL = [
  '.scene-kicker', '.scene-title', '.scene-desc', '.scene-stats', '.scene-facts', '.tags', '.scene-actions',
  '.stack-head h2', '.stack-head p', '.gb-title', '.gb-sub',
].join(',')

/** [selector, factor] – scroll parallax: the element drifts by (distance from the viewport centre × factor). */
const PARALLAX: [string, number][] = [
  ['.scene-art', -0.09],
  ['.scene-copy', 0.035],
  ['.scene-bg', 0.2],
]

/**
 * Scroll polish shared by every section: one IntersectionObserver for reveals and a single rAF-batched scroll
 * listener for parallax (uses the independent `translate` property so it never fights a component's transform).
 */
export function useScrollFx(enabled: boolean) {
  useEffect(() => {
    if (!enabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in')
            io.unobserve(e.target)
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -7% 0px' },
    )

    const visible = new Set<HTMLElement>()
    const factors = new Map<HTMLElement, number>()
    const pio = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const el = e.target as HTMLElement
          if (e.isIntersecting) visible.add(el)
          else visible.delete(el)
        }
        update()
      },
      { rootMargin: '30% 0px 30% 0px' },
    )

    const tag = () => {
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (el.dataset.reveal !== undefined) return
        el.dataset.reveal = ''
        const idx = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0
        el.style.setProperty('--rd', String(Math.min(idx, 7)))
        io.observe(el)
      })
      for (const [sel, f] of PARALLAX) {
        document.querySelectorAll<HTMLElement>(sel).forEach((el) => {
          if (factors.has(el)) return
          factors.set(el, f)
          pio.observe(el)
        })
      }
    }

    let raf = 0
    const update = () => {
      raf = 0
      const vh = window.innerHeight
      visible.forEach((el) => {
        const r = el.getBoundingClientRect()
        const off = (r.top + r.height / 2 - vh / 2) * (factors.get(el) ?? 0)
        el.style.translate = `0 ${off.toFixed(1)}px`
      })
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)

    tag()
    let pending = 0
    const mo = new MutationObserver(() => {
      if (pending) return
      pending = requestAnimationFrame(() => {
        pending = 0
        tag()
      })
    })
    mo.observe(document.body, { childList: true, subtree: true })

    return () => {
      io.disconnect()
      pio.disconnect()
      mo.disconnect()
      cancelAnimationFrame(raf)
      cancelAnimationFrame(pending)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      factors.forEach((_, el) => {
        el.style.translate = ''
      })
    }
  }, [enabled])
}
