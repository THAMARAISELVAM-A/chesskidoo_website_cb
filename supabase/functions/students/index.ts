import { checkRateLimit } from './rate_limit.js'

Deno.serve(async (req) => {
  const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2')
  
  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  
  if (!supabaseUrl || !supabaseKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    })
  }
  
  const supabase = createClient(supabaseUrl, supabaseKey)

  const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') || '*'

  const corsHeaders = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-token, x-portal-role, x-portal-student-id',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS'
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // --- Rate Limiting ---
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
  const rateLimitResult = await checkRateLimit(ip, 'students')
  
  if (!rateLimitResult.allowed) {
    return new Response(JSON.stringify({ 
      error: 'Rate limit exceeded',
      retryAfter: Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000)
    }), { 
      status: 429, 
      headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
    })
  }

  // --- Authentication ---
  const { import_rate_limit } = await import('./rate_limit.js') // Just in case it needs explicit import, but it's already imported at top
  const { validateAuth } = await import('./rate_limit.js')
  
  const auth = await validateAuth(req, supabase)
  if (!auth.allowed) {
    return new Response(JSON.stringify({ error: auth.error }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }

   // --- Input Validation Helpers ---
   function sanitizeString(str: unknown, maxLength = 255): string {
     if (typeof str !== 'string') return ''
     return str.slice(0, maxLength).replace(/[<>"'`;]/g, '').trim()
   }

    function validatePhone(phone: unknown): string {
      if (!phone || typeof phone !== 'string') return ''
      const digits = phone.replace(/\D/g, '').slice(0, 15)
      // Accept phone numbers with at least 1 digit to support international numbers
      // Country-specific validation is done in the frontend
      return digits.length >= 1 ? digits : ''
    }

   function validateCountryCode(code: unknown): string {
     if (!code || typeof code !== 'string') return 'IN'
     const upper = code.toUpperCase()
     // List of valid ISO 3166-1 alpha-2 country codes supported by the frontend
     const validCodes = ['IN','US','GB','CA','AU','DE','FR','JP','CN','BR','MX','IT','ES','RU','KR','SG','MY','TH','ID','PH','VN','AE','SA','PK','BD','LK','ZA','NG','EG','NL','BE','SE','NO','DK','FI','PL','TR','IL','AR','CL','CO','NZ','TW']
     return validCodes.includes(upper) ? upper : 'IN'
   }

  function validateRating(rating: unknown): number {
    const num = parseInt(String(rating))
    if (isNaN(num) || num < 0 || num > 3500) return 800
    return num
  }

  function validateStatus(status: unknown): string {
    const valid = ['active', 'pending', 'inactive', 'archived', 'waitlist', 'upcoming']
    return valid.includes(String(status)) ? String(status) : 'pending'
  }

  function isValidDateStr(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const d = new Date(value + 'T00:00:00Z')
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
  }

  function isValidEmail(email: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  }

  async function coachExists(coachId: string): Promise<boolean> {
    try {
      const { data, error } = await supabase
        .from('coaches')
        .select('id')
        .eq('id', coachId)
        .limit(1)
      if (error) return true // never block a save on a lookup failure
      return !!(data && data.length > 0)
    } catch (_e) {
      return true
    }
  }

   const COUNTRY_CODES = [
     { code: 'IN', dial: '91', length: 10 },
     { code: 'US', dial: '1', length: 10 },
     { code: 'GB', dial: '44', length: 10 },
     { code: 'CA', dial: '1', length: 10 },
     { code: 'AU', dial: '61', length: 9 },
     { code: 'DE', dial: '49', length: 10 },
     { code: 'FR', dial: '33', length: 9 },
     { code: 'JP', dial: '81', length: 10 },
     { code: 'CN', dial: '86', length: 11 },
     { code: 'BR', dial: '55', length: 10 },
     { code: 'MX', dial: '52', length: 10 },
     { code: 'IT', dial: '39', length: 10 },
     { code: 'ES', dial: '34', length: 9 },
     { code: 'RU', dial: '7', length: 10 },
     { code: 'KR', dial: '82', length: 9 },
     { code: 'SG', dial: '65', length: 8 },
     { code: 'MY', dial: '60', length: 9 },
     { code: 'TH', dial: '66', length: 9 },
     { code: 'ID', dial: '62', length: 10 },
     { code: 'PH', dial: '63', length: 10 },
     { code: 'VN', dial: '84', length: 9 },
     { code: 'AE', dial: '971', length: 9 },
     { code: 'SA', dial: '966', length: 9 },
     { code: 'PK', dial: '92', length: 10 },
     { code: 'BD', dial: '880', length: 10 },
     { code: 'LK', dial: '94', length: 9 },
     { code: 'ZA', dial: '27', length: 9 },
     { code: 'NG', dial: '234', length: 10 },
     { code: 'EG', dial: '20', length: 10 },
     { code: 'NL', dial: '31', length: 9 },
     { code: 'BE', dial: '32', length: 9 },
     { code: 'SE', dial: '46', length: 9 },
     { code: 'NO', dial: '47', length: 8 },
     { code: 'DK', dial: '45', length: 8 },
     { code: 'FI', dial: '358', length: 9 },
     { code: 'PL', dial: '48', length: 9 },
     { code: 'TR', dial: '90', length: 10 },
     { code: 'IL', dial: '972', length: 9 },
     { code: 'AR', dial: '54', length: 10 },
     { code: 'CL', dial: '56', length: 9 },
     { code: 'CO', dial: '57', length: 10 },
     { code: 'NZ', dial: '64', length: 9 },
     { code: 'TW', dial: '886', length: 9 }
   ];

   function parseStoredPhone(phoneStr: string) {
      if (!phoneStr) return { countryCode: 'IN', localNumber: '' };
      const digits = phoneStr.replace(/\D/g, '');
      if (digits.length === 10) {
        if (digits.startsWith('658') || digits.startsWith('659')) {
          return { countryCode: 'SG', localNumber: digits.slice(2) };
        }
        if (digits.startsWith('6') || digits.startsWith('7') || digits.startsWith('8') || digits.startsWith('9')) {
          return { countryCode: 'IN', localNumber: digits };
        }
      }
      const sortedCountries = [...COUNTRY_CODES].sort((a, b) => b.dial.length - a.dial.length);
      for (const c of sortedCountries) {
        if (digits.startsWith(c.dial)) {
          const local = digits.slice(c.dial.length);
          if (local.length >= c.length - 2 && local.length <= c.length + 2) {
            return { countryCode: c.code, localNumber: local };
          }
        }
      }
      return { countryCode: 'IN', localNumber: digits };
    }

   // Centers lookup (kept separate from student queries so the students_decrypted
   // view and PostgREST embedding limitations never break student reads; if the
   // centers table is not migrated yet this simply stays empty).
   let centersMap: Record<string, { name: string; code: string }> = {};
   try {
     const { data: centersData } = await supabase.from('centers').select('id, name, code');
     if (Array.isArray(centersData)) {
       for (const c of centersData as any[]) {
         centersMap[String(c.id)] = { name: c.name, code: c.code };
       }
     }
   } catch (_e) {}

// Transform DB row to API response
    function transformStudent(s: Record<string, unknown>) {
      const status = s.status || 'pending';
      const fee = s.monthly_fee ?? s.fee ?? s.fees ?? s.tuition_fee ?? 0;
      const originalPhone = String(s.parent_phone || s.phone || '');
      const parsed = parseStoredPhone(originalPhone);
      const centerRow = s.center_id ? centersMap[String(s.center_id)] : undefined;

      return {
        id: s.id,
        name: s.name || '',
        full_name: s.name || '',
        email: s.email || '',
        phone: parsed.localNumber || originalPhone,
        parent_phone: parsed.localNumber || originalPhone,
        parent_name: s.parent_name || '',
        age: s.age || null,
        grade: s.grade || null,
        level: s.grade || 'Beginner',
        enrollment_date: s.enrollment_date || '',
        join_date: s.enrollment_date || '',
        address: s.address || '',
        country_code: (parsed.countryCode && parsed.countryCode !== 'IN') ? parsed.countryCode : (s.country_code || 'IN'),
        status: status,
        payment_status: s.payment_status || (status === 'active' ? 'Paid' : (['pending', 'waitlist', 'upcoming'].includes(status) ? 'Pending' : 'Due')),
        coach_id: s.coach_id || null,
        rating: s.rating || 800,
        current_rating: s.rating || 800,
        notes: (typeof s.notes === 'string' ? s.notes.replace(/\[LM:(online|offline)\]/g, '').trim() : ''),
        learning_mode: (typeof s.notes === 'string' && s.notes.includes('[LM:offline]')) ? 'offline' : 'online',
        session_mode: s.session_mode || null,
        session_time: s.session_time || null,
        batch_type: s.session_mode || null,
        batch_time: s.session_time || null,
        monthly_fee: parseInt(String(fee)) || 0,
        due_date: s.due_date || null,
        account_status: s.account_status || 'active',
         lichess_username: s.lichess_username || '',
         chesscom_username: s.chesscom_username || '',
         chessable_username: s.chessable_username || '',
         skill_breakdown: s.skill_breakdown || s.skills || null,
         credit_balance: s.credit_balance !== undefined ? Number(s.credit_balance) : 0,
        outstanding_balance: s.outstanding_balance !== undefined ? Number(s.outstanding_balance) : 0,
        billing_anchor_year: s.billing_anchor_year !== undefined ? Number(s.billing_anchor_year) : null,
        billing_anchor_month: s.billing_anchor_month !== undefined ? Number(s.billing_anchor_month) : null,
        last_payment_applied_month: s.last_payment_applied_month || null,
        created_at: s.created_at,
        updated_at: s.updated_at,
        password: s.password || null,
        center_id: s.center_id || null,
        center_name: (s.centers as any)?.name || centerRow?.name || null,
        center_code: (s.centers as any)?.code || centerRow?.code || null
      }
    }

    // Fetch the time-based status history for a single student.
    async function fetchStatusHistory(studentId: string) {
      const { data, error } = await supabase
        .from('student_status_history')
        .select('*')
        .eq('student_id', studentId)
        .order('effective_month', { ascending: true })
      if (error) {
        console.warn('Failed to fetch status history:', error.message)
        return []
      }
      return data || []
    }

  try {
    const url = new URL(req.url)
    const id = url.searchParams.get('id')
    const method = req.method

     // GET - List all students with pagination
     if (method === 'GET') {
       const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'))
       const limit = Math.min(1000, Math.max(1, parseInt(url.searchParams.get('limit') || '100')))
       const offset = (page - 1) * limit
       const search = sanitizeString(url.searchParams.get('search') || '', 100)
       const coachFilter = sanitizeString(url.searchParams.get('coach_id') || '', 50)
       const statusFilter = sanitizeString(url.searchParams.get('status') || '', 50)
       
        let query = supabase
          .from('students_decrypted')  // Use decrypted view to automatically decrypt PII
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .range(offset, offset + limit - 1)
       
       if (search) {
         query = query.or(`name.ilike.%${search}%,email.ilike.%${search}%,parent_phone.ilike.%${search}%`)
       }
       if (id) {
         query = query.eq('id', sanitizeString(id, 100))
       }
       if (coachFilter) {
         query = query.eq('coach_id', coachFilter)
       }
       if (statusFilter) {
         query = query.eq('status', statusFilter)
       }
       
       let { data: students, error, count } = await query
       
       if (error) {
         console.warn('Decrypted view query failed, falling back to raw students table:', error.message)
         let fallbackQuery = supabase
           .from('students')
           .select('*', { count: 'exact' })
           .order('created_at', { ascending: false })
           .range(offset, offset + limit - 1)
         
         if (search) {
           fallbackQuery = fallbackQuery.or(`name.ilike.%${search}%,email.ilike.%${search}%,parent_phone.ilike.%${search}%`)
         }
         if (id) {
           fallbackQuery = fallbackQuery.eq('id', sanitizeString(id, 100))
         }
         if (coachFilter) {
           fallbackQuery = fallbackQuery.eq('coach_id', coachFilter)
         }
         if (statusFilter) {
           fallbackQuery = fallbackQuery.eq('status', statusFilter)
         }
         
         const fallbackRes = await fallbackQuery
         if (fallbackRes.error) {
           return new Response(JSON.stringify({ error: fallbackRes.error.message }), {
             status: 500,
             headers: { ...corsHeaders, 'Content-Type': 'application/json' }
           })
         }
         students = fallbackRes.data
         count = fallbackRes.count
       }
       
const transformed = (students || []).map(transformStudent)

        // Attach time-based status history for each student so the LMS can
        // evaluate fees per month instead of by a single current-status flag.
        // Fetch in bulk (one query per 200 students) instead of one query per
        // student — the per-student loop added 80+ sequential REST round-trips
        // to every /api/students list call.
        const historiesByStudent = new Map<string, unknown[]>()
        const studentIds = transformed
          .map((stu) => String(stu.id || ''))
          .filter(Boolean)
        for (let i = 0; i < studentIds.length; i += 200) {
          const chunk = studentIds.slice(i, i + 200)
          try {
            const { data: histRows, error: histErr } = await supabase
              .from('student_status_history')
              .select('*')
              .in('student_id', chunk)
              .order('effective_month', { ascending: true })
            if (histErr) {
              console.warn('Failed to fetch status history:', histErr.message)
              continue
            }
            for (const row of (histRows || []) as Array<Record<string, unknown>>) {
              const key = String(row.student_id)
              if (!historiesByStudent.has(key)) historiesByStudent.set(key, [])
              historiesByStudent.get(key)!.push(row)
            }
          } catch (_e) {
            console.warn('Failed to fetch status history batch')
          }
        }
        const withHistory = transformed.map((stu) => ({
          ...stu,
          status_history: historiesByStudent.get(String(stu.id)) || [],
        }))

        return new Response(JSON.stringify({
          data: withHistory,
          pagination: {
            page,
            limit,
            total: count || transformed.length,
            total_pages: count ? Math.ceil(count / limit) : 1
          }
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
       }

    // POST - Create new student
    if (method === 'POST') {
      let rawBody: Record<string, unknown> = {}
      try { rawBody = await req.json() } catch (_e) {}
      
      const name = sanitizeString(rawBody.name || rawBody.full_name, 100)
      if (!name || name.length < 2) {
        return new Response(JSON.stringify({ error: 'Name is required (2-100 characters)' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

       // Encrypt sensitive PII fields
       const parentPhone = validatePhone(rawBody.parent_phone || rawBody.phone)
       const phone = validatePhone(rawBody.phone || rawBody.parent_phone)
       const email = sanitizeString(rawBody.email, 254)
       const address = sanitizeString(rawBody.address, 500)
       const countryCode = validateCountryCode(rawBody.country_code)

       if (email && !isValidEmail(email)) {
         return new Response(JSON.stringify({ error: 'Invalid email address' }), {
           status: 400,
           headers: { ...corsHeaders, 'Content-Type': 'application/json' }
         })
       }

       const enrollmentDate = sanitizeString(rawBody.enrollment_date || rawBody.join_date, 10) || new Date().toISOString().split('T')[0]
       if (!isValidDateStr(enrollmentDate)) {
         return new Response(JSON.stringify({ error: 'Invalid enrollment date (expected YYYY-MM-DD)' }), {
           status: 400,
           headers: { ...corsHeaders, 'Content-Type': 'application/json' }
         })
       }

       // If due_date is missing, default to the 5th of the next month
       const dueDate = rawBody.due_date
         ? String(rawBody.due_date).slice(0, 10)
         : (() => {
             const now = new Date();
             let y = now.getUTCFullYear();
             let m = now.getUTCMonth() + 1; // next month
             if (m > 11) { m = 0; y++; }
             return new Date(Date.UTC(y, m, 5)).toISOString().split('T')[0];
           })();
       if (!isValidDateStr(dueDate)) {
         return new Response(JSON.stringify({ error: 'Invalid due date (expected YYYY-MM-DD)' }), {
           status: 400,
           headers: { ...corsHeaders, 'Content-Type': 'application/json' }
         })
       }
       if (dueDate < enrollmentDate) {
         return new Response(JSON.stringify({ error: 'Due date cannot be before the enrollment date' }), {
           status: 400,
           headers: { ...corsHeaders, 'Content-Type': 'application/json' }
         })
       }

       const coachId = rawBody.coach_id ? sanitizeString(String(rawBody.coach_id), 50) : null
       if (coachId && !(await coachExists(coachId))) {
         return new Response(JSON.stringify({ error: 'Invalid coach selected' }), {
           status: 400,
           headers: { ...corsHeaders, 'Content-Type': 'application/json' }
         })
       }

       const newStudent: Record<string, unknown> = {
         id: crypto.randomUUID(),
         name: name,
         phone: phone,  // Will be encrypted via trigger
         parent_phone: parentPhone,  // Will be encrypted via trigger
         email: email,  // Will be encrypted via trigger
         address: address,  // Will be encrypted via trigger
         country_code: countryCode,
         parent_name: sanitizeString(rawBody.parent_name, 100),
         age: rawBody.age ? parseInt(String(rawBody.age)) || null : null,
         grade: sanitizeString(rawBody.grade || rawBody.level, 50),
         enrollment_date: enrollmentDate,
         status: validateStatus(rawBody.status),
         coach_id: coachId,
         rating: validateRating(rawBody.rating || rawBody.current_rating),
         session_mode: sanitizeString(rawBody.session_mode || rawBody.batch_type, 50) || null,
         session_time: sanitizeString(rawBody.session_time || rawBody.batch_time, 100) || null,
         monthly_fee: parseInt(String(rawBody.monthly_fee || rawBody.fee)) || 0,
         due_date: dueDate,
          notes: `[LM:${sanitizeString(rawBody.learning_mode, 50) || 'online'}] ${sanitizeString(rawBody.notes, 2000)}`.trim(),
          center_id: rawBody.center_id ? sanitizeString(String(rawBody.center_id), 64) : null,
          account_status: 'active',
          lichess_username: sanitizeString(rawBody.lichess_username, 100),
          chesscom_username: sanitizeString(rawBody.chesscom_username, 100),
          chessable_username: sanitizeString(rawBody.chessable_username, 100),
          created_at: new Date().toISOString()
         }
      
      let { data: insertedStudent, error: insertError } = await supabase
        .from('students')
        .insert(newStudent)
        .select('id')
        .single()
      
      if (insertError) {
        if (insertError.message.includes('country_code') || insertError.code === 'PGRST204') {
          console.warn('country_code column not found, retrying insert without it')
          const fallbackStudent = { ...newStudent }
          delete fallbackStudent.country_code
          if (insertError.message.includes('center_id')) delete fallbackStudent.center_id
          
          const retryRes = await supabase
            .from('students')
            .insert(fallbackStudent)
            .select('id')
            .single()
          
          insertedStudent = retryRes.data
          insertError = retryRes.error
        }
      }
      
      if (insertError) {
        return new Response(JSON.stringify({ error: insertError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      // Seed an initial Active status history record for newly created students so
      // fee calculations always have a baseline. (Safe to skip if the table
      // does not exist yet — the app falls back to the record status.)
      try {
        const createdMonth = newStudent.created_at
          ? new Date(newStudent.created_at)
          : new Date()
        const effectiveMonth = `${createdMonth.getUTCFullYear()}-${String(createdMonth.getUTCMonth() + 1).padStart(2, '0')}`
        await supabase.from('student_status_history').insert({
          student_id: insertedStudent.id,
          status: 'active',
          effective_month: effectiveMonth,
          changed_at: new Date().toISOString(),
          changed_by: 'system'
        })
      } catch (histErr) {
        console.warn('Failed to seed initial status history:', histErr)
      }

      let decryptedStudent = null
      const { data: viewStudent, error: decryptError } = await supabase
        .from('students_decrypted')
        .select('*')
        .eq('id', insertedStudent.id)
        .single()
      
      if (decryptError) {
        console.warn('Decrypted view fetch failed on insert, falling back to raw students table:', decryptError.message)
        const fallbackRes = await supabase
          .from('students')
          .select('*')
          .eq('id', insertedStudent.id)
          .single()
        
        if (fallbackRes.error) {
          return new Response(JSON.stringify({ error: fallbackRes.error.message }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        decryptedStudent = fallbackRes.data
      } else {
        decryptedStudent = viewStudent
      }
      
      return new Response(JSON.stringify(decryptedStudent ? { ...transformStudent(decryptedStudent), status_history: await fetchStatusHistory(insertedStudent.id) } : { success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // PUT - Update student
    if (method === 'PUT') {
      if (!id) {
        return new Response(JSON.stringify({ error: 'ID is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      
      let rawBody: Record<string, unknown> = {}
      try { rawBody = await req.json() } catch (_e) {}
      
      const updateData: Record<string, unknown> = {}
      
      if (rawBody.name !== undefined || rawBody.full_name !== undefined) {
        const newName = sanitizeString(rawBody.name || rawBody.full_name, 100);
        if (!newName || newName.length < 2) {
          return new Response(JSON.stringify({ error: 'Name is required (2-100 characters)' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        updateData.name = newName;
      }
      if (rawBody.phone !== undefined) updateData.phone = validatePhone(rawBody.phone);
      if (rawBody.parent_phone !== undefined) updateData.parent_phone = validatePhone(rawBody.parent_phone);
      if (rawBody.email !== undefined) {
        const newEmail = sanitizeString(rawBody.email, 254);
        if (newEmail && !isValidEmail(newEmail)) {
          return new Response(JSON.stringify({ error: 'Invalid email address' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        updateData.email = newEmail;
      }
      if (rawBody.age !== undefined) updateData.age = parseInt(String(rawBody.age)) || null;
      if (rawBody.grade !== undefined || rawBody.level !== undefined) {
        updateData.grade = sanitizeString(rawBody.grade || rawBody.level, 50);
      }
      if (rawBody.parent_name !== undefined) updateData.parent_name = sanitizeString(rawBody.parent_name, 100);
      if (rawBody.address !== undefined) updateData.address = sanitizeString(rawBody.address, 500);
      if (rawBody.enrollment_date !== undefined || rawBody.join_date !== undefined) {
        const newEnroll = sanitizeString(rawBody.enrollment_date || rawBody.join_date, 10);
        if (newEnroll && !isValidDateStr(newEnroll)) {
          return new Response(JSON.stringify({ error: 'Invalid enrollment date (expected YYYY-MM-DD)' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        updateData.enrollment_date = newEnroll;
      }
      if (rawBody.status !== undefined) {
        const newStatus = validateStatus(rawBody.status);
        updateData.status = newStatus;
        updateData.account_status = newStatus;

        // ── Time-based status history ───────────────────────────────────────
        // Record the change in student_status_history so fee calculations
        // can determine the student's status for ANY month, not just today.
        if (newStatus === 'active' || newStatus === 'inactive') {
          try {
            const now = new Date();
            const effectiveMonth = (rawBody.effective_month && typeof rawBody.effective_month === "string" && /^\d{4}-\d{2}$/.test(rawBody.effective_month))
              ? rawBody.effective_month
              : `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

            // Record a row unless this exact (status, effective_month) pair is
            // already on the timeline. Comparing against the EXACT pair — not
            // just the latest row — means repeated saves stay idempotent even
            // when the admin applies a status to a month earlier than the most
            // recent entry (retroactive changes), while a genuine status
            // change or the same status for a new month is still recorded.
            const { data: exactRows } = await supabase
              .from('student_status_history')
              .select('id')
              .eq('student_id', id)
              .eq('status', newStatus)
              .eq('effective_month', effectiveMonth)
              .limit(1);

            const alreadyRecorded = !!(exactRows && exactRows.length);

            if (!alreadyRecorded) {
              await supabase.from('student_status_history').insert({
                student_id: id,
                status: newStatus,
                effective_month: effectiveMonth,
                changed_at: now.toISOString(),
                changed_by: (auth as any)?.user?.email || 'admin'
              });
            }
          } catch (histErr) {
            console.warn('Failed to record status history:', histErr);
          }
        }
      }
      if (rawBody.payment_status !== undefined) {
        const pstatus = String(rawBody.payment_status);
        updateData.payment_status = pstatus;
      }
      if (rawBody.coach_id !== undefined) {
        const newCoachId = rawBody.coach_id ? sanitizeString(String(rawBody.coach_id), 50) : null;
        if (newCoachId && !(await coachExists(newCoachId))) {
          return new Response(JSON.stringify({ error: 'Invalid coach selected' }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        updateData.coach_id = newCoachId;
      }
      if (rawBody.center_id !== undefined) updateData.center_id = rawBody.center_id ? sanitizeString(String(rawBody.center_id), 64) : null;
      if (rawBody.rating !== undefined || rawBody.current_rating !== undefined) {
        updateData.rating = validateRating(rawBody.rating || rawBody.current_rating);
      }
      if (rawBody.notes !== undefined) updateData.notes = sanitizeString(rawBody.notes, 2000);
      if (rawBody.learning_mode !== undefined) {
         const currentNotes = (updateData.notes !== undefined ? updateData.notes : (typeof rawBody.notes === 'string' ? rawBody.notes : ''));
         updateData.notes = `[LM:${sanitizeString(String(rawBody.learning_mode), 50) || 'online'}] ${currentNotes}`.trim();
      }
      if (rawBody.session_mode !== undefined || rawBody.batch_type !== undefined) {
        updateData.session_mode = sanitizeString(rawBody.session_mode || rawBody.batch_type, 50);
      }
      if (rawBody.session_time !== undefined || rawBody.batch_time !== undefined) {
        updateData.session_time = sanitizeString(rawBody.session_time || rawBody.batch_time, 100);
      }
      if (rawBody.monthly_fee !== undefined || rawBody.fee !== undefined || rawBody.fees !== undefined || rawBody.tuition_fee !== undefined) {
        const feeVal = parseInt(String(rawBody.monthly_fee ?? rawBody.fee ?? rawBody.fees ?? rawBody.tuition_fee)) || 0;
        updateData.monthly_fee = feeVal;
      }
       if (rawBody.due_date !== undefined) {
         const newDue = rawBody.due_date ? String(rawBody.due_date).slice(0, 10) : '';
         if (newDue && !isValidDateStr(newDue)) {
           return new Response(JSON.stringify({ error: 'Invalid due date (expected YYYY-MM-DD)' }), {
             status: 400,
             headers: { ...corsHeaders, 'Content-Type': 'application/json' }
           })
         }
         updateData.due_date = newDue || null;
       }
       if (rawBody.country_code !== undefined) {
         updateData.country_code = validateCountryCode(rawBody.country_code);
       }
       if (rawBody.lichess_username !== undefined) {
         updateData.lichess_username = sanitizeString(rawBody.lichess_username, 100);
       }
       if (rawBody.chesscom_username !== undefined) {
         updateData.chesscom_username = sanitizeString(rawBody.chesscom_username, 100);
       }
        if (rawBody.chessable_username !== undefined) {
          updateData.chessable_username = sanitizeString(rawBody.chessable_username, 100);
        }
         if (rawBody.skill_breakdown !== undefined) {
           updateData.skill_breakdown = rawBody.skill_breakdown;
         }
         // NOTE: `password` is intentionally not accepted/written here; the live
         // students table has no password column (login uses the default code).
         const effEnroll = updateData.enrollment_date !== undefined ? String(updateData.enrollment_date || '') : '';
         const effDue = updateData.due_date !== undefined ? String(updateData.due_date || '') : '';
         if (effEnroll && effDue && effDue < effEnroll) {
           return new Response(JSON.stringify({ error: 'Due date cannot be before the enrollment date' }), {
             status: 400,
             headers: { ...corsHeaders, 'Content-Type': 'application/json' }
           })
         }
        
        updateData.updated_at = new Date().toISOString();
      
      let { data: updatedStudent, error: updateError } = await supabase
        .from('students')
        .update(updateData)
        .eq('id', id)
        .select('id')
        .single()
      
      if (updateError) {
        if (updateError.message.includes('country_code') || updateError.code === 'PGRST204') {
          console.warn('country_code column not found, retrying update without it')
          const fallbackData = { ...updateData }
          delete fallbackData.country_code
          if (updateError.message.includes('center_id')) delete fallbackData.center_id
          
          const retryRes = await supabase
            .from('students')
            .update(fallbackData)
            .eq('id', id)
            .select('id')
            .single()
          
          updatedStudent = retryRes.data
          updateError = retryRes.error
        }
      }
      
      if (updateError) {
        return new Response(JSON.stringify({ error: updateError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }

      let decryptedStudent = null
      const { data: viewStudent, error: decryptError } = await supabase
        .from('students_decrypted')
        .select('*')
        .eq('id', id)
        .single()
      
      if (decryptError) {
        console.warn('Decrypted view fetch failed on update, falling back to raw students table:', decryptError.message)
        const fallbackRes = await supabase
          .from('students')
          .select('*')
          .eq('id', id)
          .single()
        
        if (fallbackRes.error) {
          return new Response(JSON.stringify({ error: fallbackRes.error.message }), {
            status: 400,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }
        decryptedStudent = fallbackRes.data
      } else {
        decryptedStudent = viewStudent
      }
      
      return new Response(JSON.stringify(decryptedStudent ? { ...transformStudent(decryptedStudent), status_history: await fetchStatusHistory(id) } : { success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // DELETE - Delete student
    if (method === 'DELETE') {
      if (!id) {
        return new Response(JSON.stringify({ error: 'ID is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      
      const sanitizedId = sanitizeString(id, 50)
      
      // 1. Delete associated achievements to avoid foreign key violations (no ON DELETE CASCADE is set on remote db)
      try {
        await supabase.from('achievements').delete().eq('student_id', sanitizedId);
      } catch (e) {
        console.warn("Failed to delete achievements:", e);
      }
      
      // 2. Delete registrations from event_registrations table
      try {
        await supabase.from('event_registrations').delete().eq('student_id', sanitizedId);
      } catch (e) {
        console.warn("Failed to delete event registrations:", e);
      }
      
      // 3. Clean up JSONB fields in events table (registered_students and registrations_data)
      try {
        const { data: affectedEvents } = await supabase
          .from('events')
          .select('id, registered_students, registrations_data')
          .contains('registered_students', [sanitizedId]);

        if (affectedEvents && affectedEvents.length > 0) {
          for (const ev of affectedEvents) {
            const newRegistered = (ev.registered_students || []).filter((sid: string) => sid !== sanitizedId);
            const newRegsData = (ev.registrations_data || []).filter((r: any) => r.student_id !== sanitizedId);
            
            await supabase.from('events')
              .update({
                registered_students: newRegistered,
                registrations_data: newRegsData,
                current_participants: newRegsData.filter((r: any) => r.registration_status !== 'waitlisted').length,
                updated_at: new Date().toISOString()
              })
              .eq('id', ev.id);
          }
        }
      } catch (e) {
        console.warn("Failed to clean up events JSONB data:", e);
      }

      // 4. Finally, delete the student
      const { error: deleteError } = await supabase
        .from('students')
        .delete()
        .eq('id', sanitizedId)
      
      if (deleteError) {
        return new Response(JSON.stringify({ error: deleteError.message }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        })
      }
      
      return new Response(JSON.stringify({ success: true, id: sanitizedId }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
