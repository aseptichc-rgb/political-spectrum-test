// Run with Node 22.15+ from the repository root. No network or credentials.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';

let blob = {'day|2026-12-02|start': 3};
let writes = 0;
const redis = {};
let unavailable = false;
let objectResult = false;
globalThis.mockGet = async () => ({stream: JSON.stringify(blob), blob: {etag: 'example'}});
globalThis.mockPut = async (_path, data, options) => {
  assert.equal(options.ifMatch, 'example');
  blob = JSON.parse(data);
  writes++;
};
registerHooks({
  resolve(id, context, next) {
    if (id === '@vercel/blob') {
      const mock = 'export const get = globalThis.mockGet, put = globalThis.mockPut;';
      return {url:'data:text/javascript,' + encodeURIComponent(mock), shortCircuit:true};
    }
    return next(id, context);
  }
});

process.env.UPSTASH_REDIS_REST_URL = 'https://counters.test';
process.env.UPSTASH_REDIS_REST_TOKEN = 'example';
process.env.BLOB_READ_WRITE_TOKEN = 'example';
process.env.DASHBOARD_KEY = 'mock';
globalThis.fetch = async (url, options) => {
  assert.equal(url.toString(), 'https://counters.test/multi-exec');
  if (unavailable) return Response.json({error:'busy'}, {status:503});
  const commands = JSON.parse(options.body);
  return Response.json(commands.map(([name, key, field, n]) => {
    assert.equal(key, 'passport:daily:v1');
    if (name === 'HINCRBY') {
      redis[field] = (redis[field] || 0) + n;
      return {result:redis[field]};
    }
    assert.equal(name, 'HGETALL');
    return {result:objectResult ? redis : Object.entries(redis).flat().map(String)};
  }));
};

const {counterFields, default:hit} = await import('../stats/api/hit.js');
const {default:stats} = await import('../stats/api/stats.js');
const day = '2026-12-30';
const dated = (...events) => events.map(e => `day|${day}|${e}`);
const body = {v:2, e:'c-visit', source:'quiz'};
assert.deepEqual(counterFields(body, true, day), dated('p-visit','p-visit-kr','p-visit-quiz','p-visit-inv'));
for (const source of ['clip','clip3','direct','broken']) {
  assert.deepEqual(counterFields({...body, source}, false, day), dated('p-visit', 'p-visit-' + source));
}
assert.deepEqual(counterFields({...body, source:'relay'}, false, day), dated('p-visit','p-visit-relay','p-visit-inv'));
assert.deepEqual(counterFields({...body, e:'c-share', mode:'relay'}, true, day), dated('p-share','p-share-relay'));
assert.deepEqual(counterFields({e:'c-done',inv:1}, false, day), dated('c-done','c-done-inv'));
assert.deepEqual(counterFields({e:'done',age:2,band:3,gen:0}, false, day),
  [...dated('done'), 'band|3','age|2|3','gen|0|3']);
for (const input of [null, {}, [], {e:'c-visit'}, {...body,source:'fake'}, {e:'done',gen:7},
                     {...body,e:'c-share',mode:'custom'}, {...body,e:'c-other'}]) {
  assert.equal(counterFields(input, false, day), null);
}

async function invoke(action, params) {
  const res = {
    setHeader() {}, status(code) { this.code = code; return this; },
    end() {}, json(data) { this.data = data; }
  };
  await action(params, res);
  return res;
}
const headers = {origin:'https://aseptichc-rgb.github.io', 'x-vercel-ip-country':'KR'};
const call = (event, params = {}) => invoke(hit, {method:'POST', headers, body:JSON.stringify(event), ...params});
const dashboard = () => invoke(stats, {method:'GET', headers:{authorization:'Bearer mock'}});
assert.equal((await call(body, {headers:{}})).code, 403);
assert.equal((await call(body, {method:'GET'})).code, 405);
assert.equal((await call(body, {body:'???'})).code, 400);
const replies = await Promise.all(Array.from({length:10000}, (_,i) => call(i%2 ? body : {...body, e:'c-done'})));
assert(replies.every(r => r.code === 204));
assert.equal(Object.values(redis).reduce((a,b) => a + b, 0), 35000);
assert(Object.keys(redis).every(k => /^day\|\d{4}-\d\d-\d\d\|p-(visit|done)(-kr|-quiz|-inv)?$/.test(k)));
assert.equal((await invoke(stats, {method:'GET', headers:{}})).code, 401);
const {code, data} = await dashboard();
assert.equal(code, 200);
assert.equal(data.storage, 'redis');
assert.equal(data.includesBlob, true);
assert.equal(data['day|2026-12-02|start'], 3);
objectResult = true;
assert.deepEqual((await dashboard()).data, data);
unavailable = true;
assert.equal((await call(body)).code, 503);

delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
const old = await import('../stats/lib/store.js?blob');
assert(!old.usingRedis);
await Promise.all(Array.from({length:3000}, () => old.add(['day|2026-12-02|start'])));
assert.equal(writes, 1);
assert.equal(blob['day|2026-12-02|start'], 3003);
blob['write|' + old.kstDay()] = 1800;
await assert.rejects(() => old.add(['x']), /cap/);
assert.equal(writes, 1);
console.log('Mock counters: 10,000 handler calls, 3,000 Blob increments, limits and legacy totals OK.');
