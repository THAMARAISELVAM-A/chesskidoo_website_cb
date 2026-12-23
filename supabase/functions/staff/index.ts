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
  if (token === SUPABASE_SERVICE_ROLE_KEY) return true;
  // LMS portal sends the project anon key as Bearer for every API call.
  if (token === SUPABASE_ANON_KEY || token === req.headers.get('apikey')) return true;
  try {
    const supabase = getClient(true);
    const { data: { user } } = await supabase.auth.getUser(token);
    return !!user;
  } catch {
    return false;
  }
}

const ALLOWED_FIELDS = ['full_name', 'email', 'phone', 'department_id', 'designation', 'is_coach', 'linked_coach_id', 'salary', 'join_date', 'status', 'notes'];
const NULLABLE_TEXT = ['email', 'phone', 'department_id', 'designation', 'linked_coach_id', 'join_date', 'notes'];
const VALID_STATUS = ['active', 'inactive', 'on_leave'];

function cleanText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === '' ? null : s;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const departmentFilter = url.searchParams.get('department_id');
  const statusFilter = url.searchParams.get('status');
  const search = url.searchParams.get('search');
  const isWrite = req.method !== 'GET';

  if (isWrite) {
    if (!await validateAuth(req)) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }
  }

  try {
    const supabase = getClient(true);
    const body = isWrite ? await req.json().catch(() => ({})) : {};

    // Department name lookup (kept separate so reads never depend on PostgREST embedding)
    let deptMap: Record<string, string> = {};
    try {
      const { data: depts } = await supabase.from('departments').select('id, name');
      if (Array.isArray(depts)) {
        for (const d of depts as any[]) deptMap[String(d.id)] = d.name;
      }
    } catch (_e) {}
    const withDept = (row: any) => ({
      ...row,
      department_name: row?.department_id ? (deptMap[String(row.department_id)] || null) : null
    });

    if (req.method === 'GET') {
      if (id) {
        const { data, error } = await supabase.from('staff').select('*').eq('id', id).single();
        if (error) return jsonResponse({ error: error.message }, 404);
        return jsonResponse(withDept(data));
      }
      let query = supabase.from('staff').select('*').order('created_at', { ascending: false });
      if (departmentFilter) query = query.eq('department_id', departmentFilter);
      if (statusFilter) query = query.eq('status', statusFilter);
      if (search) {
        const safe = search.replace(/[%,()]/g, '');
        query = query.or(`full_name.ilike.%${safe}%,employee_id.ilike.%${safe}%,designation.ilike.%${safe}%,email.ilike.%${safe}%`);
      }
      const { data, error } = await query;
      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse((data || []).map(withDept));
    }

    if (req.method === 'POST') {
      const fullName = cleanText(body.full_name) || cleanText(body.name);
      if (!fullName) return jsonResponse({ error: 'Employee name is required' }, 400);

      const status = VALID_STATUS.includes(String(body.status)) ? String(body.status) : 'active';
      const payload: Record<string, unknown> = {
        full_name: fullName,
        email: cleanText(body.email),
        phone: cleanText(body.phone),
        department_id: cleanText(body.department_id),
        designation: cleanText(body.designation),
        is_coach: !!body.is_coach,
        linked_coach_id: cleanText(body.linked_coach_id),
        salary: Number.isFinite(Number(body.salary)) ? Number(body.salary) : 0,
        join_date: cleanText(body.join_date),
        status,
        notes: cleanText(body.notes),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      // employee_id is auto-generated by the DB sequence default (EMP-001, EMP-002, ...)
      const { data, error } = await supabase.from('staff').insert(payload).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(withDept(data), 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const updateData: Record<string, unknown> = {};
      for (const field of ALLOWED_FIELDS) {
        if (body[field] === undefined) continue;
        if (field === 'full_name') {
          const val = cleanText(body[field]);
          if (!val) return jsonResponse({ error: 'Employee name cannot be empty' }, 400);
          updateData.full_name = val;
        } else if (field === 'status') {
          updateData.status = VALID_STATUS.includes(String(body.status)) ? String(body.status) : 'active';
        } else if (field === 'is_coach') {
          updateData.is_coach = !!body.is_coach;
        } else if (field === 'salary') {
          updateData.salary = Number.isFinite(Number(body.salary)) ? Number(body.salary) : 0;
        } else if (NULLABLE_TEXT.includes(field)) {
          updateData[field] = cleanText(body[field]);
        }
      }
      updateData.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from('staff').update(updateData).eq('id', id).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(withDept(data));
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      // Soft delete - set status to inactive (records remain for history/audit)
      const { error } = await supabase
        .from('staff')
        .update({ status: 'inactive', updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || String(error) }, 500);
  }
});
