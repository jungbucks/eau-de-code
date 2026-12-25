/* 오 드 코드 — 분석·조향 엔진 (순수 함수, DOM 없음 — Node 검산 가능한 UMD)
 * analyze(code, language) → 특징 / compose(code, NOTES, language) → 향수 객체. 기본 언어는 python.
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
  function features(lines) {
    return {
      lines, evidence: {}, nonEmpty: 0, blank: 0, comments: 0, docstrings: 0,
      prints: 0, fstr: 0, defs: 0, defNames: [], classes: 0, returns: 0,
      fors: 0, whiles: 0, whileTrue: 0, ifs: 0, comprehensions: 0,
      tryex: 0, globals: 0, danger: 0, imports: 0, inputs: 0, lambdas: 0,
      assigns: 0, shortAssigns: 0, maxIndent: 0, korean: 0, emoji: 0,
      avgLineLen: 0, recursions: 0,
      libImports: 0, libCalls: 0, dsOps: 0,   // v1.2: 라이브러리(알데하이드)·자료구조 조작(인센스)
    };
  }

  // 점수를 계산한 바로 그 지점에서 1부터 시작하는 행 번호만 기록한다.
  function mark(f,key,row) {
    const hits = f.evidence[key] ||= [];
    if (hits[hits.length-1] !== row) hits.push(row);
  }

  // C의 주석·문자열·문자 리터럴. 편집기도 같은 경계로 색칠한다.
  const cLiterals = /\/\/(?:[^\n\\]|\\(?:[\s\S]|$))*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\(?:[\s\S]|$)|[^"\\\n])*(?:"|(?=\n|$))|'(?:\\(?:[\s\S]|$)|[^'\\\n])*(?:'|(?=\n|$))/g;
  const pythonLiterals = /#[^\n]*|(?:[fF][rR]|[rR][fF]|[fFrRbBuU])?(?:"""(?:\\(?:[\s\S]|$)|[^\\])*?(?:"""|$)|'''(?:\\(?:[\s\S]|$)|[^\\])*?(?:'''|$)|"(?:\\(?:[\s\S]|$)|[^"\\\n])*(?:"|(?=\n|$))|'(?:\\(?:[\s\S]|$)|[^'\\\n])*(?:'|(?=\n|$)))/g;
  function indexLines(lines,f) {
    const starts = [];
    let offset = 0;
    lines.forEach((line,i) => {
      starts.push(offset);
      offset += line.length+1;
      if (!line.trim()) { f.blank++; mark(f,'powdery',i+1); }
    });
    f.nonEmpty = lines.length - f.blank;
    f.blankPct = Math.round(f.blank / f.lines * 100);
    f.avgLineLen = lines.reduce((sum,l) => sum + l.trim().length, 0) / (f.nonEmpty || 1);
    return function lineAt(index) {
      let lo = 0, hi = starts.length;
      while (lo+1 < hi) {
        const mid = (lo+hi) >>> 1;
        if (starts[mid] <= index) lo = mid;
        else hi = mid;
      }
      return lo+1;
    };
  }

  function analyzeC(source) {
    const lines = source.split('\n');
    const f = features(lines.length);
    f.language = 'c';
    const lineAt = indexLines(lines,f);
    // 전처리 지시문과 주석을 분리해 #include, 따옴표 속 //, 주석 속 함수 호출을 구분한다.
    const stripped = source.replace(cLiterals, (token,index) => {
      if (token.startsWith('/')) {
        const first = lineAt(index), count = token.split('\n').length;
        f.comments += count;
        for(let i=0; i<count; i++) mark(f,'floral',first+i);
      } else {
        const korean = /[가-힣]/.test(token), emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(token);
        if (korean) f.korean++;
        if (emoji) f.emoji++;
        if (korean || emoji) mark(f,'gourmand',lineAt(index));
      }
      return token.replace(/[^\n]/g,' ');
    });
    const code = stripped.replace(/^[ \t]*#(.*)$/gm, (text,directive,index) => {
      if (/^\s*include\b/.test(directive)) { f.imports++; mark(f,'aldehyde',lineAt(index)); }
      return ' '.repeat(text.length);
    });
    const count = (re,key) => {
      let total = 0;
      for (const hit of code.matchAll(re)) {
        if (key) mark(f,key,lineAt(hit.index));
        total++;
      }
      return total;
    };
    f.prints = count(/(?<!\p{ID_Continue})(?:printf|fprintf|puts|fputs|putchar|fputc)\s*\(/gu,'citrus');
    f.inputs = count(/\b(?:scanf|fscanf|getchar|fgets)\s*\(/g);
    f.returns = count(/\breturn\b/g,'woody');
    f.fors = count(/\bfor\s*\(/g,'herbal');
    f.whiles = count(/\bwhile\s*\(/g,'herbal');
    f.ifs = count(/\b(?:if|switch)\s*\(/g,'herbal');
    f.whileTrue = count(/\b(?:while\s*\(\s*(?:1|true)\s*\)|for\s*\(\s*;\s*;\s*\))/g,'smoky');
    f.dsOps = count(/\b(?:malloc|calloc|realloc|free)\s*\(/g,'incense');
    f.ternaries = count(/\?/g,'aquatic');
    f.checks = count(/(?:==|!=)\s*(?:NULL|EOF)\b|\b(?:NULL|EOF)\s*(?:==|!=)/g,'amber');

    // 중괄호 안에서 현재 함수의 이름이 호출될 때만 재귀로 센다.
    let depth = 0, fn = '', recursive = false;
    const tokens = /(?<!\p{ID_Continue})([\p{ID_Start}_]\p{ID_Continue}*)\s*\([^(){};]*\)\s*(?=\{)|[{}]|(?<![\p{ID_Continue}.])([\p{ID_Start}_]\p{ID_Continue}*)\s*(?=\()|\b(?:int|float|double|char|long|short|unsigned|signed|bool|size_t|_Bool)\b(?:\s+(?:long|int|char|short|double)\b)*[\s*]+([\p{ID_Start}_]\p{ID_Continue}*)\s*(?=[=;,\[])/gu;
    for (const match of code.matchAll(tokens)) {
      const [token, definition, call, variable] = match;
      const row = lineAt(match.index);
      if (token === '{') {
        f.maxIndent = Math.max(f.maxIndent, ++depth);
        if(depth>1) mark(f,'spicy',row);
      } else if (token === '}') {
        depth = Math.max(0, depth - 1);
        if (!depth) fn = '';
      } else if (definition && !depth && !/^(if|for|while|switch)$/.test(definition)) {
        fn = definition;
        f.defNames.push(fn);
        f.defs++;
        mark(f,'woody',row);
        recursive = false;
      } else if (call === fn) {
        mark(f,'musk',row);
        if (!recursive) f.recursions++;
        recursive = true;
      } else if (variable) {
        f.assigns++;
        if (variable.length === 1) f.shortAssigns++;
        else mark(f,'green',row);
        if (!depth) { f.globals++; mark(f,'leather',row); }
      }
    }
    for (const key of ['herbal','woody']) {
      if (f.evidence[key]) f.evidence[key] = [...new Set(f.evidence[key])].sort((a,b)=>a-b);
    }
    return f;
  }

  function analyze(code, language = 'python') {
    const source = String(code || '').replace(/\r\n/g, '\n');
    if (language === 'c') return analyzeC(source);
    const lines = source.split('\n');
    const f = features(lines.length);
    // 리뷰 반영(v1.3): csv·json은 표준 모듈 — 고가중 LIBS에서 제외(표준 모듈 경로의 은은한 가중만 받는다)
    const LIBS = /\b(numpy|pandas|matplotlib|seaborn|sklearn|scipy|requests|pygame|turtle|tkinter)\b/;
    const lineAt = indexLines(lines,f);
    // 주석이나 문자열에 적힌 print, 반복문, 함수 이름은 실행 구문으로 세지 않는다.
    const words = new Set(), icons = new Set();
    const clean = source.replace(pythonLiterals,(token,index)=>{
      const row = lineAt(index);
      if (token.startsWith('#')) {
        f.comments++;
        mark(f,'floral',row);
        return '';
      }
      const multi = /^[a-z]{0,2}(?:"""|''')/i.test(token);
      if (multi) f.docstrings++;
      if (/^(?:fr?|rf)["']/i.test(token)) f.fstr++;
      token.split('\n').forEach((part,i)=>{
        if (multi) mark(f,'floral',row+i);
        if (/[가-힣]/.test(part)) words.add(row+i);
        if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(part)) icons.add(row+i);
        if (words.has(row+i) || icons.has(row+i)) mark(f,'gourmand',row+i);
      });
      return token.replace(/[^\n]+/g,'""');
    }).split('\n');
    f.korean = words.size;
    f.emoji = icons.size;
    const functions = new Set(), stack = [];
    for (let i=0; i<lines.length; i++) {
      if (!lines[i].trim()) continue;
      const line = clean[i].replace(/\t/g, '    ');
      const tag = key => mark(f,key,i+1);
      const spaces = lines[i].replace(/\t/g, '    ').match(/^ */)[0].length;
      const indent = Math.floor(spaces / 4);
      if (indent > f.maxIndent) f.maxIndent = indent;
      if (indent > 1) tag('spicy');
      const prints = line.match(/(?<!\p{ID_Continue})print\s*\(/gu);
      if (prints) { f.prints+=prints.length; tag('citrus'); }
      const def = line.match(/^\s*(?:async\s+)?def\s+([\p{ID_Start}_]\p{ID_Continue}*)/u);
      if (def) { f.defs++; f.defNames.push(def[1]); tag('woody'); }
      if (/^\s*class\s+/.test(line)) { f.classes++; tag('woody'); }
      if (/^\s*return\b/.test(line)) { f.returns++; tag('woody'); }
      if (/^\s*for\s/.test(line)) { f.fors++; tag('herbal'); }
      if (/^\s*while\s/.test(line)) { f.whiles++; tag('herbal'); }
      if (/while\s+True\b/.test(line)) { f.whileTrue++; tag('smoky'); }
      if (/^\s*(if|elif)\s|^\s*else\s*:/.test(line)) { f.ifs++; tag('herbal'); }
      if (/\[[^\[\]]*\sfor\s[^\[\]]*\]/.test(line) && !/^\s*for\s/.test(line)) { f.comprehensions++; tag('aquatic'); }
      if (/^\s*(try\s*:|except\b)/.test(line)) { f.tryex++; tag('amber'); }
      if (/^\s*global\s/.test(line)) { f.globals++; tag('leather'); }
      if (/\beval\s*\(|\bexec\s*\(/.test(line)) { f.danger++; tag('smoky'); }
      if (/^\s*(import|from)\s/.test(line)) { f.imports++; if (LIBS.test(line)) f.libImports++; tag('aldehyde'); }
      if (/\b(np|pd|plt|sns)\s*\./.test(line)) { f.libCalls++; tag('aldehyde'); }
      if (/\.(append|pop|insert|popleft|appendleft|enqueue|dequeue)\s*\(|\bdeque\s*\(/.test(line)) { f.dsOps++; tag('incense'); }
      if (/\binput\s*\(/.test(line)) f.inputs++;
      if (/\blambda\b/.test(line)) f.lambdas++;
      const asg = line.match(/^\s*([\p{ID_Start}_]\p{ID_Continue}*)\s*=[^=]/u);
      if (asg) {
        f.assigns++;
        if (asg[1].length === 1) f.shortAssigns++;
        else tag('green');
      }
      // 현재 함수 안의 자기 호출을 모두 짚되 하노이처럼 여러 번 불러도 함수 수는 하나다.
      if (line.trim()) {
        while (stack.length && stack[stack.length-1].spaces >= spaces) stack.pop();
        if (def) stack.push({name:def[1],spaces});
        const current = stack[stack.length-1];
        if (current) {
          const body = def ? line.match(/\)\s*(?:->[^:]*)?:(.*)$/)?.[1] || '' : line;
          for (const call of body.matchAll(/(?<![\p{ID_Continue}.])([\p{ID_Start}_]\p{ID_Continue}*)\s*(?=\()/gu)) {
            if (call[1]===current.name) { functions.add(current); tag('musk'); break; }
          }
        }
      }
    }
    f.recursions = functions.size;
    return f;
  }

  /* ---------- 어코드 점수 (SPEC §2 공식 — 연속값 0~100) ---------- */
  function scoreAccords(f) {
    const per = f.nonEmpty || 1;
    const nameRatio = f.assigns ? 1 - f.shortAssigns / f.assigns : 0;
    const compact = f.language === 'c' ? f.ternaries : f.comprehensions;
    return {
      citrus:   { score: clamp((f.prints / per) * 260 + f.fstr * 8), n: f.prints },
      // v1.1: 이름 비율 0이면 그린 0 (n=0인데 향이 나던 것 수정)
      green:    { score: (f.assigns && nameRatio > 0) ? clamp(nameRatio * 85 + (f.assigns >= 3 ? 15 : 5)) : 0, n: f.assigns - f.shortAssigns },
      // 진하기는 재료별로, 시향평에 쓰는 줄 수는 실제로 강조되는 행을 한 번씩만 센다.
      floral:   { score: clamp(((f.comments + f.docstrings * 2) / per) * 300), n: f.evidence.floral?.length || 0 },
      gourmand: { score: clamp(f.korean * 22 + f.emoji * 30), n: f.evidence.gourmand?.length || 0 },
      // v1.2: 알데하이드 — 라이브러리는 "미리 조향된 합성 원료"(numpy·pandas 등은 진하게, 표준 모듈은 은은하게)
      // 리뷰 반영(v1.3): n = "라이브러리의 손길"(import+호출) — import 없는 np. 호출 조각도 향이 소멸하지 않도록
      aldehyde: { score: clamp(f.libImports * 38 + f.libCalls * 8 + (f.imports - f.libImports) * 12), n: f.imports + f.libCalls },
      woody:    { score: clamp(f.defs * 22 + f.classes * 28 + f.returns * 5), n: f.defs + f.classes },
      spicy:    { score: clamp(Math.max(0, f.maxIndent - 1) * 26), n: f.maxIndent },
      // v1.1: 허브 신설 — 제어문(반복·조건)의 향. 파일럿에서 for/if가 무향이던 설계 구멍 해소
      herbal:   { score: clamp((f.fors + f.whiles) * 24 + f.ifs * 10), n: f.fors + f.whiles + f.ifs },
      // v1.2: 인센스 — 스택·큐 등 자료구조 조작(append/pop/deque). 교과서 자료구조 단원의 향
      incense:  { score: clamp(f.dsOps * 22), n: f.dsOps },
      // v1.1: 아쿠아틱은 컴프리헨션이 실재할 때만 — "짧은 줄" 보너스가 유령 향을 만들던 것 수정
      aquatic:  { score: compact ? clamp(compact * 30 + (f.avgLineLen <= 24 ? 12 : 0)) : 0, n: compact },
      powdery:  { score: clamp(f.blankPct * 2.4), n: f.blankPct },
      musk:     { score: f.recursions ? clamp(62 + f.recursions * 12) : 0, n: f.recursions },
      leather:  { score: clamp(f.globals * 34), n: f.globals },
      amber:    f.language === 'c' ? { score: clamp(f.checks * 26), n: f.checks }
                  : { score: clamp(f.tryex * 26), n: Math.ceil(f.tryex / 2) },
      smoky:    { score: clamp(f.whileTrue * 32 + f.danger * 46), n: f.whileTrue + f.danger },
    };
  }

  const fill = (s, n) => String(s).replace(/\{n\}/g, n);

  /* ---------- 조향 ---------- */
  function compose(code, NOTES, language = 'python') {
    const f = analyze(code, language);
    const variants = language === 'c' ? NOTES.C : null;
    if (!f.nonEmpty) {
      return { empty: true, name: NOTES.EMPTY_BOTTLE.name, review: NOTES.EMPTY_BOTTLE.review };
    }
    const seed = hash(String(code));
    const pick = (arr, salt) => arr[(seed + salt) % arr.length];
    const raw = scoreAccords(f);
    // v1.1: n=0 가드 — 수치가 0인 향은 존재하지 않는 향이다 ("반복 0개의 파도 소리" 방지)
    // 리뷰 반영(v1.3): notes.js에만 있는 새 어코드(교사 확장)는 크래시 대신 무향으로 안전 무시
    const accords = NOTES.ACCORDS.map(base => {
      const a = variants ? { ...base, ...variants.accords[base.key] } : base;
      const r = raw[a.key] || { score: 0, n: 0 };
      return {
        key: a.key, name: a.name, layer: a.layer, color: a.color,
        score: r.n > 0 ? r.score : 0, n: r.n, def: a,
        strength: r.score >= 70 ? '진하게' : r.score >= 40 ? '또렷하게' : '은은하게',
      };
    }).sort((x, y) => y.score - x.score);

    // v1.1: 파이썬 원료가 전혀 감지되지 않는 텍스트 → 무향 처리 (일기가 구르망이 되던 것 수정)
    if (!accords[0].score) {
      return {
        empty: false, unscented: true, seed,
        name: fill(NOTES.UNSCENTED.name, seed % 99 + 1),
        review: variants?.unscented || NOTES.UNSCENTED.review,
      };
    }

    // 피라미드: 층별 상위 최대 3 (score>0)
    const pyramid = {};
    for (const layer of ['top', 'heart', 'base']) {
      pyramid[layer] = accords.filter(a => a.layer === layer && a.score > 0).slice(0, 3)
        .map(a => ({ key: a.key, name: a.name, color: a.color, score: a.score, n: a.n,
          strength: a.strength,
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
      const { def } = accords.find(a => a.key === lead.key);
      return fill(pick(def.frags, i * 7), lead.n);
    }).join(' ');

    // 작명: 전체 지배 어코드
    const domi = accords[0];
    const name = pick(domi.def.adjs, 3) + ' ' + domi.def.noun + ' No.' + (seed % 99 + 1);

    // 지표 — v1.4(2군): 실행형 코드(출력·제어문 존재)는 기본 1단부터, 함수화가 단계를 올린다(최하단 몰림 해소)
    const runnable = (f.prints + f.fors + f.whiles + f.ifs) > 0 ? 1 : 0;
    const structScore = Math.min(4, runnable + Math.floor((f.defs * 1.4 + f.classes * 2) / 2));
    const longevity = { level: structScore, label: NOTES.LONGEVITY[structScore] };
    const sil = NOTES.SILLAGE.find(s => f.globals <= s.max) || NOTES.SILLAGE[NOTES.SILLAGE.length - 1];
    const sillage = fill(sil.label, f.globals);
    const tpo = raw.smoky.score > 0 ? '새벽의 몰입 코딩' : pick(NOTES.TPO, 11);   // '새벽…'은 스모키 전용(풀에서 제거)

    // 조향사의 상상 — v1.4(2군): 매번 나오면 체감상 지적이 된다 → 시드 기준 절반의 코드에만, 1개만
    const cand = ['floral', 'woody', 'amber'].filter(k => raw[k].score === 0);
    const idea = cand[seed % cand.length];
    const imagine = (idea && seed % 2 === 0) ? [variants?.imagine[idea] || NOTES.IMAGINE[idea]] : [];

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

  return { analyze, scoreAccords, compose, hash, cLiterals, pythonLiterals };
});
