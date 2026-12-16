import { createHash } from 'node:crypto';

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
export const DISCORD_ID = process.env.DISCORD_ID || '1242864721967845387';

export async function redis(cmds) {
  if ((!URL_ || !TOKEN) && process.env.NXISI_DEV) return (await import('./_mem.js')).memRedis(cmds);
  if (!URL_ || !TOKEN) throw Object.assign(new Error('storage not configured'), { code: 503 });
  const r = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  return (await r.json()).map((x) => x.result);
}

export function send(res, code, obj) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(obj));
}

export const fail = (res, e) => send(res, e.code || 500, { error: e.code ? e.message : 'server error' });

export const ipHash = (req) => {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  return createHash('sha256').update(ip + (process.env.IP_SALT || 'nxisi')).digest('hex').slice(0, 20);
};

export function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body || '{}'); } catch { return {}; }
}

const assetUrl = (appId, img) => {
  if (!img) return null;
  if (img.startsWith('mp:external/')) return `https://media.discordapp.net/external/${img.slice(12)}`;
  if (img.startsWith('spotify:')) return `https://i.scdn.co/image/${img.slice(8)}`;
  if (img.startsWith('mp:')) return `https://media.discordapp.net/${img.slice(3)}`;
  return appId ? `https://cdn.discordapp.com/app-assets/${appId}/${img}.png` : null;
};

// Music only: spotify, or any "Listening to" (type 2) activity.
export function musicOf(p) {
  if (!p) return null;
  if (p.listening_to_spotify && p.spotify) {
    const s = p.spotify;
    return { song: s.song, artist: (s.artist || '').replace(/;/g, ','), album: s.album || '', art: s.album_art_url || null, url: s.track_id ? `https://open.spotify.com/track/${s.track_id}` : null, src: 'spotify' };
  }
  const a = (p.activities || []).find((x) => x.type === 2 && x.details);
  if (!a) return null;
  return { song: a.details, artist: a.state || a.name || '', album: a.assets?.large_text || '', art: assetUrl(a.application_id, a.assets?.large_image), url: null, src: (a.name || '').toLowerCase() };
}
