-- Migration 015 — Departments, Staff (employees) & Coach Feedback
-- Additive only: creates new tables, does not modify existing data.
-- Writes go through the /api/departments, /api/staff and /api/coach-feedback
-- edge functions (service role). Authenticated clients get read-only access.
-- Safe to re-run (IF NOT EXISTS / OR REPLACE / DROP POLICY IF EXISTS).

-- ═══════════════════════════════════════════════════════════════════════════════
-- 1. DEPARTMENTS (configurable by CEO: Development, Social Media, Marketing, ...)
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.departments (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name        TEXT NOT NULL UNIQUE,
  description TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.departments (name, description, status) VALUES
  ('Development', 'Software, platform and product development team', 'active'),
  ('Social Media', 'Social media content, pages and engagement', 'active'),
  ('Marketing', 'Marketing, campaigns and student acquisition', 'active'),
  ('Coaching', 'Chess coaches and training staff', 'active'),
  ('Administration', 'Academy administration and operations', 'active')
ON CONFLICT (name) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_departments_status ON public.departments(status);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 2. STAFF (all employees, including coaches; employee_id auto EMP-001, EMP-002...)
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE SEQUENCE IF NOT EXISTS public.staff_emp_seq START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS public.staff (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  employee_id     TEXT NOT NULL UNIQUE DEFAULT ('EMP-' || lpad(nextval('public.staff_emp_seq')::text, 3, '0')),
  full_name       TEXT NOT NULL,
  email           TEXT,
  phone           TEXT,
  department_id   TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
  designation     TEXT,                       -- e.g. Coach, Developer, Social Media Manager, Marketing
  is_coach        BOOLEAN NOT NULL DEFAULT FALSE,
  linked_coach_id TEXT,                       -- optional link to existing coaches.id (coach record stays in coaches table)
  salary          NUMERIC DEFAULT 0,
  join_date       DATE,
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'on_leave')),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure default exists on re-runs where the table was created earlier
ALTER TABLE public.staff
  ALTER COLUMN employee_id SET DEFAULT ('EMP-' || lpad(nextval('public.staff_emp_seq')::text, 3, '0'));

CREATE INDEX IF NOT EXISTS idx_staff_department ON public.staff(department_id);
CREATE INDEX IF NOT EXISTS idx_staff_status ON public.staff(status);
CREATE INDEX IF NOT EXISTS idx_staff_linked_coach ON public.staff(linked_coach_id);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 3. COACH FEEDBACK (admin/CEO written feedback used in coach performance score)
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.coach_feedback (
  id         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  coach_id   TEXT NOT NULL,
  rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comments   TEXT,
  given_by   TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_feedback_coach ON public.coach_feedback(coach_id);
CREATE INDEX IF NOT EXISTS idx_coach_feedback_created ON public.coach_feedback(created_at DESC);

-- ═══════════════════════════════════════════════════════════════════════════════
-- 4. RLS — read-only for authenticated clients; writes via service-role edge fns
-- ═══════════════════════════════════════════════════════════════════════════════
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS departments_read_authenticated ON public.departments;
CREATE POLICY departments_read_authenticated ON public.departments
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS staff_read_authenticated ON public.staff;
CREATE POLICY staff_read_authenticated ON public.staff
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS coach_feedback_read_authenticated ON public.coach_feedback;
CREATE POLICY coach_feedback_read_authenticated ON public.coach_feedback
  FOR SELECT TO authenticated USING (true);

REVOKE ALL ON public.departments FROM anon;
REVOKE ALL ON public.staff FROM anon;
REVOKE ALL ON public.coach_feedback FROM anon;

GRANT SELECT ON public.departments TO authenticated;
GRANT SELECT ON public.staff TO authenticated;
GRANT SELECT ON public.coach_feedback TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_feedback TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.staff_emp_seq TO service_role;

-- ═══════════════════════════════════════════════════════════════════════════════
-- 5. updated_at triggers
-- ═══════════════════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION public.set_departments_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at
BEFORE UPDATE ON public.departments
FOR EACH ROW EXECUTE FUNCTION public.set_departments_updated_at();

CREATE OR REPLACE FUNCTION public.set_staff_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_staff_updated_at ON public.staff;
CREATE TRIGGER trg_staff_updated_at
BEFORE UPDATE ON public.staff
FOR EACH ROW EXECUTE FUNCTION public.set_staff_updated_at();

NOTIFY pgrst, 'reload schema';
