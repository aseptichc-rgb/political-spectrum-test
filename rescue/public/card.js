import { $, esc, modal, toast, formatTime } from './ui.js';
const popup = $('#download');
$('#close-save').onclick = () => popup.close();
let url;
popup.addEventListener('close', () => {
  if (url) URL.revokeObjectURL(url);
  url = null;
  $('#preview').removeAttribute('src');
  $('#get').removeAttribute('href');
});

const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export async function challenge(scene, duel) {
  const link = new URL('/', location.href);
  if (duel) link.searchParams.set('duel', duel.id);
  else link.searchParams.set('scene', scene.id);
  const title = '10초 수습왕';
  const text = duel
    ? `이 한 줄은 ${duel.score}점! 너는 10초 안에 몇 점 받을 수 있어?`
    : `‘${scene.sent}’ 이걸 ${scene.room}에 보냈어. 넌 10초 안에 뭐라고 할래?`;
  const showLink = () =>
    modal(
      duel ? '점수 대결 도전장' : '같은 문제로 도전하기',
      `<p>${
        duel
          ? `공개한 한 줄의 점수(${duel.score}점)부터 보여 줘. 친구도 채점을 마치면 두 답변을 나란히 볼 수 있어.`
          : '이 링크에는 문제만 담겨 있어. 네 답변은 보내지 않아.'
      }</p>
    <input id="copy" aria-label="도전 링크" readonly value="${esc(link.href)}">
    <small>${local ? '이 주소는 지금 이 컴퓨터에서만 열려. 배포한 주소로 접속하면 친구에게도 보낼 수 있어.' : '주소를 복사해서 친구에게 보내 봐.'}</small>`,
      '링크 복사',
      async () => {
        try {
          await navigator.clipboard.writeText(link.href);
          toast('문제 링크를 복사했어.');
        } catch {
          showLink();
          $('#copy').select();
        }
      }
    );
  if (!local && navigator.share) {
    try {
      await navigator.share({ title, text, url: link.href });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  showLink();
}

const navy = '#16172f',
  blue = '#4146ee',
  lime = '#d8ff48';
function drawCard(result) {
  const { scene, grade, answer } = result;
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const ctx = c.getContext('2d');
  function rect(x, y, w, h, r, fill, stroke = false) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = navy;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }
  const font = (size, weight = 750) =>
    (ctx.font = weight + ' ' + size + 'px Rescue, system-ui, "Malgun Gothic", sans-serif');
  function line(text, x, mid, width, size, color = navy, weight = 750, align = 'left') {
    font(size, weight);
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, mid, width);
  }
  function wrap(text, x, mid, width, size, maxLines, color) {
    const chars = Array.from(text);
    const lines = [];
    // Preserve emoji clusters by using a whole line when space allows.
    for (; size >= 24; size -= 2) {
      font(size, 800);
      lines.length = 0;
      let current = '';
      for (const char of chars) {
        if (current && ctx.measureText(current + char).width > width) {
          lines.push(current);
          current = '';
        }
        current += char;
      }
      if (current) lines.push(current);
      if (lines.length <= maxLines) break;
    }
    if (lines.length > maxLines) lines.splice(maxLines - 1, Infinity, lines.slice(maxLines - 1).join(''));
    lines.forEach((s, i) =>
      line(s, x, mid + (i - (lines.length - 1) / 2) * size * 1.27, width, size, color, 800)
    );
  }
  function face(n, x, y, size) {
    const sprite = $('#cast'),
      half = sprite.naturalWidth / 2;
    ctx.drawImage(sprite, (n % 2) * half, Math.floor(n / 2) * half, half, half, x, y, size, size);
  }
  rect(0, 0, 1080, 1350, 0, '#eeefff');
  for (let x = 10; x < 1080; x += 32) for (let y = 10; y < 1350; y += 32) rect(x, y, 3, 3, 1, '#cdcfee');
  rect(65, 66, 300, 79, 38, lime, true);
  line('10초 수습왕', 215, 107, 250, 43, navy, 900, 'center');
  line('잘못 보냈다!', 65, 227, 700, 98, navy, 900);
  face(0, 766, 27, 262);
  rect(63, 318, 954, 707, 45, navy);
  rect(63, 306, 954, 707, 45, '#fff', true);
  line(scene.room + ' · 가상 채팅', 114, 375, 700, 38, navy, 840);
  line('읽음', 962, 467, 100, 24, '#575a76', 700, 'right');
  line('나', 117, 466, 130, 32, '#575a76');
  line(scene.sent, 262, 467, 602, 49, navy);
  line(scene.who, 117, 553, 134, 32, '#575a76');
  line(scene.reaction, 262, 553, 685, 45);
  rect(109, 632, 862, 171, 32, blue);
  wrap(answer, 151, 717, 780, 57, 2, '#fff');
  face(scene.face, 100, 830, 148);
  line(scene.who + '의 AI 답장', 267, 848, 660, 27, '#54566b', 690);
  wrap(grade.comeback, 267, 927, 693, 38, 3, navy);
  line('Gemini 채점', 74, 1096, 510, 35, blue, 810);
  line(grade.total + '점', 65, 1191, 430, 133, blue, 900);
  line(
    result.auto ? '시간 종료 · 자동 제출' : formatTime(result.elapsed) + ' 만에 제출',
    998,
    1101,
    480,
    35,
    navy,
    720,
    'right'
  );
  line('너라면 뭐라고 할래?', 998, 1199, 557, 54, navy, 890, 'right');
  line(
    local ? '10초 안에 한 줄로 수습해 봐!' : location.host + '/?scene=' + scene.id,
    998,
    1283,
    907,
    30,
    '#555675',
    720,
    'right'
  );
  return c;
}

export async function preview(result) {
  try {
    await Promise.all([document.fonts.ready, $('#cast').decode()]);
    const blob = await new Promise(resolve => drawCard(result).toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('card');
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    $('#preview').src = $('#get').href = url;
    popup.showModal();
  } catch {
    toast('카드를 만들지 못했어. 잠시 후 다시 시도해 줘.');
  }
}
