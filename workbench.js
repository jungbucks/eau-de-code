'use strict';
(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
/* '동작 줄이기'면 부드러운 스크롤도 끈다 */
const scrollMode=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';

/* 예시 코드 3종 — 첫 조작 3초 (engagement.md) */
const EXAMPLES=[
`# 첫 향기
def hello(name):
    print(f"안녕, {name}!")

hello("봄")`,
`# 하노이의 탑 — 깊은 밤의 재귀
def hanoi(n, a, b, c):
    if n == 1:
        print(a, "->", c)
        return
    hanoi(n-1, a, c, b)
    print(a, "->", c)
    return hanoi(n-1, b, a, c)

hanoi(4, "A", "B", "C")`,
`print("안녕!")
print("내 이름은 파이")
print("오늘 급식 뭐지")
print("아 배고파")
print("숙제 해야 하는데")
name = input("너는 누구야? ")
print(f"반가워, {name}!")`];

/* 도감의 코드는 실행하지 않고 조향 엔진에만 전달한다. */
const samples={
  citrus:'print("Hello!")',
  green:'unit_price = 2100\ntotal_price = unit_price * 2\nprint(total_price)',
  floral:'# 봄을 기다리며',
  gourmand:'s = "솜사탕"',
  aldehyde:'import numpy as np',
  woody:'def double(x):\n    return 2 * x',
  herbal:'for i in range(3):\n    pass',
  spicy:'if x:\n    if y:\n        pass',
  aquatic:'[x*x for x in a]',
  powdery:'x = 1\n\ny = 2',
  incense:'a = []\na.append(1)',
  musk:'def f(n):\n    if n == 0:\n        return 1\n    return n * f(n-1)',
  leather:'def update():\n    global x\n    return x',
  amber:'try:\n    x = int(s)\nexcept ValueError:\n    x = 0',
  smoky:'while True:\n    break'
};
const TAG={top:'첫 향',heart:'중심 향',base:'잔향'};
const clues={
  spicy:'중첩된 if', powdery:'빈 줄', incense:'a.append(1)', musk:'재귀 호출',
  leather:'global x', amber:'try / except'
};
const ta=$('#code'), gut=$('.gutter'), syntax=$('.syntax'), R=$('#result');
const presets=[...document.querySelectorAll('[data-ex]')];
let saved=null, last=null, sampleLoaded=false;
const all=selector=>document.querySelectorAll(selector);

// 병의 배색과 동일한 순서. DOM에는 그림 대신 향료 키만 기록한다.
function frameBottle(p={}){
  const [lead,second=lead]=p.accords||[];
  const left=lead?.key||'idle', right=second?.key||'idle';
  for(const frame of all('.still')){
    frame.dataset.lead=left;
    frame.dataset.second=right;
  }
  Flacon.draw($('#mini'),p,true);
  Flacon.draw($('#bottleBox'),p);
  if(lead){
    const pair=lead===second ? lead.name : lead.name+'·'+second.name;
    $('#bottleBox svg').setAttribute('aria-label',pair+' 그림이 둘러싼 향수병');
  }
}

all('[data-dialog]').forEach(button=>button.onclick=()=>{
  const dialog=document.getElementById(button.dataset.dialog);
  dialog.showModal();
  dialog.scrollTop=0;
});
all('dialog').forEach(dialog=>{
  dialog.querySelector('header button').onclick=()=>dialog.close();
});
for(const [layer,title] of Object.entries(TAG)){
  const heading=document.createElement('h3');
  heading.textContent=title;
  $('#ingredients').append(heading);
  for(const a of EDC_NOTES.ACCORDS.filter(a=>a.layer===layer)){
    const snippet=samples[a.key];
    if(!snippet) continue;
    const button=document.createElement('button');
    button.innerHTML=`<span class="dot" style="--c:${a.color}"></span>${esc(a.name)}<code>${esc(clues[a.key]||snippet.split('\n')[0])}</code>`;
    button.onclick=()=>{ $('#guide').close(); trySample(snippet); };
    $('#ingredients').append(button);
  }
}

function syncScroll(){
  gut.scrollTop=syntax.scrollTop=ta.scrollTop;
  syntax.scrollLeft=ta.scrollLeft;
}
// 입력은 네이티브 textarea, 색만 뒤의 pre에 칠한다. 긴 소스는 평문으로 유지한다.
function syncEditor(){
  const text=ta.value;
  gut.textContent=text.split('\n').map((_,i)=>i+1).join('\n');
  syntax.style.width=ta.clientWidth+'px';
  syntax.style.height=gut.style.height=ta.clientHeight+'px';
  syntax.innerHTML=text.length>50000||!text ? '' : text.split('\n').map(highlight).join('\n')+'\n';
  syncScroll();
  $('#erase').disabled=!text;
  presets.forEach(b=>b.setAttribute('aria-pressed',text===EXAMPLES[b.dataset.ex]));
}
function highlight(line){
  const token=/#.*|[frb]?(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(?:def|return|for|in|if|else|elif|while|class|import|from|try|except|break|continue|global|True|False|pass|None|as|and|or|not)\b|\b\w+(?=\s*\()|\b\d+(\.\d+)?\b/g;
  let html='', pos=0;
  for(const match of line.matchAll(token)){
    const [word]=match;
    const type=word.startsWith('#')?'comment':/['"]/.test(word)?'str':
      /^(print|range|input|int)$|^\d/.test(word)?'builtin':
      line.slice(match.index+word.length).trimStart().startsWith('(')?'fn':'key';
    html+=esc(line.slice(pos,match.index))+'<span class="'+type+'">'+esc(word)+'</span>';
    pos=match.index+word.length;
  }
  return html+esc(line.slice(pos));
}
ta.addEventListener('input',()=>{
  sampleLoaded=false;
  syncEditor();
});
ta.addEventListener('scroll',syncScroll);
ta.addEventListener('paste',()=>{
  if(sampleLoaded && ta.selectionStart===ta.selectionEnd) ta.select();
});
if(window.ResizeObserver) new ResizeObserver(syncEditor).observe(ta);

function replaceCode(text, isExample=false){
  if(ta.value && !sampleLoaded) saved=ta.value;
  sampleLoaded=isExample;
  $('#restore').hidden=saved===null;
  ta.value=text;
  ta.scrollTop=ta.scrollLeft=0;
  syncEditor();
}
function trySample(text){
  replaceCode(text,true);
  brew();
}
presets.forEach(b=>{
  const text=EXAMPLES[b.dataset.ex];
  b.style.setProperty('--c',EDC.compose(text,EDC_NOTES).bottle.c1);
  b.onclick=()=>trySample(text);
});
$('#erase').onclick=()=>{
  if(saved===null) saved=ta.value;
  replaceCode('');
  ta.focus();
};
$('#restore').onclick=()=>{
  const draft=saved;
  saved=null;
  replaceCode(draft);
  ta.focus();
};

/* 넓은 화면: 처방전 붙박이 — 처방전이 화면 높이에 다 들어갈 때만(아니면 조향 버튼이 화면 밖에 갇힌다) */
const left=$('.left');
function fitPin(){ left.classList.toggle('pinned',left.offsetHeight+48<=window.innerHeight); }
window.addEventListener('resize',fitPin);
if(window.ResizeObserver) new ResizeObserver(fitPin).observe(left);
fitPin();


function showResult(){
  if(!matchMedia('(min-width:1024px)').matches) R.focus({preventScroll:true});
  R.scrollIntoView({behavior:scrollMode(),block:'start'});
}
function brew(){
  syncEditor();
  const p=EDC.compose(ta.value,EDC_NOTES);
  last=p;
  R.classList.remove('idle');
  R.classList.toggle('blank',!!(p.empty||p.unscented));
  R.classList.toggle('empty',!!p.empty);
  frameBottle(p);
  $('#pName').textContent=p.name;
  $('#pReview').textContent=p.bottle?'“'+p.review+'”':p.review;
  if(p.empty||p.unscented){
    $('#accords').replaceChildren();
    $('#pyramid').replaceChildren();
    $('#imagineBox').replaceChildren();
    showResult();
    return;
  }
  // 어코드 = 시향지 띠 (상위 6)
  $('#accords').innerHTML=p.accords.slice(0,6).map(a=>
    `<div class="accord"><b>${esc(a.name)}</b><div class="strip"><div class="fillbar" style="--level:${a.score}%;--c:${a.color}"></div></div><span class="num">${a.score}</span></div>`).join('');
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    document.querySelectorAll('.fillbar').forEach(el=>el.classList.add('ready'));
  }));
  // 피라미드 = 처방표 (노트 클릭 → 조향사 노트 = 몰래 교육)
  $('#pyramid').innerHTML='<table class="formula"><tbody>'+['top','heart','base'].map(layer=>{
    const notes=p.pyramid[layer];
    const cell=notes.length?`<div class="chips">${notes.map(nt=>
      `<button class="note-chip" aria-pressed="false" data-sage="${esc(nt.sage)}"><span class="dot" style="--c:${nt.color}"></span>${esc(nt.name)}<small>${nt.strength}</small></button>`).join('')}</div>`
      :`<span class="pyr-empty">${esc(p.emptyText[layer])}</span>`;
    return `<tr><th scope="row">${TAG[layer]}</th><td>${cell}</td></tr>`;
  }).join('')+'</tbody></table><div class="sage-line" role="status" id="sageLine"></div>';
  document.querySelectorAll('.note-chip').forEach(ch=>ch.addEventListener('click',()=>{
    document.querySelectorAll('.note-chip').forEach(o=>o.setAttribute('aria-pressed','false'));
    ch.setAttribute('aria-pressed','true');
    const s=$('#sageLine'); s.textContent=ch.dataset.sage; s.classList.add('show');
  }));
  // 지표
  $('#pLonge').innerHTML=`<span class="longe">${[0,1,2,3,4].map(i=>`<i class="${i<=p.longevity.level?'on':''}"></i>`).join('')}</span>${esc(p.longevity.label)}`;
  $('#pSillage').textContent=p.sillage;
  $('#pTpo').textContent=p.tpo;
  // 조향사의 상상 (가능성의 언어)
  $('#imagineBox').innerHTML=p.imagine.length
    ? `<h3 class="sec">조향사의 상상</h3>`+p.imagine.map(t=>`<p class="imagine">${esc(t)}</p>`).join('')
    : '';
  showResult();
}
/* v1.2 미니 에디터 (v1.3 리뷰 반영):
   - 삽입은 execCommand('insertText')로 → 브라우저 undo(Ctrl+Z) 보존 (value 직접 대입 금지)
   - Tab=공백 4칸이되, Esc 직후의 Tab은 그대로 통과 → 키보드 트랩(WCAG 2.1.2) 탈출 경로 */
