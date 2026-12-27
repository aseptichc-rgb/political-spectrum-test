// country/data.js 검사. 형식과 채점은 항상, 출처 링크는 --links를 줄 때만 확인한다.
import { readFileSync } from 'node:fs';
const { C, Q } = new Function(readFileSync('country/data.js', 'utf8') + ';return COUNTRY_DATA')();
const CC = Object.keys(C), bad = [];
for (const q of Q) {
  if (CC.some((c) => !q.at[c]) || Object.keys(q.at).length !== CC.length) bad.push(`${q.t}: 나라 누락`);
  for (const [c, x] of Object.entries(q.at)) {
    if (!(x[0] >= 0 && x[0] <= q.o.length - 1 && x[0] * 2 % 1 === 0) || !x[1] || !x[2] || !/^https:\/\//.test(x[3])) bad.push(`${q.t} ${c}`);
  }
  // 아무 나라도 가깝지 않은 보기가 있으면 고르는 사람이 손해를 본다.
  q.o.forEach((_, k) => CC.some((c) => Math.abs(q.at[c][0] - k) <= .5) || bad.push(`${q.t}: ${k}번 보기에 해당하는 나라 없음`));
}
const pct = (a, c) => a.reduce((s, v, j) => s + 1 - Math.abs(v - Q[j].at[c][0]) / (Q[j].o.length - 1), 0) / Q.length * 100;
const top = (a) => CC.reduce((b, c) => (pct(a, c) > pct(a, b) + 1e-9 ? c : b));
for (const c of CC) { const a = Q.map((q) => Math.round(q.at[c][0])), t = top(a); if (t !== c) bad.push(`${c} 제도대로 답했는데 ${t}`); }
const n = 40000, cnt = {}; let sum = 0;
for (let i = 0; i < n; i++) { const a = Q.map((q) => Math.floor(Math.random() * q.o.length)), t = top(a); cnt[t] = (cnt[t] || 0) + 1; sum += pct(a, t); }
console.log('무작위 답의 1위 비율:', CC.map((c) => `${C[c].n} ${((cnt[c] || 0) / n * 100).toFixed(0)}%`).join(', '), '· 1위 평균 일치율', (sum / n).toFixed(0) + '%');
if (process.argv.includes('--links')) {
  const urls = [...new Set(Q.flatMap((q) => Object.values(q.at).map((x) => x[3])))], out = [];
  await Promise.all(Array.from({ length: 12 }, async () => {
    for (let u; (u = urls.pop()); ) {
      try {
        const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
        r.body?.cancel(); if (!r.ok) out.push(`${r.status} ${u}`);
      } catch (e) { out.push(`${e.cause?.code || e.name} ${u}`); }
    }
  }));
  console.log(out.length ? '직접 확인할 링크:\n' + out.join('\n') : '모든 링크가 열립니다.');
}
console.log(bad.length ? '문제:\n' + bad.join('\n') : '형식과 채점 이상 없음');
process.exitCode = bad.length ? 1 : 0;
