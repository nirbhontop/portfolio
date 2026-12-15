/**
 * Live Discord presence through Lanyard (https://github.com/Phineas/lanyard).
 * The Discord account must be in the Lanyard Discord server (discord.gg/lanyard) for presence to be public.
 *
 * One shared connection (ref-counted) → WebSocket `wss://api.lanyard.rest/socket`:
 *   op 1 hello → we send op 2 { subscribe_to_id } → op 0 INIT_STATE / PRESENCE_UPDATE, op 3 heartbeat.
 * Falls back to REST (one request, then slow polling only while the socket is down).
 */
import { useSyncExternalStore } from 'react'
import { profile } from '../config/profile'

export interface LanyardSpotify {
  track_id: string
  song: string
  artist: string
  album: string
  album_art_url: string | null
  timestamps: { start: number; end: number }
}
export interface LanyardActivity {
  id: string
  name: string
  type: number
  state?: string
  details?: string
  application_id?: string
  emoji?: { name: string; id?: string; animated?: boolean }
  assets?: { large_image?: string; large_text?: string; small_image?: string }
  timestamps?: { start?: number; end?: number }
}
export interface LanyardData {
  discord_status: 'online' | 'idle' | 'dnd' | 'offline'
  discord_user: { id: string; username: string; global_name?: string | null; display_name?: string | null; avatar: string | null }
  activities: LanyardActivity[]
  listening_to_spotify: boolean
  spotify: LanyardSpotify | null
}
export type LanyardState =
  | { phase: 'connecting'; data: null; lastSpotify: LanyardSpotify | null }
  | { phase: 'live' | 'rest'; data: LanyardData; lastSpotify: LanyardSpotify | null }
  | { phase: 'error'; data: LanyardData | null; error: string; lastSpotify: LanyardSpotify | null }

const WS_URL = 'wss://api.lanyard.rest/socket'
const REST_URL = (id: string) => `https://api.lanyard.rest/v1/users/${id}`

class LanyardStore {
  private state: LanyardState = { phase: 'connecting', data: null, lastSpotify: null }
  private listeners = new Set<() => void>()
  private refs = 0
  private ws: WebSocket | null = null
  private heartbeat = 0
  private retry = 0
  private retryTimer = 0
  private pollTimer = 0
  private stopped = true

  constructor(private id: string) {}

  subscribe = (l: () => void) => {
    this.listeners.add(l)
    if (++this.refs === 1) this.start()
    return () => {
      this.listeners.delete(l)
      if (--this.refs === 0) this.stop()
    }
  }
  getSnapshot = () => this.state

  private set(next: LanyardState) {
    this.state = next
    this.listeners.forEach((l) => l())
  }

  private apply(data: LanyardData, phase: 'live' | 'rest') {
    const lastSpotify = data.spotify ?? this.state.lastSpotify
    this.set({ phase, data, lastSpotify })
  }

  private onVisibility = () => {
    if (document.hidden || this.stopped) return
    if (!this.ws || this.ws.readyState > 1) this.connect()
  }

  private start() {
    this.stopped = false
    document.addEventListener('visibilitychange', this.onVisibility)
    void this.fetchRest()
    this.connect()
  }

  private stop() {
    this.stopped = true
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.clearInterval(this.heartbeat)
    window.clearTimeout(this.retryTimer)
    window.clearTimeout(this.pollTimer)
    const ws = this.ws
    this.ws = null
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      try {
        ws.close(1000)
      } catch {
        /* already closed */
      }
    }
  }

  private async fetchRest() {
    try {
      const res = await fetch(REST_URL(this.id), { cache: 'no-store' })
      const json = await res.json()
      if (this.stopped) return
      if (json.success) {
        if (this.state.phase !== 'live') this.apply(json.data as LanyardData, 'rest')
      } else {
        this.set({
          phase: 'error',
          data: this.state.data,
          error: json.error?.message ?? 'presence unavailable',
          lastSpotify: this.state.lastSpotify,
        })
      }
    } catch {
      if (this.stopped) return
      if (!this.state.data)
        this.set({ phase: 'error', data: null, error: 'network error', lastSpotify: this.state.lastSpotify })
    }
  }

  private connect() {
    if (this.stopped || document.hidden) return
    if (this.ws && this.ws.readyState <= 1) return
    window.clearTimeout(this.retryTimer)
    let ws: WebSocket
    try {
      ws = new WebSocket(WS_URL)
    } catch {
      this.scheduleReconnect()
      return
    }
    this.ws = ws
    ws.onmessage = (ev) => {
      let msg: { op: number; t?: string; d: any }
      try {
        msg = JSON.parse(ev.data as string)
      } catch {
        return
      }
      if (msg.op === 1) {
        ws.send(JSON.stringify({ op: 2, d: { subscribe_to_id: this.id } }))
        window.clearInterval(this.heartbeat)
        this.heartbeat = window.setInterval(() => {
          if (ws.readyState === 1) ws.send(JSON.stringify({ op: 3 }))
        }, msg.d.heartbeat_interval ?? 30000)
      } else if (msg.op === 0 && (msg.t === 'INIT_STATE' || msg.t === 'PRESENCE_UPDATE')) {
        this.retry = 0
        window.clearTimeout(this.pollTimer)
        this.apply(msg.d as LanyardData, 'live')
      }
    }
    ws.onerror = () => {
      /* onclose follows */
    }
    ws.onclose = () => {
      window.clearInterval(this.heartbeat)
      if (this.ws === ws) this.ws = null
      if (this.stopped) return
      if (this.state.phase === 'live') this.set({ ...this.state, phase: 'rest' } as LanyardState)
      this.scheduleReconnect()
    }
  }

  private scheduleReconnect() {
    if (this.stopped) return
    const delay = Math.min(30000, 1000 * 2 ** this.retry++) + Math.random() * 500
    this.retryTimer = window.setTimeout(() => this.connect(), delay)
    // While the socket is down, poll REST sparsely so the UI is never stale for long.
    window.clearTimeout(this.pollTimer)
    this.pollTimer = window.setTimeout(() => void this.fetchRest(), 20000)
  }
}

export const lanyardStore = new LanyardStore(profile.discordId)

export function useLanyard(): LanyardState {
  return useSyncExternalStore(lanyardStore.subscribe, lanyardStore.getSnapshot)
}

export function avatarUrl(u: LanyardData['discord_user'] | undefined, size = 256): string | null {
  if (!u?.avatar) return null
  const ext = u.avatar.startsWith('a_') ? 'gif' : 'png'
  return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.${ext}?size=${size}`
}

export function activityImage(a: LanyardActivity): string | null {
  const img = a.assets?.large_image
  if (!img) return null
  if (img.startsWith('mp:external/')) return `https://media.discordapp.net/external/${img.slice('mp:external/'.length)}`
  if (img.startsWith('mp:')) return `https://media.discordapp.net/${img.slice(3)}`
  if (a.application_id) return `https://cdn.discordapp.com/app-assets/${a.application_id}/${img}.png`
  return null
}

export const statusText: Record<string, string> = {
  online: 'online on discord',
  idle: 'idle on discord',
  dnd: 'do not disturb on discord',
  offline: 'offline on discord',
}
export const statusColor: Record<string, string> = {
  online: '#3ddc84',
  idle: '#f5b73b',
  dnd: '#ff5468',
  offline: '#6d7078',
}