function insertAtCursor(ta,text){
  ta.focus();
  let ok=false;
  try{ ok=document.execCommand('insertText',false,text); }catch(err){}
  if(!ok){ // 폴백(undo 미보존이지만 동작은 유지)
    const s=ta.selectionStart, ep=ta.selectionEnd;
    ta.value=ta.value.slice(0,s)+text+ta.value.slice(ep);
    ta.selectionStart=ta.selectionEnd=s+text.length;
    syncEditor();
  }
}
let tabBypass=false;
ta.addEventListener('keydown',function(e){
  const ta=this;
  if(e.isComposing) return;
  if(e.key==='Enter' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); brew(); return; }
  if(e.key==='Escape'){ tabBypass=true; return; }   // 다음 Tab 1회는 포커스 이동 허용
  if(e.key==='Tab'){
    if(tabBypass){ tabBypass=false; return; }
    e.preventDefault();
    insertAtCursor(ta,'    ');
    return;
  }
  tabBypass=false;
  if(e.key==='Enter'){
    const s=ta.selectionStart;
    const before=ta.value.slice(0,s);
    const line=before.slice(before.lastIndexOf('\n')+1);
    const indent=(line.match(/^ */)[0])+(/:\s*$/.test(line)?'    ':'');
    if(indent){
      e.preventDefault();
      insertAtCursor(ta,'\n'+indent);
    }
  }
});
$('#btnBrew').addEventListener('click',brew);
$('#btnAgain').addEventListener('click',()=>{ ta.focus(); window.scrollTo({top:0,behavior:scrollMode()}); });

