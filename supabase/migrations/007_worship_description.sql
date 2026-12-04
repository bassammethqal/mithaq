-- ============================================================================
-- MITHAQ (ميثاق) - 007_worship_description.sql
-- Add optional description / virtue & encouragement text to worships
-- ============================================================================

ALTER TABLE public.worships
  ADD COLUMN IF NOT EXISTS description TEXT;
