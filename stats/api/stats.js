import { createHash, timingSafeEqual } from 'node:crypto';
import { readAll, writesIn30Days, usingRedis } from '../lib/store.js';

const sha = (s) => createHash('sha256').update(s).digest();

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).end();
  const key = process.env.DASHBOARD_KEY;
  const given = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!key || !timingSafeEqual(sha(given), sha(key))) return res.status(401).json({ error: 'key' });
  try {
    const data = await readAll();
    res.status(200).json({
      ...data, writes30: writesIn30Days(data), storage: usingRedis ? 'redis' : 'blob',
      includesBlob: Boolean(process.env.BLOB_READ_WRITE_TOKEN)
    });
  } catch (e) {
    console.error(e.message);
    res.status(503).json({ error: 'storage' });
  }
}
