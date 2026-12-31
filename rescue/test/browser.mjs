// All browser data stays in a temporary in-memory store. Never calls Gemini.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, firefox, webkit } from 'playwright-core';
import axe from 'axe-core';
import { serve, sample } from './fixture.mjs';
import { JudgeError } from '../lib/judge.js';

const engine = process.env.BROWSER || 'chromium';
let browser;
before(async () => {
  browser = await { chromium, firefox, webkit }[engine].launch();
});
after(async () => browser?.close());
async function start(t, options = {}) {
  const state = await serve(t, options);
  const errors = [];
  t.after(() => assert.deepEqual(errors, []));
  const open = async (width = 390, height = 844, scene = '') => {
    const page = await browser.newPage({
      viewport: { width, height },
      locale: 'ko-KR',
      ...(width <= 740 && engine === 'chromium' ? { isMobile: true, hasTouch: true } : {}),
    });
    t.after(() => page.close());
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(6500);
    await page.addInitScript({ content: axe.source });
    await page.goto(state.base + (scene ? '/?scene=' + scene : '/'));
    await page.waitForSelector('#start');
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  return { ...state, open };
}
async function fits(p) {
  const { width, content } = await p.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  assert.ok(content <= width + 1, `${content} overflows ${width}`);
}
async function accessible(p) {
  await fits(p);
  const violations = await p.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] });
    return r.violations.map(v => [v.id, v.nodes.slice(0, 3).map(n => [n.target, n.failureSummary])]);
  });
  assert.deepEqual(violations, []);
}
async function ready(p, selector = '#start') {
  await p.click(selector);
  await p.waitForSelector('#their-line:not(:has(.dots))');
}
async function submit(p, answer) {
  await p.fill('#answer', answer);
  await p.press('#answer', 'Enter');
  await p.waitForSelector('#next');
}
test('one player, three other browsers, recommendation threshold, withdrawal and deletion', async t => {
  const { open, calls } = await start(t);
  const a = await open();
  await accessible(a);
  await ready(a);
  await submit(a, '인적으로 존경합니다.');
  assert.equal(calls.length, 1);
  await accessible(a);
  await a.click('#others');
  await a.waitForSelector('.empty');
  await a.click('[data-tab=game]');
  await a.click('#publish');
  await a.click('#cancel');
  assert.ok(await a.isVisible('#publish'));
  await a.click('#publish');
  await a.click('#confirm');
  await a.click('#mine');
  await a.waitForSelector('.vote');
  assert.equal(await a.isDisabled('.vote'), true);
  const voters = await Promise.all([open(320, 625), open(768, 820), open(1300, 900)]);
  for (const [i, p] of voters.entries()) {
    await p.click('[data-tab=feed]');
    await p.waitForSelector('.post');
    await fits(p);
    await p.click('.vote');
    await p.waitForSelector('.vote[aria-pressed=true]');
    assert.equal(await p.textContent('.vote span'), String(i + 1));
    await p.click('[data-tab=hall]');
    await p.waitForSelector(i === 2 ? '.rank-1' : '.empty');
  }
  const c = voters[2];
  assert.equal(await c.innerText('.line-answer b'), '인적으로 존경합니다.');
  await accessible(c);
  await c.click('.vote');
  await c.waitForSelector('.empty');
  await voters[0].click('#see-all');
  await voters[0].click('.manage');
  await voters[0].click('#confirm');
  await voters[0].waitForSelector('.empty');
  await a.click('.refresh');
  await a.waitForSelector('.vote');
  assert.equal(await a.textContent('.vote span'), '2');
  await a.click('.manage');
  await a.click('#confirm');
  await a.waitForSelector('.empty');
  await voters[1].click('[data-tab=feed]');
  await voters[1].waitForSelector('.empty');
});

test('Korean IME input, deadline, no-answer round, 3-round average, share image and challenge URL', async t => {
  const { open, calls } = await start(t);
  const p = await open(320, 650);
  await p.clock.install();
  await ready(p);
  await p.setViewportSize({ width: 320, height: 345 });
  await fits(p);
  await p.locator('#answer').fill('가'.repeat(30));
  assert.equal(await p.inputValue('#answer'), '가'.repeat(24));
  await p.fill('#answer', '조합 중인 글자');
  await p.locator('#answer').dispatchEvent('compositionstart');
  await p.dispatchEvent('#answer', 'keydown', { key: 'Enter', isComposing: true, keyCode: 229 });
  assert.equal(calls.length, 0);
  await p.clock.fastForward(10200);
  await p.waitForSelector('#publish');
  assert.deepEqual(calls, [['boss', '조합 중인 글자']]);
  assert.match(await p.textContent('.recap .row small'), /자동 제출/);
  await p.setViewportSize({ width: 320, height: 650 });
  await p.click('#card');
  await p.waitForSelector('#preview');
  await p.evaluate(() => document.querySelector('#preview').decode());
  assert.deepEqual(
    await p.evaluate(() => {
      const el = document.querySelector('#preview');
      return [el.naturalWidth, el.naturalHeight];
    }),
    [1080, 1350]
  );
  await p.click('#close-save');
  await p.click('#link');
  assert.match(await p.inputValue('#copy'), /\/\?scene=boss$/);
  await p.click('#cancel');
  await ready(p, '#next');
  await p.clock.fastForward(10500);
  await p.waitForSelector('.unrated');
  assert.equal(calls.length, 1);
  await ready(p, '#next');
  await submit(p, '설임 없이 애프터 신청합니다');
  await p.click('#next');
  assert.match(await p.innerText('.summary h1'), /57점/);
  assert.equal(await p.locator('.set-list button').count(), 3);
  assert.equal(calls.length, 2);
  await fits(p);
  await p.click('[data-review="0"]');
  await p.click('#next');
  await ready(p, '.summary .primary');
  assert.equal(await p.textContent('.room h1'), '고등학교 동창방');
});

