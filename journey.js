// The rapid round is a different presentation of the same 16-column model.
// The order of each choice list always matches questions[i][4].
const scenes = {
  1: {
    art: 0, prompt: '퇴근이냐, 월급이냐. 딱 하나 고른다면?',
    note: '주 5일, 9시 출근에 점심은 한 시간. 주 40시간을 기준으로 일한 만큼 월급을 받아요.',
    labels: ['매일 오후 5시 칼퇴', '금요일만 일찍', '딱 기본만', '조금 더 벌래', '월급 20% 더 받기']
  },
  0: {
    art: 1, prompt: '사장님이 된 나. 신입한테도 연차를 며칠 줄까?',
    note: '나도 직원도 똑같이 쉬어요. 주 5일 근무, 1년을 채운 뒤 보장할 유급휴가예요.',
    labels: ['법으로는 0일', '2주', '3주', '4주', '5주', '6주']
  },
  2: {
    art: 2, prompt: '내 국밥 한 그릇에 세금을 얼마나 붙일까?',
    note: '세금 빼고 만 원짜리 국밥이에요. 더 걷을수록 공공서비스에 쓸 돈이 늘어요.',
    labels: ['10,500원', '11,000원', '11,500원', '12,000원', '12,500원']
  },
  14: {
    art: 3, prompt: '퇴근 후 햇빛 한 시간, 아침잠이랑 바꿀래?',
    note: '여름엔 시계를 한 시간 앞당기고 가을에 되돌리는 서머타임 이야기예요.',
    labels: ['내 알람은 건드리지 마', '해 질 때까지 더 놀래'],
    hints: ['사계절 같은 시간', '여름엔 시계를 한 시간 앞으로']
  },
  13: {
    art: 5, prompt: '우리 집 에어컨, 원전 전기도 쓸까?',
    note: '전기를 만들 때 탄소 배출은 적지만 방사성 폐기물을 관리해야 해요.',
    labels: ['다른 에너지로 채울래', '원전도 함께 쓸래'],
    hints: ['국내 상업 원전 없이 운영', '국내 상업 원전 가동']
  },
  15: {
    art: 4, prompt: '교복 입고 투표소에 가도 될까?',
    note: '우리 동네 국회의원을 뽑는 첫 한 표, 만 몇 살부터 주고 싶어요?'
  },
  8: {
    art: 6, prompt: '투표 안 하고 놀러 간다는 친구. 한마디 한다면?',
    note: '찍고 싶은 후보가 없다면 빈 표를 낼 수 있어요. 투표 참여를 법으로 정할까요?',
    labels: ['“네가 정하는 거지!”', '“그래도 투표는 해야지!”'],
    hints: ['투표는 각자 선택', '투표 참여를 의무로']
  },
  4: {
    art: 8, prompt: '연봉 100억이 된 나. 마지막 1억에 세금은 얼마?',
    note: '최고 소득 구간에 들어간 뒤 더 번 1억 원에 적용할 세율을 정해요.',
    labels: ['1천만 원', '2천만 원', '3천만 원', '4천만 원', '5천만 원', '6천만 원']
  }
};

function persona(answers) {
  const [leave, hours, tax] = answers;
  if (leave >= 25 && hours != null && hours <= 38)
    return {art: 1, name: '휴가가 본업인 여행가', line: '퇴근길에 다음 휴가를 예약하는 중.'};
  if (hours >= 44 && leave >= 20)
    return {art: 8, name: '몰아서 노는 큰손', line: '일할 때 빡세게, 쉴 때는 한 달 살기.'};
  if (hours >= 44)
    return {art: 0, name: '통장 잔고 수집가', line: '내가 제일 좋아하는 알림은 월급 입금.'};
  if (hours != null && hours < 40 && answers[14] === 1)
    return {art: 3, name: '노을 사냥꾼', line: '퇴근하고도 해가 떠 있어야 하루가 시작돼.'};
  if (hours != null && hours < 40)
    return {art: 0, name: '칼퇴 수호대장', line: '퇴근 시간 1분 전, 이미 가방은 어깨에.'};
  if (leave >= 25)
    return {art: 1, name: '징검다리 연휴 설계자', line: '새 달력 받으면 빨간 날부터 세는 편.'};
  if (tax != null && tax <= 10)
    return {art: 2, name: '점심값 지킴이', line: '천 원의 차이? 그게 다 내 계란 추가인데.'};
  if (answers[8] === 1)
    return {art: 4, name: '단톡방 투표 요정', line: '투표했어? 우리 만나기 전에 한 표부터.'};
  if (answers[14] === 1)
    return {art: 3, name: '저녁 햇살 수집가', line: '오늘의 약속은 해가 지기 전 한강에서.'};
  return {art: 7, name: '일상의 균형술사', line: '월급도 퇴근도 포기 못 해. 딱 중간으로!'};
}

