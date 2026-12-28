import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT_DIR, 'frontend', 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json; charset=utf-8',
};

const CRAWLER_UA_RE =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|TelegramBot|Pinterest/i;

function proxyToPhp(req, res, targetPath, phpPort) {
  const headers = { ...req.headers };
  headers.host = `127.0.0.1:${phpPort}`;
  // Let Node HTTP handle framing cleanly between proxy and PHP built-in server
  delete headers.connection;

  const proxyReq = http.request(
    {
      hostname: '127.0.0.1',
      port: phpPort,
      path: targetPath,
      method: req.method,
      headers,
    },
    (proxyRes) => {
      const outHeaders = {};
      for (const [key, value] of Object.entries(proxyRes.headers)) {
        if (value === undefined) continue;
        const lower = key.toLowerCase();
        if (lower === 'connection' || lower === 'keep-alive' || lower === 'transfer-encoding') {
          continue;
        }
        outHeaders[key] = value;
      }
      res.writeHead(proxyRes.statusCode || 502, outHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', (err) => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    }
    res.end(JSON.stringify({ ok: false, error: `PHP proxy error: ${err.message}` }));
  });

  req.pipe(proxyReq);
}

function sendFile(res, filePath, method) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const stat = fs.statSync(filePath);
  res.writeHead(200, {
    'Content-Type': mime,
    'Content-Length': stat.size,
  });
  if (method === 'HEAD') {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
}

export function createE2eServer({
  webPort = Number(process.env.E2E_WEB_PORT || 14173),
  phpPort = Number(process.env.E2E_PHP_PORT || 18082),
  distDir = DIST_DIR,
} = {}) {
  const resolvedDist = path.resolve(distDir);

  const server = http.createServer((req, res) => {
    const rawUrl = req.url || '/';
    let parsedUrl;
    let pathname;
    try {
      parsedUrl = new URL(rawUrl, `http://127.0.0.1:${webPort}`);
      pathname = decodeURIComponent(parsedUrl.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    // 1. Proxy /api and /api/* and /sitemap.xml to PHP server
    if (
      pathname === '/api' ||
      pathname.startsWith('/api/') ||
      pathname === '/sitemap.xml'
    ) {
      proxyToPhp(req, res, parsedUrl.pathname + parsedUrl.search, phpPort);
      return;
    }

    // 2. Proxy social/crawler UA requests on /product/:slug to og-renderer.php
    const userAgent = String(req.headers['user-agent'] || '');
    const productMatch = pathname.match(/^\/product\/([^/]+)\/?$/);
    if (productMatch && CRAWLER_UA_RE.test(userAgent)) {
      const slug = encodeURIComponent(productMatch[1]);
      proxyToPhp(req, res, `/api/seo/og-renderer.php?slug=${slug}`, phpPort);
      return;
    }

    // 3. Static file lookup inside frontend/dist
    const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const candidate = path.resolve(resolvedDist, relPath);

    if (!candidate.startsWith(resolvedDist + path.sep) && candidate !== resolvedDist) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      sendFile(res, candidate, req.method || 'GET');
      return;
    }

    // 4. Real 404 for missing /assets/* or any missing extensioned file
    if (pathname.startsWith('/assets/') || path.posix.extname(pathname) !== '') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    // 5. SPA fallback for extensionless routes
    const indexPath = path.join(resolvedDist, 'index.html');
    if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) {
      sendFile(res, indexPath, req.method || 'GET');
      return;
    }

    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('frontend/dist/index.html not found.');
  });

  return server;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const webPort = Number(process.env.E2E_WEB_PORT || 14173);
  const phpPort = Number(process.env.E2E_PHP_PORT || 18082);
  const server = createE2eServer({ webPort, phpPort });

  server.listen(webPort, '127.0.0.1', () => {
    process.stdout.write(
      `E2E static+proxy server listening on http://127.0.0.1:${webPort} (PHP -> 127.0.0.1:${phpPort})\n`
    );
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
