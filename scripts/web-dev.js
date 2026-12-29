#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const http = require('http');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const WEB_DIR = path.join(ROOT, 'web');
const BUNDLE = path.join(WEB_DIR, 'dist', 'bundle.js');
const METRO_CLI = path.join(ROOT, 'node_modules', 'metro', 'src', 'cli.js');

const args = process.argv.slice(2);
const noWatch = args.includes('--no-watch');
const portArg = args.find((a) => /^\d+$/.test(a));
const PORT = Number(portArg) || Number(process.env.PORT) || 8081;
const HOST = process.env.HOST || 'localhost';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

let building = false;
let queued = false;

function build(reason) {
  if (building) {
    queued = true;
    return;
  }
  building = true;
  const started = Date.now();
  if (reason) console.log(`\n[web-dev] ${reason} — rebuilding…`);

  const child = spawn(
    process.execPath,
    [
      METRO_CLI,
      'build',
      'web/entry.js',
      '--platform',
      'web',
      '--dev',
      '--out',
      path.relative(ROOT, BUNDLE),
      '--config',
      'metro.config.js',
    ],
    { cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'] },
  );

  let stderr = '';
  child.stderr.on('data', (d) => {
    stderr += d.toString();
  });

  child.on('close', (code) => {
    building = false;
    if (code === 0) {
      const kb = Math.round(fs.statSync(BUNDLE).size / 1024);
      console.log(
        `[web-dev] bundle ready (${kb} KB in ${((Date.now() - started) / 1000).toFixed(1)}s)`,
      );
    } else {
      console.error(`[web-dev] build failed (exit ${code}). Keeping the previous bundle.`);
      const tail = stderr.trim().split('\n').slice(-15).join('\n');
      if (tail) console.error(tail);
    }
    if (queued) {
      queued = false;
      build('pending changes');
    }
  });
}

function serve() {
  const server = http.createServer((req, res) => {
    let urlPath;
    try {
      urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (urlPath.includes('\0')) throw new URIError();
    } catch {
      res.writeHead(400).end('Bad Request');
      return;
    }
    const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
    const filePath = path.join(WEB_DIR, rel);

    if (!filePath.startsWith(WEB_DIR + path.sep) && filePath !== path.join(WEB_DIR, 'index.html')) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.readFile(filePath, (err, buf) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`404 ${rel}${err.code === 'ENOENT' ? ' (not found)' : ''}`);
        return;
      }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(buf);
    });
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n[web-dev] port ${PORT} is already in use.`);
      console.error(`         Try another port: npm run web -- ${PORT + 1}\n`);
      process.exit(1);
    }
    throw err;
  });

  server.listen(PORT, HOST, () => {
    console.log(`\n[web-dev] Outfita at http://${HOST}:${PORT}`);
  });
}

function watch() {
  let timer = null;
  const onChange = () => {
    clearTimeout(timer);
    timer = setTimeout(() => build('change detected'), 150);
  };
  fs.watch(path.join(ROOT, 'src'), { recursive: true }, onChange);
  fs.watch(WEB_DIR, { recursive: true }, (event, file) => {
    if (!file || !file.endsWith('.js') || file.includes('dist')) return;
    onChange();
  });
  console.log('[web-dev] watching src/ and web/');
}

build('initial build');
serve();
if (!noWatch) watch();
