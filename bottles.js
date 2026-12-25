/* 세 병의 윤곽과 수위는 각 유리 안쪽의 좌표를 기준으로 한다.
   하나의 작업대와 작은 화면의 표지 그림에 같은 병을 그릴 때도 SVG id는 서로 다르다. */
const Flacon = (() => {
  const shapes = {
    a: {
      body:'M76 70 Q100 64 124 70 L170 85 Q183 89 183 107 L181 203 Q180 228 161 232 Q100 238 39 232 Q20 228 19 203 L17 107 Q17 89 30 85Z',
      inside:'M32 108 Q32 99 46 94 L82 81 Q100 75 118 81 L154 94 Q168 99 168 108 L165 195 Q164 211 150 212 Q100 219 50 212 Q36 211 35 195Z',
      base:216, top:79, neck:0, label:144, cap:45
    },
    b: {
      body:'M79 68 C74 83 26 79 26 114 C26 138 38 146 34 172 C31 191 15 219 39 230 C54 237 146 237 161 230 C185 219 169 191 166 172 C162 146 174 138 174 114 C174 79 126 83 121 68Z',
      inside:'M81 80 Q100 77 119 80 C132 93 163 92 163 117 C163 137 151 148 155 174 C157 189 170 212 151 217 Q100 225 49 217 C30 212 43 189 45 174 C49 148 37 137 37 117 C37 92 68 93 81 80Z',
      base:221, top:79, neck:0, label:152, cap:34
    },
    c: {
      body:'M79 104 L121 104 161 118 190 153 183 202 156 224 53 235 16 216 9 171 31 136Z',
      inside:'M81 114 L119 114 153 127 177 156 170 196 150 212 55 222 28 210 22 174 40 144Z',
      base:222, top:114, neck:35, label:169, cap:29
    }
  };
  const heavy = new Set(['smoky','leather','woody','incense','amber','spicy']);
  const fresh = new Set(['aquatic','aldehyde','citrus','green','herbal']);
  function shapeFor(accords = []) {
    const pair = accords.slice(0,2);
    if (pair.length === 2 && pair.every(a => heavy.has(a.key))) return 'a';
    if (pair.length === 2 && pair.every(a => fresh.has(a.key))) return 'c';
    return 'b';
  }

  // 여러 병을 나란히 놓아도 유리·액체의 SVG 참조가 서로 섞이지 않는다.
  let serial=0;
  function draw(box, p = {}, miniature = false, motion = {}) {
    const [lead,second=lead]=p.accords||[];
    const frame=box.parentElement;
    if(frame?.classList.contains('still')){
      frame.dataset.lead=lead?.key||'idle';
      frame.dataset.second=second?.key||'idle';
    }
    const kind = shapeFor(p.accords);
    const { body, inside, base, top, neck, label, cap } = shapes[kind];
    const { c1, c2, fill } = p.bottle || { c1:'#d5e3e1', c2:'#c3d6d3', fill:0 };
    // 시향지와 방울의 기준색은 유지하고 유리 안에서 빛을 받는 두 향만 맑게 한다.
    const tint=color=>({floral:'#F181A4',citrus:'#FFAA32'})[p.accords?.find(a=>a.color===color)?.key]||color;
    const isResult=box.id==='bottleBox';
    const prefix = miniature ? 'cover-' : isResult ? 'edc-' + kind + '-' : 'sample-' + (++serial) + '-';
    const paint = name => 'url(#' + prefix + name + ')';
    const gradient = (id, stops, attrs = '') => `
      <linearGradient id="${prefix + id}" ${attrs}>
        ${stops.map(([at, color, opacity=1]) =>
          `<stop offset="${at}%" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}
      </linearGradient>`;
    const glass = [[0,'#41625d'],[1,'#edf9f5'],[2,'#72948e'],[3,'#1d4845'],[4,'#9eb9b3'],[6,'#f7fffe'],[9,'#a8cac3'],[11,'#fff'],[18,'#cee9e2'],[33,'#fafffd'],[51,'#f7fffd'],[74,'#d0ece6'],[85,'#f6ffff'],[92,'#719890'],[94,'#d2eee8'],[96,'#244844'],[98,'#d8ebe3'],[100,'#4a6761']];
    const gold = [[0,'#674522'],[4,'#f5daa2'],[10,'#af783a'],[18,'#fff1bb'],[29,'#fffce6'],[33,'#c89c5b'],[46,'#efd59d'],[75,'#986021'],[85,'#4e351e'],[92,'#f7d999'],[100,'#8b5a25']];
    const lacquer = [[0,'#072421'],[4,'#16413d'],[14,'#0b2826'],[25,'#39635e'],[31,'#638581'],[37,'#285651'],[53,'#123b36'],[75,'#051f1e'],[90,'#081918'],[98,'#365751'],[100,'#081c1b']];
    box.innerHTML = `<svg viewBox="0 0 200 250" width="200" height="250" role="img" aria-label="${fill?'조향된 향수병':'빈 향수병'}">
      <defs>
        ${gradient('glass',glass)}
        ${gradient('gold',gold)}
        ${gradient('cap',lacquer)}
        ${gradient('inner',[[0,'#33635e',.55],[4,'#d4fff3',.6],[12,'#96c5bd',.52],[33,'white',.65],[64,'#edfdf9',.24],[92,'#8cb3ae',.6],[99,'#284634',.55],[100,'white',.9]])}
        ${gradient('heel',[[0,'white',.4],[19,'#183631',.78],[34,'white',.85],[55,'#267267',.48],[63,'white',.95],[80,'#152a26',.87],[90,'#cee4d7',.5],[100,'#183532',.8]],'x2="0" y2="1"')}
        ${gradient('liquid',[[0,tint(c1)],[34,tint(c1)],[89,tint(c2)]],'x2=".4" y2="1"')}
        ${gradient('light',[[0,'white',.38],[35,'white',0]],'x2="0" y2="1"')}
        ${gradient('bead',[[0,'white'],[22,motion.drop||c1],[74,motion.drop||c1],[100,'#724329']],'x2="1" y2=".4"')}
        ${gradient('shine',[[0,'#1a231e',.68],[6,'#fffcda',.52],[13,'#241900',.25],[29,'#fffdf0',.43],[56,'white',.06],[78,'#ffecaa',.12],[94,'#191717',.4],[100,'white',.77]])}
        ${gradient('paper',[[0,'#ede7d9'],[15,'#fffef9'],[75,'#fcfaf2'],[100,'#e7e3d7']])}
        <pattern id="${prefix}ribs" width="2.6" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0V4" stroke="black" stroke-width="1.5" opacity=".6"/>
          <path d="M1 0V4" stroke="white" stroke-width=".5" opacity=".35"/>
        </pattern>
        <clipPath id="${prefix}inside"><path d="${inside}"/></clipPath>
        <clipPath id="${prefix}body"><path d="${body}"/></clipPath>
        <radialGradient id="${prefix}shadow"><stop stop-color="#123731" stop-opacity=".58"/><stop offset="1" stop-color="#153a31" stop-opacity="0"/></radialGradient>
      </defs>
      <ellipse cx="102" cy="234" rx="100" ry="13" fill="${paint('shadow')}"/>
      <ellipse cx="100" cy="234" rx="69" ry="4" fill="${paint('shadow')}"/>
      <path d="${body}" fill="${paint('glass')}" fill-opacity=".89" stroke="#4f6c63" stroke-width=".85"/>
      <g clip-path="${paint('body')}">
        <path d="M0 207 Q100 231 200 207 V236 H0Z" fill="${paint('heel')}" opacity=".78"/>
        <path d="${body}" stroke="${paint('glass')}" fill="none" stroke-width="12"/>
        <path d="${body}" stroke="white" fill="none" stroke-width="2" opacity=".75"/>
        <path d="${body}" stroke="#0d2923" fill="none" stroke-width="1.4" transform="translate(5 9) scale(.95 .95)" opacity=".62"/>
        <path d="${inside}" fill="${paint('inner')}" stroke="#53736d" stroke-width=".7"/>
        <g clip-path="${paint('inside')}">
          <path d="M100 64 C95 128 123 162 137 225" stroke="#549e95" fill="none" stroke-width="3" opacity=".24"/>
          <path d="M100 64 C95 128 123 162 137 225" stroke="white" fill="none" opacity=".65"/>
          <g class="liq ${prefix}rise" style="transform:translateY(${base+6}px)">
            <rect width="200" height="${base-top}" fill="${paint('liquid')}"/>
            ${motion.mix?`<g class="swirl">
              <path d="M-45 90 Q6 -5 93 58T250 62V200H-45Z" fill="${c2}"/>
              <path d="M-36 82Q3 -5 112 70T235 42" fill="none" stroke="${c1}" stroke-width="23"/>
              <path d="M-36 77Q3 -6 112 66T235 37" fill="none" stroke="#fffadc" stroke-width="4" opacity=".55"/>
            </g>`:''}
            <rect width="200" height="170" fill="${paint('shine')}"/>
            <rect width="200" height="${base-top}" fill="${paint('light')}"/>
            <ellipse cx="100" rx="89" ry="3.8" fill="${c1}" stroke="${c2}" stroke-width="1.2"/>
            <ellipse cx="100" cy="-.6" rx="83" ry="2.7" fill="#fffbde" opacity=".56"/>
          </g>
          <path d="${inside}" fill="none" stroke="${paint('shine')}" stroke-width="9"/>
        </g>
        <path d="M21 214 Q98 237 180 210 M28 217 Q105 239 171 216" stroke="white" stroke-width="1.2" fill="none"/>
        ${kind==='c' ? '<path d="M9 171L53 235 40 144 79 104 161 118 156 224 190 153 121 104" fill="white" fill-opacity=".19" stroke="white"/>' :
          kind==='a' ? '<path d="M29 199L27 103 Q28 91 70 80 Q35 92 35 104 Z M165 96L171 104 167 190Z" fill="white" opacity=".8"/>' : `
          <path d="M29 114 Q29 89 79 78 Q37 91 37 115 L43 145 Q32 131 29 114Z" fill="white" opacity=".94"/>
          <path d="M40 138 Q47 169 35 211 L39 216 Q43 192 49 170Z" fill="white" opacity=".58"/>
          <path d="M118 77 Q167 88 169 106 C162 92 130 92 118 77Z" fill="#1a3832" opacity=".48"/>
          <path d="M146 91 Q174 100 156 145 Q164 104 146 91Z" fill="white" opacity=".88"/>`}
        <ellipse cx="97" cy="${top+3}" rx="29" ry="4" fill="${paint('glass')}" opacity=".72"/>
      </g>
      <path d="${body}" stroke="#25403e" stroke-width=".7" fill="none"/>
      <g transform="translate(100 ${neck})">
        <rect x="-22" y="47" width="44" height="26" rx="3" fill="${paint('gold')}" stroke="#675239" stroke-width=".7"/>
        <rect x="-24" y="65" width="48" height="6" rx="1.5" fill="${paint('gold')}" stroke="#866334" stroke-width=".65"/>
        <ellipse cx="0" cy="49" rx="21" ry="3" fill="#704827" stroke="#f9d996"/>
        <g class="stopper"><g transform="rotate(${kind==='c'?-9:0})">
          <rect x="-${cap}" y="9" width="${2*cap}" height="45" rx="5" fill="${paint('cap')}" stroke="#061c19"/>
          <rect x="-${cap}" y="11" width="${2*cap}" height="40" rx="3" fill="${paint('ribs')}"/>
          <ellipse cy="11" rx="${cap-1}" ry="3" fill="#10312f" stroke="#41615c" stroke-width=".65"/>
          <rect x="-${cap}" y="49" width="${2*cap}" height="2.4" fill="${paint('gold')}"/>
        </g></g>
      </g>
      ${motion.drop?`<g class="bead" opacity="0">
        <path d="M100 -18 C99 -11 90 -4 90 2 A10 10 0 1 0 110 2 C110 -4 101 -11 100 -18" fill="${paint('bead')}" stroke="${motion.drop}"/>
        <ellipse cx="96" cy="0" rx="2" ry="3.4" fill="white" opacity=".84"/>
      </g>`:''}
      <g transform="translate(100 ${label})" text-anchor="middle" font-family="Georgia,serif" fill="#493A2C">
        <rect x="-43" y="-34" width="87" height="72" fill="#1b302d" opacity=".22"/>
        <rect x="-43" y="-36" width="86" height="72" fill="${paint('paper')}"/>
        <rect x="-40" y="-33" width="80" height="66" fill="none" stroke="#967440" stroke-width=".6"/>
        <use href="#bloom" x="-8" y="-29" width="16" height="16" color="#926e39"/>
        ${p.bottle&&!motion.draft?`<text y="-3" font-size="8" letter-spacing=".7">EAU de CODE</text>
          <text class="engraved" y="13" font-family="Batang,AppleMyungjo,serif" font-weight="bold"></text>`:
          `<text y="2" font-size="12" letter-spacing="1.5">EAU <tspan font-size="10" letter-spacing="0" font-style="italic">de</tspan></text>
           <text y="16" font-size="15" letter-spacing="2">CODE</text>`}
        <text y="27" font-size="9" class="number" ${isResult?'id="bottleNo"':''}>${motion.draft?'':('No.'+(p.seed===undefined?0:p.seed%99+1))}</text>
      </g>
    </svg>`;
    if(lead){
      const pair=lead===second ? lead.name : lead.name+'·'+second.name;
      box.querySelector('svg').setAttribute('aria-label',pair+' 그림이 둘러싼 향수병');
    }
    const engraving=box.querySelector('.engraved');
    if(engraving){
      const name=p.name.replace(/ No\.\d+$/,'');
      engraving.textContent=name;
      engraving.setAttribute('font-size',Math.min(11,71/name.length));
    }
    if (fill) {
      const liquid = box.querySelector('.liq');
      const level=f=>base-(base-top)*f;
      const translate=y=>'translateY('+y+'px)';
      liquid.style.transform=translate(level(fill));
      if(!miniature || motion.quiet) return;
      const animate=(selector,frames,ms,delay=0,easing='ease-out')=>
        box.querySelector(selector).animate(frames,{duration:ms,delay,easing,fill:'backwards'});
      if(motion.drop){
        animate('.stopper',[
          {opacity:1,transform:'none'}, {offset:.17,opacity:0,transform:translate(-36)},
          {offset:.8,opacity:0,transform:translate(-36)}, {opacity:1,transform:'none'}
        ],860);
        animate('.bead',[
          {transform:translate(-54),opacity:0},{offset:.18,transform:translate(-35),opacity:1},
          {offset:.88,transform:translate(level(fill)-14),opacity:1},
          {transform:translate(level(fill)),opacity:0}
        ],570,90,'ease-in');
      }
      if(motion.mix || motion.draft){
        const y=level(fill);
        animate('.liq',[
          {transform:translate(level(motion.from||0))},
          {transform:translate(y-3)+' rotate(-2deg)',offset:.64},
          {transform:translate(y+1)+' rotate(1deg)',offset:.85},
          {transform:translate(y)}
        ],motion.mix?1320:320,motion.drop?470:0);
      }
      if(motion.mix){
        animate('.swirl',[
          {opacity:.95,transform:'translate(-60px,-8px)'},
          {opacity:.85,transform:'translate(20px,-38px)'},
          {opacity:0,transform:'translate(-48px,-6px)'}
        ],1360);
        box.querySelector('.swirl').style.opacity=0;
        for(const element of ['.engraved','.number']) animate(element,[{opacity:0},{opacity:1}],420,1210);
      }
    }
  }
  return { draw };
})();
