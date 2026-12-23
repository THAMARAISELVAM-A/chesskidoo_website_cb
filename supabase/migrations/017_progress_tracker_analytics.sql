-- ─────────────────────────────────────────────────────────────────────────────
-- Progress Tracker analytics (CEO / admin)
-- One round-trip from the `audit` edge function returns:
--   * the filtered page of activity rows (timestamp DESC),
--   * filtered total + overall / today / week / month totals,
--   * summary by logical activity type (chips),
--   * top actions and top contributors for the current search/date/type filter,
--   * a zero-filled 14-day activity trend + busiest day.
-- SECURITY DEFINER + service_role-only execute: only the edge function calls it.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.audit_progress_report(
  p_from timestamptz DEFAULT NULL,
  p_to timestamptz DEFAULT NULL,
  p_types text[] DEFAULT NULL,
  p_q text DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pattern text := NULL;
  v_types text[] := NULL;
  v_limit integer := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 200);
  v_offset integer := GREATEST(COALESCE(p_offset, 0), 0);
  v_now timestamptz := now();
  v_today_start timestamptz := date_trunc('day', v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  v_week_start timestamptz := v_today_start - interval '6 days';
  v_month_start timestamptz := date_trunc('month', v_now AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
BEGIN
  IF p_q IS NOT NULL AND btrim(p_q) <> '' THEN
    v_pattern := '%' || replace(replace(replace(btrim(p_q), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  END IF;

  IF p_types IS NOT NULL THEN
    SELECT array_agg(DISTINCT lower(btrim(t))) INTO v_types
    FROM unnest(p_types) AS t
    WHERE btrim(t) <> '';
  END IF;

  RETURN (
    WITH scoped AS (
      SELECT
        a.id, a.table_name, a.action, a.record_id, a.old_value, a.new_value,
        a.user_name, a.user_role, a.timestamp,
        CASE
          WHEN lower(a.table_name) IN ('coaches', 'coach', 'coach_feedback') THEN 'coach'
          WHEN lower(a.table_name) IN ('payments', 'payment') THEN 'payment'
          WHEN lower(a.table_name) IN ('students', 'student')
               AND a.action IN ('payment_paid', 'payment_unpaid', 'skip_month', 'unskip_month', 'INFORM_PARENT') THEN 'payment'
          WHEN lower(a.table_name) IN ('students', 'student') THEN 'student'
          WHEN lower(a.table_name) = 'attendance' THEN 'attendance'
          WHEN lower(a.table_name) IN ('homework', 'homework_assignments', 'homework_submissions') THEN 'homework'
          WHEN lower(a.table_name) IN ('batches', 'batch') THEN 'batch'
          WHEN lower(a.table_name) IN ('events', 'event') THEN 'event'
          WHEN lower(a.table_name) IN ('centers', 'center') THEN 'center'
          WHEN lower(a.table_name) IN ('staff', 'departments', 'department') THEN 'staff'
          ELSE 'activity'
        END AS activity_type
      FROM public.audit a
      WHERE lower(a.table_name) IN (
        'students', 'student', 'coaches', 'coach', 'coach_feedback',
        'payments', 'payment', 'attendance',
        'homework', 'homework_assignments', 'homework_submissions',
        'batches', 'batch', 'events', 'event',
        'centers', 'center', 'staff', 'departments', 'department'
      )
    ),
    period AS (
      SELECT * FROM scoped
      WHERE (p_from IS NULL OR timestamp >= p_from)
        AND (p_to IS NULL OR timestamp < p_to)
        AND (
          v_pattern IS NULL
          OR coalesce(action, '') ILIKE v_pattern
          OR coalesce(record_id, '') ILIKE v_pattern
          OR coalesce(user_name, '') ILIKE v_pattern
          OR coalesce(user_role, '') ILIKE v_pattern
          OR coalesce(table_name, '') ILIKE v_pattern
          OR coalesce(new_value::text, '') ILIKE v_pattern
          OR coalesce(old_value::text, '') ILIKE v_pattern
        )
    ),
    filtered AS (
      SELECT * FROM period
      WHERE v_types IS NULL OR activity_type = ANY(v_types)
    ),
    paged AS (
      SELECT * FROM filtered
      ORDER BY timestamp DESC NULLS LAST, id DESC
      LIMIT v_limit OFFSET v_offset
    ),
    page_rows AS (
      SELECT coalesce(
        jsonb_agg(to_jsonb(p) ORDER BY p.timestamp DESC NULLS LAST, p.id DESC),
        '[]'::jsonb
      ) AS rows
      FROM paged p
    ),
    type_counts AS (
      SELECT coalesce(jsonb_object_agg(activity_type, n), '{}'::jsonb) AS by_type
      FROM (SELECT activity_type, count(*) AS n FROM period GROUP BY activity_type) x
    ),
    action_counts AS (
      SELECT coalesce(jsonb_agg(jsonb_build_object('action', action, 'type', activity_type, 'count', n) ORDER BY n DESC), '[]'::jsonb) AS by_action
      FROM (
        SELECT
          activity_type,
          coalesce(nullif(btrim(action), ''), 'update') AS action,
          count(*) AS n
        FROM filtered
        GROUP BY 1, 2
        ORDER BY n DESC, 2
        LIMIT 6
      ) y
    ),
    user_counts AS (
      SELECT coalesce(jsonb_agg(jsonb_build_object('name', user_name, 'role', user_role, 'count', n) ORDER BY n DESC), '[]'::jsonb) AS by_user
      FROM (
        SELECT
          coalesce(nullif(btrim(user_name), ''), 'system') AS user_name,
          coalesce(nullif(btrim(user_role), ''), 'system') AS user_role,
          count(*) AS n
        FROM filtered
        GROUP BY 1, 2
        ORDER BY n DESC, 1
        LIMIT 5
      ) u
    ),
    daily AS (
      SELECT coalesce(
        jsonb_agg(
          jsonb_build_object('date', to_char(d.day, 'YYYY-MM-DD'), 'count', coalesce(f.n, 0))
          ORDER BY d.day
        ),
        '[]'::jsonb
      ) AS trend
      FROM generate_series(
        (v_today_start - interval '13 days') AT TIME ZONE 'UTC',
        v_today_start AT TIME ZONE 'UTC',
        interval '1 day'
      ) AS d(day)
      LEFT JOIN (
        SELECT date_trunc('day', timestamp AT TIME ZONE 'UTC') AS day, count(*) AS n
        FROM filtered
        WHERE timestamp >= v_today_start - interval '13 days'
          AND timestamp < v_today_start + interval '1 day'
        GROUP BY 1
      ) f ON f.day = d.day
    ),
    busiest AS (
      SELECT date_trunc('day', timestamp AT TIME ZONE 'UTC')::date AS day, count(*) AS n
      FROM filtered
      GROUP BY 1
      ORDER BY n DESC, 1 DESC
      LIMIT 1
    )
    SELECT jsonb_build_object(
      'rows', (SELECT rows FROM page_rows),
      'total', (SELECT count(*) FROM filtered),
      'allTimeTotal', (SELECT count(*) FROM scoped),
      'todayTotal', (SELECT count(*) FROM scoped WHERE timestamp >= v_today_start AND timestamp < v_today_start + interval '1 day'),
      'weekTotal', (SELECT count(*) FROM scoped WHERE timestamp >= v_week_start),
      'monthTotal', (SELECT count(*) FROM scoped WHERE timestamp >= v_month_start),
      'byType', (SELECT by_type FROM type_counts),
      'byAction', (SELECT by_action FROM action_counts),
      'byUser', (SELECT by_user FROM user_counts),
      'daily', (SELECT trend FROM daily),
      'busiestDay', (
        SELECT jsonb_build_object('date', to_char(day, 'YYYY-MM-DD'), 'count', n)
        FROM busiest
      ),
      'generatedAt', to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.audit_progress_report(timestamptz, timestamptz, text[], text, integer, integer) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.audit_progress_report(timestamptz, timestamptz, text[], text, integer, integer) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.audit_progress_report(timestamptz, timestamptz, text[], text, integer, integer) FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.audit_progress_report(timestamptz, timestamptz, text[], text, integer, integer) TO service_role';
  END IF;
END $$;
