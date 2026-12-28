import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { checkRateLimit } from './rate_limit.js'

Deno.serve(async (req) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  })

  const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') || '*'

  const corsHeaders = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-token, x-portal-role, x-portal-student-id',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
  }

  const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: jsonHeaders
    })
  }

  // --- Rate Limiting ---
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
  const rateLimitResult = await checkRateLimit(ip, 'auth')

  if (!rateLimitResult.allowed) {
    return new Response(JSON.stringify({
      error: 'Rate limit exceeded',
      retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
    }), {
      status: 429,
      headers: jsonHeaders
    })
  }

  // --- Input Validation ---
  let body
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: jsonHeaders
    })
  }

  const action = String(body.action || '').trim()
  const username = String(body.username || '').trim()
  const password = String(body.password || '').trim()

  if (action !== 'login' || !username || !password) {
    return new Response(JSON.stringify({ error: 'Missing action, username, or password' }), {
      status: 400,
      headers: jsonHeaders
    })
  }

  // --- Sanitization ---
  function sanitizeString(str: unknown, maxLength = 255): string {
    if (typeof str !== 'string') return ''
    return str.slice(0, maxLength).replace(/[<>"'`;]/g, '').trim()
  }

  const cleanUser = sanitizeString(username, 120)
  const cleanPass = sanitizeString(password, 120)

  if (!cleanUser || !cleanPass) {
    return new Response(JSON.stringify({ error: 'Invalid credentials format' }), {
      status: 400,
      headers: jsonHeaders
    })
  }

  const normUser = cleanUser.toLowerCase().trim().replace(/[^a-z0-9]/g, '')
  const email = cleanUser.includes('@') ? cleanUser : `${cleanUser.toLowerCase().replace(/[^a-z0-9]/g, '')}@gmail.com`

  const studentDefaultPasswords = ['123456', 'student123', 'password']
  const coachDefaultPasswords = ['coach123', 'chess123', 'admin123']
  const ceoPasswords = ['ceo123', 'chief123', 'ceo-admin']

  function studentSuccess(student: any, token: string) {
    const studentPayload = { ...student }
    delete studentPayload.password
    return new Response(JSON.stringify({
      success: true,
      role: 'student',
      user: student.name || student.email || cleanUser,
      student_id: String(student.id),
      coach_id: null,
      token,
      student: studentPayload
    }), { status: 200, headers: jsonHeaders })
  }

  function coachSuccess(coach: any, displayName?: string) {
    return new Response(JSON.stringify({
      success: true,
      role: 'coach',
      user: coach?.name || displayName || cleanUser,
      student_id: null,
      coach_id: String(coach?.id || 'coach-1'),
      token: `coach-auth-${Date.now()}-${Math.random().toString(36).slice(2)}`
    }), { status: 200, headers: jsonHeaders })
  }

  async function findStudentRecord() {
    // Strip PostgREST filter metacharacters so an email/name can't break .or()
    const safeUser = cleanUser.replace(/[(),*]/g, ' ').trim()
    if (!safeUser) return null
    let student: any = null
    try {
      const { data } = await supabase
        .from('students')
        .select('*')
        .or(`name.ilike.%${safeUser}%,email.ilike.%${safeUser}%,id.eq.${safeUser}`)
        .limit(1)
      student = data && data.length > 0 ? data[0] : null
    } catch {}
    if (!student) {
      try {
        const { data } = await supabase
          .from('users')
          .select('*')
          .ilike('role', '%student%')
          .or(`name.ilike.%${safeUser}%,email.ilike.%${safeUser}%,id.eq.${safeUser}`)
          .limit(1)
        student = data && data.length > 0 ? data[0] : null
      } catch {}
    }
    return student
  }

  async function findCoachRecord() {
    // Use the raw (sanitized) login so emails like coach@gmail.com and names
    // with spaces ("Test coach2") match; also keep the alphanumeric form for
    // ids / usernames.
    const safeUser = cleanUser.replace(/[(),*]/g, ' ').trim()
    if (!safeUser) return null
    let coach: any = null
    try {
      const { data } = await supabase
        .from('coaches')
        .select('*')
        .or(`name.ilike.%${safeUser}%,name.ilike.%${normUser}%,email.ilike.%${safeUser}%,id.eq.${safeUser},id.eq.${normUser}`)
        .limit(1)
      coach = data && data.length > 0 ? data[0] : null
    } catch {}
    if (!coach) {
      try {
        const { data } = await supabase
          .from('users')
          .select('*')
          .ilike('role', '%coach%')
          .or(`name.ilike.%${safeUser}%,name.ilike.%${normUser}%,email.ilike.%${safeUser}%,id.eq.${safeUser},id.eq.${normUser}`)
          .limit(1)
        coach = data && data.length > 0 ? data[0] : null
      } catch {}
    }
    return coach
  }

  // --- Fast path: built-in admin / CEO portal accounts ---
  // These never need Supabase Auth. Resolving them locally keeps login fast
  // and immune to GoTrue /auth/v1/token latency or outages.
  if (coachDefaultPasswords.includes(cleanPass) && (normUser === 'admin' || normUser === 'administrator' || normUser === 'superadmin')) {
    const token = `admin-auth-${Date.now()}-${Math.random().toString(36).slice(2)}`
    return new Response(JSON.stringify({
      success: true,
      role: 'admin',
      user: 'Admin',
      student_id: null,
      coach_id: null,
      token
    }), { status: 200, headers: jsonHeaders })
  }

  if (ceoPasswords.includes(cleanPass) && (normUser === 'ceo' || normUser === 'chief' || normUser === 'chiefexecutive')) {
    const token = `ceo-auth-${Date.now()}-${Math.random().toString(36).slice(2)}`
    return new Response(JSON.stringify({
      success: true,
      role: 'ceo',
      user: 'Chief Executive Officer',
      student_id: null,
      coach_id: null,
      token
    }), { status: 200, headers: jsonHeaders })
  }

  // --- Fast path: portal students / coaches with default portal passwords ---
  // Student rows rarely have a matching Supabase Auth user. Calling GoTrue
  // first made every student login wait for a failing /auth/v1/token request
  // (7s+ during slow periods and a 504 timeout when GoTrue was degraded).
  if (studentDefaultPasswords.includes(cleanPass)) {
    const student = await findStudentRecord()
    if (student) {
      const token = `student-auth-${Date.now()}-${Math.random().toString(36).slice(2)}`
      return studentSuccess(student, token)
    }
  }

  if (coachDefaultPasswords.includes(cleanPass)) {
    const coach = await findCoachRecord()
    if (coach) return coachSuccess(coach)
    if (normUser === 'coach' || normUser.startsWith('coach') || normUser === 'headcoach' || normUser === 'trainer') {
      const displayName = cleanUser.charAt(0).toUpperCase() + cleanUser.slice(1)
      return coachSuccess({ id: 'coach-1', name: displayName }, displayName)
    }
  }

  // --- Try Supabase Auth next (accounts with real Supabase Auth passwords) ---
  let sbJwt: string | null = null
  let sbUser: any = null
  let sbError: any = null
  let sbAuthUnavailable = false

  try {
    const authPromise = supabase.auth.signInWithPassword({
      email,
      password: cleanPass
    })
    let authTimer: number | undefined
    const timeoutPromise = new Promise((resolve) => {
      authTimer = setTimeout(() => {
        sbAuthUnavailable = true
        resolve({
          data: { user: null, session: null },
          error: new Error('Supabase Auth timeout')
        })
      }, 6000)
    })
    const { data, error } = await Promise.race([authPromise, timeoutPromise]) as any
    if (authTimer !== undefined) clearTimeout(authTimer)
    sbUser = data?.user || null
    sbError = error
    if (data?.session?.access_token) {
      sbJwt = data.session.access_token
    }
  } catch (e) {
    sbError = e
  }

  // GoTrue 5xx / network failures are transient; report 503 (not 401) so the
  // client knows the credentials were not actually rejected.
  const sbErrStatus = Number(sbError?.status || 0)
  if (!sbUser && sbError && (sbAuthUnavailable || sbErrStatus >= 500 || /timeout|fetch failed|network/i.test(String(sbError?.message || '')))) {
    if (!sbJwt) {
      return new Response(JSON.stringify({ success: false, error: 'Authentication service unavailable' }), {
        status: 503,
        headers: jsonHeaders
      })
    }
  }

  if (sbUser && !sbError) {
    const role = String(sbUser.user_metadata?.role || 'authenticated').trim().toLowerCase();
    let coachId = sbUser.user_metadata?.coach_id || null;
    // Older accounts created without coach_id metadata: resolve the coach row
    // by login email so the coach portal can still link to its profile/batches.
    if (!coachId && role === 'coach') {
      try {
        const loginEmail = String(sbUser.email || email || '').trim().toLowerCase();
        if (loginEmail) {
          const { data: coachRows } = await supabase
            .from('coaches')
            .select('id')
            .ilike('email', loginEmail)
            .limit(1);
          if (coachRows && coachRows.length > 0 && coachRows[0].id) {
            coachId = String(coachRows[0].id);
          }
        }
      } catch (_) {}
    }
    return new Response(JSON.stringify({
      success: true,
      role: role,
      user: sbUser.email || cleanUser,
      student_id: sbUser.user_metadata?.student_id || null,
      coach_id: coachId,
      token: sbJwt
    }), {
      status: 200,
      headers: jsonHeaders
    });
  }

  // --- Fallback: student record with a valid Supabase Auth session ---
  if (sbJwt) {
    const student = await findStudentRecord()
    if (student) return studentSuccess(student, sbJwt)
  }

  return new Response(JSON.stringify({ success: false, error: 'Invalid credentials' }), {
    status: 401,
    headers: jsonHeaders
  })
})
