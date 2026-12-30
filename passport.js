const $ = id => document.getElementById(id);
const app = $('app');
const landing = app.innerHTML;
const sheet = $('sheet');
const label = new Intl.DisplayNames('ko', {type: 'region'});
const nameOf = c => label.of(c.code);
const pct = c => Math.round(c.score) + '%';
const val = (i,v) => v == null ? '자료 제외' : questions[i][5] ? v + questions[i][5] : questions[i][4][v];
const areas = [...new Set(questions.map(q => q[0]))];
const site = 'https://aseptichc-rgb.github.io/political-spectrum-test/';
const hosted = location.origin === new URL(site).origin && location.pathname.startsWith(new URL(site).pathname);
const filePreview = location.protocol === 'file:';
const videoExample = location.hash === '#clip3';
const invite = videoExample ? videoRelay() : parseInvite(location.hash);
function currentChannel() {
  if (videoExample) return 'clip3';
  if (invite?.size) return 'relay';
  if (invite) return invite.legacy ? 'pair' : 'quiz';
  if (/^#(quiz|pair|relay)=/.test(location.hash)) return 'broken';
  return ({'#invite':'invite', '#f':'invite', '#card':'card', '#clip':'clip'})[location.hash] || 'direct';
}
const channel = currentChannel();
const source = firstChannel(channel);
const counted = new Set();
const icon = id => `<svg class="ico" aria-hidden="true"><use href="#${id}"/></svg>`;
const sticker = index => `<span aria-hidden="true" class="sticker" style="background-position:${index%3*50}% ${Math.floor(index/3)*50}%"></span>`;
const flag = country => {
  const index = supported.get(country.code);
  return `<span aria-hidden="true" class="flag" style="background-position:${index%10*100/9}% ${Math.floor(index/10)*25}%"></span>`;
};
document.documentElement.style.setProperty('--stickers', `url("${$('travellers').src}")`);
document.documentElement.style.setProperty('--flags', `url("${$('flags').src}")`);

let answers = Array(questions.length).fill(null);
let step = 0;
let lengthOfRound = quickLength;
let list = [];
let companion = invite;
let player = 'solo';
let filling = false;
let previousAnswers = null;
let prediction = null;
let view = 'home';
let editing = false;

function firstChannel(current) {
  if (!hosted) return current;
  const key = 'passport-v2-source';
  try {
    const saved = localStorage.getItem(key);
    if (['direct','pair','quiz','relay','invite','card','clip','clip3','broken'].includes(saved)) return saved;
    localStorage.setItem(key, current);
  } catch {}
  return current;
}

function count(event, mode) {
  if (!hosted || counted.has(event)) return;
  const key = 'passport-v2-' + event;
  try { if (localStorage.getItem(key)) return; } catch {}
  counted.add(event);
  const inv = ['quiz','relay','invite','pair','card'].includes(source) ? 1 : 0;
  fetch('https://political-spectrum-stats.vercel.app/api/hit', {
    method: 'POST', keepalive: true, referrerPolicy: 'no-referrer',
    body: JSON.stringify({v: 2, e: 'c-' + event, inv, source, mode})
  }).then(res => {
    if (res.ok) {
      try { localStorage.setItem(key, '1'); } catch {}
    } else counted.delete(event);
  }).catch(() => counted.delete(event));
}

function display(nextView, markup) {
  if (sheet.open) sheet.close();
  view = nextView;
  app.innerHTML = markup;
  scrollTo(0, 0);
  const heading = app.querySelector('h1, h2');
  heading.tabIndex = -1;
  heading.focus({preventScroll: true});
}

function showSheet(title, markup, style = '') {
  sheet.className = style;
  $('sheet-body').innerHTML = `<h2 id="sheet-title" tabindex="-1">${title}</h2>${markup}`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('sheet-title').focus({preventScroll:true});
}

function showMethod() {
  const links = questions.map((q,i) => {
    let publication = 'Wikipedia';
    if (i >= 2 && i <= 4) publication = 'PwC';
    if (i === 5) publication = 'Pew Research Center';
    if (i === 11 || i === 12) publication = 'UN Treaty Collection';
    return `<p><a target="_blank" rel="noopener noreferrer" href="${sources[i]}"><b>${q[1]} · ${publication} ↗</b></a><br>${q[6]}</p>`;
  }).join('');
  showSheet('비교 기준과 출처', `
    <p>빠른 여권은 8문항, 정밀 여권은 16문항 중 답한 내용으로 계산합니다. 근무 시간과 월급, 국밥값 등은 선택을 돕기 위한 가상 상황입니다. 별명은 답변을 바탕으로 붙인 재미 요소입니다.</p>
    <p>친구와 비교할 때는 먼저 참여한 사람의 상위 5개국 중 두 점수의 최솟값이 가장 큰 곳을 골라요. 친구 점수는 반올림된 값이며 동점이면 합계가 큰 곳이 먼저예요.</p>
    <p>단톡방 릴레이에서는 후보 5개국이 그대로 이어져요. 각 나라의 기존 최저 일치도와 새 참여자의 일치도를 정수로 반올림해 더 작은 값을 남깁니다. 그 값이 가장 높은 곳이 목적지예요. 동점이면 직전 순위를 유지해요. 인원은 링크를 이어서 완료한 횟수이며 같은 사람이 다시 참여할 수도 있어요.</p>
    <p>2026년 12월 편집본입니다. 대한민국을 제외한 50개국의 법·제도와 근무 관행, 발전 현황을 비교합니다. 국민의 정치 성향이나 이민 적합도를 예측하지 않습니다. 원문별 조사 시점이 다르고 제도가 바뀔 수 있습니다.</p><p>두 가지 선택은 일치하면 1점, 다르면 0점입니다. 수치는 1에서 선택값과 국가값의 차이를 보기 전체 범위로 나눈 값을 빼고 최저 0점으로 제한합니다. 답변과 자료가 모두 있는 항목의 평균을 백분율로 표시합니다. 동점은 비교 항목 수, 국가 코드 순입니다. 적은 수의 항목으로 나온 결과는 해석에 주의하세요.</p>${links}<p>의무투표 보조 자료 · <a href="https://www.idea.int/data-tools/data/voter-turnout-database/compulsory-voting" rel="noreferrer" target="_blank">International IDEA</a></p><p>노르웨이 연차 · <a href="https://www.arbeidstilsynet.no/en/working-hours-and-organisation-of-work/holiday/" rel="noreferrer" target="_blank">노동감독청</a>의 4주 1일을 주 5일 기준 21일로 환산했습니다.</p><p>지도 · Natural Earth / <a href="https://github.com/johan/world.geo.json">world.geo.json</a> 단순화 경계. 작은 국가는 목록으로도 선택할 수 있습니다.</p>`, 'sources');
}

function reset() {
  answers = Array(questions.length).fill(null);
  step = 0;
  list = [];
  companion = null;
  player = 'solo';
  filling = false;
  previousAnswers = null;
  prediction = null;
  editing = false;
  lengthOfRound = quickLength;
  clearInvite();
  display('home', landing);
  bindHome();
}

function clearInvite() {
  if (location.hash) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch {}
  }
}

