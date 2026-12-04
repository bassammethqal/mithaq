-- ============================================================================
-- MITHAQ (ميثاق) - 001_initial_schema.sql
-- 15 Tables, ENUMs, Constraints, Triggers, and Secure RPC Functions
-- ============================================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMs
-- ============================================================================
CREATE TYPE public.family_role AS ENUM ('admin', 'member');

CREATE TYPE public.worship_category AS ENUM (
  'fard',      -- فرائض
  'nafilah',   -- نوافل
  'quran',     -- قرآن
  'dhikr',     -- أذكار
  'charity',   -- صدقة
  'other'      -- أخرى
);

CREATE TYPE public.worship_type AS ENUM ('boolean', 'quantity');

CREATE TYPE public.worship_frequency AS ENUM ('daily', 'weekly', 'custom');

CREATE TYPE public.completion_status AS ENUM ('completed', 'cancelled');

-- ============================================================================
-- 2. TABLES (15 Tables)
-- ============================================================================

-- 1. profiles
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  is_platform_owner BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. families
CREATE TABLE public.families (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. family_members (Many-to-Many)
CREATE TABLE public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.family_role NOT NULL DEFAULT 'member',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  UNIQUE (family_id, user_id)
);

-- 4. family_invites
CREATE TABLE public.family_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  max_uses INTEGER,
  uses_count INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. worships
CREATE TABLE public.worships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category public.worship_category NOT NULL DEFAULT 'other',
  type public.worship_type NOT NULL DEFAULT 'boolean',
  unit TEXT,
  target_value NUMERIC(10, 2) NOT NULL DEFAULT 1,
  points INTEGER NOT NULL DEFAULT 10,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. worship_assignments
CREATE TABLE public.worship_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worship_id UUID NOT NULL REFERENCES public.worships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (worship_id, user_id)
);

-- 7. worship_schedules
CREATE TABLE public.worship_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worship_id UUID NOT NULL REFERENCES public.worships(id) ON DELETE CASCADE,
  frequency public.worship_frequency NOT NULL DEFAULT 'daily',
  days_of_week INTEGER[],
  start_date DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date DATE
);

-- 8. worship_completions
CREATE TABLE public.worship_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  worship_id UUID NOT NULL REFERENCES public.worships(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_date DATE NOT NULL,
  value NUMERIC(10, 2) NOT NULL DEFAULT 1,
  status public.completion_status NOT NULL DEFAULT 'completed',
  idempotency_key TEXT NOT NULL UNIQUE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (worship_id, user_id, target_date)
);

-- 9. programs
CREATE TABLE public.programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_by UUID NOT NULL REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. program_worships
CREATE TABLE public.program_worships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  worship_id UUID NOT NULL REFERENCES public.worships(id) ON DELETE CASCADE,
  bonus_points INTEGER NOT NULL DEFAULT 0,
  UNIQUE (program_id, worship_id)
);

-- 11. program_members
CREATE TABLE public.program_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (program_id, user_id)
);

-- 12. points_ledger (Append-only historical points)
CREATE TABLE public.points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  completion_id UUID REFERENCES public.worship_completions(id) ON DELETE SET NULL,
  points_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. family_settings (1:1 with families)
CREATE TABLE public.family_settings (
  family_id UUID PRIMARY KEY REFERENCES public.families(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'Asia/Riyadh',
  allow_48h_edit BOOLEAN NOT NULL DEFAULT TRUE,
  show_leaderboard_points BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. audit_logs (Append-only)
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. notifications
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id UUID NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. TRIGGERS
-- ============================================================================

-- Auto-create profile on auth.users signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 4. SECURE RPC FUNCTIONS (Transactional)
-- ============================================================================

-- Create family + admin membership + default settings + initial invite code
CREATE OR REPLACE FUNCTION public.create_family_with_setup(
  p_name TEXT,
  p_description TEXT DEFAULT NULL,
  p_timezone TEXT DEFAULT 'Asia/Riyadh'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_family_id UUID;
  v_invite_code TEXT;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user must be authenticated';
  END IF;

  IF TRIM(COALESCE(p_name, '')) = '' THEN
    RAISE EXCEPTION 'Family name is required';
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id)
  VALUES (v_user_id)
  ON CONFLICT (id) DO NOTHING;

  -- 1. Create family
  INSERT INTO public.families (name, description, created_by)
  VALUES (TRIM(p_name), NULLIF(TRIM(COALESCE(p_description, '')), ''), v_user_id)
  RETURNING id INTO v_family_id;

  -- 2. Add creator as admin
  INSERT INTO public.family_members (family_id, user_id, role, is_active)
  VALUES (v_family_id, v_user_id, 'admin', TRUE);

  -- 3. Create default family_settings
  INSERT INTO public.family_settings (family_id, timezone)
  VALUES (v_family_id, COALESCE(NULLIF(TRIM(p_timezone), ''), 'Asia/Riyadh'));

  -- 4. Generate unique 8-character uppercase invite code
  v_invite_code := UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 8));

  INSERT INTO public.family_invites (family_id, code, created_by, is_active)
  VALUES (v_family_id, v_invite_code, v_user_id, TRUE);

  -- 5. Audit log
  INSERT INTO public.audit_logs (family_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_family_id, v_user_id, 'family_created', 'families', v_family_id, jsonb_build_object('name', TRIM(p_name)));

  RETURN jsonb_build_object(
    'family_id', v_family_id,
    'invite_code', v_invite_code
  );
END;
$$;

-- Join family by invite code
CREATE OR REPLACE FUNCTION public.join_family_by_invite(p_code TEXT)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_invite RECORD;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user must be authenticated';
  END IF;

  SELECT * INTO v_invite
  FROM public.family_invites
  WHERE code = UPPER(TRIM(COALESCE(p_code, '')))
    AND is_active = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'رمز الدعوة غير صالح أو غير نشط';
  END IF;

  IF v_invite.expires_at IS NOT NULL AND v_invite.expires_at < NOW() THEN
    RAISE EXCEPTION 'انتهت صلاحية رمز الدعوة';
  END IF;

  IF v_invite.max_uses IS NOT NULL AND v_invite.uses_count >= v_invite.max_uses THEN
    RAISE EXCEPTION 'تم استهلاك الحد الأقصى لاستخدام رمز الدعوة';
  END IF;

  -- Ensure profile exists
  INSERT INTO public.profiles (id)
  VALUES (v_user_id)
  ON CONFLICT (id) DO NOTHING;

  -- Add or reactivate membership
  INSERT INTO public.family_members (family_id, user_id, role, is_active, joined_at, left_at)
  VALUES (v_invite.family_id, v_user_id, 'member', TRUE, NOW(), NULL)
  ON CONFLICT (family_id, user_id)
  DO UPDATE SET
    is_active = TRUE,
    left_at = NULL,
    joined_at = CASE WHEN family_members.is_active = FALSE THEN NOW() ELSE family_members.joined_at END;

  -- Increment uses_count
  UPDATE public.family_invites
  SET uses_count = uses_count + 1
  WHERE id = v_invite.id;

  -- Audit log
  INSERT INTO public.audit_logs (family_id, actor_id, action, entity_type, entity_id)
  VALUES (v_invite.family_id, v_user_id, 'member_joined', 'family_members', v_user_id);

  RETURN v_invite.family_id;
END;
$$;
