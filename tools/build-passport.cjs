// Run from the repository root. Ship a working index even when served as a single file.
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
const js=['atlas.js','policy.js','match.js','passport.js'].map(read).join('\n;\n');
const page={querySelector:()=>({focus(){},style:{}})};
vm.runInNewContext(js,{Intl,document:{getElementById:()=>page},location:{protocol:'file:',hash:''},scrollTo(){}});
const fallback=page.innerHTML.split('<div class="wrap">')[0]
 .replace(/<button class="primary" id="start">.*?<\/button>/,'<p class="notice">이 미리보기에서는 설문을 실행할 수 없습니다. HTML 파일을 다운로드한 뒤 Chrome 또는 Edge로 열어주세요.</p>');
const names=vm.runInNewContext('Object.fromEntries(countries.map(([k])=>[k,new Intl.DisplayNames("ko",{type:"region"}).of(k)]))',{Intl,countries:vm.runInNewContext(read('policy.js')+';countries')});
const inline=js.replace("new Intl.DisplayNames('ko',{type:'region'})",'({of:code=>('+JSON.stringify(names)+')[code]})')
 .replace("()=>location.href='classic.html'","()=>openPanel('classic')");
const encode=f=>Buffer.from(read(f).replace(/<link[^>]*href="https:\/\/cdn\.jsdelivr\.net[^>]*>/g,'')).toString('base64');
const panels=`
const attachedPages={classic:'${encode('classic.html')}',privacy:'${encode('privacy.html')}'};
function openPanel(key){
 const dlg=document.getElementById('aux'),frame=dlg.querySelector('iframe');
 frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(attachedPages[key]),c=>c.charCodeAt(0)));
 frame.onload=()=>{
  for(const a of frame.contentDocument.querySelectorAll('a[href="./index.html"],a[href="./"],a[href="privacy.html"]')){
   a.onclick=e=>{e.preventDefault();if(a.getAttribute('href')==='privacy.html')openPanel('privacy');else dlg.close()};
  }
 };
 if(!dlg.open)dlg.showModal();
}
for(const a of document.querySelectorAll('a[href="classic.html"],a[href="privacy.html"]')){
 a.onclick=e=>{e.preventDefault();openPanel(a.getAttribute('href').split('.')[0])};
}
document.querySelector('.logo').onclick=e=>{e.preventDefault();location.reload()};
`;
const out=read('tools/template.html')
 .replace('<main id="app"></main>',()=>'<main id="app">'+fallback+'</main>')
 .replace(/<script src="atlas.js".*<\/script>/,()=>'<dialog id="aux" style="width:95%;height:95%;padding:10px;border:0;border-radius:14px"><form method="dialog"><button style="padding:7px 12px">← 가치관 여권으로 돌아가기</button></form><iframe title="추가 정보" style="border:none;width:100%;height:calc(100% - 50px)"></iframe></dialog>\n<script>\n'+inline+'\n'+panels+'\n</script>');
if(!out.includes('나는 어느 나라에서<br>')||out.includes('<script src='))throw Error('Bundle failed');
fs.writeFileSync('index.html',out);
