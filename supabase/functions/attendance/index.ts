import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('VITE_SUPABASE_SERVICE_ROLE_KEY') || '';
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || '';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-role, x-portal-token, x-portal-student-id, x-user-role, x-student-id'
};

const ALLOWED_STATUSES = ['present', 'absent', 'late', 'excused'];

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

function getClient() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('Missing Supabase configuration');
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
}

function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function normalizeStatus(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return 'present';
  const st = String(value).trim().toLowerCase();
  return ALLOWED_STATUSES.includes(st) ? st : null;
}

function cleanText(value: unknown, max = 2000): string | null {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s ? s.slice(0, max) : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = getClient();
    const url = new URL(req.url);
    const method = req.method;
    const date = url.searchParams.get('date');
    const paramStudentId = url.searchParams.get('student_id') || url.searchParams.get('studentId');

    if (method === 'GET') {
      let query = supabase.from('attendance').select('*').order('date', { ascending: false });
      if (date) query = query.eq('date', date);
      if (paramStudentId) query = query.eq('studentId', paramStudentId);

      const { data, error } = await query;
      if (error) return jsonResponse({ data: [], error: error.message }, 200);

      return jsonResponse({ data: data || [], total: (data || []).length });
    }

    if (method === 'POST') {
      let body: any = [];
      try { body = await req.json(); } catch (_e) {}
      if (!body || typeof body !== 'object') {
        return jsonResponse({ error: 'Invalid JSON body' }, 400);
      }

      const rawRecords = Array.isArray(body) ? body : [body];
      if (rawRecords.length === 0) {
        return jsonResponse({ error: 'No attendance records provided' }, 400);
      }
      if (rawRecords.length > 500) {
        return jsonResponse({ error: 'Too many attendance records in one request (max 500)' }, 400);
      }

      // Validate EVERY record before writing anything so a bad row never leaves
      // a partially-saved session behind.
      const validRecords: Array<Record<string, any>> = [];
      for (let i = 0; i < rawRecords.length; i++) {
        const r = rawRecords[i] || {};
        const recordDate = String(r.date || new Date().toISOString().split('T')[0]).slice(0, 10);
        if (!isValidDateStr(recordDate)) {
          return jsonResponse({ error: `Invalid attendance date "${r.date}" (expected YYYY-MM-DD)` }, 400);
        }
        const status = normalizeStatus(r.status);
        if (!status) {
          return jsonResponse({ error: `Invalid attendance status "${r.status}". Allowed: ${ALLOWED_STATUSES.join(', ')}` }, 400);
        }
        const studentId = cleanText(r.studentId ?? r.student_id, 100);
        const notesProvided = r.notes !== undefined && r.notes !== null;
        validRecords.push({
          id: r.id ? String(r.id).slice(0, 100) : crypto.randomUUID(),
          date: recordDate,
          status,
          studentId,
          studentName: cleanText(r.studentName ?? r.student_name, 200),
          coachId: cleanText(r.coachId ?? r.coach_id, 100),
          coachName: cleanText(r.coachName ?? r.coach_name, 200),
          classId: cleanText(r.classId ?? r.class_id, 100),
          className: cleanText(r.className ?? r.class_name, 200),
          class_title: cleanText(r.class_title ?? r.classTitle, 200),
          markedAt: r.markedAt || r.marked_at || new Date().toISOString(),
          notes: notesProvided ? String(r.notes ?? '').slice(0, 2000) : null,
          notesProvided,
          created_at: String(r.created_at || new Date().toISOString())
        });
      }

      // Row identity for corrections is (date, "studentId"): update the existing
      // row in place instead of appending a duplicate. Records without a
      // studentId are appended as-is (legacy behavior).
      const withStudent = validRecords.filter(r => !!r.studentId);
      const withoutStudent = validRecords.filter(r => !r.studentId);
      const results: any[] = [];

      // Reject unknown students before writing anything (no partial saves).
      if (withStudent.length > 0) {
        const studentIdsToCheck = Array.from(new Set(withStudent.map(r => String(r.studentId))));
        const foundIds = new Set<string>();
        for (let i = 0; i < studentIdsToCheck.length; i += 100) {
          const chunk = studentIdsToCheck.slice(i, i + 100);
          const { data: found, error: studentErr } = await supabase
            .from('students')
            .select('id')
            .in('id', chunk);
          if (studentErr) {
            console.error('[Attendance] student lookup error:', studentErr.message);
            return jsonResponse({ error: 'Failed to verify students: ' + studentErr.message }, 500);
          }
          (found || []).forEach((s: any) => foundIds.add(String(s.id)));
        }
        const invalidIds = studentIdsToCheck.filter(id => !foundIds.has(id));
        if (invalidIds.length > 0) {
          return jsonResponse({ error: `Invalid student IDs: ${invalidIds.join(', ')}` }, 400);
        }
      }

      const toInsertRow = (r: Record<string, any>) => {
        const row: Record<string, unknown> = {
          id: r.id,
          date: r.date,
          status: r.status,
          studentId: r.studentId,
          studentName: r.studentName,
          coachId: r.coachId,
          coachName: r.coachName,
          markedAt: r.markedAt,
          created_at: r.created_at
        };
        if (r.notesProvided) row.notes = r.notes;
        if (r.classId !== null) row.classId = r.classId;
        if (r.className !== null) row.className = r.className;
        if (r.class_title !== null) row.class_title = r.class_title;
        return row;
      };

      if (withoutStudent.length > 0) {
        const { data: inserted, error } = await supabase
          .from('attendance')
          .insert(withoutStudent.map(toInsertRow))
          .select();
        if (error) {
          console.error('[Attendance] insert error:', error.message);
          return jsonResponse({ error: 'Failed to save attendance: ' + error.message }, 500);
        }
        if (inserted) results.push(...inserted);
      }

      if (withStudent.length > 0) {
        const dates = [...new Set(withStudent.map(r => r.date))];
        const studentIds = [...new Set(withStudent.map(r => String(r.studentId)))];
        const { data: existingRows, error: existingError } = await supabase
          .from('attendance')
          .select('id, date, "studentId"')
          .in('date', dates)
          .in('studentId', studentIds);
        if (existingError) {
          console.error('[Attendance] lookup error:', existingError.message);
          return jsonResponse({ error: 'Failed to check existing attendance: ' + existingError.message }, 500);
        }

        const pairKey = (d: string, sid: string) => `${d}|${sid}`;
        const existingMap = new Map<string, string>();
        (existingRows || []).forEach((row: any) => {
          if (!row) return;
          existingMap.set(pairKey(String(row.date), String(row.studentId)), String(row.id));
        });

        const updates: any[] = [];
        const inserts: any[] = [];
        // Last record for the same (date, studentId) in one batch wins.
        const batchSeen = new Map<string, any>();
        withStudent.forEach(r => {
          batchSeen.set(pairKey(r.date, String(r.studentId)), r);
        });

        const seenInsertPairs = new Set<string>();
        withStudent.forEach(r => {
          const key = pairKey(r.date, String(r.studentId));
          if (batchSeen.get(key) !== r) return; // superseded within this request
          const existingId = existingMap.get(key);
          if (existingId) {
            const updateRow: Record<string, unknown> = {
              id: existingId,
              status: r.status,
              markedAt: r.markedAt
            };
            if (r.studentName !== null) updateRow.studentName = r.studentName;
            if (r.coachId !== null) updateRow.coachId = r.coachId;
            if (r.coachName !== null) updateRow.coachName = r.coachName;
            if (r.classId !== null) updateRow.classId = r.classId;
            if (r.className !== null) updateRow.className = r.className;
            if (r.class_title !== null) updateRow.class_title = r.class_title;
            // Only overwrite notes when this save actually carried them, so a
            // status-only patch cannot wipe previously stored CW/HW notes.
            if (r.notesProvided) updateRow.notes = r.notes;
            updates.push(updateRow);
          } else if (!seenInsertPairs.has(key)) {
            seenInsertPairs.add(key);
            inserts.push(toInsertRow(r));
          }
        });

        if (updates.length > 0) {
          const { data: updated, error } = await supabase
            .from('attendance')
            .upsert(updates, { onConflict: 'id' })
            .select();
          if (error) {
            console.error('[Attendance] update error:', error.message);
            return jsonResponse({ error: 'Failed to update attendance: ' + error.message }, 500);
          }
          if (updated) results.push(...updated);
        }

        if (inserts.length > 0) {
          const { data: inserted, error } = await supabase
            .from('attendance')
            .insert(inserts)
            .select();
          if (!error) {
            if (inserted) results.push(...inserted);
          } else if (error.code === '23505' || /duplicate key/i.test(error.message || '')) {
            // A concurrent request inserted the same (date, studentId) between
            // our lookup and this insert: resolve those rows as updates.
            const retryDates = [...new Set(inserts.map(r => r.date))];
            const retrySids = [...new Set(inserts.map(r => String(r.studentId)))];
            const { data: nowExisting, error: reErr } = await supabase
              .from('attendance')
              .select('id, date, "studentId"')
              .in('date', retryDates)
              .in('studentId', retrySids);
            if (reErr) {
              console.error('[Attendance] conflict lookup error:', reErr.message);
              return jsonResponse({ error: 'Failed to save attendance: ' + reErr.message }, 500);
            }
            const nowMap = new Map<string, string>();
            (nowExisting || []).forEach((row: any) => {
              if (row) nowMap.set(pairKey(String(row.date), String(row.studentId)), String(row.id));
            });
            const retryUpdates: any[] = [];
            const stillMissing: any[] = [];
            inserts.forEach(r => {
              const existingId = nowMap.get(pairKey(r.date, String(r.studentId)));
              if (!existingId) { stillMissing.push(r); return; }
              const updateRow: Record<string, unknown> = {
                id: existingId,
                status: r.status,
                markedAt: r.markedAt
              };
              if (r.studentName !== null) updateRow.studentName = r.studentName;
              if (r.coachId !== null) updateRow.coachId = r.coachId;
              if (r.coachName !== null) updateRow.coachName = r.coachName;
              if (r.classId !== null) updateRow.classId = r.classId;
              if (r.className !== null) updateRow.className = r.className;
              if (r.class_title !== null) updateRow.class_title = r.class_title;
              if (r.notesProvided) updateRow.notes = r.notes;
              retryUpdates.push(updateRow);
            });
            if (retryUpdates.length > 0) {
              const { data: updated, error: updErr } = await supabase
                .from('attendance')
                .upsert(retryUpdates, { onConflict: 'id' })
                .select();
              if (updErr) {
                console.error('[Attendance] conflict update error:', updErr.message);
                return jsonResponse({ error: 'Failed to update attendance: ' + updErr.message }, 500);
              }
              if (updated) results.push(...updated);
            }
            if (stillMissing.length > 0) {
              const { data: lateInserted, error: lateErr } = await supabase
                .from('attendance')
                .insert(stillMissing)
                .select();
              if (lateErr) {
                console.error('[Attendance] late insert error:', lateErr.message);
                return jsonResponse({ error: 'Failed to save attendance: ' + lateErr.message }, 500);
              }
              if (lateInserted) results.push(...lateInserted);
            }
          } else {
            console.error('[Attendance] insert error:', error.message);
            return jsonResponse({ error: 'Failed to save attendance: ' + error.message }, 500);
          }
        }
      }

      return jsonResponse({ success: true, count: results.length, data: results });
    }

    // PUT/PATCH - Update attendance record
    if (method === 'PUT' || method === 'PATCH') {
      let body: any = {};
      try { body = await req.json(); } catch (_e) {}

      const updateData: Record<string, unknown> = {};
      if (body.status !== undefined) {
        const st = normalizeStatus(body.status);
        if (!st) return jsonResponse({ error: `Invalid attendance status "${body.status}". Allowed: ${ALLOWED_STATUSES.join(', ')}` }, 400);
        updateData.status = st;
      }
      if (body.date !== undefined) {
        const d = String(body.date || '').slice(0, 10);
        if (!isValidDateStr(d)) return jsonResponse({ error: 'Invalid attendance date (expected YYYY-MM-DD)' }, 400);
        updateData.date = d;
      }
      if (body.notes !== undefined) updateData.notes = body.notes === null ? null : String(body.notes).slice(0, 2000);

      if (Object.keys(updateData).length === 0) {
        return jsonResponse({ error: 'No valid fields to update' }, 400);
      }

      const id = url.searchParams.get('id');
      if (!id) return jsonResponse({ error: 'ID required' }, 400);

      const { data, error } = await supabase
        .from('attendance')
        .update(updateData)
        .eq('id', id)
        .select();
      if (error) throw error;
      return jsonResponse({ success: true, data: data || [] });
    }

    // DELETE - Delete attendance record
    if (method === 'DELETE') {
      const id = url.searchParams.get('id');
      const deleteStudentId = url.searchParams.get('student_id') || url.searchParams.get('studentId');
      const deleteDate = url.searchParams.get('date');

      if (!id && !(deleteStudentId && deleteDate)) {
        return jsonResponse({ error: 'ID or student_id+date required' }, 400);
      }

      let query = supabase.from('attendance').delete();
      if (id) {
        query = query.eq('id', id);
      } else {
        query = query.eq('studentId', deleteStudentId).eq('date', deleteDate);
      }

      const { error } = await query;
      if (error) throw error;
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Method not allowed' }, 405);
  } catch (error: any) {
    return jsonResponse({ error: error.message || String(error) }, 500);
  }
});
