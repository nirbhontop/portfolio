import { place, profile } from '../config/profile'
import { useClock } from '../lib/clock'
import { avatarUrl, statusColor, statusText, useLanyard } from '../lib/lanyard'
import { useTheme } from '../lib/theme'
import { MoonIcon, SunIcon } from './Icons'

export default function TopBar() {
  const time = useClock(place.timeZone)
  const lan = useLanyard()
  const { theme, toggle } = useTheme()
  const status = lan.data?.discord_status
  const avatar = avatarUrl(lan.data?.discord_user, 64)
  const label = status ? statusText[status] : lan.phase === 'connecting' ? 'connecting to discord…' : 'discord presence unavailable'
  const color = status ? statusColor[status] : '#6d7078'

  return (
    <header className="topbar">
      <a className="who" href={profile.links.discord} target="_blank" rel="noreferrer" aria-label="discord profile">
        <span className="avatar">
          {avatar ? <img src={avatar} alt="" width={30} height={30} /> : <span className="avatar-fallback">n</span>}
          <i className="dot" style={{ background: color }} />
        </span>
        <span className="who-text">
          {place.country} · {time}
        </span>
      </a>
      <div className="top-right">
        <span className="status-pill" role="status">
          <i className="dot" style={{ background: color }} />
          {label}
        </span>
        <button className="theme-btn" onClick={toggle} aria-label={`switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} data-cursor="theme">
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
      </div>
    </header>
  )
}
