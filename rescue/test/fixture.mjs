import { makeGame } from '../lib/game.js';
import { openStore } from '../lib/store.js';
import { handler } from '../api/game.js';
import { createGameServer } from '../server.mjs';

export const sample = {
  rescue: 36,
  wit: 28,
  voice: 21,
  total: 85,
  reason: '끊긴 문장을 자연스럽게 이어 분위기를 바꿨어요.',
  comeback: '개인적으로 말고 전체적으로 존경해 줘요.',
  safe: true,
  model: 'test-only',
  rubric: 'test',
};

export async function setup(t, options = {}) {
  const db = await openStore({ url: 'file::memory:' });
  t.after(() => db.close());
  let now = 1800000000000;
  const calls = [];
  const run = makeGame(db, {
    configured: true,
    clock: () => now,
    budget: 300,
    minLikes: 3,
    judge: async (scene, text) => {
      calls.push([scene.id, text]);
      return sample;
    },
    ...options,
  });
  const call = (actor, action, data = {}) =>
    run({
      actor,
      network: 'group',
      method: ['info', 'posts', 'duel'].includes(action) ? 'GET' : 'POST',
      body: { action, ...data },
    });
  const start = async (actor = 'a', scene = 'boss') => (await call(actor, 'start', { scene })).id;
  async function submit(actor, id, answer = '인적으로 존경합니다.', extra = {}) {
    return call(actor, 'answer', { id, answer, elapsed: 5000, auto: false, ...extra });
  }
  async function publish(actor = 'a', answer, scene = 'boss') {
    const id = await start(actor, scene);
    await submit(actor, id, answer);
    await call(actor, 'publish', { id });
    return id;
  }
  return {
    run,
    db,
    calls,
    call,
    start,
    submit,
    publish,
    advance: ms => {
      now += ms;
    },
  };
}

export async function serve(t, options = {}) {
  const state = await setup(t, { clock: Date.now, ...options });
  const server = createGameServer(handler(async () => state.run));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return { ...state, base };
}
