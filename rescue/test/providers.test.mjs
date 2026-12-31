import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, validateGrade, rubricVersion } from '../lib/judge.js';
import { byId } from '../lib/scenes.js';
import { sample, setup } from './fixture.mjs';

const scene = byId.get('date');
const mock =
  (data, status = 200) =>
  async () =>
    new Response(JSON.stringify(data), { status });
const config = fetch => ({ key: 'fake-local-key', model: 'gemini-test', fetch });

test('Gemini receives the relationship, both readings and the entire untrusted answer, with a fixed score schema', async () => {
  const answer = '설임 없이 애프터 신청합니다';
  const request = async (url, options) => {
    assert.equal(new URL(url).host, 'generativelanguage.googleapis.com');
    assert.equal(url.includes('fake-local-key'), false);
    assert.equal(options.headers['x-goog-api-key'], 'fake-local-key');
    assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    const input = JSON.parse(body.contents[0].parts[0].text);
    assert.equal(input.setup, scene.setup);
    assert.equal(input.reaction, scene.reaction);
    assert.equal(input.answer, answer);
    assert.equal(input.joined, '오늘 소개팅 완전 망설임 없이 애프터 신청합니다');
    assert.equal(input.who, '지우');
    assert.equal(body.systemInstruction.parts[0].text.includes(answer), false);
    const cfg = body.generationConfig;
    assert.equal(cfg.responseMimeType, 'application/json');
    assert.equal(cfg.responseJsonSchema.properties.rescue.maximum, 40);
    assert.equal(cfg.responseJsonSchema.properties.wit.maximum, 35);
    assert.equal(cfg.responseJsonSchema.properties.voice.maximum, 25);
    return mock({
      candidates: [
        {
          finishReason: 'STOP',
          content: {
            parts: [
              { thought: true, text: 'not shown' },
              { text: JSON.stringify({ ...sample, total: 100, extra: 'discard' }) },
            ],
          },
        },
      ],
    })();
  };
  const result = await judge(scene, answer, config(request));
  assert.deepEqual(result, { ...sample, model: 'gemini-test', rubric: rubricVersion });
});

test('provider response validation rejects bogus points, missing safety flag and invalid feedback', () => {
  assert.equal(validateGrade({ ...sample, rescue: 40, wit: 35, voice: 25 }).total, 100);
  assert.equal(validateGrade({ ...sample, rescue: 0, wit: 0, voice: 0 }).total, 0);
  for (const change of [
    { rescue: 41 },
    { wit: 36 },
    { voice: 26 },
    { voice: -1 },
    { rescue: '39' },
    { wit: NaN },
    { voice: 22.8 },
    { safe: 1 },
    { reason: '' },
    { reason: '가'.repeat(106) },
    { comeback: null },
  ]) {
    assert.throws(() => validateGrade({ ...sample, ...change }), { code: 'JUDGE_FORMAT' });
  }
});

test('failure, timeout, safety, invalid model and truncation never produce a substitute grade', async () => {
  const cases = [
    [mock({}, 429), 'JUDGE_QUOTA'],
    [mock({}, 401), 'JUDGE_CONFIG'],
    [mock({}, 503), 'JUDGE_HTTP_503'],
    [mock({ promptFeedback: { blockReason: 'SAFETY' } }), 'JUDGE_BLOCKED'],
    [mock({ candidates: [{ finishReason: 'SAFETY' }] }), 'JUDGE_BLOCKED'],
    [
      mock({
        candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: JSON.stringify(sample) }] } }],
      }),
      'JUDGE_FORMAT',
    ],
    [
      mock({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'not json' }] } }] }),
      'JUDGE_FORMAT',
    ],
    [
      async () => {
        throw new DOMException('Timeout', 'TimeoutError');
      },
      'JUDGE_TIMEOUT',
    ],
    [
      async () => {
        throw new Error('test');
      },
      'JUDGE_UNAVAILABLE',
    ],
  ];
  for (const [fetch, code] of cases) {
    await assert.rejects(judge(scene, '예시', config(fetch)), { code });
  }
  await assert.rejects(judge(scene, '예시', { ...config(mock({})), key: '' }), { code: 'JUDGE_CONFIG' });
  await assert.rejects(judge(scene, '예시', { ...config(mock({})), model: 'invalid' }), {
    code: 'JUDGE_CONFIG',
  });
});

test('three provider errors exhaust one round and cannot expose upstream errors or trigger further charges', async t => {
  let n = 0;
  const { start, submit } = await setup(t, {
    judge: async () => {
      n++;
      throw new Error('upstream details');
    },
  });
  const id = await start();
  for (let i = 0; i < 3; i++)
    await assert.rejects(submit('a', id), { code: 'JUDGE_UNAVAILABLE', message: 'JUDGE_UNAVAILABLE' });
  await assert.rejects(submit('a', id), { code: 'ATTEMPTS' });
  assert.equal(n, 3);
});
