# work-plan.json 형식

모든 글은 한국어로 쓴다. 한 항목은 60자 이내다. 추정한 문장은 `[추정]` 으로 시작한다.

```json
{
  "meta": {
    "name": "홍길동",
    "org": "A사 영업지원팀",
    "topic": "주간 실적 보고서 초안 에이전트",
    "date": "2026-12-10",
    "accent": "#0B5FFF"
  },
  "task": {
    "summary": "지점별 실적 엑셀을 모아 주간 보고서 초안을 쓴다",
    "frequency": "매주",
    "duration": "3시간",
    "risk": "숫자가 틀리면 임원 보고가 틀린다. 팀장이 검토한다",
    "bottleneck": "12개 지점 파일을 손으로 합치는 데 2시간이 든다",
    "current_flow": ["지점 엑셀 12개 수집", "합계표 작성", "보고서 문장 작성", "팀장 검토"]
  },
  "agent": {
    "name": "weekly-report",
    "tool": "Codex",
    "purpose": "실적 엑셀 폴더를 읽어 회사 양식의 주간 보고서 초안을 만든다",
    "inputs": ["data/지점별_실적.xlsx", "templates/주간보고_양식.md"],
    "steps": ["엑셀 합계 계산", "전주 대비 증감 계산", "양식에 맞춰 초안 작성", "합계 검산"],
    "outputs": ["outputs/주간보고_W50.md"],
    "rules": ["AGENTS.md · 숫자는 원본과 대조한다", "skills/report-format · 회사 양식"],
    "before": "3시간, 손으로 합산",
    "after": "20분, 사람은 검토만",
    "results": [
      {
        "title": "주간 보고서 초안",
        "source": "outputs/주간보고_W50.md",
        "text": "이번 주 전체 실적은 전주보다 4% 늘었다. 증가분의 대부분은 수도권 3개 지점에서 나왔다.",
        "table": { "head": ["지점", "실적", "전주 대비"], "rows": [["강남", "120", "+8%"], ["부산", "95", "-2%"]] },
        "image": "captures/report.png"
      }
    ]
  },
  "plan": {
    "goal": "주간 보고서 초안 작성을 에이전트에게 맡기고 사람은 검토만 한다",
    "success_criteria": ["작성 시간 3시간 → 30분", "팀장 수정 요청 2건 이하", "숫자 오류 0건 (4주 연속)"],
    "tools": ["Codex", "엑셀", "사내 메신저"],
    "needs": [
      { "item": "지점별 실적 파일 공유 폴더 읽기 권한", "type": "자료", "owner": "영업기획팀" },
      { "item": "사내 PC 의 Codex 사용 승인", "type": "승인", "owner": "정보보안팀" }
    ]
  },
  "thirty_days": [
    { "week": "1주차", "actions": ["실제 지난주 자료로 다시 실행", "틀린 곳을 AGENTS.md 에 기록"], "check": "초안과 실제 보고서의 차이 목록" },
    { "week": "2주차", "actions": ["보안 승인 요청", "검산 단계 추가"], "check": "승인 여부" },
    { "week": "3주차", "actions": ["실제 보고에 초안 사용"], "check": "팀장 수정 요청 건수" },
    { "week": "4주차", "actions": ["팀원 1명에게 사용법 공유"], "check": "성공 기준 3개 측정" }
  ],
  "next": {
    "asks": ["정보보안팀의 Codex 사용 승인", "지점 파일 이름 규칙 통일"],
    "candidates": [
      { "title": "월간 영업회의 자료 작성", "frequency": "매월", "freq_score": 1, "duration": "4시간", "time_score": 3, "risk": "중간", "risk_score": 2 },
      { "title": "지점 문의 답변 초안", "frequency": "매일", "freq_score": 3, "duration": "30분", "time_score": 1, "risk": "낮음", "risk_score": 1 }
    ],
    "next_step": "다음 주 월요일 보고서를 에이전트 초안으로 시작한다"
  }
}
```

## 항목 규칙

| 항목 | 규칙 |
|---|---|
| `meta.name`, `meta.org`, `meta.topic`, `meta.date` | 필수. `date` 는 `YYYY-MM-DD` |
| `meta.accent` | 선택. 강조색. 없으면 `#0B5FFF` |
| `task.current_flow` | 지금 사람이 하는 순서. 3~5개 |
| `agent.inputs`, `agent.steps`, `agent.outputs` | 각각 1~4개 |
| `agent.rules` | 작업 기준을 담은 파일과 그 내용. 최대 4개 |
| `agent.results` | 1~6개. 한 개가 슬라이드 한 장이 된다. `text`, `table`, `image` 중 하나 이상. `image` 는 `ai-work-plan-output` 기준 상대 경로 |
| `agent.results[].table` | 5행 5열 이내. `image` 가 있으면 이미지 옆에 보여 준다 |
| `plan.success_criteria` | 2~4개. 숫자를 넣는다 |
| `plan.needs[].type` | `자료` 또는 `승인` |
| `thirty_days` | 정확히 4개(1주차~4주차). 각 `actions` 1~3개 |
| `next.candidates` | 0~2개 |

## 후보 업무 점수 기준

| 점수 | 빈도 `freq_score` | 소요 시간 `time_score` | 위험도 `risk_score` |
|---|---|---|---|
| 1 | 매월 이하 | 1시간 미만 | 낮음 · 틀려도 내부에서 바로 고친다 |
| 2 | 매주 | 1~4시간 | 중간 · 상사 검토가 필요하다 |
| 3 | 매일 | 4시간 초과 | 높음 · 고객, 돈, 법에 영향을 준다 |

우선순위 점수 = `freq_score` + `time_score` + (4 − `risk_score`). 스크립트가 계산한다. 자주 하고, 오래 걸리고, 위험이 낮은 업무가 먼저다.
