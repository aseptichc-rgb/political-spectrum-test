import { createHash, randomBytes } from 'node:crypto';
import { openStore } from '../lib/store.js';
import { GameError, makeGame } from '../lib/game.js';

const digest = value => createHash('sha256').update(value).digest('hex');
const bad = (status, code) => {
  throw new GameError(status, code);
};
function identity(req, res) {
  let key = (req.headers.cookie || '').match(/(?:^|;\s*)rescue_device=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!key) {
    if (req.method !== 'GET') bad(403, 'COOKIE_REQUIRED');
    key = randomBytes(32).toString('hex');
    const secure =
      process.env.VERCEL || req.socket?.encrypted || req.headers['x-forwarded-proto'] === 'https';
    res.setHeader(
      'Set-Cookie',
      `rescue_device=${key}; Path=/; Max-Age=7776000; HttpOnly; SameSite=Lax${secure ? '; Secure' : ''}`
    );
  }
  return digest('browser/' + key);
}
async function parse(req) {
  if (req.method === 'GET') return Object.fromEntries(new URL(req.url, 'http://local/').searchParams);
  if (req.method !== 'POST') bad(405, 'METHOD');
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) bad(415, 'JSON_REQUIRED');
  if (Number(req.headers['content-length']) > 4096) bad(413, 'TOO_LARGE');
  let value = req.body;
  if (value == null) {
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 4096) bad(413, 'TOO_LARGE');
      chunks.push(chunk);
    }
    value = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.isBuffer(value)) value = value.toString('utf8');
  if (typeof value === 'string')
    try {
      value = JSON.parse(value);
    } catch {
      bad(400, 'BAD_JSON');
    }
  if (!value || typeof value !== 'object' || Array.isArray(value)) bad(400, 'BAD_JSON');
  return value;
}
let backend;
async function production() {
  if (!backend)
    backend = openStore()
      .then(db => makeGame(db))
      .catch(e => {
        backend = null;
        throw e;
      });
  return backend;
}
export function handler(load = production) {
  return async (req, res) => {
    const send = (code, data) => {
      res.statusCode = code;
      res.end(JSON.stringify(data));
    };
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      const origin = req.headers.origin;
      if (req.headers['sec-fetch-site'] === 'cross-site') bad(403, 'ORIGIN');
      if (origin) {
        let u;
        try {
          u = new URL(origin);
        } catch {
          bad(403, 'ORIGIN');
        }
        if (!['http:', 'https:'].includes(u.protocol) || u.host !== req.headers.host) bad(403, 'ORIGIN');
      }
      const body = await parse(req);
      const actor = identity(req, res);
      const address =
        (process.env.VERCEL && req.headers['x-real-ip']) || req.socket?.remoteAddress || 'unknown';
      const network = digest('quota/' + Math.floor(Date.now() / 86400000) + '/' + address);
      const run = await load();
      send(200, await run({ actor, network, body, method: req.method }));
    } catch (e) {
      if (e instanceof GameError) return send(e.status, { error: e.code });
      // Do not log messages, cookies, credentials or database connection details.
      console.error('rescue service failure', e.name);
      send(503, { error: 'SERVICE_UNAVAILABLE' });
    }
  };
}
export default handler();
