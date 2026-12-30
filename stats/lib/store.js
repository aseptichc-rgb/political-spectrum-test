// 요청은 인스턴스별로 모은다. 저장하는 값은 일자 및 분류별 합계뿐이다.
import { get, put } from '@vercel/blob';
import { setTimeout as sleep } from 'node:timers/promises';

const FILE = 'counts-v1.json';
const WRITE_CAP = 1800;
const WAIT_MS = 1500;
const DAY = 864e5;
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const COUNTERS = 'passport:daily:v1';
export const usingRedis = Boolean(REDIS_URL && REDIS_TOKEN);

async function redis(commands) {
  const response = await fetch(new URL('/multi-exec', REDIS_URL), {
    method: 'POST',
    headers: {Authorization: 'Bearer ' + REDIS_TOKEN, 'Content-Type': 'application/json'},
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4500),
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Counters unavailable');
  const values = await response.json();
  if (!Array.isArray(values) || values.length !== commands.length ||
      values.some(item => item.error || item.result == null)) throw new Error('Counter transaction failed');
  return values.map(item => item.result);
}

export const kstDay = (ago = 0) => new Date(Date.now() + 9 * 3600e3 - ago * DAY).toISOString().slice(0, 10);

async function load() {
  const r = await get(FILE, { access: 'private', useCache: false });
  if (!r) return { data: {}, etag: null };
  return { data: await new Response(r.stream).json(), etag: r.blob.etag };
}

export async function readAll() {
  if (!usingRedis) return (await load()).data;
  // 이전 Blob의 숫자는 그대로 두고, 전환 후 증가분을 읽을 때만 합친다.
  const [history, [values]] = await Promise.all([
    process.env.BLOB_READ_WRITE_TOKEN ? load() : {data: {}},
    redis([['HGETALL', COUNTERS]]),
  ]);
  const data = history.data;
  const fields = Array.isArray(values) ? values : Object.entries(values).flat();
  for (let i = 0; i < fields.length; i += 2) {
    const field = fields[i];
    const increment = Number(fields[i + 1]);
    if (!Number.isSafeInteger(increment) || increment < 0) throw new Error('Invalid counter');
    data[field] = (data[field] || 0) + increment;
  }
  return data;
}

export function writesIn30Days(data) {
  let n = 0;
  for (let i = 0; i < 30; i++) n += data[`write|${kstDay(i)}`] || 0;
  return n;
}

let batch = null;

export function add(fields) {
  if (!batch) {
    const mine = { fields: new Map() };
    batch = mine;
    mine.done = sleep(usingRedis ? 200 : WAIT_MS).then(() => {
      batch = null;
      return flush(mine.fields);
    });
  }
  const counts = batch.fields;
  for (const field of fields) counts.set(field, (counts.get(field) || 0) + 1);
  return batch.done;
}

async function flush(fields) {
  if (usingRedis) {
    // HINCRBY는 인스턴스가 여러 개여도 서로의 숫자를 덮어쓰지 않는다.
    // 이미 반영된 쓰기를 중복시키지 않도록 불확실한 응답은 자동 재시도하지 않는다.
    await redis([...fields].map(([field, count]) => ['HINCRBY', COUNTERS, field, count]));
    return;
  }
  let last;
  for (let i = 0; i < 8; i++) {
    const { data, etag } = await load();
    if (writesIn30Days(data) >= WRITE_CAP) throw new Error('monthly write cap reached');
    const write = `write|${kstDay()}`;
    data[write] = (data[write] || 0) + 1;
    for (const [field, count] of fields) data[field] = (data[field] || 0) + count;
    try {
      // 읽은 뒤 다른 요청이 먼저 썼다면 실패하고, 새 값을 읽어 다시 더한다.
      await put(FILE, JSON.stringify(data), {
        access: 'private',
        contentType: 'application/json',
        ...(etag ? { allowOverwrite: true, ifMatch: etag } : { allowOverwrite: false }),
      });
      return;
    } catch (e) {
      last = e;
      await sleep(100 + Math.random() * 300 * (i + 1));
    }
  }
  throw last;
}
