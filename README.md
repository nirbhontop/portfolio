# Nirbhaya Shiwakoti — portfolio

A hand-built, single-page portfolio for **Nirbhaya Shiwakoti** — building
[Illuscence Labs](https://illuscence-labs.vercel.app), open-source security that makes AI
agent traffic visible. No frameworks, no build step, no analytics, no third-party scripts.
**11 site files, 434,348 bytes (~424 KB)**, plus this README and a `.gitignore`.

**Live: [www.coolkta.me](https://www.coolkta.me/)** · [nirbhontop/portfolio](https://github.com/nirbhontop/portfolio) · deployed on Vercel (project `portfolio`, production branch `main`; every push to `main` deploys).

## Design direction — "Signal bloom"

An original build that fuses two cues from the brief — a cinematic particle hero with a
giant striped name, and an editorial index → preview → case-study rhythm — without copying
any reference site's layout, copy, code or branding.

- **One page, one moving sky.** A fixed ten-layer sky sits behind the whole page and travels
  from golden-hour sunset → starry indigo night → warm dawn as you scroll. The sky clock and
  phase readout (hero, mobile menu, contact) follow the same progress, the editorial sections
  flip to light ink while the sky is deep blue, and the contact footer is the dawn finale.
- **Palette tokens.** Paper `#edf1ea` · paper-2 `#e5ebe3` · ink `#081021` · accent
  `#4c5cf5` · glow `#a9b8ff` · midnight `#050812` · night ink `#eef3ff` · night accent
  `#aebcff` · dawn rose `#7e2447`.
- **Type.** Instrument Serif (display, roman + italic) for statements, project titles, the
  email and the contact title; Archivo (400–900) for prose and the 900-weight wordmark;
  IBM Plex Mono for labels, metadata, links and cards. All three load from **one Google
  Fonts stylesheet** — the only third-party runtime request.
- **Flat vs. depth.** Paper-toned surfaces give way to frosted glass: a dark film-card
  sticky preview, pale glass technical cards with a drifting caustic sheen, frosted header
  pills and a light glass Copy pill at dawn. Restrained shadows, no neon glow filters, no
  cursor trails, no loading screen.

### Scroll sky — sunset → night → dawn

- **Ten fixed layers** inside `.sky` (`position: fixed; z-index: 0; pointer-events: none`):
  `.sky__sunset` (default golden-hour base `#f9ecd2 → #fbd9b5 → #f6b79b → #e9a2a6 → #bd9bc9`),
  `.sky__night` (indigo `#0c1228 → #131d42 → #1c2b5c → #2b3a78` with a violet horizon, blended
  `multiply`), `.sky__dawn` (pastel `#a9b1de → #c6bfe4 → #edc7c8 → #f9cdb0 → #ffe0b4` with a
  warm sun bloom, blended `screen`), two drifting haze bands, `.sky__stars` (two tiled inline
  SVG star fields, 560 px and 840 px, fading toward the horizon with a gradient mask),
  `.sky__moon` (cratered disc rising across the night), `.sky__sun--set` (setting sun sinking
  and dimming), `.sky__sun--rise` (rising sun climbing from the horizon by dawn), and
  `.sky__grain` (soft-light film grain).
- **Progress.** `initSunsetSky()` maps scroll progress `p` (0 at half the hero, 1 just before
  the contact dawn) onto CSS variables on `<html>`: `--sky-p`, `--sky-night`, `--sky-dawn`,
  `--stars`, `--moon-x/y/op`, `--set-sun-x/y/op/disc`, `--rise-sun-x/y/op/disc`,
  `--haze-a/b`. Sunset holds through the hero and early work index, stars and moon appear
  through dusk, night is full around the case study and About, and dawn takes over as the
  contact section arrives.
- **Night reading palette.** While `0.335 ≤ p < 0.745` `<html>` carries `.sky-night`: Work,
  Studies and About remap `--ink` to mist `#eef3ff` and `--accent` to periwinkle `#aebcff`
  (with focus rings and kicker chips in step), and the stuck header becomes dark glass
  `rgba(6, 10, 24, 0.6)` with a mist brand, a light `Get in touch` pill and a dark translucent
  Menu pill. Dusk and dawn keep (or restore) dark ink and the light frosted header. The pale
  technical cards and the dark preview card re-declare their own ink palette, so they stay
  readable through every phase.
- **Sky clock + phase.** Three synced `<time data-sky-clock>` displays — hero `Sky clock`,
  menu footer and contact meta — plus the contact `[data-sky-phase]` label follow the same
  progress: Golden hour 18:20 → Sunset 19:00 → Dusk 19:55 → Night 21:35 → past midnight →
  First light 03:10 → 04:50 → Dawn 05:16 → 05:50 at page end. The hero reads `18:20 NPT
  UTC+05:45` at the top; the contact meta reads `Kathmandu, Nepal · ● Dawn · 05:50 NPT` at the
  bottom.
- **Reduced motion.** The sky is pinned to one static sunset frame (`p = 0.12`: clock 19:08,
  phase Sunset, no `.sky-night` flip), haze drift stops, and the page never cross-fades the
  sky or changes the clock or phase as you scroll.

### Header

- **Fixed header** (74 px desktop, 64 px ≤ 860 px) floats transparently over the hero's warm
  top. Past 24 px it gains `is-stuck`: frosted paper glass `rgba(247, 242, 234, 0.64)` with a
  22 px backdrop blur and hairline shadow; while `.sky-night` is on it becomes dark glass
  `rgba(6, 10, 24, 0.6)` with mist text. Serif `nirbh.` brand, mono uppercase nav (Work ·
  Studies · About · Contact) with accent scroll-spy (periwinkle at night), a dark glass
  `Get in touch ↗` pill (`rgba(8, 16, 33, 0.92)`, blur 12 px, gradient sheen) → `#contact`,
  and a frosted `Menu` pill ≤ 860 px (blur 14 px). At night the CTA turns light
  `rgba(238, 243, 255, 0.92)` with dark ink. All header pills are 44 px tall on touch widths.
  A no-`backdrop-filter` fallback makes the glass opaque.

### Hero — "Signal bloom"

- **Centred intro**: `Illuscence Labs · Kathmandu, Nepal` eyebrow, one serif sentence
  ("I'm Nirbhaya Shiwakoti — I build *Illuscence Labs*, open-source security that makes AI
  agent traffic visible."), and one dark glass pill CTA `Selected work ↓` → `#work`.
- **Giant `NIRBHAYA` wordmark**: eight Archivo 900 letters at 17.2vw — edge to edge on
  desktop, bleeding to ~6 px margins on phones — filled with a repeating gradient clipped to
  the glyphs plus a hairline stroke. Each letter tilts and shifts by a different amount as
  the pointer moves (CSS `--px` / `--py` parallax, off for reduced motion).
- **Live WebGL particle bloom** (vanilla JS, no library): ~150,000 additive points on
  desktop (~68,000 on coarse pointers) form a tilted three-arm spiral galaxy — 55% arms,
  8% bulge, 20% halo, 11% orbital ring, 6% far dust — slowly rotating in 3D.
  - Moving the pointer adds a radial push with swirl and a velocity-driven wake, lifts
    local brightness + point size, and tilts the whole field toward the cursor.
  - Clicking or tapping fires an expanding shockwave ring plus a radial scatter burst that
    springs back.
  - Adaptive quality lowers the drawn point count (to a 48k floor) if average frames run
    slower than 30 ms; an IntersectionObserver pauses the loop when the hero leaves view.
  - **Fallback**: no WebGL → `.no-gl` hides the canvas and strengthens the CSS bloom glow;
    all content and controls are ordinary HTML. The canvas is `aria-hidden`.
- **Bottom corner metadata** on a hairline: `Fig. 01 — Signal bloom` + fine-pointer hint
  (`Move to scatter · Click to burst`) or coarse-pointer hint (`Drag to scatter · Tap to
  burst`), then Location (`Kathmandu, Nepal`), Sky clock (scroll-driven `HH:MM NPT
  UTC+05:45`, starting at 18:20) and Availability (`● Open to collaborations`).

### Selected work — seven-row index + sticky preview

- Seven projects sit in one hairline-divided `<ol>` beside a sticky preview card
  (desktop > 900 px). Each row: index, 2026, role, serif title, one-line hook, two mono
  underlined links. Order: 01 Illuscence Labs, 02 q-sentinel, 03 mcp-canary, 04 MCP
  Provenance Protocol, 05 mcp-guard, 06 Sora, 07 Cipher Lab.
- Hovering (`pointerenter`, non-touch) or focusing (`focusin`) a row marks it active in the
  local accent and swaps the preview to that project's 1200×750 shot, count (`01 / 07` …
  `07 / 07`) and name. The preview is a liquid-glass midnight film card (`rgba(8, 16, 33,
  0.82)`, 26 px blur, 16:10 inner frame) with a drifting caustic sheen and pointer-driven
  `--gx` / `--gy` specular highlight.
- ≤ 900 px the sticky preview is hidden and each row reveals its own 16:10 inline
  thumbnail; ≤ 640 px rows stack (meta row → title/hook/links → thumbnail).

### Case study — q-sentinel

- **One case**, with meta column, large serif title, the subline "A fail-closed gate for MCP
  traffic.", a full-bleed 16:10 visual and three steps. Each step pairs copy with a pale
  liquid-glass technical card (white 34%, 20 px blur, 16 px radius, ink text, caustic sheen),
  alternating sides on desktop (copy left / card right → card left / copy right → copy left /
  card right) and stacking ≤ 760 px; the cards keep their dark-ink palette under the night
  sky:
  1. *Problem* — what a request should prove: signer, tool grant, freshness.
  2. *Approach* — a local proxy verifying signature, policy tool grant and fresh nonce,
     refusing TLS downgrades; includes the three-node Agent → q-sentinel → MCP server flow.
  3. *Outcome* — v0.5.0, MIT, 167 tests, 46 µs ML-DSA verification, and the stated limits:
     it guards the MCP JSON-RPC path rather than the whole host, and v0.5.0 has not had an
     independent security audit yet.

### About — bio + record

- Serif lead with a follow-text reveal ("I'm Nirbhaya Shiwakoti — a builder in Kathmandu,
  writing code that machines understand and *humans love*."), its words resolving from quiet
  ink as the line crosses the viewport; one bio paragraph naming Illuscence Labs, Sora and
  Cipher Lab; mono links GitHub / Discord / Papers (to the lab's `#papers`).
- Five-row record timeline: **Now** (accent dot + accent label) Illuscence Labs; **Tools**
  (q-sentinel v0.5.0 · mcp-canary v0.3.0 · MCP Provenance Protocol v0.1.0 · mcp-guard
  v2.0.0); **Off the clock** (Sora · Cipher Lab); **Stack** (Rust · TypeScript · C/C++ ·
  Python · Lua · React · Node.js); **Base** (Kathmandu, Nepal — UTC+05:45). Stacks to one
  column ≤ 900 px.

### Contact — dawn finale

- The footer sits on the dawn sky with a soft warm veil (`::before`) and light grain, dark
  ink text and the rose accent `#7e2447`. The kicker chip is ink on paper; the meta reads
  `Kathmandu, Nepal · ● Dawn · 05:50 NPT` at page end.
- Serif title "Have a project, a question, or just want to *say hello?*" (rose italic), also
  a follow-text heading whose words resolve as it enters and are fully resolved at page end;
  the email `nirbhontop@gmail.com` is a large serif mailto link with a light frosted `Copy`
  pill (`rgba(255, 255, 255, 0.3)`, 14 px blur, ink text, 44 px tall).
- **One-click copy** uses the Clipboard API when available inside a secure context, with a
  hidden-textarea `execCommand('copy')` fallback. On success the button turns ink with paper
  text and the label `Copied`, the rose status line announces "Email address copied to
  clipboard.", and both reset after 2.4 s.
- Social links GitHub / Discord / Illuscence Labs, then the utility bar: © 2026 Nirbhaya
  Shiwakoti · "No framework, no analytics." · Back to top.
- **Mobile menu**: full-screen midnight glass dialog (`rgba(6, 10, 23, 0.66)`, 28 px blur)
  behind the `Menu` pill with 01 Work / 02 Studies / 03 About / 04 Contact, email and the
  live sky clock. Focus moves to Close, Tab and Shift+Tab are trapped, Escape closes and
  restores focus to Menu, background scroll is locked, the glow animation pauses while
  closed, and links land below the fixed header.

### Motion + accessibility

- Fast fades: 16 section blocks reveal with opacity + 16 px rise over 0.62 s on an
  IntersectionObserver, staggered up to 280 ms by sibling index. Hero intro rises in,
  wordmark rises once. Preview images crossfade in 0.24 s. Sky, clock, follow-text and glass
  caustics run from rAF-throttled scroll / pointer handlers. CSS `scroll-behavior: smooth`
  only — no scroll-jacking.
- **Follow text**: the About statement and the contact title are split at runtime into word
  spans; each word moves from opacity 0.15 + 0.14em offset to full ink as its element
  crosses the viewport. At the bottom of the page the contact title is forced fully resolved.
- `prefers-reduced-motion: reduce` turns off entrance animations, shows all 16 reveals
  immediately, skips the follow-text split, stops the pulse dot, haze drift, wordmark
  parallax, glass drift and preview transitions, sets scroll behavior to `auto`, pins the
  sky to one static sunset frame (19:08, Sunset), and draws the particle bloom as a **single
  static frame** with no rAF loop and no pointer scatter/burst.
- Skip link to `#main`, focus-visible outlines (accent in body, periwinkle on the night
  sky), semantic landmarks/headings, 44 px minimum touch targets on mobile header, hero CTA
  and Copy, and full keyboard access to the preview swap via row links.

## Page structure

| Section | Contents |
| --- | --- |
| Header | Transparent → frosted on scroll (paper glass by day, dark glass at night). `nirbh.` brand, Work / Studies / About / Contact (scroll-spy), `Get in touch ↗` → `#contact`; `Menu` pill ≤ 860 px |
| Hero | Eyebrow, serif H1, `Selected work ↓`, eight-letter `NIRBHAYA` parallax wordmark, live WebGL bloom, caption + hints, Location / Sky clock / Availability |
| 01 Selected work (`#work`) | Seven projects (Illuscence Labs, q-sentinel, mcp-canary, MCP Provenance Protocol, mcp-guard, Sora, Cipher Lab) + sticky dark preview card / inline mobile thumbnails |
| 02 Case studies (`#studies`) | One q-sentinel case: visual + three alternating Problem / Approach / Outcome steps with pale glass technical cards |
| 03 About (`#about`) | Follow-text serif lead + bio + GitHub / Discord / Papers links, five-row typographic record |
| 04 Contact (`#contact`) | Dawn footer: follow-text serif title in ink + rose, large email + frosted Copy, three social links, © / no-framework / Back to top bar |
| Mobile menu (`#menu`) | Full-screen midnight dialog: 01–04 links, email, sky clock, Close, focus trap |

The GitHub bio "Illuscence Labs" and Kathmandu base appear in the eyebrow, hero sentence,
work row, case-study meta, About and footer. The fixed sky is always visible behind the
transparent Work, Studies, About and Contact sections.

## Files

```
index.html                        26,065 B
README.md                         this file
.gitignore                            28 B   keeps .vercel and OS files out of git
assets/
  favicon.svg                        573 B   midnight tile, orbit ring + bloom core
  css/style.css                   63,096 B   design system, sky layers + night palette, dawn contact, sections, menu, responsive, reduced motion
  js/main.js                      36,438 B   scroll sky + clock, header state, reveals, scroll-spy, work preview, copy email, menu, WebGL "Signal bloom", follow text, liquid glass
  shots/
    illuscence.webp                43,236 B   1200×750 WebP screenshots of the live project sites
    q-sentinel.webp                41,396 B
    mcp-canary.webp                43,770 B
    mcp-provenance-protocol.webp   47,510 B
    mcp-guard.webp                 44,726 B
    sora.webp                      59,424 B
    cipherlab.webp                 28,114 B
```

Eleven site files total (index + 10 assets) = 434,348 B (~424 KB); README and `.gitignore`
are repo extras. All seven screenshots are used in Selected Work and the preview. Only
local assets are referenced. Fonts: Instrument Serif, Archivo, IBM Plex Mono via one Google Fonts stylesheet
— the only third-party runtime request.

**Screenshot freshness.** `sora.webp` was re-captured from the live Sora site after a
**5-second wait** so the wind particles shown are the real running hero (raw 1440×900
capture kept at `_qa/portfolio_out/sora_live_5s.png`, then resized to 1200×750). The other six
shots are 1200×750 captures of their live sites.

## Facts used (checked against repos / live sites)

- **GitHub profile:** Nirbhaya Shiwakoti · bio "Illuscence Labs" · Kathmandu, Nepal ·
  building Illuscence Labs; stack shown: Rust · TypeScript · C/C++ · Python · Lua · React ·
  Node.js.
- **Illuscence Labs:** independent open-source security lab; four tools and four research
  papers for MCP and AI agent traffic; `illuscence-labs.vercel.app`, `#papers`,
  `nirbhontop/illuscence-labs`.
- **q-sentinel:** fail-closed local proxy for MCP JSON-RPC; verifies signature, policy
  tool grant and fresh nonce; refuses TLS downgrades; 167 tests; 46 µs ML-DSA verify on
  Linux CI; v0.5.0 · MIT · Rust; scope/audit limits stated on its site.
- **mcp-canary:** decoy MCP server / canary tokens, v0.3.0 · Rust.
- **MCP Provenance Protocol:** signed multi-parent lineage protocol, v0.1.0 · Rust + TS.
- **mcp-guard:** static MCP configuration auditor, 14 rule IDs, v2.0.0 · Rust.
- **Sora:** browser wind harp — draw across the strings; verlet strings + Web Audio;
  `sora-harp.vercel.app`.
- **Cipher Lab:** client-side cipher/encoding/hash workbench, 65 algorithms, no network;
  `cipherlab-ebon.vercel.app`.

## Link policy

- **21 external anchors** (`http(s)`) open in a new tab with `target="_blank"
  rel="noopener noreferrer"`; **17 unique external destinations** (7 live sites, 7 project /
  lab repos, the lab's `#papers`, the GitHub profile, the Discord profile).
- **6 hash targets** (`#top`, `#main`, `#work`, `#studies`, `#about`, `#contact`) and
  **2 `mailto:nirbhontop@gmail.com` anchors** (contact + mobile menu) stay in the same tab.
- **No PDF links** on the portfolio; Papers points to the lab's `#papers` section.
- Verified 2026-12-26: all 17 destinations return HTTP 200.

## Run locally

```powershell
python -m http.server 4180 --bind 127.0.0.1 --directory E:\projects\coding\nirbh-portfolio
# http://127.0.0.1:4180/
```

Any static host works. The Vercel project is already wired to the repo — see Hosting below.

## Hosting

- **Vercel project `portfolio`** is connected to `nirbhontop/portfolio` with production branch
  `main`. Pushing to `main` deploys automatically. The project uses the static **Other**
  preset (no framework, no build step, no install step, output from the repo root) and the
  repo has no `vercel.json` or `package.json`.
- **Working copy:** `E:\projects\coding\nirbh-portfolio` is the git clone of
  `https://github.com/nirbhontop/portfolio` (`origin`), tracking `main`.
- **Domains:** `www.coolkta.me` (primary), `coolkta.me` → `www.coolkta.me` (308),
  `nirbh.vercel.app`, and the `portfolio-*.vercel.app` project URLs. All production aliases
  point at the latest `main` deployment.
- **Manual fallback:** `vercel --prod` from the repo root.
- **History:** the previous React + Vite site (and before it the Next.js site) stays in git
  history and in earlier Vercel deployments, so it can be restored if needed.

## QA

Scripts live in `E:\projects\coding\_qa\` (Playwright + local Chrome, Python for link
checks); local artifacts in `_qa\portfolio_out\`, live artifacts in `_qa\live_out\`. Last
runs: **2026-12-26**, against `http://127.0.0.1:4180/` and the production deployment
`https://www.coolkta.me/`.

| Script | Result |
| --- | --- |
| `portfolio-qa.mjs` (local) | **183/183** in 92.7 s — desktop 1440×900, mobile 390×844 touch, 320×700 touch, reduced motion, source hygiene |
| `portfolio-qa.mjs` (live) | **183/183** in 93.6 s against `https://www.coolkta.me/` (Vercel production, commit `7530b69`), same passes |
| `portfolio-widths.mjs` | **29/29** widths clean (320 → 2560 px) + **14/14** short checks (6 short-viewport hero checks + 8 mobile menu checks down to 320×480) |
| `portfolio-links.py` | **17/17** external URLs reachable (all 200), 0 PDF links, 1 unique mailto, 6 hash targets |

Covered in `portfolio-qa.mjs`:

- **Layout + content:** 74/64 px headers, 900 px hero, 8-letter wordmark edges/parallax,
  seven-row index order and roles, all 16 reveals, case-study card alternation on desktop
  and stacking on mobile, About columns → stack, contact and footer fits at 320 px; exact
  hero sentence, all copy/facts/versions.
- **Scroll sky:** fixed 10-layer sky; as scroll progress moves 0 → 1 the clock passes through
  18:36 → past midnight → 05:50 while all three displays stay in sync, and the phase readout
  runs Golden hour → Sunset → Dusk → Night → First light → Dawn. The night layer, stars and
  moon rise and fall; the setting sun sinks and hides; the rising sun climbs into dawn.
  `.sky-night` and light ink are on only for 0.335 ≤ p < 0.745, with dark-glass header,
  light CTA, periwinkle nav; sections return to ink for dawn; glass tech cards keep their
  ink palette at every sample.
- **Dawn contact + follow text:** transparent footer over the dawn sky with ink title/email,
  rose italic + phase readout, frosted Copy pill; About statement resolves word-by-word as it
  crosses the viewport and is fully resolved before leaving the top; contact title resolves
  fully at page end on desktop, 390 px and 320 px (identity transform, opacity 1).
- **Signal bloom:** WebGL context live and drawing non-empty pixels on desktop and mobile;
  pointer movement sets `data-scatter` and tilts the wordmark; click/tap sets `data-burst`;
  scatter + burst settle back to calm; prefers-reduced-motion draws one static lit frame
  with **0 rAF calls** and ignores pointer scatter/burst.
- **Work preview:** default `01 / 07 Illuscence Labs`; hover canary → `03 / 07`; hover
  Sora → `06 / 07` + screenshot; keyboard focus Provenance → `04 / 07`; hover last row
  cipherlab → `07 / 07`; restore row 01; all 7 preview images loaded 1200×750; dark film
  card; sticky position while the index scrolls; pointer writes `--gx`/`--gy` on the preview
  and on a tech card (and `pointerleave` clears them); mobile shows 7 inline 16:10 thumbs and
  hides the preview.
- **Copy flow:** one click copies `nirbhontop@gmail.com` (clipboard read back), button
  enters `.is-copied` ink state, live status announces, resets to `Copy` + frosted pill after
  ~2.4 s — tested on desktop and touch context.
- **Navigation:** header transparent ↔ `is-stuck`; scroll-spy none → Work → Studies →
  About → Contact in accent / night accent / accent; hero CTA lands on `#work` (desktop +
  mobile); header CTA reaches `#contact`; Back to top returns to scrollY 0; mobile menu
  opens, locks scroll, focuses Close, fits, traps Tab / Shift+Tab across 6 focusables, closes
  on Escape restoring focus, menu links land below the header.
- **Reduced motion:** pins the sky at `p = 0.12` (19:08, Sunset, no `.sky-night` flip even at
  page bottom), keeps all 16 reveals visible immediately, produces zero `.fw` spans, stops
  animations, and keeps contact transparent with ink + rose type.
- **Source hygiene:** local assets exactly CSS + JS + favicon + 7 shots (and on-disk match,
  no stale art); one decorative canvas, no `<video>`/`<iframe>`; only Google Fonts + project
  origins; 21 external anchors / 2 mailto anchors / 6 hash targets / 0 PDF; no old
  sunset-vars or midnight-footer remnants; no banned-brand strings; no localhost URLs in
  shipped site files.
- **Console/network:** zero console errors, page errors or failed requests in every pass
  (after filtering headless SwiftShader GPU notices).

Screenshots/reports in `_qa\portfolio_out\`: `desktop_top.png`, `desktop_scatter.png`,
`desktop_burst.png`, `desktop_work.png`, `desktop_sunset.png`, `desktop_dusk.png`,
`desktop_night.png`, `desktop_night_studies.png`, `desktop_dawn.png`,
`desktop_about_dawn.png`, `desktop_bottom.png`, `desktop_contact.png`,
`desktop_contact_copied.png`, `desktop_reduced_top.png`, `desktop_reduced_bottom.png`,
`mobile_top.png`, `mobile_burst.png`, `mobile_night.png`, `mobile_about_dawn.png`,
`mobile_bottom.png`, `mobile_contact_copied.png`, `mobile_menu.png`,
`mobile_studies_after_menu.png`, `320_top.png`, `320_bottom.png`, `320_menu.png`,
`sora_live_5s.png`; reports `qa-report.json`, `widths-report.json`, `qa-run.log`,
`widths-run.log`, `links-run.log`. The production pass (`QA_BASE=https://www.coolkta.me/`,
`QA_OUT=_qa\live_out`) writes the same screenshots, `qa-report.json` and `qa-run.log` into
`_qa\live_out\`. `_qa\preview.mjs` is a quick screenshot helper.

## Notes / limits

- The sky clock is **narrative, not a wall clock**: it starts at 18:20 at the top of the page
  and advances with scroll to 05:50 at the bottom (NPT labels) — it does not show the actual
  Kathmandu time. With JavaScript disabled the static placeholders (18:20 hero, 18:20 menu,
  Dawn 05:50 contact) and the default sunset sky remain.
- Shots are static 1200×750 crops of live sites; if a project site changes, re-capture and
  regenerate the WebP. Sora was captured live after 5 s.
- The particle bloom is decorative and progressive: without WebGL the `.no-gl` fallback
  shows a stronger CSS glow instead; reduced motion keeps a static frame; slower GPUs draw
  fewer points automatically.
- Google Fonts is the only external runtime dependency; downloading the three families into
  `assets/fonts/` and adding `@font-face` rules would make the page fully self-contained.
- Live at https://www.coolkta.me/ — the site is the repo root of
  `github.com/nirbhontop/portfolio`, and Vercel project `portfolio` auto-deploys every push
  to `main`.
