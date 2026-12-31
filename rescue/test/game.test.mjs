import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAnswer } from '../lib/game.js';
import { countChars, scenes } from '../lib/scenes.js';
import { JudgeError } from '../lib/judge.js';
import { dbConfig, pageSize } from '../lib/store.js';
import { setup, sample } from './fixture.mjs';

test('only complete hosted credentials are accepted on serverless hosts', () => {
  assert.throws(() => dbConfig({ VERCEL: '1' }));
  assert.throws(() => dbConfig({ TURSO_DATABASE_URL: 'libsql://dummy.invalid' }));
  assert.throws(() => dbConfig({ TURSO_DATABASE_URL: 'file:temp.db', TURSO_AUTH_TOKEN: 'fake' }));
  assert.deepEqual(dbConfig({ TURSO_DATABASE_URL: 'libsql://dummy.invalid', TURSO_AUTH_TOKEN: 'fake' }), {
    url: 'libsql://dummy.invalid',
    authToken: 'fake',
  });
});

test('one complete Korean line, grapheme limits, empty and private inputs', () => {
  assert.equal(checkAnswer('  가!  '), '가!');
  assert.equal(countChars('가👩‍💻👍🏽🇰🇷'), 4);
  assert.equal(checkAnswer('ㅋ'.repeat(24)), 'ㅋ'.repeat(24));
  for (const input of [
    null,
    [],
    1,
    'ㅋ'.repeat(25),
    'a\nb',
    '\u202e톡',
    '   ',
    '\u200b',
    '\u200d',
    '\u0000',
  ]) {
    assert.throws(() => checkAnswer(input), { code: 'BAD_ANSWER' });
  }
  for (const input of [
    '010-1234-5678',
    '０１０ １２３４ ５６７８',
    'a@example.org',
    'https://example.org',
    'www.example.org',
  ]) {
    assert.throws(() => checkAnswer(input), { code: 'PRIVATE' });
  }
});

test('a model is required to start. reading the community still works', async t => {
  const { call, start, calls } = await setup(t, { configured: false });
  assert.equal((await call('a', 'info')).enabled, false);
  await assert.rejects(start(), { code: 'JUDGE_CONFIG' });
  assert.deepEqual((await call('a', 'posts')).posts, []);
  assert.equal(calls.length, 0);
});

test('round is owned, answer is private, client-provided grade is ignored', async t => {
  const { call, start, submit, calls } = await setup(t);
  const info = await call('a', 'info');
  assert.equal(new Set(info.topics.map(s => s.id)).size, scenes.length);
  assert.equal(info.durationMs, 10000);
  assert.equal(info.maxChars, 24);
  await assert.rejects(start('a', 'made-up'), { code: 'BAD_SCENE' });
  const id = await start();
  await assert.rejects(submit('b', id), { code: 'NOT_FOUND' });
  await assert.rejects(call('a', 'publish', { id }), { code: 'CANNOT_PUBLISH' });
  await assert.rejects(submit('a', id, ' ', { auto: true }), { code: 'BAD_ANSWER' });
  assert.deepEqual(calls, []);
  const result = await submit('a', id, '인적으로 존경해요.', {
    grade: { total: 100 },
    likes: 99,
    auto: true,
  });
  assert.equal(result.grade.total, sample.total);
  assert.equal(result.elapsed, 10000);
  assert.equal(result.published, false);
  assert.deepEqual(await submit('a', id, 'changed'), result);
  assert.deepEqual(calls, [['boss', '인적으로 존경해요.']]);
  for (const order of ['mine', 'new', 'popular', 'hall']) {
    assert.deepEqual((await call('a', 'posts', { order })).posts, []);
  }
  await assert.rejects(call('b', 'vote', { id, liked: true }), { code: 'NOT_FOUND' });
  await assert.rejects(call('b', 'publish', { id }), { code: 'NOT_FOUND' });
  await call('a', 'publish', { id });
  await call('a', 'publish', { id });
  const [post] = (await call('b', 'posts')).posts;
  assert.equal(post.mine, false);
  assert.equal(post.likes, 0);
  assert.equal(post.grade.total, sample.total);
  assert.equal(post.grade.model, undefined);
  assert.equal(post.author, undefined);
  assert.equal(post.elapsed, undefined);
  assert.equal((await call('a', 'posts', { order: 'mine' })).posts[0].mine, true);
  await assert.rejects(call('b', 'remove', { id }), { code: 'NOT_FOUND' });
  await assert.rejects(call('a', 'vote', { id, liked: true }), { code: 'SELF_VOTE' });
});

