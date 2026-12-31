import test from 'node:test';
import assert from 'node:assert/strict';
import { serve } from './fixture.mjs';
import { renderIndex } from '../lib/social.js';
import { readFileSync } from 'node:fs';

test('the two social preview URLs are fixed at build time without exposing players or secrets', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const built = renderIndex(html, { PUBLIC_ORIGIN: 'https://game.example.org/', GEMINI_API_KEY: 'fake-key' });
  assert.equal(built.split('https://game.example.org/assets/challenge.png').length - 1, 2);
  assert.equal(built.includes('fake-key'), false);
  assert.equal(renderIndex(html, { VERCEL_URL: 'game.example.org' }), built);
  assert.throws(() => renderIndex(html, { PUBLIC_ORIGIN: 'https://example.org/?duel=1234' }));
  assert.throws(() => renderIndex(html, { PUBLIC_ORIGIN: 'data:text/html,hello' }));
});

test('only public assets are served, the credentials and the database are outside of the web root', async t => {
  const { base } = await serve(t);
  for (const path of ['/', '/app.js', '/assets/cast.webp', '/assets/body.woff2', '/style.css']) {
    const res = await fetch(base + path);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    await res.arrayBuffer();
  }
  for (const path of [
    '/.env',
    '/.data/game.db',
    '/api/game.js',
    '/lib/store.js',
    '/package.json',
    '/server.mjs',
  ]) {
    assert.equal((await fetch(base + path)).status, 404);
  }
});

test('HTTP API rejects invalid requests before charging the model', async t => {
  const { base, calls } = await serve(t);
  const call = async (method, body, headers = {}) => {
    const r = await fetch(base + '/api/game', {
      method,
      body,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
    return [r.status, (await r.json()).error];
  };
  assert.deepEqual(await call('POST', '{}'), [403, 'COOKIE_REQUIRED']);
  assert.deepEqual(await call('DELETE'), [405, 'METHOD']);
  assert.deepEqual(await call('POST', '{}', { 'Content-Type': 'text/plain' }), [415, 'JSON_REQUIRED']);
  assert.deepEqual(await call('POST', '{}', { Origin: 'https://unrelated.invalid' }), [403, 'ORIGIN']);
  assert.deepEqual(await call('POST', '[]'), [400, 'BAD_JSON']);
  assert.deepEqual(await call('POST', 'hello'), [400, 'BAD_JSON']);
  assert.deepEqual(await call('POST', 'x'.repeat(4097)), [413, 'TOO_LARGE']);
  assert.deepEqual(calls, []);
});

test('separate anonymous browsers see public answers and cannot change someone else’s round', async t => {
  const { base, db } = await serve(t);
  const api = base + '/api/game';
  const browser = async () => {
    const init = await fetch(api + '?action=info');
    assert.equal(init.status, 200);
    const set = init.headers.get('set-cookie');
    assert.match(set, /HttpOnly; SameSite=Lax/);
    assert.match(init.headers.get('cache-control'), /no-store/);
    const info = await init.json();
    assert.deepEqual(Object.keys(info).sort(), ['durationMs', 'enabled', 'maxChars', 'minLikes', 'topics']);
    const cookie = set.split(';')[0];
    return {
      cookie,
      send: async data => {
        const res = await fetch(api, {
          method: 'POST',
          headers: { cookie, 'Content-Type': 'application/json', origin: base },
          body: JSON.stringify(data),
        });
        return res.json();
      },
      feed: async () => (await (await fetch(api + '?action=posts', { headers: { cookie } })).json()).posts,
    };
  };
  const a = await browser(),
    b = await browser();
  assert.notEqual(a.cookie, b.cookie);
  const { id } = await a.send({ action: 'start', scene: 'boss' });
  const row = await db.one('SELECT author FROM rounds WHERE id=?', id);
  assert.notEqual(row.author, a.cookie.split('=')[1]);
  const input = { action: 'answer', id, answer: '테스트', elapsed: 7000, auto: false };
  assert.deepEqual(await b.send(input), { error: 'NOT_FOUND' });
  assert.equal((await a.send(input)).grade.total, 85);
  assert.deepEqual(await b.feed(), []);
  assert.deepEqual(await a.send({ action: 'publish', id }), { published: true });
  assert.equal((await b.feed())[0].mine, false);
  assert.deepEqual(await b.send({ action: 'vote', id, liked: true }), { likes: 1, liked: true, hall: false });
  assert.equal((await a.feed())[0].likes, 1);
  assert.deepEqual(await b.send({ action: 'remove', id }), { error: 'NOT_FOUND' });
  assert.deepEqual(await a.send({ action: 'remove', id }), { removed: true });
  assert.deepEqual(await b.feed(), []);
});
