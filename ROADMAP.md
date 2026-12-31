# ROADMAP — docs.1yeol.com (PlainDocs)

Live: 4 tools × 2 languages + hub + privacy. This file records what to add when the first traffic
numbers arrive, and what the data has to say before each addition.

## 판단 기준 (공통)

- 새 도구는 **검색 의도가 문서 생성인 롱테일**만 넣는다(`free X template pdf no sign up` 형태).
- 추가 전후 3~7일 애드센스 단위 노출·클릭과 서치콘솔 노출/클릭을 비교한다. 노출 1,000회 미만이면 판정 보류.
- 모든 새 도구는 같은 `doc-core.js` 모델을 쓴다(미리보기·PDF·DOCX가 한 모델에서 나옴 → 검증 비용이 낮다).
- 문서 상단에 `No sign-up · No watermark` 배지, 법적 문서는 반드시 `Not legal advice` 고지를 넣는다.

## 2차 양식 후보 (검색량·난이도·법적 민감도 순)

| 순서 | 문서 | 경로(안) | 고RPM 근거 | 비고 |
|---|---|---|---|---|
| 1 | **NDA (Mutual / One-way)** | `/nda/` | B2B·스타트업 검색, 미국 광고 단가 높음 | 관할법·기간·예외 조항 필드 필요 |
| 2 | **Bill of Sale** (차량·중고 물품) | `/bill-of-sale/` | 자동차 거래 롱테일 다수, 주(州)별 요건 | VIN·판매자/구매자·증인 서명 |
| 3 | **Promissory Note / IOU** | `/promissory-note/` | 개인 간 대여, 이자·상환 스케줄 | 이자율 상한은 주법 → 고지 필수 |
| 4 | **Notice to Vacate / 30-day notice** | `/notice-to-vacate/` | 임대 후속 검색, 리스 애드온과 시너지 | 주별 통지 기간 차이를 고지 |
| 5 | **Employment Verification / Offer Letter** | `/offer-letter/` | HR 롱테일 | 급여·직책·개시일·조건부 조항 |
| 6 | **Cover Letter** (ATS 짝) | `/cover-letter/` | 이력서 도구와 내부 링크 강함 | 3톤, 직무별 문장 블록 |
| 7 | **Invoice + Late Payment Reminder** | `/payment-reminder/` | 청구서 도구 후속(연체 독촉) | 청구서 페이지에서 내부 링크 |
| 8 | **Timesheet / Weekly Hours** | `/timesheet/` | 프리랜서 청구서와 직결 | 주 단위 표 + 합계 → 청구서로 전환 |

## 개선 후보 (데이터가 나오면)

- **이력서**: 직무별 예시 불릿 라이브러리(마케팅·개발·회계…) — 체류시간·재방문 상승.
- **청구서**: 반복 청구용 "지난 청구서 불러오기"는 저장이 필요하므로 **localStorage 옵트인**으로만(기본 꺼짐, 개인정보 문구 유지).
- **임대차**: 주(州) 선택 시 통지 기간·보증금 상한 안내 문구 자동 삽입(정보 제공, 자문 아님).
- **공통**: PDF 파일명 규칙을 도구별로 이미 최적화(`invoice-INV-0042-2026-12-31.pdf` 등) — 채용 담당자·회계 담당자 친화.
- **GEO**: 각 페이지 직답 2~3문장은 이미 최상단에 있음 → 인용되면 FAQ의 표 형식 답변을 추가로 붙인다.

## 하지 않을 것

- 서버 저장·계정·결제 벽 (핵심 약속 위반).
- 워터마크·페이지 하단 브랜드 삽입.
- 법률 자문처럼 읽히는 단정적 문구(주별 요건 단정 등).
