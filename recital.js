/* 문향의 무대. 코드 한 줄이 소리와 물감과 시가 되는 동안 원문의 어느 줄을 지나는지 함께 보여 준다.
   화면·엽서·영상은 같은 악보와 같은 그리기 함수를 쓴다. 코드와 그림은 이 기기 밖으로 나가지 않는다. */
const Recital=(()=>{
  'use strict';
  const $=s=>document.querySelector(s);
  const dialog=$('#recital'), host=$('#water'), staff=$('#staff'), stage=$('#stage'), card=$('#titleCard');
  const reading=$('#reading'), listing=$('#listing'), verse=$('#verse'), refrain=$('#refrain'), after=$('#afterglow');
  const pauseButton=$('#pauseSong'), muteButton=$('#muteSong'), againButton=$('#replaySong'), info=$('#recitalInfo');
  const postcard=$('#savePostcard'), film=$('#saveFilm');
  const css=getComputedStyle(document.body);
  // 악보는 프레임마다 다시 그리므로 색과 글꼴 이름은 한 번만 읽어 둔다
  const tokens={};
  const token=key=>tokens[key]??=css.getPropertyValue('--'+key).trim();
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

  let score=null, source=null, mode='solo', hooks={}, ink=null, place=null, markup=[];
  let frame=0, last=0, inked=0, shown=-1, ended=false, dozeAt=0, paints=0, strain=0, crawl=0, reel=null;

  /* ---------- 시계와 소리 ---------- */
  // 소리 장치가 없거나 막혀 있어도 악보는 같은 속도로 흐른다.
  const clock={
    base:0,held:0,running:false,
    now(){ return this.running?(performance.now()-this.base)/1000:this.held; },
    start(at=0){ this.base=performance.now()-at*1000; this.running=true; },
    hold(){ this.held=this.now(); this.running=false; }
  };
  let ac=null, band=null, volume=null, muted=false, cue=0, feeder=0;
  // 컴퓨터에 따라 소리 장치가 처음 켜지는 데 몇 초가 걸린다. 그동안 장치의 시계는 멈춰 있다.
  let still=0, flowing=false, patience=8, waiting=0, nap=0;
  function device(){
    if(ac) return true;
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio) return false;
    try{ ac=new Audio({latencyHint:'playback'}); }catch{ return false; }
    return true;
  }
  function rouse(){
    flowing=false;
    still=ac.currentTime;
    ac.resume?.().catch?.(()=>{});
  }
  const flows=()=>flowing||=ac.state==='running' && ac.currentTime>still;
  // 장치는 잠깐만 쉬어도 다시 켜는 데 몇 초가 걸릴 수 있다. 앱을 쓰는 동안은 깨워 두고 3분 동안 손대지 않으면 재운다.
  function rest(){
    clearTimeout(nap);
    nap=setTimeout(()=>{ if(!band){ flowing=false; ac.suspend?.().catch?.(()=>{}); } },180000);
  }
  function warm(){
    if(band||!device()) return;
    if(ac.state!=='running') rouse();
    rest();
  }
  for(const type of ['click','keydown']) document.addEventListener(type,warm,true);
  // 악보와 소리를 함께 시작한다. 끝내 켜지지 않으면 소리 없이 흐른다.
  function whenAwake(go){
    clearInterval(waiting);
    waiting=0;
    if(!band||muted||!patience||flows()){ go(); return; }
    const from=performance.now();
    waiting=setInterval(()=>{
      const spent=(performance.now()-from)/1000;
      if(!flows() && !muted && spent<patience){
        if(spent>.6) info.textContent='소리를 깨우고 있어요.';
        return;
      }
      if(spent>=patience) patience=0;
      clearInterval(waiting);
      waiting=0;
      if(spent>.6 && !reel) info.textContent='';
      go();
      if(document.hidden) pause(true);
    },40);
  }
  function openSound(){
    if(!device()) return false;
    hushSound();
    band=Orchestra.create(ac);
    volume=ac.createGain();
    volume.gain.value=muted?0:1;
    band.output.connect(volume).connect(ac.destination);
    if(ac.state!=='running') rouse();
    return true;
  }
  function hushSound(){
    clearInterval(feeder);
    if(!band) return;
    const [old,gain]=[band,volume];
    band=volume=null;
    try{
      gain.gain.setTargetAtTime(0,ac.currentTime,.05);
      setTimeout(()=>{
        old.output.disconnect(); gain.disconnect();
        if(!band) rest();
      },400);
    }catch{}
  }
  function feed(){
    if(!band||!clock.running) return;
    const t=clock.now(), awake=flows();
    while(cue<score.events.length && score.events[cue].t<t+(awake?.6:0)){
      const e=score.events[cue++];
      // 장치가 아직 자고 있거나 잠든 탭에서 돌아왔을 때 놓친 음을 한꺼번에 쏟지 않는다
      if(awake && e.t>t-.25) band.play(e,ac.currentTime+Math.max(0,e.t-t));
    }
  }

  /* ---------- 악보의 자리 ---------- */
  function layout(s,narrow){
    const notes=s.events.filter(e=>e.main && e.step>=0).map(e=>e.midi);
    const low=Math.min(...notes)-2, high=Math.max(...notes)+2, span=Math.max(high-low,14), mid=(low+high)/2;
    const left=narrow?.07:.055, width=1-left*2;
    const x=t=>left+width*clamp((t-s.intro)/(s.end-s.intro),0,1);
    return {x,left,width,y:midi=>.5-(midi-mid)/span*.58,step:width/s.steps.length};
  }
  const shade=hex=>{
    const n=parseInt(hex.slice(1),16);
    return 'rgb('+[n>>16&255,n>>8&255,n&255].map(v=>Math.round(v*.62)).join()+')';
  };

  // 다섯 줄, 꽃잎 음표, 쉼표, 후렴 번호, 행 번호. 화면과 엽서와 영상이 함께 쓴다.
  function notate(ctx,w,h,s,spot,t,{head=true,numbers=true,scale=1}={}){
    ctx.save();
    ctx.lineCap='round';
    const X=v=>v*w, rail=[.24,.37,.5,.63,.76];
    // 제목이 사라질 때 오선이 나타난다
    ctx.strokeStyle='rgba(73,58,44,'+.18*clamp((t-s.intro*.72)/.8,0,1)+')';
    ctx.lineWidth=scale;
    for(const y of rail){ ctx.beginPath(); ctx.moveTo(X(spot.left*.45),y*h); ctx.lineTo(X(1-spot.left*.45),y*h); ctx.stroke(); }

    const size=clamp(spot.step*w*.1,4.4*scale,8.5*scale);
    ctx.font='600 '+14*scale+'px '+token('sans');
    ctx.textAlign='left';
    for(const b of s.brackets){
      const from=s.steps[b.from], to=s.steps[b.to];
      if(from.start>t+.02) continue;
      const x0=X(spot.x(from.start))+2*scale, x1=X(spot.x(to.end))-4*scale, y=(.075+Math.min(b.level,2)*.055)*h;
      if(x1-x0<7*scale) continue;
      const grow=clamp((t-from.start)/.5,0,1);
      ctx.strokeStyle='rgba(73,58,44,.62)';
      ctx.lineWidth=1.3*scale;
      ctx.beginPath(); ctx.moveTo(x0,y+8*scale); ctx.lineTo(x0,y); ctx.lineTo(x0+(x1-x0)*grow,y); ctx.stroke();
      if(x1-x0>20*scale){ ctx.fillStyle=token('walnut'); ctx.fillText(b.turn+'.',x0+5*scale,y+16*scale); }
    }

    for(const st of s.steps){
      if(st.start>t+.02) break;
      const cx=X(spot.x(st.start)+spot.step*.5);
      if(st.kind==='blank'){
        // 4분쉼표
        const a=clamp((t-st.start)/.5,0,1), k=clamp(h*.034,8*scale,15*scale);
        ctx.save();
        ctx.translate(cx,.5*h); ctx.globalAlpha=a*.78; ctx.strokeStyle=token('walnut'); ctx.lineWidth=2.1*scale;
        ctx.beginPath(); ctx.moveTo(-.3*k,-1.5*k); ctx.lineTo(.42*k,-.62*k); ctx.quadraticCurveTo(-.4*k,-.1*k,.5*k,.62*k);
        ctx.quadraticCurveTo(-.7*k,.3*k,-.05*k,1.45*k); ctx.stroke();
        ctx.restore();
      }
    }
    for(const e of s.events){
      if(e.t>t) break;
      if(!e.main||e.step<0) continue;
      const age=clamp((t-e.t)/.32,0,1), pop=age<1?1+.55*Math.sin(age*Math.PI)*(1-age*.4):1;
      const x=X(spot.x(e.t)+spot.step*.1), y=spot.y(e.midi)*h, q=size*(.62+.5*e.vel)*pop;
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(-.5);
      ctx.globalAlpha=clamp(age*2,0,1)*(.45+.55*Math.min(1,e.vel*1.3));
      ctx.fillStyle=shade(Score.INKS[e.key]);
      ctx.beginPath();
      ctx.moveTo(-1.35*q,0);
      ctx.bezierCurveTo(-.55*q,-1.05*q,.95*q,-.95*q,1.15*q,0);
      ctx.bezierCurveTo(.95*q,.95*q,-.55*q,1.05*q,-1.35*q,0);
      ctx.fill();
      ctx.restore();
    }

    if(numbers){
      ctx.textAlign='center';
      let before=-1e9;
      const current=s.steps.find(st=>t>=st.start && t<st.end), here=current?X(spot.x(current.start)+spot.step*.5):-1e9;
      for(const st of s.steps){
        if(st.start>t+.02) break;
        const x=X(spot.x(st.start)+spot.step*.5), now=t<st.end && t<s.end;
        if(!now && (x-before<22*scale || Math.abs(x-here)<22*scale)) continue;
        ctx.font=(now?'700 ':'400 ')+14*scale+'px '+token('mono');
        ctx.fillStyle=now?token('walnut'):'rgba(92,85,68,.9)';
        ctx.fillText(st.line,x,h-12*scale);
        before=x;
      }
    }
    if(head && t>=s.intro && t<s.end){
      const x=X(spot.x(t)), g=ctx.createLinearGradient(0,h*.1,0,h*.92);
      g.addColorStop(0,'rgba(73,58,44,0)'); g.addColorStop(.5,'rgba(73,58,44,.42)'); g.addColorStop(1,'rgba(73,58,44,0)');
      ctx.fillStyle=g;
      ctx.fillRect(x,h*.1,1.4*scale,h*.82);
    }
    ctx.restore();
  }

  function paint(e){
    const ratio=host.clientWidth/Math.max(1,host.clientHeight);
    const n=++paints, a=(n*.61803)%1, b=(n*.41421)%1;
    const reach=clamp(place.step*ratio*.34,.03,.085), thin=clamp(place.step*ratio/.26,.34,1);   // 마디가 촘촘하면 물을 더 탄다
    const x=place.x(e.t)+place.step*.1, y=place.y(e.midi), color=Score.INKS[e.key];
    ink.drop({x,y,ink:color,amount:(.5+.85*e.vel)*thin,radius:reach*(.62+.5*e.vel),dx:(a-.5)*1.05,dy:(b-.5)*1.05,seed:a*9});
    if(ink.kind!=='water') return;
    for(let k=0;k<2;k++){
      const w=a*40+k*2.7, q=reach*(1.5+1.7*((b*7+k*.37)%1));
      ink.drop({x:x+Math.cos(w)*q/ratio,y:y+Math.sin(w)*q,ink:color,amount:1.25*thin,radius:.0055+.008*((a*5+k*.61)%1),seed:k+b});
    }
  }

  /* ---------- 읽는 자리 ---------- */
  function rowHeight(){ return listing.firstElementChild?.offsetHeight||28; }
  function buildListing(){
    const rows=SourceText.project(source.code,source.language).slice(0,score.lines);
    markup=rows.map(r=>SourceText.markup(r.parts));
    listing.innerHTML=rows.map((r,i)=>'<li><span>'+r.num+'</span><code>'+(markup[i]||' ')+'</code></li>').join('');
    listing.style.transform='';
  }
  function readStep(i){
    const st=score.steps[i];
    if(!st) return;
    const rows=listing.children;
    for(const li of listing.querySelectorAll('.now')) li.classList.remove('now');
    const li=rows[st.line-1];
    if(li){
      li.classList.add('now');
      li.style.setProperty('--c',Score.INKS[st.key]);
      const h=rowHeight(), room=Math.max(1,Math.round(listing.parentElement.clientHeight/h));
      const top=clamp(st.line-1-Math.floor(room/2),0,Math.max(0,rows.length-room));
      listing.style.transform='translateY('+(-top*h)+'px)';
    }
    // 짧은 마디에서도 한 문장은 읽을 만큼 머문다
    if(st.kind!=='close' && (!verse.dataset.at || score.bar>1.2 || st.start-verse.dataset.at>=1.55)){
      verse.dataset.at=st.start;
      verse.classList.remove('prologue');
      if(verse.textContent!==st.verse){
        verse.textContent=st.verse;
        if(!calm.matches) verse.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:260,easing:'ease-out'});
      }
      verse.style.setProperty('--c',Score.INKS[st.key]);
    }
    refrain.textContent=Score.refrain(st.trail);
  }

  /* ---------- 한 화면씩 ---------- */
  function draw(t){
    const d=staff.width/Math.max(1,staff.clientWidth);
    const ctx=staff.getContext('2d');
    ctx.clearRect(0,0,staff.width,staff.height);
    notate(ctx,staff.width,staff.height,score,place,t,{scale:d,numbers:mode!=='blind'});
  }
  function advance(t){
    while(inked<score.events.length && score.events[inked].t<=t){
      const e=score.events[inked++];
      if(e.main && e.step>=0) paint(e);
    }
    if(t>score.intro*.72 && !card.classList.contains('gone')){ card.classList.add('gone'); dialog.dataset.scene='playing'; }
    const i=t<score.intro?-1:Math.min(score.steps.length-1,Math.floor((t-score.intro)/score.bar));
    if(i!==shown){
      shown=i;
      if(i>=0 && mode==='solo') readStep(i);
    }
  }
  function tick(now){
    frame=0;
    if(!dialog.open||!score) return;
    // 주사율이 높은 화면에서도 1초에 60~75번만 그린다
    if(now-last<11.5){ frame=requestAnimationFrame(tick); return; }
    const dt=Math.min(.12,(now-last)/1000||.016);
    // 그래픽이 약한 컴퓨터: 한동안 느리면 물결 계산을 절반으로 줄인다
    strain=strain*.95+(now-last>30?.05:0);
    if(strain>.6) ink.ease();
    crawl=now-last>110?crawl+1:Math.max(0,crawl-1);
    if(crawl>7 && ink.kind==='water' && !document.hidden) settle(clock.now());
    last=now;
    const t=clock.now();
    if(clock.running||ended){
      if(!ended) advance(t);
      ink.step(dt);
    }
    ink.render();
    draw(ended?score.duration:t);
    reel?.shoot(t);
    if(!ended && t>=score.duration-.9) finish();
    if(ended && !reel && now>dozeAt) return;   // 물결이 잦아들면 화면을 쉬게 한다
    if(clock.running||ended) frame=requestAnimationFrame(tick);
  }
  // 물결이 음악을 따라오지 못하는 컴퓨터: 지금까지의 물감을 얼룩으로 다시 찍고 이어 간다
  function settle(t){
    ink.dispose();
    ink=Ink.create(host,{paper:token('bg'),quiet:true});
    crawl=paints=0;
    for(const e of score.events) if(e.t<=t && e.main && e.step>=0) paint(e);
  }
  function wake(ms=0){
    dozeAt=Math.max(dozeAt,performance.now()+ms);
    if(!frame){ last=performance.now(); frame=requestAnimationFrame(tick); }
  }
  function fit(){
    const d=Math.min(devicePixelRatio||1,2);
    staff.width=Math.max(2,Math.round(stage.clientWidth*d));
    staff.height=Math.max(2,Math.round(stage.clientHeight*d));
  }

  function begin(){
    cancelAnimationFrame(frame);
    frame=0;
    clearInterval(feeder);
    // 아래 칸의 높이가 정해진 다음에 물과 악보의 크기를 잰다
    after.hidden=true;
    reading.hidden=mode!=='solo';
    fit();
    place=layout(score,stage.clientWidth<600);
    if(ink && (ink.lost() || (ink.kind==='water' && calm.matches))){ ink.dispose(); ink=null; }
    if(!ink) ink=Ink.create(host,{paper:token('bg'),quiet:calm.matches});
    else ink.size(...ink.fit());
    ink.ease(false);
    inked=cue=paints=0;
    strain=crawl=0;
    shown=-1;
    ended=false;
    delete verse.dataset.at;
    verse.textContent='향을 맡는 일을 문향(聞香)이라고도 한다. 들을 문, 향기 향.';
    verse.classList.add('prologue');
    refrain.textContent='';
    for(const li of listing.querySelectorAll('.now')) li.classList.remove('now');
    listing.style.transform='';
    card.classList.remove('gone');
    pauseButton.hidden=false;
    setPause(false);
    dialog.dataset.scene='opening';
    const sound=openSound();
    muteButton.hidden=!sound;
    clock.running=false;
    clock.held=-.35;
    pauseButton.hidden=true;
    ink.render();
    draw(-.35);
    whenAwake(start);
  }
  function start(){
    pauseButton.hidden=false;
    clock.start(-.35);
    feed();
    feeder=setInterval(feed,120);
    wake();
  }
  function finish(){
    ended=true;
    clock.hold();
    clearInterval(feeder);
    pauseButton.hidden=true;
    dialog.dataset.scene='ended';
    dozeAt=performance.now()+24000;
    if(mode==='solo'){
      reading.hidden=true;
      after.hidden=false;
      after.scrollTop=0;
    }
    hooks.ended?.();
  }
  function setPause(on){
    pauseButton.setAttribute('aria-pressed',on);
    pauseButton.querySelector('span').textContent=on?'이어 듣기':'잠깐 멈춤';
    pauseButton.querySelector('use').setAttribute('href',on?'#play':'#pause');
  }
  function pause(on){
    if(!score||ended||reel||waiting||on===!clock.running) return;
    setPause(on);
    if(on){ clock.hold(); ac?.suspend?.().catch?.(()=>{}); }
    else{
      if(ac) rouse();
      whenAwake(()=>{ clock.start(clock.held); wake(); });
    }
  }

  /* ---------- 여닫기 ---------- */
  function perform(next,src,options={}){
    stopReel();
    mode=options.mode||'solo';
    hooks=options;
    score=next;
    source=src;
    dialog.dataset.mode=mode;
    info.textContent='';
    $('#recitalTitle').textContent=options.title||score.name;
    const length=Math.round(score.duration);
    $('#recitalLength').textContent=options.subtitle||(score.partial?'앞 '+score.heard+'행':score.lines+'행')+' · '+length+'초';
    card.querySelector('b').textContent=options.card||score.name;
    card.querySelector('span').textContent=options.cardNote||'코드 '+(score.partial?score.heard:score.lines)+'행이 들려주는 '+length+'초의 향';
    const bottle=$('#openingBottle');
    bottle.closest('.still').hidden=!options.perfume?.bottle;
    if(options.perfume?.bottle) Flacon.draw(bottle,options.perfume);
    if(mode==='solo'){ buildListing(); buildAfter(); }
    if(!dialog.open){ dialog.showModal(); dialog.scrollTop=0; }
    begin();
  }
  function buildAfter(){
    const p=hooks.perfume;
    $('#afterName').textContent=score.name;
    $('#afterLine').textContent=ScentCard.impression(p);
    const poem=$('#poem');
    poem.replaceChildren(...score.poem.map(r=>{
      const li=document.createElement('li'), n=document.createElement('span'), v=document.createElement('p'), c=document.createElement('code');
      li.style.setProperty('--c',Score.INKS[r.key]);
      n.textContent=r.line;
      v.textContent=r.verse;
      c.innerHTML=markup[r.line-1]||'〈빈 줄〉';
      li.append(n,v,c);
      return li;
    }));
    const note=[];
    if(score.partial) note.push('긴 코드라 앞 '+score.heard+'행까지 담았어요.');
    if(score.trimmed) note.push('후렴은 네 번까지만 불렀어요.');
    note.push(calm.matches?'같은 코드에서는 언제나 같은 노래와 시가 나와요.':'같은 코드는 언제나 같은 노래와 시가 돼요. 물감만 매번 조금 다르게 번져요.');
    $('#afterNote').textContent=note.join(' ');
  }
  // 편집기의 코드로 연주한다. 시향지에서 고친 한 줄 시향평도 엽서에 쓴다.
  function open(code,language,perfume){
    const p=perfume||EDC.compose(code,EDC_NOTES,language);
    const s=Score.compose(code,EDC_NOTES,language,p);
    if(!s) return false;
    perform(s,{code,language},{perfume:p});
    return true;
  }
  function close(){
    stopReel();
    clearInterval(waiting);
    waiting=0;
    cancelAnimationFrame(frame);
    frame=0;
    clock.hold();
    hushSound();
    ink?.dispose();
    ink=score=source=place=null;
    markup=[];
    host.replaceChildren();
    for(const el of [listing,verse,refrain,$('#poem'),$('#afterName'),$('#afterLine'),$('#recitalTitle'),$('#openingBottle'),card.querySelector('b')]) el.replaceChildren();
    const done=hooks.closed;
    hooks={};
    done?.();
  }
  dialog.addEventListener('close',()=>{ if(!dialog.open) close(); });

  /* ---------- 엽서 ---------- */
  function drawPainting(ctx,x,y,w,h,s,spot,picture,scale){
    ctx.save();
    ctx.translate(x,y);
    ctx.drawImage(picture,0,0,w,h);
    notate(ctx,w,h,s,spot,s.duration,{head:false,numbers:false,scale});
    ctx.restore();
  }
  const face=(key,size,weight=400)=>weight+' '+size+'px '+token(key);
  async function buildPostcard(){
    const perfume=hooks.perfume;
    const flacon=await ScentCard.artwork(perfume,900).catch(()=>null);
    if(!score) return null;
    const canvas=document.createElement('canvas');
    canvas.width=2160; canvas.height=2700;
    const ctx=canvas.getContext('2d');
    ctx.scale(2,2);
    ctx.fillStyle=token('bg');
    ctx.fillRect(0,0,1080,1350);
    const ratio=host.clientWidth/host.clientHeight;
    const w=Math.min(1000,560*ratio), h=w/ratio, top=118;
    const picture=ink.still(Math.round(w*2),Math.round(h*2));
    drawPainting(ctx,540-w/2,top,w,h,score,place,picture,w/Math.max(560,host.clientWidth*.8));
    ctx.strokeStyle=token('rule');
    ctx.lineWidth=2;
    ctx.strokeRect(28,28,1024,1294);
    ctx.textAlign='center';
    ctx.fillStyle=token('accent-ink');
    ctx.font='bold 36px Georgia, serif';
    ctx.fillText('Eau de Code',540,92);
    ctx.fillStyle=token('text');
    ctx.font=face('serif',54,700);
    const base=top+h+66;
    ctx.fillText(score.name,540,base,936);
    ctx.fillStyle=token('mute');
    ctx.font=face('serif',28);
    ctx.fillText(ScentCard.impression(perfume),540,base+50,930);
    ctx.fillStyle=token('rule');
    ctx.fillRect(490,base+84,100,2);
    const room=1350-118-(base+84);
    const lines=Score.excerpt(score.poem,Math.min(9,Math.floor(room/45)));
    const gap=Math.min(62,room/(lines.length+.35));
    ctx.font=face('serif',30);
    // 가장 긴 행이 가운데 오도록 놓고 왼쪽을 맞춘다
    const wide=Math.min(830,Math.max(...lines.map(r=>ctx.measureText(r.verse).width))), edge=540-(wide-30)/2;
    ctx.textAlign='left';
    lines.forEach((r,i)=>{
      const y=base+84+gap*(i+1);
      ctx.fillStyle=Score.INKS[r.key];
      ctx.beginPath(); ctx.arc(edge-30,y-10,6.5,0,Math.PI*2); ctx.fill();
      ctx.fillStyle=token('text');
      ctx.fillText(r.verse,edge,y,830);
    });
    // 시가 짧으면 남은 자리에 향수병을 세운다
    const floor=base+84+gap*lines.length+26, spare=1246-floor;
    if(flacon && spare>190){ const size=Math.min(spare,400); ctx.drawImage(flacon,540-size/2,floor+(spare-size)/2,size,size); }
    ctx.textAlign='center';
    ctx.fillStyle=token('mute');
    ctx.font=face('sans',22);
    ctx.fillText((source.language==='c'?'C':'Python')+' 코드 '+score.heard+'행이 들려준 '+Math.round(score.duration)+'초의 향',540,1284);
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',score.name+' 엽서');
    return canvas;
  }
  postcard.onclick=async()=>{
    if(!score||!ended||postcard.disabled) return;
    postcard.disabled=true;
    const canvas=await buildPostcard();
    postcard.disabled=false;
    if(!canvas) return;
    // Paper.download는 창이 닫히면 저장을 그만둔다. 보이지 않는 자리에 잠시 붙여 둔다.
    const shelf=$('#postcardShelf');
    shelf.replaceChildren(canvas);
    info.textContent='';
    await Paper.download(canvas,score.name+'-엽서.png',postcard,info);
    if(!info.textContent) info.textContent='엽서를 저장했어요. ‘우리 반 향수전’에도 걸 수 있어요.';
    shelf.replaceChildren();
    wake(2000);
  };

  /* ---------- 영상 ---------- */
  const formats=['video/mp4;codecs=avc1.42E01F,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  const format=window.MediaRecorder&&HTMLCanvasElement.prototype.captureStream?formats.find(f=>MediaRecorder.isTypeSupported(f)):null;
  film.hidden=!format;
  function codeLine(ctx,row,x,y,size,width){
    const colors={comment:'rose',output:'orange',str:'string',fn:'call',key:'keyword',builtin:'code-mint'};
    const parts=row.parts.map((p,i)=>i?p:{...p,text:p.text.trimStart()});
    ctx.font=face('mono',size);
    ctx.textAlign='left';
    const total=parts.reduce((n,p)=>n+ctx.measureText(p.text).width,0), k=Math.min(1,width/Math.max(1,total));
    let at=x-total*k/2;
    for(const p of parts){
      ctx.fillStyle=token(colors[p.type]||'code-text');
      const w=ctx.measureText(p.text).width*k;
      if(w) ctx.fillText(p.text,at,y,w+.5);
      at+=w;
    }
  }
  function startReel(poster){
    const W=1280,H=720, canvas=document.createElement('canvas');
    canvas.width=W; canvas.height=H;
    const ctx=canvas.getContext('2d',{alpha:false});
    const rows=SourceText.project(source.code,source.language);
    const stream=canvas.captureStream(30);
    const tap=ac&&band?ac.createMediaStreamDestination():null;
    if(tap){ band.output.connect(tap); for(const track of tap.stream.getAudioTracks()) stream.addTrack(track); }
    const recorder=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:5e6,audioBitsPerSecond:160e3});
    const chunks=[], name=score.name, tail=5.5;
    const lines=Score.excerpt(score.poem,7);
    let dropped=false, closing=0;
    recorder.ondataavailable=e=>{ if(e.data.size) chunks.push(e.data); };
    recorder.onstop=()=>{
      for(const track of stream.getTracks()) track.stop();
      tap?.disconnect();
      if(dropped) return;
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob(chunks,{type:format.split(';')[0]}));
      link.download=name+'-문향.'+(format.startsWith('video/mp4')?'mp4':'webm');
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),60000);
      info.textContent='영상을 저장했어요.';
    };
    recorder.start(1000);
    const live={
      shoot(t){
        ctx.globalAlpha=1;
        ctx.fillStyle=token('bg');
        ctx.fillRect(0,0,W,H);
        const ratio=host.clientWidth/host.clientHeight, w=Math.min(W,470*ratio), h=w/ratio, x=(W-w)/2, y=64+(470-h)/2;
        if(ended && !closing) closing=performance.now();
        const past=closing?(performance.now()-closing)/1000:0;
        ctx.drawImage(ink.canvas,x,y,w,h);
        ctx.save();
        ctx.translate(x,y);
        notate(ctx,w,h,score,place,ended?score.duration:t,{scale:1.1,numbers:true});
        ctx.restore();
        ctx.textAlign='left';
        ctx.fillStyle=token('walnut');
        ctx.font='bold 24px Georgia, serif';
        ctx.fillText('Eau de Code',44,48);
        ctx.textAlign='right';
        ctx.font=face('serif',24,700);
        ctx.fillText(score.name,W-44,48,640);
        ctx.textAlign='center';
        if(!closing){
          const st=score.steps[shown];
          if(st){
            if(st.kind!=='blank') codeLine(ctx,rows[st.line-1],W/2,582,24,1100);
            ctx.textAlign='center';
            ctx.globalAlpha=clamp((t-Number(verse.dataset.at||0))/.35,0,1);
            ctx.fillStyle=token('text');
            ctx.font=face('serif',38,600);
            ctx.fillText(verse.textContent,W/2,646,1160);
          }else{
            const left=clamp((score.intro-t)/.7,0,1);
            ctx.globalAlpha=left;
            ctx.drawImage(poster,190,96,480,480);
            ctx.textAlign='left';
            ctx.fillStyle=token('text');
            ctx.font=face('serif',52,700);
            ctx.fillText(score.name,700,330,520);
            ctx.fillStyle=token('mute');
            ctx.font=face('serif',24);
            ctx.fillText(card.querySelector('span').textContent,702,378,520);
          }
        }else{
          // 마지막 장: 그림 위로 종이를 덮고 시를 남긴다
          ctx.globalAlpha=clamp(past/1.1,0,1);
          ctx.fillStyle=token('bg');
          ctx.fillRect(0,64,W,H-64);
          ctx.globalAlpha*=.3;
          ctx.drawImage(ink.canvas,x,y+40,w,h);
          ctx.globalAlpha=clamp((past-.5)/1,0,1);
          ctx.fillStyle=token('text');
          ctx.font=face('serif',46,700);
          ctx.fillText(score.name,W/2,150);
          ctx.font=face('serif',28);
          lines.forEach((r,i)=>ctx.fillText(r.verse,W/2,222+i*60,1100));
          if(past>tail) stopReel(false);
        }
        ctx.globalAlpha=1;
      },
      stop(drop){ dropped=drop; if(recorder.state!=='inactive') recorder.stop(); }
    };
    return live;
  }
  function stopReel(drop=true){
    if(!reel) return;
    const r=reel;
    reel=null;
    r.stop(drop);
    dialog.classList.remove('filming');
    pauseButton.disabled=againButton.disabled=false;
  }
  film.onclick=async()=>{
    if(!score||reel||film.disabled) return;
    const wanted=score;
    film.disabled=true;
    let poster;
    try{ poster=await ScentCard.artwork(hooks.perfume,960); }
    catch{ poster=document.createElement('canvas'); poster.width=poster.height=1; }
    finally{ film.disabled=false; }
    if(score!==wanted) return;
    begin();
    try{
      reel=startReel(poster);
      dialog.classList.add('filming');
      pauseButton.disabled=againButton.disabled=true;
      info.textContent='영상에 담는 중이에요. 노래가 끝나면 저장돼요.';
    }catch(err){
      console.error(err);
      reel=null;
      info.textContent='이 브라우저에서는 영상을 담지 못했어요. 엽서로는 간직할 수 있어요.';
    }
  };

  /* ---------- 조작 ---------- */
  pauseButton.onclick=()=>pause(clock.running);
  againButton.onclick=()=>{ if(score && !reel){ info.textContent=''; begin(); hooks.again?.(); } };
  muteButton.onclick=()=>{
    muted=!muted;
    if(volume) volume.gain.setTargetAtTime(muted?0:1,ac.currentTime,.03);
    muteButton.setAttribute('aria-pressed',muted);
    muteButton.querySelector('span').textContent=muted?'소리 켜기':'소리 끄기';
    muteButton.querySelector('use').setAttribute('href',muted?'#mute':'#sound');
  };
  dialog.addEventListener('keydown',e=>{
    if(e.key===' ' && !e.target.closest('button,summary,a') && !ended){ e.preventDefault(); pause(clock.running); }
  });
  // 물감을 문지르면 물결이 손을 따라온다
  let hand=null;
  stage.addEventListener('pointermove',e=>{
    if(!ink||!score) return;
    const box=stage.getBoundingClientRect(), x=(e.clientX-box.left)/box.width, y=(e.clientY-box.top)/box.height, now=performance.now();
    if(hand && now-hand.at<120){
      const dt=Math.max(.008,(now-hand.at)/1000), ratio=box.width/box.height;
      const dx=clamp((x-hand.x)*ratio/dt,-2.4,2.4), dy=clamp((y-hand.y)/dt,-2.4,2.4);
      if(Math.abs(dx)+Math.abs(dy)>.02){ ink.stir(x,y,dx*.42,dy*.42); if(ended) wake(9000); }
    }
    hand={x,y,at:now};
  });
  stage.addEventListener('pointerleave',()=>{ hand=null; });
  function refit(){
    if(!dialog.open||!score||!ink) return;
    if(Math.abs(staff.clientWidth*Math.min(devicePixelRatio||1,2)-staff.width)<2 && Math.abs(staff.clientHeight*Math.min(devicePixelRatio||1,2)-staff.height)<2) return;
    fit();
    ink.fit();
    place=layout(score,stage.clientWidth<600);
    if(clock.running||ended) wake(300);
    else{ ink.render(); draw(clock.now()); }
  }
  if(window.ResizeObserver) new ResizeObserver(refit).observe(stage);
  else window.addEventListener('resize',refit);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden||!dialog.open) return;
    if(reel){
      stopReel();
      clock.running && pause(true);
      info.textContent='화면을 벗어나 영상 담기를 멈췄어요. 다시 담을 수 있어요.';
    }else pause(true);
  });
  return {open,perform,buildPostcard,get state(){ return {t:clock.now(),ended,shown,mode,kind:ink?.kind,sound:ac?.state,format,score}; }};
})();