function bindHome() {
  $('start').onclick = () => startRound();
  $('together').onclick = () => showTogether();
}

function showTogether() {
  showSheet('둘이 살 나라 찾기', `
    ${sticker(6)}
    <p>친구가 세 나라 중 내 1위를 맞히고 8번 고르면 둘이 살 나라가 나와요. 다음 친구에게 넘기면 최대 ${relayLimit}명까지 이어 할 수 있어요.</p>
    <div class="stack">
      <button class="primary" id="remote-play">내 여권 만들고 초대하기 ${icon('arrow')}</button>
      <button id="same-device">${icon('people')} 한 기기로 번갈아 하기</button>
    </div>`);
  $('remote-play').onclick = () => startRound();
  $('same-device').onclick = () => {
    player = 'first';
    startRound();
  };
}

function guess() {
  const options = guessOptions(companion.five);
  display('guess', `<div class="narrow">
    <section class="panel challenge">
      ${sticker(7)}
      <div class="pretitle">친구가 낸 문제</div>
      <h1>친구의 1위 나라는?</h1>
      <p>셋 중 하나! 고르면 바로 정답을 알려드려요.</p>
      <div class="choices">${options.map(c => `<button data-guess="${c.code}">${flag(c)} ${nameOf(c)} ${icon('arrow')}</button>`).join('')}</div>
      <button id="hint" class="text">힌트로 하나 지우기</button>
      <p id="clue" role="status"></p>
    </section>
    <p class="caption">친구의 상위 3개국을 가나다순으로 보여드려요.</p>
  </div>`);
  $('hint').onclick = () => {
    const removed = companion.five[1 + Math.floor(Math.random() * 2)];
    const wrong = app.querySelector(`[data-guess="${removed.code}"]`);
    wrong.disabled = true;
    $('hint').hidden = true;
    $('clue').textContent = `${nameOf(removed)} 탈락! 이제 둘 중 하나예요.`;
    app.querySelector('[data-guess]:enabled').focus({preventScroll:true});
  };
  app.querySelectorAll('[data-guess]').forEach(button => {
    button.onclick = () => {
      prediction = button.dataset.guess;
      if (player !== 'second') count('guess');
      reveal();
    };
  });
}

