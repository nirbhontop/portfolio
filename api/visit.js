import { redis, send, fail, body } from './_lib.js';

const WINDOW = 60_000;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  const { sid, first } = body(req);
  if (typeof sid !== 'string' || !/^[a-z0-9]{4,16}$/.test(sid)) return send(res, 400, { error: 'bad sid' });
  const cc = String(req.headers['x-vercel-ip-country'] || '').slice(0, 2).toUpperCase();
  const lat = parseFloat(req.headers['x-vercel-ip-latitude']);
  const lon = parseFloat(req.headers['x-vercel-ip-longitude']);
  const now = Date.now();
  const day = new Date().toISOString().slice(0, 10);
  try {
    const cmds = [
      ['ZADD', 'here', now, sid],
      ['ZREMRANGEBYSCORE', 'here', 0, now - WINDOW],
    ];
    if (Number.isFinite(lat) && Number.isFinite(lon)) cmds.push(['SET', `loc:${sid}`, `${lat.toFixed(1)},${lon.toFixed(1)}`, 'EX', 120]);
    if (first === true) {
      cmds.push(['INCR', 'visits']);
      if (/^[A-Z]{2}$/.test(cc)) cmds.push(['HINCRBY', `day:${day}`, cc, 1], ['EXPIRE', `day:${day}`, 172800]);
    }
    cmds.push(['ZRANGE', 'here', 0, -1], ['GET', 'visits'], ['HGETALL', `day:${day}`]);
    const out = await redis(cmds);
    const [members, total, dayFlat] = out.slice(-3);
    let points = [];
    if (members.length) {
      const locs = (await redis([['MGET', ...members.slice(0, 200).map((m) => `loc:${m}`)]]))[0];
      points = locs.filter(Boolean).map((s) => s.split(',').map(Number));
    }
    const today = [];
    for (let i = 0; i < (dayFlat || []).length; i += 2) today.push([dayFlat[i], +dayFlat[i + 1]]);
    today.sort((a, b) => b[1] - a[1]);
    send(res, 200, { here: Math.max(1, members.length), total: +total || 0, today, points });
  } catch (e) {
    fail(res, e);
  }
}
