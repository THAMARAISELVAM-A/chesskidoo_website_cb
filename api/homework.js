// api/homework.js
// ChessKidoo Academy Homework Endpoint - Persistent Supabase DB backed
//
// Production Vercel handler for /api/homework. Mirrors the Supabase Edge
// Function (supabase/functions/homework/index.ts) so both paths behave the
// same: schema-complete assignment writes, per-student visibility filtering,
// submission upsert/review, and proper validation errors.

const corsHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info, x-portal-token, x-portal-role, x-portal-student-id, x-user-role, x-student-id'
};

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || 'https://vseombfkrvpffnpgbsnk.supabase.co';
// Public publishable key (same key shipped in lms/js/config.js). Used only as
// a last-resort fallback if the server env key is missing or was rotated.
const FALLBACK_PUBLISHABLE_KEY = 'sb_publishable_DADHCm1eB-nASpQfSi5zvA_2rMZxCJT';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || FALLBACK_PUBLISHABLE_KEY;

const TARGET_TYPES = ['all', 'student', 'batch'];
const REVIEW_STATUSES = ['submitted', 'approved', 'needs_revision', 'closed'];
const ASSIGNMENT_STATUSES = ['active', 'completed', 'archived'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function cleanStr(value, max = 2000) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, max);
}

function isValidDateStr(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function normalizeIdList(value) {
  if (value === undefined || value === null) return null;
  let list = value;
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return null;
    try { list = JSON.parse(s); } catch (_) { list = s.split(','); }
  }
  if (!Array.isArray(list)) return null;
  const ids = Array.from(new Set(list.map((x) => cleanStr(x, 100)).filter(Boolean)));
  return ids.length ? ids : null;
}

function normalizeFileList(value) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.slice(0, 30);
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      if (Array.isArray(parsed)) return parsed.slice(0, 30);
    } catch (_) {}
    return [s];
  }
  return [];
}

async function sbFetch(path, options = {}) {
  const keys = Array.from(new Set([supabaseKey, FALLBACK_PUBLISHABLE_KEY].filter(Boolean)));
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const headers = {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    try {
      const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...options, headers });
      // A stale/rotated server env key returns 401/403: retry with the
      // publishable key (writes are governed by the existing RLS policies).
      if ((res.status === 401 || res.status === 403) && i < keys.length - 1) continue;
      return res;
    } catch (e) {
      console.warn('[Homework API] Supabase request note:', e.message);
      return null;
    }
  }
  return null;
}

// Returns { ok, status, data } and never throws on HTTP errors.
async function sbRequest(path, options = {}) {
  const res = await sbFetch(path, options);
  if (!res) return { ok: false, status: 502, data: null, error: 'Database unavailable' };
  let data = null;
  let text = '';
  try {
    text = await res.text();
    data = text ? JSON.parse(text) : null;
  } catch (_) {
    data = null;
  }
  if (!res.ok) {
    const msg = (data && (data.message || data.error || data.details)) || `Database error ${res.status}`;
    return { ok: false, status: res.status, data, error: msg };
  }
  return { ok: true, status: res.status, data };
}

const enc = encodeURIComponent;

async function fetchStudent(studentId) {
  if (!studentId) return null;
  const r = await sbRequest(`students?id=eq.${enc(studentId)}&select=id,name,batch_id,coach_id&limit=1`);
  if (!r.ok || !Array.isArray(r.data) || !r.data.length) return null;
  return r.data[0];
}

async function fetchBatches() {
  const r = await sbRequest('batches?select=id,student_ids');
  return r.ok && Array.isArray(r.data) ? r.data : [];
}

function batchMembershipMap(batches) {
  const map = new Map();
  for (const b of batches || []) {
    let ids = b && b.student_ids;
    if (typeof ids === 'string') {
      try { ids = JSON.parse(ids); } catch (_) { ids = []; }
    }
    map.set(String(b.id), new Set(Array.isArray(ids) ? ids.map((x) => String(x)) : []));
  }
  return map;
}

