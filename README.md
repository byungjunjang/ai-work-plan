# ai-work-plan

개인 에이전트 폴더에 넣는 스킬이다. 에이전트가 폴더를 분석하고 수강생을 짧게 인터뷰해서 **AI Work Plan** 과 **발표용 HTML 슬라이드 6장**을 만들고, 강사의 수집 폴더로 제출한다. Codex 와 Claude Code 에서 쓴다.

## 수강생이 하는 일

1. 자기 개인 에이전트 폴더를 Codex 또는 Claude Code 로 연다.
2. 이렇게 말한다. `https://github.com/byungjunjang/ai-work-plan 의 INSTALL.md 를 읽고 이 폴더에 ai-work-plan 스킬을 설치해 줘`
3. 새 대화에서 `AI Work Plan 만들어 줘` 라고 말한다. 질문 최대 7개에 답한다.
4. `ai-work-plan-output/slides.html` 을 브라우저로 열어 확인한다. 화살표 키로 넘긴다.
5. `제출해 줘` 라고 말한다. 에이전트가 민감 정보를 점검하고 확인을 받는다. 강사가 알려 준 접수 정보 한 줄을 넣는다.

결과물 화면 캡처를 넣으려면 3번 전에 `ai-work-plan-output/captures/` 에 이미지를 둔다.

## 슬라이드 6장

표지 → 업무와 병목 → 내 에이전트(구조와 결과물) → AI Work Plan → 30일 실행 계획 → 요청과 다음 단계

## 강사가 하는 일

[instructor/SETUP.md](instructor/SETUP.md) 대로 접수 주소를 만든다. 수업 날 접수 정보 한 줄을 알린다. 수업 뒤 배포를 보관한다.

## 구성

| 경로 | 내용 |
|---|---|
| [INSTALL.md](INSTALL.md) | 에이전트가 읽는 설치 순서 |
| [skills/ai-work-plan/SKILL.md](skills/ai-work-plan/SKILL.md) | 스킬 본문 · 분석 → 인터뷰 → JSON → 슬라이드 → 점검 후 제출 |
| `skills/ai-work-plan/references/work-plan-schema.md` | `work-plan.json` 형식과 예시 |
| `skills/ai-work-plan/scripts/` | `build_slides.mjs` · `check_sensitive.mjs` · `submit.mjs` (Node 18 이상, 설치할 패키지 없음) |
| [instructor/](instructor/) | 접수용 Apps Script 와 준비 순서 |

## 밖으로 나가는 것

- 제출 때 `work-plan.json` 과 `slides.html` 두 파일만 강사의 Apps Script 주소로 나간다. 원본 결과물은 나가지 않는다.
- 수강생이 '제출'이라고 답해야 나간다. 그 전에 형식 점검(주민번호, 연락처, 이메일, 금액)과 에이전트의 재확인을 거친다. 점검은 보조 수단이다. 내용의 책임은 제출자에게 있다.
- `slides.html` 은 외부 글꼴·스크립트·이미지를 부르지 않는다.