function reveal() {
  const first = companion.five[0];
  const right = prediction === first.code;
  const picked = companion.five.findIndex(c => c.code === prediction);
  const reaction = right ? '정답! 역시 나를 잘 아는군' : `아깝다! 고른 나라는 ${picked+1}위`;
  display('reveal', `<div class="narrow">
    <section class="panel challenge">
      ${sticker(right ? 8 : 6)}
      <div class="pretitle">${prediction ? reaction : '친구의 가치관 여권'}</div>
      <h1>친구의 1위는 ${nameOf(first)}!</h1>
      <div class="reveal">${flag(first)} <b>${first.score}% 일치</b></div>
      <p>내가 고르면 어느 나라일까요?<br>둘이 같이 살 나라도 찾아볼게요.</p>
      <button id="start" class="primary">내 나라 찾고 비교하기 ${icon('plane')}</button>
      <div class="caption">${companion.length}문항 · ${companion.length === quickLength ? '약 40초' : '약 2분'}</div>
    </section>
  </div>`);
  $('start').onclick = () => startRound();
}

function relayIntro() {
  const destination = companion.five[0];
  const n = companion.size + 1;
  const demo = videoExample && companion === invite;
  display('relay', `<div class="narrow">
    <section class="panel challenge">
      ${sticker(6)}
      <div class="pretitle">${demo ? '영상 속 두 사람과 해보기' : '단톡방 릴레이'} · ${n}번째 차례</div>
      <h1>${demo ? '둘이 살 나라는' : '친구 '+companion.size+'명이 살 나라는'}<br>${flag(destination)} ${nameOf(destination)}!</h1>
      <p>나까지 끼면 목적지가 바뀔까?<br>${demo ? '영상 속 예시' : '친구들의'} 후보 5곳에 내 선택을 더해 봐요.</p>
      <button id="start" class="primary">${n}명이 살 나라 찾기 ${icon('plane')}</button>
      <div class="caption">${companion.length}문항 · 최대 ${relayLimit}명</div>
    </section>
    <p class="caption">최신 링크로 한 명씩 이어 가세요.<br>같은 링크에서 따로 참여한 결과는 합쳐지지 않아요.</p>
  </div>`);
  $('start').onclick = () => startRound();
}

function handOver(relay = false) {
  player = relay ? 'solo' : 'second';
  companion = relay ? nextRelay(list, companion, lengthOfRound) : {five: topFive(list), length: lengthOfRound};
  prediction = null;
  previousAnswers = null;
  answers = Array(questions.length).fill(null);
  list = [];
  if (relay) return relayIntro();
  display('handoff', `<div class="narrow">
    <section class="panel challenge">
      ${sticker(6)}
      <h1>이제 친구 차례!</h1>
      <p>첫 번째 여권을 가려 뒀어요.<br>이 화면 그대로 친구에게 건네주세요.</p>
      <button id="guess-start" class="primary">친구의 나라 맞히기 ${icon('arrow')}</button>
    </section>
  </div>`);
  $('guess-start').onclick = guess;
}

function startRound() {
  step = 0;
  lengthOfRound = companion?.length || quickLength;
  count('start');
  quiz();
}

function fact(i) {
  const value = answers[i];
  if (value == null) return '';
  const known = countries.filter(c => c[2][i] != null);
  const same = known.filter(c => c[2][i] === value);
  const picked = questions[i][5] ? questions[i][1] + ' ' + val(i,value) : val(i,value);
  if (same.length === 1) return `<b>${picked}</b> · 자료가 있는 ${known.length}개국 중 ${label.of(same[0][0])} 한 곳과 같아요.`;
  if (!same.length) {
    const nearest = rank(answers.map((answer,k) => k === i ? answer : null))[0];
    return `<b>${picked}</b> · 가까운 예는 ${nameOf(nearest)}(${val(i,nearest.data[i])})예요.`;
  }
  return `<b>${picked}</b> · 자료가 있는 ${known.length}개국 중 ${same.length}곳과 같아요.`;
}

