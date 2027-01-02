'use strict';
(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

/* 예시 코드 3종 — 첫 조작 3초 (engagement.md) */
const EXAMPLES={python:[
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
print(f"반가워, {name}!")`],
c:[
`#include <stdio.h>
int main(void) {
    // 첫 향기
    puts("안녕, 봄!");
    return 0;
}`,
`#include <stdio.h>
int factorial(int n) {
    if (n <= 1) return 1;
    return n * factorial(n - 1);
}

int main(void) {
    printf("%d\\n", factorial(5));
    return 0;
}`,
`#include <stdio.h>
int main(void) {
    puts("안녕!");
    puts("오늘 급식 뭐지?");
    puts("아, 배고파.");
    printf("점심까지 %d분!\\n", 5);
    return 0;
}`
]};

/* 도감의 코드는 실행하지 않고 조향 엔진에만 전달한다. */
const samples={python:{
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
},c:{
  citrus:'printf("Hello!");',
  green:'int unit_price = 2100;\nint total_price = unit_price * 2;',
  floral:'/* 봄을 기다리며 */',
  gourmand:'s = "솜사탕";',
  aldehyde:'#include <stdio.h>',
  woody:'int twice(int x) {\n    return x * 2;\n}',
  herbal:'for (i = 0; i < 3; i++) {\n    continue;\n}',
  spicy:'if (x) {\n    if (y) { work(); }\n}',
  aquatic:'x = a > b ? a : b;',
  powdery:'x = 1;\n\ny = 2;',
  incense:'p = malloc(16);\nfree(p);',
  musk:'int f(int n) {\n    if (n == 0) return 1;\n    return n * f(n - 1);\n}',
  leather:'int x = 0;\nvoid update(void) { x++; }',
  amber:'if (p == NULL) return 1;',
  smoky:'while (1) { break; }'
}};
const TAG={top:'첫 향',heart:'중심 향',base:'잔향'};
const clues={python:{
  spicy:'중첩된 if', powdery:'빈 줄', incense:'a.append(1)', musk:'재귀 호출',
  leather:'global x', amber:'try / except'
},c:{
  spicy:'중첩된 중괄호', powdery:'빈 줄', incense:'malloc / free', musk:'재귀 호출',
  leather:'전역 변수', amber:'p == NULL', herbal:'for 반복문'
}};
let ta=$('#code');
const gut=$('.gutter'), syntax=$('.syntax'), R=$('#result');
const presets=[...document.querySelectorAll('[data-ex]')];
let language=null, saved=null, last=null, sampleLoaded=false, beforeTrial=null;
const drafts={};
const all=selector=>document.querySelectorAll(selector);

// 프리뷰 수위는 원료가 늘수록 조금씩 오른다. 완성 수위와 향의 순서는 조향 엔진이 정한다.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const mini=$('#mini'), brewButton=$('#btnBrew');
let previewTimer, mixing, previous=[], level=0, signature='', lastSource;
function frameBottle(p,preview=false,motion={}){
  Flacon.draw(preview?mini:$('#bottleBox'),p,preview,{...motion,quiet:calm.matches});
}

function caption(title,hint){
  $('.bottle-label').textContent=title;
  $('#previewHint').textContent=hint;
}
function emptyBottle(){
  renderLinks();
  level=0;
  signature='';
  previous=[];
  frameBottle({},true);
  caption(EDC_NOTES.EMPTY_BOTTLE.name,EDC_NOTES.EMPTY_BOTTLE.review);
}
function preview(){
  // ‘print’의 마지막 글자에서 반응한다. 실제 조향에는 편집기 원문만 쓴다.
  const source=ta.value;
  const end=ta.selectionStart;
  const prefix=source.slice(0,end);
  const waiting=language==='c'?/\b(printf|puts|putchar)$/:/\bprint$/;
  const text=waiting.test(prefix)&&!/^\s*\(/.test(source.slice(end))
    ?prefix+'('+source.slice(end):source;
  const p=EDC.compose(text,EDC_NOTES,language);
  if(!p.bottle){emptyBottle();return;}
  const notes=p.accords;
  renderLinks(p);
  const key=notes.map(a=>a.key+a.n).join('/');
  if(key===signature) return;
  const added=notes.find(a=>{
    const prior=previous.find(b=>b.key===a.key);
    return !prior || (a.key!=='powdery' && a.n>prior.n);
  }) || (!level?notes[0]:null);
  const count=notes.reduce((n,a)=>n+(a.key==='powdery'?1:a.n),0);
  const from=level;
  level=.1+.47*count/(count+5);
  p.bottle.fill=level;
  frameBottle(p,true,{draft:true,from,drop:added?.color});
  caption(added?added.name+' 한 방울':'조향 중인 향수','');
  previous=notes;
  signature=key;
}
function stopMix(){
  clearTimeout(previewTimer);
  previewTimer=null;
  clearTimeout(mixing);
  mixing=null;
  brewButton.classList.remove('is-mixing');
  brewButton.querySelector('span').textContent='조향하기';
}
function updateDraft(){
  // 보통 입력은 타이핑 중에도 갱신하고, 긴 붙여넣기는 잠시 멈춘 뒤 한 번만 계산한다.
  const large=ta.value.length>10000;
  if(previewTimer && !large) return;
  stopMix();
  previewTimer=setTimeout(()=>{previewTimer=null;preview();},large?300:80);
}
function startMix(){
  if(mixing){brew();return;}
  stopMix();
  const p=EDC.compose(ta.value,EDC_NOTES,language);
  if(!p.bottle||calm.matches){brew(p);return;}
  renderLinks();
  signature='';
  frameBottle(p,true,{mix:true,from:Math.min(level,p.bottle.fill*.65)});
  caption('향을 섞는 중',p.accords.slice(0,2).map(a=>a.name).join(' · '));
  brewButton.classList.add('is-mixing');
  brewButton.querySelector('span').textContent='조향 중 · 건너뛰기';
  mixing=setTimeout(()=>brew(p),1800);
}
calm.addEventListener('change',()=>{
  if(!calm.matches) return;
  mini.getAnimations({subtree:true}).forEach(animation=>animation.finish());
  if(mixing) brew();
});

all('[data-dialog]').forEach(button=>button.onclick=()=>{
  if(mixing) updateDraft();
  const dialog=document.getElementById(button.dataset.dialog);
  dialog.showModal();
  dialog.scrollTop=0;
  if(dialog.id==='guide') renderGuide();
  if(dialog.id==='gallery') Gallery.open(last);
});
all('dialog').forEach(dialog=>{
  dialog.querySelector('header button').onclick=()=>dialog.close();
});
// 도감은 두 언어를 오가며 구경할 수 있다. 편집기의 언어는 향료를 고를 때만 따라 바뀐다.
function renderGuide(shown=language){
  $('#ingredients').replaceChildren();
  all('[data-guide]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.guide===shown));
  for(const [layer,title] of Object.entries(TAG)){
    const heading=document.createElement('h3');
    heading.textContent=title;
    $('#ingredients').append(heading);
    for(const a of EDC_NOTES.ACCORDS.filter(a=>a.layer===layer)){
      const snippet=samples[shown][a.key];
      if(!snippet) continue;
      const button=document.createElement('button');
      button.innerHTML=`<span class="dot" style="--c:${a.color}"></span>${esc(a.name)}<code>${esc(clues[shown][a.key]||snippet.split('\n')[0])}</code>`;
      button.onclick=()=>{
        $('#guide').close();
        if(shown!==language) selectLanguage(shown);
        trySample(snippet);
      };
      $('#ingredients').append(button);
    }
  }
}
all('[data-guide]').forEach(b=>b.onclick=()=>renderGuide(b.dataset.guide));

// 노트의 근거는 엔진에서 받은 실제 행 번호다. 빈 줄도 한 행으로 표시한다.
const links=$('#scentLinks'), marks=$('.marks'), hint=$('#sourceHint');
let marked=null, chosen=null, origin=null;
function explain(note,count){
  const c=language==='c';
  const why={
    floral:'주석 '+count+'줄에서 피어난 향',
    citrus:'출력 '+count+'줄에서 톡 터진 향',
    powdery:'빈 줄 '+count+'개에 내려앉은 향',
    green:'두 글자 이상인 변수 이름에서 난 풀향',
    gourmand:'따옴표 안에서 한글이나 이모지가 낸 단 향',
    aldehyde:c?'헤더를 불러온 자리에서 난 향':'모듈을 불러오거나 사용한 자리에서 난 향',
    woody:c?'함수와 반환문에서 나는 나무 향':'함수나 클래스, 반환문에서 나는 나무 향',
    spicy:c?'중괄호가 겹친 곳의 알싸한 향':'들여쓰기가 깊어진 곳의 알싸한 향',
    herbal:'반복이나 조건을 담은 곳에서 난 풀향',
    incense:c?'메모리를 빌리고 돌려주는 자리의 향':'자료를 넣고 꺼내는 자리에서 난 향',
    aquatic:c?'물음표로 두 길이 갈라지는 자리의 향':'리스트를 한 줄로 만든 자리의 향',
    musk:'함수가 자기 자신을 다시 부르는 곳의 잔향',
    leather:'함수 밖까지 이어지는 전역 변수의 향',
    amber:c?'NULL이나 EOF를 확인한 자리의 온기':'예외에 대비한 자리에서 남는 온기',
    smoky:c?'끝을 열어 둔 반복문의 연기 향':'무한 반복이나 동적 실행에서 나는 연기 향'
  };
  return why[note.key];
}
function tint(el,color){
  el.style.setProperty('--c',color);
  el.style.setProperty('--tint',color+'20');
}
function paintRows(){
  marks.replaceChildren();
  if(!marked) return;
  const {rows,height,padding,current}=marked;
  const start=Math.max(1,Math.floor((ta.scrollTop-padding)/height)+1);
  const end=start+Math.ceil(ta.clientHeight/height)+1;
  for(let n=start;n<=end;n++){
    if(!rows.has(n)) continue;
    const band=document.createElement('i');
    if(current===n && rows.size>1) band.className='current';
    band.dataset.line=n;
    band.style.top=(padding+(n-1)*height-ta.scrollTop)+'px';
    band.style.height=height+'px';
    marks.append(band);
  }
}
function clearRows(){
  marked=null;
  hint.textContent='';
  marks.replaceChildren();
  for(const b of links.children) b.setAttribute('aria-pressed','false');
}
function showRows(note,rows,index=0){
  clearRows();
  if(!rows?.length) return;
  const style=getComputedStyle(ta);
  const height=parseFloat(style.lineHeight),padding=parseFloat(style.paddingTop);
  const current=rows[index];
  marked={rows:new Set(rows),height,padding,current};
  tint(marks,note.color);
  const first=padding+(current-1)*height;
  if(first<ta.scrollTop || first+height>ta.scrollTop+ta.clientHeight){
    ta.scrollTop=first-2*height;
  }
  paintRows();
  for(const b of links.children) b.setAttribute('aria-pressed',b.dataset.note===note.key);
  hint.textContent=current+'행'+(rows.length>1?' 외 '+(rows.length-1)+'곳':'')+' · '+explain(note,rows.length);
}
function showOrigin(note,rows,index=0){
  if(!rows?.length) return;
  origin={note,rows,index};
  const line=rows[index];
  const text=lastSource.lines[line-1];
  tint($('#origin'),note.color);
  $('#originText').textContent=explain(note,rows.length);
  $('#traceNav').hidden=rows.length<2;
  $('#traceCount').textContent=(index+1)+' / '+rows.length;
  $('#originLine').textContent=line+'행';
  Wrapping.address(note,line);
  $('#goLine').setAttribute('aria-label','편집기에서 '+line+'행 보기');
  $('#originCode').textContent=text.trim()?text:'〈빈 줄〉';
  $('#originCode').scrollLeft=0;
  all('#topNotes .scent-link').forEach(b=>b.setAttribute('aria-pressed',b.dataset.note===note.key));
}
function stepOrigin(step){
  const {note,rows,index}=origin;
  const next=(index+step+rows.length)%rows.length;
  showOrigin(note,rows,next);
  showRows(note,rows,next);
}
$('#prevOrigin').onclick=()=>stepOrigin(-1);
$('#nextOrigin').onclick=()=>stepOrigin(1);
$('#goLine').onclick=()=>{
  const {note,rows,index}=origin;
  const line=rows[index];
  let offset=0;
  for(let i=0;i<line-1;i++) offset+=lastSource.lines[i].length+1;
  R.close();
  ta.focus();
  ta.setSelectionRange(offset,offset);
  ta.scrollLeft=0;
  showRows(note,rows,index);
};
function scentButton(note,p,modal){
  const button=document.createElement('button');
  button.className='scent-link';
  button.dataset.note=note.key;
  button.setAttribute('aria-pressed','false');
  button.setAttribute('aria-controls',modal?'origin':'sourceHint');
  button.innerHTML='<span class="dot"></span>'+esc(note.name);
  tint(button,note.color);
  const rows=p.features.evidence[note.key];
  const show=()=>{
    if(modal) showOrigin(note,rows);
    showRows(note,rows);
  };
  const leave=()=>{
    if(modal) return;
    if(chosen) chosen.show();
    else clearRows();
  };
  button.onpointerenter=e=>{if(e.pointerType==='mouse') show();};
  button.onpointerleave=leave;
  button.onfocus=()=>{if(button.matches(':focus-visible')) show();};
  button.onblur=leave;
  button.onclick=()=>{
    if(modal){ show(); return; }
    chosen=chosen?.button===button?null:{button,show};
    leave();
  };
  return button;
}
function renderLinks(p){
  chosen=null;
  clearRows();
  links.replaceChildren(...(p?.accords||[]).slice(0,3).map(note=>scentButton(note,p,false)));
}
function renderNotes(p){
  origin=null;
  const list=$('#topNotes');
  list.replaceChildren();
  if(!p.pyramid) return;
  for(const {key,label} of ScentCard.layers(p)){
    const li=document.createElement('li');
    const row=p.pyramid[key];
    li.innerHTML='<small>'+label+'</small>';
    if(row.length) li.append(...row.map(note=>scentButton(note,p,true)));
    else li.insertAdjacentHTML('beforeend','<span class="rest">여백</span>');
    list.append(li);
  }
  showOrigin(p.accords[0],p.features.evidence[p.accords[0].key]);
}

function syncScroll(){
  if(marked) paintRows();
  gut.scrollTop=syntax.scrollTop=ta.scrollTop;
  syntax.scrollLeft=ta.scrollLeft;
}
// 입력은 네이티브 textarea, 색만 뒤의 pre에 칠한다. 긴 소스는 평문으로 유지한다.
function syncEditor(){
  const text=ta.value;
  gut.textContent=text.split('\n').map((_,i)=>i+1).join('\n');
  syntax.style.width=ta.clientWidth+'px';
  syntax.style.height=gut.style.height=ta.clientHeight+'px';
  syntax.innerHTML=text.length>50000||!text ? '' : SourceText.highlight(text,language)+'\n';
  syncScroll();
  $('#erase').disabled=!text;
  $('#btnHear').disabled=!text.trim();
  presets.forEach(b=>b.setAttribute('aria-pressed',text===EXAMPLES[language][b.dataset.ex]));
}

const resize=window.ResizeObserver?new ResizeObserver(syncEditor):null;
function bindEditor(){
  ta.addEventListener('input',()=>{
    if(beforeTrial){
      beforeTrial=null;
      restoreLabel();
    }
    sampleLoaded=false;
    syncEditor();
    updateDraft();
  });
  ta.addEventListener('scroll',syncScroll);
  ta.addEventListener('paste',()=>{
    if(sampleLoaded && ta.selectionStart===ta.selectionEnd) ta.select();
  });
  ta.addEventListener('keydown',editKey);
  resize?.observe(ta);
}

// value만 바꾸면 다른 언어·예시를 열고 Ctrl+Z를 눌렀을 때 직전 문서가 섞일 수 있다.
// 문서를 교체할 때만 편집 이력을 끊는다. 현재 문서 안의 편집은 기본 실행 취소를 쓴다.
function setDocument(text){
  const place=document.createTextNode('');
  ta.replaceWith(place);
  ta.value=text;
  place.replaceWith(ta);
  ta.scrollTop=ta.scrollLeft=0;
  tabBypass=false;
}

function restoreLabel(){
  const restore=$('#restore');
  restore.hidden=!beforeTrial && saved===null;
  restore.lastChild.textContent=beforeTrial?'실험 전으로':'코드 복원';
}
function replaceCode(text, isExample=false){
  stopMix();
  beforeTrial=null;
  if(ta.value && !sampleLoaded) saved=ta.value;
  sampleLoaded=isExample;
  restoreLabel();
  setDocument(text);
  syncEditor();
  if(!isExample) preview();
}
function trySample(text){
  replaceCode(text,true);
  brew();
}
function selectLanguage(next){
  stopMix();
  if(language) drafts[language]={text:ta.value,saved,sampleLoaded,beforeTrial};
  language=next;
  const draft=drafts[next]||{text:EXAMPLES[next][0],saved:null,sampleLoaded:true};
  saved=draft.saved;
  sampleLoaded=draft.sampleLoaded;
  beforeTrial=draft.beforeTrial||null;
  setDocument(draft.text);
  ta.setAttribute('aria-label',next==='c'?'C 코드':'Python 코드');
  ta.placeholder=next==='c'?'// 내 C 코드 붙여넣기':'# 내 Python 코드 붙여넣기';
  $('#hook').textContent='주석은 꽃향기, '+(next==='c'?'printf':'print')+'는 시트러스. 한 줄마다 노래 한 마디와 시 한 행.';
  restoreLabel();
  all('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===language));
  presets.forEach(b=>{
    const text=EXAMPLES[language][b.dataset.ex];
    b.style.setProperty('--c',EDC.compose(text,EDC_NOTES,language).bottle.c1);
    b.onclick=()=>trySample(text);
  });
  renderGuide();
  syncEditor();
  emptyBottle();
  if(drafts[next]) preview();
  else previous=EDC.compose(ta.value,EDC_NOTES,language).accords||[];
}
all('[data-lang]').forEach(b=>b.onclick=()=>{
  if(b.dataset.lang!==language) selectLanguage(b.dataset.lang);
});
$('#erase').onclick=()=>{
  if(saved===null) saved=ta.value;
  replaceCode('');
  ta.focus();
};
$('#restore').onclick=()=>{
  if(beforeTrial){
    stopMix();
    setDocument(beforeTrial.text);
    sampleLoaded=beforeTrial.sampleLoaded;
    beforeTrial=null;
    restoreLabel();
    syncEditor();
    preview();
    ta.focus();
    return;
  }
  const draft=saved;
  saved=null;
  replaceCode(draft);
  ta.focus();
};

function brew(p=EDC.compose(ta.value,EDC_NOTES,language)){
  stopMix();
  syncEditor();
  if(last?.personal && lastSource.language===language && lastSource.code===ta.value){
    p={...p,personal:last.personal};
  }
  last=p;
  lastSource={code:ta.value,language,lines:ta.value.split('\n')};
  Comparison.record(p,lastSource,applyTrial);
  renderLinks(p);
  previous=p.accords||[];
  level=p.bottle?.fill||0;
  signature='';
  frameBottle(p,true);
  const impression=ScentCard.impression(p);
  caption(p.name,p.bottle?impression:p.review);
  resetActions();
  $('.sheet-body').open=false;
  R.classList.toggle('blank',!!(p.empty||p.unscented));
  R.classList.toggle('empty',!!p.empty);
  $('#resultTitle').textContent=p.empty?'빈 향수병':p.unscented?'무향':'나의 시향지';
  $('#pName').textContent=p.name;
  $('#pReview').textContent=p.bottle?impression:p.review;
  $('#editReview').hidden=!p.bottle;
  $('#longReview').textContent=p.review;
  Wrapping.read(p,lastSource);
  renderNotes(p);
  // 모달이 열린 뒤에 그려야 유리병 안의 수위 전환이 보인다.
  R.showModal();
  R.scrollTop=0;
  frameBottle(p);
  Wrapping.show(p);
  if(p.empty||p.unscented){
    $('#accords').replaceChildren();
    $('#pyramid').replaceChildren();
    $('#imagineBox').replaceChildren();
    return;
  }
  // 어코드 = 시향지 띠 (상위 6)
  $('#accords').innerHTML=p.accords.slice(0,6).map(a=>
    `<div class="accord"><b>${esc(a.name)}</b><div class="strip"><div class="fillbar" style="--level:${a.score}%;--c:${a.color}"></div></div><span class="strength">${a.strength}</span></div>`).join('');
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
  $('#pLonge').textContent=p.longevity.label;
  $('#pSillage').textContent=p.sillage;
  $('#pTpo').textContent=p.tpo;
  // 조향사의 상상 (가능성의 언어)
  $('#imagineBox').innerHTML=p.imagine.length
    ? `<h3 class="sec">조향사의 상상</h3>`+p.imagine.map(t=>`<p class="imagine">${esc(t)}</p>`).join('')
    : '';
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
    updateDraft();
  }
}
function applyTrial({at,addition}){
  if(ta.value!==lastSource.code||language!==lastSource.language) return;
  const checkpoint={text:ta.value,sampleLoaded};
  R.close();
  ta.focus();
  ta.setSelectionRange(at,at);
  insertAtCursor(ta,addition);
  if(ta.value!==checkpoint.text){
    beforeTrial=checkpoint;
    sampleLoaded=false;
    restoreLabel();
  }
}
let tabBypass=false;
function editKey(e){
  const ta=this;
  if(e.isComposing) return;
  if(e.key==='Enter' && (e.ctrlKey||e.metaKey)){ e.preventDefault(); if(!e.repeat) startMix(); return; }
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
    const block=language==='c'?/\{\s*$/.test(line):/:\s*$/.test(line);
    const indent=(line.match(/^[ \t]*/)[0])+(block?'    ':'');
    if(indent){
      e.preventDefault();
      insertAtCursor(ta,'\n'+indent);
    }
  }
}
brewButton.addEventListener('click',startMix);
// 문향: 조향 중이면 완성된 향으로 먼저 정리하고 무대를 연다. 시향지 위에서는 고친 시향평을 함께 쓴다.
$('#btnHear').onclick=()=>{
  if(mixing) updateDraft();
  const same=last && lastSource?.code===ta.value && lastSource.language===language;
  if(!Recital.open(ta.value,language,same?last:null)) ta.focus();
};
$('#btnRecital').onclick=()=>Recital.open(lastSource.code,lastSource.language,last);
all('.blind-entry').forEach(button=>button.onclick=()=>{
  if(mixing) updateDraft();
  Blind.open(language,button);
});
$('#btnAgain').addEventListener('click',()=>{ R.close(); ta.focus(); });

// 시향평은 결과물에만 쓰고, 분석과 비교에는 조향 엔진의 값만 보낸다.
const reviewDialog=$('#reviewEditor');
const letters=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
function reviewLength(){
  const input=$('#myReview');
  const value=input.value.trim();
  const count=Array.from(letters?letters.segment(value):value).length;
  $('#reviewCount').textContent=count+' / 32';
  input.setAttribute('aria-invalid',count>32);
  $('#writeReview').disabled=!count || count>32;
}
$('#editReview').onclick=()=>{
  if(!last?.bottle) return;
  const input=$('#myReview');
  input.value=last.personal||'';
  input.placeholder=ScentCard.impression({...last,personal:''});
  $('#restoreReview').hidden=!last.personal;
  reviewLength();
  reviewDialog.showModal();
  input.focus();
};
function putReview(personal){
  if(!last?.bottle) return;
  last={...last,personal};
  const text=ScentCard.impression(last);
  $('#pReview').textContent=text;
  caption(last.name,text);
  resetActions();
  reviewDialog.close();
}
function clearReviewField(){
  const input=$('#myReview');
  input.value=input.placeholder='';
  input.replaceWith(input.cloneNode(false));
}
$('#reviewForm').oninput=reviewLength;
$('#reviewForm').onsubmit=e=>{
  e.preventDefault();
  reviewLength();
  if(!$('#writeReview').disabled) putReview($('#myReview').value.trim());
};
$('#restoreReview').onclick=()=>putReview('');
reviewDialog.addEventListener('close',()=>{if(!reviewDialog.open) clearReviewField();});

// ‘비우기’는 한 번 복원할 수 있다. 교대할 때만 양쪽 언어와 이전 시향 기록을 함께 비운다.
$('#keepDesk').onclick=()=>$('#handover').close();
$('#newDesk').onclick=()=>{
  $('#handover').close();
  Gallery.handover();
  ScentCard.clear();
  clearReviewField();
  stopMix();
  resetActions();
  Comparison.reset();
  const next=language;
  delete drafts.c;
  delete drafts.python;
  language=saved=last=lastSource=origin=beforeTrial=null;
  Wrapping.clear();
  // 교대 전 입력기의 브라우저 실행 취소·다시 실행 이력도 다음 자리로 건너가지 않는다.
  resize?.unobserve(ta);
  ta.value='';
  const fresh=ta.cloneNode(false);
  ta.replaceWith(fresh);
  ta=fresh;
  bindEditor();
  for(const el of all('#topNotes,#originCode,#originLine,#originText,#traceCount,#bottleBox,#pName,#pReview,#longReview,#accords,#pyramid,#imagineBox,#pLonge,#pSillage,#pTpo')){
    el.replaceChildren();
  }
  $('#goLine').removeAttribute('aria-label');
  selectLanguage(next);
  $('[data-lang="'+next+'"]').focus({preventScroll:true});
  window.scrollTo(0,0);
};

/* 시향 노트 복사 — v1.5: 무향(수수께끼의 원료)은 어코드·지표가 없으니 이름·평론만 (예전엔 p.accords가 없어 TypeError) */
function copyText(){
  const p=last; if(!p||p.empty) return '';
  const lines=['[오 드 코드 — 시향 노트]','향수명: '+p.name,'평론: '+p.review];
  if(!p.unscented){
    lines.splice(2,0,ScentCard.impression(p),
      ...ScentCard.layers(p).map(n=>n.label+' · '+n.names));
    lines.push('지속력: '+p.longevity.label+' / 잔향: '+p.sillage,'추천: '+p.tpo);
  }
  return lines.join('\n');
}
/* v1.4(2군): execCommand 폴백 — file://·구형 환경에서도 복사 동작 */
function fallbackCopy(t){
  const el=document.createElement('textarea');
  el.value=t; el.style.position='fixed'; el.style.opacity='0';
  R.appendChild(el); el.select();
  let ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
  el.remove(); return ok;
}

let copyTimer;
function resetActions(){
  clearTimeout(copyTimer);
  $('#btnCopy span').textContent='시향 노트 복사';
}
$('#btnSave').addEventListener('click',()=>ScentCard.open(last,lastSource));
$('#btnCopy').addEventListener('click',function(){
  const p=last;
  const t=copyText(); if(!t) return;
  const status=this.querySelector('span');
  const done=ok=>{
    if(p!==last) return;
    status.textContent=ok?'복사됨':'텍스트 선택 후 복사 가능';
    clearTimeout(copyTimer);
    copyTimer=setTimeout(()=>status.textContent='시향 노트 복사',2200);
  };
  if(navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(()=>done(true),()=>done(fallbackCopy(t)));
  else done(fallbackCopy(t));
});
if(/Mac/.test(navigator.platform)) $('kbd').textContent='⌘ + Enter';
bindEditor();
selectLanguage('python');
window.EDC_APP={brew,copyText};
})();
