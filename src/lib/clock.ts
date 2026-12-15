import { useEffect, useState } from 'react'

export function useClock(timeZone: string, intervalMs = 10000) {
  const fmt = () =>
    new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())
  const [t, setT] = useState(fmt)
  useEffect(() => {
    setT(fmt())
    const id = window.setInterval(() => setT(fmt()), intervalMs)
    return () => window.clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeZone, intervalMs])
  return t
}

export const tween = (
  from: number,
  to: number,
  ms: number,
  ease: (t: number) => number,
  on: (v: number) => void,
): Promise<void> =>
  new Promise((res) => {
    const t0 = performance.now()
    const f = (now: number) => {
      const k = Math.min(1, (now - t0) / ms)
      on(from + (to - from) * ease(k))
      if (k < 1) requestAnimationFrame(f)
      else res()
    }
    requestAnimationFrame(f)
  })
