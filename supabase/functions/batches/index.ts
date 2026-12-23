import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-role, x-portal-token, x-portal-student-id'
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function getClient(useServiceRole = false) {
  const key = useServiceRole && SUPABASE_SERVICE_ROLE_KEY ? SUPABASE_SERVICE_ROLE_KEY : SUPABASE_ANON_KEY;
  if (!SUPABASE_URL || !key) throw new Error('Missing Supabase configuration');
  return createClient(SUPABASE_URL, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function validateAuth(req: Request): Promise<boolean> {
  const authHeader = req.headers.get('Authorization') || req.headers.get('authorization');
  if (!authHeader) return false;
  const token = authHeader.replace('Bearer ', '');
  if (!token) return false;
  // Accept the service role key, a real Supabase JWT, or the project's
  // publishable/anon key (sent by the LMS apiCall wrapper as both the bearer
  // token and the apikey header). Without the last two checks every batch
  // save from the browser would 401.
  if (token === SUPABASE_SERVICE_ROLE_KEY) return true;
  if (token === SUPABASE_ANON_KEY || token === req.headers.get('apikey')) return true;
  try {
    const supabase = getClient(true);
    const { data: { user } } = await supabase.auth.getUser(token);
    return !!user;
  } catch {
    return false;
  }
}

function cleanStr(value: unknown, max = 500): string {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

// Whitelist + validate batch columns. Returns { error } on validation failure.
async function buildBatchPayload(supabase: any, body: Record<string, any>, isCreate: boolean): Promise<{ data?: Record<string, unknown>; error?: string }> {
  const payload: Record<string, unknown> = {};

  if (isCreate || body.name !== undefined) {
    const name = cleanStr(body.name, 120);
    if (!name) return { error: 'Batch name is required' };
    payload.name = name;
  }

  if (isCreate || body.coach_id !== undefined) {
    const coachId = body.coach_id ? cleanStr(body.coach_id, 100) : '';
    if (coachId) {
      const { data: coach, error: coachErr } = await supabase
        .from('coaches')
        .select('id')
        .eq('id', coachId)
        .limit(1);
      if (coachErr) return { error: 'Could not verify coach: ' + coachErr.message };
      if (!coach || coach.length === 0) return { error: 'Invalid coach selected' };
      payload.coach_id = coachId;
    } else {
      payload.coach_id = null;
    }
  }

  if (body.level !== undefined) payload.level = cleanStr(body.level, 80);
  if (body.days !== undefined) {
    payload.days = Array.isArray(body.days) ? body.days.map((d: unknown) => cleanStr(d, 20)).filter(Boolean).join(', ') : cleanStr(body.days, 200);
  }
  if (body.time_slot !== undefined) payload.time_slot = cleanStr(body.time_slot, 120);
  if (body.notes !== undefined) payload.notes = cleanStr(body.notes, 2000);
  if (body.meet_link !== undefined) payload.meet_link = cleanStr(body.meet_link, 500);
  if (body.chessable_url !== undefined) payload.chessable_url = cleanStr(body.chessable_url, 500);
  if (body.status !== undefined) payload.status = cleanStr(body.status, 40) || 'active';

  if (body.max_capacity !== undefined && body.max_capacity !== null && body.max_capacity !== '') {
    const cap = parseInt(String(body.max_capacity), 10);
    if (isNaN(cap) || cap < 1 || cap > 500) return { error: 'Max capacity must be between 1 and 500' };
    payload.max_capacity = cap;
  }

  if (isCreate || body.student_ids !== undefined) {
    let rawIds: unknown[] = [];
    if (Array.isArray(body.student_ids)) rawIds = body.student_ids;
    else if (typeof body.student_ids === 'string' && body.student_ids.trim()) rawIds = body.student_ids.split(',');
    else if (body.student_ids && typeof body.student_ids === 'object') rawIds = [body.student_ids];

    const studentIds = Array.from(new Set(
      rawIds.map((id: unknown) => cleanStr(id, 100)).filter(Boolean)
    ));

    if (studentIds.length > 0) {
      const { data: validStudents, error: stuErr } = await supabase
        .from('students')
        .select('id')
        .in('id', studentIds);
      if (stuErr) return { error: 'Could not verify students: ' + stuErr.message };
      const validIds = new Set((validStudents || []).map((s: any) => String(s.id)));
      const invalidIds = studentIds.filter((id: string) => !validIds.has(id));
      if (invalidIds.length > 0) return { error: `Invalid student IDs: ${invalidIds.join(', ')}` };
    }
    payload.student_ids = studentIds;
  }

  return { data: payload };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const coachId = url.searchParams.get('coach_id');
  const isWrite = req.method !== 'GET';

  if (isWrite) {
    if (!await validateAuth(req)) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }
  }

  try {
    const supabase = getClient(true);
    const body = isWrite ? await req.json().catch(() => ({})) : {};

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await supabase.from('batches').select('*').eq('id', id).single();
        if (error) return jsonResponse([]);
        return jsonResponse(data);
      } else {
        let query = supabase.from('batches').select('*');
        if (coachId) query = query.eq('coach_id', coachId);
        const { data, error } = await query;
        if (error) return jsonResponse([]);
        return jsonResponse(data || []);
      }
    }

    if (req.method === 'POST') {
      const built = await buildBatchPayload(supabase, body || {}, true);
      if (built.error) return jsonResponse({ error: built.error }, 400);

      const now = new Date().toISOString();
      const row: Record<string, unknown> = {
        level: '',
        days: '',
        time_slot: '',
        notes: '',
        meet_link: '',
        chessable_url: '',
        status: 'active',
        max_capacity: 10,
        ...built.data,
        created_at: now,
        updated_at: now
      };
      if (body?.id) row.id = String(body.id);

      const { data, error } = await supabase.from('batches').insert(row).select().single();
      if (error) throw error;
      return jsonResponse(data, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);

      const built = await buildBatchPayload(supabase, body || {}, false);
      if (built.error) return jsonResponse({ error: built.error }, 400);

      const payload = { ...(built.data || {}), updated_at: new Date().toISOString() };
      const { data, error } = await supabase.from('batches').update(payload).eq('id', id).select().maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse({ error: 'Batch not found' }, 404);
      return jsonResponse(data);
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const { data, error } = await supabase.from('batches').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) return jsonResponse({ error: 'Batch not found' }, 404);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    const code = String(error?.code || '');
    const status = ['23503', '22P02', '23505', '23502', 'PGRST204'].includes(code) ? 400 : 500;
    return jsonResponse({ error: error?.message || String(error) }, status);
  }
});
