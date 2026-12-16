// Local server: static files + the /api functions, like Vercel does.
// `npm start` → http://127.0.0.1:5173
// Without UPSTASH_* env vars, data is kept in .data/dev-redis.json.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

process.env.NXISI_DEV = '1';
const ROOT = process.cwd();
const PORT = +process.env.PORT || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.bin': 'application/octet-stream', '.lrc': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/\/$/, '');
      if (!/^[a-z0-9-]+$/i.test(name)) throw Object.assign(new Error(), { code: 404 });
      const { default: h } = await import(pathToFileURL(join(ROOT, 'api', name + '.js')));
      let raw = '';
      for await (const c of req) raw += c;
      req.body = raw;
      req.query = Object.fromEntries(url.searchParams);
      req.headers['x-forwarded-for'] ||= req.socket.remoteAddress;
      return await h(req, res);
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (p.startsWith('..') || p.startsWith('api') || p.startsWith('.data')) throw Object.assign(new Error(), { code: 404 });
    let file = join(ROOT, p || 'index.html');
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const buf = await readFile(file);
    const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
    if (range) {
      const s = +range[1] || 0, e = range[2] ? +range[2] : buf.length - 1;
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${s}-${e}/${buf.length}`, 'accept-ranges': 'bytes', 'content-length': e - s + 1 });
      return res.end(buf.subarray(s, e + 1));
    }
    res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' });
    res.end(buf);
  } catch (e) {
    if (e.code === 'ERR_MODULE_NOT_FOUND') e.code = 404;
    if (!res.headersSent) res.writeHead(e.code === 404 || e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain' });
    res.end(e.code === 404 || e.code === 'ENOENT' ? 'not found' : 'error');
    if (e.code !== 404 && e.code !== 'ENOENT') console.error(e);
  }
}).listen(PORT, '127.0.0.1', () => console.log(`nxisi → http://127.0.0.1:${PORT}`));
