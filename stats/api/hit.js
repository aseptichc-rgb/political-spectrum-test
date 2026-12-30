import { add, kstDay } from '../lib/store.js';

const ORIGIN = 'https://aseptichc-rgb.github.io';
const int = (v, n) => Number.isInteger(v) && v >= 0 && v < n;
const previous = new Set(['start', 'done', 'share', 'full', 'c-start', 'c-done', 'c-share']);
const passport = new Set(['c-visit', 'c-guess', 'c-start', 'c-done', 'c-full', 'c-share', 'c-save', 'c-paired']);
const channels = new Set(['direct', 'quiz', 'pair', 'relay', 'invite', 'card', 'clip', 'clip3', 'broken']);
const modes = new Set(['quiz', 'relay', 'result', 'reply', 'hidden']);

// Keep the new funnel separate from the earlier 16-question-only passport.
export function counterFields(body, inKorea, day = kstDay()) {
  if (!body || typeof body !== 'object') return null;
  const prefix = `day|${day}|`;
  if (body.v === 2) {
    if (!passport.has(body.e) || !channels.has(body.source)) return null;
    const event = body.e.slice(2);
    const field = prefix + 'p-' + event;
    const fields = [field];
    if (event === 'visit' && inKorea) fields.push(field + '-kr');
    if (['visit', 'start', 'done'].includes(event)) {
      fields.push(field + '-' + body.source);
      if (['quiz', 'pair', 'relay', 'invite', 'card'].includes(body.source)) fields.push(field + '-inv');
    }
    if (event === 'share') {
      if (!modes.has(body.mode)) return null;
      fields.push(field + '-' + body.mode);
    }
    return fields;
  }

  if (!previous.has(body.e)) return null;
  const fields = [prefix + body.e];
  if (body.inv === 1 && /^(c-)?(start|done)$/.test(body.e)) fields.push(prefix + body.e + '-inv');
  if (body.e === 'full') {
    if (!int(body.band, 5)) return null;
    fields.push(`full|${body.band}`);
  }
  if (body.e === 'done') {
    if (!int(body.band, 5) || !int(body.age, 7) || !int(body.gen, 4)) return null;
    fields.push(`band|${body.band}`, `age|${body.age}|${body.band}`, `gen|${body.gen}|${body.band}`);
  }
  return fields;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', ORIGIN);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (req.headers.origin !== ORIGIN) return res.status(403).end();
  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch {
    return res.status(400).end();
  }
  const fields = counterFields(body, req.headers['x-vercel-ip-country'] === 'KR');
  if (!fields) return res.status(400).end();
  try {
    await add(fields);
    res.status(204).end();
  } catch {
    res.status(503).end();
  }
}
