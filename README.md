# LVL

Telegram Mini App: геймификация рутины, подписка в Telegram Stars, бот с напоминаниями.

- `src/shell.html` — публичная оболочка (заставка, оплата); `src/app.js` — приложение, отдаётся сервером только при доступе; `src/lessons.json`, `src/quests.json` — контент
- `server/` — бот и API (`/api/me`, `/api/sync`, `/api/invoice`, `/api/bot`, `/api/cron`, `/api/setup`, `/api/info`)
- `assets/` — статика (заставка для приветствия бота)
- `node build.js` собирает `.vercel/output` (Vercel Build Output API)

Переменные окружения: `BOT_TOKEN`, `CRON_SECRET`, `KV_REST_API_URL` + `KV_REST_API_TOKEN` (Upstash Redis).
Напоминания запускает внешний таймер: `GET /api/cron?key=CRON_SECRET` каждые 5 минут.
