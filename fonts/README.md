# fonts/ — 함께 싣는 글꼴

## 본문: Pretendard 서브셋 (v1.5, 2026-11-14)

학교 PC에 Pretendard가 설치돼 있지 않으면 본문이 맑은 고딕으로 바뀌므로, 파일로 함께 싣는다.
`index.html`의 `@font-face`가 가족 이름 `Pretendard Subset`으로 아래 파일만 읽는다(외부 요청 0, `file://` 더블클릭 동작).

| 굵기 | 파일 | 쓰는 곳 |
|---|---|---|
| 400 | `Pretendard-Regular.subset.woff2` | 본문 |
| 600 | `Pretendard-SemiBold.subset.woff2` | 어코드 이름·보조 버튼 |
| 700 | `Pretendard-Bold.subset.woff2` | 버튼·소제목·향수 이름(명조가 없을 때) |
| 800 | `Pretendard-ExtraBold.subset.woff2` | 첫 문장(훅) |

- Pretendard 공식 배포본의 서브셋 woff2(KS X 1001 한글 2,350자 + 라틴, 각 약 270KB). 서브셋에 없는 드문 글자는 설치된 Pretendard → 맑은 고딕이 받는다.
- 다른 굵기를 CSS에 새로 쓰면 이 표와 `@font-face`를 함께 늘릴 것(없는 굵기는 브라우저가 가까운 굵기로 대신 그린다).
- 라이선스: **SIL Open Font License 1.1**, © 2021 Kil Hyung-jin(길형진), 예약 글꼴 이름 Pretendard — 전문 `OFL-Pretendard.txt`. 글꼴 파일을 고쳐(다시 줄여) 내보낼 땐 예약 이름 규정을 따를 것.

## 명조(향수 이름·평론·상상)는 싣지 않는다

시스템 명조를 쓴다: Noto Serif KR → 나눔명조 → AppleMyungjo → 바탕 → Georgia. 학교 PC에선 대개 바탕이 받는다.
(v1.4의 부크크 명조 `@font-face`는 v1.5에서 정리했다 — 이 폴더에 파일이 들어온 적이 없고 PC 안에도 없어 없는 파일을 가리키고 있었다.
다시 쓰려면 파일을 이 폴더에 넣고 `@font-face`를 되살릴 것. 부크크 명조는 (주)부크크, 상업용 무료·웹 임베딩 허용·수정 금지.)
