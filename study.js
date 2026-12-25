/* 비교에 필요한 향과 행 수만 남긴다. 직전 작품의 원문이나 식별자는 보관하지 않는다. */
(function(root,factory){
  if(typeof module!=='undefined' && module.exports) module.exports=factory(require('./engine.js'));
  else root.ScentStudy=factory(root.EDC);
})(this,function(EDC){
  'use strict';

  function sample(p){
    return {
      name:p.name, seed:p.seed, bottle:p.bottle, total:p.features?.lines, nonEmpty:p.features?.nonEmpty,
      flowers:p.features && p.features.comments+2*p.features.docstrings, formats:p.features?.fstr,
      accords:(p.accords||[]).map(a=>({...a, lines:p.features.evidence[a.key]?.length||0}))
    };
  }

  // 같은 코드를 여러 번 조향해도 직전의 다른 병은 남는다. Python과 C를 섞지 않는다.
  function notebook(){
    const history=new Map();
    return function remember(p,language){
      if(p.empty) return null;
      const recent=history.get(language);
      if(recent?.current.seed===p.seed) return recent;
      const entry={current:sample(p), prior:recent?.current};
      history.set(language,entry);
      return entry;
    };
  }

  function differences(left,right,priority){
    const before=new Map(left.accords.map(a=>[a.key,a]));
    const after=new Map(right.accords.map(a=>[a.key,a]));
    const keys=new Set([...after.keys(),...before.keys()]);
    const changes=[];
    for(const key of keys){
      const a=before.get(key), b=after.get(key);
      const calls=key==='citrus' && (a?.n!==a?.lines || b?.n!==b?.lines);
      const unit=calls?'곳':key==='powdery'?'개':'줄';
      const from=(calls?a?.n:a?.lines)||0, to=(calls?b?.n:b?.lines)||0;
      const delta=(b?.score||0)-(a?.score||0);
      if(!delta && from===to) continue;
      const kind=!a?'new':!b?'gone':delta>0?'deeper':delta<0?'lighter':'steady';
      const weight=key===priority?4:!a||!b?3:from!==to?2:1;
      const denominator=key==='powdery'?'total':'nonEmpty';
      const fixed=key==='powdery'||key==='floral' && left.flowers===right.flowers ||
        key==='citrus' && left.formats===right.formats;
      const ratio=from===to && fixed?Math.sign(left[denominator]-right[denominator]):0;
      changes.push({key,from,to,unit,kind,weight,ratio,name:(b||a).name,color:(b||a).color});
    }
    return changes.sort((a,b)=>b.weight-a.weight);
  }

  // 후보는 직접 선택할 때만 편집기에 넣는다. 원문과 줄바꿈을 그대로 둔다.
  function trial(code,language,key){
    const isC=language==='c';
    const inserted=key==='floral'?(isC?'//':'#')+' 창가에 봄이 왔다':
      key==='citrus'?(isC?'printf("Hi!");':'print("Hi!")'):'';
    let at=code.length;
    let prefix='\n', suffix='', indent='';
    let editable=true;
    if(isC && key==='citrus'){
      const clean=code.replace(EDC.cLiterals,s=>s.replace(/[^\n]/g,' '));
      const main=/\bmain\s*\([^;{}]*\)\s*\{/.exec(clean);
      // 한 줄짜리 main, 헤더가 없는 조각 등은 별도 출력문을 가정해 시향만 한다.
      if(main && /^\s*#\s*include\s*<stdio\.h>/m.test(clean)){
        const brace=main.index+main[0].length;
        const end=code.indexOf('\n',brace);
        if(end!==-1 && /^\s*(?:\/\/.*)?$/.test(code.slice(brace,end))){
          at=end;
          indent=code.slice(end+1).match(/^[ \t]+/)?.[0]||'    ';
        }else editable=false;
      }else editable=false;
    }
    if(at===code.length && code.endsWith('\n') && key!=='powdery'){
      prefix='';
      suffix='\n';
    }
    const addition=prefix+indent+inserted+suffix;
    return {key,inserted,editable,at,addition,code:code.slice(0,at)+addition+code.slice(at)};
  }

  return {sample,notebook,differences,trial};
});
