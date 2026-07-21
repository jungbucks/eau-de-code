# fonts/ — 부크크 명조 넣는 법

오 드 코드의 한글 세리프(향수 평론·훅·제목)는 **부크크 명조**를 최우선으로 씁니다.
이 폴더에 폰트 파일이 없어도 사이트는 폴백(Noto Serif KR → 바탕)으로 정상 동작합니다.
부크크 명조로 보이게 하려면 아래 중 하나를 하세요.

## 방법 A — 시스템에 설치 (가장 간단)

부크크 명조를 PC에 설치하면 파일 없이도 `local()`로 자동으로 잡힙니다.
- 받는 곳: https://bookk.co.kr/font (또는 눈누 https://noonnu.cc/font_page/1084)
- Light / Bold 2종 모두 설치.

## 방법 B — 이 폴더에 웹폰트로 넣기 (배포용 권장)

오프라인 배포·다른 PC에서도 보이게 하려면 이 폴더에 파일을 넣습니다.
`index.html`의 `@font-face`가 아래 파일명을 정확히 찾습니다.

| 굵기 | woff2 (권장) | ttf (대체) |
|---|---|---|
| Light (400) | `BookkMyungjo.woff2` | `BookkMyungjo.ttf` |
| Bold (700)  | `BookkMyungjoBold.woff2` | `BookkMyungjoBold.ttf` |

- 받은 ttf를 그대로 위 이름으로 바꿔 넣어도 되고(용량 큼),
  https://cloudconvert.com/ttf-to-woff2 등에서 woff2로 변환하면 더 가볍습니다.
- woff2·ttf 둘 다 있으면 브라우저가 woff2를 먼저 씁니다.

## 라이선스 (2026-07 확인)

(주)부크크 · **상업용 무료**. 웹사이트·서버 임베딩·E-book 허용, BI/CI·포장 허용.
**수정·편집 금지**(포맷 변환은 무방), 폰트 자체의 유료 판매 금지.
출처: https://noonnu.cc/font_page/1084
