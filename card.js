/* 미리보기와 저장 파일은 같은 캔버스다. 기본형에서는 소스에 접근하지 않는다. */
const ScentCard=(()=>{
  const $=s=>document.querySelector(s);
  const dialog=$('#printDialog'), slot=$('#printPreview'), info=$('#printInfo');
  const save=$('#downloadCard'), withNotes=$('#withNotes');
  const label=save.querySelector('span');
  const choices=[...dialog.querySelectorAll('[data-format]')];
  const css=getComputedStyle(document.body);
  const token=key=>css.getPropertyValue('--'+key).trim();
  const impression=p=>p.personal||EDC_NOTES.IMPRESSIONS[p.accords?.[0].key]||EDC_NOTES.IMPRESSIONS.unscented;
  const font=(key,size,weight=400)=>weight+' '+size+'px '+token(key);
  const layers=p=>[['top','탑'],['heart','미들'],['base','베이스']].map(([key,label])=>{
    const notes=p.pyramid?.[key]||[];
    return {key,label,names:notes.map(n=>n.name).join(' · ')||'여백',color:notes[0]?.color||token('sheet')};
  });

  function loadImage(src){
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);
      img.onerror=reject;
      img.src=src;
    });
  }

  async function artwork(p,size=1800){
    // 완성 수위로 새 병을 그린다. 비교나 전시 예시를 그려도 편집 중인 병은 변하지 않는다.
    const frame=document.createElement('div');
    const box=document.createElement('div');
    frame.className='still';
    frame.style.cssText='position:fixed;visibility:hidden;inset:0;width:320px';
    frame.append(box);
    document.body.append(frame);
    let images,glassSrc;
    try{
      Flacon.draw(box,p);
      const glass=box.querySelector('svg');
      glass.querySelector('defs').append(document.querySelector('#bloom').cloneNode(true));
      glass.setAttribute('width',size*2/3);
      glass.setAttribute('height',size*5/6);
      const xml=new XMLSerializer().serializeToString(glass);
      glassSrc='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
      images=['::before','::after'].map(side=>{
        const source=getComputedStyle(frame,side).backgroundImage;
        return source.match(/data:image\/webp;base64,[a-z0-9+/=]+/i)[0];
      });
    }finally{frame.remove();}
    const [bottle,...art]=await Promise.all([glassSrc,...images].map(loadImage));
    await document.fonts.ready;

    const picture=document.createElement('canvas');
    picture.width=picture.height=size;
    const ctx=picture.getContext('2d');
    ctx.scale(size/716,size/716);
    ctx.translate(-182,-116);
    // 화면처럼 수채화와 유리병을 먼저 합친 뒤 종이색을 한 번만 입힌다.
    ctx.fillStyle='white';
    ctx.fillRect(0,0,1080,1350);
    ctx.globalAlpha=.82;
    ctx.drawImage(art[0],218,159,322,644);
    ctx.drawImage(art[1],540,159,322,644);
    ctx.globalAlpha=1;
    // 좌우 수채화만 바깥 15%, 이음매 10%, 위 7%, 아래 9%를 종이색으로 녹인다.
    for(const coords of [[218,0,266,0],[862,0,814,0],[0,159,0,204],[0,803,0,745]]){
      const fade=ctx.createLinearGradient(...coords);
      fade.addColorStop(0,'white');
      fade.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=fade;
      ctx.fillRect(218,159,644,644);
    }
    const seam=ctx.createLinearGradient(508,0,572,0);
    seam.addColorStop(0,'rgba(255,255,255,0)');
    seam.addColorStop(.5,'white');
    seam.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=seam;
    ctx.fillRect(508,159,64,644);
    ctx.drawImage(bottle,340,310,400,500);
    ctx.globalCompositeOperation='multiply';
    ctx.fillStyle=token('bg');
    ctx.fillRect(0,0,1080,1350);
    ctx.globalCompositeOperation='source-over';
    return picture;
  }

  function portrait(ctx,p,picture,notes){
    if(!notes){
      ctx.drawImage(picture,40,40,1000,1000);
      return;
    }
    ctx.fillStyle=token('accent-ink');
    ctx.textAlign='center';
    ctx.font='bold 40px Georgia, serif';
    ctx.fillText('Eau de Code',540,95);
    ctx.drawImage(picture,184,105,712,712);
    ctx.fillStyle=token('text');
    ctx.font=font('serif',55,700);
    ctx.fillText(p.name,540,876,936);
    ctx.font=font('serif',33);
    ctx.fillText(impression(p),540,949,930);
    ctx.fillStyle=token('rule');
    ctx.fillRect(112,1006,856,2);
    ctx.textAlign='left';
    layers(p).forEach(({label,names,color},i)=>{
      const y=1087+i*80;
      ctx.fillStyle=token('accent-ink');
      ctx.font=font('sans',30,600);
      ctx.fillText(label,134,y);
      ctx.beginPath();
      ctx.arc(318,y-11,12,0,Math.PI*2);
      ctx.fillStyle=color;
      ctx.fill();
      ctx.strokeStyle=token('rule');
      ctx.stroke();
      ctx.fillStyle=token('text');
      ctx.font=font('sans',34);
      ctx.fillText(names,364,y,590);
    });
  }

  // 접힌 줄은 행 번호 없이 이어 쓰고, 경계에서 끊긴 토큰은 양쪽에 같은 색으로 그린다.
  function layout(lines,description){
    const measure=document.createElement('canvas').getContext('2d');
    const size=lines.length<=12?30:lines.length<=20?26:22;
    measure.font=font('mono',size);
    const height=Math.round(size*1.55);
    const perPage=Math.floor(932/height);
    const rows=[];
    const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ko',{granularity:'grapheme'}):null;
    lines.forEach(({text,parts,num})=>{
      let row='', start=0, index=0;
      function wrap(){
        const end=start+row.length;
        const runs=[];
        while(index<parts.length && parts[index].start<end){
          const part=parts[index];
          const right=part.start+part.text.length;
          runs.push({type:part.type,text:text.slice(Math.max(start,part.start),Math.min(right,end))});
          if(right>end) break;
          index++;
        }
        rows.push({num,runs});
        start=end;
        num='';
        row='';
      }
      if(text.length<80 && measure.measureText(text).width<=742) row=text;
      else{
        for(const c of segmenter?segmenter.segment(text):text){
          const letter=c.segment||c;
          if(row && measure.measureText(row+letter).width>742) wrap();
          row+=letter;
        }
      }
      wrap();
    });
    return {rows,size,height,perPage,pages:Math.ceil(rows.length/perPage),description};
  }

  function listing(ctx,source,flow,page){
    const {rows,size,height,perPage,pages}=flow;
    ctx.fillStyle=token('sheet');
    ctx.fillRect(807,44,903,1152);
    ctx.fillStyle=token('rule');
    ctx.fillRect(806,44,2,1152);
    const visible=rows.slice(page*perPage,(page+1)*perPage);
    const top=620-(visible.length*height+90)/2;
    ctx.textAlign='left';
    ctx.fillStyle=token('accent-ink');
    ctx.font=font('mono',30,600);
    ctx.fillText(source.language==='c'?'C':'Python',860,top+28);
    const detail=[flow.description,pages>1?(page+1)+' / '+pages:''].filter(Boolean).join('   ·   ');
    ctx.font=font('sans',23);
    ctx.textAlign='right';
    ctx.fillText(detail,1655,top+28,622);
    ctx.fillStyle=token('rule');
    ctx.fillRect(860,top+53,795,2);
    const colors={comment:'rose',output:'orange',str:'string',fn:'call',key:'keyword',builtin:'code-mint'};
    visible.forEach(({num,runs},i)=>{
      const y=top+93+i*height;
      ctx.font=font('mono',size*.8);
      ctx.fillStyle=token('mute');
      ctx.textAlign='right';
      ctx.fillText(num,889,y,55);
      ctx.font=font('mono',size);
      ctx.textAlign='left';
      let x=912;
      for(const part of runs){
        ctx.fillStyle=token(colors[part.type]||'code-text');
        ctx.fillText(part.text,x,y,Math.max(1,1660-x));
        x+=ctx.measureText(part.text).width;
      }
    });
  }

  function build({p,picture,source,flow,page,extended},notes,resolution=2){
    const canvas=document.createElement('canvas');
    const w=extended?1754:1080,h=extended?1240:notes?1350:1080;
    canvas.width=w*resolution;
    canvas.height=h*resolution;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',p.name+(extended?' 전시용 코드 포함':' 기본')+' 미리보기');
    const ctx=canvas.getContext('2d');
    ctx.scale(resolution,resolution);
    ctx.fillStyle=token('bg');
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle=token('rule');
    ctx.lineWidth=2;
    ctx.strokeRect(28,28,w-56,h-56);
    ctx.save();
    if(extended){
      const scale=740/1080;
      ctx.translate(48,(h-(notes?1350:1080)*scale)/2);
      ctx.scale(scale,scale);
    }
    portrait(ctx,p,picture,notes);
    ctx.restore();
    if(extended) listing(ctx,source,flow,page);
    return canvas;
  }

  let current=null;
  const panel=$('#scopePanel'),first=$('#firstLine'),last=$('#lastLine');
  const proof=$('#proof'),error=$('#rangeError'),printAll=$('#printAll');
  const hideComments=$('#hideComments'),hideStrings=$('#hideStrings');

  function resetRange(){
    const total=current.source.lines.length;
    first.max=last.max=last.value=total;
    first.value=1;
  }

  function editScope(){
    const s=current;
    if(!s?.extended) return;
    const options={
      first:first.valueAsNumber,last:last.valueAsNumber,
      hideComments:hideComments.checked,hideStrings:hideStrings.checked
    };
    s.page=0;
    s.flow=null;
    s.lines=SourceText.project(s.source.code,s.source.language,options);
    const total=s.source.lines.length;
    const details=[];
    if(options.first!==1 || options.last!==total){
      details.push(options.first===options.last?options.first+'행':options.first+'–'+options.last+'행');
    }
    if(options.hideComments) details.push('주석 가림');
    if(options.hideStrings) details.push('문자열 가림');
    s.description=details.join(' · ');
    const valid=s.lines.length>0;
    $('#scopeSummary').textContent=valid?(s.description||'전체 '+total+'행 · 원문'):'행 범위 확인';
    error.hidden=valid;
    error.textContent=valid?'':'1행부터 '+total+'행 사이에서 시작 행과 끝 행을 순서대로 고를 수 있어요.';
    first.setAttribute('aria-invalid',!valid);
    last.setAttribute('aria-invalid',!valid);
    $('#confirmScope').disabled=!valid;
    proof.hidden=!valid;
    proof.innerHTML=s.lines.map(row=>'<span class="proof-row"><span>'+row.num+'</span><code>'+
      SourceText.markup(row.parts)+'</code></span>').join('');
    proof.scrollTop=0;
    refresh();
  }

  function refresh(){
    const s=current;
    if(!s) return;
    const extended=s.extended;
    choices.forEach(b=>b.setAttribute('aria-pressed',(b.dataset.format==='exhibit')===extended));
    panel.hidden=printAll.hidden=!extended;
    save.disabled=printAll.disabled=true;
    $('.paging').hidden=true;
    slot.replaceChildren();
    if(extended && !s.lines?.length){
      info.textContent='‘전시할 코드 고르기’에서 행 범위를 확인할 수 있어요.';
      return;
    }
    if(!s.picture || (extended && panel.open)) return;
    if(extended && !s.flow) s.flow=layout(s.lines,s.description);
    const pages=extended?s.flow.pages:1;
    const canvas=build(s,withNotes.checked);
    Paper.preview(slot,canvas);
    $('.paging').hidden=pages<=1;
    $('#prevPage').disabled=s.page===0;
    $('#nextPage').disabled=s.page+1>=pages;
    $('#pageCount').textContent=(s.page+1)+' / '+pages;
    info.textContent=canvas.width+' × '+canvas.height+' px · '+(extended
      ?'A4 가로 · '+(s.description?'선택한 코드':'코드 원문')+' 포함'
      :'코드는 담기지 않아요.');
    save.disabled=printAll.disabled=false;
    label.textContent=pages>1?'이 장 PNG 저장':'PNG 내려받기';
    printAll.querySelector('span').textContent=pages>1?'전체 인쇄':'인쇄';
  }
  async function open(p,source){
    if(!p||p.empty) return;
    const s=current={p,source,extended:false,page:0,notes:{basic:false,exhibit:true}};
    withNotes.checked=hideComments.checked=hideStrings.checked=false;
    panel.open=false;
    info.textContent='시향지를 그리는 중입니다.';
    label.textContent='PNG 내려받기';
    refresh();
    dialog.showModal();
    dialog.scrollTop=0;
    try{
      const picture=await artwork(p);
      if(current!==s) return;
      s.picture=picture;
      refresh();
    }catch(err){
      if(current===s) info.textContent='그림을 불러오지 못했어요. 창을 닫았다 다시 열면 새로 그립니다.';
      console.error(err);
    }
  }

  choices.forEach(button=>button.onclick=()=>{
    const extended=button.dataset.format==='exhibit';
    if(current.extended===extended) return;
    current.extended=extended;
    current.page=0;
    withNotes.checked=current.notes[button.dataset.format];
    panel.open=false;
    if(extended && !current.lines){
      resetRange();
      editScope();
    }else refresh();
  });
  for(const field of [first,last,hideComments,hideStrings]) field.oninput=editScope;
  $('#allLines').onclick=()=>{resetRange();editScope();};
  $('#confirmScope').onclick=()=>{
    panel.open=false;
    panel.querySelector('summary').focus();
    dialog.scrollTop=0;
  };
  panel.ontoggle=()=>{if(current?.extended) refresh();};
  withNotes.onchange=()=>{
    current.notes[current.extended?'exhibit':'basic']=withNotes.checked;
    refresh();
  };
  $('#prevPage').onclick=()=>{current.page--;refresh();};
  $('#nextPage').onclick=()=>{current.page++;refresh();};
  function clear(){
    current=null;
    slot.replaceChildren();
    proof.replaceChildren();
    panel.open=false;
    $('#scopeSummary').textContent='';
    first.value=last.value='';
  }
  dialog.addEventListener('close',()=>{if(!dialog.open) clear();});

  save.onclick=()=>{
    const s=current;
    const suffix=s.extended?'전시용-코드포함'+(s.flow.pages>1?'-'+(s.page+1):''):withNotes.checked?'시향지':'기본';
    Paper.download(slot.firstElementChild,s.p.name+'-'+suffix+'.png',save,info);
  };
  printAll.onclick=()=>{
    const s=current, canvas=slot.firstElementChild, notes=withNotes.checked;
    const active=()=>current===s && dialog.open && canvas.isConnected;
    Paper.print(printAll,info,'landscape',s.flow.pages,
      page=>page===s.page?canvas:build({...s,page},notes),active);
  };

  async function keepsake(p,quality=2){
    const picture=await artwork(p,quality===1?900:1800);
    const canvas=build({p,picture},true,quality);
    picture.width=picture.height=0;
    return canvas;
  }

  return {open,layers,keepsake,artwork,clear,impression};
})();
