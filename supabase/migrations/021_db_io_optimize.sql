-- Disk I/O optimization: index the ORDER BY keys used by audit/student feeds.
-- These are additive (no data changes); add a unique/primary key tiebreaker so
-- ORDER BY timestamp DESC, id DESC and ORDER BY created_at DESC, id DESC can
-- use an index-only ordered scan instead of a sort.

CREATE INDEX IF NOT EXISTS idx_audit_timestamp_id_desc
  ON public.audit (timestamp DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_students_created_at_id_desc
  ON public.students (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_student_status_history_student_month
  ON public.student_status_history (student_id, effective_month);