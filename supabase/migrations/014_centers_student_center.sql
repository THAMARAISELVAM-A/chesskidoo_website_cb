-- Migration 014 — Centers table + student center_id (nullable, no backfill)
-- Seeds 4 default centers; does not modify/backfill existing student/user rows.
-- Writes go through the /api/centers edge function (service role);
-- authenticated clients may read centers directly.

-- 1. CENTERS TABLE
CREATE TABLE IF NOT EXISTS public.centers (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name            TEXT NOT NULL UNIQUE,
  code            TEXT NOT NULL UNIQUE,
  city            TEXT,
  address         TEXT,
  phone           TEXT,
  email           TEXT,
  manager_id      TEXT,  -- nullable, not FK (users.id is text; link manually if needed)
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed initial centers (3 known centers + 1 unassigned for offline students)
-- ON CONFLICT DO NOTHING skips any unique violation (name OR code)
INSERT INTO public.centers (name, code, city, status) VALUES
  ('Erode', 'ERO', 'Erode', 'active'),
  ('Bhavani', 'BHA', 'Bhavani', 'active'),
  ('Online', 'ONL', 'Online', 'active'),
  ('Offline - Unassigned', 'UNK', 'Pending Assignment', 'active')
ON CONFLICT DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_centers_status ON public.centers(status);
CREATE INDEX IF NOT EXISTS idx_centers_manager ON public.centers(manager_id);

-- RLS: enabled but restrictive — only authenticated users can read;
-- writes are handled by the edge function via service role (bypasses RLS).
ALTER TABLE public.centers ENABLE ROW LEVEL SECURITY;

-- Clean up any leftover permissive policies/grants from previous drafts
-- (portal_all_access, "Admins can manage centers", "All authenticated can read centers")
DROP POLICY IF EXISTS portal_all_access ON public.centers;
DROP POLICY IF EXISTS "Admins can manage centers" ON public.centers;
DROP POLICY IF EXISTS "All authenticated can read centers" ON public.centers;
REVOKE ALL ON public.centers FROM anon;
REVOKE ALL ON public.centers FROM authenticated;
REVOKE ALL ON public.centers FROM PUBLIC;

-- Read-only for authenticated clients. No INSERT/UPDATE/DELETE policies,
-- so direct client writes are blocked. The edge function uses the service
-- role key and bypasses RLS entirely.
DROP POLICY IF EXISTS centers_read_authenticated ON public.centers;
CREATE POLICY centers_read_authenticated ON public.centers
  FOR SELECT TO authenticated USING (true);

GRANT SELECT ON public.centers TO authenticated;

-- Service role (used by /api/centers edge function) needs full CRUD
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.centers TO service_role;

CREATE OR REPLACE FUNCTION public.set_centers_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_centers_updated_at ON public.centers;
CREATE TRIGGER trg_centers_updated_at
BEFORE UPDATE ON public.centers
FOR EACH ROW EXECUTE FUNCTION public.set_centers_updated_at();


-- 2. ADD center_id TO STUDENTS TABLE (nullable, no default, no backfill)
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS center_id TEXT REFERENCES public.centers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_students_center ON public.students(center_id);

-- 3. ADD center_id TO USERS TABLE (for coaches) — guarded in case users table is absent
DO $$
BEGIN
  IF to_regclass('public.users') IS NOT NULL THEN
    ALTER TABLE public.users ADD COLUMN IF NOT EXISTS center_id TEXT REFERENCES public.centers(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_users_center ON public.users(center_id);
  END IF;
END $$;

-- 4. Refresh students_decrypted view so it exposes the new center_id column
DROP VIEW IF EXISTS public.students_decrypted;
CREATE VIEW public.students_decrypted AS SELECT * FROM public.students;
GRANT SELECT ON public.students_decrypted TO anon, authenticated;

-- 5. Ask PostgREST to reload its schema cache
NOTIFY pgrst, 'reload schema';
