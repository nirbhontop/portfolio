# nirbh — portfolio

Interactive portfolio for Nirbhaya Shiwakoti (nirbh · iststuffchat · nxisi), based on the experience in the reference video.
Vite + React + TypeScript (strict). Raw WebGL for the black-hole intro, canvas 2D for everything else. No Three.js.

```
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build into dist/
npm run preview
```

## Flow

1. **Gate** — a black hole follows your cursor. Hold the pointer (or Space / Enter) for ~2.4 s to feed it: matter spirals in on real orbits, the disk brightens, and **the music starts on the very first press** (muffled and ducked, with a synthesised "pull" that swells). When the hole completes, the page opens through it and the music opens up. Release early and everything fades out and rewinds.
2. **Hero** — chrome wordmark that dissolves into grain near the cursor, socials, karaoke lyric line, fixed player. A quiet one-line lyric caption follows you above the player on every other section.
3. **here now → Kathmandu** — dotted globe that scroll-zooms into a vector map of Nepal (near Jorpati, 27.7280° N, 85.3610° E), drag to rotate / pan.
4. **Weather**, **Discord** (live via Lanyard), **GitHub** (isometric contribution bars).
5. **Work** — four scenes in the requested order, each with a real screenshot, a verbatim README excerpt and numbers quoted from the README.
6. **Stack** — scroll-pinned isometric stack: the plates fan apart, then each skill lights up in turn with a connector to its row.
7. **Guestbook** — "sign the wall" with words or a drawing.
8. **Contact** with the "back to the start" black-hole warp.

Space toggles play/pause (ignored while typing in inputs, textareas, or editable content). Dark and light themes, persisted.

## Things you need to know

### Music
The full track is not in the repo. `public/audio/fall-for-you-reference-clip.mp3` is an ~18 s clip taken from the reference recording (song 0:04–0:22), and the player labels it **clip**.
To use the whole song, drop your own file at `public/audio/fall-for-you.mp3`. It is probed first and the clip is used only if it is missing. Cover art: `public/img/fall-for-you.jpg`.

### Black hole
The disk, shadow and lensed star field are ray-traced per pixel in a WebGL shader: light is integrated through Schwarzschild spacetime (`d²x/dλ² = −1.5·h²·x/|x|⁵`), the disk is shaded with relativistic Doppler beaming and gravitational redshift, and the horizon edge is anti-aliased. Infalling matter is a separate canvas layer (softened Newtonian gravity, angular momentum, an accretion drag close to the hole, curved trails that dim as they near the horizon). It falls back to a plain "enter" button when WebGL is unavailable or `prefers-reduced-motion` is set.

### Lyrics
Only four lines were legible in the reference video, so only those are synced (`src/config/lyrics.ts`, times are approximate). Everything else shows "♪". Add lines there as `{ t, end, text }` (seconds of song time); the ticker, fullscreen particle lyrics and list view pick them up automatically.

### Discord (Lanyard)
Uses Lanyard for user ID `1242864721967845387`: REST for first paint, then a WebSocket (heartbeat, exponential-backoff reconnect, cleanup on unmount). **The account must be a member of the Lanyard Discord server (discord.gg/lanyard)**, otherwise the API returns "user not monitored" and the page shows an offline state. "Last heard" only reflects what this browser session has seen: Discord keeps no listening history.

### Work
Screenshots in `public/img/projects/` are real: the projects' own deployed sites (captured at 1440×900) and `docs/preview.png` from the wallswitcher repo. Excerpts and numbers are copied from each repository's README (measured latency for q-sentinel, benchmark speed-up for mcp-guard, CPU/memory figures for wallo, test and phase counts for MPP). If a README changes, update `src/config/profile.ts`.

### Guestbook
There is no backend, so the wall is **stored in the visitor's own browser (localStorage)** and only they see their notes. It is deliberately not seeded with fake messages. To make it shared, point `sign()` and the initial load in `src/components/Guestbook.tsx` at a small API (any of Supabase / Firebase / a serverless function works); the note shape is `{ id, name, text, strokes, t }`.

### Data sources (all real, all with fallbacks)
- Weather: Open-Meteo (no key), Kathmandu coordinates.
- Repo language / license / last push: GitHub REST API (one cached request for all repos; unauthenticated, so rate-limited, and static fallbacks are shown if it fails).
- Contribution count and grid: github-contributions-api.jogruber.de.
- Local time: computed from the Asia/Kathmandu time zone.

No stars, downloads or other stats are invented; every number on the Work scenes is quoted from the project's README.

### Deliberately omitted
Age, any Germany/Frankfurt reference, Telegram, guns.lol, and the reference's visitor counter (it needs a backend; faking the number would be dishonest).

### Reduced motion / mobile
`prefers-reduced-motion` swaps the black-hole gate for a plain enter button and stills the particle effects. Small screens use lower particle counts and DPR caps; all canvases pause when off-screen.

## Layout
- `src/config/` — profile, projects, skills, lyrics/track
- `src/lib/` — player, Lanyard, weather, GitHub, particles, scroll (Lenis), theme, hooks
- `src/components/` — one file per section / effect
- `src/styles/app.css` — all styling, dark/light tokens
