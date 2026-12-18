-- Speed up CEO Progress Tracker queries (newest first, type/date filters).
CREATE INDEX IF NOT EXISTS idx_audit_timestamp_desc
  ON public.audit (timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_table_timestamp_desc
  ON public.audit (table_name, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_audit_action_timestamp_desc
  ON public.audit (action, timestamp DESC);
