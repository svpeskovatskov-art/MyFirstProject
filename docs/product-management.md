# Product Management

Обновлено: 2026-05-05

## Роль Product Manager (расширенный уровень)

PM отвечает за:
- roadmap и приоритизацию backlog;
- discovery и формулировку проблем пользователя;
- постановку acceptance criteria для фич;
- release-plan по продуктовым изменениям;
- продуктовые метрики и гипотезы;
- регулярные product review и фиксацию решений.

## Governance и принятие решений

- PM владеет приоритизацией фич и scope релиза.
- Технические решения принимаются совместно PM + engineering lead.
- Изменение приоритета текущего спринта допустимо только при одном из условий:
  - критический баг в проде;
  - подтвержденный риск потери выручки;
  - блокер compliance/безопасности.
- Любое изменение scope фиксируется в backlog с причиной и датой.

## Регулярные ритуалы

- Weekly backlog grooming:
  - уточнение задач, зависимостей, приоритетов.
- Weekly KPI snapshot:
  - фиксация baseline/динамики conversion, payment, shipment и lead-time (до grooming).
- Bi-weekly roadmap review:
  - пересмотр последовательности эпиков по бизнес-эффекту.
- Monthly product review:
  - анализ KPI, решений по гипотезам, план корректировок.

## Шаблоны артефактов

### PRD-lite (для крупных фич)

- Problem statement
- Business impact
- Scope (in/out)
- Acceptance criteria
- Risks
- Rollout plan

### Шаблон продуктовой гипотезы

- Problem
- Proposed change
- Target metric
- Expected impact
- Observation window
- Decision (ship/iterate/rollback)
