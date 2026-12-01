import { createClient } from '@supabase/supabase-js';

const corsHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

async function handlePost(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: corsHeaders
    });
  }

  const action = String(body.action || '').trim();
  const username = String(body.username || '').trim();
  const password = String(body.password || '').trim();

  if (action !== 'login' || !username || !password) {
    return new Response(JSON.stringify({ error: 'Missing action, username, or password' }), {
      status: 400,
      headers: corsHeaders
    });
  }

  const SUPABASE_URL = process.env.SUPABASE_URL || 'https://vseombfkrvpffnpgbsnk.supabase.co';
  const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_DADHCm1eB-nASpQfSi5zvA_2rMZxCJT';

  // Never let a degraded Auth service hold the serverless function open until
  // Vercel's own limit. Fail fast so the browser can show a useful message.
  const AUTH_TIMEOUT_MS = 8000;
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: {
      fetch: (input, init = {}) => fetch(input, {
        ...init,
        signal: init.signal || AbortSignal.timeout(AUTH_TIMEOUT_MS)
      })
    }
  });

  const email = username.includes('@') ? username : `${username.toLowerCase().replace(/[^a-z0-9]/g, '')}@gmail.com`;

  let sbJwt = null;
  let sbUser = null;
  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    sbUser = data.user;
    if (data.session?.access_token) {
      sbJwt = data.session.access_token;
    }
    if (error || !sbUser) {
      return new Response(JSON.stringify({ success: false, error: 'Invalid credentials' }), {
        status: 401,
        headers: corsHeaders
      });
    }
  } catch (e) {
    const timedOut = e && (e.name === 'AbortError' || e.name === 'TimeoutError');
    return new Response(JSON.stringify({
      success: false,
      error: timedOut ? 'Authentication service timed out. Please try again.' : 'Authentication service error'
    }), {
      status: timedOut ? 504 : 500,
      headers: corsHeaders
    });
  }

  const role = String(sbUser.user_metadata?.role || 'authenticated').trim().toLowerCase();

  return new Response(JSON.stringify({
    success: true,
    role: role,
    user: sbUser.email || username,
    student_id: sbUser.user_metadata?.student_id || null,
    coach_id: sbUser.user_metadata?.coach_id || null,
    token: sbJwt
  }), {
    status: 200,
    headers: corsHeaders
  });
}

function handleOptions() {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export const POST = handlePost;
export const OPTIONS = handleOptions;
