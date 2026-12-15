export const profile = {
  name: 'Nirbhaya Shiwakoti',
  handle: 'nirbh',
  aliases: ['nirbh', 'iststuffchat', 'nxisi'],
  tagline: 'kathmandu, nepal. i build things for the internet.',
  discordId: '1242864721967845387',
  discordUsername: 'iststuffchat',
  links: {
    email: 'nirbhontop@gmail.com',
    instagram: 'https://instagram.com/iststuffchat',
    youtube: 'https://www.youtube.com/@nxisi',
    github: 'https://github.com/nirbhontop',
    discord: 'https://discord.com/users/1242864721967845387',
  },
} as const

export const place = {
  country: 'nepal',
  city: 'kathmandu',
  area: 'near jorpati',
  lat: 27.728,
  lon: 85.361,
  timeZone: 'Asia/Kathmandu',
  label: 'jorpati',
} as const

export interface Project {
  id: string
  repo: string
  name: string
  kind: string
  description: string
  tags: string[]
  homepage?: string
  accent: string
  bg: string
  bg2: string
  fallback: { language: string; license: string }
  /** numbers quoted from the project's own README (never estimated) */
  stats: { v: string; label: string }[]
  /** real screenshot of the project (its own site, or docs/preview.png from the repo) */
  shot: { src: string; alt: string; ratio: string; caption: string; url: string }
  /** a short excerpt that appears verbatim in the README */
  note: { title: string; kind: 'quote' | 'term'; lines: string[] }
}

/** Exact order requested. Descriptions, numbers and excerpts come from each repository's README. */
export const projects: Project[] = [
  {
    id: 'q-sentinel',
    repo: 'nirbhontop/q-sentinel',
    name: 'q-sentinel',
    kind: 'security proxy',
    description:
      'a local enforcing proxy and ml-dsa-65 envelope verifier for mcp json-rpc. it loads one policy at startup and drops any request that weakens it, fails verification, replays a nonce or downgrades the upstream tls group.',
    tags: ['rust', 'mcp', 'ml-dsa-65', 'post-quantum', 'proxy', 'security'],
    homepage: 'https://q-sentinel-mcp.vercel.app',
    accent: '#ff5d6c',
    bg: '#1b0a10',
    bg2: '#3a0f1c',
    fallback: { language: 'Rust', license: 'MIT' },
    stats: [
      { v: '1.48 ms', label: 'median proxy round trip, pooled connection' },
      { v: '6.5 ms', label: 'fresh tls handshake on a warm proxy' },
      { v: 'v0.3', label: 'envelope v2 binds method, path & query' },
    ],
    shot: {
      src: '/img/projects/q-sentinel.jpg',
      alt: 'screenshot of the q-sentinel website: "enforce policy on agent traffic"',
      ratio: '16 / 10',
      caption: 'q-sentinel-mcp.vercel.app',
      url: 'q-sentinel-mcp.vercel.app',
    },
    note: {
      title: 'readme · threat model',
      kind: 'quote',
      lines: [
        'a failed upstream send is never retried. if the proxy cannot prove that no bytes left the socket, the request may have executed; it answers 502 with detail send_ambiguous.',
      ],
    },
  },
  {
    id: 'mcp-guard',
    repo: 'nirbhontop/mcp-guard',
    name: 'mcp guard',
    kind: 'config auditor',
    description:
      'a fast, single-binary rust cli that audits mcp server configs, ai agent rule files (claude.md, agents.md, .cursorrules) and local secrets, then scores the workspace from 0 to 100 before the code ships.',
    tags: ['rust', 'mcp', 'cli', 'audit', 'ai-agents', 'security'],
    homepage: 'https://nirbhontop.github.io/mcp-guard/',
    accent: '#46e3a0',
    bg: '#07181a',
    bg2: '#0b3a36',
    fallback: { language: 'Rust', license: 'MIT' },
    stats: [
      { v: '12.4×', label: 'faster than the node build on 200k files' },
      { v: '0–100', label: 'deterministic security score' },
      { v: '1', label: 'static binary, no runtime needed' },
    ],
    shot: {
      src: '/img/projects/mcp-guard.jpg',
      alt: 'screenshot of the mcp-guard website',
      ratio: '16 / 10',
      caption: 'nirbhontop.github.io/mcp-guard',
      url: 'nirbhontop.github.io/mcp-guard',
    },
    note: {
      title: 'readme · example output',
      kind: 'term',
      lines: [
        '[CRITICAL] Root or Home Directory Exposed to "fsServer" (MCP-002)',
        '[HIGH] Hardcoded Credential "GITHUB_TOKEN" in "fsServer" (MCP-004)',
        'Security Score: 60/100',
      ],
    },
  },
  {
    id: 'wallswitcher',
    repo: 'nirbhontop/wallswitcher',
    name: 'wallswitcher',
    kind: 'wallpaper switcher · wallo',
    description:
      'a fast windows wallpaper switcher with an animated cover-flow gallery. native rust, no runtime: it sets the real desktop wallpaper through the windows api, then gets out of the way.',
    tags: ['rust', 'windows', 'wallpaper', 'gallery', 'hotkeys', 'multi-monitor'],
    accent: '#ffb35c',
    bg: '#1d1208',
    bg2: '#4a2a10',
    fallback: { language: 'Rust', license: 'MIT' },
    stats: [
      { v: '< 1%', label: 'cpu for a wallpaper switch' },
      { v: '18 MB', label: 'approx. memory, cached frame' },
      { v: '0 ms', label: 'cpu per second when idle' },
    ],
    shot: {
      src: '/img/projects/wallswitcher.jpg',
      alt: 'the wallo cover-flow gallery floating over a desktop',
      ratio: '2.24 / 1',
      caption: 'docs/preview.png',
      url: 'github.com/nirbhontop/wallswitcher',
    },
    note: {
      title: 'readme · circle switch',
      kind: 'quote',
      lines: [
        'a small circle of the new wallpaper opens in the centre of each monitor and grows until it covers the old one. only the wallpaper animates: icons, taskbar and windows stay on top.',
      ],
    },
  },
  {
    id: 'mcp-provenance-protocol',
    repo: 'nirbhontop/mcp-provenance-protocol',
    name: 'mcp provenance protocol',
    kind: 'trust & lineage',
    description:
      'a proposed open protocol for verifiable data lineage across independent mcp servers: signed, content-addressed, multi-parent envelopes that never confuse authenticity with truthfulness.',
    tags: ['rust', 'mcp', 'provenance', 'ed25519', 'content-addressing', 'data-lineage'],
    homepage: 'https://nirbhontop.github.io/mcp-provenance-protocol/',
    accent: '#7d8bff',
    bg: '#0a0d24',
    bg2: '#1a2166',
    fallback: { language: 'Rust', license: 'Apache-2.0' },
    stats: [
      { v: '20', label: 'passing tests in the crypto + envelope core' },
      { v: '3 / 7', label: 'phases complete, the rest are planned' },
      { v: '3', label: 'crates: core, crypto, envelope' },
    ],
    shot: {
      src: '/img/projects/mcp-provenance-protocol.jpg',
      alt: 'screenshot of the mcp provenance protocol website',
      ratio: '16 / 10',
      caption: 'nirbhontop.github.io/mcp-provenance-protocol',
      url: 'nirbhontop.github.io/mcp-provenance-protocol',
    },
    note: {
      title: 'readme · the honest headline',
      kind: 'quote',
      lines: [
        'every primitive mpp uses (ed25519, jcs, content hashing, jws, scitt anchoring, prov vocabulary) is reused and claimed as nobody’s invention.',
      ],
    },
  },
]

