/* verify.mjs — 오 드 코드 검산 (SPEC §6). `node test/verify.mjs` — 전부 PASS 아니면 배포 금지. */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const EDC = require('../engine.js');
const NOTES = require('../notes.js');
const Study = require('../study.js');
const Source = require('../source.js');
const Score = require('../score.js');

let pass = 0, fail = 0;
const t = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ FAIL ' + name + (extra ? ' — ' + extra : '')); }
};

const S_PRINT = 'print("a")\nprint("b")\nprint("c")\nx = 1';
const S_RECUR = 'def fib(n):\n    if n <= 2:\n        return 1\n    return fib(n-1) + fib(n-2)\nprint(fib(8))';
const S_GLOBAL = 'score = 0\ndef up():\n    global score\n    score += 1\nup()';
const S_NEST = 'for i in range(3):\n    for j in range(3):\n        if i == j:\n            if i > 0:\n                print(i)';
const S_COMMENT = '# 합계 구하기\n# 리스트를 준비한다\nnums = [1, 2, 3]\ntotal = sum(nums)  # 합계\nprint(total)';
const S_COMP = 'nums = [1,2,3,4]\nsq = [n*n for n in nums]\nev = [n for n in nums if n%2==0]';

console.log('[결정론]');
{
  const a = JSON.stringify(EDC.compose(S_RECUR, NOTES));
  const b = JSON.stringify(EDC.compose(S_RECUR, NOTES));
  t('같은 코드 = 같은 향수(JSON 일치)', a === b);
  t('다른 코드 = 다른 이름', EDC.compose(S_PRINT, NOTES).name !== EDC.compose(S_RECUR, NOTES).name);
}

console.log('[매핑 방향]');
{
  const p1 = EDC.compose(S_PRINT, NOTES);
  t('print 코드 → 시트러스 1위', p1.accords[0].key === 'citrus', p1.accords[0].key);
  const p2 = EDC.compose(S_RECUR, NOTES);
  t('재귀 코드 → 머스크 검출 + BASE 노트', p2.accords.some(a => a.key === 'musk') && p2.pyramid.base.some(n => n.key === 'musk'));
  const p3 = EDC.compose(S_GLOBAL, NOTES);
  t('global 코드 → 레더 검출', p3.accords.some(a => a.key === 'leather'));
  t('잔향 문구에 전역 변수 수 반영', p3.sillage.includes('1개'), p3.sillage);
  const p4 = EDC.compose(S_NEST, NOTES);
  t('4단 중첩 → 스파이시 상위권', p4.accords.findIndex(a => a.key === 'spicy') <= 2, JSON.stringify(p4.accords.map(a => a.key)));
  const p5 = EDC.compose(S_COMMENT, NOTES);
  t('주석 코드 → 플로럴 검출', p5.accords.some(a => a.key === 'floral'));
  const p6 = EDC.compose(S_COMP, NOTES);
  t('컴프리헨션 → 아쿠아틱 검출', p6.accords.some(a => a.key === 'aquatic'));
}

console.log('[형식·안전]');
{
  const all = [S_PRINT, S_RECUR, S_GLOBAL, S_NEST, S_COMMENT, S_COMP].map(s => EDC.compose(s, NOTES));
  t('어코드 전부 0~100', all.every(p => p.accords.every(a => a.score >= 0 && a.score <= 100)));
  t('이름 형식 …No.N', all.every(p => /No\.\d+$/.test(p.name)));
  t('평론·노트에 {n} 잔여 없음', all.every(p => !JSON.stringify(p).includes('{n}')));
  t('피라미드 층당 최대 3', all.every(p => ['top','heart','base'].every(l => p.pyramid[l].length <= 3)));
  t('빈 입력 → 빈 병(크래시 없음)', EDC.compose('', NOTES).empty === true && EDC.compose('   \n  ', NOTES).empty === true);
  t('조향사의 상상 최대 2개', all.every(p => p.imagine.length <= 2));
}

