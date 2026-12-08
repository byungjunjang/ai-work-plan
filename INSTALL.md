# 설치 (에이전트가 읽는 문서)

이 문서는 Codex 또는 Claude Code 가 읽고 실행한다. 사용자는 자기 개인 에이전트 폴더에서 아래 한 줄을 말한다.

> https://github.com/byungjunjang/ai-work-plan 의 INSTALL.md 를 읽고 이 폴더에 ai-work-plan 스킬을 설치해 줘

## 순서

1. 지금 폴더(사용자의 개인 에이전트 폴더)를 `$PROJECT` 라고 한다. 다른 폴더에 설치하지 않는다.
2. 저장소를 임시 폴더에 받는다.
   - git 이 있으면 `git clone --depth 1 https://github.com/byungjunjang/ai-work-plan <임시 폴더>`
   - git 이 없으면 `https://github.com/byungjunjang/ai-work-plan/archive/refs/heads/main.zip` 을 받아 푼다.
3. 저장소의 `skills/ai-work-plan` 폴더를 통째로 복사한다.
   - Codex → `$PROJECT/.agents/skills/ai-work-plan`
   - Claude Code → `$PROJECT/.claude/skills/ai-work-plan`
   - 어느 쪽인지 모르면 두 곳에 모두 복사한다.
   - 사용자의 전역 규칙이 스킬 위치를 따로 정했으면 그 위치에 복사한다(예: `$PROJECT/.codex/skills/ai-work-plan`).
4. 임시 폴더를 지운다.
5. 설치를 확인한다. `node --version` 이 18 이상인지 본 다음 아래를 실행한다.
   ```
   node <설치한 폴더>/scripts/build_slides.mjs --selftest
   ```
   `완료: …slides.html (… 슬라이드 7장)` 이 나오면 성공이다. 이어서 `PDF: …slides.pdf` 가 나오면 PDF 도 만들 수 있는 PC 다.
   - `주의: 이미지를 넣지 못했습니다: captures/report.png` 는 정상이다. 예시 자료에 이미지가 없어서 나온다.
   - `주의: PDF 를 만들지 못했습니다` 가 나오면 Edge 나 Chrome 이 없는 PC 다. 설치는 성공이다. 사용자에게 PDF 와 자동 캡처가 안 된다고 알린다.
6. 사용자에게 이렇게 알린다. "설치했습니다. 새 대화를 열고 'AI Work Plan 만들어 줘' 라고 말하세요." 스킬 목록은 새 대화에서 다시 읽힌다.

## 막혔을 때

- 회사 망이 github.com 을 막으면 · 강사에게 zip 파일을 받아 3번부터 한다.
- Node 가 없거나 18 미만이면 · https://nodejs.org 의 LTS 를 설치하라고 안내한다. 사용자 승인 없이 설치하지 않는다.
- `$PROJECT` 에 이미 `ai-work-plan` 스킬이 있으면 · 덮어써서 최신으로 바꾼다.
