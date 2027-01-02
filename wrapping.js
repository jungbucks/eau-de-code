/* 보자기 — 조향한 코드로 조각보를 지어 병을 싼다. 결과 창의 그림 자리에서만 움직인다.
   한 행이 조각 한 줄, 색은 그 행의 향, 왼쪽 여백은 들여쓰기. 풀린 보자기는 병 아래 깔개가 되어 꽃을 가리지 않는다.
   주소판의 거리 이름은 고른 향에서, 번지수는 그 향이 난 행에서 온다. */
const Wrapping=(()=>{
  const $=s=>document.querySelector(s);
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const SIZE=760, MAX_ROWS=24;
  const STREETS={
    citrus:'Place de l’Affichage',green:'Rue des Noms',floral:'Quai des Commentaires',gourmand:'Rue des Chaînes',
    aldehyde:'Pont des Bibliothèques',woody:'Avenue des Fonctions',herbal:'Rue de la Boucle',spicy:'Escalier des Retraits',
    aquatic:'Canal de la Compréhension',powdery:'Square du Silence',incense:'Rue de la Pile',musk:'Passage de la Récursion',
    leather:'Boulevard Global',amber:'Pont de l’Exception',smoky:'Boulevard Sans Fin'
  };
  const C_STREETS={spicy:'Escalier des Accolades',aquatic:'Canal du Ternaire',incense:'Rue de la Mémoire',amber:'Rue du Pointeur Nul'};
  let running=[], rows=[], language='python';

  function weave(cv,p){
    const W=SIZE, g=cv.getContext('2d'); cv.width=cv.height=W;
    let seed=p.seed>>>0||1; const rnd=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
    const linen=['#F7F4EA','#EDEFE8','#DDE8E2','#F3EBD6','#E9E3EC','#D3E2DF'];
    const hem=W*.045, I=W-2*hem, list=rows.slice(0,MAX_ROWS);
    let before='';
    const seam=(x,y,w,h)=>{
      g.strokeStyle='rgba(66,58,44,.44)'; g.lineWidth=1.3; g.strokeRect(x,y,w,h);
      g.strokeStyle='rgba(66,58,44,.13)'; g.lineWidth=4; g.beginPath(); g.moveTo(x,y+h-2.5); g.lineTo(x+w-2.5,y+h-2.5); g.lineTo(x+w-2.5,y); g.stroke();
    };
    const patch=(x,y,w,h,color,strength)=>{
      let base; do base=linen[Math.floor(rnd()*linen.length)]; while(base===before); before=base;
      g.fillStyle=color?'#FBF9F2':base; g.fillRect(x,y,w,h);
      if(color){ g.globalAlpha=strength*(.86+rnd()*.14); g.fillStyle=color; g.fillRect(x,y,w,h); g.globalAlpha=1; }
      seam(x,y,w,h);
    };
    const heights=list.map(()=>.7+rnd()*.6), sum=heights.reduce((a,b)=>a+b,0), tops=[hem];
    heights.forEach(h=>tops.push(tops[tops.length-1]+I*h/sum));
    for(let r=0;r<list.length;){
      const n=Math.min(list.length-r,2+Math.floor(rnd()*2)), y=tops[r], h=tops[r+n]-y;
      for(let x=hem;x<hem+I-1;){ let w=I*(.12+rnd()*.24); if(hem+I-x-w<I*.1) w=hem+I-x; patch(x,y,w,h); x+=w; }
      r+=n;
    }
    const longest=Math.max(...list.map(r=>r.raw.trim().length),1);
    list.forEach((r,i)=>{
      if(r.kind==='blank') return;
      const y=tops[i], h=tops[i+1]-y, parts=[r.key,...r.under];
      let x=hem+I*(.07+.13*Math.min(r.depth,4));
      const len=Math.min(I*(.24+.42*r.raw.trim().length/longest),hem+I-x);
      parts.forEach((k,n)=>{
        const w=len*(parts.length>1?(n?.38/(parts.length-1):.62):1);
        patch(x,y,w,h,Score.INKS[k],k==='plain'?.34:.72); x+=w;
      });
    });
    const lead=Score.INKS[p.accords[0].key];
    for(const [fill,alpha] of [['#FBF9F2',1],[lead,.9]]){
      g.globalAlpha=alpha; g.fillStyle=fill;
      g.fillRect(0,0,W,hem); g.fillRect(0,W-hem,W,hem); g.fillRect(0,hem,hem,I); g.fillRect(W-hem,hem,hem,I);
    }
    g.globalAlpha=1; seam(hem,hem,I,I);
    g.fillStyle='rgba(255,255,255,.13)'; for(let i=0;i<W;i+=4) g.fillRect(i,0,1.3,W);
    g.fillStyle='rgba(60,52,38,.05)'; for(let i=0;i<W;i+=4) g.fillRect(0,i,W,1.3);
  }

  function skip(){ running.splice(0).forEach(a=>a.finish()); }

  function show(p){
    const still=$('#result .still');
    running.splice(0).forEach(a=>a.cancel());
    still.querySelector('.bojagi')?.remove();
    still.classList.toggle('on-cloth',!!p.bottle);
    if(!p.bottle) return;
    const box=document.createElement('div');
    box.className='bojagi'; box.setAttribute('aria-hidden','true');
    box.innerHTML=`<div class="cloth"><canvas class="middle"></canvas>${['tl','tr','br','bl'].map(k=>`<i class="flap ${k}"><canvas></canvas></i>`).join('')}</div>
      <svg class="knot" viewBox="-110 -92 220 184">
        <g class="back"><path d="M-8 6C-34 10 -62 34 -82 78C-44 74 -12 48 4 12Z"/><path d="M8 6C34 10 62 34 82 78C44 74 12 48 -4 12Z"/></g>
        <g><path d="M-2 -8C-20 -44 -62 -70 -104 -72C-98 -34 -60 -2 -6 8Z"/><path d="M2 -8C20 -44 62 -70 104 -72C98 -34 60 -2 6 8Z"/></g>
        <path class="fold" d="M-12 -4C-36 -20 -64 -44 -90 -62M-12 2C-40 -6 -66 -24 -84 -44M12 -4C36 -20 64 -44 90 -62M12 2C40 -6 66 -24 84 -44M-12 14C-34 26 -54 48 -70 70M12 14C34 26 54 48 70 70"/>
        <path d="M-19 -12C-10 -21 12 -21 19 -11C24 0 21 14 13 19C2 23 -12 22 -18 15C-24 6 -24 -4 -19 -12Z"/>
        <path class="fold" d="M-15 -12C-4 -4 8 6 15 15M-19 -2C-10 4 -2 12 3 20"/>
      </svg>`;
    box.style.setProperty('--knot',Score.INKS[p.accords[0].key]);
    const [first,...others]=box.querySelectorAll('canvas');
    weave(first,p);
    for(const cv of others){ cv.width=cv.height=SIZE; cv.getContext('2d').drawImage(first,0,0); }
    still.append(box);
    if(calm.matches) return;

    // 묶인 보자기 → 매듭이 풀림 → 네 귀가 펼쳐짐 → 바닥으로 내려앉으며 병과 꽃이 피어남
    const T={untie:420,unfold:560,settle:1260,end:1900};
    const add=(el,frames,at,ms,easing='ease-out')=>{
      const a=el.animate(frames,{delay:at,duration:ms,easing,fill:'backwards'}); running.push(a); return a;
    };
    box.classList.add('wrapped'); still.classList.add('hiding');
    const cloth=box.querySelector('.cloth');
    const open='translateY(0) rotateX(0deg) rotateZ(0deg) scale(.96)';
    add(box.querySelector('.knot'),[{opacity:1,transform:'none'},{opacity:0,transform:'scale(1.3)'}],T.untie,240);
    add(cloth,[{transform:'translateY(0) rotateX(0deg) rotateZ(-45deg) scale(1.16)'},{transform:open}],T.unfold,700,'cubic-bezier(.4,0,.2,1)')
      .finished.then(()=>{ box.classList.remove('wrapped'); still.classList.remove('hiding'); },()=>{});
    const folds={tl:'1,-1,0,-179.4deg',tr:'1,1,0,-179.2deg',br:'1,-1,0,179deg',bl:'1,1,0,178.8deg'};
    Object.entries(folds).forEach(([k,f],i)=>{
      add(box.querySelector('.'+k),[{transform:'rotate3d('+f+')'},{transform:'rotate3d('+f.replace(/[-\d.]+deg/,'0deg')+')'}],T.unfold+(3-i)*50,550,'cubic-bezier(.45,.05,.3,1)');
    });
    const fall=cloth.animate([{transform:open},{transform:'translateY(46.5%) rotateX(82deg) rotateZ(0deg) scale(.92)'}],{delay:T.settle,duration:T.end-T.settle,easing:'cubic-bezier(.4,0,.2,1)'});
    running.push(fall);
    add($('#bottleBox'),[{opacity:0,transform:'translateY(6%) scale(.94)'},{opacity:1,transform:'none'}],T.settle,420);
    for(const pseudoElement of ['::before','::after']){
      running.push(still.animate([{opacity:0,transform:'translateY(5%) scale(.9)'},{opacity:.82,transform:'none'}],
        {delay:T.settle+180,duration:620,easing:'ease-out',fill:'backwards',pseudoElement}));
    }
    add($('#pName'),[{opacity:0},{opacity:1}],T.settle,360);
    add($('.impression'),[{opacity:0},{opacity:1}],T.settle+120,360);
    fall.finished.then(()=>{ if(running.includes(fall)) running=[]; },()=>{});
  }

  function address(note,line){
    const text=(language==='c'&&C_STREETS[note.key])||STREETS[note.key];
    $('#street').textContent=note.key==='herbal' && /^(if|elif|else|switch|case)$/.test(rows[line-1]?.kind)?'Carrefour des Conditions':text;
  }
  function read(p,source){
    language=source.language;
    rows=p.features?.evidence?Score.parse(source.code,language,p.features.evidence).list:[];
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('#result').addEventListener('close',skip);
    $('#result .still').addEventListener('click',skip);
  });
  function clear(){ rows=[]; show({}); $('#street').textContent=''; }
  return {read,show,address,skip,clear};
})();
