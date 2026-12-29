-- Migration 020: Unified Performance Reviews (students, coaches, centers)
-- Additive only. Stores admin/CEO reviews used by the Performance Center.
-- Writes go through the /api/performance-reviews edge function (service role).
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS public.performance_reviews (
  id            TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  entity_type   TEXT NOT NULL CHECK (entity_type IN ('student', 'coach', 'center')),
  entity_id     TEXT NOT NULL,
  entity_name   TEXT,
  rating        INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments      TEXT,
  given_by      TEXT,
  reviewer_role TEXT,
  formula_key   TEXT NOT NULL DEFAULT 'default',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_performance_reviews_entity ON public.performance_reviews(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_performance_reviews_created ON public.performance_reviews(created_at DESC);

-- Carry over existing coach feedback once (same ids so re-runs are idempotent).
INSERT INTO public.performance_reviews (id, entity_type, entity_id, entity_name, rating, comments, given_by, reviewer_role, created_at, updated_at)
SELECT cf.id, 'coach', cf.coach_id, NULL, cf.rating, cf.comments, cf.given_by, 'legacy', cf.created_at, cf.created_at
FROM public.coach_feedback cf
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.set_performance_reviews_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_performance_reviews_updated_at ON public.performance_reviews;
CREATE TRIGGER trg_performance_reviews_updated_at
BEFORE UPDATE ON public.performance_reviews
FOR EACH ROW EXECUTE FUNCTION public.set_performance_reviews_updated_at();

ALTER TABLE public.performance_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS performance_reviews_read_authenticated ON public.performance_reviews;
CREATE POLICY performance_reviews_read_authenticated ON public.performance_reviews
  FOR SELECT TO authenticated USING (true);

REVOKE ALL ON public.performance_reviews FROM anon;
GRANT SELECT ON public.performance_reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.performance_reviews TO service_role;

NOTIFY pgrst, 'reload schema';
