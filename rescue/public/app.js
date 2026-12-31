import {
  $,
  app,
  avatar,
  esc,
  icon,
  dots,
  show,
  request,
  message,
  toast,
  modal,
  help,
  exchange,
  formatTime,
} from './ui.js';
import { play } from './play.js';
import { feed, stopFeed } from './feed.js';
import { preview, challenge } from './card.js';

let info,
  session = null,
  setIndex = 0;
const topic = id => info.topics.find(t => t.id === id);
const current = () => session.results[session.selected];
const stamp = s => (s.missed ? '미응답 · 0점' : s.failed ? '채점 제외' : s.grade.total + '점');
const labels = [
  ['rescue', '수습력', 40],
  ['wit', '재치', 35],
  ['voice', '말투', 25],
];
function home(invite = null, duel = null) {
  stopFeed();
  const rooms = info.topics.slice(0, 3);
  const person = invite ?? rooms[0];
  show(
    'home',
    `<div class="hero">
    <div class="intro">
      <span class="tag lime">${icon(duel ? 'vs' : 'clock')}${duel ? `친구의 ${duel.score}점에 도전!` : invite ? '같은 문제로 한 판 승부!' : '한 줄 순발력 테스트'}</span>
      <h1>잘못<br><em>보냈다<span>!</span></em></h1>
      <p class="lead">${invite ? esc(invite.room) + '에 잘못 보낸 한마디.' : '단톡방에 잘못 보낸 한마디.'}<br><b>10초 안에</b> 한 줄로 수습해!</p>
    </div>
    <div class="poster" aria-hidden="true">
      <span class="sticker panic"></span>
      <span class="float top">${esc(invite?.sent ?? rooms[0].sent)}<span class="read">읽음</span></span>
      <span class="float bottom">${avatar(person.face)}${esc(person.who)}${person.face === 1 ? '이' : '가'} 입력 중${dots}</span>
    </div>
    <div class="actions">
      <button class="primary" id="start" data-scene="${invite?.id ?? ''}" data-duel="${duel?.id ?? ''}">${duel ? '10초 대결 시작' : invite ? '같은 문제 도전' : '10초 도전 시작'}${icon('arrow')}</button>
      <small>${duel ? 'Gemini 채점 후 친구의 답변이 열려!' : `${invite ? '한 문제 승부' : '3라운드'} · ${info.maxChars}자 이내 · Gemini AI 채점`}</small>
    </div>
   </div>
   <div class="cast-line" aria-label="한 문제만 도전">
    ${rooms
      .map(
        (t, i) => `<button data-scene="${t.id}">${avatar(t.face)}
     <span><i>한 판 도전 0${i + 1}</i><b>${esc(t.room)}</b></span>${icon('arrow')}</button>`
      )
      .join('')}
   </div>
   <button class="all-scenes" id="pick">전체 ${info.topics.length}문제 중 고르기 ${icon('arrow')}</button>
   <p class="fine">실제 상대에게는 전송되지 않아. 답변은 Gemini에 보내 채점하고, 공개는 직접 선택해. <button id="privacy">자세히</button></p>
   ${!info.enabled ? '<p class="notice">지금은 AI 채점 설정이 필요해. 공개된 답변은 볼 수 있어.</p>' : ''}`
  );
  $('#privacy').onclick = () => help(info);
  $('#pick').onclick = () => {
    modal(
      '어느 방에서 수습해 볼까?',
      `<p>한 문제를 고르면 바로 시작해.</p>
      <div class="pick-list">${info.topics
        .map(
          t => `<button data-choose="${t.id}">${avatar(t.face)}
        <span><small>${esc(t.room)}</small>${esc(t.sent)}</span>${icon('arrow')}</button>`
        )
        .join('')}</div>`
    );
    $('.pick-list').onclick = event => {
      const btn = event.target.closest('[data-choose]');
      if (!btn) return;
      $('#dialog').close();
      begin(btn.dataset.choose);
    };
  };
}
function board(order = 'new', scene = '') {
  feed({
    info,
    order,
    scene,
    go: board,
    onRemove: id => {
      const saved = session?.results.find(r => r.id === id);
      if (saved) {
        saved.removed = true;
        saved.published = false;
      }
    },
  });
}
function game() {
  stopFeed();
  if (!session?.results.length) return home();
  if (session.summary) summary();
  else result(session.selected);
}
function begin(id, duelId) {
  if (!info.enabled) {
    modal('아직 채점을 시작할 수 없어', `<p>${message({ code: 'JUDGE_CONFIG' })}</p>`);
    return;
  }
  const start = () => {
    stopFeed();
    const offset = setIndex * 3;
    const topics = id ? [topic(id)] : info.topics.slice(offset, offset + 3);
    if (!id) setIndex = (setIndex + 1) % Math.ceil(info.topics.length / 3);
    session = { topics, results: [], selected: 0, summary: false, duelId };
    advance();
  };
  if (session?.results.length && session.results.length < session.topics.length) {
    modal(
      '새 문제로 바꿀까?',
      '<p>진행하던 세트가 끝나고, 이전 비공개 결과는 다시 볼 수 없어.</p>',
      '새로 시작',
      start
    );
  } else start();
}
function advance() {
  const index = session.results.length;
  if (index === session.topics.length) {
    summary();
    return;
  }
  play({
    info,
    topic: session.topics[index],
    progress: `${index + 1} / ${session.topics.length} 라운드`,
    finish: data => {
      session.results.push(data);
      result(index);
    },
    exit: game,
  });
}
function breakdown(grade) {
  return `<div class="breakdown">
    ${labels
      .map(
        ([k, label, max]) => `<div>
      <span>${label}</span><meter aria-label="${label}" value="${grade[k]}" min="0" max="${max}"></meter>
      <b>${grade[k]} <span>/ ${max}</span></b></div>`
      )
      .join('')}
  </div>`;
}
function publishLabel(s) {
  if (s.removed) return '<small>삭제한 답변이야.</small>';
  if (s.published) return `<button class="plain" id="mine">${icon('check')}공개됨 · 내 글 보기</button>`;
  if (!s.safe) return '<small>이 답변은 공개 기준에 맞지 않아 나만 볼 수 있어.</small>';
  return `<button class="compact" id="publish">${icon('bubble')}답변 공개하기</button><small>지금은 나만 볼 수 있어.</small>`;
}
function publication(s) {
  const area = $('#publication');
  area.innerHTML = publishLabel(s);
  $('#link').innerHTML = s.published ? icon('vs') + '대결 공유' : icon('share') + '같은 문제 공유';
  if ($('#mine')) $('#mine').onclick = () => board('mine', s.scene.id);
  const button = $('#publish');
  if (!button) return;
  button.onclick = () =>
    modal(
      '답변을 익명으로 공개할까?',
      `
     ${exchange(s.scene, s.answer)}
     <p>문제와 답변, AI 점수와 평가, AI 답장이 모두에게 보여. 추천을 받으면 명예의 전당에도 올라가.</p>
     <small>개인 정보가 없는지 확인해 줘. 이 브라우저의 ‘답변 구경 → 내 글’에서 삭제할 수 있어.</small>`,
      '공개하기',
      async () => {
        button.disabled = true;
        try {
          await request({ action: 'publish', id: s.id });
          s.published = true;
          if (area.isConnected) publication(s);
          toast('답변을 공개했어. 다른 한 줄도 구경해 봐!');
        } catch (error) {
          button.disabled = false;
          toast(message(error));
        }
      }
    );
}
async function comparison(s, id) {
  const panel = $('#duel');
  panel.innerHTML = '<p role="status">상대의 한 줄을 열고 있어…</p>';
  try {
    const other = await request({ action: 'duel', id, round: s.id }, 'GET');
    if (!panel.isConnected) return;
    const diff = s.grade.total - other.score;
    const caption =
      diff === 0
        ? '둘이 똑같이 통했다!'
        : diff > 0
          ? `${diff}점 차이로 승리!`
          : `아깝다, ${Math.abs(diff)}점 차이!`;
    panel.innerHTML = `<h2>${icon('vs')}${caption}</h2>
      <div class="versus">
        <p><b>나 · ${s.grade.total}점</b><span dir="auto">${esc(s.answer)}</span></p>
        <p><b>상대 · ${other.score}점</b><span dir="auto">${esc(other.answer)}</span></p>
      </div>`;
  } catch (e) {
    panel.textContent =
      e.code === 'NOT_FOUND'
        ? '상대가 글을 내렸거나 숨긴 답변이야. 내 점수는 그대로야.'
        : '상대 답변을 불러오지 못했어. 내 점수는 그대로야.';
  }
}
function result(index) {
  session.selected = index;
  session.summary = false;
  const s = current();
  const { grade, scene } = s,
    total = session.topics.length;
  const finished = session.results.length === total;
  const next = finished ? (total === 1 ? '다른 세 문제 도전' : '최종 결과 보기') : '다음 문제';
  show(
    'result',
    `<div class="scores">
    <div class="score-title"><span class="tag">${index + 1} / ${total} 라운드</span>
      <h1>${grade ? scene.who + '의 답장이 왔다!' : s.missed ? '10초가 지났어!' : '이번 답변은 채점 보류'}</h1></div>
    ${session.duelId && grade ? '<div id="duel" aria-live="polite"></div>' : ''}
    <div class="recap">
      <div class="row">
        <h2>${esc(scene.room)}</h2><small>${s.missed ? '미응답' : s.auto ? '10초 · 자동 제출' : formatTime(s.elapsed) + ' 만에 제출'}</small>
      </div>
      ${exchange(scene, s.answer || '…')}
      ${
        grade
          ? `<div class="incoming ai">${avatar(scene.face)}<div>
         <b>${esc(scene.who)} <span>AI 답장</span></b>
         <p class="bubble other" dir="auto">${esc(grade.comeback)}</p>
      </div></div>`
          : '<div class="sticker panic"></div>'
      }
      <div id="publication"></div>
    </div>
    <div class="verdict">
     ${
       grade
         ? `<div class="row"><div><h2>Gemini 채점</h2>
      <strong class="big">${grade.total}<span> / 100점</span></strong></div>
      <span class="seal">${grade.total >= 90 ? '수습왕' : grade.total >= 75 ? '순발력 굿' : grade.total >= 50 ? '선방했다' : '아슬아슬'}</span></div>
      ${breakdown(grade)}<p class="reason">${esc(grade.reason)}</p>`
         : `<div class="unrated"><h2>${stamp(s)}</h2>
      <p>${s.missed ? '입력한 말이 없어 AI 채점은 건너뛰었어. 짧아도 괜찮아. 다음엔 한 글자부터!' : '채점이 끝나지 않아 점수를 매기지 않았어. 세트 평균에서도 빠져.'}</p></div>`
     }
     <div class="utilities">
      ${s.safe ? `<button id="card">${icon('save')}결과 카드</button>` : ''}
      <button id="link">${icon('share')}같은 문제 공유</button>
     </div>
     <button class="primary" id="next">${next}${icon('arrow')}</button>
     <button class="plain" id="others">${icon('bubble')}이 문제의 다른 답변 보기</button>
    </div>
  </div>`
  );
  if (grade) publication(s);
  if ($('#duel')) comparison(s, session.duelId);
  if ($('#card')) $('#card').onclick = () => preview(s);
  $('#link').onclick = () => challenge(scene, s.published ? { id: s.id, score: s.grade.total } : null);
  $('#next').onclick = () => (finished && total === 1 ? begin('') : advance());
  $('#others').onclick = () => board('new', scene.id);
}
function summary() {
  session.summary = true;
  const all = session.results,
    scored = all.filter(s => !s.failed);
  const mean = scored.length
    ? Math.round(scored.reduce((v, s) => v + (s.grade?.total ?? 0), 0) / scored.length)
    : null;
  const best = all.filter(s => s.grade).sort((a, b) => b.grade.total - a.grade.total)[0];
  show(
    'summary',
    `<div class="narrow summary">
    <span class="tag lime">${icon('bolt')}${all.length}라운드 완료</span>
    <h1>${mean === null ? '채점 결과가 없어' : `내 순발력은 <em>${mean}점!</em>`}</h1>
    <p>라운드별 평균 · 미응답 0점${all.length !== scored.length ? ' · 채점 오류 ' + (all.length - scored.length) + '개 제외' : ''}</p>
    <div class="set-list">${all
      .map(
        ({ scene, answer, id }, i) => `<button data-review="${i}">
     ${avatar(scene.face)}<span><small>${esc(scene.room)}${best?.id === id ? ' · 최고점' : ''}</small><b dir="auto">${esc(answer || '미응답')}</b></span>
     <strong>${stamp(all[i])}</strong>${icon('arrow')}</button>`
      )
      .join('')}</div>
     <small>답변을 누르면 평가를 다시 보거나 공개할 수 있어.</small>
     <button class="primary" data-scene="">새 세트 도전${icon('repeat')}</button>
     <button class="plain" id="all-posts">다른 사람들은 뭐라고 했을까? ${icon('arrow')}</button>
   </div>`
  );
  for (const el of app.querySelectorAll('[data-review]'))
    el.onclick = () => result(Number(el.dataset.review));
  $('#all-posts').onclick = () => board();
}
function init() {
  request({ action: 'info' }, 'GET')
    .then(async data => {
      info = data;
      const url = new URL(location.href);
      const id = url.searchParams.get('duel');
      let duel = null;
      if (id) {
        try {
          duel = await request({ action: 'duel', id }, 'GET');
        } catch (e) {
          toast(
            e.code === 'NOT_FOUND' ? '이 도전장은 더 이상 열 수 없어. 다른 문제로 도전해 봐.' : message(e)
          );
        }
      }
      const invite = topic(duel?.scene ?? url.searchParams.get('scene'));
      if (invite || id) history.replaceState(null, '', url.pathname);
      home(invite, duel);
      $('#open-plan').onclick = () => help(info);
      $('#brand').onclick = () => home();
      $('#tabs').onclick = e => {
        const tab = e.target.closest('[data-tab]')?.dataset.tab;
        if (tab === 'game') game();
        if (tab === 'feed') board();
        if (tab === 'hall') board('hall');
      };
      app.addEventListener('click', event => {
        const button = event.target.closest('[data-scene]');
        if (button) begin(button.dataset.scene, button.dataset.duel);
      });
    })
    .catch(error => {
      show(
        'error',
        `<div class="narrow pending stack">
      <h1>채팅방 연결이 끊겼어</h1><p>${esc(message(error))}</p>
      <button id="reconnect" class="primary">다시 연결하기</button></div>`
      );
      $('#reconnect').onclick = init;
    });
}
init();
