/* 시향 카드에는 조향 결과만 쓴다. 소스 코드나 분석 중간값은 그리지 않는다. */
async function saveCard({name, review, accords=[]}) {
  const canvas=document.createElement('canvas');
  canvas.width=1080;
  canvas.height=1350;
  const ctx=canvas.getContext('2d');
  const css=getComputedStyle(document.body);
  const token=key=>css.getPropertyValue('--'+key).trim();

  // 수위 전환 중에도 최종 수위로 저장. 문서 바깥의 꽃 문양도 독립 SVG에 포함한다.
  const glass=document.querySelector('#bottleBox svg').cloneNode(true);
  glass.querySelector('defs').append(document.querySelector('#bloom').cloneNode(true));
  glass.setAttribute('width',600);
  glass.setAttribute('height',750);
  const xml=new XMLSerializer().serializeToString(glass);
  const bottle=new Image();
  bottle.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
  // 저장을 누른 순간의 두 그림을 읽어 둔다. 다음 조향과 섞이지 않게 한다.
  const frame=document.querySelector('#result .still');
  const art=['::before','::after'].map(side=>{
    const source=getComputedStyle(frame,side).backgroundImage;
    const img=new Image();
    img.src=source.match(/data:image\/webp;base64,[a-z0-9+/=]+/i)[0];
    return img;
  });
  await Promise.all([bottle.decode(),...art.map(img=>img.decode()),document.fonts.ready]);

  // 화면처럼 수채화와 유리병을 먼저 합친 뒤 종이색을 한 번만 입힌다.
  ctx.fillStyle='white';
  ctx.fillRect(0,0,1080,1350);
  ctx.drawImage(art[0],218,159,322,644);
  ctx.drawImage(art[1],540,159,322,644);
  for(const coords of [[218,0,244,0],[862,0,836,0],[0,159,0,185],[0,803,0,784]]){
    const fade=ctx.createLinearGradient(...coords);
    fade.addColorStop(0,'white');
    fade.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=fade;
    ctx.fillRect(218,159,644,644);
  }
  ctx.drawImage(bottle,340,310,400,500);
  ctx.globalCompositeOperation='multiply';
  ctx.fillStyle=token('bg');
  ctx.fillRect(0,0,1080,1350);
  ctx.globalCompositeOperation='source-over';
  ctx.strokeStyle=token('rule');
  ctx.lineWidth=2;
  ctx.strokeRect(32,32,1016,1286);
  ctx.fillStyle=token('accent-ink');
  ctx.textAlign='center';
  ctx.font='bold 40px Georgia,serif';
  ctx.fillText('Eau de Code',540,99);
  ctx.fillStyle=token('text');
  ctx.font='700 58px '+token('serif');
  ctx.fillText(name,540,917,920);

  // 띄어쓰기 단위로 줄을 나눠 가장 긴 평론도 마지막 향료 행 안쪽에 배치한다.
  function linesAt(size){
    ctx.font=size+'px '+token('serif');
    const lines=[];
    let line='';
    for(const word of review.split(' ')){
      const next=line?line+' '+word:word;
      if(ctx.measureText(next).width>896 && line){
        lines.push(line);
        line=word;
      }else line=next;
    }
    return [...lines,line];
  }
  let size=34, lines=linesAt(size);
  while(lines.length>4 && size>24) lines=linesAt(--size);
  ctx.textAlign='left';
  lines.forEach((line,i)=>ctx.fillText(line,92,990+i*56,896));
  ctx.fillStyle=token('rule');
  ctx.fillRect(92,1205,896,2);
  ctx.font='600 32px '+token('sans');
  const notes=accords.slice(0,3);
  const width=note=>ctx.measureText(note.name).width+42;
  let x=(1080-notes.reduce((w,n)=>w+width(n),0)-48*(notes.length-1))/2;
  for(const note of notes){
    ctx.fillStyle=note.color;
    ctx.beginPath();
    ctx.arc(x+12,1260,12,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle=token('text');
    ctx.fillText(note.name,x+42,1271);
    x+=width(note)+48;
  }
  if(!notes.length){
    ctx.textAlign='center';
    ctx.fillStyle=token('mute');
    ctx.fillText('무향',540,1271);
  }
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  const link=document.createElement('a');
  link.download=name+'.png';
  link.href=URL.createObjectURL(blob);
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
