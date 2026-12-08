# ai-work-plan

개인 에이전트 폴더에 넣는 스킬이다. 에이전트가 폴더를 분석하고, 결과물 화면을 캡처하고, 수강생을 짧게 인터뷰해서 **AI Work Plan** 과 **발표 슬라이드(HTML 과 PDF)** 를 만든다. 그리고 강사의 수집 폴더로 제출한다. Codex 와 Claude Code 에서 쓴다.

## 준비물

- Codex 또는 Claude Code
- Node 18 이상. 설치할 패키지는 없다.
- Edge 또는 Chrome. PDF 생성과 화면 캡처에 쓴다. 없으면 HTML 만 만든다.

## 수강생이 하는 일

1. 자기 개인 에이전트 폴더를 Codex 또는 Claude Code 로 연다.
2. 설치한다. 이렇게 말한다.
   `https://github.com/byungjunjang/ai-work-plan 의 INSTALL.md 를 읽고 이 폴더에 ai-work-plan 스킬을 설치해 줘`
3. 새 대화를 열고 `AI Work Plan 만들어 줘` 라고 말한다.
   - 에이전트가 폴더를 분석하고 결과물을 캡처한다. 찾은 내용이 맞는지 묻는다.
   - 질문 최대 7개에 답한다. 모르는 질문은 `넘어가자` 라고 답한다.
4. `ai-work-plan-output/slides.html` 을 브라우저로 열어 확인한다. 화살표 키나 클릭으로 넘긴다.
   - 고칠 곳이 있으면 에이전트에게 말한다. 예: `성공 기준 2번을 "수정 요청 1건 이하"로 바꿔 줘`
5. `제출해 줘` 라고 말한다. 에이전트가 보낼 파일 3개를 보여 주면 `제출` 이라고 답한다. 강사가 알려 준 접수 정보 한 줄을 넣는다.

스킬을 최신으로 바꾸려면 2번을 다시 한다.

## 만들어지는 파일

`ai-work-plan-output/` 폴더에 생긴다.

| 파일 | 내용 |
|---|---|
| `work-plan.json` | AI Work Plan 원본. 슬라이드는 이 파일로 만든다 |
| `slides.html` | 발표 슬라이드. 파일 하나이고 인터넷 없이 열린다 |
| `slides.pdf` | 같은 슬라이드의 PDF |
| `captures/` | 결과물 화면 캡처 |

## 슬라이드 7~12장

표지 → 업무와 병목 → 내 에이전트 구조 → 결과물(1~6장) → AI Work Plan → 30일 실행 계획 → 요청과 다음 단계

강조색을 바꾸려면 에이전트에게 색을 말한다. 예: `강조색을 #E4572E 로 바꿔 줘`

## 결과물 캡처

에이전트가 결과물(만든 파일, 웹 대시보드, 웹 앱 화면)을 직접 찍어서 슬라이드에 넣는다. 결과물 한 개가 한 장이고 6개까지다. 화면이 여러 개면 화면마다 한 장이다.

에이전트는 아래 순서에서 먼저 되는 방법을 쓴다.

1. 에이전트의 브라우저 도구(브라우저 유스, Playwright MCP, Chrome 도구)
2. `capture.mjs` · PC 의 Edge 나 Chrome 으로 html, md, txt, csv, json 파일과 웹 주소를 찍는다
3. Playwright · 수강생이 동의하면 설치해서 찍는다
4. 수강생에게 캡처를 요청한다

로그인이 필요한 화면과 엑셀·워드·PPT·PDF 파일은 에이전트가 찍지 못한다. 이 경우 에이전트가 캡처를 요청한다. 화면을 캡처해서 `ai-work-plan-output/captures/` 에 넣거나 `넘어가자` 라고 답한다. 넘어가면 그 결과물은 글과 표로만 보여 준다.

직접 고른 캡처를 쓰려면 3번 전에 `ai-work-plan-output/captures/` 에 이미지(png, jpg)를 둔다. 에이전트는 그 이미지를 그대로 쓴다.

## 수집 폴더에 저장되는 파일

`이름-주제-날짜` 폴더가 생기고 그 안에 세 파일이 들어간다.

- `이름-주제-발표 슬라이드.pdf` · 드라이브에서 바로 열린다
- `이름-주제-발표 슬라이드.html`
- `이름-주제-work-plan.json`

다시 제출하면 앞 파일은 남고, 새 파일 이름 끝에 시각이 붙는다.

## 막혔을 때

| 증상 | 할 일 |
|---|---|
| "PDF 를 만들지 못했습니다" | Edge 나 Chrome 이 없다. `slides.html` 을 브라우저로 열고 인쇄 → PDF 로 저장한다. PDF 없이도 제출된다 |
| "코드가 맞지 않습니다" | 강사에게 접수 정보 한 줄을 다시 받는다 |
| "연결하지 못했습니다" | 회사 망이 막았다. 강사가 알려 주는 수집 폴더에 세 파일을 직접 올린다 |
| "… 이 work-plan.json 보다 오래됐습니다" | `슬라이드 다시 만들어 줘` 라고 말한 뒤 제출한다 |
| 파일 합계가 20 MB 를 넘는다 | 캡처 이미지를 줄이거나 뺀다 |
| 스킬을 못 찾는다 | 설치 뒤에 새 대화를 열었는지 확인한다 |

## 강사가 하는 일

[instructor/SETUP.md](instructor/SETUP.md) 대로 접수 주소를 만든다. 수업 날 접수 정보 한 줄을 알린다. 수업 뒤 배포를 보관한다.

## 구성

| 경로 | 내용 |
|---|---|
| [INSTALL.md](INSTALL.md) | 에이전트가 읽는 설치 순서 |
| [skills/ai-work-plan/SKILL.md](skills/ai-work-plan/SKILL.md) | 스킬 본문 · 분석과 캡처 → 인터뷰 → JSON → 슬라이드 → 제출 |
| `skills/ai-work-plan/references/work-plan-schema.md` | `work-plan.json` 형식과 예시 |
| `skills/ai-work-plan/scripts/build_slides.mjs` | `work-plan.json` → `slides.html`, `slides.pdf` |
| `skills/ai-work-plan/scripts/capture.mjs` | 파일이나 웹 주소 → PNG |
| `skills/ai-work-plan/scripts/submit.mjs` | 세 파일을 접수 주소로 보낸다 |
| [instructor/](instructor/) | 접수용 Apps Script 와 준비 순서 |

## 밖으로 나가는 것

- 제출 때 `work-plan.json`, `slides.html`, `slides.pdf` 세 파일만 강사의 Apps Script 주소로 나간다. 원본 결과물 파일은 나가지 않는다.
- 캡처 이미지는 슬라이드 안에 들어가서 함께 나간다. 제출 전에 슬라이드를 확인한다.
- 수강생이 '제출'이라고 답해야 나간다. 스킬은 내용을 검사하지 않는다. 내용의 책임은 제출자에게 있다.
- 제출한 파일은 제출자가 지울 수 없다. 지우려면 강사에게 요청한다.
- `slides.html` 은 외부 글꼴·스크립트·이미지를 부르지 않는다.
