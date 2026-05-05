# MyFirstProject

Интернет-магазин украшений ручной работы на Next.js (App Router) с базовой админкой.

## Назначение проекта

Сайт предназначен для продажи свадебных украшений ручной работы от мастера:
- серьги
- диадемы
- колье
- фата
- и другие украшения для невест

Бизнес-профиль:
- выраженная сезонность в свадебный период;
- ожидаемая нагрузка: до ~50 заказов в месяц;
- приоритетные сценарии: онлайн-оплата и доставка до клиента через популярный сервис доставки.

Продуктовые цели и роль Product Manager описаны в:
- `docs/product-goals.md`
- `docs/product-management.md`

## Запуск

1. Установить Node.js LTS (если не установлен отдельно от Cursor).
2. Установить зависимости:

```bash
npm install
```

3. Запустить dev-сервер:

```bash
npm run dev
```

4. Открыть [http://localhost:3000](http://localhost:3000)

## Страницы

- `/` — продающая главная + SEO метаданные + JSON-LD
- Админка доступна по скрытому пути `NEXT_PUBLIC_ADMIN_PATH` (по умолчанию `/dashboard-ax7p9`)
- Разделы админки:
  - `/admin/catalog` — каталог товаров (инлайн-редактирование таблицей)
  - `/admin/orders` — управление заказами
- Прямой переход по `/admin` и `/admin/login` для клиентов закрыт

## База данных

- Используется SQLite файл: `data/catalog.db`
- API:
  - `GET /api/products` — список товаров
  - `POST /api/products` — добавить товар
  - `PUT /api/products/:id` — редактировать товар
  - `PATCH /api/products/:id` — переключить бестселлер
  - `DELETE /api/products/:id` — удалить товар
  - `POST /api/upload` — загрузить фото в `public/uploads`
- Для товаров ведется остаток `stock_qty` (по умолчанию 10 для существующих записей после миграции).

## Пароль админки

По умолчанию создаются 2 админа:

- `owner` / `admin123`
- `manager` / `manager123`

Рекомендуется задать свой пароль в `.env.local`:

```bash
ADMIN_USER_1_USERNAME=owner
ADMIN_USER_1_PASSWORD=ваш_сложный_пароль
ADMIN_USER_2_USERNAME=manager
ADMIN_USER_2_PASSWORD=второй_сложный_пароль
ADMIN_SESSION_SECRET=длинный_секрет_для_подписи_сессии
NEXT_PUBLIC_ADMIN_PATH=/ваш_секретный_путь
```

## Дополнительная защита

- Ограничение входа: максимум 5 неверных попыток за 10 минут, затем блок на 15 минут.
- Автовыход: admin-сессия живет 4 часа и продлевается только при активности в админке.

## Production-подготовка

- Security headers включены в `next.config.ts`.
- Добавлен backup-командой:

```bash
npm run backup:db
```

- Инструкция деплоя на домен с HTTPS: `DEPLOY.md`.
- Схема БД управляется через SQL-миграции в `db/migrations`.

## Compliance

- Публичные документы:
  - `/privacy-policy`
  - `/personal-data-consent`
- Внутренний инвентарь ПДн: `docs/compliance/pdn-inventory.md`.
- ADR по админ-аутентификации: `docs/adr/ADR-0001-admin-auth-session.md`.

## Резервная копия старой версии

Старая статическая версия сохранена в `legacy-static`.