console.log('[v1.1 파일럿 회귀 — 유령 향·무향·허브·로테이션]');
{
  const p1 = EDC.compose(S_PRINT, NOTES);
  t('컴프리헨션 없으면 아쿠아틱 0 (유령 향 제거)', !p1.accords.some(a => a.key === 'aquatic'));
  const all = [S_PRINT, S_RECUR, S_GLOBAL, S_NEST, S_COMMENT, S_COMP].map(s => EDC.compose(s, NOTES));
  t('피라미드 노트 전부 n≥1 ("0개의 파도 소리" 방지)', all.every(p =>
    ['top','heart','base'].every(l => p.pyramid[l].every(nt => nt.n > 0))));
  const loopCode = 'total = 0\nfor s in [1,2,3]:\n    total = total + s\nprint(total)';
  const p2 = EDC.compose(loopCode, NOTES);
  t('for 루프 → 허브 검출 (제어문 무향 구멍 해소)', p2.accords.some(a => a.key === 'herbal'));
  const diary = '오늘은 정보 시간에 향수 사이트를 했다.\n재밌었다.\n내일은 뭐 하지.';
  const p3 = EDC.compose(diary, NOTES);
  t('비파이썬 텍스트 → 무향 처리(일기≠구르망)', p3.unscented === true && p3.name.includes('수수께끼'));
  const commentOnly = '# 리스트를 만든다\n# 더한다\nnums = [1, 2]\nprint(sum(nums))';
  const p4 = EDC.compose(commentOnly, NOTES);
  t('한글 주석은 구르망 아님(따옴표 안만)', !p4.accords.some(a => a.key === 'gourmand'));
  t('빈 층 문장 로테이션(코드마다 다를 수 있고 같은 코드는 고정)',
    JSON.stringify(EDC.compose(S_PRINT, NOTES).emptyText) === JSON.stringify(EDC.compose(S_PRINT, NOTES).emptyText));
}

console.log('[v1.2 — 라이브러리(알데하이드)·자료구조(인센스)·교실 명칭]');
{
  const npCode = 'import numpy as np\nimport pandas as pd\ndata = np.array([1, 2, 3])\nprint(np.mean(data))';
  const p1 = EDC.compose(npCode, NOTES);
  t('numpy/pandas → 알데하이드 상위', p1.accords.findIndex(a => a.key === 'aldehyde') <= 1, JSON.stringify(p1.accords.map(a => a.key)));
  const stackCode = 'stack = []\nstack.append(1)\nstack.append(2)\ntop = stack.pop()\nprint(top)';
  const p2 = EDC.compose(stackCode, NOTES);
  t('append/pop → 인센스 검출', p2.accords.some(a => a.key === 'incense'));
  const dict = JSON.stringify(NOTES);
  t('교실 명칭 = 컴퓨터실(정보실 아님)', dict.includes('컴퓨터실') && !dict.includes('정보실'));
}

console.log('[v1.3 코드 리뷰 반영 회귀]');
{
  const N2 = JSON.parse(JSON.stringify(NOTES));
  N2.ACCORDS.push({ key: 'mint', name: '민트', layer: 'top', color: '#0f0', noun: '민트', adjs: ['시원한'], sage: 'x', frags: ['a', 'b', 'c'] });
  let crashed = false, res = null;
  try { res = EDC.compose(S_PRINT, N2); } catch (e) { crashed = true; }
  t('notes.js 새 어코드 추가 → 크래시 없이 무향 무시', !crashed && res && !res.accords.some(a => a.key === 'mint'));

  const pj = EDC.compose('import json\nprint(1)', NOTES);
  const ald = pj.accords.find(a => a.key === 'aldehyde');
  t('import json(표준) → 알데하이드 은은(≤15)', !!ald && ald.score <= 15, ald && String(ald.score));

  const pn = EDC.compose('data = np.array([1,2])\nprint(np.mean(data))', NOTES);
  t('import 없는 np. 호출 → 알데하이드 생존(n>0)', pn.accords.some(a => a.key === 'aldehyde'));

  const pd = EDC.compose('def f():\n    """평균을 구하는\n    함수다"""\n    return 1\nprint(f())', NOTES);
  t('여러 줄 docstring 한글 → 구르망 검출', pd.accords.some(a => a.key === 'gourmand'));

  const ps = EDC.compose('print("np.array는 배열을 만든다")\nprint("설명 중")', NOTES);
  t('문자열 안 np. → 알데하이드 미검출', !ps.accords.some(a => a.key === 'aldehyde'));
}

