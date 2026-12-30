// 1200×630 미리보기 이미지를 Chrome으로 찍는다. shot()으로 모아 두고 renderAll()에서 4장씩 동시에 만든다.
// Chrome이 다른 곳에 있으면 CHROME 환경 변수로 경로를 준다. 글꼴 때문에 인터넷 연결이 필요하다.
import { execFile } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tmp = mkdtempSync(join(tmpdir(), 'og-'));
const run = promisify(execFile), jobs = [];
export const shot = (html, out) => jobs.push([html, out]);

// Chrome 프로필은 동시에 쓸 수 없으므로 작업자마다 따로 둔다.
async function render(html, out, w) {
  const f = join(tmp, `p${w}.html`);
  const fontLink = html.includes('@font-face') ? '' : '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable.min.css">';
  writeFileSync(f, `<!DOCTYPE html><meta charset="utf-8">${fontLink}
<style>*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0f1419;color:#f2efe8;font-family:"Pretendard Variable";word-break:keep-all;letter-spacing:-.03em;display:flex;align-items:center;overflow:hidden}
svg{display:block;width:100%;height:auto}.k{font-size:30px;font-weight:600;color:#9aa4ae}.b{display:inline-block;background:#f2efe8;color:#0f1419;border-radius:99px;padding:16px 34px;font-size:32px;font-weight:750}</style>${html}`);
  await run(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(tmp, 'c' + w)}`, '--window-size=1200,630', '--virtual-time-budget=15000', `--screenshot=${resolve(out)}`, pathToFileURL(f).href]);
}

export const renderAll = () => Promise.all([0, 1, 2, 3].map(async (w) => {
  for (let j; (j = jobs.shift()); ) await render(...j, w);
}));
