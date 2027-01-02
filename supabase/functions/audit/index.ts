import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-role, x-portal-token, x-portal-student-id'
};

// Tables that belong in the CEO Progress Tracker feed. `auth` login noise,
// monthly reconciliation bookkeeping and old legacy logs stay out of this scope.
const TRACKER_TABLES = [
  'students',
  'coaches',
  'coach_feedback',
  'batches',
  'events',
  'attendance',
  'homework',
  'homework_assignments',
  'homework_submissions',
  'payments',
  'centers',
  'departments',
  'staff'
];

const PAYMENT_ACTIONS = ['payment_paid', 'payment_unpaid', 'skip_month', 'unskip_month', 'INFORM_PARENT'];

// Logical activity type -> PostgREST filter branches (fallback path only).
const TYPE_CONDITIONS: Record<string, string[]> = {
  student: [
    'and(table_name.eq.students,action.not.in.(payment_paid,payment_unpaid,skip_month,unskip_month,INFORM_PARENT))'
  ],
  coach: ['table_name.eq.coaches', 'table_name.eq.coach', 'table_name.eq.coach_feedback'],
  payment: [
    'table_name.eq.payments',
    'table_name.eq.payment',
    `and(table_name.eq.students,action.in.(${PAYMENT_ACTIONS.join(',')}))`
  ],
  attendance: ['table_name.eq.attendance'],
  homework: ['table_name.eq.homework', 'table_name.eq.homework_assignments', 'table_name.eq.homework_submissions'],
  batch: ['table_name.eq.batches', 'table_name.eq.batch'],
  event: ['table_name.eq.events', 'table_name.eq.event'],
  center: ['table_name.eq.centers', 'table_name.eq.center'],
  staff: ['table_name.eq.staff', 'table_name.eq.departments', 'table_name.eq.department']
};

const AUDIT_COLUMNS = 'id,table_name,record_id,action,old_value,new_value,user_name,user_role,timestamp';
const SENSITIVE_KEY_RE = /(password|passwd|passcode|^pass$|pwd|token|secret|otp|credential|api[_-]?key|private[_-]?key)/i;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function getClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing Supabase configuration');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

async function validateAuth(req: Request): Promise<boolean> {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  if (!authHeader) return false;
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return false;
  if (token === SUPABASE_SERVICE_ROLE_KEY) return true;
  // The LMS portal sends the project anon key as Bearer and a custom portal token separately.
  if (token === SUPABASE_ANON_KEY || token === req.headers.get('apikey')) return true;
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY || token, {
      auth: { autoRefreshToken: false, persistSession: false }
    });
    const { data: { user } } = await supabase.auth.getUser(token);
    return !!user;
  } catch {
    return false;
  }
}