function renderChoices(i) {
  const [, , , , options, unit] = questions[i];
  const scene = scenes[i];
  const buttons = options.map((option, j) => {
    const selected = answers[i] === choiceValue(i, j);
    const opening = i === 1 && (j === 0 || j === options.length - 1);
    const numeric = unit && !opening;
    const name = numeric ? option + unit : scene?.labels[j] || option;
    let detail = numeric ? scene?.labels?.[j] : scene?.hints?.[j];
    if (opening) detail = j ? '주 48시간' : '주 35시간 · 월급 12.5% 감소';
    return `<button class="${selected ? 'active' : ''}" data-choice="${j}" aria-pressed="${selected}">
      ${numeric ? '' : `<span aria-hidden="true" class="option-mark">${j ? 'B' : 'A'}</span>`}
      <span>${name}${detail ? `<small>${detail}</small>` : ''}</span>
    </button>`;
  });
  if (i === 1) {
    const middle = options.slice(1,-1).includes(answers[i]);
    return `<div class="choices opening">${buttons[0]}${buttons.at(-1)}</div>
      <details class="middle" ${middle ? 'open' : ''}>
        <summary id="show-more">중간 선택지도 볼래요</summary>
        <div class="choices numbers">${buttons.slice(1,-1).join('')}</div>
      </details>`;
  }
  const countClass = ({4:'four', 5:'five'})[options.length] || '';
  return `<div class="choices ${unit ? 'numbers ' + countClass : ''}">${buttons.join('')}</div>`;
}

function quiz() {
  const i = sequence[step];
  const [area, title, prompt, note] = questions[i];
  const scene = scenes[i];
  const progress = (step + 1) * 100 / lengthOfRound;
  const context = {first:'첫 번째 여행자 · ', second:'두 번째 여행자 · ', solo:''}[player];
  display('quiz', `<div class="narrow">
    <div class="flight">
      <button id="prev" class="text">${icon('arrow')} ${step || companion ? '이전' : '처음으로'}</button>
      <div class="runway" aria-hidden="true"><div style="width:${progress}%">${icon('plane')}</div></div>
      <b>${step+1} <span>/ ${lengthOfRound}</span></b>
    </div>
    <section class="panel question">
      ${sticker(scene?.art ?? 7)}
      <div class="pretitle">${context}${scene ? title : area+' · '+title}</div>
      <h1>${scene?.prompt || prompt}</h1>
      <p>${scene?.note || note}</p>
      ${renderChoices(i)}
      <button id="skip" class="text" ${editing && answers[i] != null && answers.filter(v => v != null).length <= quickLength ? 'hidden' : ''}>잘 모르겠어요</button>
    </section>
    <div class="feedback" role="status">${step ? fact(sequence[step-1]) : ''}</div>
  </div>`);
  $('prev').onclick = () => {
    if (editing) {
      editing = false;
      result();
    } else if (list.length && step === quickLength) {
      for (const index of sequence.slice(quickLength)) answers[index] = null;
      lengthOfRound = quickLength;
      result();
    } else if (step > 0) {
      filling = false;
      step--;
      quiz();
    } else if (list.length) result();
    else if (companion?.size) relayIntro();
    else if (companion) reveal();
    else reset();
  };
  app.querySelectorAll('[data-choice]').forEach(button => {
    button.onclick = () => advance(choiceValue(i, Number(button.dataset.choice)));
  });
  $('skip').onclick = () => advance(null);
}

function advance(value) {
  // The video opens directly on the question. Count a start only on interaction.
  if (channel === 'clip' && step === 0) count('start');
  answers[sequence[step]] = value;
  previousAnswers = null;
  if (editing) {
    editing = false;
    result();
  } else if (filling) {
    const next = sequence.findIndex((index, position) =>
      position > step && position < lengthOfRound && answers[index] == null);
    if (next >= 0 && answers.filter(v => v != null).length < quickLength) {
      step = next;
      quiz();
    } else finishRound();
  } else if (step + 1 < lengthOfRound) {
    step++;
    quiz();
  } else finishRound();
}

function finishRound() {
  filling = false;
  const missing = quickLength - answers.filter(v => v != null).length;
  if (missing > 0) {
    const unanswered = sequence.slice(0, lengthOfRound).findIndex(i => answers[i] == null);
    showSheet('조금만 더 골라 주세요', `
      <p>여권을 받으려면 8개 이상의 답이 필요해요. 지금은 ${missing}개가 더 필요해요.</p>
      <div class="stack">
        <button class="primary" id="resume">건너뛴 질문으로 돌아가기</button>
        ${lengthOfRound === quickLength ? '<button id="more">다음 8문항에서 더 고르기</button>' : ''}
      </div>`);
    $('resume').onclick = () => { filling = true; step = unanswered; quiz(); };
    if ($('more')) $('more').onclick = extendRound;
    return;
  }
  clearInvite();
  count('done');
  if (lengthOfRound === questions.length) count('full');
  if (companion) count('paired');
  result();
}

