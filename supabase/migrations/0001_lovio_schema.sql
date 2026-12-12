-- ============================================================================
-- LOVIO — Migration 0001: Core PostgreSQL Schema
-- All tables, UUID primary keys, foreign keys, constraints, indexes, triggers
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Helper trigger for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  privacy_public_profile BOOLEAN NOT NULL DEFAULT FALSE,
  privacy_allow_partner_notify BOOLEAN NOT NULL DEFAULT TRUE,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  consent_accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-service users from elevating role or clearing ban via client update
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Forbidden: role cannot be modified from client';
    END IF;
    IF NEW.is_banned IS DISTINCT FROM OLD.is_banned THEN
      RAISE EXCEPTION 'Forbidden: is_banned cannot be modified from client';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_protect_privileged
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- 2. SUBSCRIPTIONS (Free / Premium architecture without fake payments)
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'premium')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
  provider TEXT NOT NULL DEFAULT 'prepared',
  external_customer_id TEXT,
  external_subscription_id TEXT,
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_plan ON public.subscriptions(user_id, plan);

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent client from self-upgrading subscription plan without server billing verification
CREATE OR REPLACE FUNCTION public.protect_subscription_billing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF NEW.plan IS DISTINCT FROM OLD.plan OR NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Billing updates require verified server-side webhook or admin action';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_subscriptions_protect_billing
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.protect_subscription_billing();

