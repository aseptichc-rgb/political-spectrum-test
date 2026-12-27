// 캐릭터별 공유 페이지(r/<코드>/index.html)와 미리보기 이미지(og.png)를 index.html의 CHARS 구간에서 만든다.
// 캐릭터 이름·문구·그림을 바꾼 뒤 저장소 최상위에서 실행: node tools/make-share.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderAll, shot } from './shot.mjs';

const BASE = 'https://aseptichc-rgb.github.io/political-spectrum-test/';
const src = readFileSync('index.html', 'utf8').match(/\/\* CHARS:START[\s\S]*?CHARS:END \*\//)[0];
const { CH, art } = new Function(src + ';return{CH,art}')();
for (const [code, c] of Object.entries(CH)) {
  const dir = `r/${code.toLowerCase()}`, url = `${BASE}${dir}/`;
  mkdirSync(dir, { recursive: true });
  const title = `나는 ‘${c.n}’, 우리 정치 궁합은 몇 %일까?`, desc = `“${c.q}” 1분, 12문항이면 내 캐릭터와 우리 궁합이 나옵니다.`;
  writeFileSync(`${dir}/index.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>정치 캐릭터 궁합 테스트</title>
<meta name="robots" content="noindex">
<meta name="description" content="${desc}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="정치 캐릭터 궁합 테스트">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${c.n} 캐릭터 그림">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${url}og.png">
<script>location.replace('../../'+location.hash)</script>
</head>
<body><p><a href="../../">정치 캐릭터 궁합 테스트로 이동</a></p></body>
</html>
`);
  shot(`<div style="width:430px;margin:0 60px 0 70px;flex:none">${art(code)}</div><div><div class="k">나의 정치 캐릭터</div>
<div style="font-size:78px;font-weight:800;line-height:1.12;margin:10px 0 16px;color:${c.c}">${c.n.replace(/ (?=\S+$)/, '<br>')}</div>
<div style="font-size:34px;font-weight:600;margin-bottom:36px">“${c.q}”</div><div class="b">우리 궁합은 몇 %일까?</div></div>`, `${dir}/og.png`);
}
const zoo = ['CNFW', 'STOH', 'SNOW', 'CTOH', 'STFW', 'CNOW', 'STFH', 'CTFW', 'SNFW'];
shot(`<div style="flex:1;padding-left:70px"><div class="k">정치 캐릭터 궁합 테스트</div><div style="font-size:88px;font-weight:800;line-height:1.14;margin:14px 0 20px">우리, 정치<br>얘기해도 될까?</div>
<div style="font-size:32px;color:#c9cfd4;margin-bottom:36px">12문항으로 찾는 내 캐릭터와 우리 궁합</div><div class="b">1분이면 나와요</div></div>
<div style="width:500px;margin-right:50px;display:grid;grid-template-columns:repeat(3,1fr);gap:16px">${zoo.map((k) => art(k)).join('')}</div>`, 'og.png');
await renderAll();
console.log('공유 페이지', Object.keys(CH).length, '개와 og.png를 만들었습니다.');
