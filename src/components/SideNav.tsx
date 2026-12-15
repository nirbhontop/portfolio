import { useEffect, useState } from 'react'
import { useScroll } from '../lib/scroll'

const groups: { label: string; items: [string, string][] }[] = [
  { label: 'now', items: [['top', 'start'], ['earth', 'here now'], ['weather', 'kathmandu'], ['discord', 'discord'], ['github', 'github']] },
  {
    label: 'work',
    items: [['q-sentinel', 'q-sentinel'], ['mcp-guard', 'mcp guard'], ['wallswitcher', 'wallswitcher'], ['mcp-provenance-protocol', 'mcp provenance']],
  },
  { label: 'stack', items: [['stack', 'the stack'], ['guestbook', 'guestbook'], ['contact', 'say hi']] },
]

export default function SideNav() {
  const [active, setActive] = useState('top')
  const { scrollTo } = useScroll()

  useEffect(() => {
    const ids = groups.flatMap((g) => g.items.map((i) => i[0]))
    const seen = new Set<Element>()
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    // sections are lazy-loaded, so keep looking for them as they mount
    const scan = () =>
      ids.forEach((id) => {
        const el = document.getElementById(id)
        if (el && !seen.has(el)) {
          seen.add(el)
          io.observe(el)
        }
      })
    scan()
    const mo = new MutationObserver(scan)
    mo.observe(document.body, { childList: true, subtree: true })
    return () => {
      io.disconnect()
      mo.disconnect()
    }
  }, [])

  return (
    <nav className="sidenav" aria-label="sections">
      {groups.map((g) => (
        <div key={g.label} className="sn-group">
          <span className="sn-label">{g.label}</span>
          {g.items.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={active === id ? 'on' : ''} onClick={(e) => { e.preventDefault(); scrollTo(`#${id}`) }}>
              {label}
            </a>
          ))}
        </div>
      ))}
    </nav>
  )
}
