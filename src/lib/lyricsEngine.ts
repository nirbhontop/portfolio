import { lyrics, type LyricLine } from '../config/lyrics'

export const lineIndexAt = (t: number): number => {
  let lo = 0
  let hi = lyrics.length - 1
  let ans = -1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    if (lyrics[mid].start <= t) {
      ans = mid
      lo = mid + 1
    } else hi = mid - 1
  }
  if (ans >= 0 && t >= lyrics[ans].end) return -1 - ans // past the end of that line, in a gap: encode as negative
  return ans
}

/** Resolve to the active line index, or -1 when no line is active. */
export const activeIndex = (t: number): number => {
  const i = lineIndexAt(t)
  return i < 0 && i !== -1 ? -1 : i
}

export const words = (l: LyricLine) => l.text.split(' ')

/** Index of the currently sung word (fractional-free). Word duration is proportional to its length. */
export function wordIndexAt(line: LyricLine, t: number): number {
  const ws = words(line)
  const weights = ws.map((w) => w.length + 2)
  const total = weights.reduce((a, b) => a + b, 0)
  const span = (line.end - line.start) * 0.88
  let acc = 0
  const p = (t - line.start) / span
  for (let i = 0; i < ws.length; i++) {
    acc += weights[i] / total
    if (p < acc) return i
  }
  return ws.length - 1
}

export const fmt = (s: number) => {
  s = Math.max(0, Math.floor(s))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
