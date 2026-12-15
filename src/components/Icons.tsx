import type { SVGProps } from 'react'

const base = (p: SVGProps<SVGSVGElement>) => ({
  width: 15,
  height: 15,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
})

export const DiscordIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M7 6.5c1.6-.8 3.2-1.2 5-1.2s3.4.4 5 1.2c1.7 2.6 2.5 5.3 2.7 8.4-1.3 1-2.7 1.7-4.2 2.1l-1-1.8M7 6.5C5.3 9.1 4.5 11.8 4.3 14.9c1.3 1 2.7 1.7 4.2 2.1l1-1.8" />
    <circle cx="9.3" cy="12.2" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="14.7" cy="12.2" r="1.1" fill="currentColor" stroke="none" />
    <path d="M8.6 15.6c2 .8 4.8.8 6.8 0" />
  </svg>
)
export const GithubIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <circle cx="6" cy="6" r="2.2" />
    <circle cx="6" cy="18" r="2.2" />
    <circle cx="18" cy="8" r="2.2" />
    <path d="M6 8.2v7.6M18 10.2c0 4-6 3-11 6.2" />
  </svg>
)
export const InstagramIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="4" />
    <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
  </svg>
)
export const YoutubeIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <rect x="2.8" y="5.5" width="18.4" height="13" rx="4" />
    <path d="M10.2 9.4v5.2l4.6-2.6z" fill="currentColor" stroke="none" />
  </svg>
)
export const MailIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    <path d="M4 7.5l8 6 8-6" />
  </svg>
)
export const CopyIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 12, height: 12, ...p })}>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" />
    <path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
  </svg>
)
export const ArrowUpRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 12, height: 12, ...p })}>
    <path d="M7 17L17 7M8 7h9v9" />
  </svg>
)
export const ArrowRight = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 14, height: 14, ...p })}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)
export const ArrowUp = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base({ width: 13, height: 13, ...p })}>
    <path d="M12 19V5M6 11l6-6 6 6" />
  </svg>
)
export const SunIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </svg>
)
export const MoonIcon = (p: SVGProps<SVGSVGElement>) => (
  <svg {...base(p)}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </svg>
)
export const SoundIcon = ({ on, ...p }: SVGProps<SVGSVGElement> & { on: boolean }) => (
  <svg {...base({ width: 12, height: 12, ...p })}>
    <path d="M4 10v4h3.5L12 18V6L7.5 10z" />
    {on ? <path d="M15.5 9a4 4 0 0 1 0 6" /> : <path d="M16 9.5l4 5M20 9.5l-4 5" />}
  </svg>
)
