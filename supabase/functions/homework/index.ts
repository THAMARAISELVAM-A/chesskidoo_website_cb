import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.105.1';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-token, x-portal-role, x-portal-student-id, x-user-role, x-student-id'
};

const TARGET_TYPES = ['all', 'student', 'batch'];
const REVIEW_STATUSES = ['submitted', 'approved', 'needs_revision', 'closed'];
const ASSIGNMENT_STATUSES = ['active', 'completed', 'archived'];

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isUuid(value: unknown): boolean {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function cleanStr(value: unknown, max = 2000): string {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// present_student_ids can arrive as an array or a JSON string; normalize to a
// de-duplicated array of string ids (or null when empty).
function normalizeIdList(value: unknown): string[] | null {
  if (value === undefined || value === null) return null;
  let list: unknown = value;
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return null;
    try { list = JSON.parse(s); } catch (_e) { list = s.split(','); }
  }
  if (!Array.isArray(list)) return null;
  const ids = Array.from(new Set(list.map((x) => cleanStr(x, 100)).filter(Boolean)));
  return ids.length ? ids : null;
}

function normalizeFileList(value: unknown): unknown[] {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.slice(0, 30);
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed.slice(0, 30);
    } catch (_e) {}
    return [s];
  }
  return [];
}

async function getStudent(supabase: any, studentId: string) {
  if (!studentId) return null;
  const { data, error } = await supabase
    .from('students')
    .select('id, name, batch_id, coach_id')
    .eq('id', studentId)
    .limit(1);
  if (error || !data || !data.length) return null;
  return data[0];
}

async function batchExists(supabase: any, batchId: string): Promise<{ exists: boolean; error?: string }> {
  if (!isUuid(batchId)) return { exists: false };
  const { data, error } = await supabase.from('batches').select('id').eq('id', batchId).limit(1);
  if (error) return { exists: false, error: error.message };
  return { exists: !!(data && data.length) };
}

async function validatePresentIds(supabase: any, ids: string[] | null): Promise<{ ids: string[] | null; error?: string }> {
  if (!ids || ids.length === 0) return { ids: null };
  const { data, error } = await supabase.from('students').select('id').in('id', ids);
  if (error) return { ids: null, error: 'Could not verify present_student_ids: ' + error.message };
  const found = new Set((data || []).map((s: any) => String(s.id)));
  const invalid = ids.filter((id) => !found.has(id));
  if (invalid.length) return { ids: null, error: `Invalid present_student_ids: ${invalid.join(', ')}` };
  return { ids };
}

// Mirrors lms/js/homework.js assignmentAppliesToStudent():
//   * non-empty present_student_ids restricts the assignment to those students
//   * otherwise target_type all / student / batch decides visibility
function assignmentAppliesToStudent(assignment: any, studentId: string, studentBatchId: string, batchMembers: Map<string, Set<string>>): boolean {
  const present = normalizeIdList(assignment.present_student_ids);
  if (present && present.length > 0) return present.includes(studentId);
  const targetType = String(assignment.target_type || 'all').toLowerCase();
  if (targetType === 'all') return true;
  if (targetType === 'student') return String(assignment.student_id || '') === studentId;
  if (targetType === 'batch') {
    const batchId = String(assignment.batch_id || '');
    if (!batchId) return false;
    if (studentBatchId && studentBatchId === batchId) return true;
    const members = batchMembers.get(batchId);
    return !!(members && members.has(studentId));
  }
  return false;
}

