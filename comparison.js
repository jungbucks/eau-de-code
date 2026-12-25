/* 한 줄 실험의 두 번째 병은 미리보기다. '조향하기'가 끝난 경우에만 비교 기록을 갱신한다. */
const Comparison=(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const dialog=$('#studyDialog'), entry=$('#btnStudy'), modes=$('#studyModes');
  const kinds=$('#trialKinds'), list=$('#differences');
  let remember=ScentStudy.notebook();
  const frames=[...dialog.querySelectorAll('figure')];
  let history,source,apply,mode,kind,plan;

  function describe(frame,sample,label){
    frame.querySelector('p').textContent=label;
    const box=frame.querySelector('.still>div');
    Flacon.draw(box,sample);
    const caption=frame.querySelector('figcaption');
    caption.replaceChildren();
    const title=document.createElement('b');
    title.textContent=sample.name;
    const notes=document.createElement('span');
    notes.textContent=sample.accords.slice(0,3).map(a=>a.name).join(' · ')||'무향';
    caption.append(title,notes);
  }

  function explain(left,right){
    const delta=ScentStudy.differences(left,right,plan?.key);
    list.replaceChildren();
    $('#similar').hidden=!!delta.length;
    for(const row of delta){
      const item=document.createElement('li');
      const name=document.createElement('b'), detail=document.createElement('span'), change=document.createElement('span');
      name.style.setProperty('--c',row.color);
      name.textContent=row.name;
      const what=(source.language==='c' && EDC_NOTES.C_SIGNALS[row.key]) || EDC_NOTES.SIGNALS[row.key];
      const count=n=>n+row.unit;
      detail.textContent=what+' '+count(row.from)+(row.from===row.to?'':' → '+count(row.to));
      if(row.ratio) detail.textContent+=row.ratio>0?' · 비중이 늘었어요':' · 비중이 줄었어요';
      change.textContent=EDC_NOTES.CHANGES[row.kind];
      item.append(name,detail,change);
      list.append(item);
    }
  }

  function render(){
    const testing=mode==='trial';
    const {current,prior}=history;
    $('#studyTitle').textContent=prior?'두 향 나란히':'한 줄을 더하면?';
    modes.hidden=!prior;
    for(const b of modes.children) b.setAttribute('aria-pressed',b.dataset.study===mode);
    for(const b of kinds.children) b.setAttribute('aria-pressed',b.dataset.trial===kind);
    kinds.hidden=$('#trialNote').hidden=!testing;
    $('#historyNote').hidden=testing;
    plan=null;
    if(testing){
      plan=ScentStudy.trial(source.code,source.language,kind);
      const candidate=ScentStudy.sample(EDC.compose(plan.code,EDC_NOTES,source.language));
      describe(frames[0],current,'지금 향');
      describe(frames[1],candidate,'한 줄 더한 향');
      explain(current,candidate);
      $('#trialSnippet').textContent=plan.inserted||'〈빈 줄〉';
      $('#trialMessage').textContent=plan.editable
        ?'지금은 미리보기예요. 줄을 넣은 뒤에도 바로 되돌릴 수 있어요.'
        :'출력을 가정한 향이에요. 이 C 코드에는 넣지 않아요.';
      $('#applyTrial').hidden=!plan.editable;
    }else{
      describe(frames[0],prior,'직전 향');
      describe(frames[1],current,'지금 향');
      explain(prior,current);
      $('#historyNote').textContent=(source.language==='c'?'C':'Python')+' 코드로 조향한 두 병이에요. 새로고침하면 비교 기록이 사라져요.';
    }
  }

  for(const b of kinds.children){
    const note=EDC_NOTES.ACCORDS.find(a=>a.key===b.dataset.trial);
    b.style.setProperty('--c',note.color);
    b.onclick=()=>{kind=b.dataset.trial; render();};
  }
  for(const b of modes.children) b.onclick=()=>{mode=b.dataset.study; render();};
  entry.onclick=()=>{
    mode=history.prior?'previous':'trial';
    // 첫 실험에서는 지금 가장 진한 향과 다른 재료를 한 방울 더해 본다.
    kind=history.current.accords[0]?.key==='floral' && ScentStudy.trial(source.code,source.language,'citrus').editable?'citrus':'floral';
    dialog.showModal();
    render();
    dialog.scrollTop=0;
  };
  $('#applyTrial').onclick=()=>{
    if(!plan?.editable) return;
    dialog.close();
    apply(plan);
  };
  dialog.addEventListener('close',()=>{if(!dialog.open) plan=null;});

  function record(p,s,onApply){
    history=remember(p,s.language);
    source=s;
    apply=onApply;
    entry.hidden=!history;
    entry.querySelector('span').textContent=history?.prior?'두 향 비교':'한 줄 실험';
  }
  function reset(){
    remember=ScentStudy.notebook();
    history=source=plan=apply=null;
    list.replaceChildren();
    for(const frame of frames){
      frame.querySelector('.still>div').replaceChildren();
      frame.querySelector('figcaption').replaceChildren();
    }
    entry.hidden=true;
  }
  return {record,reset};
})();
