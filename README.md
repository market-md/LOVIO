# LOVIO — Пространство для двоих

Романтическая веб-платформа для пар и гостевых сюрпризов, построенная на **React + TypeScript + Vite + Tailwind CSS + Framer Motion**, с **Supabase** в качестве единого Backend-as-a-Service и статическим хостингом на **GitHub Pages**.

---

## Архитектура безопасности и данных

- **Никакого Firebase**: проект полностью переведён на Supabase PostgreSQL, Supabase Auth, Supabase Storage и Supabase Edge Functions.
- **Только публичные ключи во frontend**: клиентский бандл использует исключительно `VITE_SUPABASE_URL` и публичный `VITE_SUPABASE_ANON_KEY`. Ключ `service_role` используется только внутри серверных Edge Functions.
- **Row Level Security (RLS)** включён на всех таблицах (`profiles`, `couples`, `couple_members`, `postcards`, `postcard_media`, `memories`, `couple_dates`, `surprise_boxes`, `surprise_messages`, `games`, `game_sessions`, `notifications`, `templates`, `reports`, `subscriptions`, `guest_rate_limits`).
- **Гостевой режим**: создание, редактирование и удаление гостевых открыток проходит через Edge Function `guest-surprises`. Секретный токен управления (`manageToken`) хранится в БД только как SHA-256 хеш и никогда не попадает в публичную ссылку `/#/card/:token`.
- **Проверка времени писем в будущее и приватных фото**: публичная открытка загружается через Edge Function `public-surprise`, которая на сервере проверяет `is_published`, `is_blocked`, `expires_at` и `unlock_at` и только после этого генерирует короткоживущие **Signed URLs** для приватных бакетов `postcard-media` и `private-memories`.
- **Админ-панель**: проверяется строго на сервере в Edge Function `admin-actions` по JWT пользователя и `profiles.role = 'admin'`.

---

## Настройка Supabase

1. Создайте проект в [Supabase Dashboard](https://supabase.com/dashboard).
2. В разделе **SQL Editor** последовательно выполните файлы:
   - `supabase/migrations/0001_lovio_schema.sql`
   - `supabase/migrations/0002_lovio_rls_and_storage.sql`
3. В разделе **Authentication → Providers** убедитесь, что включён вход по **Email** (email/password).
4. Установите [Supabase CLI](https://supabase.com/docs/guides/cli), выполните вход и задеплойте Edge Functions:
   ```bash
   supabase login
   supabase link --project-ref <ВАШ_PROJECT_REF>
   supabase functions deploy guest-surprises --no-verify-jwt
   supabase functions deploy public-surprise --no-verify-jwt
   supabase functions deploy couple-invites --no-verify-jwt
   supabase functions deploy admin-actions --no-verify-jwt
   ```
   *(Каждая функция сама проверяет JWT внутри через `supabase.auth.getUser(jwt)`, где это требуется, а гостевые и публичные действия защищены rate limiting и криптографическими токенами.)*
5. Назначьте первого администратора в SQL Editor (после его регистрации):
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'admin@example.com';
   ```

---

## Локальный запуск

```bash
cp .env.example .env
# Заполните VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Если переменные `.env` ещё не заполнены, интерфейс честно сообщит об этом и предложит включить ознакомительный **Demo Mode (только в памяти вкладки)** без подмены облачного сохранения.

---

## Публикация на GitHub Pages

1. Загрузите репозиторий на GitHub (ветка `main`).
2. В настройках репозитория откройте **Settings → Pages → Build and deployment → Source** и выберите **GitHub Actions**.
3. Откройте **Settings → Secrets and variables → Actions → Variables** и добавьте публичные переменные:
   - `VITE_SUPABASE_URL` — URL вашего проекта Supabase
   - `VITE_SUPABASE_ANON_KEY` — публичный `anon` ключ Supabase
4. Сделайте `git push origin main` — workflow `.github/workflows/deploy.yml` автоматически вычислит `VITE_BASE_PATH` под имя репозитория, соберёт `dist/` (с `HashRouter` и `404.html`) и опубликует сайт на GitHub Pages.
