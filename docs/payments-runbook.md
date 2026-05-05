# Payments Runbook

## Переменные окружения

- `PAYMENT_WEBHOOK_SECRET` — общий секрет для подписи webhook.

## Ротация секрета

1. Сгенерировать новый длинный секрет.
2. Обновить переменную на сервере.
3. Перезапустить приложение.
4. Проверить тестовый webhook.

## Проверка в тестовом режиме

1. Создать заказ через checkout.
2. Убедиться, что происходит редирект в mock payment flow.
3. Проверить success-страницу (статус оплаты).
4. Проверить запись в админке у заказа (`paymentStatus`).
5. Проверить лог-события:
   - `payment.create`
   - `payment.webhook.processed`

## Минимальный SLI-чеклист

- Checkout success rate:
  - `(успешные POST /api/checkout) / (все POST /api/checkout)`
- Webhook success rate:
  - `(payment.webhook.processed без duplicate=false/true ошибок) / (все webhook вызовы)`
- Out-of-stock error rate:
  - количество `checkout.error` с текстом про остатки за период.
- Admin order mutation error rate:
  - количество `admin.order.update_status.error` за период.
