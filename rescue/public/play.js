import { $, avatar, esc, icon, dots, show, request, message, formatTime } from './ui.js';

const splitter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
function characters(text) {
  return splitter ? Array.from(splitter.segment(text), part => part.segment) : Array.from(text);
}
const retryable = new Set([
  'OFFLINE',
  'GRADING',
  'JUDGE_TIMEOUT',
  'JUDGE_UNAVAILABLE',
  'JUDGE_QUOTA',
  'SERVICE_UNAVAILABLE',
  'STALE',
]);

export function play({ info, topic, progress, finish, exit }) {
  show(
    'play',
    `<div class="playbox">
    <div class="room">${avatar(topic.face)}<div><h1>${esc(topic.room)}</h1>
      <span>${esc(topic.who)}${topic.face === 1 ? '과' : '와'}의 가상 채팅</span></div>
      <b class="time" role="timer">${icon('clock')}<span id="clock-text">10.0</span></b>
    </div>
    <div class="rail"><div id="tick"></div></div>
    <div class="chat">
      <p class="setup">${esc(topic.setup)}</p>
      <section id="talk" aria-live="polite"></section>
    </div>
    <div class="write">
      <p class="task" id="task">상대가 답장하면 10초 시작!</p>
      <form id="compose">
        <input id="answer" aria-label="수습할 한 줄" placeholder="여기에 한 줄로 수습해 봐" enterkeyhint="send"
          autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">
        <span id="count">0/${info.maxChars}</span>
        <button class="send" disabled aria-label="답변 제출" type="submit">${icon('send')}</button>
      </form>
      <small>10초 후 자동 제출 · 개인 정보는 쓰지 마!</small>
    </div>
  </div>`,
    { progress }
  );
  const input = $('#answer'),
    button = $('.send'),
    talk = $('#talk'),
    task = $('#task'),
    tick = $('#tick');
  const clockText = $('#clock-text');
  let phase = 'opening',
    startTime,
    timer,
    raf,
    round,
    composing = false,
    draft = '';
  const now = () => performance.now();
  const focus = () => input.focus({ preventScroll: true });
  function updateViewport() {
    const view = window.visualViewport;
    if (!view) return;
    document.documentElement.style.setProperty('--view-height', Math.round(view.height) + 'px');
    document.body.classList.toggle('keyboard', view.height < 580 && view.scale === 1);
    document.body.classList.toggle('tiny', view.height < 388 && view.scale === 1);
    if (view.offsetTop > 0 && view.scale === 1) window.scrollTo(0, 0);
  }
  const clean = () => {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    document.removeEventListener('visibilitychange', checkClock);
    window.visualViewport?.removeEventListener('resize', updateViewport);
    document.documentElement.style.removeProperty('--view-height');
    document.body.classList.remove('keyboard', 'tiny');
  };
  window.visualViewport?.addEventListener('resize', updateViewport);
  updateViewport();
  // Focus in the original tap gesture so mobile browsers can open the keyboard.
  focus();
  function limit(changeInput) {
    if (phase !== 'playing') return;
    const parts = characters(input.value.normalize('NFC'));
    draft = parts.slice(0, info.maxChars).join('');
    if (changeInput && parts.length > info.maxChars) input.value = draft;
    $('#count').textContent = Math.min(parts.length, info.maxChars) + '/' + info.maxChars;
    button.disabled = !draft.trim();
  }
  function checkClock() {
    if (phase !== 'playing') return;
    const left = Math.max(0, round.durationMs - (now() - startTime));
    if (left === 0) {
      save(true);
      return;
    }
    clockText.textContent = (Math.ceil(left / 100) / 10).toFixed(1);
    tick.style.transform = 'scaleX(' + left / round.durationMs + ')';
    $('.playbox').classList.toggle('urgent', left <= 3000);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(checkClock);
  }
  input.addEventListener('beforeinput', e => {
    if (phase !== 'playing' || now() - startTime >= round.durationMs) e.preventDefault();
  });
  input.addEventListener('compositionstart', () => (composing = true));
  input.addEventListener('compositionend', () => {
    composing = false;
    limit(true);
  });
  input.addEventListener('input', e => {
    if (phase !== 'playing') {
      input.value = '';
      return;
    }
    if (now() - startTime >= round.durationMs) {
      save(true);
      return;
    }
    limit(!composing && !e.isComposing);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.isComposing || composing || e.keyCode === 229)) e.preventDefault();
  });
  $('#compose').onsubmit = e => {
    e.preventDefault();
    if (phase === 'playing' && draft.trim()) save(now() - startTime >= round.durationMs);
  };
  function save(auto) {
    if (phase !== 'playing') return;
    phase = 'submitted';
    const elapsed = auto ? round.durationMs : Math.round(now() - startTime);
    clean();
    input.blur();
    const data = { id: round.id, scene: round.scene, elapsed, answer: draft.trim(), auto };
    if (!data.answer) {
      finish({ ...data, missed: true });
      return;
    }
    grade(data);
  }
  async function grade(data) {
    show(
      'judging',
      `<div class="narrow pending">
     ${avatar(topic.face)}<h1>이거… 통했을까?</h1>
     <p class="bubble my" dir="auto">${esc(data.answer)}</p>
     <small>${data.auto ? '시간 종료 · 자동 제출' : formatTime(data.elapsed) + ' 만에 제출'}</small>
     <div role="status" class="status">Gemini가 대화와 답변을 읽는 중 ${dots}</div>
    </div>`,
      { progress }
    );
    try {
      const { id, elapsed, answer, auto } = data;
      const result = await request({ action: 'answer', id, elapsed, answer, auto });
      finish({ ...data, ...result });
    } catch (error) {
      show(
        'judging',
        `<div class="narrow pending stack">
       <h1>채점이 끝나지 않았어</h1><p>${esc(message(error))}</p>
       <p class="bubble my" dir="auto">${esc(data.answer)}</p>
       ${retryable.has(error.code) ? '<button class="primary" id="retry">같은 답변으로 채점 다시 요청</button>' : ''}
       <button class="alt" id="skip">채점 없이 넘어가기</button>
      </div>`,
        { progress }
      );
      if ($('#retry')) $('#retry').onclick = () => grade(data);
      $('#skip').onclick = () => finish({ ...data, failed: true });
    }
  }
  function reply() {
    const scene = round.scene;
    $('#their-line').textContent = scene.reaction;
    task.textContent = scene.task;
    input.value = '';
    phase = 'playing';
    startTime = now();
    document.addEventListener('visibilitychange', checkClock);
    timer = setTimeout(() => save(true), round.durationMs);
    checkClock();
  }
  request({ action: 'start', scene: topic.id })
    .then(data => {
      round = data;
      const { scene } = round;
      talk.innerHTML = `<div class="outgoing"><small>읽음</small><p class="bubble my">${esc(scene.sent)}</p></div>
      <div class="incoming">${avatar(scene.face)}<div><b>${esc(scene.who)}</b>
        <p class="bubble other" id="their-line">${dots}</p></div></div>`;
      timer = setTimeout(reply, 1050);
    })
    .catch(error => {
      clean();
      show(
        'error',
        `<div class="narrow pending stack"><h1>채팅방에 들어가지 못했어</h1>
      <p>${esc(message(error))}</p><button class="primary" id="again">다시 시도</button>
      <button class="plain" id="exit">돌아가기</button></div>`,
        { progress }
      );
      $('#again').onclick = () => play({ info, topic, progress, finish, exit });
      $('#exit').onclick = exit;
    });
}
