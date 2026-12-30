// Only the registered production origin can open the Kakao share picker.
let kakaoReady;
function prepareKakao() {
  if (window.Kakao?.isInitialized?.()) return Promise.resolve(true);
  if (kakaoReady) return kakaoReady;
  kakaoReady = new Promise(resolve => {
    const script = document.createElement('script');
    script.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js';
    script.integrity = 'sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
    script.crossOrigin = 'anonymous';
    const fail = () => { script.remove(); kakaoReady = null; resolve(false); };
    const timeout = setTimeout(fail, 8000);
    script.onload = () => {
      clearTimeout(timeout);
      try {
        window.Kakao.init('c375046a35221d57c7419992b722d68c');
        resolve(window.Kakao.isInitialized());
      } catch { fail(); }
    };
    script.onerror = () => { clearTimeout(timeout); fail(); };
    document.head.append(script);
  });
  return kakaoReady;
}

function shareData(mode) {
  const base = hosted ? site : location.href.split(/[?#]/)[0];
  let title = '다시 태어난다면 나는 어느 나라?';
  let description = '8번만 골라 봐. 우리 둘이 같이 살 나라도 찾을 수 있대!';
  let notice = '내 여권 정보 없이 테스트만 보내요.';
  let hash = '#invite';
  let choices;
  let report;
  let group;
  if (mode === 'quiz') {
    const five = topFive(list);
    choices = guessOptions(five);
    hash = challengeHash(five, lengthOfRound);
    title = '셋 중에 내 1위 나라를 맞혀 봐!';
    description = choices.map(nameOf).join(' · ') + '\n너랑 같이 살 나라도 궁금해.';
    notice = '링크와 QR을 가진 사람은 내 상위 5개국과 점수, 문항 수를 볼 수 있어요. 개별 답변은 내 기기에만 남아요.';
  } else if (mode === 'result') {
    title = `내 1위는 ${nameOf(list[0])}! 가치관 ${pct(list[0])} 일치`;
    description = '다시 태어난다면 너는 어느 나라야?';
    notice = '메시지에 1위와 점수가 들어가요. 이미지에는 내 별명과 상위 3개국도 보여요.';
  } else if (mode === 'relay' || (mode === 'reply' && companion.size)) {
    group = nextRelay(list, companion, lengthOfRound);
    const country = nameOf(group.five[0]);
    title = `우리 ${group.size}명이 살 나라는 ${country}!`;
    if (mode === 'relay') {
      hash = challengeHash(group.five, group.length, group.size);
      description = `너까지 ${group.size+1}명이면 바뀔까? 최신 링크로 한 명씩 이어 가자!`;
      notice = '링크와 QR에는 인원, 문항 수, 후보 5개국과 나라별 최저 일치도가 들어가요. 이전 링크보다 낮아진 점수는 내 점수로 보일 수 있어요.';
    } else {
      description = `다 같이 ${group.five[0].score}% 이상 일치! 너희도 해 봐.`;
      notice = '현재 인원과 목적지, 이 나라에서 가장 낮은 일치도를 보여줘요. 링크는 새 테스트를 열어요.';
    }
  } else if (mode === 'reply') {
    report = pairReport(list, companion.five);
    title = `우리 둘이 살 나라는 ${nameOf(report.best)}!`;
    description = `너는 ${nameOf(companion.five[0])}, 나는 ${nameOf(list[0])}. 상위 5개국 중 ${report.overlap}개가 겹쳤어!`;
    notice = '두 사람의 1위와 공통 후보 수, 같이 살 나라를 보여줘요.';
  }
  // Crawlers fetch a static preview. The result remains in the fragment.
  const interactive = mode === 'quiz' || mode === 'relay';
  const url = interactive && hosted ? site + mode + '/' + hash : base + hash;
  const cardUrl = interactive ? url : base + '#card';
  const text = title + '\n' + description;
  return {mode, title, description, notice, text, url, cardUrl, report, choices, group};
}

function sendKakao(data) {
  const link = {webUrl: data.url, mobileWebUrl: data.url};
  window.Kakao.Share.sendDefault({
    objectType: 'feed',
    content: {
      title: data.title, description: data.description,
      imageUrl: site + ({quiz:'quiz-og.png', relay:'relay-og.png'}[data.mode] || 'og.png'),
      imageWidth: 1200, imageHeight: 630, link
    },
    buttons: [{title: {quiz:'친구의 나라 맞히기', relay:'릴레이 이어 하기'}[data.mode] || '내 나라 찾기', link}]
  });
}

async function copyMessage(message, input, status) {
  try {
    await navigator.clipboard.writeText(message);
    status.textContent = '복사했어요. 친구와의 대화에 붙여넣으세요.';
  } catch {
    input.hidden = false;
    input.value = message;
    input.focus();
    input.select();
    status.textContent = '선택된 문구를 복사해서 보내세요.';
  }
}

function openShare(mode, imageOnly = false) {
  const data = shareData(mode);
  const title = {quiz:'친구에게 퀴즈 보내기', result:'내 여권 공유하기', hidden:'결과 없이 초대하기',
    reply:data.group ? '단톡방에 결과 보내기' : '둘의 결과 보내기', relay:'단톡방 릴레이'}[mode];
  const showLink = !imageOnly && !filePreview;
  showSheet(imageOnly ? '여권 이미지 저장' : title, `
    ${imageOnly ? '' : `<div class="share-preview">${data.text}</div>`}
    <p>${data.notice}</p>
    ${filePreview ? '<p>파일 미리보기에서는 이미지와 한 기기 비교를 이용할 수 있어요. 초대 링크와 QR은 웹에서 열면 생겨요.</p>' : ''}
    <div class="stack">
      ${showLink && hosted ? '<button id="kakao" disabled><span class="bubble" aria-hidden="true"></span>카카오톡으로 보내기</button>' : ''}
      ${showLink && navigator.share ? `<button id="native">${icon('send')} 다른 앱으로 공유</button>` : ''}
      ${showLink ? `<button id="copy">${icon('copy-icon')} 문구와 링크 복사</button>` : ''}
      ${mode === 'relay' ? `<button id="relay-local">${icon('people')} 이 기기로 이어 하기</button>` : ''}
    </div>
    <p role="status" id="share-status"></p>
    <textarea id="share-copy" aria-label="공유 문구와 링크" readonly hidden></textarea>
    <img hidden id="image-preview" alt="공유 이미지 미리보기">
    <div class="stack">
      <button id="download" class="${imageOnly ? 'primary' : ''}" disabled>${icon('save-icon')} 이미지 저장</button>
      <button id="send-image" hidden>${icon('send')} 이미지로 보내기</button>
    </div>
    <p class="caption" id="save-help" hidden>저장 창이 뜨지 않으면 이미지를 길게 눌러 저장하세요.</p>`);
  const status = $('share-status');
  const preview = $('image-preview');
  const input = $('share-copy');
  const copy = () => copyMessage(data.text + '\n' + data.url, input, status);
  const trackShare = () => count('share', mode);
  if ($('relay-local')) $('relay-local').onclick = confirmRelay;
  if ($('copy')) $('copy').onclick = () => { trackShare(); copy(); };
  if ($('native')) $('native').onclick = async () => {
    trackShare();
    try { await navigator.share({title: data.title, text: data.text, url: data.url}); }
    catch (error) { if (error.name !== 'AbortError') await copy(); }
  };
  const kakao = $('kakao');
  if (kakao) {
    prepareKakao().then(ready => {
      kakao.hidden = !ready;
      kakao.disabled = !ready;
    });
    kakao.onclick = () => {
      trackShare();
      try { sendKakao(data); }
      catch { status.textContent = '카카오톡을 열지 못했어요. 링크를 복사해서 보내세요.'; }
    };
  }
  drawCard(data).then(canvas => {
    if (!preview.isConnected) return;
    preview.src = canvas.toDataURL('image/png');
    preview.hidden = false;
    $('save-help').hidden = false;
    const fileName = `passport-${mode}.png`;
    $('download').disabled = false;
    $('download').onclick = () => {
      count('save');
      const a = document.createElement('a');
      a.href = preview.src;
      a.download = fileName;
      a.click();
    };
    if (!navigator.canShare || !navigator.share) return;
    canvas.toBlob(blob => {
      if (!preview.isConnected || !blob) return;
      const files = [new File([blob], fileName, {type:'image/png'})];
      if (!navigator.canShare({files})) return;
      $('send-image').hidden = false;
      $('send-image').onclick = async () => {
        trackShare();
        try { await navigator.share({files}); }
        catch (error) {
          if (error.name !== 'AbortError') status.textContent = '이미지를 저장한 뒤 공유해 보세요.';
        }
      };
    }, 'image/png');
  }).catch(() => {
    if (!preview.isConnected) return;
    $('download').hidden = true;
    status.textContent = '이미지를 만들지 못했어요. 공유 창을 다시 열어 주세요.';
  });
}

async function drawCard(data) {
  await Promise.all([document.fonts.ready, $('travellers').decode(), $('flags').decode()]);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  const ink = '#142239', blue = '#225de5', paper = '#fffbef';
  function line(text, size, y, color = ink, weight = 800, width = 866) {
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px "Boarding Sans", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    ctx.fillText(text, 540, y, width);
  }
  function frame(x, y, w, h, radius, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.stroke();
  }
  function art(index, y, size) {
    const sheet = $('travellers');
    const cell = sheet.naturalWidth / 3;
    ctx.drawImage(sheet, index%3*cell, Math.floor(index/3)*cell, cell, cell, (1080-size)/2, y, size, size);
  }
  function flagAt(c, x, y) {
    const i = supported.get(c.code);
    ctx.drawImage($('flags'), i%10*96, Math.floor(i/10)*72, 96, 72, x, y, 80, 60);
    ctx.strokeStyle = '#14223938';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 80, 60);
  }
  ctx.fillStyle = blue;
  ctx.fillRect(0, 0, 1080, 1920);
  frame(60, 92, 960, 1748, 64, ink);
  frame(60, 78, 960, 1748, 64, paper);
  line('가치관 여권', 48, 205, blue, 900);
  if (data.mode === 'result') {
    const profile = persona(answers);
    line(nameOf(list[0]), 135, 390, ink, 900, 820);
    line(`${pct(list[0])} 일치 · 50개국 중 1위`, 46, 481, blue);
    art(profile.art, 525, 394);
    line(profile.name, 60, 1000);
    frame(124, 1060, 832, 282, 33, '#fff0bb');
    list.slice(0, 3).forEach((c, i) => {
      flagAt(c, 191, 1086+i*84);
      line(nameOf(c), 41, 1132+i*84, ink, 780, 440);
      ctx.textAlign = 'right';
      ctx.fillText(pct(c), 882, 1132+i*84);
    });
  } else if (data.mode === 'quiz') {
    line('내 1위 나라를', 95, 373, ink, 900);
    line('맞혀 봐!', 113, 510, blue, 900);
    art(7, 537, 366);
    data.choices.forEach((c, i) => {
      frame(152, 937+i*138, 776, 114, 32, '#fff0bb');
      flagAt(c, 216, 964+i*138);
      line(nameOf(c), 50, 1012+i*138, ink, 820, 443);
    });
  } else if (data.group) {
    const {size, five} = data.group;
    line(`우리 ${size}명이 살 나라는`, 75, 370);
    line(nameOf(five[0]) + '!', 126, 531, blue, 900);
    art(6, 573, 463);
    if (data.mode === 'relay') {
      line(`너까지 ${size+1}명이면 바뀔까?`, 66, 1164);
      line('최신 링크로 한 명씩 이어 가자!', 48, 1277, blue);
    } else {
      line(`모두 ${five[0].score}% 이상 일치!`, 65, 1164);
      line('단톡방 릴레이 · 같이 살 나라 찾기', 48, 1277, blue);
    }
  } else if (data.mode === 'reply') {
    line('우리 둘이 살 나라는', 70, 370);
    line(nameOf(data.report.best), 127, 534, blue, 900);
    art(6, 584, 465);
    line(`${nameOf(companion.five[0])} × ${nameOf(list[0])}`, 60, 1175);
    line(`상위 5개국 중 ${data.report.overlap}개가 겹쳐요`, 48, 1289, blue);
  } else {
    line('다시 태어난다면', 89, 395, ink, 900);
    line('나는 어느 나라?', 103, 534, blue, 900);
    art(6, 615, 533);
    line('8번의 선택으로 만나는 세계 50개국', 48, 1275);
  }
  ctx.strokeStyle = '#14223977';
  ctx.lineWidth = 4;
  ctx.setLineDash([16,14]);
  ctx.beginPath();
  ctx.moveTo(68, 1388);
  ctx.lineTo(1012, 1388);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!filePreview) {
    const qr = encodeQR(data.cardUrl, {ecc: 'M', border: 4});
    const moduleSize = Math.floor(276 / qr.size);
    const side = qr.size * moduleSize;
    const left = (1080-side)/2;
    ctx.fillStyle = 'white';
    ctx.fillRect(left, 1420, side, side);
    ctx.fillStyle = ink;
    qr.data.forEach((row,y) => row.forEach((filled,x) => {
      if (filled) ctx.fillRect(left+x*moduleSize, 1420+y*moduleSize, moduleSize, moduleSize);
    }));
    line({quiz:'QR로 정답 확인하고 같이 살 나라 찾기', relay:'QR로 단톡방 릴레이 이어 가기'}[data.mode] || 'QR로 내 나라 찾기', 37, 1761, ink, 750);
  } else {
    line('다시 태어난다면 너는 어느 나라?', 48, 1586);
    line('가치관 여권 · 50개국', 40, 1670, blue);
  }
  return canvas;
}