console.log('[v1.4 — 2군 반영 회귀]');
{
  const p1 = EDC.compose(S_PRINT, NOTES);
  t('실행형 코드 지속력 ≥1단(최하단 몰림 해소)', p1.longevity.level >= 1, String(p1.longevity.level));
  const all = [S_PRINT, S_RECUR, S_GLOBAL, S_NEST, S_COMMENT, S_COMP].map(s => EDC.compose(s, NOTES));
  t('조향사의 상상 최대 1개(시드 절반만)', all.every(p => p.imagine.length <= 1));
  t('TPO 풀에서 새벽 제거(스모키 전용)', !NOTES.TPO.includes('새벽의 몰입 코딩'));
  const smoky = EDC.compose('while True:\n    print("불꽃")', NOTES);
  t('스모키 코드 → TPO 새벽의 몰입 코딩', smoky.tpo === '새벽의 몰입 코딩');
}

console.log('[C 조향]');
{
  const c = code => EDC.compose(code, NOTES, 'c');
  const hello = '#include <stdio.h>\nint main(void) {\n    puts("안녕"); printf("!");\n    return 0;\n}';
  const p = c(hello);
  t('언어 생략 시 기존 Python 결과 유지', JSON.stringify(EDC.compose(S_RECUR, NOTES)) === JSON.stringify(EDC.compose(S_RECUR, NOTES, 'python')));
  t('C 결정론', JSON.stringify(p) === JSON.stringify(c(hello)));
  t('puts와 printf, #include, 한글 문자열', p.accords[0].key==='citrus' && p.features.prints===2 && p.features.imports===1 && !p.features.comments && p.features.korean===1);
  const tricky = c('/* printf("한글");\nwhile (1) {} */\nputs("/* \\" // free(x);"); // if (x)\nchar ch = \'}\';');
  t('C 주석·리터럴 속 가짜 코드 제외', tricky.features.comments===3 && tricky.features.prints===1 && !tricky.features.whiles && !tricky.features.korean && !tricky.features.dsOps && !tricky.features.ifs);
  const rec = c('int f(int n)\n{\n  if(n) { return n*f(n-1); }\n  return 1;\n}\nint main(void){ return f(3); }');
  t('함수 정의와 재귀를 구분', rec.features.defs===2 && rec.features.recursions===1 && rec.pyramid.base[0].key==='musk');
  t('다른 함수에서의 호출은 재귀 제외', c('int f(void){return 1;} int g(void){return f();}').features.recursions===0);
  t('중첩은 들여쓰기 대신 중괄호 기준', rec.features.maxIndent===2 && rec.accords.some(a=>a.key==='spicy'));
  const mem = c('#include <stdlib.h>\nint total;\nint main(void) { int *ptr = malloc(16); if (ptr == NULL) return 1; free(ptr); return total ? 1 : 0; }');
  t('지역·전역 변수 및 할당·해제 구분', mem.features.globals===1 && mem.features.dsOps===2 && mem.features.assigns===2);
  t('NULL 검사, 메모리, 조건 연산자, 전역 변수', ['amber','incense','aquatic','leather'].every(key=>mem.accords.some(a=>a.key===key)));
  t('무한 반복문 두 형태', c('for (;;) {} while (1) {}').features.whileTrue===2);
  t('C 무향·빈 입력', c('일기').unscented && c('  \n').empty);
  t('C 평론·해설에 Python 전용 어휘와 미치환 토큰 없음', [p,rec,mem,tricky,c('일기'),c('while (1) {}')].every(x=>
    !/파이썬|f-string|numpy|\bdef\b|try\b|except|global\b|append|컴프리헨션|while True|\{n\}/.test(JSON.stringify([x.review,x.pyramid,x.imagine]))));
}

