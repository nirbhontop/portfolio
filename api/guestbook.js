import { redis, send, fail, body, ipHash } from './_lib.js';

const PAGE = 30;
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const start = Math.max(0, parseInt(req.query?.before ?? new URL(req.url, 'http://x').searchParams.get('before') ?? '0', 10) || 0);
      const [list, len] = await redis([['LRANGE', 'gb', start, start + PAGE - 1], ['LLEN', 'gb']]);
      const notes = list.map((s) => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
      return send(res, 200, { notes, next: start + PAGE < len ? start + PAGE : null });
    }
    if (req.method === 'POST') {
      const b = body(req);
      const t = clean(b.text, 140), n = clean(b.name, 24);
      if (t.length < 1) return send(res, 400, { error: 'empty' });
      if (/https?:\/\/|www\.|discord\.gg/i.test(t + n)) return send(res, 400, { error: 'no links' });
      const [ok] = await redis([['SET', `rl:${ipHash(req)}`, 1, 'NX', 'EX', 30]]);
      if (!ok) return send(res, 429, { error: 'slow down' });
      const note = { n, t, ts: Date.now() };
      await redis([['LPUSH', 'gb', JSON.stringify(note)], ['LTRIM', 'gb', 0, 1999]]);
      return send(res, 200, { note });
    }
    send(res, 405, { error: 'method' });
  } catch (e) {
    fail(res, e);
  }
}
