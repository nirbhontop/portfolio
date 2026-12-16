// one-off: removes two specific guestbook notes (by timestamp). Deleted right after use.
import { redis, send, fail } from './_lib.js';

const TS = new Set([1797429901897, 1797429863020]);

export default async function handler(req, res) {
  try {
    const [list] = await redis([['LRANGE', 'gb', 0, -1]]);
    const hits = list.filter((s) => { try { return TS.has(JSON.parse(s).ts); } catch { return false; } });
    if (hits.length) await redis(hits.map((s) => ['LREM', 'gb', 0, s]));
    send(res, 200, { removed: hits.length });
  } catch (e) {
    fail(res, e);
  }
}