console.log('[향이 난 코드 줄]');
{
  const py = EDC.analyze('# print(2)\ndef hello(name):\n    print(f"안녕, {name}!")\n\nhello("봄")');
  t('주석·출력·빈 줄·문자열 위치 구분', py.prints===1 && String(py.evidence.floral)==='1' &&
    String(py.evidence.citrus)==='3' && String(py.evidence.powdery)==='4' && String(py.evidence.gourmand)==='3,5');
  const quote = EDC.analyze('name = "print(1) #"\n# "솜사탕"\nprint(name)');
  t('문자열과 주석 안의 가짜 신호 제외', !quote.korean && String(quote.evidence.citrus)==='3' && String(quote.evidence.floral)==='2');
  const c = EDC.analyze('#include <stdio.h>\n/* 첫 줄\nprintf("x"); */\nint main(void) {\n\n puts("안녕");\n return 0;\n}','c');
  t('C 여러 줄 주석 뒤에도 원문 행 번호 보존', String(c.evidence.floral)==='2,3' && String(c.evidence.woody)==='4,7' &&
    String(c.evidence.citrus)==='6' && String(c.evidence.powdery)==='5' && String(c.evidence.aldehyde)==='1');
  const hanoi = EDC.analyze('def hanoi(n):\n    if n:\n        hanoi(n-1)\n        return hanoi(n-1)\n\nhanoi(3)');
  t('자기 호출 두 줄은 재귀 함수 하나, 본문 밖 호출 제외', hanoi.recursions===1 && String(hanoi.evidence.musk)==='3,4');
  const korean = EDC.analyze('def 카운트(횟수):\n  if 횟수:\n    카운트(횟수 - 1)\n시작값 = 3\n카운트(시작값)');
  t('한글 함수·변수와 return 없는 재귀', korean.defs===1 && korean.recursions===1 && String(korean.evidence.green)==='4' &&
    String(korean.evidence.musk)==='3');
  const nested = EDC.analyze('def f():\n    # f()\n    print("f()")\n    obj.f()\n    def g():\n        return f()\n    return g()');
  t('주석·문자열·메서드·중첩 함수 속 호출은 자기 호출이 아님', !nested.recursions && !nested.evidence.musk);
  const count = EDC.analyze('print(1); print(2)  # print(3)\n확인print(3)');
  t('한 줄의 출력 두 번과 한글 이름 속 print 구별', count.prints===2 && String(count.evidence.citrus)==='1');
  const koreanC = EDC.analyze('int 합계(int 수) {\n  return 수 ? 수 + 합계(수-1) : 0;\n}\nint 총점 = 0;', 'c');
  t('C 한글 함수·자기 호출·변수 위치', koreanC.defs===1 && String(koreanC.evidence.musk)==='2' && String(koreanC.evidence.green)==='4');
}

console.log('[두 향 비교와 한 줄 실험]');
{
  const remember=Study.notebook();
  const make=(code,language='python')=>EDC.compose(code,NOTES,language);
  const a=make('first_secret=1\nprint(first_secret)');
  const b=make('# 봄\nfirst_secret=1\nprint(first_secret)');
  const first=remember(a,'python'), next=remember(b,'python');
  t('이전 향은 언어별로 분리',!first.prior && next.prior.seed===a.seed && !remember(make('puts("Hi");','c'),'c').prior);
  t('반복 조향과 빈 병은 직전의 다른 향을 보존',!remember(make(''),'python') && remember(b,'python').prior.seed===a.seed);
  t('비교용 표본은 코드와 변수명을 저장하지 않음',!JSON.stringify(next).includes('first_secret') && !('features' in next.current));
  const diff=Study.differences(first.current,next.current);
  t('주석 한 줄에 플로럴이 피고, 거꾸로 보면 사라짐',diff[0].key==='floral' && diff[0].from===0 && diff[0].to===1 &&
      diff[0].kind==='new' && Study.differences(next.current,first.current)[0].kind==='gone');
  t('같은 향의 비교는 비어 있음', !Study.differences(next.current,next.current).length);
  t('모든 향에 코드 근거 이름이 있음',NOTES.ACCORDS.every(a=>NOTES.SIGNALS[a.key]));
  for(const [lang,base] of [['python','print(1)\n'],['c','#include <stdio.h>\nint main(void) {\n    return 0;\n}']]){
    for(const key of ['floral','citrus','powdery']){
      const trial=Study.trial(base,lang,key);
      const left=EDC.analyze(base,lang), right=EDC.analyze(trial.code,lang);
      t(lang+' '+key+' 한 줄만 추가하고 되돌릴 수 있음',trial.editable && right.lines===left.lines+1 &&
        (right.evidence[key]?.length||0)===(left.evidence[key]?.length||0)+1 &&
        trial.code.slice(0,trial.at)+trial.code.slice(trial.at+trial.addition.length)===base);
    }
  }
  t('main이 없는 C 조각의 출력 실험은 시향 전용', !Study.trial('int n = 1;','c','citrus').editable);
  const scent=code=>Study.sample(make(code));
  const dilute=Study.differences(scent('# 향\nprint(1)\npass'),scent('# 향\nprint(1)\npass\nprint(2)'));
  t('같은 주석 한 줄의 비중이 줄면 설명에도 표시',dilute.some(d=>d.key==='floral' && d.ratio===-1 && d.kind==='lighter'));
  const doubled=Study.differences(scent('print(1)'),scent('print(1); print(2)'));
  t('출력이 한 줄에 두 곳이면 행 수와 횟수를 구별',doubled.some(d=>d.key==='citrus' && d.unit==='곳' && d.to===2 && d.kind==='steady'));
}

