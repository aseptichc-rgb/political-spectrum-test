import { add } from '../lib/store.js';

const ORIGIN = 'https://aseptichc-rgb.github.io';
const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin !== ORIGIN) return res.status(403).end();
  let b;
  try {
    b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).end();
  }
  if (!b || !['start', 'done', 'share'].includes(b.e)) return res.status(400).end();
  const fields = [`day|${today()}|${b.e}`];
  if (b.e === 'done') {
    if (!int(b.band, 5) || !int(b.age, 7) || !int(b.gen, 4)) return res.status(400).end();
    // 연령대와 성별을 서로 엮지 않고 따로 더한다.
    fields.push(`band|${b.band}`, `age|${b.age}|${b.band}`, `gen|${b.gen}|${b.band}`);
  }
  try {
    await add(fields);
    res.status(204).end();
  } catch (e) {
    console.error(e.message);
    res.status(503).end();
  }
}
