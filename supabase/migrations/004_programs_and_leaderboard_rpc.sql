-- ============================================================================
-- MITHAQ (ميثاق) - 004_programs_and_leaderboard_rpc.sql
-- Leaderboard RPC, Faith Programs RPCs, and Profile Privacy Column
-- ============================================================================

-- 1. Add hide_from_leaderboard to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS hide_from_leaderboard BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. Leaderboard RPC (Server-side calculation in PostgreSQL)
CREATE OR REPLACE FUNCTION public.get_family_leaderboard(
  p_family_id UUID,
  p_period TEXT DEFAULT 'weekly'
)
RETURNS TABLE (
  user_id UUID,
  full_name TEXT,
  total_points BIGINT,
  commitment_rate NUMERIC,
  current_streak INTEGER,
  is_hidden BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_timezone TEXT;
  v_today DATE;
  v_start_date DATE;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL OR NOT public.is_family_member(p_family_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT COALESCE(timezone, 'Asia/Riyadh') INTO v_timezone
  FROM public.family_settings
  WHERE family_id = p_family_id;

  v_today := (NOW() AT TIME ZONE COALESCE(v_timezone, 'Asia/Riyadh'))::DATE;

  IF p_period = 'weekly' THEN
    v_start_date := v_today - INTERVAL '6 days';
  ELSIF p_period = 'monthly' THEN
    v_start_date := v_today - INTERVAL '29 days';
  ELSE
    -- all_time: from family creation date
    SELECT created_at::DATE INTO v_start_date
    FROM public.families
    WHERE id = p_family_id;
    v_start_date := COALESCE(v_start_date, v_today - INTERVAL '30 days');
  END IF;

  RETURN QUERY
  WITH active_members AS (
    SELECT fm.user_id, p.full_name, p.hide_from_leaderboard
    FROM public.family_members fm
    JOIN public.profiles p ON p.id = fm.user_id
    WHERE fm.family_id = p_family_id
      AND fm.is_active = TRUE
  ),
  member_points AS (
    SELECT
      pl.user_id,
      COALESCE(SUM(pl.points_delta), 0)::BIGINT AS pts
    FROM public.points_ledger pl
    WHERE pl.family_id = p_family_id
      AND (pl.created_at AT TIME ZONE COALESCE(v_timezone, 'Asia/Riyadh'))::DATE >= v_start_date
      AND (pl.created_at AT TIME ZONE COALESCE(v_timezone, 'Asia/Riyadh'))::DATE <= v_today
    GROUP BY pl.user_id
  ),
  due_worships AS (
    SELECT
      am.user_id,
      w.id AS worship_id,
      GREATEST(1, (v_today - GREATEST(v_start_date, w.created_at::DATE) + 1))::INTEGER AS due_days
    FROM active_members am
    JOIN public.worships w ON w.family_id = p_family_id
      AND w.is_active = TRUE
      AND w.is_private = FALSE
      AND w.created_at::DATE <= v_today
    WHERE NOT EXISTS (
      SELECT 1 FROM public.worship_assignments wa
      WHERE wa.worship_id = w.id AND wa.is_active = TRUE
    )
    OR EXISTS (
      SELECT 1 FROM public.worship_assignments wa
      WHERE wa.worship_id = w.id AND wa.user_id = am.user_id AND wa.is_active = TRUE
    )
  ),
  member_due_totals AS (
    SELECT dw.user_id, COALESCE(SUM(dw.due_days), 0)::NUMERIC AS total_due
    FROM due_worships dw
    GROUP BY dw.user_id
  ),
  member_completed_totals AS (
    SELECT
      wc.user_id,
      COUNT(*)::NUMERIC AS total_done
    FROM public.worship_completions wc
    JOIN public.worships w ON w.id = wc.worship_id
    WHERE wc.family_id = p_family_id
      AND wc.status = 'completed'
      AND w.is_private = FALSE
      AND wc.target_date >= v_start_date
      AND wc.target_date <= v_today
    GROUP BY wc.user_id
  ),
  member_streaks AS (
    SELECT
      am.user_id,
      COALESCE((
        SELECT COUNT(*)::INTEGER
        FROM generate_series(0, 30) AS d(offset_day)
        WHERE EXISTS (
          SELECT 1 FROM public.worship_completions wc
          WHERE wc.family_id = p_family_id
            AND wc.user_id = am.user_id
            AND wc.status = 'completed'
            AND wc.target_date = (v_today - d.offset_day)
        )
        AND NOT EXISTS (
          SELECT 1
          FROM generate_series(0, d.offset_day) AS prev_d(p_day)
          WHERE NOT EXISTS (
            SELECT 1 FROM public.worship_completions wc2
            WHERE wc2.family_id = p_family_id
              AND wc2.user_id = am.user_id
              AND wc2.status = 'completed'
              AND wc2.target_date = (v_today - prev_d.p_day)
          )
        )
      ), 0) AS streak
    FROM active_members am
  )
  SELECT
    am.user_id,
    CASE
      WHEN am.hide_from_leaderboard AND am.user_id <> v_user_id THEN 'عضو (مخفي)'
      ELSE COALESCE(NULLIF(am.full_name, ''), 'عضو في ميثاق')
    END AS full_name,
    COALESCE(mp.pts, 0)::BIGINT AS total_points,
    CASE
      WHEN COALESCE(mdt.total_due, 0) = 0 THEN 0::NUMERIC
      ELSE LEAST(100, ROUND((COALESCE(mct.total_done, 0) / mdt.total_due) * 100, 1))
    END AS commitment_rate,
    COALESCE(ms.streak, 0)::INTEGER AS current_streak,
    (am.hide_from_leaderboard AND am.user_id <> v_user_id) AS is_hidden
  FROM active_members am
  LEFT JOIN member_points mp ON mp.user_id = am.user_id
  LEFT JOIN member_due_totals mdt ON mdt.user_id = am.user_id
  LEFT JOIN member_completed_totals mct ON mct.user_id = am.user_id
  LEFT JOIN member_streaks ms ON ms.user_id = am.user_id
  WHERE am.hide_from_leaderboard = FALSE OR am.user_id = v_user_id
  ORDER BY total_points DESC, commitment_rate DESC;
END;
$$;

-- 3. Create Faith Program RPC
CREATE OR REPLACE FUNCTION public.create_faith_program(
  p_family_id UUID,
  p_title TEXT,
  p_description TEXT DEFAULT NULL,
  p_start_date DATE DEFAULT CURRENT_DATE,
  p_end_date DATE DEFAULT (CURRENT_DATE + INTERVAL '30 days')::DATE,
  p_worship_ids UUID[] DEFAULT ARRAY[]::UUID[],
  p_member_ids UUID[] DEFAULT ARRAY[]::UUID[]
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_program_id UUID;
  v_wid UUID;
  v_mid UUID;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL OR NOT public.is_family_admin(p_family_id) THEN
    RAISE EXCEPTION 'فقط مسؤول العائلة يمكنه إنشاء برنامج إيماني';
  END IF;

  IF p_end_date < p_start_date THEN
    RAISE EXCEPTION 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية';
  END IF;

  INSERT INTO public.programs (
    family_id, title, description, start_date, end_date, created_by
  )
  VALUES (
    p_family_id,
    TRIM(p_title),
    NULLIF(TRIM(COALESCE(p_description, '')), ''),
    p_start_date,
    p_end_date,
    v_user_id
  )
  RETURNING id INTO v_program_id;

  IF array_length(p_worship_ids, 1) IS NOT NULL THEN
    FOREACH v_wid IN ARRAY p_worship_ids LOOP
      INSERT INTO public.program_worships (program_id, worship_id)
      VALUES (v_program_id, v_wid)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  IF array_length(p_member_ids, 1) IS NOT NULL THEN
    FOREACH v_mid IN ARRAY p_member_ids LOOP
      INSERT INTO public.program_members (program_id, user_id)
      VALUES (v_program_id, v_mid)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  INSERT INTO public.audit_logs (family_id, actor_id, action, entity_type, entity_id, metadata)
  VALUES (v_family_id, v_user_id, 'program_created', 'programs', v_program_id, jsonb_build_object('title', TRIM(p_title)));

  RETURN v_program_id;
END;
$$;

-- 4. Enroll Program Members RPC
CREATE OR REPLACE FUNCTION public.enroll_program_members(
  p_program_id UUID,
  p_member_ids UUID[]
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_family_id UUID;
  v_mid UUID;
BEGIN
  SELECT family_id INTO v_family_id
  FROM public.programs
  WHERE id = p_program_id;

  IF v_family_id IS NULL OR NOT public.is_family_admin(v_family_id) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  FOREACH v_mid IN ARRAY p_member_ids LOOP
    INSERT INTO public.program_members (program_id, user_id, is_active)
    VALUES (p_program_id, v_mid, TRUE)
    ON CONFLICT (program_id, user_id)
    DO UPDATE SET is_active = TRUE;
  END LOOP;

  RETURN TRUE;
END;
$$;
