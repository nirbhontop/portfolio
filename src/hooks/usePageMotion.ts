import { useLayoutEffect, type RefObject } from 'react'
import { gsap, ScrollTrigger, EASE, DUR, prefersReducedMotion, heroDelay } from '../lib/motion'

/**
 * Declarative scroll choreography. Pages mark elements with data attributes:
 *   data-split      → words (from <SplitText>) rise out of a mask
 *   data-reveal     → fade + lift on enter (data-delay optional)
 *   data-stagger    → direct children enter in sequence
 *   data-clip       → image wipes open from the bottom
 *   data-parallax   → drifts by data-parallax (percent) while scrolling
 *   data-line       → hairline draws from left
 *   data-scrub-x    → moves horizontally with scroll (percent)
 * Everything is skipped under prefers-reduced-motion.
 */
export function usePageMotion(scope: RefObject<HTMLElement | null>, key: string) {
  useLayoutEffect(() => {
    const root = scope.current
    if (!root) return
    if (prefersReducedMotion()) {
      root.classList.add('motion-off')
      return
    }

    const ctx = gsap.context(() => {
      const isHero = (el: Element) => !!el.closest('[data-hero]')
      const hd = heroDelay()
      const delayOf = (el: HTMLElement, base = 0) =>
        Number(el.dataset.delay ?? base) + (isHero(el) ? hd : 0)
      const st = (el: Element, start = 'top 88%') =>
        isHero(el) ? undefined : { trigger: el, start, once: true }

      gsap.utils.toArray<HTMLElement>('[data-split]', root).forEach((el) => {
        const words = el.querySelectorAll('.w > span')
        gsap.fromTo(
          words,
          { yPercent: 115, rotate: 4 },
          {
            yPercent: 0,
            rotate: 0,
            duration: DUR.slow,
            ease: EASE.out,
            stagger: 0.045,
            // drop the transform layer once settled so text re-rasterises crisply
            clearProps: 'transform',
            delay: delayOf(el, isHero(el) ? 0.25 : 0),
            scrollTrigger: st(el),
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('[data-reveal]', root).forEach((el) => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, y: 36 },
          {
            autoAlpha: 1,
            y: 0,
            duration: DUR.base,
            ease: EASE.out,
            delay: delayOf(el),
            scrollTrigger: st(el),
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('[data-stagger]', root).forEach((el) => {
        gsap.fromTo(
          el.children,
          { autoAlpha: 0, y: 28 },
          {
            autoAlpha: 1,
            y: 0,
            duration: DUR.base,
            ease: EASE.out,
            stagger: 0.07,
            clearProps: 'transform',
            delay: delayOf(el),
            scrollTrigger: st(el),
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('[data-clip]', root).forEach((el) => {
        const img = el.querySelector('img')
        gsap.fromTo(
          el,
          { clipPath: 'inset(100% 0% 0% 0%)' },
          {
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: DUR.slow,
            ease: EASE.inOut,
            scrollTrigger: st(el, 'top 85%'),
          },
        )
        if (img)
          gsap.fromTo(
            img,
            { scale: 1.18 },
            { scale: 1, duration: DUR.slow * 1.3, ease: EASE.out, scrollTrigger: st(el, 'top 85%') },
          )
      })

      gsap.utils.toArray<HTMLElement>('[data-line]', root).forEach((el) => {
        gsap.fromTo(
          el,
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: 'left center',
            duration: DUR.slow,
            ease: EASE.inOut,
            scrollTrigger: st(el, 'top 95%'),
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('[data-parallax]', root).forEach((el) => {
        const amt = Number(el.dataset.parallax || 12)
        gsap.fromTo(
          el,
          { yPercent: -amt / 2 },
          {
            yPercent: amt / 2,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
          },
        )
      })

      gsap.utils.toArray<HTMLElement>('[data-scrub-x]', root).forEach((el) => {
        const amt = Number(el.dataset.scrubX || -20)
        gsap.fromTo(
          el,
          { xPercent: 0 },
          {
            xPercent: amt,
            ease: 'none',
            scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 },
          },
        )
      })
    }, root)

    // Images loading late can change layout; refresh positions once fonts/images settle.
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 400)
    return () => {
      window.clearTimeout(t)
      ctx.revert()
    }
  }, [scope, key])
}
