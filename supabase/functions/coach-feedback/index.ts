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

function parseRating(v: unknown): number | null {
  const n = parseInt(String(v), 10);
  if (!Number.isFinite(n) || n < 1 || n > 5) return null;
  return n;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const coachId = url.searchParams.get('coach_id');
  const limit = parseInt(url.searchParams.get('limit') || '500', 10) || 500;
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
      let query = supabase.from('coach_feedback').select('*').order('created_at', { ascending: false }).limit(limit);
      if (coachId) query = query.eq('coach_id', coachId);
      const { data, error } = await query;
      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse(data || []);
    }

    if (req.method === 'POST') {
      const cid = body.coach_id ? String(body.coach_id).trim() : '';
      if (!cid) return jsonResponse({ error: 'coach_id is required' }, 400);
      const rating = parseRating(body.rating);
      if (rating === null) return jsonResponse({ error: 'Rating must be between 1 and 5' }, 400);
      const { data, error } = await supabase.from('coach_feedback').insert({
        id: crypto.randomUUID(),
        coach_id: cid,
        rating,
        comments: body.comments ? String(body.comments).trim().slice(0, 2000) : null,
        given_by: body.given_by ? String(body.given_by).trim().slice(0, 120) : 'CEO',
        created_at: new Date().toISOString()
      }).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const updateData: Record<string, unknown> = {};
      if (body.rating !== undefined) {
        const rating = parseRating(body.rating);
        if (rating === null) return jsonResponse({ error: 'Rating must be between 1 and 5' }, 400);
        updateData.rating = rating;
      }
      if (body.comments !== undefined) {
        updateData.comments = body.comments === null || String(body.comments).trim() === '' ? null : String(body.comments).trim().slice(0, 2000);
      }
      const { data, error } = await supabase.from('coach_feedback').update(updateData).eq('id', id).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data);
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const { error } = await supabase.from('coach_feedback').delete().eq('id', id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || String(error) }, 500);
  }
});