function sanitizeJson(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (depth > 6) return '[truncated]';
  if (typeof value === 'string') {
    return value.length > 2000 ? `${value.slice(0, 2000)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((item) => sanitizeJson(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(key)) continue;
      clean[key] = sanitizeJson(val, depth + 1);
    }
    return clean;
  }
  return String(value);
}

function sanitizeStoredValue(value: unknown): unknown {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return sanitizeJson(JSON.parse(trimmed));
      } catch {
        // Plain string value; sanitize as text below.
      }
    }
  }
  return sanitizeJson(value);
}

function sanitizeRow(row: Record<string, unknown>) {
  return {
    ...row,
    old_value: sanitizeStoredValue(row.old_value),
    new_value: sanitizeStoredValue(row.new_value)
  };
}

function parseIso(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

function utcDayStart(offsetMs = 0): Date {
  const now = new Date(Date.now() + offsetMs);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (!await validateAuth(req)) {
    return jsonResponse({ error: 'Authentication required' }, 401);
  }

  const supabase = getClient();
  const url = new URL(req.url);

  try {
    if (req.method === 'GET') {
      const meta = url.searchParams.get('meta') === '1';
      const scope = (url.searchParams.get('scope') || '').toLowerCase();
      const typesParam = url.searchParams.get('types') || url.searchParams.get('type') || '';
      const actionsParam = url.searchParams.get('action') || url.searchParams.get('actions') || '';
      const tableParam = url.searchParams.get('table_name') || url.searchParams.get('table') || '';
      const qRaw = (url.searchParams.get('q') || url.searchParams.get('search') || '').trim().slice(0, 120);

      const types = typesParam
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      const actions = actionsParam
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      const legacyTables = tableParam
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter((t) => /^[a-z0-9_]+$/.test(t));

      const limitRaw = Number(url.searchParams.get('limit') || (meta ? 30 : 100));
      const offsetRaw = Number(url.searchParams.get('offset') || 0);
      const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 500) : 100;
      const offset = Number.isFinite(offsetRaw) ? Math.min(Math.max(Math.trunc(offsetRaw), 0), 1000000) : 0;

      let fromIso = parseIso(url.searchParams.get('from'));
      let toIso = parseIso(url.searchParams.get('to'));
      const dateParam = url.searchParams.get('date');
      if (!fromIso && !toIso && dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
        const start = new Date(`${dateParam}T00:00:00.000Z`);
        if (!Number.isNaN(start.getTime())) {
          fromIso = start.toISOString();
          toIso = new Date(start.getTime() + 24 * 60 * 60 * 1000).toISOString();
        }
      }

      // ── Progress Tracker: single RPC returns the page + full analytics ──
      if (meta && scope === 'progress' && !actions.length && !legacyTables.length) {
        const { data: report, error: reportError } = await supabase.rpc('audit_progress_report', {
          p_from: fromIso,
          p_to: toIso,
          p_types: types.length ? types : null,
          p_q: qRaw || null,
          p_limit: limit,
          p_offset: offset
        });

        if (!reportError && report && typeof report === 'object' && !Array.isArray(report)) {
          const stats = report as Record<string, unknown>;
          const rows = (Array.isArray(stats.rows) ? stats.rows : []).map((row) =>
            sanitizeRow(row as Record<string, unknown>)
          );
          const total = Number(stats.total) || 0;
          const overallTotal = Number(stats.allTimeTotal) || 0;
          const todayTotal = Number(stats.todayTotal) || 0;
          const weekTotal = Number(stats.weekTotal) || 0;
          const monthTotal = Number(stats.monthTotal) || 0;
          const generatedAt = String(stats.generatedAt || new Date().toISOString());
          return jsonResponse({
            data: rows,
            rows,
            total,
            limit,
            offset,
            hasMore: offset + rows.length < total,
            scope: 'progress',
            overallTotal,
            todayTotal,
            weekTotal,
            monthTotal,
            stats: {
              filteredTotal: total,
              allTimeTotal: overallTotal,
              todayTotal,
              weekTotal,
              monthTotal,
              byType: stats.byType && typeof stats.byType === 'object' ? stats.byType : {},
              byAction: Array.isArray(stats.byAction) ? stats.byAction : [],
              byUser: Array.isArray(stats.byUser) ? stats.byUser : [],
              daily: Array.isArray(stats.daily) ? stats.daily : [],
              busiestDay: stats.busiestDay && typeof stats.busiestDay === 'object' ? stats.busiestDay : null,
              generatedAt
            },
            generatedAt
          });
        }
        console.warn('[audit] audit_progress_report RPC unavailable, using fallback:', reportError?.message || 'empty');
      }

      // ── Generic / fallback path (PostgREST) ──
      let query = supabase
        .from('audit')
        .select(AUDIT_COLUMNS, { count: 'planned' });

      if (types.length > 0) {
        const conditions = new Set<string>();
        for (const token of types) {
          if (TYPE_CONDITIONS[token]) {
            for (const cond of TYPE_CONDITIONS[token]) conditions.add(cond);
          } else if (/^[a-z0-9_]+$/.test(token)) {
            // Allow raw table names as a fallback.
            conditions.add(`table_name.eq.${token}`);
          }
        }
        if (conditions.size > 0) {
          query = query.or(Array.from(conditions).join(','));
        }
      } else if (legacyTables.length > 0) {
        query = query.in('table_name', legacyTables);
      } else if (scope === 'progress') {
        query = query.in('table_name', TRACKER_TABLES);
      }

      if (actions.length > 0) {
        query = query.in('action', actions);
      }
      if (fromIso) query = query.gte('timestamp', fromIso);
      if (toIso) query = query.lt('timestamp', toIso);

      if (qRaw) {
        const safe = qRaw.replace(/[%_,()"\\*]/g, ' ').replace(/\s+/g, ' ').trim();
        if (safe) {
          const pat = `%${safe}%`;
          query = query.or([
            `action.ilike.${pat}`,
            `record_id.ilike.${pat}`,
            `user_name.ilike.${pat}`,
            `user_role.ilike.${pat}`,
            `table_name.ilike.${pat}`
          ].join(','));
        }
      }

      const { data, error, count } = await query
        .order('timestamp', { ascending: false })
        .order('id', { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        return jsonResponse({ error: error.message }, 500);
      }

      const rows = (data || []).map((row) => sanitizeRow(row as Record<string, unknown>));

      if (!meta) {
        return jsonResponse(rows);
      }

      const todayStart = parseIso(url.searchParams.get('todayStart')) || utcDayStart().toISOString();
      const todayEnd = parseIso(url.searchParams.get('todayEnd')) || utcDayStart(24 * 60 * 60 * 1000).toISOString();
      const weekStartParam = parseIso(url.searchParams.get('weekStart'));
      const weekStart = weekStartParam || new Date(utcDayStart().getTime() - 6 * 24 * 60 * 60 * 1000).toISOString();
      const monthStart = parseIso(url.searchParams.get('monthStart')) || (() => {
        const now = new Date();
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
      })();
      const monthEnd = parseIso(url.searchParams.get('monthEnd')) || (() => {
        const now = new Date();
        return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
      })();

      const countTracker = async (start?: string, end?: string) => {
        let q = supabase
          .from('audit')
          .select('id', { count: 'planned', head: true })
          .in('table_name', TRACKER_TABLES);
        if (start) q = q.gte('timestamp', start);
        if (end) q = q.lt('timestamp', end);
        const { count: c, error: countError } = await q;
        if (countError) return 0;
        return c || 0;
      };

      const [overallTotal, todayTotal, weekTotal, monthTotal] = await Promise.all([
        countTracker(),
        countTracker(todayStart, todayEnd),
        countTracker(weekStart),
        countTracker(monthStart, monthEnd)
      ]);

      const total = count ?? rows.length;
      return jsonResponse({
        data: rows,
        total,
        limit,
        offset,
        hasMore: offset + rows.length < total,
        scope: scope || 'all',
        overallTotal,
        todayTotal,
        weekTotal,
        monthTotal,
        stats: {
          filteredTotal: total,
          allTimeTotal: overallTotal,
          todayTotal,
          weekTotal,
          monthTotal,
          byType: null,
          byAction: [],
          byUser: [],
          daily: [],
          busiestDay: null,
          partial: true
        },
        generatedAt: new Date().toISOString()
      });
    }

    if (req.method === 'POST') {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse({ error: 'Invalid request body' }, 400);
      }
      const record = body as Record<string, unknown>;
      const tableName = String(record.table_name || record.table || '').trim().slice(0, 64);
      const action = String(record.action || '').trim().slice(0, 100);
      if (!tableName || !action) {
        return jsonResponse({ error: 'table_name and action are required' }, 400);
      }
      const recordId = record.record_id !== undefined && record.record_id !== null
        ? String(record.record_id).slice(0, 200)
        : null;

      const insertRow = {
        table_name: tableName,
        record_id: recordId,
        action,
        old_value: sanitizeStoredValue(record.old_value ?? null),
        new_value: sanitizeStoredValue(record.new_value ?? null),
        user_name: record.user_name ? String(record.user_name).slice(0, 120) : 'system',
        user_role: record.user_role ? String(record.user_role).slice(0, 40) : 'system',
        timestamp: new Date().toISOString()
      };

      const { data: inserted, error: insertError } = await supabase
        .from('audit')
        .insert(insertRow)
        .select()
        .single();

      if (insertError) {
        return jsonResponse({ error: insertError.message }, 500);
      }
      return jsonResponse(inserted, 201);
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error?.message || String(error) }, 500);
  }
});
