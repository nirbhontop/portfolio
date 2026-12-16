import { redis, send, fail, musicOf, DISCORD_ID } from './_lib.js';

const DAY = 864e5;

// Pulls live presence from Lanyard and records it. Runs on every POST (throttled), from visitors and from the cron.
async function sync() {
  const [lock] = await redis([['SET', 'dc:lock', 1, 'NX', 'EX', 15]]);
  if (!lock) return;
  const r = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`);
  if (!r.ok) return;
  const p = (await r.json()).data;
  const now = Date.now();
  const cmds = [
    ['ZADD', 'dc:tl', now, `${now}:${p.discord_status || 'offline'}`],
    ['ZREMRANGEBYSCORE', 'dc:tl', 0, now - DAY - 2 * 3600e3],
  ];
  const m = musicOf(p);
  if (m) {
    const [prev] = await redis([['GET', 'dc:last']]);
    const last = prev ? JSON.parse(prev) : null;
    const track = { ...m, ts: now };
    cmds.push(['SET', 'dc:last', JSON.stringify(track)]);
    if (!last || last.song !== m.song || last.artist !== m.artist) cmds.push(['LPUSH', 'dc:recent', JSON.stringify(track)], ['LTRIM', 'dc:recent', 0, 19]);
  }
  await redis(cmds);
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') await sync().catch(() => {});
    const [last, recent, tl] = await redis([
      ['GET', 'dc:last'],
      ['LRANGE', 'dc:recent', 0, 9],
      ['ZRANGEBYSCORE', 'dc:tl', Date.now() - DAY - 3600e3, '+inf'],
    ]);
    send(res, 200, {
      last: last ? JSON.parse(last) : null,
      recent: recent.map((s) => JSON.parse(s)),
      timeline: tl.map((s) => { const i = s.indexOf(':'); return [+s.slice(0, i), s.slice(i + 1)]; }),
    });
  } catch (e) {
    fail(res, e);
  }
}
