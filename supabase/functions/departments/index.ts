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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const statusFilter = url.searchParams.get('status');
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
        const { data, error } = await supabase.from('departments').select('*').eq('id', id).single();
        if (error) return jsonResponse({ error: error.message }, 404);
        return jsonResponse(data);
      }
      let query = supabase.from('departments').select('*').order('name', { ascending: true });
      if (statusFilter) query = query.eq('status', statusFilter);
      const { data, error } = await query;
      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse(data || []);
    }

    if (req.method === 'POST') {
      const name = body.name ? String(body.name).trim() : '';
      if (!name) return jsonResponse({ error: 'Department name is required' }, 400);
      const { data: existing } = await supabase
        .from('departments')
        .select('id')
        .ilike('name', name)
        .limit(1);
      if (existing && existing.length) {
        return jsonResponse({ error: 'A department with this name already exists' }, 409);
      }
      const { data, error } = await supabase.from('departments').insert({
        id: crypto.randomUUID(),
        name,
        description: body.description ? String(body.description).trim() : null,
        status: body.status === 'inactive' ? 'inactive' : 'active',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const updateData: Record<string, unknown> = {};
      if (body.name !== undefined) {
        const name = String(body.name).trim();
        if (!name) return jsonResponse({ error: 'Department name cannot be empty' }, 400);
        const { data: dup } = await supabase
          .from('departments')
          .select('id')
          .ilike('name', name)
          .neq('id', id)
          .limit(1);
        if (dup && dup.length) {
          return jsonResponse({ error: 'A department with this name already exists' }, 409);
        }
        updateData.name = name;
      }
      if (body.description !== undefined) {
        updateData.description = body.description === null || String(body.description).trim() === '' ? null : String(body.description).trim();
      }
      if (body.status !== undefined) {
        updateData.status = body.status === 'inactive' ? 'inactive' : 'active';
      }
      updateData.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from('departments').update(updateData).eq('id', id).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data);
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      // Soft delete - set status to inactive (staff keep their department link)
      const { error } = await supabase
        .from('departments')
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
