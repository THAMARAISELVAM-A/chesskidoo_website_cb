import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-role, x-portal-token, x-portal-student-id'
};

const ENTITY_TYPES = new Set(['student', 'coach', 'center']);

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

function cleanText(v: unknown, max: number): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s) return null;
  return s.slice(0, max);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const entityTypeFilter = url.searchParams.get('entity_type');
  const entityIdFilter = url.searchParams.get('entity_id');
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '1000', 10) || 1000, 2000);
  const isWrite = req.method !== 'GET' && req.method !== 'HEAD';

  if (isWrite) {
    if (!await validateAuth(req)) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }
  }

  try {
    const supabase = getClient(true);
    const body = isWrite ? await req.json().catch(() => ({})) : {};

    if (req.method === 'GET') {
      let query = supabase.from('performance_reviews').select('*').order('created_at', { ascending: false }).limit(limit);
      if (entityTypeFilter && ENTITY_TYPES.has(entityTypeFilter)) query = query.eq('entity_type', entityTypeFilter);
      if (entityIdFilter) query = query.eq('entity_id', entityIdFilter);
      const { data, error } = await query;
      if (error) return jsonResponse({ error: error.message }, 500);
      return jsonResponse(data || []);
    }

    if (req.method === 'POST') {
      const entityType = String(body.entity_type || '').trim().toLowerCase();
      if (!ENTITY_TYPES.has(entityType)) return jsonResponse({ error: 'entity_type must be student, coach or center' }, 400);
      const entityId = cleanText(body.entity_id, 200);
      if (!entityId) return jsonResponse({ error: 'entity_id is required' }, 400);
      const rating = parseRating(body.rating);
      if (rating === null) return jsonResponse({ error: 'Rating must be between 1 and 5' }, 400);
      const { data, error } = await supabase.from('performance_reviews').insert({
        id: crypto.randomUUID(),
        entity_type: entityType,
        entity_id: entityId,
        entity_name: cleanText(body.entity_name, 200),
        rating,
        comments: cleanText(body.comments, 2000),
        given_by: cleanText(body.given_by, 120) || 'Admin',
        reviewer_role: cleanText(body.reviewer_role, 40) || 'admin',
        formula_key: cleanText(body.formula_key, 60) || 'default',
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
        updateData.comments = cleanText(body.comments, 2000);
      }
      if (body.entity_name !== undefined) {
        updateData.entity_name = cleanText(body.entity_name, 200);
      }
      if (Object.keys(updateData).length === 0) return jsonResponse({ error: 'Nothing to update' }, 400);
      const { data, error } = await supabase.from('performance_reviews').update(updateData).eq('id', id).select().single();
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse(data);
    }

    if (req.method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      const { error } = await supabase.from('performance_reviews').delete().eq('id', id);
      if (error) return jsonResponse({ error: error.message }, 400);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || String(error) }, 500);
  }
});
