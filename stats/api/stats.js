import { createHash, timingSafeEqual } from 'node:crypto';
import { readAll } from '../lib/store.js';

const sha = (s) => createHash('sha256').update(s).digest();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const key = process.env.DASHBOARD_KEY;
  const given = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!key || !timingSafeEqual(sha(given), sha(key))) return res.status(401).json({ error: 'key' });
  try {
    res.status(200).json(await readAll());
  } catch (e) {
    console.error(e.message);
    res.status(503).json({ error: 'storage' });
  }
}
