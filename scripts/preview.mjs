import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', 'site');
const port = Number(process.env.PORT ?? 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
const stat = (file) => {
  try {
    return fs.statSync(file);
  } catch {
    return undefined;
  }
};
const realPath = (file) => {
  try {
    return fs.realpathSync(file);
  } catch {
    return undefined;
  }
};
const inside = (dir, file) => {
  const relative = path.relative(dir, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
};
const servable = (file) => {
  const real = realPath(file);
  return real && stat(real)?.isFile() && inside(realPath(root) ?? root, real) ? real : undefined;
};

http
  .createServer((req, res) => {
    let file;
    try {
      file = path.join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (!inside(root, file)) {
      res.writeHead(403).end();
      return;
    }
    if (stat(file)?.isDirectory()) file = path.join(file, 'index.html');
    const found = servable(file);
    const send = found ?? servable(path.join(root, '404.html'));
    if (!send) {
      res.writeHead(404).end();
      return;
    }
    const stream = fs.createReadStream(send);
    stream
      .on('open', () => {
        res.writeHead(found ? 200 : 404, { 'content-type': types[path.extname(send)] ?? 'application/octet-stream' });
        stream.pipe(res);
      })
      .on('error', () => (res.headersSent ? res.destroy() : res.writeHead(404).end()));
  })
  .listen(port, '127.0.0.1', () => console.log(`site/ is served at http://localhost:${port}/`));