test('retry only the frozen answer, render untrusted user and model text literally', async t => {
  let n = 0;
  const text = '<img src=x onerror=1>';
  const { open } = await start(t, {
    judge: async (_, answer) => {
      n++;
      if (n === 1) throw new JudgeError('JUDGE_TIMEOUT');
      assert.equal(answer, text);
      return { ...sample, comeback: '<b>나야</b>', reason: '<img src="/no"> 설명' };
    },
  });
  const p = await open(390, 815, 'date');
  assert.match(await p.innerText('#start'), /같은 문제/);
  await ready(p);
  assert.equal(await p.textContent('.room h1'), '소개팅 상대');
  await p.fill('#answer', text);
  await p.click('.send');
  await p.click('#retry');
  await p.waitForSelector('#publish');
  assert.equal(n, 2);
  assert.equal(await p.textContent('.line-answer b'), text);
  assert.equal(await p.locator('#app img,.ai .bubble b').count(), 0);
  await p.click('#publish');
  await p.click('#confirm');
  await p.click('#mine');
  await p.click('.judgment summary');
  assert.equal(await p.locator('.post img').count(), 0);
  await fits(p);
});

test('all situations, new/popular lists, pagination and same-problem challenge', async t => {
  const { open, publish, call } = await start(t);
  for (let i = 0; i < 15; i++) await publish('author', '답변 ' + i, i % 2 ? 'boss' : 'price');
  const top = await publish('other', '오늘의 한 줄', 'date');
  await call('fan', 'vote', { id: top, liked: true });
  const p = await open(375, 812);
  await p.click('#pick');
  assert.equal(await p.locator('[data-choose]').count(), 12);
  await p.click('#close-dialog');
  await p.click('[data-tab=feed]');
  await p.waitForSelector('#load-more');
  assert.equal(await p.locator('.post').count(), 12);
  await p.locator('#load-more').scrollIntoViewIfNeeded();
  await p.waitForSelector('.post:nth-child(16)');
  await p.click('[data-order=popular]');
  await p.waitForSelector('.post');
  assert.equal(await p.locator('.line-answer b').first().innerText(), '오늘의 한 줄');
  await p.selectOption('#topic', 'date');
  await p.waitForSelector('.post');
  assert.equal(await p.locator('.post').count(), 1);
  await accessible(p);
  await ready(p, '.challenge');
  assert.equal(await p.innerText('.room h1'), '소개팅 상대');
});

test('an opt-in public challenge reveals the first answer only after scoring, keeping the challenger private', async t => {
  const { open, base } = await start(t);
  const a = await open(320, 680, 'price');
  await ready(a);
  await submit(a, '선물값이 반이야');
  await a.click('#publish');
  await a.click('#confirm');
  await a.waitForSelector('#mine');
  await a.click('#link');
  const link = await a.inputValue('#copy');
  assert.equal(new URL(link).origin, base);
  assert.match(link, /\/\?duel=[a-z\d-]{36}$/);
  await a.click('#cancel');
  await a.click('#mine');
  await a.waitForSelector('.duel-link');
  await fits(a);
  const b = await open(390, 820);
  await b.goto(link);
  await b.waitForSelector('#start');
  assert.match(await b.innerText('.intro'), /친구의 85점/);
  assert.doesNotMatch(await b.innerText('#app'), /선물값이 반이야/);
  await ready(b);
  assert.equal(await b.innerText('.room h1'), '우리 가족');
  await submit(b, '반은 동생이 냈어');
  await b.waitForSelector('.versus');
  assert.match(await b.innerText('.versus'), /선물값이 반이야/);
  assert.match(await b.innerText('.versus'), /반은 동생이 냈어/);
  await accessible(b);
  await b.click('#others');
  await b.waitForSelector('.post');
  assert.equal(await b.locator('.post').count(), 1);
});
