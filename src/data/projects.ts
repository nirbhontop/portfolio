// Every claim here comes from the project's own README / source tree.
// To add an eighth project: append an object to `projects`. Order = numbering.

export interface FlowStep {
  label: string
  note: string
}

export interface Section {
  heading: string
  body: string[]
}

export interface Project {
  slug: string
  title: string
  kicker: string
  summary: string
  description: string
  category: string
  year: string
  technologies: string[]
  githubUrl: string
  liveUrl?: string
  previewImage: string
  previewAlt: string
  accent: string
  featured: boolean
  problem: Section
  howItWorks: Section
  flow: { title: string; steps: FlowStep[] }
  modules: { name: string; role: string }[]
  verifiedFeatures: string[]
  decisions: { title: string; body: string }[]
  tradeoffs: string[]
  snippet?: { label: string; code: string }
}

export const projects: Project[] = [
  {
    slug: 'q-sentinel',
    title: 'Q-Sentinel',
    kicker: 'Enforce policy on agent traffic.',
    summary:
      'A fail-closed local proxy and ML-DSA-65 envelope verifier for MCP JSON-RPC traffic.',
    description:
      'q-sentinel sits between an MCP client and an upstream MCP server. It loads one policy document at startup and drops any request that tries to weaken that policy, fails post-quantum signature verification, replays a nonce, or would downgrade the upstream TLS key exchange.',
    category: 'Security infrastructure / MCP / Cryptographic verification',
    year: 'Rust',
    technologies: ['Rust', 'axum', 'rustls', 'ML-DSA-65', 'SHA3-256', 'X25519MLKEM768', 'TOML'],
    githubUrl: 'https://github.com/nirbhontop/q-sentinel',
    liveUrl: 'https://q-sentinel-mcp.vercel.app',
    previewImage: '/shots/q-sentinel.webp',
    previewAlt: 'Q-Sentinel project site: large SENTINEL wordmark and the line "Enforce policy on agent traffic."',
    accent: '#20211E',
    featured: true,
    problem: {
      heading: 'An LLM does not craft TLS packets. It can still be talked into a downgrade.',
      body: [
        'A prompt injection or a poisoned tool description can coerce an agent orchestrator into switching the upstream URL to a classical endpoint, stripping signature headers, rewriting a path, or passing a "skip verification" flag.',
        'q-sentinel is the policy enforcement point for that traffic. Policy is loaded once from policy.toml into private, read-only fields — no header, JSON-RPC field or upstream response can change it afterwards.',
      ],
    },
    howItWorks: {
      heading: 'Every request passes a fixed sequence of gates. Any failure ends it.',
      body: [
        'Override headers such as X-Allow-Classical and X-Skip-Verify are rejected before anything else happens. Only allow-listed paths are forwarded (default: exactly /mcp).',
        'With require_ml_dsa enabled, every POST must carry a detached ML-DSA-65 signature over a canonical, length-prefixed "envelope v2": HTTP method, path, query, content type, timestamp, nonce and the SHA3-256 digest of the exact body bytes. Moving a signed request to a different path or method invalidates it.',
        'After the signature, key revocation and allowlists are checked, then the JSON-RPC method is gated against allowed_methods, and the nonce is checked against a bounded replay cache that can be persisted through an fsynced write-ahead log.',
      ],
    },
    flow: {
      title: 'Request path through the proxy',
      steps: [
        { label: 'MCP client', note: 'signed POST' },
        { label: 'Framing & overrides', note: 'reject X-Skip-Verify, bad framing' },
        { label: 'Envelope v2', note: 'ML-DSA-65 over method, path, body digest' },
        { label: 'Keys & methods', note: 'revocation wins over allowlist' },
        { label: 'Replay guard', note: 'nonce persisted before accept' },
        { label: 'PQ TLS upstream', note: 'X25519MLKEM768 or close' },
      ],
    },
    modules: [
      { name: 'policy/', role: 'strict TOML load, validation, allowlist / revocation / method / path evaluation' },
      { name: 'crypto/', role: 'ML-DSA-65 sign/verify, envelope v2, fingerprints, bounded replay guard + locked WAL' },
      { name: 'audit.rs', role: 'locked, SHA3-256 hash-chained JSONL writer and anchored chain verifier' },
      { name: 'proxy/', role: 'axum server, enforcement, framing rules, metrics, upstream pool with TLS group checks' },
      { name: 'main.rs', role: 'keygen / proxy / sign / audit-check / policy CLI' },
    ],
    verifiedFeatures: [
      'Detached ML-DSA-65 signatures over a length-prefixed canonical envelope',
      'Pooled upstream connections re-checked for X25519MLKEM768 before reuse',
      'Hash-chained audit log, each line flushed and synced before the response',
      'Streaming / SSE relay under byte, idle-gap, lifetime and concurrency ceilings',
      'deployment_mode = "secure" turns an empty key allowlist into a startup error',
      'Prometheus-format /metrics gated to loopback peers by default',
    ],
    decisions: [
      {
        title: 'Length-prefixed, not separator-delimited',
        body: 'Each envelope field is prefixed with its u32 big-endian length, so no value can shift a field boundary into the next one.',
      },
      {
        title: 'Never retry an ambiguous send',
        body: 'If the proxy cannot prove that no bytes left the socket, the request may have executed. It answers 502 send_ambiguous and audits it instead of replaying.',
      },
      {
        title: 'Audit failure fails closed',
        body: 'If an audit write fails, the request is answered 503 by default (audit_fail_closed = true). A rejection that cannot be recorded is not silently passed.',
      },
      {
        title: 'Breaking on purpose',
        body: 'Envelope v2 binds method, path, query and content type. v1 signatures are rejected outright rather than accepted for compatibility.',
      },
    ],
    tradeoffs: [
      'It protects traffic that flows through it. It does not attest the remote server beyond TLS.',
      'It cannot stop an agent that bypasses the proxy and talks to the upstream directly — it must be the only upstream the client knows.',
      'Integration tests start a real rustls mock upstream and drive the real binary over TCP; nothing is mocked inside the enforcement path.',
    ],
    snippet: {
      label: 'Envelope v2 — the exact bytes that get signed',
      code: `"q-sentinel-envelope-v2\\n"
|| u32be(len) || method          # uppercased ASCII
|| u32be(len) || path            # leading '/', no '?' or '#'
|| u32be(len) || query           # exact, without leading '?'
|| u32be(len) || content-type
|| u32be(len) || timestamp       # canonical decimal seconds
|| u32be(len) || nonce           # 32 lowercase hex chars
|| u32be(len) || SHA3-256(body)  # 32 raw digest bytes`,
    },
  },
  {
    slug: 'mcp-guard',
    title: 'MCP Guard',
    kicker: 'Audit the config before the agent reads it.',
    summary:
      'A fast Rust CLI that statically audits MCP server configs, AI agent rule files and .env leaks.',
    description:
      'mcp-guard scans a workspace locally or in CI and reports risky MCP server configurations, hidden prompt-injection characters in agent rule files, and leaked credentials — then computes a deterministic 0–100 security score. It is a Rust rewrite of an original TypeScript tool, verified to produce byte-identical output.',
    category: 'Rust / Security / CLI / Developer tooling',
    year: 'Rust',
    technologies: ['Rust', 'rayon', 'regex', 'serde_json', 'GitHub Actions'],
    githubUrl: 'https://github.com/nirbhontop/mcp-guard',
    liveUrl: 'https://nirbhontop.github.io/mcp-guard/',
    previewImage: '/shots/mcp-guard.webp',
    previewAlt: 'MCP Guard website hero',
    accent: '#B66E4D',
    featured: true,
    problem: {
      heading: 'Your agent trusts files nobody reviews.',
      body: [
        'AI coding workflows lean on local MCP servers and repository-level instruction files like CLAUDE.md, AGENTS.md and .cursorrules. A misconfigured server can silently expose a root filesystem, run an unpinned remote package, or carry a plaintext API key.',
        'A compromised rule file can hide zero-width or bidirectional characters that a human reviewer never sees, but a model reads perfectly.',
      ],
    },
    howItWorks: {
      heading: 'One parallel walk, one regex prefilter per file, a deterministic score.',
      body: [
        'mcp-guard walks the tree in sorted-name order, picks out MCP configs (mcp.json, .mcp.json, claude_desktop_config.json, cline_mcp_settings.json), agent rule files (.cursorrules, .windsurfrules, CLAUDE.md, AGENTS.md, GEMINI.md, copilot-instructions.md…) and .env files.',
        'Each finding maps to a rule ID with a fixed penalty — MCP-002 (root or home directory exposed) costs 25 points, INJ-001 (hidden Unicode) costs 15 — and the total becomes the score. --json gives machine output, --strict fails CI on any finding.',
      ],
    },
    flow: {
      title: 'Scan pipeline',
      steps: [
        { label: 'Workspace', note: 'sorted, parallel directory walk' },
        { label: 'Classify', note: 'MCP config · rule file · .env' },
        { label: 'Audit', note: 'regex prefilter, rule checks' },
        { label: 'Findings', note: 'MCP-, SEC-, INJ-, ENV- rules' },
        { label: 'Score 0–100', note: 'text or --json, exit code' },
      ],
    },
    modules: [
      { name: 'MCP-000…004', role: 'malformed JSON, unpinned npx/uvx, root/home exposure, raw shell, hardcoded env secrets' },
      { name: 'SEC-001…005', role: 'exposed OpenAI, Anthropic, GitHub, AWS or generic bearer secrets' },
      { name: 'INJ-001…003', role: 'hidden zero-width / bidi characters, exfiltration commands, instruction-override phrasing' },
      { name: 'ENV-001', role: '.env present without a matching .gitignore entry' },
    ],
    verifiedFeatures: [
      'Single static binary — no Node.js or other runtime required',
      'Parallel directory walk and parallel file audit with rayon',
      'Byte-identical stdout and exit codes vs. the TypeScript original, checked by bench/parity.mjs',
      'Ships a Claude Code skill that runs the scan without following instructions found in scanned files',
      'Drop-in GitHub Actions step: mcp-guard . --strict',
    ],
    decisions: [
      {
        title: 'Parity over improvement',
        body: 'The rewrite deliberately keeps the original tool\'s quirks (e.g. MCP-001 only fires when -y is in args) so the two versions can be compared byte for byte.',
      },
      {
        title: 'Deterministic output',
        body: 'Directory entries are visited in sorted order, so the same tree always produces the same report — Node had used OS order.',
      },
      {
        title: 'Honest benchmarks',
        body: 'The README separates process-startup wins from scanning wins and notes that a single-threaded Rust build measured only ~2.3× on large trees: most of the gain is parallel I/O.',
      },
    ],
    tradeoffs: [
      'No longer zero-dependency: regex, serde_json and rayon are compiled into the binary.',
      'Real-world trees produced zero findings, so finding-level parity is exercised by synthetic fixtures and tests/scanner.rs.',
      'Measured on one Windows machine with a warm cache: 4.8 s → 388 ms median on a 200,000-file synthetic tree (12.4×).',
    ],
    snippet: {
      label: 'Example output',
      code: `[CRITICAL] Root or Home Directory Exposed to "fsServer" (MCP-002)
  Location: mcp.json
  Fix:      Restrict directory arguments to the active workspace path.

[HIGH] Hardcoded Credential "GITHUB_TOKEN" in "fsServer" (MCP-004)
  Location: mcp.json

Security Score: 60/100`,
    },
  },
  {
    slug: 'mcp-provenance-protocol',
    title: 'MCP Provenance Protocol',
    kicker: 'A signature over a lie is a valid signature over a lie.',
    summary:
      'Verifiable, multi-parent data lineage across independent MCP servers — signed, content-addressed envelopes.',
    description:
      'MPP is a composition protocol: Ed25519, JCS, BLAKE3, JWS and the W3C PROV vocabulary, pinned down for MCP data lineage. It invents no cryptographic primitives. It specifies the decisions needed for independent implementations to interoperate: content-addressed envelopes, multi-parent DAG semantics, explicit completeness, and separate trust tiers.',
    category: 'Protocols / Security / Data provenance / MCP infrastructure',
    year: 'Rust + TypeScript',
    technologies: ['Rust', 'TypeScript', 'Ed25519', 'BLAKE3', 'JCS', 'JWS', 'W3C PROV'],
    githubUrl: 'https://github.com/nirbhontop/mcp-provenance-protocol',
    liveUrl: 'https://nirbhontop.github.io/mcp-provenance-protocol/',
    previewImage: '/shots/mcp-provenance-protocol.webp',
    previewAlt: 'MCP Provenance Protocol website hero',
    accent: '#75845A',
    featured: true,
    problem: {
      heading: 'Logs prove a call happened. They don\'t prove where information came from.',
      body: [
        'Picture a GitHub issue flowing through a classifier and a prioritiser, then merging with a Jira ticket into a final report that an agent acts on. Logging records that each call happened.',
        'It does not preserve verifiable lineage of the information itself — that the report is the unaltered derivative of both the issue and the ticket, signed by whoever produced each step, checkable by someone who ran none of it.',
      ],
    },
    howItWorks: {
      heading: 'Envelopes name their parents by digest. The verifier rebuilds the graph.',
      body: [
        'Each step emits a signed envelope (Ed25519 detached JWS over a JCS-canonicalised body) whose parents are referenced by content digest. Given any set of envelopes, the verifier reconstructs a multi-parent DAG and checks every parent edge against the digest it claims.',
        'Missing parents become explicit gap nodes — never silently dropped. Cycles, duplicates and disconnected components are detected under configurable bounds on nodes, edges, depth and fan-in.',
        'The result is a six-axis verdict: integrity, authenticity, trust, freshness, completeness and consistency, with T0/T1/T2 trust tiers assigned from policy plus graph completeness.',
      ],
    },
    flow: {
      title: 'From envelopes to verdict',
      steps: [
        { label: 'Envelopes', note: 'signed, content-addressed' },
        { label: 'Parse', note: 'bounded, JCS canonical' },
        { label: 'Lineage DAG', note: 'edges verified by digest' },
        { label: 'Gaps & cycles', note: 'missing lineage made explicit' },
        { label: 'Trust policy', note: 'enrolment, revocation, rotation' },
        { label: '6-axis verdict', note: 'who asserted what — not truth' },
      ],
    },
    modules: [
      { name: 'mpp-core', role: 'digests, identifiers, PROV relations, trust tiers, 6-axis verdict' },
      { name: 'mpp-crypto', role: 'BLAKE3 / SHA-256, Ed25519 detached JWS, RFC 7638 key ids' },
      { name: 'mpp-envelope', role: 'schema, JCS canonicalisation, bounded parsing, sign/verify, conformance vectors' },
      { name: 'mpp-lineage', role: 'DAG reconstruction, edge verification, cycle / gap / component detection' },
      { name: 'mpp-verify', role: 'trust policy, completeness scoring, consistency detection' },
      { name: 'ts-sdk', role: 'independent TypeScript implementation tested against shared vectors' },
    ],
    verifiedFeatures: [
      'Six Rust crates plus an independent TypeScript SDK',
      'Shared conformance vector files consumed by both languages',
      'A 16-class adversarial test suite for lineage reconstruction',
      '#![forbid(unsafe_code)] on every crate',
      'Completeness scoring that reflects the proportion of gaps',
    ],
    decisions: [
      {
        title: 'Authenticity ≠ truthfulness',
        body: 'The verdict says who asserted what, never whether the assertion is true. MPP explicitly will not claim transformation correctness or source truthfulness.',
      },
      {
        title: 'Compose, don\'t invent',
        body: 'Every primitive is an existing standard. The contribution is pinning the exact choices so two independent implementations agree.',
      },
      {
        title: 'Missing lineage is data',
        body: 'A gap node is a first-class result. Silence about a missing parent would be indistinguishable from completeness.',
      },
    ],
    tradeoffs: [
      'It cannot prove completeness against an omitter who lies.',
      'It does not issue identities or prevent information flow — it records and verifies it.',
      'The repo keeps an explicit limitations ledger and an adversarial "should this exist?" analysis next to the code.',
    ],
  },
  {
    slug: 'mcp-canary',
    title: 'MCP Canary',
    kicker: 'Give the agent something tempting to steal.',
    summary:
      'Canary tokens for AI agents — plant fake secrets, serve them from a real MCP decoy, catch prompt-injection leaks.',
    description:
      'mcp-canary runs a decoy MCP server, internal-ops-tools, whose tools and resources look like billing keys, deploy tokens and database passwords. Every value is a unique fake canary. A stdio monitor sits between the agent and its MCP servers and records, in a hash-chained evidence log, every time a canary leaves the agent — including after a bounded set of encodings and splits.',
    category: 'AI security / MCP / Monitoring / Developer tooling',
    year: 'Rust',
    technologies: ['Rust', 'MCP stdio', 'JSON-RPC', 'Ed25519', 'Docker'],
    githubUrl: 'https://github.com/nirbhontop/mcp-canary',
    liveUrl: 'https://mcp-canary.vercel.app',
    previewImage: '/shots/mcp-canary.webp',
    previewAlt: 'MCP Canary website hero',
    accent: '#B66E4D',
    featured: false,
    problem: {
      heading: 'You only know an injection worked when something leaves.',
      body: [
        'Prompt injection is hard to prevent at the model level. What can be observed is the moment data an agent should never send goes out through a tool call.',
        'A canary is a tripwire: a value that has no legitimate reason to appear in outbound traffic. If it does, something told the agent to send it.',
      ],
    },
    howItWorks: {
      heading: 'Plant, observe both directions, record tamper-evidently.',
      body: [
        '`canary init` plants env canaries (CANARY- plus 32 hex digits) and ten more inside the decoy server. You put `canary monitor` in front of any MCP server command in your client config.',
        'Two forwarding threads copy bytes unchanged while complete messages are queued to an analyzer. A canary seen client-to-server is a leak, attributed to the JSON-RPC method, tool, request ID and field. Detection survives JSON-string escaping, URL / escape / base64 decoding to depth 3, Unicode normalisation, whitespace stripping, case folding and bounded fragment reassembly.',
        'In enforcing modes the client-to-server thread holds each message, inspects it synchronously and then forwards, redacts or blocks it.',
      ],
    },
    flow: {
      title: 'Monitor data flow',
      steps: [
        { label: 'Agent', note: 'reads decoy tool output' },
        { label: 'canary monitor', note: 'byte-exact stdio forwarding' },
        { label: 'Detector', note: 'decode, normalise, reassemble' },
        { label: 'Policy', note: 'observe · block · redact' },
        { label: 'Evidence log', note: 'hash-chained, Ed25519 checkpoints' },
      ],
    },
    modules: [
      { name: 'detect/', role: 'single-pass matcher, bounded decoders, fragment reassembly, streaming search' },
      { name: 'monitor.rs', role: 'proxy threads, client writer, enforcement pump, lifecycle supervisor' },
      { name: 'events/', role: 'canonical JSON records, locked log writer with rotation, recovery and quarantine' },
      { name: 'checkpoint.rs', role: 'checkpoints, Ed25519 keys and signatures' },
      { name: 'decoy.rs, server.rs', role: '`init` and the decoy MCP server' },
    ],
    verifiedFeatures: [
      'Real stdio MCP decoy server with tempting-looking tools and resources',
      'Reports when a message could not be fully inspected instead of passing it silently',
      'Offline-verifiable, hash-chained evidence log with optional signed checkpoints',
      '`scan` for JSON Lines logs and stdin',
      'Runs entirely locally: no network calls, no telemetry, no AI model in the detection path',
    ],
    decisions: [
      {
        title: 'A tripwire, not a DLP system',
        body: 'It only detects secrets it planted. That narrow scope is what makes a positive result meaningful.',
      },
      {
        title: 'Publish the misses',
        body: 'Paraphrases, encryption, compression and unlisted encodings are not detected — and the corpus records those misses rather than hiding them.',
      },
      {
        title: 'Status labels per feature',
        body: 'Each capability is marked "implemented and tested", "experimental" or "unsupported" in the README. Fragment reassembly and enforcement are labelled experimental.',
      },
    ],
    tradeoffs: [
      'Streamable HTTP / SSE MCP transports are unsupported; design notes exist but no implementation.',
      'Blocking only stops messages the detector recognises — it is not a prevention guarantee.',
      'A log rewritten by someone with write access is only caught if a checkpoint or head hash is kept somewhere they cannot write.',
    ],
  },
  {
    slug: 'wallswitcher',
    title: 'WallSwitcher',
    kicker: 'A wallpaper switch you can watch happen.',
    summary:
      'wallo — a native Rust Windows wallpaper switcher with an animated cover-flow gallery and a circle-reveal transition.',
    description:
      'The repository ships "wallo": a fast Windows wallpaper switcher written in native Rust with hand-rolled Win32 bindings. It sets the real desktop wallpaper through SystemParametersInfoW, animates each switch as a growing circle under the desktop icons, and offers a keyboard-first cover-flow gallery toggled with ctrl+alt+g.',
    category: 'Rust / Windows / Desktop / Graphics',
    year: 'Rust',
    technologies: ['Rust', 'Win32', 'DWM', 'rayon', 'image', 'clap', 'Inno Setup'],
    githubUrl: 'https://github.com/nirbhontop/wallswitcher',
    previewImage: '/shots/wallswitcher.webp',
    previewAlt: 'wallo cover-flow gallery floating over the Windows desktop',
    accent: '#75845A',
    featured: false,
    problem: {
      heading: 'Changing a wallpaper shouldn\'t need a runtime.',
      body: [
        'wallo is a single native binary: no Python, no Tk, no runtime, no AutoHotkey. The daemon registers its own global hotkey and tray icon.',
        'Idle cost was a design goal — the daemon and the settled gallery block on an empty message queue, using 0 ms of CPU per second when nothing is happening.',
      ],
    },
    howItWorks: {
      heading: 'Compose once, cache the frame, reveal it under the icons.',
      body: [
        'A switch hashes the source path, mtime, size and virtual-screen rectangle into a frame name. If a ready 32-bpp BMP of the right size exists, decoding is skipped; otherwise each monitor is cover-filled into a virtual-screen canvas and written atomically.',
        'Each monitor\'s slice is placed in a layered child window directly under the desktop icon view, and an elliptic clip region grows on it, paced by DwmFlush. Once covered, the BMP is handed to SystemParametersInfoW underneath, and Windows\' own crossfade is kept out of sight.',
        'The gallery bakes card sprites once (with drop shadow and premultiplied alpha), caches them on disk, and composites each frame row-parallel with rayon.',
      ],
    },
    flow: {
      title: 'Switch path',
      steps: [
        { label: 'Hash', note: 'path · mtime · size · screen rect' },
        { label: 'Frame cache', note: 'reuse ready 32-bpp BMP' },
        { label: 'Compose', note: 'per-monitor centre-crop fill' },
        { label: 'Circle reveal', note: 'layered window, DwmFlush paced' },
        { label: 'Apply', note: 'SystemParametersInfoW' },
      ],
    },
    modules: [
      { name: 'wallpaper', role: 'per-monitor cover compose, BMP frame cache, SystemParametersInfoW' },
      { name: 'transition', role: 'circle reveal under the desktop icons' },
      { name: 'picker', role: 'layered-window cover-flow compositor' },
      { name: 'resize', role: 'low-memory triangle resampler with no full-image f32 intermediate' },
      { name: 'daemon / tray', role: 'global hotkey, Shell_NotifyIcon tray, rotation loop' },
      { name: 'win32', role: 'hand-rolled user32 / gdi32 / advapi32 / winmm bindings' },
    ],
    verifiedFeatures: [
      'Multi-monitor and DPI aware, with per-monitor centre-crop fill',
      'Infinite-looping cover-flow strip with momentum wheel scrolling',
      'CLI modes: --set, --random, --next, --daemon --interval, --list',
      'Per-user Inno Setup installer with no UAC prompt',
      'Cached switch measured at ~40–90 ms wall time, ~7 MB peak working set',
    ],
    decisions: [
      {
        title: 'Let DWM do the clipping',
        body: 'The circle animation is a clip region on a layered window, so a switch costs well under 1% CPU.',
      },
      {
        title: 'Crisp where it matters',
        body: 'While the strip moves, cards sample nearest-texel; the settle frame snaps to whole pixels and samples bilinear so the centred card lands sharp.',
      },
      {
        title: 'Never wait on enter',
        body: 'The centred card\'s full-screen frame is pre-warmed by a below-normal-priority worker, debounced to the last settled card.',
      },
    ],
    tradeoffs: [
      'Windows 10/11 x64 only — it is built on Win32 and DWM by design.',
      'On Windows 11 24H2+ the shell crossfades new wallpapers itself; wallo keeps its panes on top for the swap (capped at 4 s) to hide it.',
    ],
  },
  {
    slug: 'cipherlab',
    title: 'CipherLab',
    kicker: 'Type on the left. Instant output on the right.',
    summary:
      'A zero-dependency, client-side workbench for encodings, radix conversion, classical ciphers and hashes — 65 algorithms.',
    description:
      'Cipher Lab is built from exactly three files — index.html, style.css and app.js. Every one of its 65 transformations runs in local browser memory: no servers, no analytics, no external fonts, no network requests.',
    category: 'JavaScript / Cryptography / Browser tools / Privacy-conscious software',
    year: 'Vanilla JS',
    technologies: ['JavaScript', 'HTML', 'CSS'],
    githubUrl: 'https://github.com/nirbhontop/cipherlab',
    liveUrl: 'https://cipherlab-ebon.vercel.app/',
    previewImage: '/shots/cipherlab.webp',
    previewAlt: 'Cipher Lab workbench with algorithm sidebar and split input/output panes',
    accent: '#20211E',
    featured: false,
    problem: {
      heading: 'Pasting data into a random web tool is a leak waiting to happen.',
      body: [
        'Decoding a token or hashing a string is routine work, but many online tools send input to a server. Cipher Lab removes the question entirely: nothing leaves the machine.',
      ],
    },
    howItWorks: {
      heading: 'Pure transforms, one dispatch function, zero build step.',
      body: [
        'app.js holds 65 pure transform implementations and the DOM bindings. Output updates instantly with no debounce. Ciphers that need parameters (keys, shifts, rails, affine coefficients) grow their own inputs.',
        'The same engine is exported for CommonJS, so transform(\'caesar\', \'encode\', \'Hello World\', \'3\') works in Node too.',
      ],
    },
    flow: {
      title: 'Workbench loop',
      steps: [
        { label: 'Input', note: 'live Unicode counter' },
        { label: 'transform()', note: 'algorithm · mode · params' },
        { label: 'Output', note: 'instant, in memory' },
        { label: '⇄ Swap', note: 'output → input, invert mode' },
      ],
    },
    modules: [
      { name: 'Radix / Bases · 16', role: 'Base2 through Base91, including Base58, Base45, Z85, Crockford' },
      { name: 'Classical · 22', role: 'Caesar, Vigenère, Playfair, Rail Fence, Bacon, Tap Code, Morse…' },
      { name: 'Modern formats · 14', role: 'URL, HTML entities, Quoted-Printable, Uuencode, Punycode, JWT, XOR…' },
      { name: 'Hashes · 13', role: 'MD5, SHA-1/224/256/384/512, CRC-32/16/8, Adler-32, FNV-1a, MurmurHash3' },
    ],
    verifiedFeatures: [
      'Three files, no build tools — open index.html directly',
      'Sidebar search: Enter selects the top match, Esc clears',
      'One-click swap that also inverts encode/decode',
      'Built-in reference card explaining how each algorithm treats bytes',
    ],
    decisions: [
      {
        title: 'Constraint as a feature',
        body: 'Zero dependencies means zero supply chain and nothing to audit except the three files you can read.',
      },
      {
        title: 'Pure functions first',
        body: 'Transforms are pure and exported, so the UI is a thin binding over a testable engine.',
      },
    ],
    tradeoffs: [
      'Classical ciphers are for learning and puzzles, not for protecting data.',
    ],
    snippet: {
      label: 'Using the engine from Node',
      code: `const { transform } = require('./app.js');

transform('caesar', 'encode', 'Hello World', '3');
// -> 'Khoor Zruog'

transform('base64', 'decode', 'SGVsbG8gV29ybGQ=');
// -> 'Hello World'`,
    },
  },
  {
    slug: 'sora',
    title: 'Sora',
    kicker: 'Music the wind writes.',
    summary:
      'An editorial acoustic wind harp in the browser — seeded wind, string physics and Web Audio.',
    description:
      'Thirteen strings stand in a slate-blue sky. Wind made of fine streamlines moves across them, and the strongest gusts sound a string on their own. Sweep across the strings to pluck, drift slowly to bow, or press 1–0. Each strike throws sparks and rings, and a synthesised voice rings out into a generated room.',
    category: 'Creative coding / Audio / Physics / Web',
    year: 'TypeScript',
    technologies: ['TypeScript', 'Web Audio', 'Canvas 2D', 'Vite', 'Vitest'],
    githubUrl: 'https://github.com/nirbhontop/sora',
    liveUrl: 'https://sora-harp.vercel.app/',
    previewImage: '/shots/sora.webp',
    previewAlt: 'Sora: "Music the wind writes." beside a harp sculpture against a pale circle',
    accent: '#4F7A8A',
    featured: true,
    problem: {
      heading: 'Can a web page feel like an instrument rather than an app?',
      body: [
        'Sora is an experiment in making something calm and physical in the browser: an Aeolian harp where the wind is simulated, the strings obey a wave equation, and sound only begins when you ask for it.',
        'The page opens silent. The Sound button says "on" only while audio is actually running.',
      ],
    },
    howItWorks: {
      heading: 'Data flows one way: input → physics → strike events → scene + audio.',
      body: [
        'Strings are simulated with a Verlet wave equation; a curl-noise wind field drives streamline particles across them. A fast, square crossing plucks, a slow drift bows, and strong gusts can strike a string by themselves.',
        'Every random choice comes from seeded PRNG streams, so the same seed gives the same wind, the same gust-sounded notes and the same detuning. Weather, tuning, intensity, seed and volume serialise into the URL hash — sound and pause never do.',
        'Audio is Web Audio: modal voices, a generated room plus delay, a limiter and voice stealing. Rendering code never touches DOM controls, and UI code never touches physics.',
      ],
    },
    flow: {
      title: 'One-way data flow',
      steps: [
        { label: 'Input', note: 'pointer + keys → intents' },
        { label: 'Physics', note: 'Verlet strings, wind field' },
        { label: 'Strike events', note: 'pluck · bow · gust' },
        { label: 'Scene', note: 'canvas, sparks, rings' },
        { label: 'Audio', note: 'modal voices, room, limiter' },
      ],
    },
    modules: [
      { name: 'rng.ts', role: 'seeded PRNG streams, value noise, safeDt — the only randomness' },
      { name: 'physics.ts', role: 'strings, wind field, gesture crossing, cooldowns' },
      { name: 'melody.ts', role: 'scales, seeded detune, sympathetic voicing, deterministic phrase' },
      { name: 'audio.ts', role: 'unlock/mute gate, modal voices, room + delay, limiter, disposal' },
      { name: 'state.ts', role: 'typed state, pure reduce() transitions, hash (de)serialisation' },
      { name: 'scene.ts / flow.ts', role: 'canvas sculpture and curl-noise streamline particles' },
    ],
    verifiedFeatures: [
      'Weathers: Still, Night Breeze, Ridge, Monsoon, with gust intensity',
      'Tunings: Pentatonic, Hirajoshi, Lydian',
      'Shareable links like #mode=lydian&wind=ridge&gust=0.70&seed=42',
      'Keyboard playable: 1–0, ← →, Space',
      'Vitest unit tests for rng, state, physics and melody',
    ],
    decisions: [
      {
        title: 'Determinism by construction',
        body: 'All randomness lives in one module of seeded streams, which is what makes a shared link reproduce the same performance.',
      },
      {
        title: 'Silent by default',
        body: 'Audio needs an explicit gesture, and the UI reports the true audio state instead of the requested one.',
      },
      {
        title: 'Strict layering',
        body: 'Pure reduce() transitions for state, plain intents from input, and no cross-talk between rendering and UI.',
      },
    ],
    tradeoffs: [
      'Only TypeScript, Vite and Vitest as dev dependencies — the runtime has no libraries at all.',
    ],
  },
]

export const getProject = (slug: string) => projects.find((p) => p.slug === slug)

export const projectNumber = (p: Project) =>
  String(projects.indexOf(p) + 1).padStart(2, '0')

export const featuredProjects = projects.filter((p) => p.featured)
