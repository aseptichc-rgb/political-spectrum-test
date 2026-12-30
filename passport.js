const $=s=>document.getElementById(s),app=$('app');
const label=new Intl.DisplayNames('ko',{type:'region'});
const nameOf=c=>label.of(c.code),pct=c=>Math.round(c.score)+'%',num=n=>String(n).padStart(2,'0');
const val=(i,v)=>v==null?'자료 제외':questions[i][5]?v+questions[i][5]:questions[i][4][v];
const areas=[...new Set(questions.map(q=>q[0]))];
let answers=Array(16).fill(null),step=0,list=[],friend=null,second=false,zoom=1;
const base='https://aseptichc-rgb.github.io/political-spectrum-test/';
const preview=location.protocol==='file:'||location.hostname!=='aseptichc-rgb.github.io';
const allowed=new Set(countries.map(c=>c[0]));
function parseInvite(hash){
 if(!/^#pair=([A-Z]{2}\d{1,3}\.){4}[A-Z]{2}\d{1,3}$/.test(hash))return null;
 const a=hash.slice(6).split('.').map(s=>({code:s.slice(0,2),score:+s.slice(2)}));
 return new Set(a.map(c=>c.code)).size===5&&a.every(c=>allowed.has(c.code)&&c.code!=='KR'&&c.score<=100)?a:null;
}
friend=parseInvite(location.hash);
const invited=friend||location.hash==='#invite'||location.hash==='#f';
const counted=new Set();
function count(event){
 if(preview||counted.has(event))return;
 const key='passport-v1-'+event;
 try{if(localStorage.getItem(key))return}catch{}
 counted.add(event);
 fetch('https://political-spectrum-stats.vercel.app/api/hit',{method:'POST',body:JSON.stringify({e:'c-'+event,inv:invited?1:0}),referrerPolicy:'no-referrer',keepalive:true}).then(res=>{if(res.ok)try{localStorage.setItem(key,'1')}catch{}else counted.delete(event)}).catch(()=>counted.delete(event))
}
if(location.hash.startsWith('#pair=')||location.hash==='#invite'||location.hash==='#f')try{history.replaceState(null,'',location.pathname+location.search)}catch{}
const shapes=Object.entries(borders);
function globe(){
 return `<svg viewBox="0 0 520 480" aria-hidden="true">
 <defs><clipPath id="frame"><circle cx="260" cy="237" r="192"/></clipPath>
 <radialGradient id="sea" cx=".3" cy=".25" r=".8"><stop stop-color="#227e79"/><stop offset="1" stop-color="#073849"/></radialGradient>
 <pattern id="lines" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0H4" stroke="#fcf7db" stroke-opacity=".25"/></pattern></defs>
 <circle cx="260" cy="237" r="208" fill="none" stroke="#426861" stroke-dasharray="1 5" stroke-width="7"/>
 <g clip-path="url(#frame)"><circle cx="260" cy="237" r="192" fill="url(#sea)"/>
 <g transform="rotate(-14 260 237) translate(-28 99) scale(.468)" fill="#d7e3bf" stroke="#226e65" stroke-width=".8">${shapes.map(([id,d])=>'<path d="'+d+'"/>').join('')}</g>
 <g fill="none" stroke="#fffbe4" opacity=".37" transform="rotate(-14 260 237)">${[46,96,145,178].map(r=>'<ellipse cx="260" cy="237" rx="'+r+'" ry="192"/>').join('')}${[87,137,187,237,287,337,387].map(y=>'<path d="M30 '+y+'H490"/>').join('')}</g><path fill="url(#lines)" d="M0 0H520V480H0Z"/></g>
 <path d="M86 311C-70 514 638 158 455 150" fill="none" stroke="#e15d36" stroke-width="3" stroke-dasharray="7 6"/>
 <circle fill="#ed6035" cx="86" cy="311" r="9" stroke="#fff" stroke-width="3"/>
 <path transform="translate(404 209) rotate(-32) scale(1.3)" d="M-35 -4L-26 -4L-14 0L-4 0L-23 -26L-14 -26L12 0L34 0Q48 5 34 10H12L-14 36H-23L-4 10H-14L-26 14H-35L-29 5Z" stroke="#fff4dd" stroke-width="2" fill="#e95d32"/>
 </svg>`;
}
function about(){
 return '<details id="sources"><summary>어떻게 비교했나요? · 자료 16종</summary><p>2026년 12월 편집본입니다. 대한민국을 제외한 50개국의 법·제도와 근무 관행, 발전 현황을 비교합니다. 국민의 정치 성향이나 이민 적합도를 예측하지 않습니다. 원문별 조사 시점이 다르고 제도가 바뀔 수 있습니다.</p><p>두 가지 선택은 일치하면 1점, 다르면 0점입니다. 수치는 1에서 선택값과 국가값의 차이를 보기 전체 범위로 나눈 값을 빼고 최저 0점으로 제한합니다. 답변과 자료가 모두 있는 항목의 평균을 백분율로 표시합니다. 동점은 비교 항목 수, 국가 코드 순입니다. 적은 수의 항목으로 나온 결과는 해석에 주의하세요.</p>'+questions.map(([a,n,,,,,note],i)=>'<p><a target="_blank" rel="noopener noreferrer" href="'+sources[i]+'"><b>'+n+' · '+(i>=2&&i<=4?'PwC':i===5?'Pew Research Center':i===11||i===12?'UN Treaty Collection':'Wikipedia')+' ↗</b></a><br>'+note+'</p>').join('')+'<p>의무투표 보조 자료 · <a href="https://www.idea.int/data-tools/data/voter-turnout-database/compulsory-voting" rel="noreferrer" target="_blank">International IDEA</a></p><p>노르웨이 연차 · <a href="https://www.arbeidstilsynet.no/en/working-hours-and-organisation-of-work/holiday/" rel="noreferrer" target="_blank">노동감독청</a>의 4주 1일을 주 5일 기준 21일로 환산했습니다.</p><p>지도 · Natural Earth / <a href="https://github.com/johan/world.geo.json">world.geo.json</a> 단순화 경계. 작은 국가는 목록으로도 선택할 수 있습니다.</p></details>';
}
function display(markup){
 app.innerHTML=markup+'<div class="wrap">'+about()+'</div>';scrollTo(0,0);
 const heading=app.querySelector('h1,h2');heading.tabIndex=-1;heading.focus({preventScroll:true});heading.style.outline='none';
}
$('method').onclick=()=>{$('sources').open=true;$('sources').scrollIntoView()};
function home(){
 display(`<section class="hero"><div><div class="tag">VALUE PASSPORT　 /　 VOL. 01</div>
 <h1>${friend?'우리 둘에게<br>잘 맞는 나라는?':'나는 어느 나라에서<br>태어났어야 할까?'}</h1>
 <p>${friend?'친구의 1위는 '+nameOf(friend[0])+'!<br>친구의 상위 5개국 중 둘에게 맞는 곳을 찾아요.':'연차부터 세금, 투표권까지 직접 정해 보세요.<br>내 선택과 가장 가까운 나라를 찾아드립니다.'}</p>
 <button class="primary" id="start">${friend?'친구와 비교하기':'내 나라 찾기'} <span>→</span></button>
 <small>16문항　·　약 2분　·　회원가입 없이</small></div>${globe()}</section>
 <div class="ticket"><div><div class="tag">DESTINATIONS</div><b>세계 50개국</b><br><small>대한민국 제외</small></div><div><div class="tag">INCLUDED</div><b>가치관 지도</b><br><small>분야별 추천과 비교표</small></div><div><div class="tag">COMPANION</div><b>둘이 함께</b><br><small>친구와 비교</small></div><div><div class="barcode"></div></div></div>`);
 $('start').onclick=()=>{step=0;count('start');quiz()};
}
function quiz(){
 const i=sequence[step], [area,title,prompt,note,options,unit]=questions[i];
 display(`<section class="wrap"><div class="row"><b>${second?'두 번째 여행자 · ':''}${area}</b><span class="tag">${num(step+1)} / 16</span></div>
 <progress value="${step+1}" max="16"></progress><div class="panel"><span class="tag">✈　${title}</span><h2>${prompt}</h2><p>${note}</p>
 <div class="choices ${unit?'numbers':''}">${options.map((x,j)=>'<button class="'+(answers[i]===(unit?x:j)?'active':'')+'" data-choice="'+j+'">'+x+unit+'</button>').join('')}</div>
 <div class="row"><button id="prev" class="text">← ${step?'이전':'처음으로'}</button><button id="skip" class="text">잘 모르겠어요</button></div><p role="status" id="status"></p></div></section>`);
 $('prev').onclick=()=>{if(step){--step;quiz()}else{if(second)location.reload();else home()}};
 function next(v){
 answers[i]=v;
 if(step<15){step++;quiz();return}
 if(answers.filter(x=>x!=null).length<8){$('status').textContent='비교하려면 8개 이상 골라주세요. 건너뛴 문항으로 돌아갈 수 있어요.';const b=document.createElement('button');b.innerText='미응답 문항으로';b.onclick=()=>{step=sequence.findIndex(k=>answers[k]==null);quiz()};$('status').append(b);return}
 list=rank(answers);count('done');result();
 }
 app.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{let j=+b.dataset.choice;next(unit?options[j]:j)});
 $('skip').onclick=()=>next(null);
}
function combined(){
 if(!friend)return '';
 const both=friend.map(f=>{const me=list.find(c=>c.code===f.code);return {...me,mine:me.score,theirs:f.score,score:Math.min(me.score,f.score)}}).sort((a,b)=>b.score-a.score||b.mine+b.theirs-a.mine-a.theirs);
 return '<div class="panel"><span class="tag">TRAVEL TOGETHER</span><h2>둘이 함께라면 '+nameOf(both[0])+'</h2><p>첫 여행자의 상위 5개국에서 두 사람 중 낮은 점수가 가장 높은 곳이에요.</p><table><tr><th>국가</th><th>첫 여행자</th><th>나</th></tr>'+both.map(c=>'<tr><td>'+nameOf(c)+'</td><td>'+c.theirs+'%</td><td>'+Math.round(c.mine)+'%</td></tr>').join('')+'</table></div>';
}
function palette(score){return score>=85?'#075047':score>=70?'#2a9480':score>=55?'#e9bd58':score>=40?'#ea8657':'#b54b36'}
function world(){
 const lookup=new Map(list.map(c=>[c.id,c]));
 return '<svg class="map" viewBox="0 0 1440 600">'+shapes.map(([id,d])=>{let c=lookup.get(id);return '<path '+(c?'data-id="'+id+'"':'')+' fill="'+(c?palette(Math.round(c.score)):'#bacbc6')+'" stroke="#fff" d="'+d+'">'+(c?'<title>'+nameOf(c)+' '+pct(c)+'</title>':'')+'</path>'}).join('')+'</svg>';
}
function rows(arr){return arr.map(c=>`<button class="item" data-id="${c.id}"><span class="tag">${num(list.indexOf(c)+1)}</span> ${nameOf(c)} <span class="track"><i style="width:${pct(c)}"></i></span>${pct(c)}　›</button>`).join('')}
function explain(c){
 const items=sequence.filter(i=>c.values[i]!=null).sort((a,b)=>c.values[b]-c.values[a]);
 const best=items[0],worst=items.at(-1);
 const intro=c.values[best]===1?'선택이 같아요':'가장 가까운 항목';
 const difference=c.values[worst]<.99?'<p><b>생각이 다른 부분 · '+questions[worst][1]+'</b><br>나　'+val(worst,answers[worst])+'<br>'+nameOf(c)+'　'+val(worst,c.data[worst])+'</p>':'';
 return '<p><b>'+intro+' · '+questions[best][1]+'</b><br>'+val(best,c.data[best])+'</p>'+difference;
}