test('like threshold moves in both directions, withdrawal and double clicks are idempotent', async t => {
  const { call, publish, db } = await setup(t);
  const id = await publish();
  const hall = async () => (await call('d', 'posts', { order: 'hall' })).posts;
  const vote = (actor, liked = true) => call(actor, 'vote', { id, liked });
  await Promise.all(Array.from({ length: 8 }, () => vote('b')));
  await vote('c');
  assert.equal((await hall()).length, 0);
  assert.deepEqual(await vote('d'), { likes: 3, liked: true, hall: true });
  assert.equal((await hall())[0].liked, true);
  assert.equal((await hall())[0].likes, 3);
  await vote('d', false);
  assert.deepEqual(await vote('d', false), { likes: 2, liked: false, hall: false });
  assert.equal((await hall()).length, 0);
  await Promise.all(['e', 'f', 'g', 'h'].map(user => vote(user)));
  assert.equal((await hall())[0].likes, 6);
  await call('a', 'remove', { id });
  assert.equal((await hall()).length, 0);
  assert.equal((await db.one('SELECT count(*) AS n FROM votes')).n, 0);
});

test('reports hide for the reporter immediately, three hide globally, restoration and removal work', async t => {
  const { call, publish, db } = await setup(t);
  const id = await publish();
  const count = async (actor, order = 'new') => (await call(actor, 'posts', { order })).posts.length;
  for (const a of ['a', 'b', 'b', 'c']) await call(a, 'report', { id });
  assert.equal(await count('b'), 0);
  assert.equal(await count('d'), 1);
  assert.equal((await db.flagged())[0].reports, 2);
  await call('d', 'report', { id });
  assert.equal(await count('e'), 0);
  assert.equal(await count('a', 'mine'), 1);
  await assert.rejects(call('a', 'publish', { id }), { code: 'CANNOT_PUBLISH' });
  await assert.rejects(call('e', 'vote', { id, liked: true }), { code: 'NOT_FOUND' });
  await db.moderate(id, 'restore');
  assert.equal(await count('b'), 1);
  assert.deepEqual(await db.flagged(), []);
  await call('e', 'report', { id });
  await db.moderate(id, 'delete');
  assert.equal(await count('a', 'mine'), 0);
  assert.deepEqual(await db.flagged(), []);
});

test('cursor pagination across identical timestamps, sorting, scene filters and duplicate rejection', async t => {
  const { call, publish, start, submit } = await setup(t, { minLikes: 1 });
  const ids = [];
  for (let i = 0; i < pageSize + 5; i++) {
    ids.push(await publish('a', '답변 ' + i, i % 2 ? 'boss' : 'price'));
  }
  const id = await start('a', 'price');
  await submit('a', id, '답변 0');
  await assert.rejects(call('a', 'publish', { id }), { code: 'DUPLICATE' });
  await call('b', 'vote', { id: ids[2], liked: true });
  await call('b', 'vote', { id: ids[7], liked: true });
  await call('c', 'vote', { id: ids[7], liked: true });
  for (const order of ['new', 'mine', 'popular']) {
    const first = await call('a', 'posts', { order });
    assert.equal(first.posts.length, pageSize);
    const last = await call('a', 'posts', { order, cursor: first.next });
    assert.equal(last.next, null);
    assert.deepEqual([...first.posts, ...last.posts].map(p => p.id).sort(), [...ids].sort());
    if (order === 'popular') assert.equal(first.posts[0].id, ids[7]);
  }
  const ranked = (await call('d', 'posts', { order: 'hall', scene: 'boss' })).posts;
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].likes, 2);
  for (const [body, code] of [
    [{ scene: 'bogus' }, 'BAD_FILTER'],
    [{ order: 'x' }, 'BAD_FILTER'],
    [{ cursor: 'x.y.z' }, 'BAD_CURSOR'],
  ]) {
    await assert.rejects(call('a', 'posts', body), { code });
  }
});

