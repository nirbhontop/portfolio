import { useMemo, useRef } from 'react'
import { place } from '../config/profile'
import { describe, useWeather, type Sky, type Weather } from '../lib/weather'
import { useClock } from '../lib/clock'
import { useRaf, useReducedMotion, useVisible, fitCanvas, clamp } from '../lib/hooks'
import { useTheme } from '../lib/theme'

const hh = (iso: string) => iso.slice(11, 13)
const parse = (iso: string) => Date.parse(iso + 'Z') // zone-local strings, compared with each other only
function daypart(h: number) {
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 21) return 'evening'
  return 'night'
}
const dur = (ms: number) => {
  const m = Math.max(0, Math.round(ms / 60000))
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
}

export function Glyph({ sky, day, size = 120 }: { sky: Sky; day: boolean; size?: number }) {
  const cloud = (
    <g>
      <ellipse cx="58" cy="76" rx="30" ry="19" fill="url(#gc)" />
      <ellipse cx="82" cy="68" rx="26" ry="22" fill="url(#gc)" />
      <ellipse cx="46" cy="66" rx="20" ry="17" fill="url(#gc)" />
      <ellipse cx="70" cy="82" rx="38" ry="14" fill="url(#gc)" />
    </g>
  )
  return (
    <svg width={size} height={size} viewBox="0 0 130 130" aria-hidden="true">
      <defs>
        <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f6fa" />
          <stop offset="1" stopColor="#9aa1ad" />
        </linearGradient>
        <radialGradient id="gs" cx="0.4" cy="0.35" r="0.8">
          <stop offset="0" stopColor="#fff6c9" />
          <stop offset="1" stopColor="#ffb340" />
        </radialGradient>
        <radialGradient id="gm" cx="0.35" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#aab4cf" />
        </radialGradient>
      </defs>
      {sky === 'clear' &&
        (day ? (
          <g>
            <circle cx="65" cy="65" r="42" fill="#ffb340" opacity="0.18" />
            <circle cx="65" cy="65" r="27" fill="url(#gs)" />
          </g>
        ) : (
          <g>
            <circle cx="65" cy="65" r="26" fill="url(#gm)" />
            <circle cx="75" cy="58" r="22" fill="#0c0d12" opacity="0.88" />
          </g>
        ))}
      {sky !== 'clear' && (
        <g>
          {day && sky === 'cloud' && <circle cx="86" cy="44" r="18" fill="url(#gs)" opacity="0.9" />}
          {cloud}
        </g>
      )}
      {sky === 'rain' &&
        [48, 64, 80].map((x, i) => <path key={x} d={`M${x} 98l-5 14`} stroke="#8fc2ff" strokeWidth="4" strokeLinecap="round" opacity={0.9 - i * 0.1} />)}
      {sky === 'snow' && [46, 64, 82].map((x) => <circle key={x} cx={x} cy={106} r="3.4" fill="#fff" />)}
      {sky === 'fog' && [96, 106, 116].map((y, i) => <path key={y} d={`M${34 + i * 6} ${y}h${60 - i * 8}`} stroke="#c9ced8" strokeWidth="4" strokeLinecap="round" opacity="0.8" />)}
      {sky === 'storm' && <path d="M68 88l-12 20h10l-6 16 18-24H66l7-12z" fill="#ffd34d" />}
    </svg>
  )
}