function compare(c,jump){
 $('comparison').innerHTML=`<h2>${nameOf(c)} · ${pct(c)}</h2><small>16개 중 ${c.count}개 비교 · 항목명으로 출처 열기</small><table><tr><th>항목</th><th>내 선택</th><th>${nameOf(c)}</th></tr>${sequence.map(i=>`<tr><td><a rel="noreferrer" target="_blank" href="${sources[i]}">${questions[i][1]}</a></td><td>${answers[i]==null?'건너뜀':val(i,answers[i])}</td><td class="${c.values[i]==null?'dim':c.values[i]>=.8?'good':'diff'}">${val(i,c.data[i])}</td></tr>`).join('')}</table><button class="text" id="backmap">↑ 지도로 돌아가기</button>`;
 $('backmap').onclick=()=>$('atlas').scrollIntoView();if(jump)$('comparison').scrollIntoView();
}
function result(){
 const c=list[0];
 display(`<div class="wrap">${combined()}<section class="passport">${globe()}<span class="tag">VALUE PASSPORT　 /　 ${c.id}</span><h1>${nameOf(c)}</h1><b class="score">${pct(c)}</b>　가치관 일치도<br>50개국 중 1위 · ${c.count}개 항목 비교${explain(c)}</section>
 <div class="actions"><button id="share" class="primary">1위 공유하기</button><button id="save">여권 이미지 저장</button><button id="hidden">결과 없이 초대</button></div>
 <div class="notice"><b>둘이 함께 살 나라 찾기</b><p>비교 상대는 내 상위 5개국과 점수를 봅니다. 링크를 전달받은 사람도 볼 수 있어요. 개별 답변은 공유되지 않습니다.</p><div class="actions"><button id="pair">비교 링크 보내기</button><button id="local">이 기기에서 친구도 참여</button></div></div>
 <p id="status" role="status"></p><input readonly hidden id="copy" aria-label="공유 문구">
 <div class="panel"><h2>나와 가까운 나라</h2>${rows(list.slice(0,5))}<h3>차이가 큰 나라</h3>${rows(list.slice(-3))}<details><summary>50개국 전체 순위</summary>${rows(list)}</details><small>국가 이름을 누르면 항목별 비교표로 이동합니다. 점수는 반올림해 표시합니다.</small></div>
 <div id="ad1"></div>
 <section class="panel" id="atlas"><div class="row"><h2>나의 가치관 세계지도</h2><button id="zoom">확대</button></div><div style="overflow:auto">${world()}</div>
 <small>${[85,70,55,40,0].map((v,i)=>'<span style="color:'+palette(v)+'">●</span> '+(i===4?'40 미만':v+' 이상')+'　').join('')}회색은 비교 제외 · 단위 %</small><p>색칠된 나라를 눌러 아래에서 비교하세요.</p></section>
 <section class="panel" id="comparison"></section>
 <div class="panel"><h2>분야별로 어디와 가까울까?</h2>${areas.map(area=>{let r=rank(answers,area),first=r[0];if(!first)return '<p>'+area+' · 미응답</p>';let tied=r.filter(c=>c.score===first.score&&c.count===first.count);return '<details><summary>'+area+' · '+nameOf(first)+(tied.length>1?' 외 '+(tied.length-1)+'개국':'')+' '+pct(first)+'</summary><p>'+first.count+'개 항목 비교 · '+tied.map(nameOf).join(', ')+'</p></details>'}).join('')}</div>
 <div id="ad2"></div><p>제도와 생활 관행을 비교한 참고용 결과입니다. 실제 거주 적합도와는 다를 수 있어요.</p><div class="actions"><button id="redo">다시 시작</button><button id="edit">답변 수정</button><button id="classic">기존 정치 성향 정밀 분석 ↗</button></div></div>`);
 compare(c);zoom=1;
 $('zoom').onclick=()=>{zoom=zoom===1?2:zoom===2?4:1;app.querySelector('.map').style.width=zoom*100+'%';$('zoom').textContent=zoom===4?'원래 크기':'확대'};
 app.querySelectorAll('[data-id]').forEach(el=>el.onclick=()=>compare(list.find(x=>x.id===el.dataset.id),true));
 $('redo').onclick=()=>{answers.fill(null);friend=null;second=false;home()};
 $('edit').onclick=()=>{step=0;quiz()};$('classic').onclick=()=>location.href='classic.html';
 $('local').onclick=()=>{friend=list.slice(0,5).map(c=>({code:c.code,score:Math.round(c.score)}));second=true;answers.fill(null);step=0;quiz()};
 $('save').onclick=saveCard;
 for(const id of ['share','hidden','pair'])$(id).onclick=()=>share(id);
 if(!preview&&!location.hash)ads();
}
function ads(){
 const pub=document.querySelector('[name=google-adsense-account]').content;
 if(!document.querySelector('#adscript')){
 const s=document.createElement('script');s.id='adscript';s.async=true;s.crossOrigin='anonymous';s.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client='+pub;document.head.append(s)}
 ;['1404906262','1981968257'].forEach((slot,i)=>{
 let box=$('ad'+(i+1));box.style.margin='44px 0';box.innerHTML='<small>광고</small><ins class="adsbygoogle" style="display:block" data-ad-client="'+pub+'" data-ad-slot="'+slot+'" data-ad-format="auto" data-full-width-responsive="true"></ins>';
 (window.adsbygoogle=window.adsbygoogle||[]).push({});
 });
}
async function share(mode){
 const pair=mode==='pair',c=list[0],title='나의 가치관 여권';
 const text=pair?'우리 둘이 함께 살기 좋은 나라는?':mode==='share'?'내 가치관과 가장 가까운 나라는 '+nameOf(c)+' ('+pct(c)+')! 너는 어디야?':'나는 어느 나라에서 태어났어야 할까?';
 $('copy').hidden=true;const hash=pair?'#pair='+list.slice(0,5).map(v=>v.code+Math.round(v.score)).join('.'):'#invite';
 const url=(preview?location.href.split('#')[0]:base)+hash;
 if(location.protocol==='file:'){$('copy').value=text;$('copy').hidden=false;$('copy').select();$('status').textContent='로컬 미리보기입니다. 링크 전송은 웹 배포 후 사용하세요. 지금은 여권 이미지 저장과 한 기기 비교를 이용할 수 있어요.';return}
 count('share');try{if(navigator.share)return await navigator.share({title,text,url})}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text+' '+url);$('status').textContent='링크를 복사했어요. 카카오톡에 붙여넣으세요.'}catch{$('copy').hidden=false;$('copy').value=text+' '+url;$('copy').select()}
}
const QR='3x30a67.207hlc1.2vi5fml.2vl4od9.2vn7dct.20nb5tt.3xbl6yn.elurk.2xpn7uk.xla0kt.2pmw2za.fyilzw.jfxoe0.3pflx6z.q7n6q2.1bj2who.3mok1ip.2ahzh4f.119f0ae.35ph9rz.3t5tarf.1zygwg9.2rj2rs6.2hcvngt.2pb7y7l.dsv11.3x3u05w.20iez33.2vmidbv.2vimqoj.2vqhvxo.209g9gc.3xby2p6'.split('.').map(v=>parseInt(v,36).toString(2).padStart(33,'0'));
function saveCard(){
 const c=document.createElement('canvas');c.width=1080;c.height=1920;
 const x=c.getContext('2d'),first=list[0];
 x.fillStyle='#073c42';x.fillRect(0,0,1080,1920);x.strokeStyle='#edcf8c';x.lineWidth=3;x.strokeRect(46,46,988,1828);
 function line(str,size,y,col='#fff8e1'){x.textAlign='center';x.fillStyle=col;x.font='bold '+size+'px sans-serif';x.fillText(str,540,y,900)}
 line('V A L U E   /   P A S S P O R T',38,168,'#edcf8c');line('나의 가치관과 가장 가까운 나라',46,305);
 line(nameOf(first),122,490);line(first.id+'   ·   '+pct(first),69,620,'#edcf8c');
 x.save();x.translate(78,715);x.scale(.64,.64);
 for(const [id,d] of shapes){let m=list.find(v=>v.id===id);x.fillStyle=m?palette(Math.round(m.score)):'#789996';x.fill(new Path2D(d))}
 x.restore();list.slice(0,3).forEach((v,i)=>line(num(i+1)+'     '+nameOf(v)+'     '+pct(v),49,1230+i*85));
 line('당신은 어느 나라에서 태어났어야 할까?',40,1555);
 if(!preview){x.fillStyle='white';x.fillRect(417,1590,246,246);x.fillStyle='#062f34';QR.forEach((r,i)=>[...r].forEach((b,j)=>{if(b==='1')x.fillRect(417+(j+4)*6,1590+(i+4)*6,6,6)}))}
 else line('세계 50개국   /   16가지 선택',36,1710,'#edcf8c');
 const a=document.createElement('a');a.href=c.toDataURL();a.download='passport-'+first.id+'.png';a.click();
}
home();