function assignmentAppliesToStudent(assignment, studentId, studentBatchId, batchMembers) {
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

async function validatePresentIds(ids) {
  if (!ids || ids.length === 0) return { ids: null };
  const r = await sbRequest(`students?id=in.(${ids.map(enc).join(',')})&select=id`);
  if (!r.ok || !Array.isArray(r.data)) return { ids: null, error: 'Could not verify present_student_ids' };
  const found = new Set(r.data.map((s) => String(s.id)));
  const invalid = ids.filter((id) => !found.has(id));
  if (invalid.length) return { ids: null, error: `Invalid present_student_ids: ${invalid.join(', ')}` };
  return { ids };
}

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }
  if (!supabaseKey) {
    return jsonResponse({ error: 'Missing Supabase configuration' }, 500);
  }

  const url = new URL(request.url || '/', 'http://localhost');
  const id = url.searchParams.get('id');
  const action = url.searchParams.get('action');
  const view = url.searchParams.get('view');
  const headerStudentId = cleanStr(request.headers.get('x-portal-student-id') || request.headers.get('x-student-id'), 100);
  const queryStudentId = cleanStr(url.searchParams.get('student_id'), 100);

  // ----- GET -----
  if (request.method === 'GET') {
    if (view === 'submissions') {
      const studentFilter = headerStudentId || queryStudentId;
      const assignmentFilter = cleanStr(url.searchParams.get('assignment_id'), 100);
      if (assignmentFilter && !isUuid(assignmentFilter)) return jsonResponse({ data: [], total: 0 });
      let path = 'homework_submissions?select=*&order=updated_at.desc&limit=1000';
      if (studentFilter) path += `&student_id=eq.${enc(studentFilter)}`;
      if (assignmentFilter) path += `&assignment_id=eq.${enc(assignmentFilter)}`;
      const r = await sbRequest(path);
      if (!r.ok) return jsonResponse({ error: 'Failed to load submissions: ' + r.error }, 500);
      const list = Array.isArray(r.data) ? r.data : [];
      return jsonResponse({ data: list, total: list.length });
    }

    const filterStudentId = headerStudentId || queryStudentId;

    if (id) {
      if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);
      const r = await sbRequest(`homework_assignments?id=eq.${enc(id)}&select=*&limit=1`);
      if (!r.ok) return jsonResponse({ error: 'Failed to load assignment: ' + r.error }, 500);
      const assignment = Array.isArray(r.data) && r.data.length ? r.data[0] : null;
      if (!assignment) return jsonResponse({ error: 'Assignment not found' }, 404);

      if (filterStudentId) {
        const student = await fetchStudent(filterStudentId);
        const batches = await fetchBatches();
        if (!student || !assignmentAppliesToStudent(assignment, filterStudentId, String(student.batch_id || ''), batchMembershipMap(batches))) {
          return jsonResponse({ error: 'Assignment not found' }, 404);
        }
      }

      // recipient_count
      const present = normalizeIdList(assignment.present_student_ids);
      if (present && present.length > 0) {
        assignment.recipient_count = present.length;
      } else if (assignment.target_type === 'all') {
        const sr = await sbRequest('students?select=id&status=in.(active,pending)');
        assignment.recipient_count = sr.ok && Array.isArray(sr.data) ? sr.data.length : 0;
      } else if (assignment.target_type === 'batch' && assignment.batch_id) {
        const br = await sbRequest(`batches?id=eq.${enc(assignment.batch_id)}&select=student_ids&limit=1`);
        const ids = br.ok && Array.isArray(br.data) && br.data[0] ? br.data[0].student_ids : [];
        assignment.recipient_count = Array.isArray(ids) ? ids.length : 0;
      } else {
        assignment.recipient_count = 1;
      }
      assignment.questions_files = assignment.questions_files || [];
      assignment.attachment_urls = assignment.attachment_urls || [];
      return jsonResponse(assignment);
    }

    const r = await sbRequest('homework_assignments?select=*&order=created_at.desc&limit=1000');
    if (!r.ok) return jsonResponse({ error: 'Failed to load homework: ' + r.error }, 500);
    let assignments = Array.isArray(r.data) ? r.data : [];

    const needsActiveCount = assignments.some((a) => a.target_type === 'all');
    let activeCount = 0;
    if (needsActiveCount) {
      const sr = await sbRequest('students?select=id&status=in.(active,pending)');
      activeCount = sr.ok && Array.isArray(sr.data) ? sr.data.length : 0;
    }

    let batches = null;
    if (filterStudentId || assignments.some((a) => a.target_type === 'batch' && a.batch_id)) {
      batches = await fetchBatches();
    }
    const batchSizes = new Map();
    for (const b of batches || []) {
      batchSizes.set(String(b.id), Array.isArray(b.student_ids) ? b.student_ids.length : 0);
    }

    assignments = assignments.map((a) => {
      const present = normalizeIdList(a.present_student_ids);
      let recipientCount = 1;
      if (present && present.length > 0) recipientCount = present.length;
      else if (a.target_type === 'all') recipientCount = activeCount;
      else if (a.target_type === 'batch' && a.batch_id) recipientCount = batchSizes.get(String(a.batch_id)) || 0;
      return {
        ...a,
        questions_files: a.questions_files || [],
        attachment_urls: a.attachment_urls || [],
        recipient_count: recipientCount
      };
    });

    if (filterStudentId) {
      const student = await fetchStudent(filterStudentId);
      if (!student) return jsonResponse({ data: [], total: 0 });
      const members = batchMembershipMap(batches || []);
      assignments = assignments.filter((a) => assignmentAppliesToStudent(a, filterStudentId, String(student.batch_id || ''), members));
      const sr = await sbRequest(`homework_submissions?select=*&student_id=eq.${enc(filterStudentId)}`);
      if (sr.ok && Array.isArray(sr.data)) {
        const subMap = new Map(sr.data.map((s) => [String(s.assignment_id), s]));
        assignments.forEach((a) => {
          a.student_submission = subMap.get(String(a.id)) || null;
        });
      }
    }

    return jsonResponse({ data: assignments, total: assignments.length });
  }

  // ----- POST -----
  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    if (action === 'submit') {
      const studentId = cleanStr(headerStudentId || body.student_id, 100);
      if (!studentId) return jsonResponse({ error: 'Student ID header or student_id in body is required for submission' }, 400);
      const assignmentId = cleanStr(body.assignment_id ?? url.searchParams.get('assignment_id'), 100);
      if (!assignmentId || !isUuid(assignmentId)) return jsonResponse({ error: 'Valid assignment_id is required' }, 400);

      const student = await fetchStudent(studentId);
      if (!student) return jsonResponse({ error: 'Student not found' }, 404);

      const ar = await sbRequest(`homework_assignments?id=eq.${enc(assignmentId)}&select=*&limit=1`);
      if (!ar.ok) return jsonResponse({ error: 'Failed to load assignment: ' + ar.error }, 500);
      const assignment = Array.isArray(ar.data) && ar.data.length ? ar.data[0] : null;
      if (!assignment) return jsonResponse({ error: 'Homework assignment not found' }, 404);

      // A student may only submit to homework that is visible to them.
      const batches = await fetchBatches();
      const applies = assignmentAppliesToStudent(
        assignment,
        studentId,
        String(student.batch_id || ''),
        batchMembershipMap(batches)
      );
      if (!applies) return jsonResponse({ error: 'Assignment not found' }, 404);

      const submissionText = cleanStr(body.submission_text, 10000);
      const submissionUrl = cleanStr(body.submission_url, 2000);
      const fileUrls = normalizeFileList(body.file_urls);
      if (!submissionText && !submissionUrl && fileUrls.length === 0) {
        return jsonResponse({ error: 'Submission text, link, or file is required' }, 400);
      }

      const er = await sbRequest(`homework_submissions?select=id,revision_count&assignment_id=eq.${enc(assignmentId)}&student_id=eq.${enc(studentId)}&limit=1`);
      const existing = er.ok && Array.isArray(er.data) && er.data.length ? er.data[0] : null;
      const revisionCount = existing ? (Number(existing.revision_count) || 0) + 1 : 0;
      const now = new Date().toISOString();

      const r = await sbRequest('homework_submissions?on_conflict=assignment_id,student_id', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
        body: JSON.stringify({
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
        })
      });
      if (!r.ok) return jsonResponse({ error: 'Failed to save submission: ' + r.error }, 500);
      const data = Array.isArray(r.data) ? r.data[0] : r.data;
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
    let targetStudentId = targetType === 'student' ? cleanStr(body.student_id, 100) : null;
    let targetBatchId = targetType === 'batch' ? cleanStr(body.batch_id, 100) : null;

    if (targetType === 'student') {
      if (!targetStudentId) return jsonResponse({ error: 'student_id is required when target_type is student' }, 400);
      const student = await fetchStudent(targetStudentId);
      if (!student) return jsonResponse({ error: 'Invalid student selected' }, 400);
    } else if (targetType === 'batch') {
      if (!targetBatchId) return jsonResponse({ error: 'batch_id is required when target_type is batch' }, 400);
      if (!isUuid(targetBatchId)) return jsonResponse({ error: 'Invalid batch selected' }, 400);
      const br = await sbRequest(`batches?id=eq.${enc(targetBatchId)}&select=id&limit=1`);
      if (!br.ok || !Array.isArray(br.data) || !br.data.length) return jsonResponse({ error: 'Invalid batch selected' }, 400);
    } else {
      targetStudentId = null;
      targetBatchId = null;
    }

    let dueDate = null;
    if (body.due_date !== undefined && body.due_date !== null && String(body.due_date).trim() !== '') {
      dueDate = String(body.due_date).trim().slice(0, 10);
      if (!isValidDateStr(dueDate)) return jsonResponse({ error: 'Invalid due_date (expected YYYY-MM-DD)' }, 400);
    }

    const status = cleanStr(body.status || 'active', 40) || 'active';
    const fileList = normalizeFileList(body.questions_files ?? body.attachment_urls);
    const presentCheck = await validatePresentIds(normalizeIdList(body.present_student_ids));
    if (presentCheck.error) return jsonResponse({ error: presentCheck.error }, 400);

    let assignmentId = crypto.randomUUID();
    if (body.id !== undefined && body.id !== null && String(body.id).trim() !== '') {
      if (!isUuid(String(body.id))) return jsonResponse({ error: 'Invalid assignment id' }, 400);
      assignmentId = String(body.id).trim();
    }

    const now = new Date().toISOString();
    const record = {
      id: assignmentId,
      title,
      description,
      due_date: dueDate,
      status,
      target_type: targetType,
      student_id: targetStudentId,
      batch_id: targetBatchId,
      coach_id: cleanStr(body.coach_id || body.created_by, 100) || null,
      created_by: cleanStr(body.created_by || body.coach_id, 100) || null,
      questions_files: fileList,
      attachment_urls: fileList,
      present_student_ids: presentCheck.ids,
      created_at: now,
      updated_at: now
    };

    const r = await sbRequest('homework_assignments', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(record)
    });
    if (!r.ok) return jsonResponse({ error: 'Failed to save homework: ' + r.error }, 500);
    const data = Array.isArray(r.data) ? r.data[0] : r.data;
    return jsonResponse({ data, success: true }, 201);
  }

  // ----- PUT / PATCH -----
  if (request.method === 'PUT' || request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    if (action === 'review') {
      let reviewId = id;
      if (!reviewId) {
        const assignmentRef = cleanStr(url.searchParams.get('assignment_id') || url.searchParams.get('batch_id'), 100);
        if (assignmentRef && isUuid(assignmentRef)) {
          let path = `homework_submissions?select=id&assignment_id=eq.${enc(assignmentRef)}`;
          const reviewStudentId = cleanStr(body.student_id, 100);
          if (reviewStudentId) path += `&student_id=eq.${enc(reviewStudentId)}`;
          path += '&order=updated_at.desc&limit=1';
          const sr = await sbRequest(path);
          if (sr.ok && Array.isArray(sr.data) && sr.data.length) reviewId = sr.data[0].id;
        }
      }
      if (!reviewId || !isUuid(reviewId)) {
        return jsonResponse({ error: 'Valid Submission ID is required for review. Use ?id=SUBMISSION_ID or ?action=review&assignment_id=ASSIGNMENT_ID' }, 400);
      }
      const reviewStatus = cleanStr(body.status || 'approved', 40).toLowerCase() || 'approved';
      if (!REVIEW_STATUSES.includes(reviewStatus)) {
        return jsonResponse({ error: `Invalid review status "${body.status}". Allowed: ${REVIEW_STATUSES.join(', ')}` }, 400);
      }
      let score = null;
      if (body.score !== undefined && body.score !== null && String(body.score).trim() !== '') {
        score = Number(body.score);
        if (isNaN(score)) return jsonResponse({ error: 'Score must be a number' }, 400);
      }
      const now = new Date().toISOString();
      const r = await sbRequest(`homework_submissions?id=eq.${enc(reviewId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          status: reviewStatus,
          feedback: cleanStr(body.feedback, 5000),
          score,
          reviewed_at: now,
          updated_at: now
        })
      });
      if (!r.ok) return jsonResponse({ error: 'Failed to review submission: ' + r.error }, 500);
      const list = Array.isArray(r.data) ? r.data : [];
      if (!list.length) return jsonResponse({ error: 'Submission not found' }, 404);
      return jsonResponse({ data: list[0], success: true });
    }

    if (Array.isArray(body.ids)) {
      const ids = Array.from(new Set(body.ids.map((x) => String(x).trim()))).filter(Boolean);
      if (ids.length === 0) return jsonResponse({ error: 'ids must be a non-empty array' }, 400);
      const badIds = ids.filter((x) => !isUuid(x));
      if (badIds.length) return jsonResponse({ error: `Invalid assignment ids: ${badIds.join(', ')}` }, 400);
      const status = cleanStr(body.status, 40).toLowerCase();
      if (!ASSIGNMENT_STATUSES.includes(status)) {
        return jsonResponse({ error: `Invalid assignment status "${body.status}". Allowed: ${ASSIGNMENT_STATUSES.join(', ')}` }, 400);
      }
      const r = await sbRequest(`homework_assignments?id=in.(${ids.map(enc).join(',')})`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status, updated_at: new Date().toISOString() })
      });
      if (!r.ok) return jsonResponse({ error: 'Failed to update homework: ' + r.error }, 500);
      const list = Array.isArray(r.data) ? r.data : [];
      return jsonResponse({ data: list, success: true, count: list.length });
    }

    if (!id) return jsonResponse({ error: 'ID or ids required' }, 400);
    if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);

    const cr = await sbRequest(`homework_assignments?id=eq.${enc(id)}&select=*&limit=1`);
    if (!cr.ok) return jsonResponse({ error: 'Failed to load assignment: ' + cr.error }, 500);
    const current = Array.isArray(cr.data) && cr.data.length ? cr.data[0] : null;
    if (!current) return jsonResponse({ error: 'Assignment not found' }, 404);

    const now = new Date().toISOString();
    const payload = { updated_at: now };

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
        const student = await fetchStudent(nextStudentId);
        if (!student) return jsonResponse({ error: 'Invalid student selected' }, 400);
        nextBatchId = null;
      } else if (nextTarget === 'batch') {
        if (!nextBatchId) return jsonResponse({ error: 'batch_id is required when target_type is batch' }, 400);
        if (!isUuid(nextBatchId)) return jsonResponse({ error: 'Invalid batch selected' }, 400);
        const br = await sbRequest(`batches?id=eq.${enc(nextBatchId)}&select=id&limit=1`);
        if (!br.ok || !Array.isArray(br.data) || !br.data.length) return jsonResponse({ error: 'Invalid batch selected' }, 400);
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
      if (body.max_marks === null || String(body.max_marks).trim() === '') {
        payload.max_marks = null;
      } else {
        const mm = Number(body.max_marks);
        if (isNaN(mm) || mm < 0) return jsonResponse({ error: 'max_marks must be a non-negative number' }, 400);
        payload.max_marks = mm;
      }
    }
    if (body.present_student_ids !== undefined) {
      const presentCheck = await validatePresentIds(normalizeIdList(body.present_student_ids));
      if (presentCheck.error) return jsonResponse({ error: presentCheck.error }, 400);
      payload.present_student_ids = presentCheck.ids;
    }

    const r = await sbRequest(`homework_assignments?id=eq.${enc(id)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) return jsonResponse({ error: 'Failed to update homework: ' + r.error }, 500);
    const list = Array.isArray(r.data) ? r.data : [];
    if (!list.length) return jsonResponse({ error: 'Assignment not found' }, 404);
    return jsonResponse({ data: list[0], success: true });
  }

  // ----- DELETE -----
  if (request.method === 'DELETE') {
    if (!id) return jsonResponse({ error: 'ID required' }, 400);
    if (!isUuid(id)) return jsonResponse({ error: 'Assignment not found' }, 404);
    const r = await sbRequest(`homework_assignments?id=eq.${enc(id)}`, {
      method: 'DELETE',
      headers: { Prefer: 'return=representation' }
    });
    if (!r.ok) return jsonResponse({ error: 'Failed to delete homework: ' + r.error }, 500);
    const list = Array.isArray(r.data) ? r.data : [];
    if (!list.length) return jsonResponse({ error: 'Assignment not found' }, 404);
    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

export default async function handler(req, res) {
  if (req && typeof req.headers?.get !== 'function' && res && typeof res.status === 'function') {
    const method = req.method || 'GET';
    const rawUrl = req.url || '/';
    const fullUrl = rawUrl.startsWith('http') ? rawUrl : `http://localhost${rawUrl}`;
    const urlObj = new URL(fullUrl);
    if (req.query) {
      Object.entries(req.query).forEach(([k, v]) => {
        if (v !== undefined) urlObj.searchParams.set(k, String(v));
      });
    }

    const headers = new Headers();
    Object.entries(req.headers || {}).forEach(([k, v]) => {
      if (Array.isArray(v)) v.forEach((val) => headers.append(k, val));
      else if (v) headers.set(k, String(v));
    });

    const webReq = new Request(urlObj.toString(), {
      method,
      headers,
      body: (method !== 'GET' && method !== 'HEAD' && req.body)
        ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body))
        : undefined
    });

    const webRes = await handleRequest(webReq);
    let data;
    try {
      data = await webRes.json();
    } catch (_) {
      data = {};
    }
    return res.status(webRes.status).json(data);
  }
  return handleRequest(req);
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
export const OPTIONS = handleRequest;
