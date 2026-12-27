// 나라 매칭 공유 페이지(country/r/<나라>/, country/r/duo-<나라>/)와 미리보기 이미지를 country/data.js에서 만든다.
// 저장소 최상위에서 실행: node tools/make-country-share.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { renderAll, shot } from './shot.mjs';

const BASE = 'https://aseptichc-rgb.github.io/political-spectrum-test/country/';
const { C } = new Function(readFileSync('country/data.js', 'utf8') + ';return COUNTRY_DATA')();
const DESC = '제도 12가지를 고르면 1분 만에 나와 맞는 나라, 우리 둘이 같이 살 나라가 나옵니다.';
const plane = '<svg viewBox="0 0 24 24" style="width:110px"><path transform="rotate(90 12 12)" d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z"/></svg>';

const image = (bar, tag, iata, city, line, cta) => `<style>body{background:#ffcb1f;color:#17160f;justify-content:center}</style>
<div style="width:1080px;height:510px;background:#fffdf6;border-radius:36px;overflow:hidden;display:flex;flex-direction:column">
<div style="background:#17160f;color:#ffcb1f;display:flex;justify-content:space-between;padding:18px 48px;font-size:32px;font-weight:700"><span>${bar}</span><span>${tag}</span></div>
<div style="flex:1;display:flex;align-items:center;justify-content:space-between;padding:0 48px">
<div><div style="font-size:180px;font-weight:850;line-height:1">ICN</div><div style="font-size:30px;color:#6a6555">서울</div></div>${plane}
<div style="text-align:right"><div style="font-size:180px;font-weight:850;line-height:1">${iata}</div><div style="font-size:30px;color:#6a6555">${city}</div></div></div>
<div style="border-top:5px dashed #e4ddc8;display:flex;align-items:center;justify-content:space-between;padding:26px 48px"><b style="font-size:46px;font-weight:850">${line}</b><span style="background:#17160f;color:#ffcb1f;border-radius:14px;padding:14px 26px;font-size:29px;font-weight:750;white-space:nowrap">${cta}</span></div></div>`;

function page(dir, title, alt) {
  const url = `${BASE}${dir}/`, out = `country/${dir}`;
  mkdirSync(out, { recursive: true });
  writeFileSync(`${out}/index.html`, `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>나라 매칭 테스트</title>
<meta name="robots" content="noindex">
<meta name="description" content="${DESC}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="나라 매칭 테스트">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${DESC}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${url}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta property="og:locale" content="ko_KR">
<meta name="twitter:card" content="summary_large_image">
<script>location.replace('../../'+location.hash)</script>
</head>
<body><p><a href="../../">나라 매칭 테스트로 이동</a></p></body>
</html>
`);
  return `${out}/og.png`;
}

for (const [cc, c] of Object.entries(C)) {
  const k = cc.toLowerCase(), kr = cc === 'KR';
  shot(image('나의 목적지', '탑승권', c.iata, c.city, kr ? '나는 한국 체질' : `나는 ${c.n} 체질`, '우리 같이 살 나라는?'),
    page(`r/${k}`, kr ? '나는 한국 체질이래. 너는?' : `나는 한국보다 ${c.n} 체질이래. 너는?`, `서울 출발, ${c.city} 도착 탑승권`));
  shot(image('둘이 같이 살 나라', '2인 탑승권', c.iata, c.city, kr ? '우리는 한국에 남기' : `우리는 ${c.n}에서`, '눌러서 일치율 보기'),
    page(`r/duo-${k}`, `우리 둘이 같이 살 나라는 ${kr ? '그냥 한국' : c.n}`, `서울 출발, ${c.city} 도착 2인 탑승권`));
}
shot(image('나라 매칭 테스트', '탑승권', '???', '어디일까요', '내 생각대로라면 어느 나라?', '1분이면 나와요'), 'country/og.png');
await renderAll();
console.log('공유 페이지', Object.keys(C).length * 2, '개와 og.png를 만들었습니다.');
