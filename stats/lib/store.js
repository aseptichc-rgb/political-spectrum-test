// Vercel Blob의 JSON 파일 하나에 숫자만 더한다. 개인별 기록·IP·답변은 저장하지 않는다.
// 무료 플랜은 쓰기가 월 2,000번이고 넘으면 30일간 막히므로, 잠깐 모아서 한 번에 쓰고
// 최근 30일 쓰기가 WRITE_CAP에 닿으면 새 집계를 멈춰 대시보드는 계속 볼 수 있게 한다.
import { get, put } from '@vercel/blob';
import { setTimeout as sleep } from 'node:timers/promises';

const FILE = 'counts-v1.json';
const WRITE_CAP = 1800;
const WAIT_MS = 1500;
const DAY = 864e5;

export const kstDay = (ago = 0) => new Date(Date.now() + 9 * 3600e3 - ago * DAY).toISOString().slice(0, 10);

async function load() {
  const r = await get(FILE, { access: 'private', useCache: false });
  if (!r) return { data: {}, etag: null };
  return { data: await new Response(r.stream).json(), etag: r.blob.etag };
}

export const readAll = async () => (await load()).data;

export function writesIn30Days(data) {
  let n = 0;
  for (let i = 0; i < 30; i++) n += data[`write|${kstDay(i)}`] || 0;
  return n;
}

let batch = null;

export function add(fields) {
  if (!batch) {
    const mine = { fields: [] };
    batch = mine;
    mine.done = sleep(WAIT_MS).then(() => {
      batch = null;
      return flush(mine.fields);
    });
  }
  batch.fields.push(...fields);
  return batch.done;
}

async function flush(fields) {
  let last;
  for (let i = 0; i < 8; i++) {
    const { data, etag } = await load();
    if (writesIn30Days(data) >= WRITE_CAP) throw new Error('monthly write cap reached');
    for (const f of [...fields, `write|${kstDay()}`]) data[f] = (data[f] || 0) + 1;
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
