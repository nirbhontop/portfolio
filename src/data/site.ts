export const identity = {
  name: 'Nirbhaya Shiwakoti',
  short: 'Nirbh',
  wordmark: 'nirbh.',
  aliases: ['nirbh', 'iststuffchat'],
  tagline: 'Writing code that machines understand and humans love.',
  philosophy: 'Simplicity is prerequisite for reliability.',
  email: 'nirbhontop@gmail.com',
}

export const socials = [
  { label: 'Website', handle: 'coolkta.me', href: 'https://coolkta.me' },
  { label: 'GitHub', handle: 'nirbhontop', href: 'https://github.com/nirbhontop' },
  { label: 'Discord', handle: 'nirbh', href: 'https://discord.com/users/1242864721967845387' },
  { label: 'Instagram', handle: '@iststuffchat', href: 'https://instagram.com/iststuffchat' },
] as const

export const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/projects', label: 'Projects' },
  { to: '/playground', label: 'Playground' },
  { to: '/contact', label: 'Contact' },
] as const

export type TechStatus = 'use' | 'learning'

export interface Tech {
  name: string
  note: string
  status: TechStatus
}

export interface TechGroup {
  id: string
  label: string
  index: string
  blurb: string
  items: Tech[]
}

export const techGroups: TechGroup[] = [
  {
    id: 'frontend',
    label: 'Frontend',
    index: '01',
    blurb: 'Where people actually meet the software.',
    items: [
      { name: 'HTML', note: 'Semantic structure first — it is the accessibility layer for free.', status: 'use' },
      { name: 'CSS', note: 'Layout, type and motion. CipherLab and Sora are styled by hand.', status: 'use' },
      { name: 'JavaScript', note: 'CipherLab is 65 algorithms in plain JS with zero dependencies.', status: 'use' },
      { name: 'React', note: 'Component thinking — this site is built with it.', status: 'use' },
    ],
  },
  {
    id: 'backend',
    label: 'Backend',
    index: '02',
    blurb: 'The parts that have to keep working when nobody is looking.',
    items: [
      { name: 'Node.js', note: 'Tooling, scripts and servers — mcp-guard\'s parity harness runs on it.', status: 'use' },
      { name: 'Express.js', note: 'Small, explicit HTTP services.', status: 'use' },
      { name: 'PHP', note: 'Server-rendered pages and quick backends.', status: 'use' },
      { name: 'Python', note: 'Scripting, automation and prototyping ideas fast.', status: 'use' },
    ],
  },
  {
    id: 'systems',
    label: 'Systems',
    index: '03',
    blurb: 'Close to the metal, where correctness is non-negotiable.',
    items: [
      { name: 'Rust', note: 'q-sentinel, mcp-guard, mcp-canary, MPP and wallo are all Rust.', status: 'use' },
    ],
  },
  {
    id: 'learning',
    label: 'Exploring',
    index: '04',
    blurb: 'Currently learning — honest about where I am.',
    items: [
      { name: 'Lua', note: 'Basic familiarity. Small, embeddable, elegant.', status: 'learning' },
      { name: 'C', note: 'Learning how memory really works underneath.', status: 'learning' },
      { name: 'C#', note: 'Exploring the .NET ecosystem.', status: 'learning' },
      { name: 'C++', note: 'Exploring, slowly and carefully.', status: 'learning' },
    ],
  },
]

export const exploring = [
  { topic: 'C', detail: 'pointers, memory layout, what the compiler really emits' },
  { topic: 'C++', detail: 'RAII, templates and the cost of abstraction' },
  { topic: 'C#', detail: 'the .NET runtime and its tooling' },
  { topic: 'Lua', detail: 'embeddable scripting, tables all the way down' },
  { topic: 'Post-quantum crypto', detail: 'ML-DSA and ML-KEM in real transports' },
  { topic: 'Protocol design', detail: 'canonical encodings, verifiable lineage' },
]