/* 시향 노트 복사 — v1.5: 무향(수수께끼의 원료)은 어코드·지표가 없으니 이름·평론만 (예전엔 p.accords가 없어 TypeError) */
function copyText(){
  const p=last; if(!p||p.empty) return '';
  const lines=['[오 드 코드 — 시향 노트]','향수명: '+p.name,'평론: '+p.review];
  if(!p.unscented) lines.push(
    '주요 어코드: '+p.accords.slice(0,4).map(a=>a.name+' '+a.score+'%').join(' · '),
    '지속력: '+p.longevity.label+' / 잔향: '+p.sillage,'추천: '+p.tpo);
  return lines.join('\n');
}
/* v1.4(2군): execCommand 폴백 — file://·구형 환경에서도 복사 동작 */
function fallbackCopy(t){
  const el=document.createElement('textarea');
  el.value=t; el.style.position='fixed'; el.style.opacity='0';
  document.body.appendChild(el); el.select();
  let ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
  el.remove(); return ok;
}

$('#btnSave').addEventListener('click',async function(){
  if(!last||last.empty) return;
  const label=this.querySelector('span');
  this.disabled=true;
  label.textContent='카드 그리는 중';
  try{
    await saveCard(last);
    label.textContent='PNG 저장 요청됨';
  }catch(error){
    console.error(error);
    label.textContent='저장 대신 노트 복사 가능';
  }finally{
    this.disabled=false;
    setTimeout(()=>label.textContent='시향 카드 저장',2200);
  }
});
let copyTimer;
$('#btnCopy').addEventListener('click',function(){
  const t=copyText(); if(!t) return;
  const status=this.querySelector('span');
  const done=ok=>{
    status.textContent=ok?'복사됨':'텍스트 선택 후 복사 가능';
    clearTimeout(copyTimer);
    copyTimer=setTimeout(()=>status.textContent='시향 노트 복사',2200);
  };
  if(navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(()=>done(true),()=>done(fallbackCopy(t)));
  else done(fallbackCopy(t));
});
if(/Mac/.test(navigator.platform)) $('kbd').textContent='⌘ + Enter';
replaceCode(EXAMPLES[0],true);
frameBottle();
$('#pName').textContent=EDC_NOTES.EMPTY_BOTTLE.name;
$('#pReview').textContent=EDC_NOTES.EMPTY_BOTTLE.review;
window.EDC_APP={brew,copyText};
})();