test('deadline enforced on server, no second charge for simultaneous clicks', async t => {
  const { call, submit, advance, start, calls } = await setup(t);
  const expired = await start();
  advance(13501);
  await assert.rejects(submit('a', expired), { code: 'EXPIRED' });
  const id = await start();
  advance(11000);
  await assert.rejects(submit('a', id, '앗', { elapsed: '5' }), { code: 'BAD_TIME' });
  const results = await Promise.allSettled([submit('a', id), submit('a', id)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length >= 1, true);
  assert.equal(calls.length, 1);
  const saved = await submit('a', id);
  assert.equal(saved.elapsed, 7500);
  assert.equal(calls.length, 1);
  await assert.rejects(call('a', 'answer', { id: 'invalid' }), { code: 'BAD_ID' });
});

test('retry freezes original text and time, never manufactures a score', async t => {
  let attempts = 0;
  const { submit, advance, start } = await setup(t, {
    judge: async () => {
      if (++attempts === 1) throw new JudgeError('JUDGE_TIMEOUT');
      return sample;
    },
  });
  const id = await start();
  await assert.rejects(submit('a', id, '원래 답변'), { code: 'JUDGE_TIMEOUT' });
  advance(21000);
  await assert.rejects(submit('a', id, '고친 답변'), { code: 'FROZEN' });
  const r = await submit('a', id, '원래 답변', { elapsed: 8000, auto: true });
  assert.equal(attempts, 2);
  assert.equal(r.elapsed, 5000);
  assert.equal(r.auto, false);
});

test('unsafe output cannot be published and provider blocks never reach the feed', async t => {
  const { start, call, submit } = await setup(t, {
    judge: async (_, answer) => {
      if (answer === '제한') throw new JudgeError('JUDGE_BLOCKED');
      if (answer === '위험') return { ...sample, reason: '010-1234-5678' };
      return { ...sample, safe: false };
    },
  });
  const id = await start();
  assert.equal((await submit('a', id)).safe, false);
  await assert.rejects(call('a', 'publish', { id }), { code: 'CANNOT_PUBLISH' });
  for (const answer of ['제한', '위험']) {
    const blocked = await start();
    await assert.rejects(submit('a', blocked, answer), { code: 'JUDGE_BLOCKED' });
    await assert.rejects(submit('a', blocked, '또'), { code: 'JUDGE_BLOCKED' });
  }
  assert.deepEqual((await call('b', 'posts')).posts, []);
});

test('budget applies to all browsers, unfinished and private rounds expire', async t => {
  const { calls, start, call, db, submit, publish, advance } = await setup(t, { budget: 2 });
  const live = await publish();
  const id = await start('b');
  await submit('b', id);
  const third = await start('c');
  await assert.rejects(submit('c', third), { code: 'DAILY_LIMIT' });
  assert.equal(calls.length, 2);
  advance(86400001);
  await start('a');
  assert.equal(await db.owned(id, 'b'), undefined);
  assert.equal(await db.owned(third, 'c'), undefined);
  assert.equal((await call('b', 'posts')).posts[0].id, live);
  await submit('a', await start('a'));
  assert.equal(calls.length, 3);
});

test('duels hide the answer until the challenger completes the same scene and respect deletion and reports', async t => {
  const { call, start, submit } = await setup(t);
  const id = await start();
  await submit('a', id, '원래 답변');
  await assert.rejects(call('b', 'duel', { id }), { code: 'NOT_FOUND' });
  await call('a', 'publish', { id });
  assert.deepEqual(await call('b', 'duel', { id }), { id, scene: 'boss', score: sample.total });
  const other = await start('b', 'price');
  await submit('b', other);
  await assert.rejects(call('b', 'duel', { id, round: other }), { code: 'NO_MATCH' });
  const round = await start('b');
  await assert.rejects(call('b', 'duel', { id, round }), { code: 'NO_MATCH' });
  await submit('b', round, '도전 답변');
  await assert.rejects(call('c', 'duel', { id, round }), { code: 'NO_MATCH' });
  assert.equal((await call('b', 'duel', { id, round })).answer, '원래 답변');
  await call('b', 'report', { id });
  await assert.rejects(call('b', 'duel', { id, round }), { code: 'NOT_FOUND' });
  await call('a', 'remove', { id });
  await assert.rejects(call('c', 'duel', { id }), { code: 'NOT_FOUND' });
});