export interface Skill {
  name: string
  role: string
  glyph: string
  group: 'frontend' | 'backend' | 'systems' | 'general' | 'additional' | 'learning'
  hue: number
}

/** bottom → top of the stack */
export const skills: Skill[] = [
  { name: 'rust', role: 'systems', glyph: 'Rs', group: 'systems', hue: 25 },
  { name: 'python', role: 'general', glyph: 'Py', group: 'general', hue: 210 },
  { name: 'node.js', role: 'runtime', glyph: 'No', group: 'backend', hue: 130 },
  { name: 'express.js', role: 'framework', glyph: 'Ex', group: 'backend', hue: 150 },
  { name: 'php', role: 'backend', glyph: 'Ph', group: 'backend', hue: 255 },
  { name: 'typescript', role: 'language', glyph: 'Ts', group: 'frontend', hue: 212 },
  { name: 'javascript', role: 'language', glyph: 'Js', group: 'frontend', hue: 50 },
  { name: 'react', role: 'ui', glyph: 'Re', group: 'frontend', hue: 190 },
  { name: 'css', role: 'style', glyph: 'Cs', group: 'frontend', hue: 265 },
  { name: 'html', role: 'structure', glyph: 'Ht', group: 'frontend', hue: 14 },
  { name: 'lua', role: 'scripting', glyph: 'Lu', group: 'additional', hue: 235 },
  { name: 'c', role: 'learning', glyph: 'C', group: 'learning', hue: 0 },
  { name: 'c++', role: 'learning', glyph: 'C+', group: 'learning', hue: 0 },
  { name: 'c#', role: 'learning', glyph: 'C#', group: 'learning', hue: 0 },
]
