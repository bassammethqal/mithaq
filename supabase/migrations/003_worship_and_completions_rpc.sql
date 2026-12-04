-- ============================================================================
-- MITHAQ (ميثاق) - 003_worship_and_completions_rpc.sql
-- Secure RPC Functions for Recording & Cancelling Worship Completions
-- ============================================================================

CREATE OR REPLACE FUNCTION public.record_worship_completion(
  p_family_id UUID,
  p_worship_id UUID,
  p_log_date DATE,
  p_idempotency_key TEXT,
  p_note TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_timezone TEXT;
  v_today DATE;
  v_worship RECORD;
  v_has_assignments BOOLEAN;
  v_is_assigned BOOLEAN;
  v_existing_id UUID;
  v_completion_id UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user must be authenticated';
  END IF;

  -- 1. Verify active family membership
  IF NOT public.is_family_member(p_family_id) THEN
    RAISE EXCEPTION 'لست عضواً نشطاً في هذه العائلة';
  END IF;

  -- 2. Idempotency check
  SELECT id INTO v_existing_id
  FROM public.worship_completions
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    RETURN v_existing_id;
  END IF;

  -- 3. Get family timezone & today's date
  SELECT COALESCE(timezone, 'Asia/Riyadh') INTO v_timezone
  FROM public.family_settings
  WHERE family_id = p_family_id;

  v_today := (NOW() AT TIME ZONE COALESCE(v_timezone, 'Asia/Riyadh'))::DATE;

  -- 4. Verify 48-hour window (today, yesterday, day before yesterday)
  IF p_log_date > v_today OR p_log_date < (v_today - INTERVAL '2 days')::DATE THEN
    RAISE EXCEPTION 'يمكن تسجيل الإنجازات لليوم الحالي وآخر 48 ساعة فقط';
  END IF;

  -- 5. Verify worship exists, is active, belongs to family, and respects privacy
  SELECT * INTO v_worship
  FROM public.worships
  WHERE id = p_worship_id
    AND family_id = p_family_id
    AND is_active = TRUE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'العبادة غير موجودة أو غير مفعلة';
  END IF;

  IF v_worship.is_private = TRUE AND v_worship.created_by <> v_user_id THEN
    RAISE EXCEPTION 'لا تملك صلاحية تسجيل هذه العبادة الخاصة';
  END IF;

  -- 6. Verify assignment (if specific assignments exist, user must be assigned)
  SELECT EXISTS (
    SELECT 1 FROM public.worship_assignments
    WHERE worship_id = p_worship_id AND is_active = TRUE
  ) INTO v_has_assignments;

  IF v_has_assignments THEN
    SELECT EXISTS (
      SELECT 1 FROM public.worship_assignments
      WHERE worship_id = p_worship_id
        AND user_id = v_user_id
        AND is_active = TRUE
    ) INTO v_is_assigned;

    IF NOT v_is_assigned THEN
      RAISE EXCEPTION 'هذه العبادة غير مخصصة لك';
    END IF;
  END IF;

  -- 7. Upsert completion
  INSERT INTO public.worship_completions (
    family_id,
    worship_id,
    user_id,
    target_date,
    value,
    status,
    idempotency_key,
    completed_at,
    updated_at
  )
  VALUES (
    p_family_id,
    p_worship_id,
    v_user_id,
    p_log_date,
    v_worship.target_value,
    'completed',
    p_idempotency_key,
    NOW(),
    NOW()
  )
  ON CONFLICT (worship_id, user_id, target_date)
  DO UPDATE SET
    status = 'completed',
    idempotency_key = EXCLUDED.idempotency_key,
    updated_at = NOW()
  WHERE worship_completions.status = 'cancelled'
  RETURNING id INTO v_completion_id;

  -- If already completed on that date, return existing id without double-awarding points
  IF v_completion_id IS NULL THEN
    SELECT id INTO v_completion_id
    FROM public.worship_completions
    WHERE worship_id = p_worship_id
      AND user_id = v_user_id
      AND target_date = p_log_date;
    RETURN v_completion_id;
  END IF;

  -- 8. Record points in append-only ledger
  INSERT INTO public.points_ledger (
    family_id,
    user_id,
    completion_id,
    points_delta,
    reason
  )
  VALUES (
    p_family_id,
    v_user_id,
    v_completion_id,
    v_worship.points,
    COALESCE(NULLIF(TRIM(COALESCE(p_note, '')), ''), 'إنجاز عبادة: ' || v_worship.title)
  );

  RETURN v_completion_id;
END;
$$;

-- Cancel completion within 48h window & record negative points delta
CREATE OR REPLACE FUNCTION public.cancel_worship_completion(
  p_completion_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_comp RECORD;
  v_timezone TEXT;
  v_today DATE;
  v_points INTEGER;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: user must be authenticated';
  END IF;

  SELECT wc.*, w.points, w.title
  INTO v_comp
  FROM public.worship_completions wc
  JOIN public.worships w ON w.id = wc.worship_id
  WHERE wc.id = p_completion_id
    AND wc.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'سجل الإنجاز غير موجود';
  END IF;

  IF v_comp.status = 'cancelled' THEN
    RETURN TRUE;
  END IF;

  SELECT COALESCE(timezone, 'Asia/Riyadh') INTO v_timezone
  FROM public.family_settings
  WHERE family_id = v_comp.family_id;

  v_today := (NOW() AT TIME ZONE COALESCE(v_timezone, 'Asia/Riyadh'))::DATE;

  IF v_comp.target_date < (v_today - INTERVAL '2 days')::DATE THEN
    RAISE EXCEPTION 'انتهت مهلة الـ 48 ساعة للتراجع عن هذا الإنجاز';
  END IF;

  UPDATE public.worship_completions
  SET status = 'cancelled',
      updated_at = NOW()
  WHERE id = p_completion_id;

  -- Reverse points from ledger (use original awarded points if available)
  SELECT COALESCE(points_delta, v_comp.points) INTO v_points
  FROM public.points_ledger
  WHERE completion_id = p_completion_id
    AND points_delta > 0
  ORDER BY created_at DESC
  LIMIT 1;

  INSERT INTO public.points_ledger (
    family_id,
    user_id,
    completion_id,
    points_delta,
    reason
  )
  VALUES (
    v_comp.family_id,
    v_user_id,
    p_completion_id,
    -COALESCE(v_points, v_comp.points),
    'تراجع عن إنجاز: ' || v_comp.title
  );

  RETURN TRUE;
END;
$$;
