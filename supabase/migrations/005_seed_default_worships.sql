-- ============================================================================
-- MITHAQ (ميثاق) - 005_seed_default_worships.sql
-- Seed default daily worships automatically when creating a new family
-- ============================================================================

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
  v_worship_id UUID;
  v_default RECORD;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user must be authenticated';
  END IF;

  IF TRIM(COALESCE(p_name, '')) = '' THEN
    RAISE EXCEPTION 'اسم العائلة مطلوب';
  END IF;

  -- Ensure profile exists to prevent FK errors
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

  -- 5. Seed default daily worships for the new family
  FOR v_default IN
    SELECT * FROM (VALUES
      ('صلاة الفجر', 'fard'::public.worship_category, 20),
      ('صلاة الظهر', 'fard'::public.worship_category, 15),
      ('صلاة العصر', 'fard'::public.worship_category, 15),
      ('صلاة المغرب', 'fard'::public.worship_category, 15),
      ('صلاة العشاء', 'fard'::public.worship_category, 15),
      ('أذكار الصباح', 'dhikr'::public.worship_category, 10),
      ('أذكار المساء', 'dhikr'::public.worship_category, 10),
      ('ورد القرآن اليومي', 'quran'::public.worship_category, 15)
    ) AS t(title, category, points)
  LOOP
    INSERT INTO public.worships (
      family_id, title, category, type, target_value, points, is_private, created_by, is_active
    )
    VALUES (
      v_family_id, v_default.title, v_default.category, 'boolean', 1, v_default.points, FALSE, v_user_id, TRUE
    )
    RETURNING id INTO v_worship_id;

    INSERT INTO public.worship_schedules (worship_id, frequency)
    VALUES (v_worship_id, 'daily');
  END LOOP;

  -- 6. Audit log
  INSERT INTO public.audit_logs (family_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_family_id, v_user_id, 'family_created', 'families', v_family_id, jsonb_build_object('name', TRIM(p_name)));

  RETURN jsonb_build_object(
    'family_id', v_family_id,
    'invite_code', v_invite_code
  );
END;
$$;
