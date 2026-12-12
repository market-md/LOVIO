-- ============================================================================
-- LOVIO — Migration 0002: Row Level Security (RLS), Helper Functions & Storage
-- ============================================================================

-- Helper functions (SECURITY DEFINER so RLS checks never suffer infinite recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND p.is_banned = FALSE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_couple_member(p_couple_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p_couple_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.couple_members cm
    WHERE cm.couple_id = p_couple_id
      AND cm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.my_couple_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT cm.couple_id
  FROM public.couple_members cm
  WHERE cm.user_id = auth.uid()
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.has_premium_plan(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subscriptions s
    WHERE s.user_id = p_user_id
      AND s.plan = 'premium'
      AND s.status IN ('active', 'trialing')
      AND (s.current_period_end IS NULL OR s.current_period_end > now())
  );
$$;

-- Enforce Free tier max 10 saved postcards for authenticated users
CREATE OR REPLACE FUNCTION public.enforce_postcard_plan_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF NEW.owner_id IS NOT NULL AND NOT public.has_premium_plan(NEW.owner_id) THEN
    SELECT COUNT(*) INTO v_count
    FROM public.postcards
    WHERE owner_id = NEW.owner_id;
    IF v_count >= 10 THEN
      RAISE EXCEPTION 'На тарифе Free доступно до 10 сохранённых сюрпризов. Перейдите на Premium.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_postcard_plan_limits ON public.postcards;
CREATE TRIGGER trg_enforce_postcard_plan_limits
  BEFORE INSERT ON public.postcards
  FOR EACH ROW EXECUTE FUNCTION public.enforce_postcard_plan_limits();

-- Enable RLS on ALL tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postcard_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surprise_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surprise_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.couple_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_rate_limits ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES POLICIES
CREATE POLICY "profiles_select_own_or_couple_or_admin" ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.couple_members cm1
      JOIN public.couple_members cm2 ON cm1.couple_id = cm2.couple_id
      WHERE cm1.user_id = auth.uid() AND cm2.user_id = profiles.id
    )
  );

CREATE POLICY "profiles_update_own" ON public.profiles
  FOR UPDATE USING (id = auth.uid() AND is_banned = FALSE)
  WITH CHECK (id = auth.uid());

-- 2. SUBSCRIPTIONS POLICIES
CREATE POLICY "subscriptions_select_own_or_admin" ON public.subscriptions
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

-- 3. COUPLES POLICIES
CREATE POLICY "couples_select_member_or_admin" ON public.couples
  FOR SELECT USING (public.is_couple_member(id) OR public.is_admin());

CREATE POLICY "couples_insert_authenticated" ON public.couples
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND created_by = auth.uid());

CREATE POLICY "couples_update_member" ON public.couples
  FOR UPDATE USING (public.is_couple_member(id))
  WITH CHECK (public.is_couple_member(id));

CREATE POLICY "couples_delete_member" ON public.couples
  FOR DELETE USING (public.is_couple_member(id) OR public.is_admin());

-- 4. COUPLE MEMBERS POLICIES
CREATE POLICY "couple_members_select_same_couple" ON public.couple_members
  FOR SELECT USING (public.is_couple_member(couple_id) OR user_id = auth.uid() OR public.is_admin());

CREATE POLICY "couple_members_insert_self_creator" ON public.couple_members
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.couples c
      WHERE c.id = couple_id AND c.created_by = auth.uid()
    )
  );

CREATE POLICY "couple_members_delete_self" ON public.couple_members
  FOR DELETE USING (user_id = auth.uid() OR public.is_admin());

-- 5. TEMPLATES POLICIES (Public read enabled templates, admin manage)
CREATE POLICY "templates_select_enabled" ON public.templates
  FOR SELECT USING (enabled = TRUE OR public.is_admin());

CREATE POLICY "templates_admin_write" ON public.templates
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 6. POSTCARDS POLICIES
-- NOTE: Public viewing by random token is handled strictly via Edge Function `public-surprise`
-- (using service_role + stripping internal UUIDs/hashes + checking unlock_at).
-- Therefore anon has ZERO direct SELECT access on `postcards` to prevent enumeration or leaks!
CREATE POLICY "postcards_select_owner_or_admin" ON public.postcards
  FOR SELECT USING (
    owner_id = auth.uid()
    OR public.is_admin()
  );

CREATE POLICY "postcards_insert_authenticated_owner" ON public.postcards
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND is_guest = FALSE
    AND owner_id = auth.uid()
    AND manage_token_hash IS NULL
    AND (couple_id IS NULL OR public.is_couple_member(couple_id))
  );

CREATE POLICY "postcards_update_owner_or_admin" ON public.postcards
  FOR UPDATE USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (
    (owner_id = auth.uid() AND is_guest = FALSE)
    OR public.is_admin()
  );

CREATE POLICY "postcards_delete_owner_or_admin" ON public.postcards
  FOR DELETE USING (owner_id = auth.uid() OR public.is_admin());

-- 7. POSTCARD MEDIA POLICIES
CREATE POLICY "postcard_media_select_owner_or_admin" ON public.postcard_media
  FOR SELECT USING (
    owner_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.postcards p
      WHERE p.id = postcard_id AND p.owner_id = auth.uid()
    )
    OR public.is_admin()
  );

CREATE POLICY "postcard_media_insert_owner" ON public.postcard_media
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND owner_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.postcards p
      WHERE p.id = postcard_id AND p.owner_id = auth.uid()
    )
  );

