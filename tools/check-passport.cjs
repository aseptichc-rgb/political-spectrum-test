const fs=require('node:fs'),assert=require('node:assert/strict')
const {rank,countries,questions,sequence,borders,sources}=Function(['atlas.js','policy.js','match.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+'\nreturn {rank,countries,questions,sequence,borders,sources}')()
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

