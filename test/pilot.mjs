/* pilot.mjs — 오 드 코드 파일럿 (verify와 역할이 다름: PASS/FAIL이 아니라 "읽을 맛" 검사)
 * `node test/pilot.mjs` — 두 언어의 실제 출력물을 전부 뽑아 사람(모델) 눈으로 통독할 것.
 * 사전(notes.js)·공식(engine.js)을 고치면 반드시 이 출력을 다시 읽어라 — 검산은 방향만 보고, 파일럿은 결을 본다. */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const EDC = require('../engine.js');
const NOTES = require('../notes.js');

const SAMPLES = {
  '① 전형적 수행평가(성적 평균)': `# 성적 평균 구하기
scores = [85, 90, 78]
total = 0
for s in scores:
    total = total + s
avg = total / len(scores)
print("평균:", avg)`,

  '② print 도배 초보 코드': `print("1")
print("2")
print("3")
print("4")
print("5")`,

  '③ 파이썬이 아닌 입력(일기)': `오늘은 정보 시간에 향수 사이트를 했다.
재밌었다.
내일은 뭐 하지.`,

  '④ 한 줄짜리': `print(1+1)`,

  '⑤ 주석만 한글로 잔뜩': `# 리스트를 만든다
# 반복하면서 더한다
# 결과를 출력한다
nums = [1, 2]
s = sum(nums)
print(s)`,

  '⑥ 빈 줄 많은 코드': `x = 1


y = 2


print(x + y)`,

  '⑦ 잘 짠 함수형 코드': `def load(path):
    """파일을 읽는다"""
    try:
        with open(path) as f:
            return f.read()
    except FileNotFoundError:
        return ""

def count_words(text):
    return len(text.split())

print(count_words(load("a.txt")))`,

  '⑨ 교과서 numpy 예제': `import numpy as np

scores = np.array([85, 90, 78, 92])
print("평균:", np.mean(scores))
print("표준편차:", np.std(scores))`,

  '⑩ 교과서 스택(괄호 검사)': `def check(text):
    stack = []
    for ch in text:
        if ch == "(":
            stack.append(ch)
        elif ch == ")":
            if len(stack) == 0:
                return False
            stack.pop()
    return len(stack) == 0

print(check("(3+(4*2))"))`,

  '⑧ 같은 과제 미세 변형(①에서 변수명만)': `# 성적 평균 구하기
score_list = [85, 90, 78]
hap = 0
for jumsu in score_list:
    hap = hap + jumsu
pyeong_gyun = hap / len(score_list)
print("평균:", pyeong_gyun)`,
};

const C_SAMPLES = {
  'C 첫인사': '#include <stdio.h>\nint main(void) {\n    // 첫 향기\n    puts("안녕, 봄!");\n    return 0;\n}',
  'C 재귀': 'int fact(int n) { return n <= 1 ? 1 : n * fact(n-1); }',
  'C 메모리': '#include <stdlib.h>\nint main(void) {\n    int *p = malloc(sizeof *p);\n    if (p == NULL) return 1;\n    free(p);\n    return 0;\n}',
  'C 무한 반복': 'while (1) { puts("hello"); }'
};
for (const [language, samples] of [['python',SAMPLES],['c',C_SAMPLES]]) {
 for (const [label, code] of Object.entries(samples)) {
  const p = EDC.compose(code, NOTES, language);
  console.log('\n━━ ' + label);
  if (p.empty) { console.log('  (빈 병)'); continue; }
  if (p.unscented) { console.log('  (무향) ' + p.name + ' — ' + p.review); continue; }
  console.log('  이름: ' + p.name);
  console.log('  평론: ' + p.review);
  console.log('  어코드: ' + p.accords.map(a => a.name + ' ' + a.score).join(' · '));
  console.log('  TOP:   ' + (p.pyramid.top.map(n => n.name + '(' + n.strength + ')').join(', ') || '—'));
  console.log('  HEART: ' + (p.pyramid.heart.map(n => n.name + '(' + n.strength + ')').join(', ') || '—'));
  console.log('  BASE:  ' + (p.pyramid.base.map(n => n.name + '(' + n.strength + ')').join(', ') || '—'));
  console.log('  지속력: ' + p.longevity.label + ' / 잔향: ' + p.sillage + ' / TPO: ' + p.tpo);
  if (p.imagine.length) console.log('  상상: ' + p.imagine.join(' | '));
 }
}
