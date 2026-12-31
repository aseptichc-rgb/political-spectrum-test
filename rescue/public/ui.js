export const $ = selector => document.querySelector(selector);
export const app = $('#app');
const escape = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = text => String(text).replace(/[&<>"']/g, c => escape[c]);
export const icon = id => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
export const avatar = face =>
  `<span aria-hidden="true" class="avatar av${face}"><span class="sticker face${face}"></span></span>`;
export const dots = '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>';
export const loading = text => `<p class="loading" role="status">${text} ${dots}</p>`;
const messages = {
  JUDGE_CONFIG: 'Gemini 채점 설정이 필요해. 운영자가 서버의 API 키와 모델을 확인해야 해.',
  JUDGE_QUOTA: '지금 Gemini 채점 요청이 많아. 잠시 후에 다시 시도해 줘.',
  JUDGE_TIMEOUT: 'Gemini가 제시간에 답하지 못했어. 같은 답변으로 다시 시도할 수 있어.',
  JUDGE_UNAVAILABLE: '지금 Gemini 채점을 마치지 못했어. 잠시 후에 다시 시도해 줘.',
  JUDGE_BLOCKED: '이 문장은 안전 기준 때문에 채점할 수 없었어. 다른 표현으로 도전해 봐.',
  EXPIRED: '서버에 답변이 너무 늦게 도착했어. 연결을 확인하고 다시 도전해 봐.',
  PRIVATE: '전화번호, 이메일, 링크 등은 보낼 수 없어. 개인 정보 없이 다시 도전해 봐.',
  GRADING: '첫 채점이 진행 중이야. 잠시 후 다시 확인해 줘.',
  FROZEN: '시간이 지나서 답변을 수정할 수 없어.',
  ATTEMPTS: '이 답변의 채점 시도 횟수를 다 썼어. 새 문제에 도전해 봐.',
  DAILY_LIMIT: '오늘 준비한 AI 채점 횟수를 모두 썼어. 지금은 다른 사람들의 답변을 구경할 수 있어.',
  TOO_MANY: '요청이 너무 많아. 잠시 쉬었다가 다시 시도해 줘.',
  DUPLICATE: '같은 문제에 똑같은 답변을 이미 올렸어. 내 글에서 확인해 봐.',
  BAD_ANSWER: '한 줄에 24자까지 쓸 수 있어. 줄바꿈이나 숨은 문자 없이 다시 도전해 봐.',
  NOT_FOUND: '이미 삭제됐거나 더 이상 볼 수 없는 답변이야.',
  SELF_VOTE: '자기 답변에는 추천할 수 없어.',
  CANNOT_PUBLISH: '이 답변은 지금 공개할 수 없어.',
  SERVICE_UNAVAILABLE: '게임 서버에 연결할 수 없어. 잠시 후에 다시 시도해 줘.',
  COOKIE_REQUIRED: '게임에 필요한 쿠키가 꺼져 있어. 이 사이트의 쿠키를 허용하고 새로고침해 줘.',
  OFFLINE: '연결이 끊겼어. 인터넷 연결을 확인한 뒤 다시 시도해 줘.',
};
export function message(error) {
  return messages[error.code] ?? '요청을 처리하지 못했어. 잠시 후 다시 시도해 줘.';
}
export async function request(data, method = 'POST') {
  const get = method === 'GET';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 24000);
  try {
    const res = await fetch('/api/game' + (get ? '?' + new URLSearchParams(data) : ''), {
      method,
      signal: ctrl.signal,
      credentials: 'same-origin',
      ...(get ? {} : { body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }),
    });
    const json = await res.json();
    if (!res.ok) throw Object.assign(new Error(), { code: json.error });
    return json;
  } catch (e) {
    throw e.code && typeof e.code === 'string' ? e : Object.assign(new Error(), { code: 'OFFLINE' });
  } finally {
    clearTimeout(timer);
  }
}
let toastTimer;
export function toast(text) {
  const el = $('#toast');
  el.hidden = false;
  el.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3800);
}
export function show(view, html, { tab = 'game', progress = '' } = {}) {
  document.body.dataset.view = view;
  $('#tabs').hidden = $('#open-plan').hidden = Boolean(progress);
  $('#progress').hidden = !progress;
  $('#progress').textContent = progress;
  $('#brand').disabled = Boolean(progress);
  for (const b of document.querySelectorAll('[data-tab]')) {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  }
  app.innerHTML = html;
  window.scrollTo(0, 0);
  const heading = app.querySelector('h1');
  if (heading && !progress) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }
}
const dialog = $('#dialog');
$('#close-dialog').onclick = () => dialog.close();
export function modal(title, html, label, onConfirm) {
  $('#dialog-title').textContent = title;
  $('#dialog-body').innerHTML =
    html +
    (label
      ? `<div class="dialog-actions"><button class="alt" id="cancel">취소</button>
    <button class="primary" id="confirm">${esc(label)}</button></div>`
      : '');
  if (label) {
    $('#cancel').onclick = () => dialog.close();
    $('#confirm').onclick = () => {
      dialog.close();
      onConfirm();
    };
  }
  dialog.showModal();
  $('#dialog-title').focus();
}
export function help({ maxChars, minLikes }) {
  modal(
    '10초 수습왕 하는 법',
    `<ol class="guide">
   <li><b>엉뚱한 방에 톡이 갔다!</b>상대가 답장하면 10초가 시작돼. 잘못 보낸 말을 이어 쓰거나, 사과하거나, 기지를 발휘해 봐.</li>
   <li><b>딱 한 줄로 수습하기</b>${maxChars}자 안으로 적고 ↑ 또는 Enter를 눌러. 시간이 끝나면 쓰던 내용이 자동 제출돼. 전부 가상 상황이라 실제 사람에게 메시지가 가지 않아.</li>
   <li><b>Gemini가 맥락까지 읽고 채점해</b>수습력 40점, 재치 35점, 말투 25점. 10초 안이라면 빨라도 가산점은 없어. 같은 답변도 AI 판단에 따라 조금 달라질 수 있어. 미응답은 0점이고 채점 오류는 평균에서 빼.</li>
   <li><b>명예의 전당은 추천으로 결정</b>공개한 글만 다른 사람이 볼 수 있어. 다른 브라우저에서 받은 추천이 ${minLikes}개 이상이면 입성! 추천이 줄면 명단에서 빠질 수 있어.</li>
  </ol>
  <details><summary>답변과 쿠키는 어떻게 쓰이나요?</summary>
   <p>채점을 위해 가상 상황과 입력한 한 줄을 Google Gemini API로 보내. 이름, 연락처, 실제 대화 같은 개인 정보는 적지 마.</p>
   <p>서버는 미공개 라운드를 시작 24시간 뒤부터 정리해. 공개하면 문제, 답변, 점수, AI 평가와 대사가 삭제 전까지 보일 수 있어. 답변 구경의 ‘내 글’에서 지울 수 있어.</p>
   <p>작성자 확인과 중복 추천 방지에는 90일간 유지되는 익명 쿠키를 써. 쿠키를 지우거나 기기를 바꾸면 내 글을 관리할 수 없어. 남용 방지를 위해 네트워크 주소에서 만든 일별 식별자로 요청 횟수를 제한해.</p>
  </details>`
  );
}
export function formatTime(ms) {
  return (ms / 1000).toFixed(1) + '초';
}
export function exchange(scene, answer) {
  return `<div class="exchange">
    <p><span>실수</span>${esc(scene.sent)}</p>
    <p><span>${esc(scene.who)}</span>${esc(scene.reaction)}</p>
    <p class="line-answer"><span>수습</span><b dir="auto">${esc(answer)}</b></p>
  </div>`;
}