console.log('[편집기와 전시 원고]');
{
  const py='"""개인\n비공개\n설명"""\n\tprint("비공개 # 문자열") # 비공개\n이름print(42)';
  const c='#include <stdio.h>\n/* 나의\n비공개\n기록 */ printf("비공개 // 말"); // 같이 숨김';
  const omit={hideComments:true,hideStrings:true};
  const text=lines=>lines.map(l=>l.text).join('\n');
  const rows=Source.project(py,'python',{...omit,first:2,last:4});
  t('전시 원고는 가려진 문자열을 따로 보관하지 않음',!JSON.stringify(rows).includes('비공개') &&
      !JSON.stringify(rows).includes('개인') && rows[0].num===2 && rows[2].num===4 && rows.length===3);
  t('주석과 문자열을 가려도 들여쓰기와 출력은 남음',rows[2].text==='    print("…") # …' &&
      rows[2].parts.find(p=>p.type==='output').start===4);
  const block=Source.project(c,'c',{...omit,first:3});
  t('C 블록 주석 중간부터 발췌',text(block)==='…\n… */ printf("…"); // …' && block[0].num===3);
  t('C 전처리문은 주석과 구분',text(Source.project(c,'c',{hideComments:true})).startsWith('#include <stdio.h>\n/* …'));
  t('따옴표 속 #과 //는 주석으로 가리지 않음',text(Source.project(py,'python',{hideComments:true})).includes('비공개 # 문자열') &&
      text(Source.project(c,'c',{hideComments:true})).includes('비공개 // 말'));
  const continued='print("비공개\\\n다음 줄") # 말\nprint("끝을 쓰는 중\\';
  t('백슬래시로 잇거나 쓰는 중인 문자열도 가림', text(Source.project(continued,'python',omit))==='print("…\n…") # …\nprint("…"');
  t('C의 여러 줄 한 줄 주석과 문자 가리기', text(Source.project("// 비공개\\\n다음 줄\nchar a='a';",'c',omit))==="// …\n…\nchar a='…';");
  t('잘못된 범위에서 원문으로 돌아가지 않음', !Source.project(c,'c',{first:4,last:3}).length &&
      !Source.project(c,'c',{last:99}).length && !Source.project(py,'python',{first:0}).length);
  t('전체 원고의 빈 행, 번호, 원문 유지',text(Source.project(c+'\n','c'))===c+'\n' &&
      Source.project(py,'python').length===5);
  t('마크업 그대로 보여 주기', Source.highlight('print("<img> &")','python').includes('&lt;img&gt; &amp;'));
  t('한글 이름의 일부인 출력과 실제 호출을 구분', (Source.highlight(py,'python').match(/class="output"/g)||[]).length===1 &&
      EDC.analyze('한글printf(1); printf("한글");','c').prints===1);
}

