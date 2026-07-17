/* verify.mjs — 오 드 코드 검산 (SPEC §6). `node test/verify.mjs` — 전부 PASS 아니면 배포 금지. */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const EDC = require('../engine.js');
const NOTES = require('../notes.js');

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

console.log('[톤 규칙 — 잔소리 금칙어 스캔 (SPEC §4)]');
{
  const dict = JSON.stringify(NOTES);
  const banned = /(하세요|하십시오|해라|해야 한다|나쁘|잘못|틀렸|금지|문제다|문제가 있|점수|등급|어야|아야 한)/;   // v1.4: '~어야' 당위 표현 우회 차단
  t('사전 전체에 금칙어 없음(당위 표현 포함)', !banned.test(dict), (dict.match(banned) || [])[0]);
}

console.log('─'.repeat(40));
if (fail) { console.log(`❌ ${fail}건 실패 / ${pass}건 통과 — 배포 금지`); process.exit(1); }
console.log(`✅ ${pass}건 전부 통과 — 조향 엔진 검산 완료`);
