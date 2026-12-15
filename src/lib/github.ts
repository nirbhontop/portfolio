import { useEffect, useState } from 'react'

export interface RepoInfo {
  language: string | null
  license: string | null
  pushedAt: string | null
  topics: string[]
  stars: number
  homepage: string | null
}

const cacheGet = <T,>(key: string, maxAgeMs: number): T | null => {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const { t, v } = JSON.parse(raw)
    return Date.now() - t < maxAgeMs ? (v as T) : null
  } catch {
    return null
  }
}
const cacheSet = (key: string, v: unknown) => {
  try {
    sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v }))
  } catch {
    /* quota */
  }
}

let reposPromise: Promise<Record<string, RepoInfo>> | null = null
/** One request for all public repos (instead of one per project) — keeps us far below the unauthenticated rate limit. */
function loadRepos(): Promise<Record<string, RepoInfo>> {
  const cached = cacheGet<Record<string, RepoInfo>>('repos:nirbhontop', 15 * 60e3)
  if (cached) return Promise.resolve(cached)
  if (!reposPromise) {
    reposPromise = fetch('https://api.github.com/users/nirbhontop/repos?per_page=100&sort=pushed', {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((list: any[]) => {
        const out: Record<string, RepoInfo> = {}
        for (const d of list) {
          out[String(d.full_name).toLowerCase()] = {
            language: d.language ?? null,
            license: d.license?.spdx_id && d.license.spdx_id !== 'NOASSERTION' ? d.license.spdx_id : null,
            pushedAt: d.pushed_at ?? null,
            topics: d.topics ?? [],
            stars: d.stargazers_count ?? 0,
            homepage: d.homepage || null,
          }
        }
        cacheSet('repos:nirbhontop', out)
        return out
      })
      .catch((e) => {
        reposPromise = null // allow a later retry
        throw e
      })
  }
  return reposPromise
}

export function useRepo(repo: string): RepoInfo | null {
  const [info, setInfo] = useState<RepoInfo | null>(() => cacheGet<Record<string, RepoInfo>>('repos:nirbhontop', 15 * 60e3)?.[repo.toLowerCase()] ?? null)
  useEffect(() => {
    if (info) return
    let dead = false
    loadRepos()
      .then((all) => {
        if (!dead) setInfo(all[repo.toLowerCase()] ?? null)
      })
      .catch(() => {
        /* keep the static fallback shown in the UI */
      })
    return () => {
      dead = true
    }
  }, [repo, info])
  return info
}

export interface Contribs {
  total: number
  days: { date: string; count: number; level: number }[]
}

export function useContributions(user: string, active: boolean) {
  const [data, setData] = useState<Contribs | null>(() => cacheGet<Contribs>(`contrib:${user}`, 30 * 60e3))
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!active || data) return
    const ac = new AbortController()
    fetch(`https://github-contributions-api.jogruber.de/v4/${user}?y=last`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        const v: Contribs = { total: d.total?.lastYear ?? 0, days: d.contributions }
        cacheSet(`contrib:${user}`, v)
        setData(v)
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(true)
      })
    return () => ac.abort()
  }, [user, active, data])
  return { data, error }
}

export function ago(iso: string | null): string | null {
  if (!iso) return null
  const s = (Date.now() - new Date(iso).getTime()) / 1000
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`
  if (s < 86400) return `${Math.round(s / 3600)}h ago`
  if (s < 86400 * 60) return `${Math.round(s / 86400)}d ago`
  return `${Math.round(s / 86400 / 30)}mo ago`
}
