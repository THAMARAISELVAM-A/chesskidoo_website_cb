-- 018_session_enrollment_homework_fixes.sql
-- Additive, idempotent schema fixes for live enrollment, attendance,
-- homework and batch flows. Safe to re-run.
--
-- Live drift this reconciles:
--   * attendance.notes was missing and (date, "studentId") had no unique index
--   * homework_assignments was missing attachment_urls / present_student_ids / coach_id
--   * homework_submissions table was absent (legacy hw_submissions is unrelated)
--   * batches.meet_link was missing even though the batch modal saves it
--   * student_status_history was absent even though the students API writes it

-- ---------------------------------------------------------------------------
-- 1. Attendance: notes column, duplicate cleanup, unique (date, "studentId")
-- ---------------------------------------------------------------------------
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS notes TEXT;

-- Newest row per (date, "studentId") wins; older duplicates are removed.
-- Rows without a studentId stay untouched (NULL stays distinct in the index).
DELETE FROM public.attendance a
USING public.attendance b
WHERE a."studentId" IS NOT NULL
  AND b."studentId" IS NOT NULL
  AND a.date = b.date
  AND a."studentId" = b."studentId"
  AND a.id <> b.id
  AND (
    COALESCE(b."markedAt", b.created_at, to_timestamp(0))
      > COALESCE(a."markedAt", a.created_at, to_timestamp(0))
    OR (
      COALESCE(b."markedAt", b.created_at, to_timestamp(0))
        = COALESCE(a."markedAt", a.created_at, to_timestamp(0))
      AND b.id > a.id
    )
  );

CREATE UNIQUE INDEX IF NOT EXISTS attendance_date_student_uidx
  ON public.attendance (date, "studentId");
CREATE INDEX IF NOT EXISTS idx_attendance_student_date
  ON public.attendance ("studentId", date);

-- ---------------------------------------------------------------------------
-- 2. Homework assignments: authoring / recipient columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.homework_assignments
  ADD COLUMN IF NOT EXISTS attachment_urls JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.homework_assignments
  ADD COLUMN IF NOT EXISTS present_student_ids JSONB;
ALTER TABLE public.homework_assignments
  ADD COLUMN IF NOT EXISTS coach_id TEXT;
ALTER TABLE public.homework_assignments
  ADD COLUMN IF NOT EXISTS created_by TEXT;

UPDATE public.homework_assignments
SET attachment_urls = '[]'::jsonb
WHERE attachment_urls IS NULL;

CREATE INDEX IF NOT EXISTS idx_homework_assignments_coach
  ON public.homework_assignments (coach_id);
CREATE INDEX IF NOT EXISTS idx_homework_assignments_present_students
  ON public.homework_assignments USING gin (present_student_ids);

-- ---------------------------------------------------------------------------
-- 3. Homework submissions (assignment_id must match live uuid assignment ids)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.homework_submissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id   UUID NOT NULL REFERENCES public.homework_assignments(id) ON DELETE CASCADE,
  student_id      TEXT NOT NULL,
  student_name    TEXT,
  submission_text TEXT NOT NULL DEFAULT '',
  submission_url  TEXT NOT NULL DEFAULT '',
  file_urls       JSONB DEFAULT '[]'::jsonb,
  status          TEXT NOT NULL DEFAULT 'submitted',
  feedback        TEXT NOT NULL DEFAULT '',
  score           NUMERIC,
  revision_count  INTEGER NOT NULL DEFAULT 0,
  submitted_at    TIMESTAMPTZ,
  reviewed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_homework_submissions_assignment
  ON public.homework_submissions (assignment_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_student
  ON public.homework_submissions (student_id);
CREATE INDEX IF NOT EXISTS idx_homework_submissions_status
  ON public.homework_submissions (status);

ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_assignments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'homework_submissions'
      AND policyname = 'portal_all_access'
  ) THEN
    CREATE POLICY portal_all_access ON public.homework_submissions
      FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'homework_assignments'
      AND policyname = 'portal_all_access'
  ) THEN
    CREATE POLICY portal_all_access ON public.homework_assignments
      FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.homework_submissions TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.homework_assignments TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Batches: Meeting Link column saved by the batch modal
-- ---------------------------------------------------------------------------
ALTER TABLE public.batches ADD COLUMN IF NOT EXISTS meet_link TEXT DEFAULT '';
UPDATE public.batches SET meet_link = '' WHERE meet_link IS NULL;

-- ---------------------------------------------------------------------------
-- 5. Student status history (referenced by the students Edge API)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_status_history (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      TEXT NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('active', 'inactive')),
  effective_month TEXT NOT NULL,
  changed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  changed_by      TEXT,
  note            TEXT
);

CREATE INDEX IF NOT EXISTS idx_ssh_student
  ON public.student_status_history (student_id);
CREATE INDEX IF NOT EXISTS idx_ssh_effective
  ON public.student_status_history (effective_month);

ALTER TABLE public.student_status_history ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'student_status_history'
      AND policyname = 'portal_all_access'
  ) THEN
    CREATE POLICY portal_all_access ON public.student_status_history
      FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_status_history TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
