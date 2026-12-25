/* 우리 반 향수전. 이 창에서 고른 그림과 별칭만 사용하며 파일 이름은 출력하지 않는다. */
const Gallery=(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const dialog=$('#gallery'), roll=$('#roll'), preview=$('#wallPreview');
  const choose=$('#chooseArt'), title=$('#galleryTitle'), info=$('#wallInfo');
  const message=$('#galleryMessage'), undo=$('#undoArt'), own=$('#ownArt');
  const addFiles=$('#importArt'),example=$('#exampleArt');
  const save=$('#wallSave'),print=$('#printWall');
  const projector=$('#showArt'), projection=$('#projection');
  const density=[...dialog.querySelectorAll('[data-count]')];
  let items=[],count=4,page=0,exampleMode=false,latest,prior=null;
  let version=0,timer,loading=null,showing=0,slideId=0,examples;
  const currentTitle=()=>title.value.trim()||title.placeholder;
  const pages=()=>Math.ceil(items.length/count);
  const snapshot=()=>({items:items.map(item=>({...item})),count,page,title:currentTitle(),exampleMode});

  function invite(){
    if(examples) return;
    examples=[
      '# 창가의 장미\n# 맑은 날\nprint("봄")\n\nfor petal in rose:\n    smell(petal)',
      'def f(n):\n    if n==0:\n        return 0\n    return f(n-1)\nprint(f(3))',
      'words=["violet"]\n[x for x in words]\nfor sprout in garden:\n    water(sprout)',
      'print("Hello")\nprint("Summer")\nprint("!")\n# 레몬\n\ndef f():\n    return 1'
    ].map(code=>EDC.compose(code,EDC_NOTES));
    const parade=$('.parade');
    for(const p of [examples[1],examples[0],examples[3]]){
      const frame=document.createElement('div');
      frame.className='still';
      const box=document.createElement('div');
      frame.append(box);
      parade.append(frame);
      Flacon.draw(box,p);
    }
  }

  function open(last){
    if(!items.length) invite();
    latest=last?.bottle?{seed:last.seed,name:last.name,bottle:last.bottle,pyramid:last.pyramid,accords:last.accords,personal:last.personal}:null;
    own.hidden=!latest;
    own.title=latest?latest.name+' · 코드 없는 시향지':'';
    message.textContent='';
    sync();
  }
  dialog.addEventListener('close',()=>{
    if(dialog.open) return;
    version++;
    clearTimeout(timer);
    loading=null;
    latest=null;
    busy(false);
    preview.replaceChildren();
    roll.replaceChildren();
    dialog.classList.remove('dragging');
  });

  function busy(on){
    addFiles.disabled=example.disabled=own.disabled=undo.disabled=on;
    $('#hanging').inert=on;
    dialog.setAttribute('aria-busy',on);
  }

  function sync(){
    const empty=!items.length;
    if(empty) invite();
    dialog.classList.toggle('has-art',!empty);
    $('#invitation').hidden=example.hidden=!empty;
    $('#hanging').hidden=empty;
    $('#gallery [data-dialog=handover]').hidden=empty||exampleMode||!latest;
    undo.hidden=!prior;
    $('#importArt span').textContent=empty?'PNG 가져오기':exampleMode?'내 PNG로 바꾸기':'PNG 더하기';
    $('#galleryHint').textContent=empty
      ?'PNG를 이곳에 끌어 놓아도 돼요. 작품은 이 기기에서만 열리며 새로고침하면 사라져요.'
      :exampleMode?'예시 작품이에요. 내 작품을 가져오면 예시는 빠져요.'
        :'파일명은 들어가지 않아요. 그림 속 글은 그대로 남아요. 새로고침하면 전시가 비워져요.';
    $('#rollTitle').textContent='작품 순서 · '+items.length+'점';
    page=Math.min(page,Math.max(0,pages()-1));
    density.forEach(el=>el.setAttribute('aria-pressed',+el.dataset.count===count));
    list();
    update();
  }

  // 입력이 계속되면 마지막 배치만 그린다. 완성되기 전에는 이전 그림을 저장할 수 없다.
  function update(delay=0){
    const request=++version;
    const active=()=>dialog.open && version===request;
    clearTimeout(timer);
    save.disabled=print.disabled=true;
    if(!items.length){
      preview.replaceChildren();
      return;
    }
    $('#wallPaging').hidden=pages()<=1;
    $('#wallPrev').disabled=page===0;
    $('#wallNext').disabled=page+1>=pages();
    $('#wallCount').textContent=(page+1)+' / '+pages();
    $('#wallSave span').textContent=pages()>1?'이 장 PNG 저장':'PNG 저장';
    $('#printWall span').textContent=pages()>1?'전체 인쇄':'인쇄';
    [...roll.children].forEach((li,i)=>li.classList.toggle('current',Math.floor(i/count)===page));
    preview.setAttribute('aria-busy','true');
    timer=setTimeout(async()=>{
      if(!active()) return;
      try{
        const canvas=await Wall.sheet(snapshot(),page,active);
        if(!active()) return;
        Paper.preview(preview,canvas);
        save.disabled=print.disabled=false;
        info.textContent=items.some(item=>item.wide) && count>2?
          '가로 작품의 코드는 한 장에 2점일 때 더 크게 보여요.':'2480 × 3508 px · A4 세로';
      }catch{
        if(!active()) return;
        preview.replaceChildren();
        info.textContent='그림을 다시 읽을 수 없어요. PNG를 다시 가져올 수 있어요.';
      }finally{
        if(active()) preview.setAttribute('aria-busy','false');
      }
    },delay);
  }
  function go(n){
    page=n;
    const first=roll.children[page*count];
    if(first) roll.scrollTop=first.offsetTop-roll.firstElementChild.offsetTop;
    update();
  }
  $('#wallPrev').onclick=()=>go(page-1);
  $('#wallNext').onclick=()=>go(page+1);
  title.oninput=()=>update(180);
  density.forEach(el=>el.onclick=()=>{
    const target=Math.floor(page*count/+el.dataset.count);
    count=+el.dataset.count;
    density.forEach(b=>b.setAttribute('aria-pressed',b===el));
    go(target);
  });

  function list(){
    const fragment=document.createDocumentFragment();
    items.forEach((item,index)=>{
      const row=document.createElement('li');
      const n=index+1;
      row.innerHTML='<button class="show-one" aria-haspopup="dialog"><img alt=""></button>'+
        '<input type="text" placeholder="별칭 (선택)" maxlength="14" autocomplete="off">'+
        '<button class="up"><svg class="icon" aria-hidden="true"><use href="#prev"/></svg></button>'+
        '<button class="down"><svg class="icon" aria-hidden="true"><use href="#next"/></svg></button>'+
        '<button class="remove"><svg class="icon" aria-hidden="true"><use href="#close"/></svg></button>';
      const [view,alias,up,down,remove]=row.children;
      view.querySelector('img').src=item.thumb;
      alias.value=item.alias;
      for(const [el,label] of [[view,'크게 보기'],[alias,'별칭'],[up,'앞으로'],[down,'뒤로'],[remove,'빼기']]){
        el.setAttribute('aria-label',n+'번 작품 '+label);
        el.title=n+'번 작품 '+label;
      }
      up.disabled=index===0;
      down.disabled=n===items.length;
      alias.onfocus=()=>{
        const target=Math.floor(index/count);
        if(target!==page) go(target);
      };
      alias.oninput=()=>{item.alias=alias.value;update(180);};
      view.onclick=()=>present(index);
      up.onclick=()=>move(index,index-1);
      down.onclick=()=>move(index,index+1);
      remove.onclick=()=>move(index,-1);
      fragment.append(row);
    });
    const offset=roll.scrollTop;
    roll.replaceChildren(fragment);
    roll.scrollTop=offset;
  }

  function move(index,to){
    prior=snapshot();
    const [item]=items.splice(index,1);
    if(to>=0) items.splice(to,0,item);
    const next=to<0?Math.min(index,items.length-1):to;
    page=next<0?0:Math.floor(next/count);
    if(!items.length) exampleMode=false;
    sync();
    const target=roll.children[next];
    const action=target?.querySelector(to<0?'.remove':to<index?'.up':'.down');
    (action?.disabled?target.firstElementChild:action||undo).focus({preventScroll:true});
    target?.scrollIntoView({block:'nearest'});
    message.textContent=to<0?index+1+'번 작품을 뺐어요.':(index+1)+'번 작품을 '+(to+1)+'번째로 옮겼어요.';
  }

  $('#clearArt').onclick=()=>{
    prior=snapshot();
    items=[];
    exampleMode=false;
    page=0;
    title.value='';
    sync();
    undo.focus();
    message.textContent='전시에서 작품을 모두 뺐어요. 원본 PNG는 그대로예요.';
  };
  undo.onclick=()=>{
    if(!prior) return;
    ({items,count,page,exampleMode}=prior);
    title.value=prior.title===title.placeholder?'':prior.title;
    prior=null;
    sync();
    addFiles.focus();
    message.textContent='직전 배치로 돌아왔어요.';
  };

  async function collect(values,kind){
    if(loading || !values.length) return;
    const job=loading={};
    busy(true);
    const additions=[];
    let skipped=0;
    for(const [i,value] of values.entries()){
      message.textContent='작품을 여는 중 · '+(i+1)+' / '+values.length;
      try{
        additions.push(kind==='file'?await Wall.read(value):await Wall.fromBottle(value,kind==='demo'));
      }catch{skipped++;}
      if(job!==loading) return;
    }
    loading=null;
    busy(false);
    if(!additions.length){
      message.textContent='열 수 있는 PNG가 없어요. 3,600만 화소 이내의 PNG를 담을 수 있어요.';
      return;
    }
    const fresh=!items.length||exampleMode;
    if(items.length) prior=snapshot();
    if(fresh){
      items=[];
      count=additions.some(item=>item.wide)?2:4;
    }
    exampleMode=kind==='demo';
    page=Math.floor(items.length/count);
    items.push(...additions);
    sync();
    message.textContent=skipped?additions.length+'점을 담고 열 수 없는 파일 '+skipped+'개는 건너뛰었어요.':
      kind==='own'?'시향평과 향수병을 담았어요. 코드는 들어가지 않아요.':'';
    dialog.scrollTop=0;
    const firstAdded=roll.children[items.length-additions.length];
    roll.scrollTop=firstAdded.offsetTop-roll.firstElementChild.offsetTop;
    if(fresh) dialog.querySelector('header button').focus({preventScroll:true});
    else addFiles.focus({preventScroll:true});
  }
  addFiles.onclick=()=>choose.click();
  choose.onchange=()=>{
    const files=Array.from(choose.files);
    choose.value='';
    collect(files,'file');
  };
  example.onclick=()=>collect(examples,'demo');
  own.onclick=()=>{if(latest) collect([latest],'own');};
  dialog.ondragover=e=>{
    if(!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    dialog.classList.add('dragging');
    e.dataTransfer.dropEffect='copy';
  };
  dialog.ondragleave=e=>{if(!dialog.contains(e.relatedTarget)) dialog.classList.remove('dragging');};
  dialog.ondrop=e=>{
    if(!e.dataTransfer.files.length) return;
    e.preventDefault();
    dialog.classList.remove('dragging');
    collect(Array.from(e.dataTransfer.files),'file');
  };

  save.onclick=()=>{
    const name=currentTitle().replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_');
    Paper.download(preview.firstElementChild,name+'-'+(page+1)+'.png',save,info);
  };
  print.onclick=()=>{
    const state=snapshot(),request=version,canvas=preview.firstElementChild;
    const active=()=>dialog.open && request===version && canvas.isConnected;
    Paper.print(print,info,'portrait',pages(),i=>i===state.page?canvas:Wall.sheet(state,i,active),active);
  };

  async function present(index){
    const id=++slideId;
    showing=(index+items.length)%items.length;
    const item=items[showing];
    $('#showTitle').textContent=currentTitle();
    $('#showCaption').textContent=[item.alias.trim(),(showing+1)+' / '+items.length].filter(Boolean).join('  ·  ');
    $('#showPrev').hidden=$('#showNext').hidden=items.length<2;
    if(!projector.open) projector.showModal();
    projection.replaceChildren();
    try{
      const canvas=await Wall.slide(item);
      if(id!==slideId || !projector.open) return;
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label',(showing+1)+'번 작품 '+item.alias);
      Paper.preview(projection,canvas);
    }catch{
      if(id===slideId) projection.textContent='그림을 다시 읽을 수 없어요.';
    }
  }
  $('#present').onclick=()=>present(page*count);
  $('#showPrev').onclick=()=>present(showing-1);
  $('#showNext').onclick=()=>present(showing+1);
  projector.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||items.length<2) return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      present(showing+(e.key==='ArrowLeft'?-1:1));
    }
  };
  projector.addEventListener('close',()=>{
    if(projector.open) return;
    slideId++;
    projection.replaceChildren();
  });
  function handover(){
    if(dialog.open) dialog.close();
    latest=prior=null;
    own.title='';
    own.hidden=undo.hidden=true;
  }
  return {open,handover};
})();
