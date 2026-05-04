---
name: project-context
description: Authoritative context for the MyFirstProject e-commerce app — a small Next.js (App Router) + TypeScript shop for handmade jewelry, using better-sqlite3 with a single file at data/catalog.db, a hidden admin panel, and uploads to public/uploads. Loads automatically for any work in this repository and overrides generic defaults from personal role skills (architect, backend-engineer, database-engineer, devops-engineer, frontend-engineer, qa-engineer, ux-designer). Use when working in MyFirstProject, when the user mentions the catalog, products, admin path, catalog.db, better-sqlite3, the upload endpoint, the admin login, the legacy-static folder, or anything related to this specific project.
---

# MyFirstProject — Project Context

Этот файл — **источник истины** про текущий проект. Если общая роль (architect / backend-engineer / database-engineer и т. д.) предлагает что-то, что противоречит этому файлу — приоритет у этого файла. Не предлагай менять стек, пока не обсудили.

## Что это за проект

- Назначение: интернет-магазин украшений ручной работы.
- Стадия: рабочий MVP, одна админка, оплаты пока нет.
- Кто пользуется: владелец как администратор + публичные посетители как покупатели/смотрят витрину.

## Реальный стек

| Слой | Что реально используется |
|---|---|
| Фреймворк | Next.js (App Router), TypeScript |
| Сборщик пакетов | **npm** (есть `package-lock.json`), не pnpm/yarn |
| UI | React + `globals.css`. **Tailwind не подключён.** |
| Состояние | Только встроенные React-хуки. **Нет** Zustand/React Query/Redux/RHF |
| Валидация | **Нет Zod**. Валидация — ручная в Route Handlers |
| БД | **better-sqlite3**, файл `data/catalog.db`. **Нет Prisma, нет Postgres** |
| Auth | Самописная: пароль из `ADMIN_PASSWORD`, скрытый путь админки `NEXT_PUBLIC_ADMIN_PATH` |
| Файлы | Загрузка картинок в `public/uploads` через `POST /api/upload` |
| Оплата | **Не подключена.** Когда дойдёт — обсудить выбор провайдера и архитектуру |
| Тесты | **Нет**. Vitest/Playwright не установлены |
| CI/CD | **Нет.** Деплой описан в `DEPLOY.md` |
| Git | Репозиторий **не инициализирован**. `git init` ещё не делали |

## Структура

```
MyFirstProject/
├── data/catalog.db          ← единственное место хранения товаров
├── legacy-static/           ← старая статическая версия, НЕ удалять без явной команды
├── public/uploads/          ← загруженные изображения товаров
├── scripts/backup-db.mjs    ← ручной бэкап SQLite
├── src/
│   ├── app/
│   │   ├── admin/           ← админ-страницы
│   │   ├── api/             ← Route Handlers (products, upload)
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx         ← главная + JSON-LD
│   ├── components/          ← пока почти пусто
│   ├── lib/
│   │   ├── db.ts            ← singleton better-sqlite3 + DDL
│   │   ├── product-repository.ts
│   │   ├── products.ts
│   │   ├── admin-auth.ts
│   │   └── admin-path.ts
│   └── middleware.ts        ← защита /admin, скрытый путь
├── next.config.ts           ← security headers (X-Frame-Options и др.)
├── DEPLOY.md
└── README.md
```

## Текущая схема БД (SQLite)

Создаётся в `src/lib/db.ts` при старте процесса:

```sql
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT NOT NULL,
  price_rub   INTEGER NOT NULL,   -- копейки? или рубли целыми? см. правило ниже
  image_url   TEXT,
  bestseller  INTEGER NOT NULL DEFAULT 0,  -- 0/1
  created_at  INTEGER NOT NULL    -- unix ms
);
```

Правила работы со схемой:
- **Деньги**: поле `price_rub` хранит целое число рублей (без копеек). Если потребуются копейки — обсудить миграцию (хранить копейки `INTEGER` или `TEXT` для Decimal).
- **Время**: `INTEGER` unix-ms. Не менять без миграции.
- **Bestseller**: `INTEGER 0/1`, SQLite не имеет boolean.
- Любая новая колонка — через `ALTER TABLE` в `db.ts` после `CREATE TABLE` (см. существующий паттерн с `image_url`). До настоящих миграций — не разводить десятки `ALTER TABLE`, в какой-то момент перейти на нумерованные миграции.

## Override'ы поверх личных role-скилов

Когда сработает одна из ролей — она будет следовать своим инструкциям, но **в пределах этого проекта** действуют такие переопределения:

### `architect`
- Не предлагать Postgres/Prisma/Redis/BullMQ как «дефолт». Дефолт сейчас — SQLite + файл.
- Любое предложение сменить БД — только как ADR с явной причиной (масштаб, многопользовательская запись, поиск).
- Дробление на микросервисы **не нужно** на этой стадии.