function choiceValue(index, option) {
  const question = questions[index];
  return question[5] ? question[4][option] : option;
}

// A local "what if" changes one answer at a time. Try nearby choices first.
function detour(answers, currentCode) {
  for (let distance = 1; distance <= 5; distance++) {
    for (const i of sequence) {
      if (answers[i] == null) continue;
      const options = questions[i][4].map((_, j) => choiceValue(i, j));
      const selected = options.indexOf(answers[i]);
      for (const position of [selected + distance, selected - distance]) {
        if (options[position] == null) continue;
        const changed = answers.slice();
        changed[i] = options[position];
        const winner = rank(changed)[0];
        if (winner.code !== currentCode) return {index: i, changed, winner};
      }
    }
  }
  return null;
}

const supported = new Map(countries.map(([code], index) => [code, index]));

function topFive(results) {
  return results.slice(0, 5).map(({code, score}) => ({code, score: Math.round(score)}));
}

// Keep links self-contained. Base64 prevents accidental spoilers in the URL.
// Anyone with the link can read the five published ranks and the round length.
// Only the five per-country minimums continue into the next group round.
// A relay stores neither a list of participants nor their separate results.
const relayLimit = 10;
function challengeHash(five, length, size) {
  const packed = five.map(c => c.code + c.score).join('.');
  const prefix = size ? '#relay=' : '#quiz=';
  return prefix + btoa((size ? size + ':' : '') + length + ':' + packed).replace(/=+$/, '');
}

function parseInvite(hash) {
  let payload;
  let length = questions.length;
  let size;
  if (hash.startsWith('#pair=')) {
    payload = hash.slice(6);
  } else if (/^#(quiz|relay)=[a-zA-Z0-9+/]{20,46}$/.test(hash)) {
    let decoded;
    try { decoded = atob(hash.split('=')[1]); } catch { return null; }
    if (hash.startsWith('#relay=')) {
      const group = /^([2-9]):(.+)$/.exec(decoded);
      if (!group) return null;
      size = Number(group[1]);
      decoded = group[2];
    }
    const parts = /^(8|16):(.+)$/.exec(decoded);
    if (!parts) return null;
    length = Number(parts[1]);
    payload = parts[2];
  } else {
    return null;
  }
  if (!/^([A-Z]{2}\d{1,3}\.){4}[A-Z]{2}\d{1,3}$/.test(payload)) return null;
  const five = payload.split('.').map(s => ({code: s.slice(0, 2), score: Number(s.slice(2))}));
  if (new Set(five.map(c => c.code)).size !== 5) return null;
  if (!five.every(c => supported.has(c.code) && c.score <= 100)) return null;
  if (size) {
    if (five.some((c,i) => i && c.score > five[i-1].score)) return null;
    return {five, length, size};
  }
  return {five, length, legacy: hash.startsWith('#pair=')};
}

function guessOptions(five) {
  return five.slice(0, 3).sort((a,b) => nameOf(a).localeCompare(nameOf(b), 'ko'));
}

function pairReport(results, five, relay = false) {
  const rows = five.map(friend => {
    const place = results.findIndex(r => r.code === friend.code);
    const mine = relay ? Math.round(results[place].score) : results[place].score;
    return {
      code: friend.code, mine, theirs: friend.score,
      place: place + 1, score: Math.min(mine, friend.score)
    };
  });
  const overlap = rows.filter(row => row.place <= 5).length;
  const friendPlace = rows[0].place;
  // Once a group has formed, a tie keeps the previous order, so joining
  // without lowering any minimum cannot change the destination.
  rows.sort((a,b) => b.score - a.score || (relay ? 0 : b.mine + b.theirs - a.mine - a.theirs));
  return {rows, overlap, friendPlace, best: rows[0]};
}

function nextRelay(results, previous, length) {
  const size = (previous.size || 1) + 1;
  const {rows} = pairReport(results, previous.five, Boolean(previous.size));
  return {five: topFive(rows), length, size};
}

// Reproduce both fictional profiles from the videos using the ordinary scorer.
function videoRelay() {
  const shortDay = Array(questions.length).fill(null);
  const choices = [35, 25, 10, 1, 1, 18, 0, 40];
  choices.forEach((v, i) => { shortDay[sequence[i]] = v; });
  const longDay = shortDay.slice();
  longDay[1] = 48;
  return nextRelay(rank(longDay), {five: topFive(rank(shortDay))}, quickLength);
}
