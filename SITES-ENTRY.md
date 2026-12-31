# 사이트 목록 추가분 — `docs.1yeol.com` (플레인닥스) · 2026-12-31

`memory/topics/web-services/docs/sites.md`의 「서비스 목록」에 아래 항목을 추가하고, 상단 서비스 수(28→29종)와
`hub.1yeol.com` 카드 수(35→36)를 갱신하면 된다. (memory 파일은 읽기 전용이라 이 파일에 초안으로 남긴다.)

| 서비스 | 주소 | 저장소 | 한 줄 설명 | 상태 |
|---|---|---|---|---|
| **플레인닥스 (PlainDocs)** | https://docs.1yeol.com/ · `/ko/` | `stst12345/docs-1yeol` | 영미권 타겟 무료 문서 생성기 4종(청구서·사직서·ATS 이력서·임대차 부속서류/영수증). 100% 브라우저에서 PDF(벡터 텍스트)·Word(.docx) 생성, 서버·API·DB 0원, 입력값 전송 0건, 워터마크·회원가입·결제 벽 없음 | 라이브 2026-12-31 · 커밋 `11f768d` · 애드센스 `4150381309`·`5046183088`·`2228448054` · hub 카드 `docs`(36번째) · 사이트맵 제출·5페이지 색인 요청 완료 |

## 확인된 사실

- 구조: 12페이지(`/`, `/ko/`, 4도구×2언어, `/privacy/`, `/ko/privacy/`), 정적 524KB, Functions 없음.
- 엔진: `public/assets/doc-core.js` — 하나의 문서 모델에서 ① HTML 미리보기 ② jsPDF 벡터 PDF ③ 직접 작성한
  OOXML `.docx`(외부 라이브러리 0). 한국어 PDF는 나눔고딕을 지연 로드해 임베딩(pypdf 텍스트 추출 확인).
- 검증: 로컬 `tests/test_ui.py` 230 PASS / 0 FAIL · 라이브 `tests/live_check.py` 99 PASS / 0 FAIL.
- SEO: 페이지별 canonical·hreflang(en/ko/x-default)·OG, JSON-LD WebApplication/FAQPage/HowTo/BreadcrumbList,
  `sitemap.xml`(12 URL + xhtml alternate)·`robots.txt`·`ads.txt`, 상단 2~3문장 직답 블록.
- 광고: 문서·폼 바깥 3곳, 미송출 시 자동 접힘, 인쇄(=`[data-noprint]`)에는 광고·헤더·폼 제외.
- 지속 업데이트: `work/docs-1yeol/ROADMAP.md`에 2차 양식 후보 8종(NDA·Bill of Sale·Promissory Note·
  Notice to Vacate·Offer Letter·Cover Letter·Payment Reminder·Timesheet)과 판단 기준을 기록했다.
- 다음 판정: 신규 3슬롯 노출과 서치콘솔 색인은 3~7일 뒤(2027-01-03~07) 확인.

## 배포 로그

`work/deploy-log-2026-12-31-docs-1yeol.md`