function extendRound() {
  lengthOfRound = questions.length;
  step = quickLength;
  previousAnswers = null;
  quiz();
}

function relayActions(size) {
  const next = size < relayLimit ? `<button id="relay">
    ${icon(filePreview ? 'people' : 'send')} ${filePreview ? '다음 친구에게 넘기기' : '한 명 더! '+(size+1)+'명이 살 나라 찾기'}
  </button>` : '<p class="caption">릴레이 완주! 마지막 목적지를 단톡방에 알려 주세요.</p>';
  return `<div class="relay-actions">${next}
    <button class="text" id="reply">${icon('send')} ${size === 2 ? '친구에게 비교 결과 보내기' : '단톡방에 결과 보내기'}</button>
  </div>`;
}

function groupResult() {
  const {best, rows} = pairReport(list, companion.five, true);
  const size = companion.size + 1;
  const was = companion.five[0];
  const verdict = was.code === best.code
    ? `나까지 합쳐도 ${nameOf(best)} 1위 유지!`
    : `내가 끼니까 ${nameOf(was)} → ${nameOf(best)}!`;
  return `<section class="panel pair">
    <div class="row">
      <div>
        <div class="pretitle">단톡방 릴레이 · ${size}명</div>
        <h2>같이 산다면 ${flag(best)} ${nameOf(best)}!</h2>
        <p>${verdict}</p>
      </div>${sticker(6)}
    </div>
    <details>
      <summary>우리 모두 ${best.score}% 이상 일치</summary>
      <p>기존 후보마다 가장 낮은 점수를 비교해 모두에게 고루 맞는 나라를 골랐어요. 동점이면 이전 순위를 유지해요.</p>
      <table>
        <thead><tr><th>후보</th><th>기존 최저</th><th>나</th><th>함께</th></tr></thead>
        <tbody>${rows.map(c => `<tr><td>${nameOf(c)}</td><td>${c.theirs}%</td><td>${c.mine}%</td><td>${c.score}%</td></tr>`).join('')}</tbody>
      </table>
    </details>
    ${relayActions(size)}
  </section>`;
}

function combined() {
  if (!companion) return '';
  if (companion.size) return groupResult();
  const {best, rows, overlap, friendPlace} = pairReport(list, companion.five);
  const first = nameOf(companion.five[0]);
  const verdict = friendPlace === 1 ? '둘 다 1위가 같아요!' : `친구의 1위 ${first}, 나한테는 ${friendPlace}위!`;
  return `<section class="panel pair">
    <div class="row">
      <div>
        <div class="pretitle">상위 5개국 중 ${overlap}곳이 겹쳐요</div>
        <h2>같이 산다면 ${flag(best)} ${nameOf(best)}!</h2>
        <p>${verdict}</p>
      </div>${sticker(6)}
    </div>
    <details>
      <summary>친구 ${best.theirs}% · 나 ${Math.round(best.mine)}% 일치</summary>
      <p>친구의 상위 5개국 중 둘의 점수가 더 낮은 쪽을 기준으로 가장 높은 나라를 골랐어요.</p>
      <table>
        <thead><tr><th>친구의 후보</th><th>친구</th><th>나</th></tr></thead>
        <tbody>${rows.map(c => `<tr><td>${nameOf(c)}</td><td>${c.theirs}%</td><td>${Math.round(c.mine)}% · ${c.place}위</td></tr>`).join('')}</tbody>
      </table>
      <small>친구 ${companion.length}문항 · 나 ${lengthOfRound}문항</small>
    </details>
    ${relayActions(2)}
  </section>`;
}

const shades = ['#1558ce','#408ad8','#57b8ac','#f2bf5e','#ee845c'];
const thresholds = [85,70,55,40,0];
const palette = score => shades[thresholds.findIndex(min => score >= min)];

