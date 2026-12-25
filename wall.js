/* 학생의 원본은 로컬 Blob으로 보관한다. 배치할 때 한 장씩 열고, 여백을 두어 전체 그림을 담는다. */
const Wall=(()=>{
  'use strict';
  const css=getComputedStyle(document.body);
  const token=name=>css.getPropertyValue('--'+name).trim();
  const W=2480,H=3508;

  function surface(w,h){
    const canvas=document.createElement('canvas');
    canvas.width=w;
    canvas.height=h;
    const ctx=canvas.getContext('2d');
    ctx.imageSmoothingQuality='high';
    return ctx;
  }

  async function decode(blob,paint){
    if(blob instanceof HTMLCanvasElement) return paint(blob);
    if(typeof createImageBitmap==='function'){
      const image=await createImageBitmap(blob);
      try{return paint(image);}finally{image.close();}
    }
    const img=new Image();
    img.src=URL.createObjectURL(blob);
    try{await img.decode();return paint(img);}
    finally{URL.revokeObjectURL(img.src);}
  }

  function fit(image,x,y,w,h){
    const scale=Math.min(w/image.width,h/image.height);
    const width=Math.round(image.width*scale),height=Math.round(image.height*scale);
    return [Math.round(x+(w-width)/2),Math.round(y+(h-height)/2),width,height];
  }

  function entry(blob,image){
    const tiny=surface(112,112);
    tiny.drawImage(image,...fit(image,0,0,112,112));
    return {image:blob,thumb:tiny.canvas.toDataURL(),wide:image.width>image.height,alias:''};
  }
  async function read(blob){
    // 확장자와 MIME 표기 대신 PNG 머리글과 브라우저 디코딩을 모두 확인한다.
    const head=new DataView(await blob.slice(0,24).arrayBuffer());
    if(head.byteLength<24 || head.getUint32(0)!==0x89504E47 || head.getUint32(4)!==0x0D0A1A0A ||
      head.getUint32(12)!==0x49484452 || head.getUint32(16)*head.getUint32(20)>36000000) throw new Error('PNG');
    return decode(blob,image=>entry(blob,image));
  }
  async function fromBottle(p,demo){
    const canvas=await ScentCard.keepsake(p,demo?1:2);
    // 예시 네 점은 이미 필요한 크기의 캔버스다. PNG 인코딩과 재해독을 생략한다.
    if(demo) return entry(canvas,canvas);
    const blob=await Paper.png(canvas);
    const item=entry(blob,canvas);
    canvas.width=canvas.height=0;
    return item;
  }

  function bloom(ctx,x,y){
    ctx.save();
    ctx.translate(x,y);
    ctx.strokeStyle=token('brass');
    ctx.lineWidth=2;
    for(let i=0;i<8;i++){
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.bezierCurveTo(-8,-8,-15,-21,0,-38);
      ctx.bezierCurveTo(15,-21,8,-8,0,0);
      ctx.stroke();
      ctx.rotate(Math.PI/4);
    }
    ctx.restore();
  }
  async function sheet(state,page,active){
    const {items,count,title}=state;
    const pages=Math.ceil(items.length/count);
    const selected=items.slice(page*count,(page+1)*count);
    const ctx=surface(W,H);
    const canvas=ctx.canvas;
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',title+' · '+(page+1)+'장 · 작품 '+selected.length+'점');
    ctx.fillStyle=token('sheet');
    ctx.fillRect(0,0,W,H);
    ctx.lineWidth=3;
    ctx.strokeStyle=token('rule');
    ctx.strokeRect(68,68,W-136,H-136);
    ctx.fillStyle=token('accent-ink');
    ctx.textAlign='center';
    ctx.font='bold 54px Georgia, serif';
    ctx.fillText('Eau de Code',W/2,190);
    ctx.font='bold 106px '+token('serif');
    ctx.fillText(title,W/2,333,W-424);
    ctx.fillStyle=token('rule');
    ctx.fillRect(158,408,W/2-230,3);
    ctx.fillRect(W/2+72,408,W/2-230,3);
    bloom(ctx,W/2,410);

    // 단독 작품이나 마지막 장의 홀수 작품은 가로 가운데에 배치한다.
    const columns=count===2 || selected.length===1?1:2;
    const rows=Math.ceil(selected.length/columns);
    const left=148, top=486, gap=42;
    const width=(W-left*2-gap*(columns-1))/columns;
    const height=(H-top-240-gap*(rows-1))/rows;
    const caption=selected.some(a=>a.alias.trim())?74:0;
    for(const [i,item] of selected.entries()){
      if(!active()) return null;
      const center=columns===2 && selected.length%2 && i===selected.length-1;
      const x=center?(W-width)/2:left+i%columns*(width+gap);
      const y=top+Math.floor(i/columns)*(height+gap);
      await decode(item.image,image=>{
        const coords=fit(image,x,y,width,height-caption);
        ctx.drawImage(image,...coords);
        if(item.alias.trim()){
          ctx.fillStyle=token('accent-ink');
          ctx.font='600 44px '+token('sans');
          ctx.fillText(item.alias.trim(),x+width/2,coords[1]+coords[3]+54,width-64);
        }
      });
    }
    ctx.fillStyle=token('accent');
    ctx.font='44px Georgia, serif';
    ctx.fillText('—   '+(page+1)+' / '+pages+'   —',W/2,H-133);
    return canvas;
  }
  async function slide(item){
    return decode(item.image,image=>{
      const s=Math.min(1,3840/Math.max(image.width,image.height));
      const ctx=surface(Math.max(1,Math.round(image.width*s)),Math.max(1,Math.round(image.height*s)));
      ctx.drawImage(image,0,0,ctx.canvas.width,ctx.canvas.height);
      return ctx.canvas;
    });
  }
  return {read,fromBottle,sheet,slide};
})();
