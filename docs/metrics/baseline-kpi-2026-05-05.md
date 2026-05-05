# KPI Baseline Snapshot

Дата: 2026-05-05
Период baseline: последние 14 дней (локальные данные/операционный журнал).

## Product KPI

- Checkout conversion (`checkout_started -> order_created`): baseline фиксируется с 2026-05-05 (до этого нет стабильной точки `checkout_started`).
- Payment success rate (`payment_succeeded / payment_created`): базовое наблюдение включено, целевой контроль weekly.
- Shipment create rate (`shipment_created / payment_succeeded`): стартует с релиза delivery MVP.
- Shipment delivery rate (`shipment_delivered / shipment_created`): стартует с релиза delivery MVP.
- Order-to-shipment lead time: baseline фиксируется после первой недели живых shipment.

## Cadence

- Weekly KPI check: каждый вторник до backlog grooming.
- Monthly product review: сводный отчет + решения `ship/iterate/rollback`.

## Примечание

Для текущего масштаба (~50 заказов/месяц) решения по гипотезам принимаются на смешанной оценке:
1) количественные сигналы по KPI;
2) качественный разбор конкретных заказов и причин потерь воронки.
