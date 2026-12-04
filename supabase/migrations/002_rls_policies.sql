-- ============================================================================
-- MITHAQ (ميثاق) - 002_rls_policies.sql
-- Row Level Security (RLS) & SECURITY DEFINER Helpers
-- ============================================================================

-- ============================================================================
-- 1. HELPER FUNCTIONS (Avoid Infinite Recursion)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_family_member(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_family_admin(p_family_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.family_members
    WHERE family_id = p_family_id
      AND user_id = auth.uid()
      AND role = 'admin'
      AND is_active = TRUE
  );
$$;

-- ============================================================================
-- 2. ENABLE RLS ON ALL 15 TABLES
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worship_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worship_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.worship_completions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program_worships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.program_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 3. POLICIES
-- ============================================================================

-- 1. profiles
CREATE POLICY "profiles_select_self_or_family_mate" ON public.profiles
  FOR SELECT USING (
    id = auth.uid()
    OR EXISTS (
      SELECT 1
      FROM public.family_members fm1
      JOIN public.family_members fm2 ON fm1.family_id = fm2.family_id
      WHERE fm1.user_id = auth.uid()
        AND fm2.user_id = profiles.id
        AND fm1.is_active = TRUE
        AND fm2.is_active = TRUE
    )
  );

CREATE POLICY "profiles_update_self" ON public.profiles
  FOR UPDATE USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 2. families
CREATE POLICY "families_select_member" ON public.families
  FOR SELECT USING (public.is_family_member(id));

CREATE POLICY "families_update_admin" ON public.families
  FOR UPDATE USING (public.is_family_admin(id))
  WITH CHECK (public.is_family_admin(id));

-- 3. family_members
CREATE POLICY "family_members_select_member" ON public.family_members
  FOR SELECT USING (public.is_family_member(family_id));

CREATE POLICY "family_members_update_admin" ON public.family_members
  FOR UPDATE USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

-- 4. family_invites
CREATE POLICY "family_invites_select_member" ON public.family_invites
  FOR SELECT USING (public.is_family_member(family_id));

CREATE POLICY "family_invites_insert_admin" ON public.family_invites
  FOR INSERT WITH CHECK (public.is_family_admin(family_id));

CREATE POLICY "family_invites_update_admin" ON public.family_invites
  FOR UPDATE USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

-- 5. worships (Respect is_private: only creator can see private worships)
CREATE POLICY "worships_select_member_respect_private" ON public.worships
  FOR SELECT USING (
    public.is_family_member(family_id)
    AND (is_private = FALSE OR created_by = auth.uid())
  );

CREATE POLICY "worships_insert_admin_or_private_self" ON public.worships
  FOR INSERT WITH CHECK (
    public.is_family_member(family_id)
    AND (
      public.is_family_admin(family_id)
      OR (is_private = TRUE AND created_by = auth.uid())
    )
  );

CREATE POLICY "worships_update_admin_or_private_self" ON public.worships
  FOR UPDATE USING (
    (public.is_family_admin(family_id) AND is_private = FALSE)
    OR (is_private = TRUE AND created_by = auth.uid())
  );

-- 6. worship_assignments
CREATE POLICY "worship_assignments_select_member" ON public.worship_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.worships w
      WHERE w.id = worship_assignments.worship_id
        AND public.is_family_member(w.family_id)
        AND (w.is_private = FALSE OR w.created_by = auth.uid())
    )
  );

CREATE POLICY "worship_assignments_manage_admin" ON public.worship_assignments
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.worships w
      WHERE w.id = worship_assignments.worship_id
        AND public.is_family_admin(w.family_id)
        AND w.is_private = FALSE
    )
  );

-- 7. worship_schedules
CREATE POLICY "worship_schedules_select_member" ON public.worship_schedules
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.worships w
      WHERE w.id = worship_schedules.worship_id
        AND public.is_family_member(w.family_id)
        AND (w.is_private = FALSE OR w.created_by = auth.uid())
    )
  );

CREATE POLICY "worship_schedules_manage_admin" ON public.worship_schedules
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.worships w
      WHERE w.id = worship_schedules.worship_id
        AND public.is_family_admin(w.family_id)
        AND w.is_private = FALSE
    )
  );

-- 8. worship_completions (Respect is_private & restrict mutations to own rows)
CREATE POLICY "worship_completions_select_member_respect_private" ON public.worship_completions
  FOR SELECT USING (
    public.is_family_member(family_id)
    AND (
      user_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM public.worships w
        WHERE w.id = worship_completions.worship_id
          AND w.is_private = FALSE
      )
    )
  );

CREATE POLICY "worship_completions_insert_self" ON public.worship_completions
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND public.is_family_member(family_id)
  );

CREATE POLICY "worship_completions_update_self_48h" ON public.worship_completions
  FOR UPDATE USING (
    user_id = auth.uid()
    AND target_date >= (CURRENT_DATE - INTERVAL '2 days')
  )
  WITH CHECK (
    user_id = auth.uid()
    AND target_date >= (CURRENT_DATE - INTERVAL '2 days')
  );

-- 9. programs
CREATE POLICY "programs_select_member" ON public.programs
  FOR SELECT USING (public.is_family_member(family_id));

CREATE POLICY "programs_manage_admin" ON public.programs
  FOR ALL USING (public.is_family_admin(family_id));

-- 10. program_worships
CREATE POLICY "program_worships_select_member" ON public.program_worships
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_worships.program_id
        AND public.is_family_member(p.family_id)
    )
  );

CREATE POLICY "program_worships_manage_admin" ON public.program_worships
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_worships.program_id
        AND public.is_family_admin(p.family_id)
    )
  );

-- 11. program_members
CREATE POLICY "program_members_select_member" ON public.program_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_members.program_id
        AND public.is_family_member(p.family_id)
    )
  );

CREATE POLICY "program_members_insert_self" ON public.program_members
  FOR INSERT WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.programs p
      WHERE p.id = program_members.program_id
        AND public.is_family_member(p.family_id)
    )
  );

-- 12. points_ledger (Read-only for family members)
CREATE POLICY "points_ledger_select_member" ON public.points_ledger
  FOR SELECT USING (public.is_family_member(family_id));

-- 13. family_settings
CREATE POLICY "family_settings_select_member" ON public.family_settings
  FOR SELECT USING (public.is_family_member(family_id));

CREATE POLICY "family_settings_update_admin" ON public.family_settings
  FOR UPDATE USING (public.is_family_admin(family_id))
  WITH CHECK (public.is_family_admin(family_id));

-- 14. audit_logs (Read-only for family members)
CREATE POLICY "audit_logs_select_member" ON public.audit_logs
  FOR SELECT USING (public.is_family_member(family_id));

-- 15. notifications (Own notifications only)
CREATE POLICY "notifications_select_self" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "notifications_update_self" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