console.log('[시향지]');
{
  const classOnly=EDC.compose('class 향수:\n    pass',NOTES);
  t('클래스 정의만 있어도 우디와 원문이 연결됨', classOnly.accords?.[0].key==='woody' && String(classOnly.features.evidence.woody)==='1');
  const petals=EDC.compose('"""봄\n꽃\n향기"""\nprint("봄🌷")',NOTES);
  t('설명문과 문자열 속 한글·이모지의 근거 행은 중복 없이 표시',
    ['floral','gourmand'].every(key=>petals.accords.find(a=>a.key===key).n===petals.features.evidence[key].length));
  t('f-string 없는 출력의 평론과 실제 코드 일치', Array.from({length:12},(_,n)=>EDC.compose('print('+n+')',NOTES)).every(p=>!p.review.includes('f-string')));
  t('조건문만 있어도 반복문을 썼다고 단정하지 않음', Array.from({length:12},(_,n)=>EDC.compose('if '+n+':\n    pass',NOTES)).every(p=>!/반복문|for와/.test(p.review)));
  const texts = [...NOTES.ACCORDS.map(a=>NOTES.IMPRESSIONS[a.key]), NOTES.IMPRESSIONS.unscented];
  t('15종과 무향에 각각 다른 한 줄 시향평', texts.length===16 && new Set(texts).size===texts.length &&
    texts.every(text=>text && !text.includes('\n')));
  const p=EDC.compose(S_RECUR, NOTES);
  t('주요 어코드와 향 피라미드의 세기 표현 일치', Object.values(p.pyramid).flat().every(n=>
    ['진하게','또렷하게','은은하게'].includes(n.strength) && n.strength===p.accords.find(a=>a.key===n.key).strength));
}