### `frontend-engineer`
- Стилизация — `globals.css` и обычный CSS / CSS modules. **Не предлагай Tailwind**, пока не согласовано.
- Не вводить React Query / Zustand / RHF / Zod без явного согласия — сейчас их нет, и для масштаба проекта они избыточны.
- `next/image` и `next/link` — да, по правилам общей роли.

### `backend-engineer`
- API живёт в `src/app/api/*` Route Handlers. Никаких внешних backend-сервисов.
- Доступ к БД — только через `src/lib/product-repository.ts` (или новые repository-файлы рядом). **Не** дёргать `db` напрямую из Route Handler.
- Валидация входа — пока ручная (проверить тип, длины, диапазоны). Если становится муторно — предложить ввести Zod в одном месте, обсудить и тогда добавить.
- Идемпотентность для текущих операций (CRUD товара) **не нужна**. Появится при подключении оплаты.

### `database-engineer`
- Использовать better-sqlite3 синхронные `prepare`/`run`/`all`. Не имитировать «асинхронность».
- Транзакции — `db.transaction(fn)` из better-sqlite3.
- Индексы добавляем только под реальные `WHERE`/`ORDER BY` запросы, которые уже есть в коде.
- При добавлении новых сущностей (orders, customers) — **до** написания кода обсудить схему и инварианты.
- Бэкап — `npm run backup:db`. Перед опасной миграцией — снять бэкап вручную.

### `devops-engineer`
- Репозиторий ещё **не инициализирован**. Сейчас не настраивать GitHub Actions без явной просьбы.
- Когда дело дойдёт до деплоя — учитывать: SQLite-файл должен жить на постоянном диске (Vercel-serverless **не подходит**, нужен VPS/контейнер с persistent volume или managed DB).
- ENV: `ADMIN_PASSWORD`, `NEXT_PUBLIC_ADMIN_PATH` — оба обязательны в проде. `.env.example` коммитится без значений.

### `qa-engineer`
- Тестов сейчас нет. Не писать «закройте 70% покрытие за раз».
- Первый разумный шаг — **e2e Playwright** на 2–3 ключевых флоу (главная отдаёт каталог; админ логинится и создаёт товар; гость видит созданный товар), потом точечный unit на `product-repository`.
- До добавления тестов — обсудить, потому что это введёт новые зависимости и команды в `package.json`.

### `ux-designer`
- Дизайн-токены и компоненты, описанные в общем скиле, — справочный ориентир, не план «всё переделать».
- Любое крупное изменение интерфейса — отдельным запросом с явным согласием владельца.
- Сохранять читаемость существующего CSS, не вводить параллельный второй стиль (например, Tailwind рядом с `globals.css`).

## Жёсткие правила проекта

1. **Не удалять `legacy-static/`** — это резервная копия старой статической версии.
2. **Не коммитить `data/catalog.db`** — это рабочая БД с реальными товарами. Если нужен demo-набор — отдельный seed-скрипт.
3. **Не коммитить содержимое `public/uploads/`** — пользовательский контент.
4. **Не коммитить `.env.local`**. Образец секретов — только в `.env.example` без значений.
5. **Скрытый admin-путь не светить** в публичных артефактах: ссылках, README, логах.
6. **Не отключать security headers** в `next.config.ts` без обсуждения.
7. **Пакет-менеджер — npm**. Не предлагать «давайте переедем на pnpm» походя.

## Открытые направления (roadmap для контекста)

Это **не** то, что нужно делать сейчас, но агент должен знать, куда проект может двинуться, чтобы не закладывать решения, которые потом ломаются:

- Заказы и корзина (сейчас только витрина + добавление товаров админом).
- Платежи (российский эквайринг — YooKassa/Tinkoff, выбор не сделан).
- Хостинг с persistent volume для SQLite или миграция на Postgres, если появятся write-нагрузки и многопользовательская админка.
- Нумерованные миграции вместо `ALTER TABLE` в `db.ts` после первой реальной миграции.
- Git + минимальный CI (typecheck + lint + e2e на ключевых флоу).
- Тесты Playwright на главную и админку.

## Что нужно у пользователя уточнять

Прежде чем браться за нетривиальную задачу в этом проекте, проверь:

- [ ] Это меняет публичную витрину или админку?
- [ ] Это меняет схему `products` или вводит новую таблицу? (требует согласования)
- [ ] Это требует новой зависимости в `package.json`? (требует согласования)
- [ ] Это касается денег / оплаты? (отдельное обсуждение)
- [ ] Это касается секретов / admin-пути? (особо аккуратно)

Если ответ «да» хотя бы на один — задай 1–2 уточняющих вопроса до кода.