CREATE POLICY "postcard_media_delete_owner" ON public.postcard_media
  FOR DELETE USING (owner_id = auth.uid() OR public.is_admin());

-- 8. SURPRISE BOXES & SURPRISE MESSAGES POLICIES
CREATE POLICY "surprise_boxes_owner_or_admin" ON public.surprise_boxes
  FOR ALL USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

CREATE POLICY "surprise_messages_owner_or_admin" ON public.surprise_messages
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.surprise_boxes b
      WHERE b.id = box_id AND (b.owner_id = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.surprise_boxes b
      WHERE b.id = box_id AND (b.owner_id = auth.uid() OR public.is_admin())
    )
  );

-- 9. MEMORIES POLICIES (Strictly private to owner or couple members)
CREATE POLICY "memories_select_couple_or_owner" ON public.memories
  FOR SELECT USING (
    owner_id = auth.uid()
    OR public.is_couple_member(couple_id)
    OR public.is_admin()
  );

CREATE POLICY "memories_insert_owner" ON public.memories
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND owner_id = auth.uid()
    AND (couple_id IS NULL OR public.is_couple_member(couple_id))
  );

CREATE POLICY "memories_update_couple_or_owner" ON public.memories
  FOR UPDATE USING (owner_id = auth.uid() OR public.is_couple_member(couple_id))
  WITH CHECK (owner_id = auth.uid() OR public.is_couple_member(couple_id));

CREATE POLICY "memories_delete_couple_or_owner" ON public.memories
  FOR DELETE USING (owner_id = auth.uid() OR public.is_couple_member(couple_id) OR public.is_admin());

-- 10. COUPLE DATES POLICIES
CREATE POLICY "couple_dates_select_couple_or_owner" ON public.couple_dates
  FOR SELECT USING (
    owner_id = auth.uid()
    OR public.is_couple_member(couple_id)
  );

CREATE POLICY "couple_dates_insert_owner" ON public.couple_dates
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND owner_id = auth.uid()
    AND (couple_id IS NULL OR public.is_couple_member(couple_id))
  );

CREATE POLICY "couple_dates_delete_couple_or_owner" ON public.couple_dates
  FOR DELETE USING (owner_id = auth.uid() OR public.is_couple_member(couple_id));

-- 11. GAMES & GAME SESSIONS POLICIES
CREATE POLICY "games_select_active" ON public.games
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

-- Game sessions: creator/couple members can read & manage their sessions;
-- public join by code is served via Edge Function `public-surprise` / `couple-games`
CREATE POLICY "game_sessions_select_owner_or_couple" ON public.game_sessions
  FOR SELECT USING (
    creator_id = auth.uid()
    OR public.is_couple_member(couple_id)
    OR public.is_admin()
  );

CREATE POLICY "game_sessions_insert_owner" ON public.game_sessions
  FOR INSERT WITH CHECK (
    auth.uid() IS NOT NULL
    AND creator_id = auth.uid()
    AND (couple_id IS NULL OR public.is_couple_member(couple_id))
  );

CREATE POLICY "game_sessions_delete_owner" ON public.game_sessions
  FOR DELETE USING (creator_id = auth.uid() OR public.is_admin());

-- 12. NOTIFICATIONS POLICIES
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "notifications_delete_own" ON public.notifications
  FOR DELETE USING (user_id = auth.uid());

-- 13. REPORTS POLICIES
-- Submitting reports goes through Edge Function (rate-limited), or authenticated insert; only admins read/moderate
CREATE POLICY "reports_admin_all" ON public.reports
  FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 14. GUEST RATE LIMITS (No client access at all; service_role bypasses RLS)
CREATE POLICY "guest_rate_limits_no_client" ON public.guest_rate_limits
  FOR ALL USING (FALSE) WITH CHECK (FALSE);

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- Both buckets are PRIVATE (public = false):
--   - `private-memories`: accessible ONLY to owner / couple member via Signed URLs
--   - `postcard-media`: accessible ONLY to owner OR via Edge Function Signed URLs
--     after checking published / unblocked / future unlock_at status
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('postcard-media', 'postcard-media', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('private-memories', 'private-memories', FALSE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS for `postcard-media`:
-- Path convention for authenticated users: auth.uid()/<postcard_id>/<filename>
-- Path convention for guests (uploaded via Edge Function): guests/<postcard_id>/<filename>
CREATE POLICY "postcard_media_storage_select_owner"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'postcard-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "postcard_media_storage_insert_owner"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'postcard-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "postcard_media_storage_delete_owner"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'postcard-media'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage RLS for `private-memories`:
-- Path convention: <scope_id>/<filename> where <scope_id> is couple_id (if in couple) or auth.uid()
CREATE POLICY "private_memories_storage_select"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'private-memories'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        public.my_couple_id() IS NOT NULL
        AND (storage.foldername(name))[1] = public.my_couple_id()::text
      )
    )
  );

CREATE POLICY "private_memories_storage_insert"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'private-memories'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        public.my_couple_id() IS NOT NULL
        AND (storage.foldername(name))[1] = public.my_couple_id()::text
      )
    )
  );

CREATE POLICY "private_memories_storage_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'private-memories'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR (
        public.my_couple_id() IS NOT NULL
        AND (storage.foldername(name))[1] = public.my_couple_id()::text
      )
    )
  );