function world() {
  const lookup = new Map(list.map(c => [c.id, c]));
  const paths = Object.entries(borders).map(([id,d]) => {
    const c = lookup.get(id);
    const fill = c ? palette(Math.round(c.score)) : '#cedae1';
    const title = c ? `<title>${nameOf(c)} ${pct(c)}</title>` : '';
    return `<path ${c ? `data-id="${id}"` : ''} fill="${fill}" stroke="#fff" d="${d}">${title}</path>`;
  });
  return `<svg class="map" viewBox="0 0 1440 600" role="img" aria-label="나라별 일치도 지도. 전체 순위에서도 각 나라를 선택할 수 있어요.">${paths.join('')}</svg>`;
}

function rankingRows(countries) {
  return countries.map(c => `
    <button class="item" data-id="${c.id}">
      <span class="index">${list.indexOf(c)+1}</span>${flag(c)} ${nameOf(c)}
      <span class="track"><i style="width:${pct(c)}"></i></span>
      ${pct(c)} ${icon('arrow')}
    </button>`).join('');
}

function explain(c) {
  const items = sequence.filter(i => c.values[i] != null).sort((a,b) => c.values[b] - c.values[a]);
  const best = items[0];
  const worst = items.at(-1);
  function highlight(index, title) {
    const same = c.data[index] === answers[index];
    const text = same ? val(index, answers[index]) : `나 · ${val(index,answers[index])}<br>${nameOf(c)} · ${val(index,c.data[index])}`;
    return `<div><span class="tiny-label">${title}</span><b>${questions[index][1]}</b>${text}</div>`;
  }
  return `<section class="panel explainer">
    <h2>왜 ${nameOf(c)}일까?</h2>
    <div class="row">
      ${highlight(best, c.values[best] === 1 ? '딱 맞는 선택' : '가장 비슷해요')}
      ${c.values[worst] < 1 ? highlight(worst, '여기선 갈렸어요') : ''}
    </div>
  </section>`;
}

function compare(c, jump = false) {
  const rows = sequence.slice(0, lengthOfRound).map(i => {
    const color = c.values[i] == null ? 'muted' : c.values[i] >= .8 ? 'good' : 'diff';
    return `<tr>
      <td><a rel="noreferrer" target="_blank" href="${sources[i]}">${questions[i][1]}</a></td>
      <td>${answers[i] == null ? '건너뜀' : val(i, answers[i])}</td>
      <td class="${color}">${val(i, c.data[i])}</td>
    </tr>`;
  });
  $('comparison').innerHTML = `<h2 tabindex="-1">${flag(c)} ${nameOf(c)} · ${pct(c)}</h2>
    <small>${lengthOfRound}개 중 ${c.count}개 비교 · 항목을 누르면 출처가 열려요</small>
    <table><thead><tr><th>항목</th><th>내 선택</th><th>${nameOf(c)}</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table>
    <button class="text" id="backmap">↑ 지도로 돌아가기</button>`;
  $('backmap').onclick = () => $('atlas').scrollIntoView();
  if (jump) {
    $('comparison').querySelector('h2').focus({preventScroll: true});
    $('comparison').scrollIntoView();
  }
}

function areaReport(area) {
  const results = rank(answers, area);
  const first = results[0];
  if (!first) return '';
  const tied = results.filter(c => c.score === first.score && c.count === first.count);
  const other = tied.length > 1 ? ` 외 ${tied.length-1}개국` : '';
  return `<details>
    <summary>${area} · ${nameOf(first)}${other} ${pct(first)}</summary>
    <p>${first.count}개 항목 비교 · ${tied.map(nameOf).join(', ')}</p>
  </details>`;
}

function alternate(sideTrip) {
  if (previousAnswers) return `<div class="panel surprise">
    <h2>한 번의 선택으로 바뀐 여권</h2><p>지금 보이는 결과로 공유할 수 있어요.</p>
    <button id="undo">${icon('again')} 원래 여권으로</button>
  </div>`;
  if (!sideTrip) return '';
  const i = sideTrip.index;
  return `<section class="panel surprise">
    <h2>딱 하나만 바꾼다면?</h2>
    <p><b>${questions[i][1]}</b> · ${val(i,answers[i])} → ${val(i,sideTrip.changed[i])}</p>
    <p>이렇게 고르면 1위 나라가 바뀌어요.</p>
    <button id="detour">어디로 바뀌는지 보기 ${icon('arrow')}</button>
  </section>`;
}

