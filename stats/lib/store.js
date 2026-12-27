// Upstash Redis REST. 해시 하나에 숫자만 더하고, 개인별 기록·IP·답변은 저장하지 않는다.
const HASH = 'pst:v1';
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function pipeline(commands) {
  if (!url || !token) throw new Error('storage is not connected');
  const r = await fetch(`${url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`storage ${r.status}`);
  const out = await r.json();
  const bad = out.find((x) => x.error);
  if (bad) throw new Error(bad.error);
  return out.map((x) => x.result);
}

export const add = (fields) => pipeline(fields.map((f) => ['HINCRBY', HASH, f, 1]));

export async function readAll() {
  const [flat] = await pipeline([['HGETALL', HASH]]);
  const o = {};
  for (let i = 0; i < flat.length; i += 2) o[flat[i]] = Number(flat[i + 1]);
  return o;
}
