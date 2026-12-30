// 판정 구간별 공유 페이지(r/0~4/index.html)와 미리보기 이미지(og.png), 첫 화면 미리보기(og.png)를 만든다.
// 문구나 그림을 바꾼 뒤 저장소 최상위에서 실행: node tools/make-share.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { renderAll, shot } from './shot.mjs';

const BASE = 'https://aseptichc-rgb.github.io/political-spectrum-test/', SITE = '정치 성향 테스트';
const NAMES = ['극좌', '중도좌파', '중도', '중도우파', '극우'], COL = ['#1aa39b', '#7cc7bd', '#9aa3ab', '#e3b56a', '#d1862a'];
const SEG = [[-100, -50], [-50, -15], [-15, 15], [15, 50], [50, 100]];
const pt = (s, r) => { const a = Math.PI * (1 - (s + 100) / 200); return `${(250 + r * Math.cos(a)).toFixed(1)} ${(250 - r * Math.sin(a)).toFixed(1)}`; };

// on이 없으면 모든 구간을 같은 밝기로 그리고 바늘 자리에 물음표를 둔다.
const dial = (on) => `<svg viewBox="0 0 500 300" style="width:520px;flex:none;margin-right:60px">${SEG.map(([a, b], k) =>
  `<path d="M${pt(a + 0.8, 195)}A195 195 0 0 1 ${pt(b - 0.8, 195)}" fill="none" stroke="${COL[k]}" stroke-width="${k === on ? 66 : 50}" opacity="${on === undefined || k === on ? 1 : 0.4}"/>`).join('')}${on === undefined
  ? '<text x="250" y="250" text-anchor="middle" font-size="120" font-weight="800" fill="#f2efe8">?</text>'
  : `<path d="M250 250L${pt((SEG[on][0] + SEG[on][1]) / 2, 140)}" stroke="#f2efe8" stroke-width="10" stroke-linecap="round"/><circle cx="250" cy="250" r="19" fill="#f2efe8"/>`}</svg>`;

// 이 페이지 주소에는 판정 구간이 들어 있다. 옮겨 간 페이지의 광고가 알 수 없도록 no-referrer를 둔다.
NAMES.forEach((name, k) => {
  const dir = `r/${k}`, url = `${BASE}${dir}/`;
  mkdirSync(dir, { recursive: true });
  const title = `내 정치 성향은 ‘${name}’, 너는 어디쯤일까?`, desc = '1분, 12문항이면 내 정치 성향이 좌우 어디쯤인지 나옵니다.';
  writeFileSync(`${dir}/index.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${SITE}</title>
<meta name="robots" content="noindex">
<meta name="description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${SITE}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="바늘이 ‘${name}’ 구간을 가리키는 좌우 계기판">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${url}og.png">
<meta name="referrer" content="no-referrer">
<script>location.replace('../../'+(location.hash||'#from=${k}'))</script>
</head>
<body><p><a href="../../">${SITE}로 이동</a></p></body>
</html>
`);
  shot(`<div style="flex:1;padding-left:70px"><div class="k">나의 정치 성향</div><div style="font-size:124px;font-weight:800;line-height:1.15;margin:12px 0 40px;color:${COL[k]}">${name}</div><div class="b">너는 어디쯤일까?</div></div>${dial(k)}`, `${dir}/og.png`);
});
shot(`<div style="flex:1;padding-left:70px"><div class="k">${SITE}</div><div style="font-size:84px;font-weight:800;line-height:1.14;margin:14px 0 20px">나는 좌우<br>어디쯤일까?</div>
<div style="font-size:32px;color:#c9cfd4;margin-bottom:36px;white-space:nowrap">12문항으로 보는 내 정치 성향</div><div class="b">1분이면 나와요</div></div>${dial()}`, 'classic-og.png');
await renderAll();
console.log('공유 페이지', NAMES.length, '개와 og.png를 만들었습니다.');
