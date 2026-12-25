/* 물에 푼 물감. 색을 더하는 빛이 아니라 색을 빼는 안료로 계산하므로 종이 위 수채화처럼 겹친다.
   젖은 물감은 물결을 따라 흐르고, 흐르는 동안 조금씩 종이에 스며 자국으로 남는다.
   WebGL2가 없는 컴퓨터와 '동작 줄이기'에서는 번지지 않는 얼룩을 한 번에 찍는다. */
const Ink=(()=>{
  'use strict';
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  // 안료의 농도 = 종이를 지난 빛이 줄어드는 정도(-log)
  function pigment(hex){
    const n=parseInt(hex.slice(1),16);
    return [n>>16&255,n>>8&255,n&255].map(v=>-Math.log(Math.max(.04,v/255)));
  }

  const VERT=`#version 300 es
  in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
  const HEAD=`#version 300 es
  precision highp float; precision highp sampler2D; in vec2 uv; out vec4 o;`;
  const NOISE=`
  float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
  float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
  float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }`;
  const SHADERS={
    advect:`uniform sampler2D vel,src; uniform vec2 px; uniform float dt,fade;
      void main(){ vec2 at=uv-dt*texture(vel,uv).xy*px; o=texture(src,at)/(1.+fade*dt); }`,
    // 물감 방울의 가장자리는 손으로 떨어뜨린 것처럼 울퉁불퉁하다
    splat:NOISE+`uniform sampler2D src; uniform vec2 at; uniform vec4 add; uniform float r,ratio,seed;
      void main(){ vec2 d=uv-at; d.x*=ratio; vec2 way=d/(length(d)+1e-5);
        float w=1.+.7*(noise(way*1.7+seed)-.5)+.3*(noise(d*46.+seed)-.5);
        o=texture(src,uv)+add*exp(-dot(d,d)/(r*r*w)); }`,
    push:`uniform sampler2D src; uniform vec2 at; uniform vec2 dir; uniform float r,ratio,burst;
      void main(){ vec2 d=uv-at; d.x*=ratio; float g=exp(-dot(d,d)/(r*r));
        vec2 v=texture(src,uv).xy+g*dir+burst*g*d/r; o=vec4(v,0.,1.); }`,
    curl:`uniform sampler2D vel; uniform vec2 px;
      void main(){ float l=texture(vel,uv-vec2(px.x,0)).y,r=texture(vel,uv+vec2(px.x,0)).y,
        b=texture(vel,uv-vec2(0,px.y)).x,t=texture(vel,uv+vec2(0,px.y)).x; o=vec4(.5*(r-l-t+b),0,0,1); }`,
    // 잔물결: 소용돌이를 조금 되살리고, 물 전체에 아주 느린 흐름을 준다
    swirl:NOISE+`uniform sampler2D vel,crl; uniform vec2 px; uniform float dt,time,ratio;
      void main(){ float l=texture(crl,uv-vec2(px.x,0)).x,r=texture(crl,uv+vec2(px.x,0)).x,
        b=texture(crl,uv-vec2(0,px.y)).x,t=texture(crl,uv+vec2(0,px.y)).x,c=texture(crl,uv).x;
        vec2 f=.5*vec2(abs(t)-abs(b),abs(r)-abs(l)); f/=length(f)+1e-4; f*=15.*c*vec2(1,-1);
        vec2 q=uv*vec2(ratio,1.)*3.2; float e=.06,k=time*.07;
        float n=noise(q+k),nx=noise(q+vec2(e,0)+k),ny=noise(q+vec2(0,e)+k);
        f+=vec2(ny-n,n-nx)/e*6.5;
        o=vec4(clamp(texture(vel,uv).xy+f*dt,-900.,900.),0,1); }`,
    diverge:`uniform sampler2D vel; uniform vec2 px;
      void main(){ float l=texture(vel,uv-vec2(px.x,0)).x,r=texture(vel,uv+vec2(px.x,0)).x,
        b=texture(vel,uv-vec2(0,px.y)).y,t=texture(vel,uv+vec2(0,px.y)).y; vec2 c=texture(vel,uv).xy;
        if(uv.x<px.x) l=-c.x; if(uv.x>1.-px.x) r=-c.x; if(uv.y<px.y) b=-c.y; if(uv.y>1.-px.y) t=-c.y;
        o=vec4(.5*(r-l+t-b),0,0,1); }`,
    press:`uniform sampler2D prs,div; uniform vec2 px;
      void main(){ o=vec4((texture(prs,uv-vec2(px.x,0)).x+texture(prs,uv+vec2(px.x,0)).x+
        texture(prs,uv-vec2(0,px.y)).x+texture(prs,uv+vec2(0,px.y)).x-texture(div,uv).x)*.25,0,0,1); }`,
    project:`uniform sampler2D prs,vel; uniform vec2 px;
      void main(){ vec2 g=vec2(texture(prs,uv+vec2(px.x,0)).x-texture(prs,uv-vec2(px.x,0)).x,
        texture(prs,uv+vec2(0,px.y)).x-texture(prs,uv-vec2(0,px.y)).x)*.5; o=vec4(texture(vel,uv).xy-g,0,1); }`,
    blend:`uniform sampler2D a,b; uniform float ka,kb; void main(){ o=texture(a,uv)*ka+texture(b,uv)*kb; }`,
    // 종이의 결, 물감이 마르며 가장자리에 몰리는 자국, 안료 알갱이
    show:NOISE+`uniform sampler2D wet,dry; uniform vec2 px; uniform vec3 paper; uniform float ratio,edge;
      vec3 ink(vec2 q){ return max(texture(wet,q).rgb+texture(dry,q).rgb,0.); }
      void main(){
        vec2 q=uv*vec2(ratio,1.);
        float grain=fbm(q*150.), tooth=fbm(q*46.+9.), cloud=fbm(q*5.+3.);
        vec2 at=uv+(vec2(noise(q*30.),noise(q*30.+50.))-.5)*px*3.2;
        vec3 d=ink(at);
        vec3 around=(ink(at+px*vec2(3.5,0))+ink(at-px*vec2(3.5,0))+ink(at+px*vec2(0,3.5))+ink(at-px*vec2(0,3.5)))*.25;
        float slope=length(vec2(length(ink(at+px*vec2(2,0)))-length(ink(at-px*vec2(2,0))),length(ink(at+px*vec2(0,2)))-length(ink(at-px*vec2(0,2)))));
        d+=max(d-around,0.)*2.6+d*min(slope*1.3,.8);
        // 물이 멈춘 자리: 옅은 부분은 종이로 돌아가고 경계에 안료가 한 줄 몰린다
        float amount=dot(d,vec3(.5)), line=.075+.07*(tooth-.5)+.06*(cloud-.5);
        float body=smoothstep(line,line+.075,amount), rim=body*(1.-body)*4.;
        float inner=smoothstep(line+.16,line+.26,amount), rim2=inner*(1.-inner)*4.;
        d=d*mix(.2,1.,body)+d/(amount+.05)*(rim*.085+rim2*.045);
        d*=.7+.42*tooth+.42*(grain-.5)+.5*(cloud-.45);
        d=1.75*(1.-exp(-d/1.75));
        vec2 m=smoothstep(vec2(0.),vec2(edge/ratio,edge),uv+(cloud-.5)*.07)*smoothstep(vec2(0.),vec2(edge/ratio,edge),1.-uv+(cloud-.5)*.07);
        d*=m.x*m.y;
        vec2 far=smoothstep(vec2(0.),vec2(.12/ratio,.12),uv)*smoothstep(vec2(0.),vec2(.12/ratio,.12),1.-uv);
        o=vec4(paper*(1.-(.034*(grain-.5)+.024*(tooth-.5))*far.x*far.y)*exp(-d),1.);
      }`
  };

  function fluid(canvas,paper){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power',
      failIfMajorPerformanceCaveat:true});   // 그래픽 장치 없이 흉내만 내는 환경이면 얼룩으로 칠한다
    if(!gl) return null;
    if(!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('OES_texture_float_linear');
    const compile=(type,source)=>{
      const s=gl.createShader(type);
      gl.shaderSource(s,source); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)||'shader');
      return s;
    };
    const programs={};
    const vert=compile(gl.VERTEX_SHADER,VERT);
    for(const name in SHADERS){
      const p=gl.createProgram();
      gl.attachShader(p,vert); gl.attachShader(p,compile(gl.FRAGMENT_SHADER,HEAD+SHADERS[name]));
      gl.bindAttribLocation(p,0,'p'); gl.linkProgram(p);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)||'link');
      const at={};
      for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)-1;i>=0;i--){ const n=gl.getActiveUniform(p,i).name; at[n]=gl.getUniformLocation(p,n); }
      programs[name]={p,at};
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);

    let ratio=1, field, wet, dry, div, crl, prs, time=0, owed=0, slow=0;
    function target(w,h){
      const tex=gl.createTexture(), fbo=gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,k,v);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw new Error('framebuffer');
      gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
      return {tex,fbo,w,h};
    }
    const pair=(w,h)=>({a:target(w,h),b:target(w,h),w,h,swap(){ [this.a,this.b]=[this.b,this.a]; }});
    const free=x=>{ if(!x) return; for(const t of x.a?[x.a,x.b]:[x]){ gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); } };
    function run(name,to,set){
      const {p,at}=programs[name];
      gl.useProgram(p);
      let unit=0;
      for(const key in set){
        const v=set[key], loc=at[key];
        if(loc===undefined) continue;
        if(v.tex){ gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,v.tex); gl.uniform1i(loc,unit++); }
        else if(typeof v==='number') gl.uniform1f(loc,v);
        else gl['uniform'+v.length+'fv'](loc,v);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,to?to.fbo:null);
      gl.viewport(0,0,to?to.w:gl.drawingBufferWidth,to?to.h:gl.drawingBufferHeight);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const onto=(buffer,name,set)=>{ run(name,buffer.b,set); buffer.swap(); };

    function size(w,h){
      [field,wet,dry,div,crl,prs].forEach(free);
      ratio=w/h;
      const fit=n=>ratio>1?[Math.round(n*ratio),n]:[n,Math.round(n/ratio)];
      const [sw,sh]=fit(ratio>2?104:128), [dw,dh]=fit(ratio>2?480:576);
      field=pair(sw,sh); prs=pair(sw,sh); div=target(sw,sh); crl=target(sw,sh);
      wet=pair(dw,dh); dry=pair(dw,dh);
      time=owed=0;
    }
    function tick(dt){
      time+=dt;
      const px=[1/field.w,1/field.h];
      run('curl',crl,{vel:field.a,px});
      onto(field,'swirl',{vel:field.a,crl,px,dt,time,ratio});
      run('diverge',div,{vel:field.a,px});
      onto(prs,'blend',{a:prs.a,b:prs.a,ka:.8,kb:0});
      for(let i=0;i<14;i++) onto(prs,'press',{prs:prs.a,div,px});
      onto(field,'project',{prs:prs.a,vel:field.a,px});
      onto(field,'advect',{vel:field.a,src:field.a,px,dt,fade:.75});
      onto(wet,'advect',{vel:field.a,src:wet.a,px,dt,fade:0});
      const soak=1-Math.exp(-dt*.16);
      onto(dry,'blend',{a:dry.a,b:wet.a,ka:1,kb:soak*1.55});
      onto(wet,'blend',{a:wet.a,b:wet.a,ka:1-soak,kb:0});
    }
    const px=()=>[1/wet.w,1/wet.h];
    const show=(edge=.1)=>run('show',null,{wet:wet.a,dry:dry.a,px:px(),paper,ratio,edge});
    return {
      kind:'water',size,
      drop({x,y,ink,amount,radius,dx=0,dy=0,seed=0}){
        const at=[x,1-y], c=pigment(ink);
        onto(wet,'splat',{src:wet.a,at,add:[...c.map(v=>v*amount),0],r:radius,ratio,seed});
        onto(field,'push',{src:field.a,at,dir:[dx*field.h,-dy*field.h],r:radius*1.5,ratio,burst:radius*field.h*7});
      },
      stir(x,y,dx,dy){ onto(field,'push',{src:field.a,at:[x,1-y],dir:[dx*field.h,-dy*field.h],r:.055,ratio,burst:0}); },
      // 느린 컴퓨터에서는 걸음을 크게 떼어 계산을 줄인다. 물이 흐른 시간은 줄이지 않는다.
      step(dt){
        const pace=slow?1/30:1/60;
        owed=Math.min(owed+dt,.12);
        while(owed>=pace){ tick(pace); owed-=pace; }
      },
      render(){ show(); },
      // 저장할 그림은 화면보다 크게 다시 칠한다
      still(w,h){
        const [cw,ch]=[canvas.width,canvas.height];
        canvas.width=w; canvas.height=h;
        show();
        const copy=document.createElement('canvas');
        copy.width=w; copy.height=h;
        copy.getContext('2d').drawImage(canvas,0,0);
        canvas.width=cw; canvas.height=ch;
        show();
        return copy;
      },
      ease(on=true){ slow=on?1:0; },
      lost:()=>gl.isContextLost(),
      dispose(){ gl.getExtension('WEBGL_lose_context')?.loseContext(); }
    };
  }

  // 움직이지 않는 수채: 조금씩 다른 다각형을 옅게 여러 겹 포개면 물 얼룩이 된다.
  function stain(canvas,paper){
    const ctx=canvas.getContext('2d');
    let layer=document.createElement('canvas'), art=layer.getContext('2d');
    let changed=true;
    const fill='rgb('+paper.map(v=>Math.round(v*255)).join()+')';
    return {
      kind:'stain',
      size(w,h){ const s=Math.min(1,1600/w); layer.width=w*s; layer.height=h*s; art=layer.getContext('2d'); art.fillStyle=fill; art.fillRect(0,0,layer.width,layer.height); changed=true; },
      drop({x,y,ink,amount,radius,seed=0}){
        const W=layer.width,H=layer.height, cx=x*W, cy=y*H, r=radius*H*1.9;
        let n=Math.floor(seed*1e6)+1;
        const rnd=()=>{ n=Math.imul(n^(n>>>15),2246822519)+0x6D2B79F5|0; return ((n^(n>>>13))>>>0)/4294967296; };
        art.save();
        art.globalCompositeOperation='multiply';
        art.fillStyle=ink;
        art.globalAlpha=clamp(.03+amount*.022,.03,.075);
        const wave=Array.from({length:11},()=>.72+rnd()*.56);
        for(let k=0;k<12;k++){
          art.beginPath();
          for(let i=0;i<=66;i++){
            const a=i/66*Math.PI*2, f=i/66*11, i0=Math.floor(f)%11, t=f%1;
            const w=wave[i0]*(1-t)+wave[(i0+1)%11]*t;
            const q=r*w*(.6+k*.055+rnd()*.07);
            art.lineTo(cx+Math.cos(a)*q,cy+Math.sin(a)*q);
          }
          art.fill();
        }
        art.restore();
        changed=true;
      },
      stir(){}, step(){}, ease(){},
      render(){ if(changed) ctx.drawImage(layer,0,0,canvas.width,canvas.height); changed=false; },
      refresh(){ changed=true; },
      still(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; const q=c.getContext('2d'); q.imageSmoothingQuality='high'; q.drawImage(layer,0,0,w,h); return c; },
      lost:()=>false, dispose(){}
    };
  }

  // 한 번 WebGL을 연 캔버스에는 2D를 열 수 없으므로 실패하면 캔버스를 새로 만든다.
  function create(host,{paper='#FDF9ED',quiet=false}={}){
    const n=parseInt(paper.slice(1),16), tone=[n>>16&255,n>>8&255,n&255].map(v=>v/255);
    const fresh=()=>{ const c=document.createElement('canvas'); c.className='water'; c.setAttribute('aria-hidden','true'); host.replaceChildren(c); return c; };
    let canvas=fresh(), engine=null;
    const fit=()=>{
      const {clientWidth:w,clientHeight:h}=host, d=Math.min(devicePixelRatio||1,1.5);
      canvas.width=Math.max(2,Math.round(w*d)); canvas.height=Math.max(2,Math.round(h*d));
      engine?.refresh?.();   // 캔버스의 크기를 바꾸면 그림이 지워진다
      return [w||2,h||2];
    };
    if(!quiet){
      try{ engine=fluid(canvas,tone); if(engine) engine.size(...fit()); }
      catch(err){ console.warn('물결 대신 얼룩으로 칠합니다.',err.message); engine=null; }
    }
    if(!engine){ canvas=fresh(); engine=stain(canvas,tone); engine.size(...fit()); }
    return Object.assign(engine,{canvas,fit});
  }
  return {create,pigment};
})();