function batchMembershipMap(batches: any[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  for (const b of batches || []) {
    let ids = b?.student_ids;
    if (typeof ids === 'string') {
      try { ids = JSON.parse(ids); } catch (_e) { ids = []; }
    }
    map.set(String(b.id), new Set(Array.isArray(ids) ? ids.map((x: unknown) => String(x)) : []));
  }
  return map;
}

async function getAssignmentById(supabase: any, id: string) {
  const { data, error } = await supabase.from('homework_assignments').select('*').eq('id', id).maybeSingle();
  if (error) {
    console.warn('[Homework] getAssignmentById error:', error.message);
    return null;
  }
  if (!data) return null;
  if (data.target_type === 'all') {
    const { count } = await supabase.from('students').select('id', { count: 'exact', head: true }).in('status', ['active', 'pending']);
    data.recipient_count = count || 0;
  } else if (data.target_type === 'batch' && data.batch_id) {
    const { data: batch } = await supabase.from('batches').select('student_ids').eq('id', data.batch_id).maybeSingle();
    const ids = batch?.student_ids || [];
    data.recipient_count = Array.isArray(ids) ? ids.length : 0;
  } else {
    data.recipient_count = 1;
  }
  const present = normalizeIdList(data.present_student_ids);
  if (present && present.length > 0) data.recipient_count = present.length;
  data.questions_files = data.questions_files || [];
  data.attachment_urls = data.attachment_urls || [];
  return data;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const method = req.method;
    const id = url.searchParams.get('id');
    const action = url.searchParams.get('action');
    const view = url.searchParams.get('view');
    const headerStudentId = cleanStr(req.headers.get('x-portal-student-id') || req.headers.get('x-student-id'), 100);
    const queryStudentId = cleanStr(url.searchParams.get('student_id'), 100);
    const supabase = getSupabaseClient();

    // ----- GET -----
    if (method === 'GET') {
      if (view === 'submissions') {
        // Students only ever see their own submissions; staff (no header) see all.
        const studentFilter = headerStudentId || queryStudentId;
        const assignmentFilter = cleanStr(url.searchParams.get('assignment_id'), 100);
        let query = supabase.from('homework_submissions').select('*', { count: 'exact' });
        if (studentFilter) query = query.eq('student_id', studentFilter);
        if (assignmentFilter) {
          if (!isUuid(assignmentFilter)) return jsonResponse({ data: [], total: 0 });
          query = query.eq('assignment_id', assignmentFilter);
        }
        const { data: submissions, error, count } = await query.order('updated_at', { ascending: false }).limit(1000);
        if (error) {
          console.warn('[Homework] submissions query error:', error.message);
          return jsonResponse({ error: 'Failed to load submissions: ' + error.message }, 500);
        }
        return jsonResponse({ data: submissions || [], total: count || (submissions || []).length });
      }

      const filterStudentId = headerStudentId || queryStudentId;

      if (id) {
        if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);
        const assignment = await getAssignmentById(supabase, id);
        if (!assignment) return jsonResponse({ error: 'Assignment not found' }, 404);
        if (filterStudentId) {
          const student = await getStudent(supabase, filterStudentId);
          if (!student) return jsonResponse({ error: 'Assignment not found' }, 404);
          const { data: batches } = await supabase.from('batches').select('id, student_ids');
          const applies = assignmentAppliesToStudent(assignment, filterStudentId, String(student.batch_id || ''), batchMembershipMap(batches || []));
          if (!applies) return jsonResponse({ error: 'Assignment not found' }, 404);
        }
        return jsonResponse(assignment);
      }

      const { data: rawAssignments, error: listError } = await supabase
        .from('homework_assignments')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (listError) {
        console.warn('[Homework] list error:', listError.message);
        return jsonResponse({ error: 'Failed to load homework: ' + listError.message }, 500);
      }
      let assignments = rawAssignments || [];

      // Recipient counts (pre-fetched in bulk instead of one query per row)
      const activeStudentCountRes = assignments.some((a: any) => a.target_type === 'all')
        ? await supabase.from('students').select('id', { count: 'exact', head: true }).in('status', ['active', 'pending'])
        : { count: 0 };
      const activeStudentRecipientCount = activeStudentCountRes.count || 0;

      let batches: any[] | null = null;
      if (assignments.some((a: any) => a.target_type === 'batch' && a.batch_id) || filterStudentId) {
        const { data: batchRows } = await supabase.from('batches').select('id, student_ids');
        batches = batchRows || [];
      }
      const batchSizeById = new Map<string, number>();
      for (const b of batches || []) {
        const ids = Array.isArray(b.student_ids) ? b.student_ids : [];
        batchSizeById.set(String(b.id), ids.length);
      }

      assignments = assignments.map((a: any) => {
        const present = normalizeIdList(a.present_student_ids);
        let recipientCount = 1;
        if (present && present.length > 0) recipientCount = present.length;
        else if (a.target_type === 'all') recipientCount = activeStudentRecipientCount;
        else if (a.target_type === 'batch' && a.batch_id) recipientCount = batchSizeById.get(String(a.batch_id)) || 0;
        return {
          ...a,
          questions_files: a.questions_files || [],
          attachment_urls: a.attachment_urls || [],
          recipient_count: recipientCount
        };
      });

      if (filterStudentId) {
        const student = await getStudent(supabase, filterStudentId);
        if (!student) return jsonResponse({ data: [], total: 0 });
        const members = batchMembershipMap(batches || []);
        assignments = assignments.filter((a: any) =>
          assignmentAppliesToStudent(a, filterStudentId, String(student.batch_id || ''), members)
        );

        const { data: submissions } = await supabase
          .from('homework_submissions')
          .select('*')
          .eq('student_id', filterStudentId);
        if (submissions) {
          const subMap = new Map<string, any>(submissions.map((s: any) => [String(s.assignment_id), s]));
          assignments.forEach((a: any) => {
            a.student_submission = subMap.get(String(a.id)) || null;
          });
        }
      }

      return jsonResponse({ data: assignments, total: assignments.length });
    }

    // ----- POST -----
    if (method === 'POST') {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }

      if (action === 'submit') {
        const studentId = cleanStr(headerStudentId || body.student_id, 100);
        if (!studentId) return jsonResponse({ error: 'Student ID header or student_id in body is required for submission' }, 400);

        const assignmentId = cleanStr(body.assignment_id ?? url.searchParams.get('assignment_id'), 100);
        if (!assignmentId || !isUuid(assignmentId)) {
          return jsonResponse({ error: 'Valid assignment_id is required' }, 400);
        }

        const student = await getStudent(supabase, studentId);
        if (!student) return jsonResponse({ error: 'Student not found' }, 404);

        const { data: assignment, error: asgErr } = await supabase
          .from('homework_assignments')
          .select('*')
          .eq('id', assignmentId)
          .maybeSingle();
        if (asgErr) throw asgErr;
        if (!assignment) return jsonResponse({ error: 'Homework assignment not found' }, 404);

        // A student may only submit to homework that is visible to them.
        const { data: allBatches } = await supabase.from('batches').select('id, student_ids');
        const applies = assignmentAppliesToStudent(
          assignment,
          studentId,
          String(student.batch_id || ''),
          batchMembershipMap(allBatches || [])
        );
        if (!applies) return jsonResponse({ error: 'Assignment not found' }, 404);

        const submissionText = cleanStr(body.submission_text, 10000);
        const submissionUrl = cleanStr(body.submission_url, 2000);
        const fileUrls = normalizeFileList(body.file_urls);
        if (!submissionText && !submissionUrl && fileUrls.length === 0) {
          return jsonResponse({ error: 'Submission text, link, or file is required' }, 400);
        }

        const { data: existing, error: existingErr } = await supabase
          .from('homework_submissions')
          .select('id, revision_count')
          .eq('assignment_id', assignmentId)
          .eq('student_id', studentId)
          .maybeSingle();
        if (existingErr) throw existingErr;

        const now = new Date().toISOString();
        const revisionCount = existing ? (Number(existing.revision_count) || 0) + 1 : 0;

        const { data, error } = await supabase
          .from('homework_submissions')
          .upsert(
            {
              assignment_id: assignmentId,
              student_id: studentId,
              student_name: student.name || null,
              submission_text: submissionText,
              submission_url: submissionUrl,
              file_urls: fileUrls,
              status: 'submitted',
              revision_count: revisionCount,
              submitted_at: now,
              reviewed_at: null,
              updated_at: now
            },
            { onConflict: 'assignment_id,student_id' }
          )
          .select()
          .single();
        if (error) throw error;
        return jsonResponse({ data, success: true }, 201);
      }

      // Create assignment
      const title = cleanStr(body.title, 300);
      if (!title) return jsonResponse({ error: 'Title is required' }, 400);
      const description = cleanStr(body.description, 5000);

      const targetType = cleanStr(body.target_type || 'all', 20).toLowerCase() || 'all';
      if (!TARGET_TYPES.includes(targetType)) {
        return jsonResponse({ error: `Invalid target_type "${body.target_type}". Allowed: ${TARGET_TYPES.join(', ')}` }, 400);
      }

      let targetStudentId: string | null = targetType === 'student' ? cleanStr(body.student_id, 100) : null;
      let targetBatchId: string | null = targetType === 'batch' ? cleanStr(body.batch_id, 100) : null;

      if (targetType === 'student') {
        if (!targetStudentId) return jsonResponse({ error: 'student_id is required when target_type is student' }, 400);
        const student = await getStudent(supabase, targetStudentId);
        if (!student) return jsonResponse({ error: 'Invalid student selected' }, 400);
      } else if (targetType === 'batch') {
        if (!targetBatchId) return jsonResponse({ error: 'batch_id is required when target_type is batch' }, 400);
        const chk = await batchExists(supabase, targetBatchId);
        if (chk.error) throw new Error(chk.error);
        if (!chk.exists) return jsonResponse({ error: 'Invalid batch selected' }, 400);
      } else {
        targetStudentId = null;
        targetBatchId = null;
      }

      let dueDate: string | null = null;
      if (body.due_date !== undefined && body.due_date !== null && String(body.due_date).trim() !== '') {
        dueDate = String(body.due_date).trim().slice(0, 10);
        if (!isValidDateStr(dueDate)) return jsonResponse({ error: 'Invalid due_date (expected YYYY-MM-DD)' }, 400);
      }

      const status = cleanStr(body.status || 'active', 40) || 'active';
      const fileList = normalizeFileList(body.questions_files ?? body.attachment_urls);

      const presentCheck = await validatePresentIds(supabase, normalizeIdList(body.present_student_ids));
      if (presentCheck.error) return jsonResponse({ error: presentCheck.error }, 400);

      let assignmentId = crypto.randomUUID();
      if (body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
        if (!isUuid(String(body.id))) return jsonResponse({ error: 'Invalid assignment id' }, 400);
        assignmentId = String(body.id).trim();
      }

      const createdBy = cleanStr(body.created_by || body.coach_id, 100) || null;
      const coachId = cleanStr(body.coach_id || body.created_by, 100) || null;
      const now = new Date().toISOString();

      const { data, error } = await supabase
        .from('homework_assignments')
        .insert({
          id: assignmentId,
          title,
          description,
          due_date: dueDate,
          status,
          target_type: targetType,
          student_id: targetStudentId,
          batch_id: targetBatchId,
          created_by: createdBy,
          coach_id: coachId,
          questions_files: fileList,
          attachment_urls: fileList,
          present_student_ids: presentCheck.ids,
          created_at: now,
          updated_at: now
        })
        .select()
        .single();
      if (error) throw error;
      return jsonResponse({ data, success: true }, 201);
    }

    // ----- PUT / PATCH -----
    if (method === 'PUT' || method === 'PATCH') {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }

      if (action === 'review') {
        let reviewId = id;
        if (!reviewId) {
          const assignmentRef = cleanStr(url.searchParams.get('assignment_id') || url.searchParams.get('batch_id'), 100);
          if (assignmentRef && isUuid(assignmentRef)) {
            let subQuery = supabase
              .from('homework_submissions')
              .select('id')
              .eq('assignment_id', assignmentRef);
            const reviewStudentId = cleanStr(body.student_id, 100);
            if (reviewStudentId) subQuery = subQuery.eq('student_id', reviewStudentId);
            const { data: subs } = await subQuery.order('updated_at', { ascending: false }).limit(1);
            if (subs && subs.length > 0) reviewId = subs[0].id;
          }
        }
        if (!reviewId || !isUuid(reviewId)) {
          return jsonResponse({ error: 'Valid Submission ID is required for review. Use ?id=SUBMISSION_ID or ?action=review&assignment_id=ASSIGNMENT_ID' }, 400);
        }

        const reviewStatus = cleanStr(body.status || 'approved', 40).toLowerCase() || 'approved';
        if (!REVIEW_STATUSES.includes(reviewStatus)) {
          return jsonResponse({ error: `Invalid review status "${body.status}". Allowed: ${REVIEW_STATUSES.join(', ')}` }, 400);
        }
        let score: number | null = null;
        if (body.score !== undefined && body.score !== null && String(body.score).trim() !== '') {
          score = Number(body.score);
          if (isNaN(score)) return jsonResponse({ error: 'Score must be a number' }, 400);
        }

        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from('homework_submissions')
          .update({
            status: reviewStatus,
            feedback: cleanStr(body.feedback, 5000),
            score,
            reviewed_at: now,
            updated_at: now
          })
          .eq('id', reviewId)
          .select()
          .maybeSingle();
        if (error) throw error;
        if (!data) return jsonResponse({ error: 'Submission not found' }, 404);
        return jsonResponse({ data, success: true });
      }

      // Bulk status update
      if (Array.isArray(body.ids)) {
        const ids = Array.from(new Set(body.ids.map((x: unknown) => String(x).trim()))).filter(Boolean);
        if (ids.length === 0) return jsonResponse({ error: 'ids must be a non-empty array' }, 400);
        const badIds = ids.filter((x) => !isUuid(x));
        if (badIds.length) return jsonResponse({ error: `Invalid assignment ids: ${badIds.join(', ')}` }, 400);
        const status = cleanStr(body.status, 40).toLowerCase();
        if (!ASSIGNMENT_STATUSES.includes(status)) {
          return jsonResponse({ error: `Invalid assignment status "${body.status}". Allowed: ${ASSIGNMENT_STATUSES.join(', ')}` }, 400);
        }
        const { data, error } = await supabase
          .from('homework_assignments')
          .update({ status, updated_at: new Date().toISOString() })
          .in('id', ids)
          .select();
        if (error) throw error;
        return jsonResponse({ data, success: true, count: (data || []).length });
      }

      if (!id) return jsonResponse({ error: 'ID or ids required' }, 400);
      if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);

      const { data: current, error: curErr } = await supabase
        .from('homework_assignments')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (curErr) throw curErr;
      if (!current) return jsonResponse({ error: 'Assignment not found' }, 404);

      const now = new Date().toISOString();
      const payload: Record<string, unknown> = { updated_at: now };

      if (body.title !== undefined) {
        const title = cleanStr(body.title, 300);
        if (!title) return jsonResponse({ error: 'Title cannot be empty' }, 400);
        payload.title = title;
      }
      if (body.description !== undefined) payload.description = cleanStr(body.description, 5000);
      if (body.due_date !== undefined) {
        if (body.due_date === null || String(body.due_date).trim() === '') {
          payload.due_date = null;
        } else {
          const due = String(body.due_date).trim().slice(0, 10);
          if (!isValidDateStr(due)) return jsonResponse({ error: 'Invalid due_date (expected YYYY-MM-DD)' }, 400);
          payload.due_date = due;
        }
      }
      if (body.status !== undefined) {
        const status = cleanStr(body.status, 40).toLowerCase();
        if (!ASSIGNMENT_STATUSES.includes(status)) {
          return jsonResponse({ error: `Invalid assignment status "${body.status}". Allowed: ${ASSIGNMENT_STATUSES.join(', ')}` }, 400);
        }
        payload.status = status;
      }

      // Target changes: keep target_type / student_id / batch_id mutually consistent.
      const nextTarget = body.target_type !== undefined
        ? cleanStr(body.target_type, 20).toLowerCase()
        : String(current.target_type || 'all').toLowerCase();
      if (body.target_type !== undefined && !TARGET_TYPES.includes(nextTarget)) {
        return jsonResponse({ error: `Invalid target_type "${body.target_type}". Allowed: ${TARGET_TYPES.join(', ')}` }, 400);
      }
      let nextStudentId = body.student_id !== undefined ? (cleanStr(body.student_id, 100) || null) : (current.student_id || null);
      let nextBatchId = body.batch_id !== undefined ? (cleanStr(body.batch_id, 100) || null) : (current.batch_id || null);

      if (body.target_type !== undefined || body.student_id !== undefined || body.batch_id !== undefined) {
        if (nextTarget === 'student') {
          if (!nextStudentId) return jsonResponse({ error: 'student_id is required when target_type is student' }, 400);
          const student = await getStudent(supabase, nextStudentId);
          if (!student) return jsonResponse({ error: 'Invalid student selected' }, 400);
          nextBatchId = null;
        } else if (nextTarget === 'batch') {
          if (!nextBatchId) return jsonResponse({ error: 'batch_id is required when target_type is batch' }, 400);
          const chk = await batchExists(supabase, nextBatchId);
          if (chk.error) throw new Error(chk.error);
          if (!chk.exists) return jsonResponse({ error: 'Invalid batch selected' }, 400);
          nextStudentId = null;
        } else {
          nextStudentId = null;
          nextBatchId = null;
        }
        payload.target_type = nextTarget;
        payload.student_id = nextStudentId;
        payload.batch_id = nextBatchId;
      }

      if (body.questions_files !== undefined) payload.questions_files = normalizeFileList(body.questions_files);
      if (body.attachment_urls !== undefined) payload.attachment_urls = normalizeFileList(body.attachment_urls);
      if (body.coach_id !== undefined) payload.coach_id = cleanStr(body.coach_id, 100) || null;
      if (body.created_by !== undefined) payload.created_by = cleanStr(body.created_by, 100) || null;
      if (body.max_marks !== undefined) {
        if (body.max_marks === null || String(body.max_marks).trim() === '') payload.max_marks = null;
        else {
          const mm = Number(body.max_marks);
          if (isNaN(mm) || mm < 0) return jsonResponse({ error: 'max_marks must be a non-negative number' }, 400);
          payload.max_marks = mm;
        }
      }
      if (body.present_student_ids !== undefined) {
        const presentCheck = await validatePresentIds(supabase, normalizeIdList(body.present_student_ids));
        if (presentCheck.error) return jsonResponse({ error: presentCheck.error }, 400);
        payload.present_student_ids = presentCheck.ids;
      }

      const { data, error } = await supabase
        .from('homework_assignments')
        .update(payload)
        .eq('id', id)
        .select()
        .maybeSingle();
      if (error) throw error;
      if (!data) return jsonResponse({ error: 'Assignment not found' }, 404);
      return jsonResponse({ data, success: true });
    }

    // ----- DELETE -----
    if (method === 'DELETE') {
      if (!id) return jsonResponse({ error: 'ID required' }, 400);
      if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);
      const { data, error } = await supabase.from('homework_assignments').delete().eq('id', id).select('id');
      if (error) throw error;
      if (!data || data.length === 0) return jsonResponse({ error: 'Assignment not found' }, 404);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    const code = String(error?.code || '');
    const status = ['22P02', '23503', '23505', '23502', 'PGRST204'].includes(code) ? 400 : 500;
    return jsonResponse({ error: error?.message || String(error) }, status);
  }
});
