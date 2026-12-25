// 선택 사항. 학교 컴퓨터에 한 파일만 옮길 때 node tools/pack.mjs [출력 폴더]
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const source=fileURLToPath(new URL('../',import.meta.url));
const read=file=>readFileSync(resolve(source,file),'utf8');
const base64=file=>readFileSync(resolve(source,file)).toString('base64');
const target=resolve(process.argv[2]||resolve(source,'dist'));
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="([\w.-]+\.css)">/g,(_,file)=>{
    const css=read(file).replace(/url\(['"]?(fonts\/[\w.-]+\.woff2)['"]?\)/g,
      (_,font)=>'url("data:font/woff2;base64,'+base64(font)+'")');
    return '<style>\n'+css.replace(/<\/style/ig,'<\\/style')+'\n</style>';
  })
  .replace(/<script src="([\w.-]+\.js)"><\/script>/g,(_,file)=>
    '<script>\n'+read(file).replace(/<\/script/ig,'<\\/script')+'\n</script>')
  .replace(/href="(fonts\/OFL-Pretendard.txt)" target="_blank" rel="noopener"/,
    (_,file)=>'href="data:text/plain;charset=utf-8;base64,'+base64(file)+'" download="OFL-Pretendard.txt"');

if(/<(?:link|script)\b[^>]+\b(?:src|href)=["'](?!data:)/i.test(html) ||
   /url\(['"]?(?!['"?#]|data:)[\w./-]+\.(?:woff2|png|webp|svg)\b/i.test(html) ||
   !html.includes('download="OFL-Pretendard.txt"')){
  throw new Error('독립 파일에 포함되지 않은 자료가 있습니다.');
}
mkdirSync(target,{recursive:true});
const output=resolve(target,'Eau-de-Code.html');
writeFileSync(output,html,'utf8');
console.log(output, Buffer.byteLength(html), 'bytes');
