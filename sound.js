/* 문향의 악기들. 녹음 파일 없이 브라우저가 그 자리에서 소리를 만든다(외부 요청 0).
   play()는 AudioContext와 OfflineAudioContext 양쪽에서 같다. 검사할 때는 오프라인으로 뽑아 크기를 잰다. */
const Orchestra=(()=>{
  'use strict';
  const hz=midi=>440*2**((midi-69)/12);

  // 잔향도 씨앗으로 만든다. 같은 악보는 언제 들어도 같은 방에서 울린다.
  function room(ac,seconds=3.4){
    const n=Math.floor(ac.sampleRate*seconds), buffer=ac.createBuffer(2,n,ac.sampleRate);
    let x=20261226;
    for(let c=0;c<2;c++){
      const data=buffer.getChannelData(c);
      let low=0;
      for(let i=0;i<n;i++){
        x^=x<<13; x^=x>>>17; x^=x<<5;
        const t=i/n;
        low+=((x/2147483648)-low)*(.55-.42*t);   // 뒤로 갈수록 높은 소리가 먼저 사라진다
        data[i]=low*(1-t)**2.6*Math.min(1,i/400);
      }
    }
    return buffer;
  }
  function hiss(ac){
    const buffer=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate), data=buffer.getChannelData(0);
    let x=1857;
    for(let i=0;i<data.length;i++){ x^=x<<13; x^=x>>>17; x^=x<<5; data[i]=x/2147483648; }
    return buffer;
  }

  function create(ac){
    const input=ac.createGain(), dry=ac.createGain(), wet=ac.createGain(), reverb=ac.createConvolver();
    const warm=ac.createBiquadFilter(), press=ac.createDynamicsCompressor();
    const output=ac.createGain(), ceiling=ac.createDynamicsCompressor();
    reverb.buffer=room(ac);
    dry.gain.value=.78;
    wet.gain.value=.62;
    warm.type='highshelf'; warm.frequency.value=5200; warm.gain.value=-5;
    press.threshold.value=-16; press.ratio.value=3.2; press.attack.value=.012; press.release.value=.28;
    output.gain.value=2.1;
    input.connect(dry).connect(warm);
    input.connect(reverb).connect(wet).connect(warm);
    // 여러 악기가 겹쳐도 소리가 깨지지 않게 마지막에 천장을 둔다.
    ceiling.threshold.value=-4; ceiling.knee.value=2; ceiling.ratio.value=20; ceiling.attack.value=.002; ceiling.release.value=.12;
    warm.connect(press).connect(output).connect(ceiling);
    const noise=hiss(ac);

    function env(t,attack,peak,decay,hold=0){
      const g=ac.createGain();
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(peak,t+attack);
      if(hold) g.gain.setValueAtTime(peak,t+attack+hold);
      g.gain.exponentialRampToValueAtTime(Math.max(peak*.001,1e-5),t+attack+hold+decay);
      g.connect(input);
      return g;
    }
    function tone(type,f,t,end,to,detune=0){
      const o=ac.createOscillator();
      o.type=type;
      o.frequency.setValueAtTime(f,t);
      o.detune.value=detune;
      o.connect(to);
      o.start(t);
      o.stop(end);
      return o;
    }
    function gain(value,to){ const g=ac.createGain(); g.gain.value=value; g.connect(to); return g; }
    function filter(type,f,q,to){
      const b=ac.createBiquadFilter();
      b.type=type; b.frequency.value=f; b.Q.value=q; b.connect(to);
      return b;
    }
    function wind(t,length,offset,to){
      const s=ac.createBufferSource();
      s.buffer=noise; s.loop=true;
      s.connect(to);
      s.start(t,offset%1.9);
      s.stop(t+length);
      return s;
    }

    const voices={
      // 출력: 귤 껍질을 튕기는 짧은 발현음
      pluck(t,f,d,v){
        const g=env(t,.003,.2*v,.75), l=filter('lowpass',f*6,.6,g);
        l.frequency.setValueAtTime(f*8,t); l.frequency.exponentialRampToValueAtTime(f*1.6,t+.4);
        tone('triangle',f,t,t+.9,l); tone('sine',f*2.003,t,t+.9,gain(.35,l)); tone('sine',f*4.01,t,t+.25,gain(.12,l));
      },
      harp(t,f,d,v){
        const g=env(t,.004,.2*v,1.7);
        tone('sine',f,t,t+1.8,g); tone('triangle',f,t,t+1.8,gain(.28,g),4); tone('sine',f*3,t,t+.5,gain(.07,g));
      },
      // 주석: 오르골처럼 멀리서 오는 종
      bell(t,f,d,v){
        const g=env(t,.003,.17*v,2.6), c=tone('sine',f,t,t+2.7,g);
        const depth=ac.createGain();
        depth.gain.setValueAtTime(f*1.5,t); depth.gain.exponentialRampToValueAtTime(f*.02,t+.7);
        depth.connect(c.frequency);
        tone('sine',f*3.01,t,t+.8,depth); tone('sine',f*2,t,t+1.3,gain(.16,g));
      },
      glass(t,f,d,v){
        const g=env(t,.05,.1*v,1.7);
        tone('sine',f,t,t+1.9,g); tone('sine',f*2.005,t,t+1.9,gain(.3,g),7);
      },
      // 함수: 나무통에서 오래 울리는 현
      cello(t,f,d,v){
        const len=Math.max(d*1.25,1.1), g=env(t,.16,.085*v,len*.55,len*.5), l=filter('lowpass',820,.7,g);
        const a=tone('sawtooth',f/2,t,t+len*1.25+.2,l,-5), b=tone('sawtooth',f/2,t,t+len*1.25+.2,gain(.7,l),6);
        const bow=ac.createGain();
        bow.gain.setValueAtTime(0,t); bow.gain.linearRampToValueAtTime(5,t+len*.6);
        bow.connect(a.detune); bow.connect(b.detune);
        tone('sine',5.1,t,t+len*1.25+.2,bow);
      },
      knock(t,f,d,v){
        const o=tone('sine',190,t,t+.2,env(t,.001,.17*v,.13));
        o.frequency.exponentialRampToValueAtTime(82,t+.1);
      },
      // 반복과 조건: 박자를 만드는 나무 건반
      mallet(t,f,d,v){
        const g=env(t,.002,.16*v,.55);
        tone('sine',f,t,t+.7,g); tone('sine',f*3.93,t,t+.12,gain(.22,g));
      },
      drop(t,f,d,v){
        const o=tone('sine',f*1.5,t,t+.5,env(t,.003,.19*v,.38));
        o.frequency.setValueAtTime(f*1.1,t); o.frequency.exponentialRampToValueAtTime(f*2,t+.07);
      },
      bowl(t,f,d,v){
        const g=env(t,.02,.12*v,3.6);
        tone('sine',f/2,t,t+3.8,g); tone('sine',f/2*1.004,t,t+3.8,gain(.6,g));
        tone('sine',f/2*2.71,t,t+2.6,gain(.24,g)); tone('sine',f/2*5.1,t,t+1.1,gain(.06,g));
      },
      // 재귀와 보통의 줄: 천을 댄 피아노
      felt(t,f,d,v){
        const g=env(t,.006,.24*v,2.1), l=filter('lowpass',Math.min(2600,f*4.5),.3,g);
        tone('sine',f,t,t+2.3,l); tone('triangle',f*1.001,t,t+2.3,gain(.36,l)); tone('sine',f*2.002,t,t+1.1,gain(.2,l));
        wind(t,.05,f/500,filter('bandpass',1700,1,env(t,.001,.014*v,.05)));
      },
      rhodes(t,f,d,v){
        const g=env(t,.006,.13*v,1.5), c=tone('sine',f/2,t,t+1.7,g), depth=ac.createGain();
        depth.gain.setValueAtTime(f*.7,t); depth.gain.exponentialRampToValueAtTime(f*.02,t+.5);
        depth.connect(c.frequency);
        tone('sine',f/2,t,t+1.7,depth); tone('sine',f,t,t+1.7,gain(.3,g));
      },
      bass(t,f,d,v){
        const g=env(t,.02,.2*v,Math.max(1.2,d*.9)), end=t+Math.max(1.2,d*.9)+.1, l=filter('lowpass',420,.4,g);
        const low=f>140?f/2:f;
        tone('sine',low,t,end,l); tone('triangle',low,t,end,gain(.5,l));
      },
      choir(t,f,d,v){
        const g=env(t,.4,.05*v,1.9,Math.max(.2,d-.3)), l=filter('lowpass',1300,.5,g), end=t+d+2.4;
        for(const [r,c] of [[1,-6],[1,7],[1.5,0],[2,3]]) tone('triangle',f/2*r,t,end,gain(.5/r,l),c);
      },
      // 빈 줄: 음 대신 지나가는 바람
      air(t,f,d,v){
        const len=Math.max(1.1,d*1.3), g=env(t,len*.45,.16*v,len*.55), b=filter('bandpass',420,.8,g);
        b.frequency.setValueAtTime(380,t); b.frequency.linearRampToValueAtTime(1150,t+len*.5); b.frequency.linearRampToValueAtTime(420,t+len);
        wind(t,len+.1,.37,b);
      },
      tick(t,f,d,v){ wind(t,.06,.9,filter('highpass',5200,.7,env(t,.001,.1*v,.045))); },
      ember(t,f,d,v){
        [.03,.11,.19,.34,.41,.62,.7,.88].forEach((at,i)=>
          wind(t+at*d,.05,i*.23,filter('bandpass',1500+i*330,3,env(t+at*d,.001,.3*v,.03))));
      },
      pad(t,f,d,v){
        const len=Math.max(d,1), g=ac.createGain(), l=filter('lowpass',780,.4,g);
        const start=Math.max(0,t-.25), rise=Math.min(1,len*.5);
        g.gain.setValueAtTime(0,start);
        g.gain.linearRampToValueAtTime(.034*v,start+rise);
        g.gain.setValueAtTime(.034*v,Math.max(start+rise,t+len-.3));
        g.gain.linearRampToValueAtTime(0,t+len+1.3);
        g.connect(input);
        tone('sawtooth',f,start,t+len+1.4,gain(.5,l),-7); tone('sawtooth',f,start,t+len+1.4,gain(.5,l),6); tone('sine',f,start,t+len+1.4,l);
      }
    };
    function play({inst,midi,dur,vel},t){
      voices[inst](Math.max(t,ac.currentTime+.001),hz(midi),dur,vel);
    }
    return {play,output:ceiling,voices:Object.keys(voices)};
  }

  // 악보 전체를 소리 파일로 한 번에 뽑는다(검사용).
  async function render(score,rate=44100,only){
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    const ac=new Offline(2,Math.ceil((score.duration+1)*rate),rate);
    const band=create(ac);
    band.output.connect(ac.destination);
    for(const e of score.events) if(!only||e.inst===only) band.play(e,e.t);
    return ac.startRendering();
  }
  return {create,render};
})();
