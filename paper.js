/* 두 전시 방식이 같은 미리보기, PNG 저장, A4 인쇄 경로를 쓴다. */
const Paper=(()=>{
  'use strict';
  function png(canvas){
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG')),'image/png'));
  }

  async function download(canvas,filename,button,info){
    button.disabled=true;
    try{
      const blob=await png(canvas);
      if(!canvas.isConnected) return;
      const link=document.createElement('a');
      link.download=filename;
      link.href=URL.createObjectURL(blob);
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    }catch{
      if(canvas.isConnected) info.textContent='PNG를 만들지 못했어요. 다시 저장할 수 있어요.';
    }finally{
      if(canvas.isConnected) button.disabled=false;
    }
  }

  let release;
  async function print(button,info,orientation,pages,draw,active){
    release?.();
    const stack=document.createElement('section');
    stack.id='printStack';
    stack.className=orientation;
    stack.setAttribute('aria-hidden','true');
    const rule=document.createElement('style');
    rule.textContent='@page{size:A4 '+orientation+';margin:0}';
    const prior=info.textContent;
    const owner=button.closest('dialog');
    let live=true;
    button.disabled=true;
    function cleanup(){
      live=false;
      document.body.classList.remove('printing');
      for(const img of stack.children) URL.revokeObjectURL(img.src);
      stack.remove();
      rule.remove();
      window.removeEventListener('afterprint',cleanup);
      owner.removeEventListener('close',cleanup);
      if(active()){
        button.disabled=false;
        info.textContent=prior;
      }
      release=null;
    }
    release=cleanup;
    owner.addEventListener('close',cleanup);
    try{
      for(let i=0;i<pages;i++){
        info.textContent='인쇄 준비 중 · '+(i+1)+' / '+pages+'장';
        const canvas=await draw(i);
        if(!live) return;
        if(!active()) return cleanup();
        const blob=await png(canvas);
        if(!canvas.isConnected) canvas.width=canvas.height=0;
        if(!live) return;
        if(!active()) return cleanup();
        const img=new Image();
        img.src=URL.createObjectURL(blob);
        stack.append(img);
        await img.decode();
        if(!live) return;
        if(!active()) return cleanup();
      }
      document.head.append(rule);
      document.body.append(stack);
      document.body.classList.add('printing');
      window.addEventListener('afterprint',cleanup);
      window.print();
    }catch{
      if(!live) return;
      cleanup();
      if(active()) info.textContent='인쇄 창을 열지 못했어요. PNG로 저장할 수 있어요.';
    }
  }
  // 확대는 현재 보이는 한 장만 복제한다. 설정을 다시 읽거나 원고를 다시 조판하지 않는다.
  const $=s=>document.querySelector(s);
  const viewer=$('#loupe'), table=$('#lightTable');
  let level=0, original=null;
  function resample(source,canvas,width,height){
    const density=Math.min(window.devicePixelRatio,source.width/width,source.height/height);
    canvas.width=Math.max(1,Math.round(width*density));
    canvas.height=Math.max(1,Math.round(height*density));
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(source,0,0,canvas.width,canvas.height);
    canvas.style.width=width+'px';
    canvas.style.height=height+'px';
  }
  function zoom(next,x=table.clientWidth/2,y=table.clientHeight/2){
    const image=table.firstElementChild;
    if(!image) return;
    const prior=image.getBoundingClientRect();
    const view=table.getBoundingClientRect();
    const u=(view.left+x-prior.left)/prior.width;
    const v=(view.top+y-prior.top)/prior.height;
    const fit=Math.min((table.clientWidth-28)/original.width,(table.clientHeight-28)/original.height,1);
    const max=Math.max(1,Math.ceil(Math.log2(1/fit)));
    level=Math.max(0,Math.min(max,next));
    const scale=Math.min(1,fit*2**level);
    // 3508px의 원본을 좁은 화면에 그냥 맞추면 가는 글자 획이 사라진다.
    // 현재 배율과 기기 픽셀 밀도에 맞추어 원본에서 한 번씩만 축소한다.
    resample(original,image,Math.round(original.width*scale),Math.round(original.height*scale));
    image.style.cursor=level===max?'zoom-out':'zoom-in';
    $('#zoomScale').textContent=Math.round(scale*100)+'%';
    $('#zoomMore').disabled=level===max;
    $('#zoomLess').disabled=level===0;
    table.scrollLeft=level?14+image.clientWidth*u-table.clientWidth/2:0;
    table.scrollTop=level?14+image.clientHeight*v-table.clientHeight/2:0;
  }
  function sharpen(target){
    const fine=target.querySelector('.reduced');
    const canvas=target.firstElementChild;
    if(!fine || !canvas.clientWidth) return;
    const {width,height}=canvas.getBoundingClientRect();
    fine.hidden=width*window.devicePixelRatio>=canvas.width*.7;
    if(!fine.hidden) resample(canvas,fine,width,height);
  }
  const previewSize=window.ResizeObserver?new ResizeObserver(entries=>{
    for(const entry of entries) sharpen(entry.target);
  }):null;
  function preview(target,canvas){
    const mark=document.createElement('span');
    mark.innerHTML='<svg class="icon" aria-hidden="true"><use href="#lens"/></svg>';
    // 저장과 확대에는 첫 번째 원본만 사용한다. 화면 크기의 사본은 흐릿한 축소를 막는다.
    const fine=document.createElement('canvas');
    fine.className='reduced';
    fine.setAttribute('aria-hidden','true');
    fine.hidden=true;
    target.replaceChildren(canvas,fine,mark);
    if(previewSize) sharpen(target);
  }
  for(const target of document.querySelectorAll('.expand-paper')){
    previewSize?.observe(target);
    target.onclick=()=>{
      const source=target.querySelector('canvas');
      if(!source || target.getAttribute('aria-busy')==='true') return;
      original=source;
      const image=document.createElement('canvas');
      image.setAttribute('role','img');
      image.setAttribute('aria-label',source.getAttribute('aria-label'));
      $('#loupeTitle').textContent=source.getAttribute('aria-label');
      table.replaceChildren(image);
      viewer.showModal();
      zoom(0);
      image.onclick=e=>{
        const box=table.getBoundingClientRect();
        zoom($('#zoomMore').disabled?0:level+1,e.clientX-box.left,e.clientY-box.top);
      };
    };
  }
  $('#zoomLess').onclick=()=>zoom(level-1);
  $('#zoomMore').onclick=()=>zoom(level+1);
  $('#zoomFit').onclick=()=>zoom(0);
  viewer.addEventListener('close',()=>{
    if(viewer.open) return;
    table.replaceChildren();
    original=null;
    $('#loupeTitle').textContent='크게 보기';
  });
  window.addEventListener('resize',()=>{if(viewer.open) zoom(0);});
  return {png,download,print,preview};
})();
