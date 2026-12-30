const fs=require('node:fs'),assert=require('node:assert/strict')
const source = ['atlas.js','policy.js','match.js','journey.js']
  .map(file => fs.readFileSync(file,'utf8')).join('\n');
const {rank, countries, questions, sequence, borders, sources, quickLength, choiceValue,
       scenes, persona, detour, topFive, pairReport, challengeHash, parseInvite, nextRelay, relayLimit, videoRelay} = Function(source + `
  return {rank, countries, questions, sequence, borders, sources, quickLength, choiceValue,
          scenes, persona, detour, topFive, pairReport, challengeHash, parseInvite, nextRelay, relayLimit, videoRelay};
`)();
assert.equal(new Set(countries.map(c=>c[0])).size,50)
assert.equal(new Set(sequence).size,16)
assert.equal(sources.length,16)
for(const [code,id,data] of countries){
 assert(code!=='KR'&&id!=='KOR'&&borders[id])
 assert.equal(data.length,16)
 assert(data.filter(v=>v!=null).length>=12)
 data.forEach((v,i)=>assert(v==null||questions[i][5]||v===0||v===1))
 assert.equal(rank(data).find(c=>c.code===code).score,100)
}
let winners=new Set()
for(let n=0;n<1000;n++){
 let v=n+27,answers=questions.map((q,i)=>{v=(v*16807)%2147483647;let j=v%q[4].length;return q[5]?q[4][j]:j})
 const result=rank(answers)
 assert.equal(result.length,50)
 result.forEach((r,i)=>assert(r.score>=0&&r.score<=100&&(!i||r.score<=result[i-1].score)))
 winners.add(result[0].code)
}
assert(winners.size>10)
console.log('50 countries, 1000 profiles, distinct winners:',winners.size)

assert.equal(quickLength, 8);
const answers = Array(questions.length).fill(null);
let profiles = 0;
const quickWinners = new Set();
function play(position) {
  if (position < quickLength) {
    const index = sequence[position];
    const options = questions[index][4];
    assert(scenes[index]);
    if (scenes[index].labels) assert.equal(scenes[index].labels.length, options.length);
    for (let j = 0; j < options.length; j++) {
      answers[index] = choiceValue(index, j);
      play(position + 1);
    }
    return;
  }
  const results = rank(answers);
  const five = topFive(results);
  quickWinners.add(results[0].code);
  assert.equal(results.length, 50);
  assert(results.every(c => c.count > 0 && c.count <= quickLength));
  assert(persona(answers).name);
  assert.deepEqual(parseInvite(challengeHash(five, 8)).five, five);
  if (profiles++ % 100 === 0) {
    const report = pairReport(results, five);
    assert.equal(report.overlap, 5);
    assert.equal(report.friendPlace, 1);
    assert.equal(report.best.code, five[0].code);
    const alternate = detour(answers, five[0].code);
    if (alternate) {
      assert.equal(answers.filter((v,i) => v !== alternate.changed[i]).length, 1);
      assert.notEqual(rank(alternate.changed)[0].code, five[0].code);
    }
  }
}
play(0);
assert.equal(profiles, 28800);
assert.equal(quickWinners.size, 50);
const legacy = parseInvite('#pair=GB91.JP84.SE78.AU60.IT40');
assert.equal(legacy.length, 16);
assert(legacy.legacy);
assert.deepEqual(parseInvite(challengeHash(legacy.five,16)), {...legacy, legacy: false});
for (const invalid of ['#quiz=bad', '#pair=JP8.JP8.JP8.JP8.JP8', '#pair=KR10.JP9.US8.GB7.TH6',
                       '#pair=AU101.JP9.US8.GB7.TH6', challengeHash(legacy.five, 24)]) {
  assert.equal(parseInvite(invalid), null);
}
console.log('Quick round:', profiles, 'profiles,', quickWinners.size, 'winners. Invitations and comparisons OK.');

function sample(choices) {
  const answers = Array(questions.length).fill(null);
  [...choices].forEach((choice, pos) => {
    const index = sequence[pos];
    answers[index] = choiceValue(index, Number(choice));
  });
  return rank(answers);
}
const first = sample('04111203'), second = sample('44111203'), third = sample('04110203');
assert.deepEqual(topFive(first)[0], {code:'FR', score:93});
assert.deepEqual(topFive(second)[0], {code:'CH', score:83});
let relay = nextRelay(second, {five:topFive(first)}, 8);
assert.deepEqual(videoRelay(), relay);
assert.deepEqual(relay.five[0], {code:'ES', score:82});
const invitation = group => challengeHash(group.five, group.length, group.size);
for (let players = 2; players < relayLimit; players++) {
  assert.equal(relay.size, players);
  const decoded = parseInvite(invitation(relay));
  assert.deepEqual(decoded, relay);
  const next = nextRelay(players % 2 ? first : third, decoded, 8);
  if (players === 2) assert.deepEqual(next.five[0], {code:'FR', score:80});
  for (const {code, score} of next.five) {
    assert(score <= decoded.five.find(c => c.code === code).score);
  }
  relay = next;
}
assert.equal(parseInvite(invitation(relay)), null);
assert.equal(parseInvite(challengeHash(relay.five, 8, 1)), null);
assert.equal(parseInvite(challengeHash(relay.five, 8, 2).replace('relay','quiz')), null);
assert.equal(parseInvite(challengeHash(legacy.five.slice().reverse(),16,2)), null);
const perfect = {five:legacy.five.map(c => ({...c,score:100})),size:9,length:16};
assert.deepEqual(parseInvite(invitation(perfect)), perfect);
console.log('Relay: 2–10 players, per-country minima, validity and launch examples OK.');

