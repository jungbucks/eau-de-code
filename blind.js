/* 블라인드 시향 — 코드를 가린 채 악보를 듣고, 세 코드 가운데 어느 것의 노래인지 고른다.
   고른 뒤에는 세 코드를 번갈아 들으며 무엇이 달랐는지 확인할 수 있다. 점수나 기록은 남기지 않는다. */
const Blind=(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const panel=$('#riddle'), choices=$('#riddleCodes'), next=$('#riddleNext'), tell=$('#riddleTell');
  let language='python', round=0, order=[], opened=false, playing=0, origin=null;

  function shuffle(n){
    const list=[...Array(n).keys()];
    for(let i=n-1;i;i--){ const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]]; }
    return list;
  }
  const rounds=()=>EDC_NOTES.BLIND[language];

  function play(index){
    playing=index;
    const code=rounds()[round].codes[index];
    const score=Score.compose(code,EDC_NOTES,language);
    Recital.perform(score,{code,language},{
      mode:'blind',perfume:null,title:'블라인드 시향',subtitle:(round+1)+' / '+rounds().length,
      card:opened?'보기 '+(order.indexOf(index)+1)+'의 노래':rounds()[round].ask,
      cardNote:opened?'무엇이 달랐는지 다시 들어 봐요':rounds()[round].clue,
      closed:()=>{ panel.hidden=true; choices.replaceChildren(); origin?.isConnected && origin.focus(); }
    });
    mark();
  }
  function mark(){
    for(const b of choices.children){
      const index=+b.dataset.code;
      b.classList.toggle('answer',opened && index===0);
      b.classList.toggle('playing',opened && index===playing);
      const state=b.querySelector('.state');
      state.innerHTML=!opened?'이 노래 같아요':(index===0?'<svg class="icon" aria-hidden="true"><use href="#check"/></svg>처음 들은 노래':
        '<svg class="icon" aria-hidden="true"><use href="#play"/></svg>이 코드도 들어 보기');
    }
  }
  function choose(index){
    if(opened){ play(index); return; }
    opened=true;
    const quiz=rounds()[round];
    tell.textContent=(index===0?'귀가 밝네요. ':'처음 들은 노래는 보기 '+(order.indexOf(0)+1)+'이었어요. ')+quiz.tell;
    tell.hidden=false;
    $('#riddleClue').hidden=true;
    next.hidden=false;
    next.querySelector('span').textContent=round+1<rounds().length?'다음 향':'처음부터 다시';
    mark();
    next.focus({preventScroll:true});
  }
  function deal(){
    const quiz=rounds()[round];
    opened=false;
    order=shuffle(quiz.codes.length);
    $('#riddleAsk').textContent=quiz.ask;
    $('#riddleClue').textContent=quiz.clue;
    $('#riddleClue').hidden=false;
    tell.hidden=next.hidden=true;
    tell.textContent='';
    choices.replaceChildren(...order.map((index,i)=>{
      const b=document.createElement('button');
      b.dataset.code=index;
      b.innerHTML='<span class="which">보기 '+(i+1)+'</span><code>'+SourceText.highlight(quiz.codes[index],language)+'</code><span class="state"></span>';
      b.onclick=()=>choose(index);
      return b;
    }));
    panel.hidden=false;
    play(0);
  }
  next.onclick=()=>{ round=(round+1)%rounds().length; deal(); };
  function open(lang,from){
    language=lang;
    origin=from||null;
    round=0;
    deal();
  }
  return {open,get state(){ return {round,order,opened,playing}; }};
})();
