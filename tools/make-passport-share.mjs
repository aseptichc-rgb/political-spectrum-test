// Regenerate 1200×630 link previews from the bundled artwork.
import {readFileSync} from 'node:fs';
import {renderAll, shot} from './shot.mjs';

const resource = (file, type) => `data:${type};base64,${readFileSync('assets/' + file).toString('base64')}`;
const logo = resource('passport.svg','image/svg+xml');
const art = resource('boarding.webp','image/webp');
const sprites = resource('travellers.webp','image/webp');
const font = resource('boarding.woff2','font/woff2');
const styles = `<style>
  @font-face{font-family:Boarding;src:url('${font}');font-weight:100 900}
  body{font-family:Boarding,sans-serif;background:#fffbef;color:#142239;padding:0 68px;justify-content:space-between}
  .brand{display:flex;align-items:center;font-size:35px;font-weight:900;letter-spacing:-2px;gap:9px}
  .brand img{width:55px}
  h1{font-size:84px;font-weight:900;letter-spacing:-5px;line-height:1.15;margin:36px 0 51px}
  em{color:#225de5;font-style:normal;position:relative}
  em::after{content:'';position:absolute;inset:auto 2% -.13em 0;height:.2em;border-top:.1em solid #ffcb45;transform:rotate(-2deg);border-radius:70% 50% 0 0;z-index:-1}
  .ticket{display:inline-block;color:white;padding:18px 32px;font-size:32px;font-weight:760;border:3px solid #142239;border-radius:22px;background:#225de5;box-shadow:0 5px #142239}
  .friend{width:490px;height:490px;background:url('${sprites}') 50% 100% / 300% 300%}
  .group{background-position:0 100%}
</style>`;
const brand = `<div class="brand"><img src="${logo}">가치관 여권</div>`;
shot(`${styles}<div>${brand}<h1>다시 태어난다면<br>나는 <em>어느 나라?</em></h1>
  <div class="ticket">세계 50개국 · 8번의 선택</div></div><img src="${art}" width="505">`,'og.png');
shot(`${styles}<div>${brand}<h1>셋 중에 내 1위<br><em>맞혀 봐!</em></h1>
  <div class="ticket">둘이 살 나라도 찾아보기</div></div><div class="friend"></div>`,'quiz-og.png');
shot(`${styles}<div>${brand}<h1>너까지 끼면<br><em>어느 나라?</em></h1>
  <div class="ticket">단톡방 릴레이 이어 하기</div></div><div class="friend group"></div>`,'relay-og.png');
await renderAll();
