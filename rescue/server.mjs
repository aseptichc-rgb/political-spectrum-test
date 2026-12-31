import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { extname } from 'node:path';
import api from './api/game.js';
import { renderIndex } from './lib/social.js';

const root = new URL('./public/', import.meta.url);
const types = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
};
export function createGameServer(handler = api) {
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
    );
    let path;
    try {
      path = new URL(req.url, 'http://localhost').pathname;
    } catch {
      return res.writeHead(400).end();
    }
    if (path === '/api/game') return handler(req, res);
    if (!['GET', 'HEAD'].includes(req.method)) return res.writeHead(405).end();
    if (path === '/') path = '/index.html';
    if (!/^\/(?:assets\/)?[A-Za-z0-9_-]+\.[a-z0-9]+$/.test(path) || !types[extname(path)])
      return res.writeHead(404).end();
    try {
      const data = readFileSync(new URL(path.slice(1), root));
      const type = types[extname(path)];
      res.setHeader('Content-Type', type + (type.startsWith('text/') ? '; charset=utf-8' : ''));
      res.setHeader('Cache-Control', 'no-cache');
      const body = path === '/index.html' ? renderIndex(data.toString('utf8')) : data;
      res.end(req.method === 'HEAD' ? null : body);
    } catch {
      res.writeHead(404).end();
    }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.chdir(fileURLToPath(new URL('.', import.meta.url)));
  if (existsSync('.env')) process.loadEnvFile('.env');
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 48127);
  const server = createGameServer();
  server.listen(port, host, () => console.log(`10초 수습왕 · http://${host}:${server.address().port}/`));
}