function SkyFx({ sky, active }: { sky: Sky; active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const { theme } = useTheme()
  const parts = useRef<{ x: number; y: number; v: number; s: number }[]>([])
  useRaf((dt) => {
    const c = ref.current
    if (!c) return
    const { w, h, dpr } = fitCanvas(c, 1.25)
    const ctx = c.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const n = sky === 'rain' || sky === 'storm' ? 140 : sky === 'snow' ? 110 : 70
    while (parts.current.length < n) parts.current.push({ x: Math.random() * w, y: Math.random() * h, v: 0.4 + Math.random(), s: 0.5 + Math.random() })
    parts.current.length = n
    const rgb = theme === 'light' ? '30,35,50' : '255,255,255'
    for (const p of parts.current) {
      if (sky === 'rain' || sky === 'storm') {
        p.y += p.v * 900 * dt
        p.x -= p.v * 160 * dt
        ctx.strokeStyle = `rgba(${rgb},${0.18 + p.v * 0.15})`
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(p.x, p.y)
        ctx.lineTo(p.x + 3, p.y - 16 * p.v)
        ctx.stroke()
      } else if (sky === 'snow') {
        p.y += p.v * 60 * dt
        p.x += Math.sin(p.y * 0.02 + p.s * 6) * 14 * dt
        ctx.fillStyle = `rgba(${rgb},${0.35 + p.v * 0.3})`
        ctx.fillRect(p.x, p.y, 2.2 * p.s, 2.2 * p.s)
      } else {
        p.y += p.v * 22 * dt
        p.x -= p.v * 6 * dt
        ctx.fillStyle = `rgba(${rgb},${0.12 + p.v * 0.12})`
        ctx.fillRect(p.x, p.y, 1.4 * p.s, 1.4 * p.s)
      }
      if (p.y > h + 20) {
        p.y = -20
        p.x = Math.random() * w
      }
      if (p.x < -10) p.x = w + 10
    }
  }, active && !reduced)
  return <canvas ref={ref} className="sky-fx" aria-hidden="true" />
}

export default function WeatherSection() {
  const ref = useRef<HTMLElement>(null)
  const visible = useVisible(ref, '300px')
  const wx = useWeather(visible || false)
  const time = useClock(place.timeZone)
  const w: Weather | null = wx.data
  const info = w ? describe(w.code) : null
  const hour = parseInt(time.slice(0, 2), 10)

  const sun = useMemo(() => {
    if (!w) return null
    const now = parse(w.nowIso)
    const rise = parse(w.sunrise)
    const set = parse(w.sunset)
    const next = w.nextSunrise ? parse(w.nextSunrise) : rise + 864e5
    const t = clamp((now - rise) / (set - rise), -0.15, 1.15)
    const label = now < rise ? `sunrise in ${dur(rise - now)}` : now < set ? `sunset in ${dur(set - now)}` : `sunrise in ${dur(next - now)}`
    return { t, label, rise: w.sunrise.slice(11, 16), set: w.sunset.slice(11, 16) }
  }, [w])

  const ang = sun ? Math.PI * (1 - clamp(sun.t, 0, 1)) : Math.PI
  const sx = 50 + 46 * Math.cos(ang)
  const sy = 50 - 46 * Math.sin(ang)

  return (
    <section id="weather" ref={ref} className="weather" data-section>
      <SkyFx sky={info?.sky ?? 'cloud'} active={visible} />
      <div className="sec-head">
        <h2 className="city">{place.city}</h2>
        <span className="city-time">
          {time} <em>{daypart(hour)}</em>
        </span>
      </div>

      {w && info ? (
        <>
          <div className="wx-main">
            <div className="wx-temp" aria-label={`${Math.round(w.temp)} degrees celsius`}>
              {Math.round(w.temp)}
              <sup>°C</sup>
            </div>
            <div className="wx-glass">
              <div className="wx-glass-inner" />
              <Glyph sky={info.sky} day={w.isDay} size={150} />
            </div>
            <div className="wx-detail">
              <h3>{info.text}</h3>
              <ul>
                <li>feels {Math.round(w.feels)}°</li>
                <li>
                  {Math.round(w.hi)}° / {Math.round(w.lo)}°
                </li>
                <li>{Math.round(w.wind)} km/h wind</li>
                {w.visibilityKm !== null && <li>{w.visibilityKm >= 10 ? Math.round(w.visibilityKm) : w.visibilityKm.toFixed(1)} km visibility</li>}
                <li>{Math.round(w.humidity)}% humid</li>
                <li>{Math.round(w.elevation).toLocaleString('en-US')} m elevation</li>
              </ul>
              <small className="src">live · open-meteo · {place.area}</small>
            </div>
          </div>
          {sun && (
            <div className="wx-sun" aria-label={sun.label}>
              <svg viewBox="0 0 100 52" preserveAspectRatio="none" aria-hidden="true">
                <path d="M4 50A46 46 0 0 1 96 50" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeDasharray="1.5 2.2" strokeWidth="0.5" vectorEffect="non-scaling-stroke" />
              </svg>
              <i className="sun-dot" style={{ left: `${sx}%`, top: `${(sy / 52) * 100}%` }} />
              <span className="l">{sun.rise}</span>
              <span className="m">{sun.label}</span>
              <span className="r">{sun.set}</span>
            </div>
          )}
          <ol className="wx-hours">
            {w.hourly.map((h, i) => {
              const d = describe(h.code)
              return (
                <li key={h.time} className={i === 0 ? 'now' : ''}>
                  <span>{i === 0 ? 'now' : hh(h.time)}</span>
                  <Glyph sky={d.sky} day={h.isDay} size={34} />
                  <b>{Math.round(h.temp)}°</b>
                </li>
              )
            })}
          </ol>
        </>
      ) : (
        <div className="wx-empty">
          {wx.error ? (
            <>
              <p>weather is unavailable right now.</p>
              <button className="btn-ghost" onClick={wx.retry}>
                try again
              </button>
            </>
          ) : (
            <p>reading the sky over {place.city}…</p>
          )}
        </div>
      )}
      <p className="hint">scroll to see what i'm up to</p>
    </section>
  )
}
