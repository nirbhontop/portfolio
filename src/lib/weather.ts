import { useEffect, useState } from 'react'
import { place } from '../config/profile'

export interface Weather {
  temp: number
  feels: number
  humidity: number
  wind: number
  code: number
  isDay: boolean
  hi: number
  lo: number
  visibilityKm: number | null
  sunrise: string
  sunset: string
  nextSunrise: string | null
  elevation: number
  hourly: { time: string; temp: number; code: number; isDay: boolean }[]
  nowIso: string
  fetchedAt: number
}

const URL_ =
  `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}` +
  `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
  `&hourly=temperature_2m,weather_code,visibility,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset` +
  `&timezone=${encodeURIComponent(place.timeZone)}&forecast_days=3&wind_speed_unit=kmh`

export async function fetchWeather(signal?: AbortSignal): Promise<Weather> {
  const res = await fetch(URL_, { signal })
  if (!res.ok) throw new Error(`weather ${res.status}`)
  const j = await res.json()
  const cur = j.current
  const nowIso: string = cur.time
  // hourly: find index of current hour (timestamps are local, same tz as `current.time`)
  const hourStr = nowIso.slice(0, 13)
  let i = j.hourly.time.findIndex((t: string) => t.slice(0, 13) === hourStr)
  if (i < 0) i = 0
  const vis = j.hourly.visibility?.[i]
  return {
    temp: cur.temperature_2m,
    feels: cur.apparent_temperature,
    humidity: cur.relative_humidity_2m,
    wind: cur.wind_speed_10m,
    code: cur.weather_code,
    isDay: cur.is_day === 1,
    hi: j.daily.temperature_2m_max[0],
    lo: j.daily.temperature_2m_min[0],
    visibilityKm: typeof vis === 'number' ? vis / 1000 : null,
    sunrise: j.daily.sunrise[0],
    sunset: j.daily.sunset[0],
    nextSunrise: j.daily.sunrise[1] ?? null,
    elevation: j.elevation,
    hourly: j.hourly.time.slice(i, i + 12).map((t: string, k: number) => ({
      time: t,
      temp: j.hourly.temperature_2m[i + k],
      code: j.hourly.weather_code[i + k],
      isDay: j.hourly.is_day[i + k] === 1,
    })),
    nowIso,
    fetchedAt: Date.now(),
  }
}

export function useWeather(active: boolean) {
  const [data, setData] = useState<Weather | null>(null)
  const [error, setError] = useState(false)
  const [tick, setTick] = useState(0)
  useEffect(() => {
    if (!active) return
    const ac = new AbortController()
    fetchWeather(ac.signal)
      .then((w) => {
        setData(w)
        setError(false)
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(true)
      })
    const id = window.setTimeout(() => setTick((t) => t + 1), 10 * 60 * 1000)
    return () => {
      ac.abort()
      window.clearTimeout(id)
    }
  }, [active, tick])
  return { data, error, retry: () => setTick((t) => t + 1) }
}

export type Sky = 'clear' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm'
export function describe(code: number): { text: string; sky: Sky } {
  if (code === 0) return { text: 'clear', sky: 'clear' }
  if (code === 1) return { text: 'mostly clear', sky: 'clear' }
  if (code === 2) return { text: 'partly cloudy', sky: 'cloud' }
  if (code === 3) return { text: 'overcast', sky: 'cloud' }
  if (code === 45 || code === 48) return { text: 'fog', sky: 'fog' }
  if (code >= 51 && code <= 57) return { text: 'drizzle', sky: 'rain' }
  if (code >= 61 && code <= 67) return { text: 'rain', sky: 'rain' }
  if (code >= 71 && code <= 77) return { text: 'snow', sky: 'snow' }
  if (code >= 80 && code <= 82) return { text: 'rain showers', sky: 'rain' }
  if (code === 85 || code === 86) return { text: 'snow showers', sky: 'snow' }
  if (code >= 95) return { text: 'thunderstorm', sky: 'storm' }
  return { text: 'unsettled', sky: 'cloud' }
}
