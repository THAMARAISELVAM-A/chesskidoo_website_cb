import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.105.1';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';
const JWT_SECRET = Deno.env.get('JWT_SECRET') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-token, x-portal-role, x-portal-student-id, x-user-role, x-student-id'
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function getSupabaseClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing Supabase credentials');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

function isValidId(value: unknown) {
  return (typeof value === 'string' && value.trim().length > 0) || typeof value === 'number';
}

function isUuid(value: unknown) {
  return isValidId(value);
}

async function getAllAssignments() {
   const supabase = getSupabaseClient();
   const { data, error } = await supabase.from('homework_assignments').select('*').order('created_at', { ascending: false }).limit(200);
   if (error) {
     console.warn('[Homework] getAllAssignments error:', error.message);
     return [];
   }
   return (data || []).map((a: any) => ({
     ...a,
     questions_files: a.questions_files || []
   }));
 }

async function getAssignmentById(id: string) {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.from('homework_assignments').select('*').eq('id', id).single();
    if (error) {
      console.warn('[Homework] getAssignmentById error:', error.message);
      return null;
    }
    // Add recipient_count
    if (data) {
      if (data.target_type === 'all') {
        const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).in('status', ['active', 'pending']);
        data.recipient_count = count || 0;
      } else if (data.target_type === 'batch' && data.batch_id) {
        const { data: batch } = await supabase.from('batches').select('student_ids').eq('id', data.batch_id).single();
        const ids = batch?.student_ids || [];
        data.recipient_count = Array.isArray(ids) ? ids.length : 0;
      } else {
        data.recipient_count = 1;
      }
    }
    return data;
  }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Authentication for write operations
  const isWrite = req.method !== 'GET';
  if (isWrite) {
    const authHeader = req.headers.get('Authorization') || req.headers.get('authorization') || '';
    const portalToken = req.headers.get('x-portal-token') || req.headers.get('x-client-info') || req.headers.get('apikey');
    const studentHeader = req.headers.get('x-portal-student-id') || req.headers.get('x-student-id');
    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    // Allow student submissions and authorized requests
    const isStudentSubmit = action === 'submit' || !!studentHeader;
    const hasAuth = authHeader || portalToken || isStudentSubmit;

    if (!hasAuth) {
      return jsonResponse({ error: 'Authentication required' }, 401);
    }
  }

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const batchId = url.searchParams.get('batch_id');
    const view = url.searchParams.get('view');
    const action = url.searchParams.get('action');
    const headerStudentId = req.headers.get('x-portal-student-id') || req.headers.get('x-student-id');

    if (req.method === 'GET') {
      const supabase = getSupabaseClient();
      if (view === 'submissions') {
        const page = Math.max(1, parseInt(url.searchParams.get('page') || '1'));
        const limit = Math.min(500, Math.max(1, parseInt(url.searchParams.get('limit') || '500')));
        const offset = (page - 1) * limit;
        const { data: submissions, error, count } = await supabase
          .from('homework_submissions')
          .select('*', { count: 'exact' })
          .order('updated_at', { ascending: false })
          .range(offset, offset + limit - 1);
        if (error) {
          console.warn('[Homework] submissions query error:', error.message);
          return jsonResponse({ data: [], total: 0 });
        }
        return jsonResponse({ data: submissions || [], total: count || (submissions || []).length, page, limit });
      }

      if (id) {
        const assignment = await getAssignmentById(id);
        return jsonResponse(assignment);
      }

       const assignments = await getAllAssignments();
       // Pre-fetch the recipient lookups once instead of issuing one query per
       // assignment (200 assignments meant 200 sequential REST round-trips).
       let activeStudentRecipientCount = 0;
       let batchStudentCounts = new Map<string, number>();
       const needsAllCount = assignments.some((a: any) => a.target_type === 'all');
       const needsBatchCounts = assignments.some((a: any) => a.target_type === 'batch' && a.batch_id);
       if (needsAllCount) {
         const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).in('status', ['active', 'pending']);
         activeStudentRecipientCount = count || 0;
       }
       if (needsBatchCounts) {
         const { data: batches } = await supabase.from('batches').select('id, student_ids');
         for (const b of (batches || []) as Array<Record<string, unknown>>) {
           const ids = b.student_ids;
           batchStudentCounts.set(String(b.id), Array.isArray(ids) ? ids.length : 0);
         }
       }
       const assignmentsWithRecipients = (assignments || []).map((a: any) => {
         if (a.target_type === 'all') {
           return { ...a, recipient_count: activeStudentRecipientCount };
         } else if (a.target_type === 'batch' && a.batch_id) {
           return { ...a, recipient_count: batchStudentCounts.get(String(a.batch_id)) || 0 };
         }
         return { ...a, recipient_count: 1 };
       });

       if (headerStudentId && isUuid(headerStudentId)) {
         const { data: submissions, error: subError } = await supabase
           .from('homework_submissions')
           .select('*')
           .eq('student_id', headerStudentId);

         if (!subError && submissions) {
           const subMap = new Map(submissions.map(s => [s.assignment_id, s]));
           assignmentsWithRecipients.forEach((a: any) => {
             a.student_submission = subMap.get(a.id) || null;
           });
         }
       }

       return jsonResponse({ data: assignmentsWithRecipients, total: assignmentsWithRecipients.length });
    }

    if (req.method === 'POST') {
      const body = await req.json().catch(() => ({}));
      const supabase = getSupabaseClient();

      if (action === 'submit') {
        const studentId = headerStudentId || body.student_id;
        if (!studentId || !isValidId(studentId)) {
          return jsonResponse({ error: 'Student ID header or student_id in body is required for submission' }, 400);
        }
        if (!body.assignment_id || !isValidId(body.assignment_id)) {
          return jsonResponse({ error: 'Valid Assignment ID is required' }, 400);
        }

        const { data: existing } = await supabase
          .from('homework_submissions')
          .select('revision_count')
          .eq('assignment_id', body.assignment_id)
          .eq('student_id', studentId)
          .maybeSingle();

        const revisionCount = existing ? (existing.revision_count || 0) + 1 : 0;

        const { data, error } = await supabase
          .from('homework_submissions')
          .upsert(
            {
              assignment_id: body.assignment_id,
              student_id: studentId,
              submission_text: body.submission_text || '',
              submission_url: body.submission_url || '',
              file_urls: body.file_urls || null,
              status: 'submitted',
              revision_count: revisionCount,
              submitted_at: new Date().toISOString(),
              updated_at: new Date().toISOString()
            },
            { onConflict: 'assignment_id,student_id' }
          )
          .select()
          .single();

        if (error) throw error;
        return jsonResponse({ data, success: true }, 201);
      }

      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        return jsonResponse({ error: 'Title is required' }, 400);
      }

      // Determine target type and validate
      let targetType = body.target_type || 'all';
      let targetStudentId = body.student_id || null;
      let targetBatchId = body.batch_id || null;

      if (targetType === 'student') {
        if (!targetStudentId) {
          return jsonResponse({ error: 'student_id is required when target_type is student' }, 400);
        }
        const { data: studentExists } = await supabase
          .from('students')
          .select('id')
          .eq('id', String(targetStudentId))
          .single();
        if (!studentExists) return jsonResponse({ error: 'Invalid student selected' }, 400);
      } else if (targetType === 'batch') {
        if (!targetBatchId) {
          return jsonResponse({ error: 'batch_id is required when target_type is batch' }, 400);
        }
        const { data: batchExists } = await supabase
          .from('batches')
          .select('id')
          .eq('id', String(targetBatchId))
          .single();
        if (!batchExists) return jsonResponse({ error: 'Invalid batch selected' }, 400);
      } else if (targetType === 'all') {
        // For "all students", batch_id remains null and target_type stays 'all'
        // This makes the homework visible to all students regardless of batch
        targetBatchId = null;
        targetType = 'all';
      }

      const fileList = body.questions_files || body.attachment_urls || null;
      const presentIds = Array.isArray(body.present_student_ids) && body.present_student_ids.length
        ? body.present_student_ids
        : null;
      const { data, error } = await supabase.from('homework_assignments').insert({
        id: body.id || crypto.randomUUID(),
        title,
        description: typeof body.description === 'string' ? body.description.trim() : '',
        due_date: body.due_date || null,
        status: body.status || 'active',
        target_type: targetType,
        student_id: targetStudentId,
        batch_id: targetBatchId,
        created_by: body.created_by || body.coach_id || null,
        coach_id: body.coach_id || body.created_by || null,
        questions_files: fileList,
        attachment_urls: fileList || [],
        present_student_ids: presentIds,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).select().single();
      if (error) throw error;
      return jsonResponse({ data, success: true }, 201);
    }

    if (req.method === 'PUT' || req.method === 'PATCH') {
      const body = await req.json().catch(() => ({}));
      const supabase = getSupabaseClient();

      if (action === 'review') {
        // Support both submission ID and assignment_id for review
        let reviewId = id;
        
        // If no direct ID but assignment_id provided, find submissions for that assignment
        if (!reviewId && batchId) {
          // batchId is used as assignment_id in this context
          const { data: submissions } = await supabase
            .from('homework_submissions')
            .select('id')
            .eq('assignment_id', batchId)
            .limit(1);
          if (submissions && submissions.length > 0) {
            reviewId = submissions[0].id;
          }
        }
        
        if (!reviewId || !isUuid(reviewId)) {
          return jsonResponse({ error: 'Valid Submission ID is required for review. Use ?id=SUBMISSION_ID or ?action=review&batch_id=ASSIGNMENT_ID' }, 400);
        }

        const { data, error } = await supabase
          .from('homework_submissions')
          .update({
            status: body.status,
            feedback: body.feedback || '',
            score: body.score !== undefined && body.score !== '' ? Number(body.score) : null,
            reviewed_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('id', reviewId)
          .select()
          .single();

        if (error) throw error;
        return jsonResponse({ data, success: true });
      }

      // Default: Update homework assignment
      if (id) {
        const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (body.title !== undefined) payload.title = String(body.title || '').trim();
        if (body.description !== undefined) payload.description = String(body.description || '').trim();
        if (body.due_date !== undefined) payload.due_date = body.due_date || null;
        if (body.status !== undefined) payload.status = body.status;
        if (body.target_type !== undefined) payload.target_type = body.target_type;
        if (body.student_id !== undefined) payload.student_id = body.student_id || null;
        if (body.batch_id !== undefined) payload.batch_id = body.batch_id || null;
        if (body.questions_files !== undefined) payload.questions_files = body.questions_files;
        if (body.coach_id !== undefined) payload.coach_id = body.coach_id || null;
        if (body.present_student_ids !== undefined) {
          payload.present_student_ids = Array.isArray(body.present_student_ids) ? body.present_student_ids : null;
        }
        if (body.created_by !== undefined) payload.created_by = body.created_by || null;

        const { data, error } = await supabase.from('homework_assignments').update(payload).eq('id', id).select().single();
        if (error) throw error;
        return jsonResponse({ data, success: true });
      } else if (Array.isArray(body.ids)) {
        // Bulk update
        const payload: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (body.status !== undefined) payload.status = body.status;

        const { data, error } = await supabase.from('homework_assignments').update(payload).in('id', body.ids).select();
        if (error) throw error;
        return jsonResponse({ data, success: true });
      } else {
        return jsonResponse({ error: 'ID or ids required' }, 400);
      }
    }

    if (req.method === 'DELETE') {
      if (!id) {
        return jsonResponse({ error: 'ID required' }, 400);
      }
      const supabase = getSupabaseClient();
      const { error } = await supabase.from('homework_assignments').delete().eq('id', id);
      if (error) throw error;
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || 'Internal server error' }, 500);
  }
});