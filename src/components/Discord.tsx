import { useEffect, useRef } from 'react'
import { profile } from '../config/profile'
import { activityImage, avatarUrl, statusColor, statusText, useLanyard, type LanyardActivity } from '../lib/lanyard'
import { useRaf, useVisible } from '../lib/hooks'
import { fmt } from '../lib/lyricsEngine'
import { DiscordIcon, ArrowUpRight } from './Icons'

export default function DiscordSection() {
  const ref = useRef<HTMLElement>(null)
  const visible = useVisible(ref, '200px')
  const lan = useLanyard()
  const barRef = useRef<HTMLDivElement>(null)
  const curRef = useRef<HTMLSpanElement>(null)
  const sp = lan.data?.spotify ?? null
  const status = lan.data?.discord_status
  const user = lan.data?.discord_user
  const avatar = avatarUrl(user, 256)
  const activities = lan.data?.activities ?? []
  const custom = activities.find((a) => a.type === 4)
  const other: LanyardActivity | undefined = activities.find((a) => a.type !== 4 && a.type !== 2 && a.id !== 'spotify:1')

  // live progress for the playing track (no polling – derived from Spotify timestamps)
  useRaf(() => {
    if (!sp) return
    const total = sp.timestamps.end - sp.timestamps.start
    const el = Math.max(0, Math.min(total, Date.now() - sp.timestamps.start))
    if (barRef.current) barRef.current.style.transform = `scaleX(${el / total})`
    if (curRef.current) curRef.current.textContent = fmt(el / 1000)
  }, visible && !!sp)

  useEffect(() => {
    if (!sp && barRef.current) barRef.current.style.transform = 'scaleX(0)'
  }, [sp])

  const last = lan.lastSpotify
  let art: string | null = avatar
  let eyebrow = ''
  let eyeColor = '#6d7078'
  let title = ''
  let sub = ''
  let sub2 = ''
  if (sp) {
    art = sp.album_art_url
    eyebrow = 'listening now · spotify'
    eyeColor = '#3ddc84'
    title = sp.song
    sub = sp.artist.replace(/;/g, ',')
    sub2 = sp.album
  } else if (other) {
    art = activityImage(other) ?? avatar
    eyebrow = `${other.type === 0 ? 'playing' : other.type === 1 ? 'streaming' : other.type === 3 ? 'watching' : 'doing'} now`
    eyeColor = '#7d8bff'
    title = other.name
    sub = other.details ?? ''
    sub2 = other.state ?? ''
  } else if (lan.phase === 'connecting') {
    eyebrow = 'connecting…'
    title = ' '
  } else if (!lan.data) {
    eyebrow = 'presence unavailable'
    title = 'offline from here'
    sub = 'live discord presence could not be reached. it retries automatically.'
  } else {
    eyebrow = status === 'offline' ? 'offline' : 'nothing playing'
    title = status === 'offline' ? 'away right now' : 'quiet right now'
    sub = last ? `last heard this session: ${last.song} — ${last.artist.replace(/;/g, ',')}` : 'no spotify or game activity is being shared at the moment.'
  }

  return (
    <section id="discord" ref={ref} className="discord" data-section>
      <div className="sec-label">
        <DiscordIcon /> discord
      </div>
      <div className="sec-status">
        <i className="dot" style={{ background: status ? statusColor[status] : '#6d7078' }} />
        {status ? statusText[status].replace(' on discord', '') : 'unknown'}
      </div>

      <div className="disc-grid">
        <div className={`disc-art ${art ? '' : 'empty'}`}>{art ? <img key={art} src={art} alt="" /> : <DiscordIcon width={56} height={56} />}</div>
        <div className="disc-info">
          <div className="eyebrow">
            <i className={`dot ${sp ? 'pulse' : ''}`} style={{ background: eyeColor }} /> {eyebrow}
          </div>
          <h2 className="disc-title" key={title}>
            {title}
          </h2>
          {sub && <p className="disc-artist">{sub}</p>}
          {sub2 && <p className="disc-album">{sub2}</p>}
          {sp && (
            <div className="disc-progress" aria-label="track progress">
              <span ref={curRef}>0:00</span>
              <div className="track">
                <div ref={barRef} className="fill" />
              </div>
              <span>{fmt((sp.timestamps.end - sp.timestamps.start) / 1000)}</span>
            </div>
          )}
          <a className="profile-card" href={profile.links.discord} target="_blank" rel="noreferrer" data-cursor="open">
            <span className="avatar big">
              {avatar ? <img src={avatar} alt="" /> : <span className="avatar-fallback">n</span>}
              <i className="dot" style={{ background: status ? statusColor[status] : '#6d7078' }} />
            </span>
            <span className="pc-text">
              <b>{user?.global_name ?? user?.display_name ?? profile.handle}</b>
              <span>@{user?.username ?? profile.discordUsername}</span>
              {custom && (custom.state || custom.emoji) && (
                <em>
                  {custom.emoji?.name && !custom.emoji.id ? custom.emoji.name + ' ' : ''}
                  {custom.state}
                </em>
              )}
            </span>
            <ArrowUpRight />
          </a>
          <p className="src">{lan.phase === 'live' ? 'live · lanyard websocket' : lan.phase === 'rest' ? 'live · lanyard (reconnecting)' : lan.phase === 'error' ? 'lanyard unreachable · retrying' : 'connecting to lanyard…'}</p>
        </div>
      </div>
    </section>
  )
}
