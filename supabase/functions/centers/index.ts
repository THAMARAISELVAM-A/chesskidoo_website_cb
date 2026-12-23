import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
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
  // The LMS portal sends the project anon key as Bearer for every API call
  // (verified portal identity travels in x-portal-token, same as /api/students).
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
        const { data, error } = await supabase.from('centers').select('*').eq('id', id).single();
        if (error) return jsonResponse({ error: error.message }, 404);
        return jsonResponse(data);
      } else {
        const { data, error } = await supabase.from('centers').select('*').order('name', { ascending: true });
        if (error) return jsonResponse({ error: error.message }, 500);
        return jsonResponse(data || []);
      }
    }

    if (req.method === 'POST') {
      const { name, code, city, address, phone, email, manager_id, status, description } = body;
      if (!name || !code) {
        return jsonResponse({ error: 'name and code are required' }, 400);
      }
      const { data, error } = await supabase.from('centers').insert({
        id: crypto.randomUUID(),
        name: String(name).trim(),
        code: String(code).trim().toUpperCase(),
        city: city ? String(city).trim() : null,
        address: address ? String(address).trim() : null,
        phone: phone ? String(phone).trim() : null,
        email: email ? String(email).trim() : null,
        manager_id: manager_id || null,
        status: status || 'active',
        description: description ? String(description).trim() : null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const updateData: Record<string, unknown> = {};
      const nullableFields = ['city', 'address', 'phone', 'email', 'manager_id', 'description'];
      const allowedFields = ['name', 'code', ...nullableFields, 'status'];
      for (const field of allowedFields) {
        if (body[field] === undefined) continue;
        const val = body[field];
        if (nullableFields.includes(field)) {
          updateData[field] = (val === null || String(val).trim() === '') ? null : String(val).trim();
        } else {
          const s = val === null ? '' : String(val).trim();
          if (!s) continue; // never blank out required columns
          updateData[field] = field === 'code' ? s.toUpperCase() : s;
        }
      }
      updateData.updated_at = new Date().toISOString();
      const { data, error } = await supabase.from('centers').update(updateData).eq('id', id).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data);
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      // Soft delete - set status to inactive
      const { error } = await supabase.from('centers').update({ status: 'inactive', updated_at: new Date().toISOString() }).eq('id', id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || String(error) }, 500);
  }
});