import { place, profile } from '../config/profile'
import { Wordmark } from './Hero'
import { ArrowUp, DiscordIcon, GithubIcon, InstagramIcon, MailIcon, YoutubeIcon } from './Icons'

export default function Contact({ onWarp }: { onWarp: (x: number, y: number) => void }) {
  return (
    <section id="contact" className="contact" data-section>
      <Wordmark text={profile.handle} className="contact-mark" grain />
      <p className="say-hi">say hi</p>
      <nav className="pills" aria-label="contact">
        <a className="pill" href={`mailto:${profile.links.email}`} data-cursor="mail">
          <MailIcon /> {profile.links.email}
        </a>
        <a className="pill" href={profile.links.discord} target="_blank" rel="noreferrer" data-cursor="open">
          <DiscordIcon /> {profile.discordUsername}
        </a>
        <a className="pill" href={profile.links.instagram} target="_blank" rel="noreferrer" data-cursor="open">
          <InstagramIcon /> iststuffchat
        </a>
        <a className="pill" href={profile.links.youtube} target="_blank" rel="noreferrer" data-cursor="open">
          <YoutubeIcon /> @nxisi
        </a>
        <a className="pill" href={profile.links.github} target="_blank" rel="noreferrer" data-cursor="open">
          <GithubIcon /> nirbhontop
        </a>
      </nav>
      <button
        className="back-btn"
        data-cursor="warp"
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          onWarp(r.left + r.width / 2, r.top + r.height / 2)
        }}
      >
        <ArrowUp /> back to the start
      </button>
      <p className="foot">
        {profile.name.toLowerCase()} · {place.city}, {place.country}
        <br />
        also known as {profile.aliases.filter((a) => a !== profile.handle).join(' · ')}
      </p>
    </section>
  )
}