console.log('[문향 — 코드를 악보와 시로 (SPEC §8)]');
{
  const song = (code, lang = 'python') => Score.compose(code, NOTES, lang);
  const lines = s => s.steps.map(x => x.line).join();
  const kinds = s => s.steps.map(x => x.kind).join();
  t('같은 코드 = 같은 악보와 시', JSON.stringify(song(S_RECUR)) === JSON.stringify(song(S_RECUR)));
  t('빈 코드는 연주하지 않고 무향은 연주', song('  \n') === null && song('오늘은 비가 왔다').steps.length === 1);
  t('range(3) 몸통은 세 번', lines(song('for i in range(3):\n    print(i)\nprint("끝")')) === '1,2,2,2,3');
  t('range(시작, 끝, 간격)과 목록의 횟수', Score.turns('for i in range(2, 9, 3):') === 3 && Score.turns('for i in range(5, 0, -2):') === 3 && Score.turns('for c in [1, 2]:') === 2);
  t('실행해야 아는 횟수는 모름', Score.turns('for i in range(n):') === null && Score.turns('for x in names:') === null);
  t('C for문의 횟수', Score.turns('for (int i = 0; i <= 4; i += 2) {', 'c') === 3 && Score.turns('for (i = 3; i > 0; i--)', 'c') === 3 && Score.turns('for (int i = 0; i < n; i++)', 'c') === null);
  const hundred = song('for i in range(100):\n    print(i)');
  t('후렴은 네 번까지, 원래 횟수를 알림', hundred.steps.length === 5 && hundred.trimmed && Score.refrain(hundred.steps[4].trail) === '후렴 4 / 100 · 4번까지만 연주해요');
  t('range(0)은 0번이라고 알림', Score.refrain(song('for i in range(0):\n    print(i)').steps[1].trail).startsWith('0번'));
  t('C 중괄호 몸통만 되풀이', lines(song('for (int i = 0; i < 2; i++) {\n    puts("a");\n}\nputs("b");', 'c')) === '1,2,2,3,4');
  t('C 중괄호 없는 몸통', lines(song('for (int i = 0; i < 2; i++)\n    puts("a");\nputs("b");', 'c')) === '1,2,2,3');
  t('중첩 반복은 안팎으로 되풀이', lines(song('for i in range(2):\n    for j in range(2):\n        print(j)')) === '1,2,3,3,2,3,3');
  t('문자열과 주석 속 반복문은 후렴이 아님', lines(song('# for i in range(3):\n#     x\ns = "for i in range(3):"\nprint(s)')) === '1,2,3,4');
  t('빈 줄은 쉼표: 소리 나는 음 없음', (s => s.events.filter(e => e.step === 1 && e.main).length === 0 && s.steps[1].kind === 'blank')(song('x = 1\n\nprint(x)')));
  const echo = song(S_RECUR).events.filter(e => e.step === 3 && e.key === 'musk').map(e => e.vel);
  t('재귀는 점점 작아지는 메아리', echo.length === 4 && echo.every((v, i) => !i || v < echo[i - 1]), echo.join());
  const stairs = song(S_NEST).steps.slice(0, 5).map(x => x.degree);
  t('들여쓰기가 깊을수록 높은 음', stairs.every((d, i) => !i || d > stairs[i - 1]), stairs.join());
  t('공백 두 칸 들여쓰기도 한 단', song('if x:\n  print(x)').steps[1].depth === 1);
  t('C의 한 줄 if와 return 0', kinds(song('int main(void) {\n    if (x) return 1;\n    return 0;\n}', 'c')) === 'main,if,farewell,close');
  t('갱신과 첫 대입 구분', kinds(song('n = 1\nn = n + 1\nn += 1\nm = n')) === 'assign,update,update,assign');
  t('이름이 시에 들어감', song('def hello():\n    pass').poem[0].verse.startsWith('hello'));
  const dollar = song('def f():\n    pass\nlong_name = 1');
  t('치환 자리 잔여 없음', dollar.poem.every(r => !/[{}]/.test(r.verse)));
  const long = song(Array.from({ length: 200 }, (_, i) => 'print(' + i + ')').join('\n'));
  t('긴 코드는 72마디까지, 들은 행만 시로', long.steps.length === Score.MAX_STEPS && long.partial && long.poem.length === long.heard && long.heard === 72);
  t('엽서의 시는 원문 순서와 첫 행·끝 행 유지', (() => { const s = song(S_NEST + '\n# 끝'); const e = Score.excerpt(s.poem, 4).map(r => r.line); return e[0] === 1 && e.at(-1) === 6 && e.every((n, i) => !i || n > e[i - 1]); })());
  const all = [S_PRINT, S_RECUR, S_GLOBAL, S_NEST, S_COMMENT, S_COMP].map(c => song(c));
  t('모든 음이 노래 안에 있고 음높이가 악기 범위', all.every(s => s.events.every(e => e.t >= 0 && e.t < s.duration && e.midi >= 24 && e.midi <= 108 && e.vel > 0 && e.vel <= 1.2)));
  t('노래 길이 90초 이내', [...all, long, hundred].every(s => s.duration < 90));
  t('시 사전: 문장마다 마침표, 항목 안 중복 없음', Object.values(NOTES.VERSES).every(v => v.length && new Set(v).size === v.length && v.every(x => x.endsWith('.'))));
  t('모든 물감 색이 정해져 있음', NOTES.ACCORDS.every(a => /^#[0-9A-F]{6}$/i.test(Score.INKS[a.key])));
  for (const [lang, rounds] of Object.entries(NOTES.BLIND)) {
    const shape = c => { const s = song(c, lang); return s.steps.map(x => x.key + x.depth).join() + s.brackets.length; };
    t('블라인드 시향 ' + lang + ' ' + rounds.length + '문항: 세 보기의 악보가 모두 다름', rounds.length === 5 && rounds.every(r => new Set(r.codes.map(shape)).size === 3));
    const first = rounds.map(r => song(r.codes[0], lang));
    t('블라인드 시향 ' + lang + ' 해설이 악보와 일치', first[0].brackets.length === 3 && first[1].steps[1].kind === 'blank' &&
      first[2].steps.map(x => x.depth).join() === '0,1,2,3' && first[3].steps.some(x => x.kind === 'recursion') && first[4].steps.at(-1).kind === 'comment');
  }
}

console.log('[톤 규칙 — 잔소리 금칙어 스캔 (SPEC §4)]');
{
  const dict = JSON.stringify(NOTES);
  const banned = /(하세요|하십시오|해라|해야 한다|나쁘|잘못|틀렸|금지|문제다|문제가 있|점수|등급|어야|아야 한)/;   // v1.4: '~어야' 당위 표현 우회 차단
  t('사전 전체에 금칙어 없음(당위 표현 포함)', !banned.test(dict), (dict.match(banned) || [])[0]);
}

console.log('─'.repeat(40));
if (fail) { console.log(`❌ ${fail}건 실패 / ${pass}건 통과 — 배포 금지`); process.exit(1); }
console.log(`✅ ${pass}건 전부 통과 — 조향 엔진 검산 완료`);