function result() {
  list = rank(answers);
  const c = list[0];
  const profile = persona(answers);
  const shortRound = lengthOfRound === quickLength;
  const sideTrip = previousAnswers ? null : detour(answers, c.code);
  const next = player === 'first' ? '친구에게 넘기기' : '내 나라 맞히기 퀴즈 보내기';
  display('result', `<div class="results">
    ${combined()}
    <section class="passport">
      <div class="passport-cap">${icon('plane')} 나의 가치관 여권 <span>${shortRound ? '8' : '16'}문항 · ${c.id}</span></div>
      <div class="identity">
        <div>
          <div class="pretitle">세계 50개국 중 나의 1위</div>
          <h1 class="${nameOf(c).length > 5 ? 'long-name' : ''}">${flag(c)} ${nameOf(c)}</h1>
          <div class="scoring"><strong>${pct(c)}</strong> 일치 · ${c.count}개 항목 비교</div>
        </div>
        <div class="stamp-art">${sticker(profile.art)}</div>
      </div>
      <div class="persona"><b>${profile.name}</b><p>${profile.line}</p></div>
    </section>
    <div class="result-actions">
      <button class="primary" id="pair">${icon(player === 'first' ? 'people' : 'send')} ${next}</button>
      <button id="share">${icon('send')} 1위 공유하기</button>
      <button id="save">${icon('save-icon')} 여권 이미지 저장</button>
    </div>
    <div class="result-links">
      <button class="text" id="hidden">결과 없이 초대</button>
      ${player === 'first' ? '' : '<button class="text" id="local">이 기기로 같이 하기</button>'}
      <button class="text" id="edit">답변 수정</button>
    </div>
    ${alternate(sideTrip)}
    ${shortRound ? `<button class="panel extension" id="extend">
      <span class="row"><b>8문항 더 풀고 정밀 여권 받기</b>${icon('arrow')}</span>
      <p>지금까지의 답에 시민권, 외교, 국방까지 더해요.</p>
    </button>` : ''}
    ${explain(c)}
    <section class="panel rankings">
      <h2>나와 가까운 나라</h2>${rankingRows(list.slice(0,5))}
      <h3>차이가 큰 나라</h3><div class="far">${rankingRows(list.slice(-3))}</div>
      <details><summary>50개국 전체 순위</summary>${rankingRows(list)}</details>
      <small>나라를 누르면 항목별 비교표로 이동해요. 점수는 반올림한 값이에요.</small>
    </section>
    <div id="ad1"></div>
    <section class="panel" id="atlas">
      <div class="row"><h2>가치관 세계지도</h2><button id="zoom" class="text">확대</button></div>
      <div class="overflow">${world()}</div>
      <div class="legend">${thresholds.map((v,i) => `<span><i style="background:${shades[i]}"></i>${v ? v+'% 이상' : '40% 미만'}</span>`).join('')}</div>
      <small>색칠된 나라를 눌러 비교하세요. 회색은 비교 대상에서 제외한 나라예요.</small>
    </section>
    <section class="panel" id="comparison"></section>
    <section class="panel"><h2>분야별로는 어디가 가까울까?</h2>${areas.map(areaReport).join('')}</section>
    <div id="ad2"></div>
    <div class="end">
      <p>법과 제도, 생활 관행을 비교한 참고용 결과예요.</p>
      <button class="text" id="redo">${icon('again')} 다시 시작</button>
      <button class="text" id="classic">정치 성향 테스트 ↗</button>
    </div>
  </div>`);
  compare(c);
  let zoom = 1;
  $('zoom').onclick = () => {
    zoom = zoom === 4 ? 1 : zoom * 2;
    app.querySelector('.map').style.width = zoom * 100 + '%';
    $('zoom').textContent = zoom === 4 ? '원래 크기' : '확대';
  };
  app.querySelectorAll('[data-id]').forEach(el => {
    el.onclick = () => compare(list.find(country => country.id === el.dataset.id), true);
  });
  $('redo').onclick = reset;
  $('edit').onclick = editAnswers;
  $('classic').onclick = () => openPanel('classic');
  if ($('extend')) $('extend').onclick = extendRound;
  if ($('detour')) $('detour').onclick = () => {
    previousAnswers = answers;
    answers = sideTrip.changed;
    result();
  };
  if ($('undo')) $('undo').onclick = () => {
    answers = previousAnswers;
    previousAnswers = null;
    result();
  };
  if ($('local')) $('local').onclick = confirmLocal;
  if ($('relay')) $('relay').onclick = filePreview ? confirmRelay : () => openShare('relay');
  if ($('reply')) $('reply').onclick = () => openShare('reply');
  $('save').onclick = () => openShare('result', true);
  $('pair').onclick = player === 'first' ? confirmLocal : () => openShare('quiz');
  $('share').onclick = () => openShare('result');
  $('hidden').onclick = () => openShare('hidden');
  if (hosted && !location.hash) ads();
}

