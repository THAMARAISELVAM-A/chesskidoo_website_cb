-- Migration 019 — Ensure coach_incentives exists on live (011 was never applied there)
-- Idempotent; safe to re-run. Mirrors 011_coach_incentives.sql.

CREATE TABLE IF NOT EXISTS public.coach_incentives (
  id          TEXT PRIMARY KEY,
  coach_id    TEXT NOT NULL,
  coach_name  TEXT,
  month       TEXT NOT NULL,
  amount      NUMERIC NOT NULL DEFAULT 0,
  category    TEXT,
  title       TEXT,
  status      TEXT NOT NULL DEFAULT 'Included in Salary',
  date        TEXT,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_incentives_coach_month
  ON public.coach_incentives (coach_id, month);
CREATE INDEX IF NOT EXISTS idx_coach_incentives_month
  ON public.coach_incentives (month);

ALTER TABLE public.coach_incentives ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'coach_incentives'
      AND policyname = 'portal_all_access'
  ) THEN
    CREATE POLICY portal_all_access ON public.coach_incentives
      FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_incentives TO anon, authenticated;

-- 007 was also never applied live: admin Access Control reads plaintext_password.
ALTER TABLE public.credentials
  ADD COLUMN IF NOT EXISTS plaintext_password text;

CREATE INDEX IF NOT EXISTS idx_credentials_plaintext
  ON public.credentials(plaintext_password);

NOTIFY pgrst, 'reload schema';