-- Auto-create profile & free subscription when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name TEXT;
BEGIN
  v_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'user@lovio'), '@', 1)
  );
  v_name := left(v_name, 80);

  INSERT INTO public.profiles (id, email, name, role, consent_accepted_at)
  VALUES (NEW.id, lower(NEW.email), v_name, 'user', now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subscriptions (user_id, plan, status, provider)
  VALUES (NEW.id, 'free', 'active', 'prepared')
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.notifications (user_id, title, body, kind, link)
  VALUES (
    NEW.id,
    'Добро пожаловать в LOVIO',
    'Создайте первую волшебную открытку или пригласите партнёра в общее пространство.',
    'system',
    '/create/card'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. COUPLES
CREATE TABLE IF NOT EXISTS public.couples (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 100),
  started_at DATE NOT NULL DEFAULT CURRENT_DATE,
  invite_code TEXT UNIQUE,
  invite_expires_at TIMESTAMPTZ,
  privacy_shared_only BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_couples_invite_code ON public.couples(invite_code) WHERE invite_code IS NOT NULL;

CREATE TRIGGER trg_couples_updated_at
  BEFORE UPDATE ON public.couples
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. COUPLE MEMBERS
CREATE TABLE IF NOT EXISTS public.couple_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  couple_id UUID NOT NULL REFERENCES public.couples(id) ON DELETE CASCADE,
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('creator', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (couple_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_couple_members_couple ON public.couple_members(couple_id);
CREATE INDEX IF NOT EXISTS idx_couple_members_user ON public.couple_members(user_id);

-- 5. TEMPLATES
CREATE TABLE IF NOT EXISTS public.templates (
  id TEXT PRIMARY KEY,
  name_ru TEXT NOT NULL,
  name_ro TEXT NOT NULL,
  name_en TEXT NOT NULL,
  subtitle_ru TEXT NOT NULL,
  default_title_ru TEXT NOT NULL,
  default_message_ru TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'free' CHECK (tier IN ('free', 'premium')),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  accent_hex TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_templates_updated_at
  BEFORE UPDATE ON public.templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.templates (id, name_ru, name_ro, name_en, subtitle_ru, default_title_ru, default_message_ru, tier, enabled, accent_hex, sort_order)
VALUES
  ('love', 'Любовь', 'Dragoste', 'Love', 'Признания и нежные слова для самого близкого человека', 'Ты — мой самый тёплый дом', 'Иногда среди обычных дней я останавливаюсь на секунду и понимаю, как мне повезло встретить именно тебя.', 'free', TRUE, '#C85C78', 1),
  ('miss', 'Скучаю', 'Mi-e dor', 'Miss You', 'Когда между вами километры, но мысли рядом', 'Считаю часы до нашей встречи', 'Сегодня город кажется чуть тише без тебя. Скорее обниму тебя по-настоящему.', 'free', TRUE, '#7A69A6', 2),
  ('morning', 'Доброе утро', 'Bună dimineața', 'Good Morning', 'Лёгкое пожелание прекрасного дня с первым кофе', 'Доброе утро, моё солнце', 'Пусть этот день начнётся с мягкого света, вкусного кофе и уверенности, что тебя очень любят.', 'free', TRUE, '#D17A6F', 3),
  ('night', 'Спокойной ночи', 'Noapte bună', 'Good Night', 'Тёплое объятие перед сном и самые добрые сны', 'Сладких снов, родная душа', 'Оставь все заботы за порогом сегодняшнего дня. Завтра нас ждёт ещё один день вдвоём.', 'free', TRUE, '#5D527F', 4),
  ('anniversary', 'Годовщина', 'Aniversare', 'Anniversary', 'Особая дата вашей истории и тёплые итоги', 'Ещё один год нашей маленькой вселенной', 'Столько моментов, смеха и общих мечтаний уже позади — и ещё больше впереди.', 'premium', TRUE, '#A6425D', 5),
  ('apology', 'Извинение', 'Îmi pare rău', 'Apology', 'Искренний шаг навстречу и слова от сердца', 'Прости меня, пожалуйста', 'Ты важнее любой гордости и споров. Давай обнимемся и поговорим спокойно.', 'free', TRUE, '#8C6E7C', 6),
  ('birthday', 'День рождения', 'La mulți ani', 'Birthday', 'Праздничное письмо с самыми светлыми пожеланиями', 'С днём рождения, моё счастье!', 'Пусть каждый твой день будет наполнен тем же светом, который ты приносишь в мою жизнь.', 'premium', TRUE, '#C25978', 7),
  ('just_because', 'Просто так', 'Pur și simplu', 'Just Because', 'Неожиданный знак внимания без всякого повода', 'Письмо без повода — просто о любви', 'Для того чтобы сказать «я люблю тебя», не нужен праздник в календаре.', 'free', TRUE, '#B86B82', 8)
ON CONFLICT (id) DO NOTHING;

-- 6. POSTCARDS (Cards, Future Letters, 100 Reasons, Secret Boxes, Virtual Gifts, Custom Pages)
CREATE TABLE IF NOT EXISTS public.postcards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_token TEXT NOT NULL UNIQUE CHECK (char_length(public_token) >= 12 AND char_length(public_token) <= 96),
  manage_token_hash TEXT,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id UUID REFERENCES public.couples(id) ON DELETE SET NULL,
  is_guest BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  type TEXT NOT NULL DEFAULT 'card' CHECK (type IN ('card', 'future_letter', 'reasons_book', 'secret_box', 'virtual_gift', 'custom_page')),
  category TEXT NOT NULL DEFAULT 'love' REFERENCES public.templates(id) ON UPDATE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  recipient_name TEXT NOT NULL CHECK (char_length(trim(recipient_name)) BETWEEN 1 AND 80),
  sender_name TEXT NOT NULL CHECK (char_length(trim(sender_name)) BETWEEN 1 AND 80),
  message TEXT NOT NULL DEFAULT '' CHECK (char_length(message) <= 8000),
  theme TEXT NOT NULL DEFAULT 'blush' CHECK (theme IN ('blush', 'lavender', 'ivory', 'velvet')),
  animation TEXT NOT NULL DEFAULT 'petals' CHECK (animation IN ('none', 'petals', 'hearts', 'stars')),
  music TEXT NOT NULL DEFAULT 'waltz' CHECK (music IN ('none', 'waltz', 'lullaby', 'twilight')),
  unlock_at TIMESTAMPTZ,
  reasons JSONB,
  gift_kind TEXT CHECK (gift_kind IS NULL OR gift_kind IN ('bouquet', 'star', 'plush', 'polaroid', 'heart_locket')),
  gift_meta TEXT CHECK (gift_meta IS NULL OR char_length(gift_meta) <= 240),
  blocks JSONB,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  opened_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_postcard_owner_or_guest CHECK (
    (is_guest = TRUE AND owner_id IS NULL AND manage_token_hash IS NOT NULL)
    OR (is_guest = FALSE AND owner_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_postcards_public_token ON public.postcards(public_token);
CREATE INDEX IF NOT EXISTS idx_postcards_manage_hash ON public.postcards(manage_token_hash) WHERE manage_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_postcards_owner ON public.postcards(owner_id, created_at DESC) WHERE owner_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_postcards_expires ON public.postcards(expires_at) WHERE expires_at IS NOT NULL;

CREATE TRIGGER trg_postcards_updated_at
  BEFORE UPDATE ON public.postcards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. POSTCARD MEDIA (Protected Storage paths linked to postcards)
CREATE TABLE IF NOT EXISTS public.postcard_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  postcard_id UUID NOT NULL REFERENCES public.postcards(id) ON DELETE CASCADE,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_postcard_media_postcard ON public.postcard_media(postcard_id, sort_order);

-- 8. SURPRISE BOXES
CREATE TABLE IF NOT EXISTS public.surprise_boxes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  postcard_id UUID NOT NULL UNIQUE REFERENCES public.postcards(id) ON DELETE CASCADE,
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id UUID REFERENCES public.couples(id) ON DELETE SET NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_surprise_boxes_postcard ON public.surprise_boxes(postcard_id);

CREATE TRIGGER trg_surprise_boxes_updated_at
  BEFORE UPDATE ON public.surprise_boxes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. SURPRISE MESSAGES
CREATE TABLE IF NOT EXISTS public.surprise_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  box_id UUID NOT NULL REFERENCES public.surprise_boxes(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(trim(label)) BETWEEN 1 AND 90),
  message TEXT NOT NULL CHECK (char_length(trim(message)) BETWEEN 1 AND 1500),
  is_opened BOOLEAN NOT NULL DEFAULT FALSE,
  opened_at TIMESTAMPTZ,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_surprise_messages_box ON public.surprise_messages(box_id, sort_order);

-- 10. MEMORIES (Private Couple Photo Albums)
CREATE TABLE IF NOT EXISTS public.memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id UUID REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 140),
  caption TEXT NOT NULL DEFAULT '' CHECK (char_length(caption) <= 2000),
  memory_date DATE NOT NULL DEFAULT CURRENT_DATE,
  location TEXT CHECK (location IS NULL OR char_length(location) <= 100),
  tag TEXT NOT NULL DEFAULT 'Момент' CHECK (char_length(tag) <= 40),
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg' CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  size_bytes INTEGER NOT NULL DEFAULT 1024 CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_memories_owner ON public.memories(owner_id, memory_date DESC);
CREATE INDEX IF NOT EXISTS idx_memories_couple ON public.memories(couple_id, memory_date DESC) WHERE couple_id IS NOT NULL;

-- 11. COUPLE DATES
CREATE TABLE IF NOT EXISTS public.couple_dates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  couple_id UUID REFERENCES public.couples(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  event_date DATE NOT NULL,
  kind TEXT NOT NULL DEFAULT 'other' CHECK (kind IN ('met', 'anniversary', 'birthday', 'meeting', 'other')),
  remind_days_before INTEGER NOT NULL DEFAULT 3 CHECK (remind_days_before BETWEEN 0 AND 30),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_couple_dates_owner ON public.couple_dates(owner_id, event_date);
CREATE INDEX IF NOT EXISTS idx_couple_dates_couple ON public.couple_dates(couple_id, event_date) WHERE couple_id IS NOT NULL;

-- 12. GAMES (Catalog of romantic game modes)
CREATE TABLE IF NOT EXISTS public.games (
  id TEXT PRIMARY KEY,
  mode TEXT NOT NULL UNIQUE CHECK (mode IN ('know_me', 'truth_or_dare', 'romantic_qa', 'guess_partner', 'random_task')),
  title_ru TEXT NOT NULL,
  description_ru TEXT NOT NULL,
  default_prompts JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.games (id, mode, title_ru, description_ru, default_prompts)
VALUES
  ('know_me', 'know_me', 'Насколько хорошо ты меня знаешь?', 'Викторина о любимых привычках, мечтах и мелочах вашей пары.', '["Какой напиток я заказываю первым делом утром?", "Куда я мечтаю полететь на нашу следующую годовщину?", "Какой твой жест растапливает моё сердце за секунду?"]'::jsonb),
  ('truth_or_dare', 'truth_or_dare', 'Правда или действие для двоих', 'Тёплые искренние вопросы и нежные задания без неловкости.', '["Назови момент, когда ты понял(а), что влюбился(ась) по-настоящему.", "Оставь тёплую записку в кармане или сумке партнёра сегодня.", "Какая наша общая песня сразу напоминает обо мне?"]'::jsonb),
  ('romantic_qa', 'romantic_qa', 'Романтические вопросы', 'Глубокие разговоры о чувствах, планах и воспоминаниях.', '["Какое наше свидание ты хотел(а) бы пережить заново?", "Что в наших отношениях даёт тебе ощущение дома?", "Какую новую традицию мы могли бы начать в этом месяце?"]'::jsonb),
  ('guess_partner', 'guess_partner', 'Угадай выбор партнёра', 'Проверьте, насколько совпадут ваши ответы на бытовые и романтические дилеммы.', '["Идеальный выходной: утренний кофе в городе или плед и кино дома?", "Подарок-впечатление или письмо от руки?", "Спонтанная поездка на выходные или тщательно спланированный уикенд?"]'::jsonb),
  ('random_task', 'random_task', 'Романтический квест дня', 'Небольшие задания заботы друг о друге на сегодняшний вечер.', '["Приготовь любимый напиток партнёра и вручи его с объятиями.", "Сделай три искренних комплимента, глядя в глаза."] '::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 13. GAME SESSIONS
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id TEXT NOT NULL REFERENCES public.games(id) ON DELETE RESTRICT,
  code TEXT NOT NULL UNIQUE CHECK (char_length(code) BETWEEN 4 AND 24),
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120),
  creator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  couple_id UUID REFERENCES public.couples(id) ON DELETE SET NULL,
  creator_name TEXT NOT NULL CHECK (char_length(trim(creator_name)) BETWEEN 1 AND 80),
  partner_name TEXT CHECK (partner_name IS NULL OR char_length(partner_name) <= 80),
  questions JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'completed')),
  score INTEGER CHECK (score IS NULL OR (score >= 0 AND score <= 100)),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_game_sessions_code ON public.game_sessions(code);
CREATE INDEX IF NOT EXISTS idx_game_sessions_creator ON public.game_sessions(creator_id) WHERE creator_id IS NOT NULL;

CREATE TRIGGER trg_game_sessions_updated_at
  BEFORE UPDATE ON public.game_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 14. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) <= 160),
  body TEXT NOT NULL CHECK (char_length(body) <= 600),
  kind TEXT NOT NULL DEFAULT 'system' CHECK (kind IN ('invite', 'letter_unlocked', 'memory', 'game', 'system')),
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, created_at DESC);

-- 15. REPORTS
CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  postcard_id UUID NOT NULL REFERENCES public.postcards(id) ON DELETE CASCADE,
  public_token TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (char_length(trim(reason)) BETWEEN 3 AND 500),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status, created_at DESC);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 16. GUEST RATE LIMITS (Service-role only, protects Edge Functions from spam)
CREATE TABLE IF NOT EXISTS public.guest_rate_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_guest_rate_limits_lookup ON public.guest_rate_limits(ip_hash, action, created_at DESC);