function confirmLocal() {
  showSheet('친구에게 넘길까요?', `
    <p>넘기면 내 답변은 지워지고 상위 5개국과 점수만 남아요. 친구는 퀴즈를 풀고 이 결과와 비교할 수 있어요.</p>
    <div class="stack"><button class="primary" id="handoff">여권 가리고 넘기기 ${icon('people')}</button></div>`);
  $('handoff').onclick = () => handOver();
}

function confirmRelay() {
  showSheet('다음 친구에게 넘길까요?', `
    <p>이 기기에서 내 답변을 지우고, 지금까지의 인원과 나라별 최저 일치도만 이어서 비교해요.</p>
    <div class="stack"><button id="continue-relay" class="primary">릴레이 이어 하기 ${icon('people')}</button></div>`);
  $('continue-relay').onclick = () => handOver(true);
}

function editAnswers() {
  const rows = sequence.slice(0, lengthOfRound).map((index, position) => `
    <button class="item" data-edit="${position}">
      <b>${questions[index][1]}</b><span>${answers[index] == null ? '건너뜀' : val(index, answers[index])}</span>${icon('arrow')}
    </button>`).join('');
  showSheet('바꿀 답을 골라 주세요', `<div class="edit-list">${rows}</div>`);
  sheet.querySelectorAll('[data-edit]').forEach(button => {
    button.onclick = () => {
      step = Number(button.dataset.edit);
      editing = true;
      quiz();
    };
  });
}

function ads() {
  const pub = document.querySelector('[name=google-adsense-account]').content;
  if (!document.querySelector('#adscript')) {
    const script = document.createElement('script');
    script.id = 'adscript';
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + pub;
    document.head.append(script);
  }
  ['1404906262', '1981968257'].forEach((slot, index) => {
    const box = $('ad' + (index + 1));
    box.style.margin = '36px 0';
    box.innerHTML = `<small>광고</small><ins class="adsbygoogle" style="display:block" data-ad-client="${pub}" data-ad-slot="${slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
}

function openPanel(key) {
  const dialog = $('aux');
  const frame = dialog.querySelector('iframe');
  frame.onload = () => {
    const links = frame.contentDocument.querySelectorAll('a[href="./index.html"], a[href="./"], a[href="privacy.html"]');
    for (const link of links) {
      link.onclick = e => {
        e.preventDefault();
        if (link.getAttribute('href') === 'privacy.html') openPanel('privacy');
        else dialog.close();
      };
    }
  };
  frame.srcdoc = new TextDecoder().decode(Uint8Array.from(atob(attachedPages[key]), c => c.charCodeAt(0)));
  if (!dialog.open) dialog.showModal();
}

for (const link of document.querySelectorAll('a[href="classic.html"], a[href="privacy.html"]')) {
  link.onclick = e => {
    e.preventDefault();
    openPanel(link.getAttribute('href').split('.')[0]);
  };
}
$('brand').onclick = event => {
  event.preventDefault();
  if (view !== 'quiz' && view !== 'result') return reset();
  showSheet('처음으로 돌아갈까요?', `<p>지금 선택한 답과 여권이 사라져요.</p>
    <div class="stack"><button class="primary" id="stay">계속하기</button>
    <button id="restart">처음부터 다시 하기</button></div>`);
  $('stay').onclick = () => sheet.close();
  $('restart').onclick = reset;
};
$('method').onclick = showMethod;
$('invite').onclick = () => openShare('hidden');
sheet.addEventListener('click', event => {
  if (event.target !== sheet) return;
  const bounds = sheet.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) sheet.close();
});

if (invite?.size) relayIntro();
else if (invite?.legacy) reveal();
else if (invite) guess();
else if (channel === 'clip') quiz();
else {
  bindHome();
  if (channel === 'broken') {
    showSheet('초대 링크를 확인해 주세요', `
      <p>초대 정보가 빠졌거나 주소가 달라졌어요. 링크의 # 뒤까지 복사해 브라우저에 붙여넣거나 친구가 보낸 QR을 열어 보세요.</p>
      <div class="stack"><button class="primary" id="solo">내 나라 찾기</button></div>`);
    $('solo').onclick = () => startRound();
  }
}
count('visit');
addEventListener('hashchange', () => {
  if (/^#(quiz=|relay=|pair=|invite$|f$|card$|clip3?$)/.test(location.hash)) location.reload();
});
