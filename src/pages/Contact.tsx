import { ArrowUpRight, Mail } from 'lucide-react'
import { SplitText } from '../components/typography/SplitText'
import { CopyEmail } from '../components/interactions/CopyEmail'
import { identity, socials } from '../data/site'
import { useMeta } from '../hooks/useMeta'

const notes = {
  Website: 'My other corner of the internet.',
  GitHub: 'Source for everything on this site.',
  Discord: 'Fastest for a quick chat.',
  Instagram: 'Less code, more everything else.',
} as Record<string, string>

export default function Contact() {
  useMeta('Contact', 'Get in touch with Nirbhaya Shiwakoti by email, GitHub, Discord or Instagram.')

  return (
    <section className="contact container" data-hero>
      <div className="page-hero__meta" data-stagger>
        <span className="mono">Contact / open to good conversations</span>
        <span className="mono">replies by email</span>
      </div>

      <SplitText as="h1" className="contact__title" text="Have something interesting in mind?" emphasis={['interesting']} />
      <p className="lede contact__lede" data-reveal data-delay="0.6">
        I'm always interested in interesting ideas, meaningful projects, and conversations about technology.
      </p>

      <div className="contact__mail" data-reveal data-delay="0.7">
        <span className="label">Email</span>
        <a href={`mailto:${identity.email}`} className="contact__address">
          {identity.email}
          <ArrowUpRight className="contact__arrow" aria-hidden="true" />
        </a>
        <div className="contact__actions">
          <a href={`mailto:${identity.email}`} className="btn btn--solid">
            <Mail size={16} aria-hidden="true" /> Write an email
          </a>
          <CopyEmail className="copy--outline" />
        </div>
      </div>

      <ul className="socials" data-stagger>
        {socials.map((s, i) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noreferrer" className="social">
              <span className="mono">{String(i + 1).padStart(2, '0')}</span>
              <span className="social__label">{s.label}</span>
              <span className="social__handle mono">{s.handle}</span>
              <span className="social__note">{notes[s.label]}</span>
              <ArrowUpRight className="social__arrow" size={22} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
