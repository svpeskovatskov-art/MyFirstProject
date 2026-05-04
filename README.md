# MyFirstProject

Интернет-магазин украшений ручной работы на Next.js (App Router) с базовой админкой.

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

## Пароль админки

По умолчанию пароль: `admin123`.

Рекомендуется задать свой пароль в `.env.local`:

```bash
ADMIN_PASSWORD=ваш_сложный_пароль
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

## Резервная копия старой версии

Старая статическая версия сохранена в `legacy-static`.
