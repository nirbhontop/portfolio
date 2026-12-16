// Local stand-in for Upstash Redis, used only by `npm start` (dev.mjs) when no
// UPSTASH_* env vars are set. Persists to .data/dev-redis.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const FILE = '.data/dev-redis.json';
let db = new Map();
const exp = new Map();
try {
  const j = JSON.parse(readFileSync(FILE, 'utf8'));
  db = new Map(j.db.map(([k, v]) => [k, v && v.__m ? new Map(v.__m) : v]));
  for (const [k, t] of j.exp) exp.set(k, t);
} catch {}

let saveT;
const save = () => {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    mkdirSync('.data', { recursive: true });
    writeFileSync(FILE, JSON.stringify({ db: [...db].map(([k, v]) => [k, v instanceof Map ? { __m: [...v] } : v]), exp: [...exp] }));
  }, 200);
};
const alive = (k) => { if (exp.has(k) && exp.get(k) < Date.now()) { db.delete(k); exp.delete(k); } return db.has(k); };
const map = (k) => { alive(k); if (!(db.get(k) instanceof Map)) db.set(k, new Map()); return db.get(k); };
const num = (s) => (s === '+inf' ? Infinity : s === '-inf' ? -Infinity : +s);

function run([c, ...a]) {
  switch (String(c).toUpperCase()) {
    case 'ZADD': map(a[0]).set(String(a[2]), +a[1]); return 1;
    case 'ZREMRANGEBYSCORE': { const m = map(a[0]); let n = 0; for (const [k, s] of m) if (s >= num(a[1]) && s <= num(a[2])) { m.delete(k); n++; } return n; }
    case 'ZRANGE': return [...map(a[0])].sort((x, y) => x[1] - y[1]).map((x) => x[0]);
    case 'ZRANGEBYSCORE': return [...map(a[0])].filter(([, s]) => s >= num(a[1]) && s <= num(a[2])).sort((x, y) => x[1] - y[1]).map((x) => x[0]);
    case 'SET': {
      if (a.includes('NX') && alive(a[0])) return null;
      db.set(a[0], String(a[1]));
      const i = a.indexOf('EX');
      i > 0 ? exp.set(a[0], Date.now() + a[i + 1] * 1000) : exp.delete(a[0]);
      return 'OK';
    }
    case 'GET': return alive(a[0]) ? db.get(a[0]) : null;
    case 'MGET': return a.map((k) => (alive(k) ? db.get(k) : null));
    case 'INCR': { const v = (+(alive(a[0]) ? db.get(a[0]) : 0) || 0) + 1; db.set(a[0], String(v)); return v; }
    case 'HINCRBY': { const h = map(a[0]); h.set(a[1], (h.get(a[1]) || 0) + +a[2]); return h.get(a[1]); }
    case 'HGETALL': return [...map(a[0])].flatMap(([k, v]) => [k, String(v)]);
    case 'EXPIRE': exp.set(a[0], Date.now() + a[1] * 1000); return 1;
    case 'LPUSH': { const l = alive(a[0]) ? db.get(a[0]) : []; l.unshift(...a.slice(1).reverse()); db.set(a[0], l); return l.length; }
    case 'LTRIM': { db.set(a[0], (db.get(a[0]) || []).slice(+a[1], +a[2] + 1)); return 'OK'; }
    case 'LRANGE': { const l = alive(a[0]) ? db.get(a[0]) : []; return l.slice(+a[1], +a[2] < 0 ? undefined : +a[2] + 1); }
    case 'LLEN': return alive(a[0]) ? db.get(a[0]).length : 0;
  }
  throw new Error('unsupported ' + c);
}

export function memRedis(cmds) {
  const out = cmds.map(run);
  save();
  return out;
}
