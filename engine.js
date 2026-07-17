/* 오 드 코드 — 분석·조향 엔진 (순수 함수, DOM 없음 — Node 검산 가능한 UMD)
 * analyze(code) → 특징 / compose(code, NOTES) → 향수 객체. 같은 코드 = 같은 결과(해시 시드).
 * 매핑 표의 원본은 SPEC §2 — 공식 변경 시 SPEC과 verify를 함께 갱신할 것.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.EDC = factory();
})(this, function () {
  'use strict';

  const clamp = v => Math.max(0, Math.min(100, Math.round(v)));

  function hash(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  }

  /* ---------- 분석 (줄 단위 휴리스틱 — 파서 아님, SPEC §2) ---------- */
  function analyze(code) {
    const lines = String(code || '').replace(/\r\n/g, '\n').split('\n');
    const f = {
      lines: lines.length, nonEmpty: 0, blank: 0, comments: 0, docstrings: 0,
      prints: 0, fstr: 0, defs: 0, defNames: [], classes: 0, returns: 0,
      fors: 0, whiles: 0, whileTrue: 0, ifs: 0, comprehensions: 0,
      tryex: 0, globals: 0, danger: 0, imports: 0, inputs: 0, lambdas: 0,
      assigns: 0, shortAssigns: 0, maxIndent: 0, korean: 0, emoji: 0,
      avgLineLen: 0, recursions: 0,
      libImports: 0, libCalls: 0, dsOps: 0,   // v1.2: 라이브러리(알데하이드)·자료구조 조작(인센스)
    };
    // 리뷰 반영(v1.3): csv·json은 표준 모듈 — 고가중 LIBS에서 제외(표준 모듈 경로의 은은한 가중만 받는다)
    const LIBS = /\b(numpy|pandas|matplotlib|seaborn|sklearn|scipy|requests|pygame|turtle|tkinter)\b/;
    let inDoc = false;   // 리뷰 반영(v1.3): 여러 줄 docstring 블록 추적
    let lenSum = 0;
    for (const raw of lines) {
      const line = raw.replace(/\t/g, '    ');
      if (!line.trim()) { f.blank++; continue; }
      f.nonEmpty++; lenSum += line.trim().length;
      const indent = Math.floor((line.match(/^ */)[0].length) / 4);
      if (indent > f.maxIndent) f.maxIndent = indent;
      if (/^\s*#/.test(line)) f.comments++;
      else if (/#/.test(line.replace(/(["'])(?:\\.|(?!\1).)*\1/g, ''))) f.comments++; // 문자열 밖 # 만
      if (/"""|'''/.test(line)) f.docstrings++;
      if (/\bprint\s*\(/.test(line)) f.prints++;
      if (/f["']/.test(line)) f.fstr++;
      const def = line.match(/^\s*def\s+([A-Za-z_]\w*)/);
      if (def) { f.defs++; f.defNames.push(def[1]); }
      if (/^\s*class\s+/.test(line)) f.classes++;
      if (/^\s*return\b/.test(line)) f.returns++;
      if (/^\s*for\s/.test(line)) f.fors++;
      if (/^\s*while\s/.test(line)) f.whiles++;
      if (/while\s+True\b/.test(line)) f.whileTrue++;
      if (/^\s*(if|elif)\s|^\s*else\s*:/.test(line)) f.ifs++;
      if (/\[[^\[\]]*\sfor\s[^\[\]]*\]/.test(line) && !/^\s*for\s/.test(line)) f.comprehensions++;
      if (/^\s*(try\s*:|except\b)/.test(line)) f.tryex++;
      if (/^\s*global\s/.test(line)) f.globals++;
      if (/\beval\s*\(|\bexec\s*\(/.test(line)) f.danger++;
      if (/^\s*(import|from)\s/.test(line)) { f.imports++; if (LIBS.test(line)) f.libImports++; }
      // 리뷰 반영(v1.3): 라이브러리·자료구조 검출은 문자열·주석을 벗겨낸 코드 부분에서만 (print("np.array 설명") 오검출 방지)
      const codeOnly = line.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '""').replace(/#.*$/, '');
      if (/\b(np|pd|plt|sns)\s*\./.test(codeOnly)) f.libCalls++;
      if (/\.(append|pop|insert|popleft|appendleft|enqueue|dequeue)\s*\(|\bdeque\s*\(/.test(codeOnly)) f.dsOps++;
      if (/\binput\s*\(/.test(line)) f.inputs++;
      if (/\blambda\b/.test(line)) f.lambdas++;
      const asg = line.match(/^\s*([A-Za-z_]\w*)\s*=[^=]/);
      if (asg) { f.assigns++; if (asg[1].length === 1) f.shortAssigns++; }
      // v1.1: 구르망은 "따옴표 안" 한글·이모지만 — 주석·일기가 구르망으로 오검출되던 것 수정
      // 리뷰 반영(v1.3): 여러 줄 docstring 블록 내부 줄도 문자열로 취급(교과서식 """설명""" 한글 검출)
      const triples = (line.match(/"""|'''/g) || []).length;
      const inStringy = inDoc || triples > 0;
      const strs = line.match(/(["'])(?:\\.|(?!\1).)*\1/g) || [];
      if (inStringy ? /[가-힣]/.test(line) : strs.some(s => /[가-힣]/.test(s))) f.korean++;
      if (inStringy ? /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(line) : strs.some(s => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(s))) f.emoji++;
      if (triples % 2 === 1) inDoc = !inDoc;
    }
    f.avgLineLen = f.nonEmpty ? lenSum / f.nonEmpty : 0;
    // 재귀: def 이름이 (자신의 정의 줄 밖에서) 호출 형태로 재등장하면 재귀로 간주(근사)
    for (const name of f.defNames) {
      const re = new RegExp('\\b' + name + '\\s*\\(', 'g');
      const defRe = new RegExp('^\\s*def\\s+' + name + '\\b');
      let calls = 0;
      for (const l of lines) { if (!defRe.test(l) && re.test(l)) calls++; re.lastIndex = 0; }
      // 함수 본문 안에서 자기 이름 호출 여부까지는 근사 — 정의 이후 호출이 있고 return에 자기 이름이 있으면 강한 신호
      if (calls > 0 && lines.some(l => new RegExp('return\\b.*\\b' + name + '\\s*\\(').test(l))) f.recursions++;
    }
    const blankRatio = f.lines ? f.blank / f.lines : 0;
    f.blankPct = Math.round(blankRatio * 100);
    return f;
  }

  /* ---------- 어코드 점수 (SPEC §2 공식 — 연속값 0~100) ---------- */
  function scoreAccords(f) {
    const per = f.nonEmpty || 1;
    const nameRatio = f.assigns ? 1 - f.shortAssigns / f.assigns : 0;
    return {
      citrus:   { score: clamp((f.prints / per) * 260 + f.fstr * 8), n: f.prints },
      // v1.1: 이름 비율 0이면 그린 0 (n=0인데 향이 나던 것 수정)
      green:    { score: (f.assigns && nameRatio > 0) ? clamp(nameRatio * 85 + (f.assigns >= 3 ? 15 : 5)) : 0, n: f.assigns - f.shortAssigns },
      floral:   { score: clamp(((f.comments + f.docstrings * 2) / per) * 300), n: f.comments + f.docstrings },
      gourmand: { score: clamp(f.korean * 22 + f.emoji * 30), n: f.korean + f.emoji },
      // v1.2: 알데하이드 — 라이브러리는 "미리 조향된 합성 원료"(numpy·pandas 등은 진하게, 표준 모듈은 은은하게)
      // 리뷰 반영(v1.3): n = "라이브러리의 손길"(import+호출) — import 없는 np. 호출 조각도 향이 소멸하지 않도록
      aldehyde: { score: clamp(f.libImports * 38 + f.libCalls * 8 + (f.imports - f.libImports) * 12), n: f.imports + f.libCalls },
      woody:    { score: clamp(f.defs * 22 + f.classes * 28 + f.returns * 5), n: f.defs },
      spicy:    { score: clamp(Math.max(0, f.maxIndent - 1) * 26), n: f.maxIndent },
      // v1.1: 허브 신설 — 제어문(반복·조건)의 향. 파일럿에서 for/if가 무향이던 설계 구멍 해소
      herbal:   { score: clamp((f.fors + f.whiles) * 24 + f.ifs * 10), n: f.fors + f.whiles + f.ifs },
      // v1.2: 인센스 — 스택·큐 등 자료구조 조작(append/pop/deque). 교과서 자료구조 단원의 향
      incense:  { score: clamp(f.dsOps * 22), n: f.dsOps },
      // v1.1: 아쿠아틱은 컴프리헨션이 실재할 때만 — "짧은 줄" 보너스가 유령 향을 만들던 것 수정
      aquatic:  { score: f.comprehensions ? clamp(f.comprehensions * 30 + (f.avgLineLen <= 24 ? 12 : 0)) : 0, n: f.comprehensions },
      powdery:  { score: clamp(f.blankPct * 2.4), n: f.blankPct },
      musk:     { score: f.recursions ? clamp(62 + f.recursions * 12) : 0, n: f.recursions },
      leather:  { score: clamp(f.globals * 34), n: f.globals },
      amber:    { score: clamp(f.tryex * 26), n: Math.ceil(f.tryex / 2) || f.tryex },
      smoky:    { score: clamp(f.whileTrue * 32 + f.danger * 46), n: f.whileTrue + f.danger },
    };
  }

  const fill = (s, n) => String(s).replace(/\{n\}/g, n);

  /* ---------- 조향 ---------- */
  function compose(code, NOTES) {
    const f = analyze(code);
    if (!f.nonEmpty) {
      return { empty: true, name: NOTES.EMPTY_BOTTLE.name, review: NOTES.EMPTY_BOTTLE.review };
    }
    const seed = hash(String(code));
    const pick = (arr, salt) => arr[(seed + salt) % arr.length];
    const raw = scoreAccords(f);
    // v1.1: n=0 가드 — 수치가 0인 향은 존재하지 않는 향이다 ("반복 0개의 파도 소리" 방지)
    // 리뷰 반영(v1.3): notes.js에만 있는 새 어코드(교사 확장)는 크래시 대신 무향으로 안전 무시
    const accords = NOTES.ACCORDS.map(a => {
      const r = raw[a.key] || { score: 0, n: 0 };
      return {
        key: a.key, name: a.name, layer: a.layer, color: a.color,
        score: r.n > 0 ? r.score : 0, n: r.n, def: a,
      };
    }).sort((x, y) => y.score - x.score);

    // v1.1: 파이썬 원료가 전혀 감지되지 않는 텍스트 → 무향 처리 (일기가 구르망이 되던 것 수정)
    if (!accords[0].score) {
      return {
        empty: false, unscented: true, seed,
        name: fill(NOTES.UNSCENTED.name, seed % 99 + 1),
        review: NOTES.UNSCENTED.review,
      };
    }

    // 피라미드: 층별 상위 최대 3 (score>0)
    const pyramid = {};
    for (const layer of ['top', 'heart', 'base']) {
      pyramid[layer] = accords.filter(a => a.layer === layer && a.score > 0).slice(0, 3)
        .map(a => ({ key: a.key, name: a.name, color: a.color, score: a.score, n: a.n,
          strength: a.score >= 70 ? '진하게' : a.score >= 40 ? '또렷하게' : '은은하게',
          sage: fill(a.def.sage, a.n) }));
    }

    // v1.1: 빈 층 문장은 3변형 시드 로테이션 — "잔향은 아직 백지" 도배 해소
    const emptyText = {};
    for (const layer of ['top', 'heart', 'base']) {
      emptyText[layer] = pick(NOTES.EMPTY_LAYER[layer], layer.length);
    }

    // 평론: 층별 지배 어코드 조각 (빈 층은 여백 문장)
    const review = ['top', 'heart', 'base'].map((layer, i) => {
      const lead = pyramid[layer][0];
      if (!lead) return emptyText[layer];
      const def = NOTES.ACCORDS.find(a => a.key === lead.key);
      return fill(pick(def.frags, i * 7), lead.n);
    }).join(' ');

    // 작명: 전체 지배 어코드
    const domi = accords[0];
    const name = pick(domi.def.adjs, 3) + ' ' + domi.def.noun + ' No.' + (seed % 99 + 1);

    // 지표 — v1.4(2군): 실행형 코드(출력·제어문 존재)는 기본 1단부터, 함수화가 단계를 올린다(최하단 몰림 해소)
    const runnable = (f.prints + f.fors + f.whiles + f.ifs) > 0 ? 1 : 0;
    const structScore = Math.min(4, runnable + Math.floor((f.defs * 1.4 + f.classes * 2) / 2));
    const longevity = { level: structScore, label: NOTES.LONGEVITY[structScore] };
    const sil = NOTES.SILLAGE.find(s => f.globals <= s.max);
    const sillage = fill(sil.label, f.globals);
    const tpo = raw.smoky.score > 0 ? '새벽의 몰입 코딩' : pick(NOTES.TPO, 11);   // '새벽…'은 스모키 전용(풀에서 제거)

    // 조향사의 상상 — v1.4(2군): 매번 나오면 체감상 지적이 된다 → 시드 기준 절반의 코드에만, 1개만
    const cand = ['floral', 'woody', 'amber'].filter(k => raw[k].score === 0);
    const imagine = (cand.length && seed % 2 === 0) ? [NOTES.IMAGINE[cand[seed % cand.length]]] : [];

    // 병: 상위 2색 + 채움 비율
    const top2 = accords.slice(0, 2);
    const bottle = {
      c1: top2[0].color, c2: (top2[1] && top2[1].score > 0 ? top2[1] : top2[0]).color,
      fill: Math.max(0.25, Math.min(0.92, (top2[0].score + (top2[1] ? top2[1].score : 0)) / 200 + 0.25)),
    };

    return {
      empty: false, seed, name, review, pyramid, emptyText, bottle, tpo, longevity, sillage, imagine,
      accords: accords.filter(a => a.score > 0).map(({ def, ...rest }) => rest),
      features: f,
    };
  }

  return { analyze, scoreAccords, compose, hash };
});
