import { byId, publicTopics, countChars, durationMs, maxChars } from './scenes.js';
import { judge as liveJudge, JudgeError } from './judge.js';

export class GameError extends Error {
  constructor(status, code) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
const reject = (status, code) => {
  throw new GameError(status, code);
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const maxDelay = 3500; // response animation + browser scheduling + round trip
const day = 86_400_000;
const validId = s => typeof s === 'string' && uuid.test(s);
function readCursor(raw) {
  if (!raw) return null;
  const [n, t, id, ...rest] = String(raw).split('.');
  if (rest.length || !validId(id) || !/^\d{1,10}$/.test(n) || !/^\d{1,14}$/.test(t))
    reject(400, 'BAD_CURSOR');
  return { likes: Number(n), time: Number(t), id };
}
function positive(number, fallback) {
  const n = Number(number);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}
function privateText(text) {
  const flat = text.normalize('NFKC');
  return /(https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[\s().-]*){9,})/iu.test(flat);
}
export function checkAnswer(input) {
  if (typeof input !== 'string' || input.length > 170) reject(400, 'BAD_ANSWER');
  const answer = input.normalize('NFC').trim();
  if (
    !answer.replace(/[\s\p{Cf}]/gu, '') ||
    countChars(answer) > maxChars ||
    /[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/u.test(answer)
  )
    reject(400, 'BAD_ANSWER');
  if (privateText(answer)) reject(400, 'PRIVATE');
  return answer;
}
function personal(row) {
  return {
    id: row.id,
    answer: row.answer,
    elapsed: row.elapsed,
    auto: Boolean(row.auto),
    grade: JSON.parse(row.grade),
    published: Boolean(row.published),
    safe: Boolean(row.safe),
  };
}
function display(row) {
  const { rescue, wit, voice, total, comeback, reason } = JSON.parse(row.grade);
  return {
    id: row.id,
    scene: byId.get(row.scene),
    answer: row.answer,
    grade: { rescue, wit, voice, total, comeback, reason },
    published: row.published,
    likes: row.likes,
    liked: Boolean(row.liked),
    mine: Boolean(row.mine),
    hidden: Boolean(row.hidden),
  };
}
export function makeGame(db, options = {}) {
  const grade = options.judge ?? liveJudge;
  const clock = options.clock ?? Date.now;
  const enabled = options.configured ?? Boolean(process.env.GEMINI_API_KEY);
  const minLikes = positive(options.minLikes ?? process.env.HALL_MIN_VOTES, 3);
  const budget = positive(options.budget ?? process.env.MAX_GRADES_PER_DAY, 300);
  const quota = async (scope, max, ttl, now) => {
    if (!(await db.allow(scope, max, ttl, now))) reject(429, 'TOO_MANY');
  };
  async function submit(actor, network, data, now) {
    if (!enabled) reject(503, 'JUDGE_CONFIG');
    const row = await db.owned(data.id, actor);
    if (!row) reject(404, 'NOT_FOUND');
    if (row.state === 'done') return personal(row);
    if (row.state === 'blocked') reject(422, 'JUDGE_BLOCKED');
    const answer = checkAnswer(data.answer);
    if (row.answer != null && row.answer !== answer) reject(409, 'FROZEN');
    if (row.state === 'grading' && now - row.started < 30000) reject(409, 'GRADING');
    if (row.state === 'ready' && now - row.opened > durationMs + maxDelay) reject(410, 'EXPIRED');
    if (row.attempts >= 3) reject(409, 'ATTEMPTS');
    if (!Number.isFinite(data.elapsed) || typeof data.auto !== 'boolean') reject(400, 'BAD_TIME');
    const floor = Math.min(durationMs, Math.max(0, now - row.opened - maxDelay));
    const elapsed = data.auto ? durationMs : Math.min(durationMs, Math.max(floor, Math.round(data.elapsed)));
    const claim = await db.claim(row, answer, elapsed, data.auto, now);
    if (!claim) {
      const existing = await db.owned(data.id, actor);
      if (existing?.state === 'done') return personal(existing);
      reject(409, 'GRADING');
    }
    let result;
    try {
      await quota('player:' + actor, 24, 600_000, now);
      await quota('grade-net:' + network, 160, 600_000, now);
      if (!(await db.allow('grade-global', budget, day, now))) reject(429, 'DAILY_LIMIT');
      result = await grade(byId.get(row.scene), answer);
      if (privateText(result.comeback) || privateText(result.reason)) reject(422, 'JUDGE_BLOCKED');
    } catch (error) {
      const blocked = error.code === 'JUDGE_BLOCKED';
      await db.fail(row.id, claim, blocked);
      if (error instanceof GameError) throw error;
      if (error instanceof JudgeError) {
        if (blocked) reject(422, error.code);
        if (error.code === 'JUDGE_QUOTA') reject(429, error.code);
        reject(
          503,
          ['JUDGE_CONFIG', 'JUDGE_TIMEOUT'].includes(error.code) ? error.code : 'JUDGE_UNAVAILABLE'
        );
      }
      reject(503, 'JUDGE_UNAVAILABLE');
    }
    if (!(await db.complete(row.id, claim, result))) reject(409, 'STALE');
    return personal(await db.owned(row.id, actor));
  }
  return async ({ method, body, actor, network }) => {
    const now = clock();
    const { action, id } = body;
    if (method === 'GET') {
      if (action === 'info') {
        await db.cleanup(now);
        return { topics: publicTopics, minLikes, maxChars, durationMs, enabled };
      }
      if (action === 'duel') {
        if (!validId(id)) reject(400, 'BAD_ID');
        const {
          rows: [target],
        } = await db.posts(actor, { id, order: 'new' });
        if (!target) reject(404, 'NOT_FOUND');
        const { scene, answer, grade } = display(target);
        const duel = { id, scene: scene.id, score: grade.total };
        // Keep the punchline out of the invitation. A completed attempt unlocks the comparison.
        if (body.round) {
          if (!validId(body.round)) reject(400, 'BAD_ID');
          const own = await db.owned(body.round, actor);
          if (!own || own.id === id || own.state !== 'done' || own.scene !== scene.id)
            reject(403, 'NO_MATCH');
          duel.answer = answer;
        }
        return duel;
      }
      if (action !== 'posts') reject(400, 'BAD_ACTION');
      const { order = 'new', scene = '' } = body;
      if (!['new', 'popular', 'hall', 'mine'].includes(order) || (scene && !byId.has(scene)))
        reject(400, 'BAD_FILTER');
      const { rows, next } = await db.posts(actor, {
        scene,
        order,
        minLikes,
        cursor: readCursor(body.cursor),
      });
      return { posts: rows.map(display), next, minLikes };
    }
    if (method !== 'POST') reject(405, 'METHOD');
    await db.cleanup(now);
    if (action === 'start') {
      if (!enabled) reject(503, 'JUDGE_CONFIG');
      const scene = byId.get(body.scene);
      if (!scene) reject(400, 'BAD_SCENE');
      await quota('start:' + network, 300, 60_000, now);
      return { id: await db.start(actor, scene.id, now), scene, durationMs };
    }
    if (!validId(id)) reject(400, 'BAD_ID');
    if (action === 'answer') return submit(actor, network, body, now);
    await quota('actions:' + actor, 80, 60_000, now);
    if (action === 'publish') {
      const row = await db.owned(id, actor);
      if (!row) reject(404, 'NOT_FOUND');
      if (row.state !== 'done' || !row.safe || row.hidden) reject(403, 'CANNOT_PUBLISH');
      if (row.published == null && !(await db.publish(id, actor, now))) {
        if (!(await db.owned(id, actor))?.published) reject(409, 'DUPLICATE');
      }
      return { published: true };
    }
    if (action === 'remove') {
      if (!(await db.remove(id, actor))) reject(404, 'NOT_FOUND');
      return { removed: true };
    }
    if (action === 'vote') {
      if (typeof body.liked !== 'boolean') reject(400, 'BAD_ACTION');
      await quota('vote-net:' + network, 500, 60_000, now);
      const row = await db.vote(id, actor, body.liked, now);
      if (!row) reject(404, 'NOT_FOUND');
      if (row.mine) reject(403, 'SELF_VOTE');
      return { likes: row.likes, liked: Boolean(row.liked), hall: row.likes >= minLikes };
    }
    if (action === 'report') {
      await quota('flag:' + network, 24, 600_000, now);
      await db.report(id, actor, now);
      return { reported: true };
    }
    reject(400, 'BAD_ACTION');
  };
}
