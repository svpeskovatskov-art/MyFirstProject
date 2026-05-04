# Публикация в интернет (HTTPS + домен)

Ниже минимальный production-план для проекта с SQLite.

## 1) Подготовить сервер

- VPS с Ubuntu 22.04+
- Домен (A-запись на IP сервера)
- Node.js LTS 20+

## 2) Склонировать и запустить проект

```bash
git clone <your_repo_url>
cd MyFirstProject
npm install
npm run build
```

Запуск:

```bash
PORT=3000 npm run start
```

## 3) Настроить HTTPS (Caddy, самый простой вариант)

Установка Caddy и конфиг:

```caddyfile
your-domain.com {
  reverse_proxy 127.0.0.1:3000
}
```

Caddy автоматически выпустит и продлит SSL-сертификат.

## 4) Важные переменные

Создай `.env.local` на сервере:

```bash
ADMIN_PASSWORD=very_strong_password
NEXT_PUBLIC_ADMIN_PATH=/your-hidden-admin-path
```

## 5) Резервные копии БД

Ручной backup:

```bash
npm run backup:db
```

Файлы попадут в `backups/` с таймстампом.

Рекомендуется cron раз в сутки:

```bash
0 3 * * * cd /path/to/MyFirstProject && /usr/bin/npm run backup:db
```
