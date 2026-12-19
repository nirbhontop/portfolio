import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

export const EASE = {
  out: 'expo.out',
  inOut: 'power3.inOut',
  soft: 'power2.out',
}

export const DUR = { fast: 0.45, base: 0.9, slow: 1.3 }

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export { gsap, ScrollTrigger }

/** Set by <Intro> while the first-load curtain is up so hero choreography waits for it. */
export const introState = { pending: false }
export const heroDelay = () => (introState.pending ? 1.75 : 0)
