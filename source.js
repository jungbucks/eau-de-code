/* 편집기, 전시용 원고, 인쇄물에서 같은 경계로 문자열을 읽고 같은 색을 입힌다. */
(function(root,factory){
  if(typeof module!=='undefined' && module.exports) module.exports=factory(require('./engine.js'));
  else root.SourceText=factory(root.EDC);
})(this,function(EDC){
  'use strict';

  const py=new Set('def return for in if else elif while class import from try except break continue global True False pass None as and or not async await with finally yield raise lambda del is nonlocal assert'.split(' '));
  const c=new Set('int float double char void long short unsigned signed const static struct enum typedef size_t bool return for if else while do switch case default break continue NULL EOF sizeof extern union'.split(' '));
  const words=/[\p{ID_Start}_]\p{ID_Continue}*|\d+(?:\.\d+)?/u;
  const patterns={
    c:new RegExp([EDC.cLiterals.source, /#[ \t]*\w+/.source,words.source].join('|'),'gu'),
    python:new RegExp([EDC.pythonLiterals.source,words.source].join('|'),'gu')
  };
  const escape=s=>s.replace(/[&<>]/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[x]));

  function *pieces(text,language){
    const isC=language==='c';
    const call=/\s*\(/y;
    let end=0;
    for(const match of text.matchAll(patterns[language])){
      const [word]=match;
      const start=match.index;
      let type='';
      if(word.startsWith(isC?'/':'#') || (!isC && /^[a-z]{0,2}(?:"""|''')/i.test(word))) type='comment';
      else if(/['"]/.test(word)) type='str';
      else if((isC?c:py).has(word) || word.startsWith('#')) type='key';
      else if(/^\d/.test(word)) type='builtin';
      else{
        call.lastIndex=start+word.length;
        if(!call.test(text)) continue;
        if((isC?/^(printf|fprintf|puts|fputs|putchar|fputc)$/:/^print$/).test(word)) type='output';
        else if(/^(range|input|int|scanf|malloc|free)$/.test(word)) type='builtin';
        else type='fn';
      }
      if(start>end) yield {type:'',text:text.slice(end,start)};
      yield {type,text:word};
      end=start+word.length;
    }
    if(end<text.length) yield {type:'',text:text.slice(end)};
  }

  function markup(parts){
    let html='';
    for(const part of parts){
      const s=escape(part.text);
      html+=part.type?'<span class="'+part.type+'">'+s+'</span>':s;
    }
    return html;
  }
  const highlight=(code,language)=>markup(pieces(code,language));

  function masked({type,text},options){
    const quotes=text.match(/^[a-z]{0,2}("""|'''|"|')/i);
    // 삼중 따옴표는 설명과 문자열을 겸한다. 어느 쪽을 가려도 내용은 남기지 않는다.
    if(!(type==='comment' && options.hideComments) && !(quotes && options.hideStrings)) return text;
    const dots=text.split('\n').map(()=>'…').join('\n');
    if(quotes) return quotes[0]+dots+quotes[1];
    if(text.startsWith('/*')) return '/* '+dots+' */';
    return (text[0]==='#'?'# ':'// ')+dots;
  }

  // 문서 전체에서 주석과 따옴표 경계를 찾은 다음 행을 고른다.
  // 중간 행부터 발췌해도 앞 행에서 시작한 주석의 내용이 드러나지 않는다.
  function project(code,language,options={}){
    const total=code.split('\n').length;
    const {first=1,last=total}=options;
    if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||first>last||last>total) return [];
    const lines=Array.from({length:last-first+1},(_,i)=>({num:first+i,parts:[],text:''}));
    let n=1;
    for(const token of pieces(code,language)){
      const chunks=masked(token,options).split('\n');
      for(let i=0;i<chunks.length;i++){
        if(i) n++;
        if(n>last) return lines;
        if(n<first || !chunks[i]) continue;
        const line=lines[n-first];
        let col=line.text.length;
        const text=chunks[i].replace(/[^\t]+|\t/g,run=>{
          const value=run==='\t'?' '.repeat(4-col%4):run;
          col+=value.length;
          return value;
        });
        line.parts.push({type:token.type,text,start:line.text.length});
        line.text+=text;
      }
    }
    return lines;
  }

  return {highlight,markup,project};
});
