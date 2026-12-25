/* 문향(聞香) — 코드를 악보와 시로 옮긴다. DOM도 소리도 없는 순수 함수라 Node에서 검산한다.
 * 한 줄 = 한 마디. 들여쓰기 = 음높이, 반복문 = 후렴, 빈 줄 = 쉼표, 재귀 = 메아리.
 * 코드를 실행하지 않는다. 위에서 아래로 읽으면서 반복문의 몸통만 되풀이한다(SPEC §8).
 */
(function(root,factory){
  if(typeof module!=='undefined' && module.exports) module.exports=factory(require('./engine.js'));
  else root.Score=factory(root.EDC);
})(this,function(EDC){
  'use strict';
  const MAX_STEPS=72, MAX_TURNS=4;

  // 물에 풀 물감은 병의 색보다 맑게 쓴다. 여러 색이 겹쳐도 탁해지지 않는다.
  const INKS={
    citrus:'#F0A02C',green:'#86AE55',floral:'#DE6C93',gourmand:'#DB9152',aldehyde:'#7FA6DB',
    woody:'#B07A48',herbal:'#5E9A62',spicy:'#D4523E',aquatic:'#409FC2',powdery:'#D9C3B2',
    incense:'#A08A58',musk:'#8168B4',leather:'#8A5E43',amber:'#E3A23A',smoky:'#6E6A7C',plain:'#8FA9A6'
  };
  // 문법 → 향. 향이 없는 줄(plain)은 피아노 한 음으로 지나간다.
  const SCENT={
    blank:'powdery',comment:'floral',docstring:'floral',def:'woody',main:'woody',class:'woody',
    return:'woody',returnNone:'woody',farewell:'woody',for:'herbal',while:'herbal',if:'herbal',elif:'herbal',
    else:'herbal',switch:'herbal',case:'herbal',forever:'smoky',dynamic:'smoky',import:'aldehyde',
    print:'citrus',append:'incense',insert:'incense',pop:'incense',malloc:'incense',free:'incense',
    recursion:'musk',try:'amber',except:'amber',finally:'amber',guard:'amber',
    global:'leather',globalVar:'leather',comprehension:'aquatic',ternary:'aquatic'
  };
  const ID='[\\p{ID_Start}_]\\p{ID_Continue}*';
  const re=(s,f='u')=>new RegExp(s,f);

  function clean(code,language){
    return code.replace(language==='c'?EDC.cLiterals:EDC.pythonLiterals,token=>{
      const remark=language==='c'?token[0]==='/':token[0]==='#';
      return remark?token.replace(/[^\n]/g,''):token.split('\n').map(()=>'""').join('\n');
    }).split('\n');
  }

  function readPython(line,has){
    const s=line.trim();
    let m;
    if(!s) return ['comment'];
    if(/^(?:"")+$/.test(s)) return ['docstring'];
    if(/^while\s+(?:True|1)\s*:/.test(s)) return ['forever'];
    if(/^global\s/.test(s)) return ['global'];
    if(m=s.match(re('^(?:async\\s+)?def\\s+('+ID+')'))) return ['def',m[1]];
    if(m=s.match(re('^class\\s+('+ID+')'))) return ['class',m[1]];
    if(has('musk')) return ['recursion'];
    if(/^try\s*:/.test(s)) return ['try'];
    if(/^except\b/.test(s)) return ['except'];
    if(/^finally\s*:/.test(s)) return ['finally'];
    if(has('smoky')) return ['dynamic'];
    if(/^(?:import|from)\s/.test(s)) return ['import'];
    if(has('aquatic')) return ['comprehension'];
    if(/^return\s*$/.test(s)) return ['returnNone'];
    if(m=s.match(/^(return|for|while|if|elif|else|break|continue|pass)\b/)) return [m[1]];
    if(/\.(?:pop|popleft)\s*\(/.test(s)) return ['pop'];
    if(/\.insert\s*\(/.test(s)) return ['insert'];
    if(/\.(?:append|appendleft)\s*\(/.test(s)) return ['append'];
    if(has('citrus')) return ['print'];
    if(/(?:^|[^\p{ID_Continue}])input\s*\(/u.test(s)) return ['input'];
    return value(s) || called(s);
  }
  // 대입과 갱신. C의 선언은 자료형을 걷어 낸 뒤 같은 규칙으로 읽는다.
  function value(s){
    let m;
    if(m=s.match(re('^('+ID+')\\s*(?:\\+\\+|--|(?:[-+*/%&|^]|\\*\\*|//|<<|>>)=)'))) return ['update',m[1]];
    if(m=s.match(re('^('+ID+')(?:\\[[^\\]]*\\])*\\s*(?::[^=]+)?=(?!=)(.*)$'))){
      const again=re('(?<![\\p{ID_Continue}.])'+m[1]+'(?!\\p{ID_Continue})');
      return [again.test(m[2])?'update':'assign',m[1]];
    }
    return null;
  }
  function called(s){
    const m=s.match(re('^(?:'+ID+'\\.)*('+ID+')\\s*\\('));
    return m?['call',m[1]]:['plain'];
  }

  function readC(line,has,inMain){
    let s=line.trim(), m;
    if(!s) return ['comment'];
    if(/^#\s*include\b/.test(s)) return ['import'];
    if(/^#/.test(s)) return ['define'];
    if(/^[{}\s;)]+$/.test(s)) return ['close'];
    s=s.replace(/^\}\s*/,'');
    if(has('woody') && !/^(?:return|if|else|for|while|switch|case|default|do)\b/.test(s)){
      if(/\bmain\s*\(/.test(s)) return ['main'];
      if(m=s.match(re('('+ID+')\\s*\\('))) return ['def',m[1]];
    }
    if(has('musk')) return ['recursion'];
    if(has('smoky')) return ['forever'];
    if(has('amber')) return ['guard'];
    if(/\bfree\s*\(/.test(s)) return ['free'];
    if(/\b(?:malloc|calloc|realloc)\s*\(/.test(s)) return ['malloc'];
    if(has('aquatic')) return ['ternary'];
    if(/^return\s*;/.test(s)) return ['returnNone'];
    if(inMain && /^return\s*\(?\s*0\s*\)?\s*;/.test(s)) return ['farewell'];
    if(/^else\s+if\b/.test(s)) return ['elif'];
    if(m=s.match(/^(return|for|while|if|else|switch|case|break|continue)\b/)) return [m[1]];
    if(/^default\s*:/.test(s)) return ['else'];
    if(has('citrus')) return ['print'];
    if(/\b(?:scanf|fscanf|getchar|fgets)\s*\(/.test(s)) return ['input'];
    if(m=s.match(re('^(?:(?:const|static|struct|enum|unsigned|signed)\\s+)*(?:'+ID+')(?:\\s+(?:int|long|char|short|double))*[\\s*]+('+ID+')\\s*(?:\\[[^\\]]*\\]\\s*)*(=|;|,)'))){
      if(!/^(?:return|goto|typedef)\b/.test(s)) return [has('leather')?'globalVar':m[2]==='='?'assign':'declare',m[1]];
    }
    return value(s) || called(s);
  }

  // 들여쓰기의 깊이. 공백 두 칸이나 탭으로 쓴 코드도 한 단씩 센다.
  function depths(lines){
    const stack=[0];
    return lines.map(raw=>{
      if(!raw.trim()) return null;
      const n=raw.replace(/\t/g,'    ').match(/^ */)[0].length;
      while(stack.length>1 && stack[stack.length-1]>n) stack.pop();
      if(n>stack[stack.length-1]) stack.push(n);
      return stack.length-1;
    });
  }

  // 숫자로 적힌 횟수만 읽는다. 변수나 입력에 달린 반복은 null(모름).
  function turns(line,language){
    const s=line.trim();
    if(language==='c'){
      const m=s.match(/^for\s*\(\s*(?:int\s+)?(\w+)\s*=\s*(-?\d+)\s*;\s*\1\s*(<=|>=|<|>)\s*(-?\d+)\s*;\s*(?:\1\s*(\+\+|--)|(\+\+|--)\s*\1|\1\s*([-+])=\s*(\d+))\s*\)/);
      if(!m) return null;
      const from=+m[2], op=m[3], to=+m[4], tick=m[5]||m[6];
      const step=tick?(tick==='++'?1:-1):(m[7]==='+'?1:-1)*+m[8];
      if(!step || (step>0)!==(op[0]==='<')) return null;
      return Math.max(0,op.length===2?Math.floor((to-from)/step)+1:Math.ceil((to-from)/step));
    }
    const range=s.match(/^for\s.+?\sin\s+range\s*\(\s*(-?\d+)\s*(?:,\s*(-?\d+)\s*)?(?:,\s*(-?\d+)\s*)?\)\s*:/);
    if(range){
      const [a,b,c]=range.slice(1).map(n=>n===undefined?null:+n);
      const from=b===null?0:a, to=b===null?a:b, step=c===null?1:c;
      return step?Math.max(0,Math.ceil((to-from)/step)):null;
    }
    const list=s.match(/^for\s.+?\sin\s+\[([^\[\]()]*)\]\s*:/);
    if(list) return list[1].split(',').filter(x=>x.trim()).length;
    return null;
  }

  // 반복문 머리에서 몸통의 첫 줄과 끝 줄을 찾는다. 한 줄에 다 쓴 반복은 되풀이하지 않는다.
  function body(lines,pure,depth,i,language){
    if(language==='c'){
      const text=pure[i];
      let open=text.lastIndexOf('{')>=0?i:-1, first=i+1;
      if(open<0 && /^\s*\{\s*$/.test(pure[i+1]||'')){ open=i+1; first=i+2; }
      if(open>=0){
        let level=0;
        for(let n=open;n<lines.length;n++){
          for(const c of pure[n]){
            if(c==='{') level++;
            else if(c==='}' && !--level) return n>first?[first,n-1]:null;
          }
        }
        return null;
      }
      if(/;\s*$/.test(text)) return null;
    }
    let end=i;
    for(let n=i+1;n<lines.length;n++){
      if(depth[n]===null) continue;
      if(depth[n]<=depth[i]) break;
      end=n;
    }
    return end>i?[i+1,end]:null;
  }

  function parse(code,language,evidence={}){
    const lines=code.split('\n'), pure=clean(code,language), depth=depths(lines);
    const rows={};
    for(const key in evidence) rows[key]=new Set(evidence[key]);
    let inMain=false, level=0;
    const list=lines.map((raw,i)=>{
      const has=key=>!!rows[key]?.has(i+1);
      let kind='blank', name='';
      if(raw.trim()){
        const text=pure[i]||'';
        if(language==='c'){
          if(!level && /\bmain\s*\(/.test(text)) inMain=true;
          [kind,name='']=readC(text,has,inMain);
          for(const c of text) level+=c==='{'?1:c==='}'?-1:0;
          if(level<=0 && text.includes('}')) inMain=false;
        }else [kind,name='']=readPython(text,has);
      }
      const key=SCENT[kind] || (kind==='assign' && name.length>1?'green':'plain');
      // 한 줄에 겹친 향은 곁음으로 얹는다.
      const under=['gourmand','floral','citrus','spicy'].filter(k=>k!==key && has(k)).slice(0,2);
      return {line:i+1,raw,kind,name,key,under,depth:depth[i]??0};
    });
    // 뒤에 남은 빈 줄은 노래가 끝난 자리다. 가운데 빈 줄만 쉼표로 센다.
    while(list.length && list[list.length-1].kind==='blank') list.pop();
    let above=0;
    for(const row of list){ if(row.kind==='blank') row.depth=above; else above=row.depth; }
    const loops=new Map();
    for(const row of list){
      if(!['for','while','forever'].includes(row.kind)) continue;
      const i=row.line-1, span=body(lines,pure,depth,i,language);
      if(span && span[1]<list.length) loops.set(i,{from:span[0],to:span[1],real:row.kind==='for'?turns(pure[i],language):row.kind==='forever'?Infinity:null});
    }
    return {list,loops};
  }

  // 반복문의 몸통을 되풀이해 펼친다. 길어지면 되풀이 횟수를 먼저 줄이고, 그래도 길면 앞부분만 담는다.
  function unfold({list,loops},cap){
    const steps=[], brackets=[];
    let over=false;
    (function walk(from,to,trail){
      for(let i=from;i<=to;i++){
        if(steps.length>=MAX_STEPS){ over=true; return; }
        steps.push({row:list[i],trail});
        const loop=loops.get(i);
        if(!loop) continue;
        const wish=loop.real===null?2:loop.real===Infinity?2:Math.max(1,loop.real);
        const played=Math.min(wish,cap);
        for(let turn=1;turn<=played;turn++){
          const at=steps.length;
          const mark={turn,played,real:loop.real,line:i+1};
          walk(loop.from,loop.to,[...trail,mark]);
          if(steps.length>at) brackets.push({from:at,to:steps.length-1,level:trail.length,...mark});
          if(over) return;
        }
        i=loop.to;
      }
    })(0,list.length-1,[]);
    return {steps,brackets,over};
  }

  function scatter(seed){
    let x=(seed^0x9E3779B9)>>>0;
    return ()=>{ x=Math.imul(x^(x>>>15),2246822519)>>>0; x=(x+0x6D2B79F5)>>>0; return ((x^(x>>>13))>>>0)/4294967296; };
  }

  const PENTA={major:[0,2,4,7,9],minor:[0,3,5,7,10]};
  const CHORDS={
    major:[
      [[5,9,12,16],[7,11,14,19],[4,7,11,14],[9,12,16,19]],
      [[0,4,7,14],[7,11,14,19],[9,12,16,19],[5,9,12,16]],
      [[0,4,7,11],[9,12,16,19],[5,9,12,16],[7,12,14,19]],
    ],
    minor:[
      [[0,3,7,10],[8,12,15,19],[3,7,10,14],[10,14,17,22]],
      [[0,3,7,14],[5,8,12,15],[10,14,17,22],[3,7,10,14]],
    ]
  };
  const DARK=new Set(['musk','leather','smoky','incense','spicy','amber']);

  // 한 마디의 주법. at은 마디 안의 자리(0~1), up은 다섯음계에서 올라간 칸.
  const PLAY={
    citrus:s=>[['pluck',0,0,.8],['pluck',.25,2,.6],['pluck',.5,4,.7]],
    green:s=>[['harp',0,0,.8],['harp',.5,2,.55]],
    floral:s=>[['bell',0,5,.7],['bell',.375,4,.5],['bell',.75,2,.55]],
    aldehyde:s=>[['glass',0,5,.6],['glass',.125,7,.45],['glass',.25,8,.5],['glass',.5,10,.4]],
    woody:s=>/^return|farewell/.test(s.kind)?[['felt',0,2,.7],['felt',.25,1,.6],['felt',.5,0,.8]]:[['cello',0,0,.8],['knock',0,0,.5],['felt',.5,2,.5]],
    herbal:s=>[['mallet',0,0,.75],['mallet',.25,2,.5],['mallet',.5,0,.6],['mallet',.75,2,.5]],
    aquatic:s=>[0,1,2,3,4,5].map(n=>['drop',n/8,n,.7-n*.06]),
    powdery:s=>[['air',0,0,.6]],
    incense:s=>s.kind==='pop'||s.kind==='free'?[['bowl',0,3,.8],['bowl',.5,0,.6]]:[['bowl',0,0,.8],['bowl',.5,3,.6]],
    musk:s=>[['felt',0,2,.9],['felt',.25,2,.55],['felt',.5,2,.34],['felt',.75,2,.2]],
    leather:s=>[['bass',0,0,.9],['harp',.5,0,.5]],
    amber:s=>[['choir',0,0,.8],['felt',.25,2,.5]],
    smoky:s=>[['ember',0,0,.8],['bass',0,0,.6],['felt',.5,1,.4]],
    plain:s=>[['felt',0,0,.65]]
  };
  const UNDER={
    gourmand:[['rhodes',.375,2,.45]],
    floral:[['bell',.625,6,.35]],
    citrus:[['pluck',.375,4,.5]],
    spicy:[['tick',.25,0,.5],['tick',.75,0,.4]]
  };
  const SILENT=new Set(['air','knock','tick','ember']);

  function compose(code,NOTES,language='python',p=EDC.compose(code,NOTES,language)){
    code=String(code||'').replace(/\r\n/g,'\n');
    if(p.empty) return null;
    const evidence=p.features?.evidence||EDC.analyze(code,language).evidence;
    const song=parse(code,language,evidence);
    let cap=MAX_TURNS, plan=unfold(song,cap);
    while(plan.over && cap>1) plan=unfold(song,--cap);
    const {steps,brackets,over}=plan;

    const seed=EDC.hash(code), random=scatter(seed);
    const lead=p.accords?.[0].key||'plain';
    const mode=DARK.has(lead)?'minor':'major';
    const chords=CHORDS[mode][seed%CHORDS[mode].length];
    const root=57+(seed>>>4)%7;
    const long=steps.length>28;
    const bpm=(long?84:70)+(seed>>>8)%4*3;
    const beat=60/bpm, bar=(long?1:2)*beat;   // 한 줄의 길이(초)
    const intro=4*beat, outro=7*beat;
    const penta=PENTA[mode];
    const pitch=n=>root+12*Math.floor(n/5)+penta[((n%5)+5)%5];

    // 시는 원문의 순서대로 한 번만 쓴다. 되풀이되는 줄은 같은 행을 후렴처럼 다시 읊는다.
    const used={}, verses=new Map();
    for(const row of song.list){
      const pool=NOTES.VERSES[row.kind]||NOTES.VERSES.plain;
      const n=used[row.kind]??=seed%pool.length;
      used[row.kind]++;
      verses.set(row.line,pool[n%pool.length].replace('{name}',()=>row.name));
    }

    const events=[];
    const add=(inst,t,midi,dur,vel,step=-1,key='',main=false)=>
      events.push({inst,t:+t.toFixed(4),midi,dur:+dur.toFixed(3),vel:+vel.toFixed(3),step,key,main});
    const score=steps.map(({row,trail},i)=>{
      const start=intro+i*bar;
      // 같은 줄은 언제나 같은 가락이다. 한 단 안으로 들어가면 아래 단의 가장 높은 음보다 높아진다.
      const degree=Math.min(4,row.depth)*3+EDC.hash(row.raw.trim())%3;
      const last=trail[trail.length-1];
      const fade=last?.real===Infinity?1-.35*(last.turn-1):1;
      for(const [inst,at,up,vel] of PLAY[row.key](row)){
        const main=!SILENT.has(inst);
        add(inst,start+at*bar+(main?random()*.012:0),pitch(degree+up),bar,vel*fade*(.92+random()*.16),i,row.key,main);
      }
      for(const key of row.under) for(const [inst,at,up,vel] of UNDER[key]){
        add(inst,start+at*bar,pitch(degree+up),bar,vel*fade,i,key,!SILENT.has(inst));
      }
      return {
        i,line:row.line,kind:row.kind,key:row.key,name:row.name,depth:row.depth,degree,start,end:start+bar,
        verse:verses.get(row.line),trail
      };
    });

    // 화음은 네 박마다 바뀌고 마지막에는 으뜸화음으로 돌아온다.
    const end=intro+steps.length*bar;
    const pads=[[0,mode==='major'?[0,7,14]:[0,7,15]]];
    for(let t=intro,n=0;t<end-.05;t+=4*beat,n++) pads.push([t,chords[n%4]]);
    pads.push([end,mode==='major'?[0,4,7,14]:[0,3,7,14]]);
    pads.forEach(([t,chord],i)=>{
      const next=pads[i+1]?.[0]??end+outro-1.4;
      for(const n of chord) add('pad',t,root-(n>12?12:0)+n,next-t,i?.5:.36);
      if(i) add('bass',t,root+chord[0]-(chord[0]>6?24:12),Math.min(3,next-t),.42);
    });
    [0,2,4,5,7,9].forEach((n,i)=>add('bell',end+i*beat*.5,pitch(n),3,.44-i*.045));
    events.sort((a,b)=>a.t-b.t);

    const heard=over?Math.max(...score.map(s=>s.line)):song.list.length;
    const poem=song.list.filter(r=>r.kind!=='close' && r.line<=heard).map(r=>({line:r.line,kind:r.kind,key:r.key,code:r.raw,verse:verses.get(r.line)}));
    return {
      name:p.name,seed,lead,mode,root,bpm,bar,intro,outro,end,duration:end+outro,steps:score,brackets,events,poem,
      lines:song.list.length, heard, partial:over,
      trimmed:brackets.some(b=>Number.isFinite(b.real) && b.real>b.played)
    };
  }

  // 엽서에 실을 만큼만 고른다. 같은 문장과 되풀이되는 문법을 먼저 덜어 내고 첫 행과 끝 행, 원문의 순서를 지킨다.
  function excerpt(poem,limit=8){
    const seen=new Set(), kinds={};
    const rows=poem.filter(r=>!seen.has(r.verse) && seen.add(r.verse))
      .map((r,i,all)=>({r,i,rank:i===0||i===all.length-1?0:(kinds[r.kind]=(kinds[r.kind]||0)+1)*10+(r.kind==='plain'||r.kind==='blank'?15:0)}));
    return [...rows].sort((a,b)=>a.rank-b.rank||a.i-b.i).slice(0,limit).sort((a,b)=>a.i-b.i).map(x=>x.r);
  }

  // 후렴 표시: 몇 번째인지와, 다 부르지 않는다면 원래 몇 번인지.
  function refrain(trail){
    const loop=trail[trail.length-1];
    if(!loop) return '';
    const {turn,played,real}=loop;
    if(real===Infinity) return '후렴 '+turn+' · 끝이 열려 있어요';
    if(real===null) return '후렴 '+turn+' · 몇 번 돌지는 실행할 때 정해져요';
    if(!real) return '0번 도는 후렴 · 악보에만 적어 둬요';
    return '후렴 '+turn+' / '+real+(real>played?' · '+played+'번까지만 연주해요':'');
  }

  return {compose,excerpt,refrain,parse,turns,INKS,MAX_STEPS};
});
