// Coach dashboard logic
// Load coach-specific data and populate dashboard

/* Roster coach ids come in three shapes — dashed UUID, the same UUID with
   dashes stripped, and legacy "c_name" slugs. Compare them leniently so a
   formatting difference alone never hides a student from their own coach.
   Genuinely different identities (a slug vs a UUID) still will not match;
   those need the roster normalising, and are surfaced to the coach instead
   of the student silently vanishing from the attendance sheet. */
window.ckSameCoach = function (a, b) {
  if (a == null || b == null) return false;
  const norm = (v) => String(v).trim().toLowerCase().replace(/-/g, '');
  const na = norm(a), nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb) return true;

  const coaches = window.allCoaches || [];
  const ca = coaches.find(c => norm(c.id) === na || norm(c.email) === na || norm(c.name) === na);
  const cb = coaches.find(c => norm(c.id) === nb || norm(c.email) === nb || norm(c.name) === nb);

  if (ca && cb) return norm(ca.id) === norm(cb.id);
  if (ca && (norm(ca.id) === nb || norm(ca.email) === nb || norm(ca.name) === nb)) return true;
  if (cb && (norm(cb.id) === na || norm(cb.email) === na || norm(cb.name) === na)) return true;

  return false;
};

document.addEventListener('DOMContentLoaded', () => {
  // Navigation to coach dashboard is handled via setPage('coach-dash') in scripts.js
});

window.renderCoachDashboard = function() {
  if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;

  let coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();

  if (!coachId && window.allCoaches && window.allCoaches.length > 0) {
    const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");
    if (auth) {
      try {
        const data = JSON.parse(auth);
        const userName = (data.user || '').toLowerCase();
        const coach = window.allCoaches.find(c =>
          String(c.email || '').toLowerCase() === userName ||
          String(c.name || '').toLowerCase() === userName
        );
        if (coach && coach.id) {
          coachId = String(coach.id);
          window.currentCoachId = coachId;
          window.userId = coachId;
        }
      } catch (e) {
        console.warn('[Coach] Dashboard fallback coach lookup failed:', e);
      }
    }
  }

  if (!coachId) {
    setTimeout(() => { if (window.renderCoachDashboard) window.renderCoachDashboard(); }, 1000);
    return;
  }

  const coach = (window.allCoaches || []).find(c => String(c.id) === String(coachId));
  if (coach && coach.name) {
    const nameEl = document.getElementById('coach-dash-name');
    if (nameEl) nameEl.textContent = coach.name.split(' ')[0];
  }

  const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach(s.coach_id, coachId));
  const myBatches = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, coachId));

  const statStudents = document.getElementById('coach-stat-students');
  const statBatches = document.getElementById('coach-stat-batches');
  const statSessions = document.getElementById('coach-stat-sessions');
  const statHw = document.getElementById('coach-stat-hw');

  if (statStudents) statStudents.textContent = myStudents.length;
  if (statBatches) statBatches.textContent = myBatches.length;

  const today = new Date();
  const nextWeek = new Date();
  nextWeek.setDate(today.getDate() + 7);
  const upcomingSessions = (window.allAttendance || []).filter(a => {
    const attDate = new Date(a.date);
    return attDate >= today && attDate <= nextWeek && myStudents.some(s => String(s.id) === String(a.student_id));
  });
  if (statSessions) statSessions.textContent = upcomingSessions.length;

  const submissions = Array.isArray(window.homeworkSubmissionCache) ? window.homeworkSubmissionCache : [];
  const pendingHw = submissions
    .filter(s => s.status === 'submitted' && myStudents.some(st => String(st.id) === String(s.student_id)));
  if (statHw) statHw.textContent = pendingHw.length;

  if (window.renderCoachStudents) window.renderCoachStudents();
};

function getCurrentCoachIdFromStorage() {
  try {
    if (window.currentCoachId) return window.currentCoachId;
    if (window.userId) return window.userId;
    
    const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");
    if (auth) {
      const data = JSON.parse(auth);
      if (data.coachId) return data.coachId;
      if (data.coach_id) return data.coach_id;
      const user = data.user || '';
      const coach = (window.allCoaches || []).find(c => 
        String(c.email || '').toLowerCase() === String(user).toLowerCase() ||
        String(c.name || '').toLowerCase() === String(user).toLowerCase()
      );
      if (coach && coach.id) return coach.id;
    }
  } catch (e) {
    console.warn('[Coach] Failed to get coach ID from storage:', e);
  }
  return null;
}

document.addEventListener('DOMContentLoaded', () => {
  initStudentPageObserver();
});

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initStudentPageObserver();
}

function initStudentPageObserver() {
  if (window._studentPageObserverInitialized) return;
  window._studentPageObserverInitialized = true;

  const observer = new MutationObserver(() => {
    const dash = document.getElementById('page-coach-dash');
    const stud = document.getElementById('page-stud');
    if (dash && dash.classList.contains('active') && window.renderCoachDashboard) {
      window.renderCoachDashboard();
    }
    if (stud && stud.classList.contains('active') && window.renderStudents && !window._renderingStudents) {
      window.renderStudents();
    }
  });
  observer.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'] });
}

  window.renderCoachStudents = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) return;

    const tbody = document.getElementById('coach-students-tbody');
    if (!tbody) return;

    const myStudents = (window.allStudents || [])
      .filter(s => window.ckSameCoach(s.coach_id, coachId))
      .sort((a, b) => (window.getStudentName ? window.getStudentName(a) : a.name).localeCompare(window.getStudentName ? window.getStudentName(b) : b.name));

    if (myStudents.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="coach-loading-cell">No students assigned yet.</td></tr>';
      return;
    }

    tbody.innerHTML = myStudents.map((s, idx) => {
      const name = window.getStudentName ? window.getStudentName(s) : s.name;
      const phone = window.getStudentPhone ? window.getStudentPhone(s) : (s.phone || '—');
      return `
        <tr>
          <td style="color:var(--ivory-dim)">${idx + 1}</td>
          <td style="font-weight:500; color:var(--ivory)">${window.escapeHtml ? window.escapeHtml(name) : name}</td>
          <td style="font-family:monospace; font-size:12px;">${phone}</td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-gold btn-sm" onclick="if(window.openStudentSkillBreakdown)window.openStudentSkillBreakdown('${s.id}')">📊 Skills</button>
          </td>
        </tr>
      `;
    }).join('');
  };

  window.openStudentSkillBreakdown = function(studentId) {
    const s = (window.allStudents || []).find((x) => String(x.id) === String(studentId));
    if (!s) {
      toast('Student not found', 'error');
      return;
    }
    if (typeof window.setCurrentStudent === 'function') {
      window.setCurrentStudent(s);
    }
    if (typeof window.openStudentEditPortalModal === 'function') {
      window.openStudentEditPortalModal();
    }
  };

  window.renderCoachBatches = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) {
      return;
    }
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      return;
    }

    const tbody = document.getElementById('coach-batches-tbody');
    if (!tbody) {
      return;
    }

    const searchTerm = (document.getElementById('coach-batch-search-input')?.value || '').toLowerCase();
    const myBatches = (window.allBatches || [])
      .filter(b => window.ckSameCoach(b.coach_id, coachId))
      .filter(b => !searchTerm || (b.name || '').toLowerCase().includes(searchTerm))
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));


    if (myBatches.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="coach-loading-cell">No batches found.</td></tr>';
      return;
    }

    tbody.innerHTML = myBatches.map((b, idx) => {
      const days = b.days || b.schedule_days || 'TBD';
      const time = b.time_slot || b.time || 'TBD';
      const studentCount = Array.isArray(b.student_ids) ? b.student_ids.length : 0;
      const link = window.getBatchMeetLink ? window.getBatchMeetLink(b) : '';
      const esc = window.escapeHtml || function(x){return x};

      return `
        <tr>
          <td style="color:var(--ivory-dim)">${idx + 1}</td>
          <td style="font-weight:500; color:var(--ivory)">${esc(b.name)}</td>
          <td style="font-size:12px; color:var(--ivory-dim);">${esc(days)} • ${esc(time)}</td>
          <td style="font-family:monospace; font-size:12px;">${studentCount}</td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="text-decoration:none;">🎥 Join</a>` : ''}
            <button class="btn btn-outline btn-sm" onclick="window.openViewBatchModal('${b.id}')">👥 View</button>
            <button class="btn btn-outline btn-sm" onclick="window.openCoachCreateBatchModal('${b.id}')">✏️ Edit</button>
          </td>
        </tr>
      `;
    }).join('');
  };

  // ── Batch class-link helpers (Google Meet sharing) ────────────────────────
  window.getBatchMeetLink = function (batch) {
    if (!batch) return '';
    if (batch.meet_link) return String(batch.meet_link);
    const m = String(batch.notes || '').match(/https?:\/\/[^\s"'<>]+/);
    return m ? m[0] : '';
  };

  window.coachDeleteBatchLink = async function (batchId) {
    const batch = (window.allBatches || []).find(b => String(b.id) === String(batchId));
    if (!batch) return;
    if (!confirm(`Delete meeting link for batch "${batch.name || 'this batch'}"?`)) return;

    const otherNotes = String(batch.notes || '').replace(/https?:\/\/[^\s"'<>]+/g, '').replace(/\s{2,}/g, ' ').trim();
    try {
      const res = await window.apiCall(`/api/batches?id=${batchId}`, {
        method: 'PUT',
        body: JSON.stringify({ notes: otherNotes, meet_link: '' }),
      });
      if (res.ok) {
        batch.notes = otherNotes;
        batch.meet_link = '';
        if (window.toast) window.toast('Meeting link deleted', 'info');
        if (typeof window.renderCoachBatches === 'function') window.renderCoachBatches();
        if (window.currentStudent && typeof window.renderChildSchedule === 'function') {
          window.renderChildSchedule(window.currentStudent);
        }
      }
    } catch (e) {
      if (window.toast) window.toast('Error deleting meeting link: ' + e.message, 'error');
    }
  };

  window.coachSetBatchLink = async function (batchId) {
    const batch = (window.allBatches || []).find(b => String(b.id) === String(batchId));
    if (!batch) return;
    const current = window.getBatchMeetLink(batch);
    const input = prompt(
      'Paste the Google Meet / Zoom link for "' + (batch.name || 'this batch') + '":\n(e.g. https://meet.google.com/abc-defg-hij)',
      current || 'https://meet.google.com/'
    );
    if (input === null) return; // cancelled
    const link = input.trim();
    if (link && !/^https:\/\/[^\s]+$/i.test(link)) {
      if (window.toast) window.toast('That does not look like a valid https:// link.', 'error');
      return;
    }
    // Preserve any non-URL note text; replace/append only the URL portion.
    const otherNotes = String(batch.notes || '').replace(/https?:\/\/[^\s"'<>]+/g, '').replace(/\s{2,}/g, ' ').trim();
    const newNotes = link ? (otherNotes ? otherNotes + ' ' + link : link) : otherNotes;
    try {
      const res = await window.apiCall(`/api/batches?id=${batchId}`, {
        method: 'PUT',
        body: JSON.stringify({ notes: newNotes, meet_link: link }),
      });
      if (res.ok) {
        batch.notes = newNotes;
        batch.meet_link = link;
        if (window.toast) window.toast(link ? 'Class link saved! Students can now see the Join Class button.' : 'Class link removed.', 'success');
        if (typeof window.renderCoachBatches === 'function') window.renderCoachBatches();
        if (window.currentStudent && typeof window.renderChildSchedule === 'function') {
          window.renderChildSchedule(window.currentStudent);
        }
      } else {
        const err = await res.json().catch(() => ({}));
        if (window.toast) window.toast('Failed to save link: ' + (err.error || 'unknown error'), 'error');
      }
    } catch (e) {
      if (window.toast) window.toast('Network error: ' + e.message, 'error');
    }
  };

  window.coachApplyLinkToAllBatches = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }
    const input = document.getElementById('coach-all-meet-link-input');
    if (input) input.value = '';
    if (typeof openModal === 'function') openModal('coach-apply-all-links-modal');
  };

  window._submitCoachApplyAllLinks = async function () {
    const input = document.getElementById('coach-all-meet-link-input');
    const link = input ? input.value.trim() : '';

    if (link && !/^https:\/\/[^\s]+$/i.test(link)) {
      toast('That does not look like a valid https:// link.', 'error');
      return;
    }

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }

    const myBatches = (window.allBatches || []).filter(b => (window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId)) && b.status !== 'archived');

    let successCount = 0;
    let failCount = 0;

    for (const batch of myBatches) {
      try {
        const otherNotes = String(batch.notes || '').replace(/https?:\/\/[^\s"'<>]+/g, '').replace(/\s{2,}/g, ' ').trim();
        const newNotes = link ? (otherNotes ? otherNotes + ' ' + link : link) : otherNotes;
        const res = await window.apiCall(`/api/batches?id=${batch.id}`, {
          method: 'PUT',
          body: JSON.stringify({ notes: newNotes, meet_link: link }),
        });
        if (res && res.ok) {
          batch.notes = newNotes;
          batch.meet_link = link;
          successCount++;
        } else {
          failCount++;
        }
      } catch (e) {
        failCount++;
      }
    }

    if (typeof closeModals === 'function') closeModals();

    if (failCount === 0) {
      toast(link ? 'Class link applied to ' + successCount + ' batch(es)!' : 'Class links removed from all batches.', 'success');
    } else {
      toast('Updated ' + successCount + ' batch(es). ' + failCount + ' failed.', 'warning');
    }

    if (typeof window.renderCoachSchedule === 'function') window.renderCoachSchedule();
    if (typeof window.renderCoachBatches === 'function') window.renderCoachBatches();
  };

  /* Resolve a student's WhatsApp number. Prefers the shared international
     formatter when scripts.js has loaded it, else falls back to digits with a
     91 default for local 10-digit numbers. */
  function waNumber(student) {
    const raw = String(student.parent_phone || student.phone || '').trim();
    if (!raw) return '';
    if (window.getFullInternationalPhoneDigits) {
      try {
        const d = window.getFullInternationalPhoneDigits(raw, student.country_code || 'IN');
        if (d) return String(d).replace(/\D/g, '');
      } catch (e) { /* fall through to the local heuristic */ }
    }
    const digits = raw.replace(/\D/g, '');
    return digits.length === 10 ? '91' + digits : digits;
  }

  function batchShareMessage(batch, link) {
    const days = batch.days || batch.schedule_days || 'as scheduled';
    const time = batch.time_slot || batch.time || '';
    return (
      `\u265F\uFE0F *ChessKidoo Academy \u2014 Online Class*\n\n` +
      `Batch: ${batch.name || ''}\n` +
      `Schedule: ${days}${time ? ' \u2022 ' + time : ''}\n\n` +
      `\u{1F3A5} Join your class here:\n${link}\n\n` +
      `Please join 5 minutes early. See you on the board!`
    );
  }

  /* Previously this opened a bare wa.me/?text= share with NO recipient, so the
     coach had to hand-pick every parent and the batch's own students were never
     actually targeted. Resolve them from batch.student_ids instead and offer a
     direct send per student, keeping the recipient-less share as a fallback. */
  window.coachShareBatchLink = function (batchId) {
    const batch = (window.allBatches || []).find(b => String(b.id) === String(batchId));
    if (!batch) return;
    const link = window.getBatchMeetLink(batch);
    if (!link) {
      if (window.toast) window.toast('Set a class link first.', 'info');
      return;
    }
    const msg = batchShareMessage(batch, link);
    if (navigator.clipboard) navigator.clipboard.writeText(msg).catch(() => {});

    const ids = Array.isArray(batch.student_ids) ? batch.student_ids.map(String) : [];
    const recipients = (window.allStudents || [])
      .filter(s => ids.includes(String(s.id)))
      .map(s => ({
        name: window.getStudentName ? window.getStudentName(s) : (s.full_name || s.name || 'Student'),
        wa: waNumber(s)
      }));
    const reachable = recipients.filter(r => r.wa);

    if (!reachable.length) {
      window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
      if (window.toast) {
        window.toast(recipients.length
          ? 'No phone numbers on this batch\u2019s students \u2014 opened a blank WhatsApp share instead.'
          : 'No students assigned to this batch \u2014 opened a blank WhatsApp share instead.', 'warning');
      }
      return;
    }

    const esc = (v) => (window.escapeHtml ? window.escapeHtml(v) : String(v));
    const rows = reachable.map(r => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-bottom:1px solid var(--border)">
        <span style="color:var(--ivory);font-size:13px">${esc(r.name)}</span>
        <a class="btn btn-gold btn-sm" style="text-decoration:none;white-space:nowrap"
           href="https://wa.me/${esc(r.wa)}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">Send</a>
      </div>`).join('');
    const missing = recipients.length - reachable.length;

    const ov = document.createElement('div');
    ov.className = 'ck-share-overlay';
    ov.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = `
      <div style="background:var(--bg2,#151d2b);border:1px solid var(--border);border-radius:14px;max-width:440px;width:100%;max-height:80vh;overflow:auto;padding:18px">
        <div style="font-weight:700;color:var(--ivory);margin-bottom:4px">Share class link</div>
        <div style="font-size:12px;color:var(--ivory-dim);margin-bottom:12px">
          ${esc(batch.name || 'Batch')} \u2022 ${reachable.length} student(s)${missing ? ` \u2022 ${missing} without a phone number` : ''}
        </div>
        ${rows}
        <div style="display:flex;gap:8px;margin-top:14px">
          <button class="btn btn-outline btn-sm" style="flex:1" data-ck-copy>Copy message</button>
          <button class="btn btn-outline btn-sm" style="flex:1" data-ck-close>Close</button>
        </div>
      </div>`;
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.hasAttribute('data-ck-close')) { ov.remove(); return; }
      if (e.target.hasAttribute('data-ck-copy')) {
        if (navigator.clipboard) navigator.clipboard.writeText(msg);
        if (window.toast) window.toast('Message copied.', 'success');
      }
    });
    document.body.appendChild(ov);
  };

  window.renderCoachSchedule = function (filterDayOrView = 'all') {
    const container = document.getElementById('coach-schedule-content');
    if (!container) return;

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      container.innerHTML = '<div class="coach-loading-cell">Unable to load schedule. Coach ID not found.</div>';
      return;
    }

    const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach ? window.ckSameCoach(s.coach_id, coachId) : String(s.coach_id) === String(coachId));
    const myBatches = (window.allBatches || []).filter(b => (window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId)) && b.status !== 'archived');

    const view = (filterDayOrView === 'weekly' || filterDayOrView === 'monthly') ? filterDayOrView : (window.coachScheduleView || 'weekly');
    const filterDay = view === 'weekly' ? (filterDayOrView === 'weekly' ? 'all' : filterDayOrView) : 'all';
    window.coachScheduleView = view;

    const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const SHORT_DAYS = { 'mon': 'Monday', 'monday': 'Monday', 'tue': 'Tuesday', 'tuesday': 'Tuesday', 'wed': 'Wednesday', 'wednesday': 'Wednesday', 'thu': 'Thursday', 'thursday': 'Thursday', 'fri': 'Friday', 'friday': 'Friday', 'sat': 'Saturday', 'saturday': 'Saturday', 'sun': 'Sunday', 'sunday': 'Sunday' };

    if (view === 'monthly') {
      renderCoachMonthlySchedule(container, coachId, myBatches, myStudents);
      return;
    }

    // Aggregate sessions by day
    const scheduleByDay = {
      Monday: [],
      Tuesday: [],
      Wednesday: [],
      Thursday: [],
      Friday: [],
      Saturday: [],
      Sunday: []
    };

    // 1. Process Batch schedules
    myBatches.forEach(b => {
      const daysStr = (b.days || b.schedule || '').toLowerCase();
      const timeStr = b.time_slot || (b.schedule && b.schedule.includes('|') ? b.schedule.split('|')[1].trim() : '5:00 PM - 6:00 PM');
      
      // Find students in this batch
      const bStudentIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      const enrolledStudents = myStudents.filter(st => bStudentIds.includes(String(st.id)) || (st.batch_id && String(st.batch_id) === String(b.id)) || (st.batch && String(st.batch) === String(b.name)));

      DAYS_ORDER.forEach(dayName => {
        const dLow = dayName.toLowerCase();
        if (daysStr.includes(dLow) || daysStr.includes(dLow.slice(0, 3))) {
          scheduleByDay[dayName].push({
            type: 'batch',
            batchId: b.id,
            title: b.name || 'Group Batch',
            time: timeStr,
            meetLink: b.meet_link || 'https://meet.google.com/new',
            students: enrolledStudents
          });
        }
      });
    });

    // 2. Process 1-on-1 / custom individual student schedules not tied to batches
    myStudents.forEach(st => {
      const hasBatch = st.batch_id || st.batch;
      const stSchedule = (st.regDays || st.schedule || st.session_day || '').toLowerCase();
      const stTime = st.regTime || st.session_time || '6:00 PM - 7:00 PM';

      if (!hasBatch && stSchedule) {
        DAYS_ORDER.forEach(dayName => {
          const dLow = dayName.toLowerCase();
          if (stSchedule.includes(dLow) || stSchedule.includes(dLow.slice(0, 3))) {
            scheduleByDay[dayName].push({
              type: 'individual',
              studentId: st.id,
              title: `1-on-1: ${window.getStudentName ? window.getStudentName(st) : (st.name || 'Student')}`,
              time: stTime,
              meetLink: st.meet_link || 'https://meet.google.com/new',
              students: [st]
            });
          }
        });
      }
    });

    // Compute stats
    let totalWeeklySessions = 0;
    DAYS_ORDER.forEach(d => { totalWeeklySessions += scheduleByDay[d].length; });

    let filterPillsHtml = `
      <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:20px;">
        <button class="btn ${filterDay === 'all' ? 'btn-gold' : 'btn-outline-grey'} btn-sm" onclick="window.renderCoachSchedule('all')">
          📅 All Days (${totalWeeklySessions})
        </button>
        ${DAYS_ORDER.map(d => `
          <button class="btn ${filterDay === d ? 'btn-gold' : 'btn-outline-grey'} btn-sm" onclick="window.renderCoachSchedule('${d}')">
            ${d.slice(0, 3)} (${scheduleByDay[d].length})
          </button>
        `).join('')}
      </div>
    `;

    const daysToRender = filterDay === 'all' ? DAYS_ORDER : [filterDay];
    let scheduleGridHtml = '';

    daysToRender.forEach(dayName => {
      const sessions = scheduleByDay[dayName];
      if (filterDay === 'all' && sessions.length === 0) return;

      scheduleGridHtml += `
        <div style="background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:20px; margin-bottom:18px; box-shadow:0 4px 16px rgba(0,0,0,0.2);">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; padding-bottom:10px; border-bottom:1px solid var(--border);">
            <div style="display:flex; align-items:center; gap:10px;">
              <span style="font-size:18px;">🗓️</span>
              <h3 style="font-size:16px; font-weight:700; color:var(--gold); margin:0;">${dayName}</h3>
            </div>
            <span style="background:rgba(218,163,62,0.15); color:var(--gold); font-size:12px; font-weight:700; padding:3px 10px; border-radius:20px;">
              ${sessions.length} Session${sessions.length === 1 ? '' : 's'}
            </span>
          </div>
      `;

      if (sessions.length === 0) {
        scheduleGridHtml += `<div style="color:var(--ivory-dim); font-size:13px; padding:12px 0; text-align:center;">No sessions scheduled for ${dayName}.</div>`;
      } else {
        scheduleGridHtml += `<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:14px;">` + sessions.map(sess => `
          <div style="background:var(--bg2); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
            <div>
              <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:8px;">
                <span style="font-weight:700; color:var(--ivory); font-size:15px;">${window.escapeHtml ? window.escapeHtml(sess.title) : sess.title}</span>
                <span style="background:rgba(59,130,246,0.15); color:#60a5fa; font-size:11px; font-weight:700; padding:2px 8px; border-radius:4px; font-family:var(--font-mono); white-space:nowrap;">
                  ⏰ ${window.escapeHtml ? window.escapeHtml(sess.time) : sess.time}
                </span>
              </div>
              <div style="font-size:12px; color:var(--ivory-dim); line-height:1.5;">
                <strong style="color:var(--ivory);">${sess.students.length} Student${sess.students.length === 1 ? '' : 's'}:</strong>
                ${sess.students.length ? sess.students.map(s => `<span style="display:inline-block; background:rgba(255,255,255,0.04); padding:1px 6px; border-radius:4px; margin:2px 2px 0 0; font-size:11px;">👤 ${window.escapeHtml ? window.escapeHtml(window.getStudentName ? window.getStudentName(s) : (s.name || 'Student')) : (s.name || 'Student')}</span>`).join('') : '<span style="font-style:italic;">No students assigned yet</span>'}
              </div>
            </div>
            <div style="display:flex; gap:8px; border-top:1px solid rgba(255,255,255,0.06); padding-top:10px;">
              <a href="${sess.meetLink}" target="_blank" class="btn btn-gold btn-sm" style="flex:1; text-align:center; display:inline-flex; align-items:center; justify-content:center; gap:6px; font-size:12px;">
                📹 Join Class
              </a>
              ${sess.type === 'batch' ? `
                <button class="btn btn-outline btn-sm" onclick="window.openCoachCreateBatchModal('${sess.batchId}')" style="font-size:12px;" title="Edit batch schedule">
                  ✏️
                </button>
                <button class="btn btn-outline-danger btn-sm" onclick="window.deleteCoachBatch('${sess.batchId}')" style="font-size:12px;" title="Delete batch">
                  🗑️
                </button>
              ` : `
                <button class="btn btn-outline-grey btn-sm" onclick="if(window.renderCoachAttendanceMarking){ window.renderCoachAttendanceMarking(); if(window.showPage) window.showPage('page-coach-attendance'); }" style="font-size:12px;">
                  📋 Attendance
                </button>
              `}
            </div>
          </div>
        `).join('') + `</div>`;
      }

      scheduleGridHtml += `</div>`;
    });

    if (!scheduleGridHtml) {
      scheduleGridHtml = '<div class="empty-state" style="padding:40px; text-align:center;"><span class="empty-icon" style="font-size:36px;">📅</span><p style="color:var(--ivory-dim); margin-top:8px;">No active classes scheduled. When you are assigned batches or students, your weekly timetable appears here automatically.</p></div>';
    }

    container.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; flex-wrap:wrap; gap:12px;">
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:14px; flex:1;">
          <div style="background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px; text-align:center;">
            <div style="font-size:11px; color:var(--ivory-dim); text-transform:uppercase;">Active Batches</div>
            <div style="font-size:24px; font-weight:800; color:var(--gold); margin-top:4px;">${myBatches.length}</div>
          </div>
          <div style="background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px; text-align:center;">
            <div style="font-size:11px; color:var(--ivory-dim); text-transform:uppercase;">Enrolled Students</div>
            <div style="font-size:24px; font-weight:800; color:var(--blue); margin-top:4px;">${myStudents.length}</div>
          </div>
          <div style="background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px; text-align:center;">
            <div style="font-size:11px; color:var(--ivory-dim); text-transform:uppercase;">Weekly Sessions</div>
            <div style="font-size:24px; font-weight:800; color:#10b981; margin-top:4px;">${totalWeeklySessions}</div>
          </div>
        </div>
        <button class="btn btn-gold btn-sm" onclick="window.openCoachCreateBatchModal()" style="white-space:nowrap;">
          ➕ Add Batch
        </button>
      </div>
      ${filterPillsHtml}
      ${scheduleGridHtml}
    `;
  };

  function renderCoachMonthlySchedule(container, coachId, myBatches, myStudents) {
    const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const monthInput = document.getElementById('coach-schedule-month');
    let year, month;
    if (monthInput && monthInput.value) {
      const [y, m] = monthInput.value.split('-').map(Number);
      year = y;
      month = m - 1;
    } else {
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth();
      if (monthInput) monthInput.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }

    const sessions = [];
    myBatches.forEach(b => {
      const daysStr = (b.days || b.schedule || '').toLowerCase();
      const timeStr = b.time_slot || (b.schedule && b.schedule.includes('|') ? b.schedule.split('|')[1].trim() : 'TBD');
      const bStudentIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      const enrolledStudents = myStudents.filter(st => bStudentIds.includes(String(st.id)) || (st.batch_id && String(st.batch_id) === String(b.id)) || (st.batch && String(st.batch) === String(b.name)));
      const studentNames = enrolledStudents.map(st => window.getStudentName ? window.getStudentName(st) : (st.name || 'Student')).filter(Boolean).sort((a, b) => (a || '').localeCompare(b || ''));

      const targetDayIndices = [];
      DAYS_ORDER.forEach((dayName, idx) => {
        const dLow = dayName.toLowerCase();
        if (daysStr.includes(dLow) || daysStr.includes(dLow.slice(0, 3))) {
          targetDayIndices.push((idx + 1) % 7);
        }
      });

      const d = new Date(year, month, 1);
      while (d.getMonth() === month) {
        if (targetDayIndices.includes(d.getDay())) {
          sessions.push({
            date: new Date(d),
            timeStr: timeStr,
            studentNames: studentNames.join(', '),
            batchName: b.name,
            meetLink: b.meet_link || '',
            title: b.name + ' - Chess Class'
          });
        }
        d.setDate(d.getDate() + 1);
      }
    });

    // 2. Process 1-on-1 / custom individual student schedules not tied to batches
    myStudents.forEach(st => {
      const hasBatch = st.batch_id || st.batch;
      const stSchedule = (st.regDays || st.schedule || st.session_day || '').toLowerCase();
      const stTime = st.regTime || st.session_time || 'TBD';

      if (!hasBatch && stSchedule) {
        const studentName = window.getStudentName ? window.getStudentName(st) : (st.name || 'Student');
        DAYS_ORDER.forEach((dayName, idx) => {
          const dLow = dayName.toLowerCase();
          if (stSchedule.includes(dLow) || stSchedule.includes(dLow.slice(0, 3))) {
            const d = new Date(year, month, 1);
            while (d.getMonth() === month) {
              if (d.getDay() === (idx + 1) % 7) {
                sessions.push({
                  date: new Date(d),
                  timeStr: stTime,
                  studentNames: studentName,
                  batchName: '',
                  meetLink: st.meet_link || '',
                  title: '1-on-1: ' + studentName
                });
              }
              d.setDate(d.getDate() + 1);
            }
          }
        });
      }
    });

    const today = new Date();
    const todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const monthLabel = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    // Build calendar days grid (6 rows x 7 cols)
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = (firstDay.getDay() + 6) % 7; // Mon=0 ... Sun=6
    const prevMonthDays = new Date(year, month, 0).getDate();
    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month - 1, prevMonthDays - i), isCurrentMonth: false });
    }
    for (let i = 1; i <= daysInMonth; i++) {
      cells.push({ date: new Date(year, month, i), isCurrentMonth: true });
    }
    const remaining = 42 - cells.length;
    for (let i = 1; i <= remaining; i++) {
      cells.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
    }

    const sessionMap = new Map();
    sessions.forEach(s => {
      const key = s.date.getFullYear() + '-' + String(s.date.getMonth() + 1).padStart(2, '0') + '-' + String(s.date.getDate()).padStart(2, '0');
      if (!sessionMap.has(key)) sessionMap.set(key, []);
      sessionMap.get(key).push(s);
    });

    let html = `
      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
        <div>
          <span style="font-size:13px; color:var(--ivory-dim);">Showing schedule for</span>
          <strong style="color:var(--gold); margin-left:6px;">${monthLabel}</strong>
          <span style="font-size:12px; color:var(--ivory-dim); margin-left:8px;">${sessions.length} session${sessions.length !== 1 ? 's' : ''}</span>
        </div>
      </div>
      <div class="monthly-cal-grid">
    `;

    // Day headers
    SHORT_DAYS.forEach(day => {
      html += `<div class="cal-col-header">${day}</div>`;
    });

    cells.forEach(cell => {
      const dateKey = cell.date.getFullYear() + '-' + String(cell.date.getMonth() + 1).padStart(2, '0') + '-' + String(cell.date.getDate()).padStart(2, '0');
      const daySessions = sessionMap.get(dateKey) || [];
      const isToday = cell.isCurrentMonth && dateKey === todayStr;
      const cellClass = 'cal-cell' + (cell.isCurrentMonth ? '' : ' other-month') + (isToday ? ' today' : '');

      html += `<div class="${cellClass}">`;
      html += `<div class="cal-date-num">${cell.date.getDate()}</div>`;

      if (daySessions.length === 0) {
        if (cell.isCurrentMonth) {
          html += `<div class="cal-cell-empty">No class</div>`;
        }
      } else {
        daySessions.forEach(s => {
          const meetHref = s.meetLink ? `href="${s.meetLink}" target="_blank" rel="noopener"` : '';
          const meetBtn = s.meetLink ? `<a ${meetHref} class="cal-session-link" onclick="event.stopPropagation();">Join Class</a>` : '';
          const safeSession = {
            title: s.batchName || s.title || "Class",
            batchName: s.batchName || "",
            timeStr: s.timeStr || "",
            studentNames: s.studentNames || "",
            meetLink: s.meetLink || "",
            displayDate: cell.date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }),
          };
          const sessionJson = JSON.stringify(safeSession);
          const encoded = btoa(unescape(encodeURIComponent(sessionJson)));
          html += `
            <div class="cal-session-card" data-session="${encoded}" onclick="window.openSessionDetailModal && window.openSessionDetailModal(this.dataset.session)" style="cursor:pointer;">
              <div class="cal-session-title">${window.escapeHtml ? window.escapeHtml(s.batchName || s.title) : (s.batchName || s.title)}</div>
              <div class="cal-session-time">${window.escapeHtml ? window.escapeHtml(s.timeStr) : s.timeStr}</div>
              <div class="cal-session-meta">${window.escapeHtml ? window.escapeHtml(s.studentNames) : s.studentNames}</div>
              ${meetBtn}
            </div>
          `;
        });
      }

      html += `</div>`;
    });

    html += `</div>`;
    container.innerHTML = html;
  }

  window.renderCoachEvents = function () {
    const container = document.getElementById('coach-events-content');
    if (!container) return;

    const rawEvents = window.eventsData || [];
    const visibleEvents = rawEvents.filter(e => e.status !== 'archived' && e.archived !== true);

    window.setCoachEventsTab = function (tabName, btn) {
      document.querySelectorAll('#coach-events-portal-tabs .tab-link').forEach(l => l.classList.remove('active'));
      const tabMap = { academy: 'btn-coach-events-academy', finder: 'btn-coach-events-finder' };
      const targetBtn = btn || (tabMap[tabName] ? document.getElementById(tabMap[tabName]) : null);
      if (targetBtn) targetBtn.classList.add('active');

      const fameView = document.getElementById('coach-events-fame-view');
      const listView = document.getElementById('coach-events-list-view');
      const finderView = document.getElementById('coach-events-finder-view');

      if (tabName === 'finder') {
        if (listView) listView.style.display = 'none';
        if (finderView) {
          finderView.style.display = 'block';
          finderView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">⏳ Loading tournament data...</div>';
        }
        if (window.loadTournaments) {
          window.loadTournaments()
            .then(() => {
              if (window.renderTournamentFinderUI && finderView) {
                try {
                  window.renderTournamentFinderUI(finderView, false);
                } catch (renderErr) {
                  console.error('Failed to render tournament finder:', renderErr);
                  if (finderView) {
                    finderView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Failed to render tournament finder. Please try again.</div>';
                  }
                }
              }
            })
            .catch(err => {
              console.error('Failed to load tournaments:', err);
              if (finderView) {
                finderView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Failed to load tournaments. Please try again.</div>';
              }
            });
        } else {
          if (finderView) {
            finderView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Tournament finder is not available.</div>';
          }
        }
      } else {
        if (fameView) fameView.style.display = 'block';
        if (listView) listView.style.display = 'block';
        if (finderView) finderView.style.display = 'none';
      }
    };

    if (window.setCoachEventsTab) {
      window.setCoachEventsTab('academy');
    }

    const fameGrid = document.getElementById('coach-fame-grid');
    if (fameGrid && !fameGrid.innerHTML.trim()) {
      const topPlayers = [...(window.allStudents || [])]
        .filter((s) => (s.status || 'active').toLowerCase() !== 'archived' && (s.rating || 0) > 800)
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 10);

      let html = '<div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:16px;">';
      if (topPlayers.length === 0) {
        html += '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">No rated players yet</div>';
      } else {
        topPlayers.forEach((s, i) => {
          const rankBadge = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '#' + (i + 1);
          html += `
            <div class="card" style="padding:16px; display:flex; align-items:center; gap:14px; border-left:4px solid ${i === 0 ? 'var(--gold)' : 'var(--border)'};">
              <div style="font-size:28px;">${rankBadge}</div>
              <div style="flex:1; min-width:0;">
                <div style="font-weight:700; color:var(--ivory); font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${window.escapeHtml ? window.escapeHtml(s.name || s.student_name || 'Student') : (s.name || s.student_name || 'Student')}</div>
                <div style="font-size:12px; color:var(--ivory-dim); margin-top:2px;">Level: ${window.escapeHtml ? window.escapeHtml(s.level || 'Beginner') : (s.level || 'Beginner')}</div>
              </div>
              <div style="font-weight:800; color:var(--gold); font-size:16px;">${s.rating || 0}</div>
            </div>
          `;
        });
      }
      html += '</div>';
      fameGrid.innerHTML = html;
    }

    const upcomingEvents = visibleEvents.filter(e => {
      const evDate = new Date(e.event_date || e.date);
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      return evDate >= now;
    }).sort((a, b) => new Date(a.event_date || a.date) - new Date(b.event_date || b.date));

    const listView = document.getElementById('coach-events-list-view');
    const grid = document.getElementById('coach-events-grid');
    if (listView && grid) {
      if (upcomingEvents.length > 0) {
        grid.innerHTML = upcomingEvents.map(e => {
          const esc = window.escapeHtml || ((s) => s);
          const dateStr = e.event_date ? new Date(e.event_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'TBD';
          const timeStr = e.event_time ? new Date('1970-01-01T' + e.event_time).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
          const location = e.location || 'TBD';
          const fee = e.fee ? '₹' + Number(e.fee).toLocaleString() : 'Free';
          const typeLabel = e.type || 'Event';
          const desc = e.description ? String(e.description).substring(0, 120) + (String(e.description).length > 120 ? '...' : '') : '';
          return `
            <div class="ev-card">
              ${e.img_url ? `<img src="${esc(e.img_url)}" class="ev-poster" alt="${esc(e.title)}">` : ''}
              <div class="ev-header">
                <span class="ev-type-badge">${esc(typeLabel)}</span>
                <span class="ev-date-badge">${esc(dateStr)}</span>
              </div>
              <div class="ev-body">
                <div class="ev-title">${esc(e.title)}</div>
                <div class="ev-meta">
                  <span class="ev-meta-item ev-time">⏰ ${esc(timeStr || 'TBD')}</span>
                  <span class="ev-meta-item ev-loc">${esc(location)}</span>
                  <span class="ev-meta-item ev-prize">${esc(fee)}</span>
                </div>
                ${desc ? `<div class="ev-desc">${esc(desc)}</div>` : ''}
                <div style="margin-top:8px; display:flex; gap:8px; flex-wrap:wrap;">
                  ${e.registration_url ? `<a href="${esc(e.registration_url)}" target="_blank" class="btn btn-outline btn-sm" style="flex:1; text-align:center; text-decoration:none; padding:6px 10px; font-size:11px; border-color:rgba(218,163,62,0.4); color:var(--gold);">🏆 Join Tournament</a>` : ''}
                  ${e.map_url ? `<a href="${esc(e.map_url)}" target="_blank" class="btn btn-outline btn-sm" style="flex:1; text-align:center; text-decoration:none; padding:6px 10px; font-size:11px; border-color:rgba(218,163,62,0.4); color:var(--gold);">🗺️ View Map</a>` : ''}
                </div>
              </div>
              <div class="ev-footer">
                <span class="badge badge-success" style="padding:6px 12px; font-size:11px; font-weight:700;">Upcoming</span>
              </div>
            </div>
          `;
        }).join('');
      } else {
        grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;"><span class="empty-icon">📅</span><p>No events found</p></div>';
      }
    }
  };

  // Group the coach's recent attendance rows into (date + batch) sessions and
  // expose an in-place editor for attendance + the linked homework assignment.
  function ckCoachFindBatchForStudent(student, coachBatches) {
    if (!student) return null;
    const sid = String(student.id);
    for (const b of coachBatches || []) {
      const ids = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      if (ids.map(String).includes(sid)) return b;
    }
    for (const b of coachBatches || []) {
      if (student.batch_id && String(student.batch_id) === String(b.id)) return b;
      const names = [b.name, b.batch_name].filter(Boolean).map(String);
      if (student.batch && names.includes(String(student.batch))) return b;
    }
    return null;
  }

  window.renderCoachAttendanceSessions = function () {
    const container = document.getElementById('coach-recent-sessions');
    if (!container) return;
    const esc = window.escapeHtml || ((v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const coachId = window.currentCoachId || window.userId || (typeof getCurrentCoachIdFromStorage === 'function' ? getCurrentCoachIdFromStorage() : '');
    const isCoach = String(window.role || '').toLowerCase() === 'coach';
    const sameCoach = (id) => window.ckSameCoach ? window.ckSameCoach(id, coachId) : String(id || '') === String(coachId || '');
    let coachBatches = window.allBatches || [];
    if (coachId) {
      const mine = coachBatches.filter((b) => sameCoach(b.coach_id));
      if (isCoach) coachBatches = mine;
      else if (mine.length) coachBatches = mine;
    }
    const studentById = new Map((window.allStudents || []).map((s) => [String(s.id), s]));
    const groupMap = new Map();

    (window.allAttendance || []).forEach((rec) => {
      if (!rec || !rec.date) return;
      const date = String(rec.date).slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      const sid = String(rec.studentId || rec.student_id || '');
      if (!sid) return;
      const student = studentById.get(sid);
      if (!student) return;
      const batch = ckCoachFindBatchForStudent(student, coachBatches);
      if (!batch) return;
      const batchId = String(batch.id);
      const key = date + '|' + batchId;
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          key,
          date,
          batchId,
          batchName: batch.name || batch.batch_name || batchId,
          coachId: rec.coachId || rec.coach_id || batch.coach_id || coachId,
          records: []
        });
      }
      const g = groupMap.get(key);
      if (g.records.some((r) => r.studentId === sid)) return;
      g.records.push({
        studentId: sid,
        studentName: student.name || student.full_name || sid,
        status: String(rec.status || '').toLowerCase(),
        notes: rec.notes || rec.note || '',
        recordId: rec.id || null
      });
    });

    const sessions = [];
    groupMap.forEach((g) => {
      g.records.sort((a, b) => String(a.studentName).localeCompare(String(b.studentName)));
      const parsedList = g.records.map((r) => (window.parseAttendanceNotes ? window.parseAttendanceNotes(r.notes) : { cw: '', hw: '', general: '' }));
      const cw = (parsedList.find((p) => p.cw) || {}).cw || '';
      const hwNote = (parsedList.find((p) => p.hw) || {}).hw || '';
      const generalNote = (parsedList.find((p) => p.general) || {}).general || '';

      const candidates = (window.allHomework || []).filter((h) => h && String(h.batch_id || '') === g.batchId);
      let bestHw = null;
      let bestScore = 0;
      candidates.forEach((h) => {
        const due = h.due_date ? String(h.due_date).slice(0, 10) : '';
        let score = 0;
        if (due === g.date) score += 4;
        if (hwNote && h.title && String(h.title).trim().toLowerCase() === String(hwNote).trim().toLowerCase()) score += 3;
        if (score <= 0) return;
        if (score > bestScore) {
          bestHw = h;
          bestScore = score;
        } else if (score === bestScore) {
          // Prefer the more recently updated assignment when scores tie.
          const prevTs = bestHw ? String(bestHw.updated_at || bestHw.created_at || '') : '';
          const curTs = String(h.updated_at || h.created_at || '');
          if (curTs >= prevTs) bestHw = h;
        }
      });

      const hw = bestHw || null;
      const files = hw
        ? (Array.isArray(hw.attachment_urls) && hw.attachment_urls.length ? hw.attachment_urls : (Array.isArray(hw.questions_files) ? hw.questions_files : []))
        : [];
      const title = (hw && hw.title) || hwNote || `${g.batchName} Session`;
      const desc = hw && hw.description ? String(hw.description) : '';
      let descCw = desc;
      const descCut = desc.search(/\n?\s*(Class Link:|Reference Links:)/i);
      if (descCut !== -1) descCw = desc.slice(0, descCut);
      descCw = descCw.trim();

      let classLink = '';
      const generalLink = generalNote.match(/Link:\s*(\S+)/i);
      if (generalLink) classLink = generalLink[1];
      if (!classLink) {
        const descLink = desc.match(/Class Link:\s*(\S+)/i);
        if (descLink) classLink = descLink[1];
      }
      const refLinks = [];
      const refIdx = desc.search(/Reference Links:/i);
      if (refIdx !== -1) {
        desc.slice(refIdx).split('\n').slice(1).forEach((line) => {
          const t = line.trim();
          if (/^-\s+/.test(t)) refLinks.push(t.replace(/^-\s+/, '').trim());
        });
      }

      g.title = title;
      g.cw = cw || descCw || '';
      g.hwNote = hwNote || '';
      g.general = generalNote || '';
      g.classLink = classLink || '';
      g.refLinks = refLinks.filter(Boolean);
      g.dueDate = hw && hw.due_date ? String(hw.due_date).slice(0, 10) : g.date;
      g.homeworkId = hw ? hw.id : null;
      g.homework = hw;
      g.files = files;
      sessions.push(g);
    });

    sessions.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return String(a.batchName).localeCompare(String(b.batchName));
    });
    window._ckCoachSessions = sessions;

    const header = '<div class="coach-section-row" style="margin-bottom:12px;">' +
      '<div><h3 class="coach-section-title" style="font-size:18px;">Recent Attendance Sessions</h3>' +
      '<p style="margin:4px 0 0; color:var(--ivory-dim); font-size:12px;">Edit an existing session\'s attendance and its linked homework in place — no duplicate records are created.</p></div>' +
      '<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; justify-content:flex-end;">' +
      '<button class="btn btn-outline-grey btn-sm" onclick="window.renderCoachAttendanceSessions && window.renderCoachAttendanceSessions()">↻ Refresh</button>' +
      '</div></div>';

    if (!sessions.length) {
      container.innerHTML = header + '<div class="empty-state" style="padding:18px;"><span class="empty-icon">🗂️</span><p style="margin:4px 0;">No attendance sessions found yet. Use <strong>Upload Files / Class Session</strong> to create one.</p></div>';
      return;
    }

    const statusBadge = (st) => {
      const s = String(st || '').toLowerCase();
      const color = s === 'present' ? '#22c55e' : s === 'absent' ? '#ef4444' : s === 'late' ? '#f59e0b' : '#94a3b8';
      const label = s === 'present' ? 'P' : s === 'absent' ? 'A' : s === 'late' ? 'L' : s === 'excused' ? 'E' : '?';
      return `<span style="display:inline-flex;align-items:center;gap:4px;padding:2px 6px;border-radius:10px;border:1px solid ${color}55;background:${color}1a;color:${color};font-size:10px;font-weight:700;" title="${esc(st || 'unmarked')}">${label}</span>`;
    };

    const rowsHtml = sessions.map((s, idx) => {
      const presentCount = s.records.filter((r) => r.status === 'present' || r.status === 'late').length;
      const absentCount = s.records.filter((r) => r.status === 'absent').length;
      const otherCount = Math.max(0, s.records.length - presentCount - absentCount);
      const studentChips = s.records.map((r) =>
        `<span style="display:inline-flex;align-items:center;gap:5px;margin:2px 6px 2px 0;font-size:11px;color:var(--ivory);white-space:nowrap;">${esc(r.studentName)} ${statusBadge(r.status)}</span>`
      ).join('');
      const hwLabel = s.homeworkId
        ? `<span style="color:var(--gold);font-weight:600;">${esc(s.title)}</span>` + (s.files.length ? ` <span style="color:var(--ivory-dim);font-size:11px;">📎 ${s.files.length}</span>` : '')
        : (s.hwNote ? `<span style="color:var(--ivory-dim);">${esc(s.hwNote)}</span> <span style="font-size:10px;color:#f59e0b;">(no linked assignment)</span>` : '<span style="color:var(--ivory-dim);">—</span>');
      const dateLabel = new Date(s.date + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
      const hwBtn = s.homeworkId
        ? `<button class="btn btn-outline-grey btn-sm" onclick="window.editHomeworkAssignment && window.editHomeworkAssignment('${esc(s.homeworkId)}')" title="Edit linked homework title, notes, due date or files">📄 Edit Homework</button>`
        : '';
      return '<tr data-session-key="' + esc(s.key) + '">' +
        '<td style="white-space:nowrap;color:var(--ivory);font-weight:600;">' + esc(dateLabel) + '</td>' +
        '<td style="color:var(--ivory);">' + esc(s.batchName) + '</td>' +
        '<td><div style="margin-bottom:2px;"><span style="font-size:11px;color:#22c55e;font-weight:700;">' + presentCount + ' present</span> · <span style="font-size:11px;color:#ef4444;font-weight:700;">' + absentCount + ' absent</span>' + (otherCount ? ` · <span style="font-size:11px;color:#94a3b8;">${otherCount} other</span>` : '') + '</div><div style="display:flex;flex-wrap:wrap;">' + studentChips + '</div></td>' +
        '<td>' + hwLabel + '</td>' +
        '<td><div style="display:flex;gap:6px;flex-wrap:wrap;">' +
        `<button class="btn btn-gold btn-sm" onclick="window.editCoachSessionByIndex && window.editCoachSessionByIndex(${idx})" title="Edit attendance and linked homework for this session">✏️ Edit Attendance + Homework</button>` +
        hwBtn +
        '</div></td></tr>';
    }).join('');

    container.innerHTML = header +
      '<div class="coach-table-wrap"><table class="coach-mini-table" id="coach-recent-sessions-table">' +
      '<thead><tr><th>Date</th><th>Batch</th><th>Attendance</th><th>Homework</th><th>Actions</th></tr></thead>' +
      '<tbody>' + rowsHtml + '</tbody></table></div>';
  };

  window.editCoachSessionByIndex = function (index) {
    const session = (window._ckCoachSessions || [])[index];
    if (!session) {
      if (window.toast) window.toast('Session not found. Please refresh and try again.', 'error');
      return;
    }
    if (typeof window.openQuickClassSessionModal !== 'function') {
      if (window.toast) window.toast('Session editor is unavailable. Please refresh and try again.', 'error');
      return;
    }
    window.openQuickClassSessionModal({ editSession: session });
  };

  window.renderCoachAttendance = function () {
    const container = document.getElementById('coach-attendance-content');
    if (!container) return;

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      container.innerHTML = '<div class="coach-loading-cell">Unable to load attendance. Coach ID not found.</div>';
      return;
    }

    const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach(s.coach_id, coachId));
    const myStudentIds = myStudents.map(s => String(s.id));

    const today = new Date();
    const weekAgo = new Date();
    weekAgo.setDate(today.getDate() - 30); // Show last 30 days instead of 14

    const recent = (window.allAttendance || [])
      .filter(a => myStudentIds.includes(String(a.studentId || a.student_id)))
      .filter(a => {
        const d = new Date(a.date);
        return d >= weekAgo && d <= today;
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    const presentCount = recent.filter(a => (a.status || '').toLowerCase() === 'present').length;
    const absentCount = recent.filter(a => (a.status || '').toLowerCase() === 'absent').length;
    const noClassCount = recent.filter(a => (a.status || '').toLowerCase() === 'no class').length;

    if (recent.length === 0) {
      container.innerHTML = '<div class="coach-loading-cell">No attendance records found. <button class="btn btn-outline-grey btn-sm" onclick="refreshCoachAttendance()">Refresh</button></div>';
      return;
    }

    container.innerHTML = '<div class="coach-attendance-summary" style="margin-bottom:14px;"><div class="coach-attendance-item present"><span class="attendance-count">' + presentCount + '</span><span class="attendance-label">Present</span></div><div class="coach-attendance-item absent"><span class="attendance-count">' + absentCount + '</span><span class="attendance-label">Absent</span></div><div class="coach-attendance-item" style="background:rgba(100,116,139,0.1);border:1px solid rgba(100,116,139,0.3);"><span class="attendance-count">' + noClassCount + '</span><span class="attendance-label">No Class</span></div></div><div class="coach-table-wrap"><table class="coach-mini-table"><thead><tr><th>Date</th><th>Student</th><th>Status</th><th>Marked By</th></tr></thead><tbody>' + recent.map(a => {
      const student = myStudents.find(s => String(s.id) === String(a.studentId || a.student_id));
      const name = student ? (window.getStudentName ? window.getStudentName(student) : student.name) : 'Unknown';
      const st = (a.status || '').toLowerCase();
      const sc = st === 'present' ? 'badge badge-success' : st === 'absent' ? 'badge badge-danger' : st === 'no class' ? 'badge badge-info' : 'badge badge-level';
      const markedBy = a.coachName || a.coach_name || a.coachId || a.coach_id || 'System';
      return '<tr><td style="color:var(--ivory-dim)">' + (a.date ? new Date(a.date).toLocaleDateString() : 'TBD') + '</td><td style="color:var(--ivory)">' + (window.escapeHtml ? window.escapeHtml(name) : name) + '</td><td><span class="' + sc + '">' + (a.status || '—') + '</span></td><td style="color:var(--ivory-dim);font-size:11px;">' + (window.escapeHtml ? window.escapeHtml(markedBy) : markedBy) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  };

  window.refreshCoachAttendance = async function() {
    try {
      const res = await apiCall('/api/attendance');
      if (res.ok) {
        const d = await res.json();
        window.allAttendance = d.data || d;
        renderCoachAttendance();
        if (typeof window.renderCoachAttendanceSessions === 'function') window.renderCoachAttendanceSessions();
      }
    } catch (e) {
      console.warn('Failed to refresh attendance:', e);
    }
  };

  window.renderCoachAttendanceMarking = function () {
    const container = document.getElementById('coach-att-marking-body');
    const summary = document.getElementById('coach-attendance-summary');

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      if (container) container.innerHTML = '<tr><td colspan="3" class="coach-loading-cell">Coach ID not found.</td></tr>';
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const isCoach = (window.role || '').toLowerCase() === 'coach';
    const dateEl = document.getElementById('coach-att-date');
    if (dateEl) {
      if (!dateEl.value) {
        dateEl.value = today;
      }
    }
    const date = dateEl ? (dateEl.value || today) : today;

    const myBatches = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, coachId));
    const myBatchStudentIds = new Set();
    myBatches.forEach(b => {
      const rawIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      rawIds.forEach(id => myBatchStudentIds.add(String(id)));
    });

    const batchSelect = document.getElementById('coach-att-batch-filter');
    if (batchSelect) {
      const prevBatch = batchSelect.value;
      batchSelect.innerHTML = '<option value="">All Batches</option>' + myBatches.map(b => 
        `<option value="${b.id}">${window.escapeHtml ? window.escapeHtml(b.name) : b.name}</option>`
      ).join('');
      if (prevBatch && myBatches.some(b => String(b.id) === String(prevBatch))) {
        batchSelect.value = prevBatch;
      }
    }
    const selectedBatchId = batchSelect ? batchSelect.value : '';

    if (!container) {
      if (typeof window.renderCoachAttendanceHomeworkCalendar === 'function') {
        window.renderCoachAttendanceHomeworkCalendar();
      }
      if (typeof window.renderCoachAttendanceSessions === 'function') {
        window.renderCoachAttendanceSessions();
      }
      return;
    }

    let myStudents = (window.allStudents || []).filter(s => {
      if (window.ckSameCoach(s.coach_id, coachId)) return true;
      if (myBatchStudentIds.has(String(s.id))) return true;
      if (s.batch_id && myBatches.some(b => String(b.id) === String(s.batch_id))) return true;
      if (s.batch && myBatches.some(b => String(b.name) === String(s.batch) || String(b.batch_name) === String(s.batch))) return true;
      return false;
    });

    if (selectedBatchId) {
      const selBatch = myBatches.find(b => String(b.id) === String(selectedBatchId));
      const rawIds = Array.isArray(selBatch?.student_ids) ? selBatch.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(selBatch?.student_ids) : []);
      myStudents = myStudents.filter(s => 
        rawIds.includes(String(s.id)) || (selBatch && ((s.batch_id && String(s.batch_id) === String(selBatch.id)) || (s.batch && (String(s.batch) === String(selBatch.name) || String(s.batch) === String(selBatch.batch_name)))))
      );
    }

    myStudents.sort((a, b) => (window.getStudentName ? window.getStudentName(a) : (a.name || '')).localeCompare(window.getStudentName ? window.getStudentName(b) : (b.name || '')));

    if (myStudents.length === 0) {
      container.innerHTML = '<tr><td colspan="3" class="coach-loading-cell">No students match the selected batch/date.</td></tr>';
      if (summary) summary.innerHTML = '';
      return;
    }

    const myIds = new Set(myStudents.map(s => String(s.id)));
    const dayRecords = (window.allAttendance || [])
      .filter(a => a.date === date && myIds.has(String(a.studentId || a.student_id)));

    container.innerHTML = myStudents.map(s => {
      const existing = dayRecords.find(a => String(a.studentId || a.student_id) === String(s.id));
      const parsed = existing ? parseAttendanceNotes(existing.notes || '') : { cw: '', hw: '', general: '' };
      const status = existing ? (existing.status || '') : '';
      const name = window.getStudentName ? window.getStudentName(s) : s.name;
      return '<tr>' +
        '<td style="font-weight:500; color:var(--ivory)">' + (window.escapeHtml ? window.escapeHtml(name) : name) + '</td>' +
        '<td><select class="att-status" data-sid="' + s.id + '" onchange="updateCoachAttStats()"><option value="" ' + (!status ? 'selected' : '') + '>-- Select --</option><option value="present" ' + (status === 'present' ? 'selected' : '') + '>✅ Present</option><option value="absent" ' + (status === 'absent' ? 'selected' : '') + '>❌ Absent</option><option value="late" ' + (status === 'late' ? 'selected' : '') + '>⏰ Late</option><option value="excused" ' + (status === 'excused' ? 'selected' : '') + '>📋 Excused</option></select></td>' +
        '<td><div style="display:flex; flex-direction:column; gap:8px;"><textarea class="att-cw" data-sid="' + s.id + '" placeholder="Classwork notes..." style="font-size:12px; width:100%; min-height:50px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">' + (window.escapeHtml ? window.escapeHtml(parsed.cw) : parsed.cw) + '</textarea><textarea class="att-hw" data-sid="' + s.id + '" placeholder="Homework notes..." style="font-size:12px; width:100%; min-height:50px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">' + (window.escapeHtml ? window.escapeHtml(parsed.hw) : parsed.hw) + '</textarea><textarea class="att-notes" data-sid="' + s.id + '" placeholder="General note..." style="font-size:12px; width:100%; min-height:40px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">' + (window.escapeHtml ? window.escapeHtml(parsed.general) : parsed.general) + '</textarea></div></td>' +
        '</tr>';
    }).join('');

    updateCoachAttStats();
    if (typeof window.renderCoachAttendanceHomeworkCalendar === 'function') {
      window.renderCoachAttendanceHomeworkCalendar();
    }
    if (typeof window.renderCoachAttendanceSessions === 'function') {
      window.renderCoachAttendanceSessions();
    }
  };

  window.updateCoachAttStats = function () {
    const summary = document.getElementById('coach-attendance-summary');
    if (!summary) return;
    const selects = document.querySelectorAll('#coach-att-marking-body .att-status');
    const tally = { present: 0, absent: 0, late: 0, excused: 0 };
    selects.forEach((sel) => {
      const v = (sel.value || '').toLowerCase();
      if (v && Object.prototype.hasOwnProperty.call(tally, v)) tally[v] += 1;
    });
    const unmarked = selects.length - (tally.present + tally.absent + tally.late + tally.excused);
    const item = (cls, count, label) =>
      '<div class="coach-attendance-item ' + cls + '">' +
        '<span class="attendance-count">' + count + '</span>' +
        '<span class="attendance-label">' + label + '</span>' +
      '</div>';
    summary.innerHTML =
      '<div class="coach-attendance-summary">' +
        item('present', tally.present, 'Present') +
        item('absent', tally.absent, 'Absent') +
        item('late', tally.late, 'Late') +
        item('excused', tally.excused, 'Excused') +
        item('pending', unmarked < 0 ? 0 : unmarked, 'Unmarked') +
      '</div>';
  };

  window.parseAttendanceNotes = function(raw) {
    let cw = '', hw = '', general = '', understanding = '';
    if (!raw) return { cw, hw, general, understanding };
    const lines = String(raw).split('\n');
    let mode = 'general';
    for (const line of lines) {
      if (line.startsWith('CW:')) {
        mode = 'cw';
        const val = line.slice(3);
        cw += (cw ? '\n' : '') + val;
        continue;
      }
      if (line.startsWith('HW:')) {
        mode = 'hw';
        const val = line.slice(3);
        hw += (hw ? '\n' : '') + val;
        continue;
      }
      if (line.startsWith('UNDERSTANDING:')) {
        mode = 'understanding';
        const val = line.slice(14);
        understanding += (understanding ? '\n' : '') + val;
        continue;
      }
      if (line.startsWith('GENERAL:')) {
        mode = 'general';
        const val = line.slice(8);
        general += (general ? '\n' : '') + val;
        continue;
      }
      if (line.startsWith('---')) {
        mode = 'general';
        continue;
      }
      if (mode === 'cw') cw += (cw ? '\n' : '') + line;
      else if (mode === 'hw') hw += (hw ? '\n' : '') + line;
      else if (mode === 'understanding') understanding += (understanding ? '\n' : '') + line;
      else general += (general ? '\n' : '') + line;
    }
    return { cw, hw, general, understanding };
  };

  window.formatAttendanceNotesForSave = function(cw, hw, general, understanding) {
    const parts = [];
    if (cw && cw.trim()) parts.push('CW:' + cw.trim());
    if (hw && hw.trim()) parts.push('HW:' + hw.trim());
    if (understanding && understanding.trim()) parts.push('UNDERSTANDING:' + understanding.trim());
    if (general && general.trim()) parts.push('GENERAL:' + general.trim());
    return parts.join('\n');
  };

  window.saveCoachAttendance = async function () {
    const today = new Date().toISOString().split('T')[0];
    const dateEl = document.getElementById('coach-att-date');
    let date = dateEl ? (dateEl.value || today) : today;
    if (!date) {
      toast('Please select a date', 'error');
      return;
    }

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }

    const myBatches = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, coachId));
    const myBatchStudentIds = new Set();
    myBatches.forEach(b => {
      const rawIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      rawIds.forEach(id => myBatchStudentIds.add(String(id)));
    });

    const isMyStudent = (student) => {
      if (!student) return false;
      if (window.ckSameCoach(student.coach_id, coachId)) return true;
      if (myBatchStudentIds.has(String(student.id))) return true;
      if (student.batch_id && myBatches.some(b => String(b.id) === String(student.batch_id))) return true;
      if (student.batch && myBatches.some(b => String(b.name) === String(student.batch) || String(b.batch_name) === String(student.batch))) return true;
      return false;
    };

    const rows = document.querySelectorAll('#coach-att-marking-body tr');
    const skipped = [];
    const records = Array.from(rows)
      .map((row) => {
        const select = row.querySelector('.att-status');
        const notesInput = row.querySelector('.att-notes');
        const cwInput = row.querySelector('.att-cw');
        const hwInput = row.querySelector('.att-hw');
        if (!select || !select.value) return null;
        const studentId = select.dataset.sid;
        const student = (window.allStudents || []).find((s) => String(s.id) === String(studentId));
        if (!student) return null;
        if (!isMyStudent(student)) { skipped.push(student.full_name || student.name || studentId); return null; }
        const cw = cwInput ? cwInput.value : '';
        const hw = hwInput ? hwInput.value : '';
        const general = notesInput ? notesInput.value : '';
        return {
          student_id: studentId,
          studentId: studentId,
          status: select.value,
          date: date,
          notes: window.formatAttendanceNotesForSave ? window.formatAttendanceNotesForSave(cw, hw, general) : general,
        };
      })
      .filter((r) => r !== null);

    if (records.length === 0) {
      toast(
        skipped.length
          ? `No attendance saved — ${skipped.length} student(s) are not linked to your coach ID or batches.`
          : 'No attendance marked',
        'error'
      );
      if (skipped.length) console.warn('[Attendance] coach_id mismatch for:', skipped);
      return;
    }
    if (skipped.length) {
      toast(`${skipped.length} student(s) skipped — not linked to your coach ID`, 'warning');
      console.warn('[Attendance] coach_id mismatch for:', skipped);
    }

    const isPastDate = date < today;

    if (isPastDate) {
      const coach = window.allCoaches.find(c => window.ckSameCoach(c.id, coachId));
      const coachName = coach ? (window.getCoachName ? window.getCoachName(coach) : (coach.name || coachId)) : coachId;
      const remark = window.addCoachAttendanceRemark({
        coachId: coachId,
        coachName: coachName,
        missedDate: date,
        addedDate: today,
        statuses: [...new Set(records.map(r => r.status))].join(', '),
        studentsCount: records.length,
        note: 'Backdated attendance request',
        status: 'pending',
        records: records
      });
      toast('Attendance request submitted for admin approval', 'success');
      if (typeof renderCoachAttendanceMarking === 'function') renderCoachAttendanceMarking();
      return;
    }

    // Save directly for today/future
    // Always update local storage cache immediately
    try {
      const storedAtt = JSON.parse(localStorage.getItem('ck_attendance_records') || '[]');
      records.forEach(rec => {
        const idx = storedAtt.findIndex(a => String(a.studentId || a.student_id) === String(rec.studentId || rec.student_id) && a.date === rec.date);
        if (idx !== -1) storedAtt[idx] = { ...storedAtt[idx], ...rec };
        else storedAtt.unshift(rec);
      });
      localStorage.setItem('ck_attendance_records', JSON.stringify(storedAtt));
    } catch (e) {}

    // Optimistically update in-memory attendance list
    if (!window.allAttendance) window.allAttendance = [];
    records.forEach((rec) => {
      const idx = window.allAttendance.findIndex(
        (a) => String(a.studentId || a.student_id) === String(rec.studentId || rec.student_id) && a.date === rec.date
      );
      if (idx !== -1) {
        window.allAttendance[idx] = { ...window.allAttendance[idx], ...rec };
      } else {
        window.allAttendance.unshift(rec);
      }
    });

    try {
      let saved = false;
      const res = await apiCall('/api/attendance', {
        method: 'POST',
        body: JSON.stringify(records),
      });
      if (res && res.ok) {
        saved = true;
      } else if (window.supabaseClient) {
        const { error: sbErr } = await window.supabaseClient
          .from('attendance')
          .insert(records);
        if (!sbErr) {
          saved = true;
        } else {
          console.warn('[Attendance] Supabase insert failed:', sbErr.message);
        }
      }

      if (saved) {
        toast('Attendance saved for ' + records.length + ' students!', 'success');
      } else {
        toast('Attendance saved on this device only — server sync failed. Please check your connection and re-save.', 'warning');
      }

      if (typeof window.loadAllData === 'function') {
        window.loadAllData(true);
      }

      if ((window.currentStudent || window.studentId) && typeof window.renderChildAttendance === 'function') {
        window.renderChildAttendance();
      }

      renderCoachAttendanceMarking();
      setTimeout(renderCoachDashboard, 100);
    } catch (e) {
      console.warn('[Attendance] API call failed, trying Supabase direct:', e);
      if (window.supabaseClient) {
        try {
          const { error: sbErr } = await window.supabaseClient
            .from('attendance')
            .insert(records);
          if (!sbErr) {
            toast('Attendance saved for ' + records.length + ' students!', 'success');
            if (typeof window.loadAllData === 'function') window.loadAllData(true);
            renderCoachAttendanceMarking();
            return;
          } else {
            console.warn('[Attendance] Supabase insert failed:', sbErr.message);
          }
        } catch (sbEx) {
          console.warn('[Attendance] Supabase exception:', sbEx);
        }
      }
      toast('Attendance saved on this device only — server sync failed. Please check your connection and re-save.', 'warning');
      renderCoachAttendanceMarking();
    }
  };

  window.addCoachAttendanceRemark = function(remark) {
    if (!remark) return;
    const remarks = window.getCoachAttendanceRemarks();
    const newRemark = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      ...remark,
      timestamp: new Date().toISOString()
    };
    remarks.push(newRemark);
    try {
      localStorage.setItem('ck_coach_attendance_remarks', JSON.stringify(remarks));
    } catch (e) {}
    return newRemark;
  };

  window.getCoachAttendanceRemarks = function() {
    try {
      return JSON.parse(localStorage.getItem('ck_coach_attendance_remarks') || '[]');
    } catch (e) {
      return [];
    }
  };

  window.clearCoachAttendanceRemarks = function() {
    try {
      localStorage.removeItem('ck_coach_attendance_remarks');
    } catch (e) {}
  };

  window.approveCoachAttendanceRemark = async function(id) {
    const remarks = window.getCoachAttendanceRemarks();
    const remark = remarks.find(r => r.id === id);
    if (!remark) {
      toast('Remark not found', 'error');
      return;
    }
    if (remark.status === 'approved') {
      toast('This attendance has already been approved', 'warning');
      return;
    }
    const records = remark.records || [];
    if (!records.length) {
      toast('No attendance records found in this remark', 'error');
      return;
    }

    try {
      let saved = false;

      if (remark.homeworkPayload && typeof window.saveHomeworkAssignment === 'function') {
        const hwPayload = remark.homeworkPayload;
        try {
          await window.saveHomeworkAssignment({
            title: hwPayload.title,
            description: hwPayload.description,
            batchId: hwPayload.batchId,
            studentId: null,
            coachId: hwPayload.coachId || null,
            dueDate: hwPayload.dueDate,
            targetType: hwPayload.targetType || 'batch',
            files: [],
            requireFiles: hwPayload.requireFiles || false,
            suppressUi: true,
            presentStudentIds: hwPayload.presentStudentIds || []
          });
        } catch (hwErr) {
          console.warn('[Approval] Homework save failed:', hwErr);
        }
      }

      const res = await apiCall('/api/attendance', {
        method: 'POST',
        body: JSON.stringify(records),
      });
      if (res && res.ok) {
        saved = true;
      } else if (window.supabaseClient) {
        const { error: sbErr } = await window.supabaseClient
          .from('attendance')
          .insert(records);
        if (!sbErr) {
          saved = true;
        } else {
          console.warn('[Attendance] Supabase insert failed:', sbErr.message);
        }
      }

      if (saved) {
        remark.status = 'approved';
        remark.approvedAt = new Date().toISOString();
        try {
          localStorage.setItem('ck_coach_attendance_remarks', JSON.stringify(remarks));
        } catch (e) {}

        if (!window.allAttendance) window.allAttendance = [];
        records.forEach((rec) => {
          const idx = window.allAttendance.findIndex(
            (a) => String(a.studentId || a.student_id) === String(rec.studentId || rec.student_id) && a.date === rec.date
          );
          if (idx !== -1) {
            window.allAttendance[idx] = { ...window.allAttendance[idx], ...rec };
          } else {
            window.allAttendance.unshift(rec);
          }
        });

        toast('Attendance approved and saved for ' + records.length + ' students!', 'success');
        if (typeof window.loadAllData === 'function') window.loadAllData(true);
        if (typeof window.renderAdminCoachAttendanceRemarks === 'function') window.renderAdminCoachAttendanceRemarks();
        if (typeof window.renderCoachAttendanceMarking === 'function') window.renderCoachAttendanceMarking();
      } else {
        toast('Failed to approve attendance. Please try again.', 'error');
      }
    } catch (e) {
      console.warn('[Attendance] Approval failed:', e);
      toast('Failed to approve attendance', 'error');
    }
  };

  window.dismissCoachAttendanceRemark = function(id) {
    if (!id) return;
    const remarks = window.getCoachAttendanceRemarks();
    const remark = remarks.find(r => r.id === id);
    if (remark) {
      remark.status = 'dismissed';
      remark.dismissedAt = new Date().toISOString();
      try {
        localStorage.setItem('ck_coach_attendance_remarks', JSON.stringify(remarks));
      } catch (e) {}
    }
    if (window.renderAdminCoachAttendanceRemarks) window.renderAdminCoachAttendanceRemarks();
    toast('Remark dismissed', 'info');
  };

  window.markAllCoachPresent = function () {
    const rows = document.querySelectorAll('#coach-att-marking-body tr');
    rows.forEach((row) => {
      const select = row.querySelector('.att-status');
      if (select) select.value = 'present';
    });
    updateCoachAttStats();
  };

  window.markAllCoachAbsent = function () {
    const rows = document.querySelectorAll('#coach-att-marking-body tr');
    rows.forEach((row) => {
      const select = row.querySelector('.att-status');
      if (select) select.value = 'absent';
    });
    updateCoachAttStats();
  };

  window.clearAllCoachAttendance = function () {
    if (!window.confirm('Clear all attendance for today? This will delete all attendance records for this date.')) return;

    const today = new Date().toISOString().split('T')[0];
    const dateEl = document.getElementById('coach-att-date');
    const date = dateEl ? (dateEl.value || today) : today;

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }

    // Get all student IDs from the table
    const rows = document.querySelectorAll('#coach-att-marking-body tr');
    const studentIds = [];
    rows.forEach((row) => {
      const select = row.querySelector('.att-status');
      if (select && select.dataset.sid) {
        studentIds.push(select.dataset.sid);
      }
    });

    if (studentIds.length === 0) {
      if (window.toast) window.toast('No students to clear', 'info');
      return;
    }

    // Delete attendance records from local state
    const myStudentIds = new Set(studentIds);
    window.allAttendance = (window.allAttendance || []).filter(a => {
      const isMyStudent = myStudentIds.has(String(a.studentId || a.student_id));
      const isMyDate = a.date === date;
      return !(isMyStudent && isMyDate);
    });

    // Update local storage
    try {
      localStorage.setItem('ck_attendance_records', JSON.stringify(window.allAttendance || []));
    } catch (_) {}

    // Clear UI fields
    rows.forEach((row) => {
      const select = row.querySelector('.att-status');
      if (select) select.value = '';
      const cw = row.querySelector('.att-cw');
      if (cw) cw.value = '';
      const hw = row.querySelector('.att-hw');
      if (hw) hw.value = '';
      const notes = row.querySelector('.att-notes');
      if (notes) notes.value = '';
    });

    updateCoachAttStats();

    // Delete from database
    const deletePromises = studentIds.map(studentId => {
      return window.apiCall(`/api/attendance?student_id=${encodeURIComponent(studentId)}&date=${encodeURIComponent(date)}`, { method: 'DELETE', silent: true })
        .catch(async () => {
          if (window.supabaseClient) {
            await window.supabaseClient.from('attendance')
              .delete()
              .eq('student_id', studentId)
              .eq('date', date)
              .catch(() => {});
          }
        });
    });

    Promise.all(deletePromises).then(() => {
      if (window.toast) window.toast('All attendance cleared and saved', 'success');
    }).catch(() => {
      if (window.toast) window.toast('Attendance cleared locally, but failed to sync with server', 'warning');
    });
  };

  window.openCoachHomeworkModal = function () {
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }
    if (typeof openHomeworkAssignmentModal === 'function') {
      openHomeworkAssignmentModal('all', '');
    }
  };

  window.openCoachEventModal = function () {
    if (typeof openEventModal === 'function') {
      openEventModal();
    }
  };

  window.renderCoachHomework = function (query) {
    const q = query || '';
    if (window.coachHomeworkTab === 'assignments') {
      switchCoachHomeworkTab('assignments');
      renderCoachAssignments(1);
    } else {
      switchCoachHomeworkTab('submissions');
      renderCoachSubmissions(q, 1);
    }
  };

  window.coachHomeworkTab = 'assignments';
  window.coachAssignPage = 1;
  window.coachSubPage = 1;
  window.coachAssignPageSize = 8;
  window.coachSubPageSize = 8;

  window.switchCoachHomeworkTab = function (tab) {
    window.coachHomeworkTab = tab;
    const assignTab = document.getElementById('coach-hw-assign');
    const subTab = document.getElementById('coach-hw-submissions');
    const assignBtn = document.getElementById('btn-coach-hw-assign');
    const subBtn = document.getElementById('btn-coach-hw-sub');
    if (!assignTab || !subTab || !assignBtn || !subBtn) return;

    if (tab === 'assignments') {
      assignTab.style.display = 'block';
      subTab.style.display = 'none';
      assignBtn.classList.add('active');
      subBtn.classList.remove('active');
      renderCoachAssignments(1);
    } else {
      assignTab.style.display = 'none';
      subTab.style.display = 'block';
      assignBtn.classList.remove('active');
      subBtn.classList.add('active');
      const q = document.getElementById('coach-hw-search')?.value || '';
      renderCoachSubmissions(q, 1);
    }
  };

  window.renderCoachAssignments = function (page) {
    const tbody = document.getElementById('coach-assignments-tbody');
    const pagination = document.getElementById('coach-assign-pagination');
    if (!tbody) return;

    page = Number(page) || 1;
    window.coachAssignPage = page;

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">Coach ID not found.</td></tr>';
      if (pagination) pagination.innerHTML = '';
      return;
    }

    const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach(s.coach_id, coachId));
    const myStudentIds = myStudents.map(s => String(s.id));
    const myBatchIds = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, coachId)).map(b => String(b.id));

    const assignments = (window.allHomework || [])
      .filter(h => {
        if (h.target_type === 'student') return myStudentIds.includes(String(h.student_id));
        if (h.target_type === 'batch') return myBatchIds.includes(String(h.batch_id));
        return true;
      })
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

    const grouped = new Map();
    assignments.forEach(h => {
      const key = [
        h.title || '',
        h.description || '',
        h.due_date || '',
        h.target_type || '',
        h.coach_id || '',
        h.status || 'active'
      ].join('|');
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(h);
    });

    const deduped = Array.from(grouped.entries()).map(([key, items]) => {
      const first = items[0];
      const targetNames = new Set();
      items.forEach(h => {
        if (h.target_type === 'student') {
          const s = myStudents.find(st => String(st.id) === String(h.student_id));
          if (s) targetNames.add(window.getStudentName ? window.getStudentName(s) : s.name);
        } else if (h.target_type === 'batch') {
          const b = (window.allBatches || []).find(batch => String(batch.id) === String(h.batch_id));
          if (b) targetNames.add(b.name || 'Batch');
        } else if (h.target_type === 'all') {
          targetNames.add('All Students');
        }
      });
      return {
        ...first,
        _targets: Array.from(targetNames).sort((a, b) => (a || '').localeCompare(b || '')),
        _count: items.length
      };
    }).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

    const totalPages = Math.max(1, Math.ceil(deduped.length / window.coachAssignPageSize));
    const start = (page - 1) * window.coachAssignPageSize;
    const pageItems = deduped.slice(start, start + window.coachAssignPageSize);

    if (deduped.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">No assignments found.</td></tr>';
    } else if (pageItems.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">No assignments on this page.</td></tr>';
    } else {
      tbody.innerHTML = pageItems.map(h => {
        const target = h._targets.length > 0 ? h._targets.join(', ') : '—';
        const due = h.due_date ? new Date(h.due_date).toLocaleDateString() : 'No due date';
        const status = h.status ? h.status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Active';
        const statusClass = h.status === 'completed' ? 'badge badge-success' : h.status === 'archived' ? 'badge badge-grey' : 'badge badge-warning';
        const canArchive = h.status !== 'archived';
        const canDone = h.status !== 'completed';
        const canDelete = h.status !== 'archived';
        return `<tr>
          <td style="font-weight:500; color:var(--ivory); max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${window.escapeHtml ? window.escapeHtml(h.title || '') : (h.title || '')}">${window.escapeHtml ? window.escapeHtml(h.title || '') : (h.title || '')}${h._count > 1 ? ` <span style="font-size:10px;color:var(--ivory-dim);">(${h._count} students)</span>` : ''}</td>
          <td style="font-size:12px; color:var(--ivory-dim);">${window.escapeHtml ? window.escapeHtml(target) : target}</td>
          <td style="font-size:12px; color:var(--ivory-dim);">${due}</td>
          <td><span class="${statusClass}">${status}</span></td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-outline-primary btn-sm" onclick="window.editHomeworkAssignment('${h.id}')" title="Edit">✏️ Edit</button>
            ${canDone ? `<button class="btn btn-outline-grey btn-sm" onclick="window.updateHomeworkStatus('${h.id}', 'completed')">✔ Done</button>` : ''}
            ${canArchive ? `<button class="btn btn-outline-grey btn-sm" onclick="window.updateHomeworkStatus('${h.id}', 'archived')">🗑 Archive</button>` : ''}
            ${canDelete ? `<button class="btn btn-outline-danger btn-sm" onclick="deleteCoachHomeworkAssignment('${h.id}')">Delete</button>` : ''}
          </td>
        </tr>`;
      }).join('');
    }

    if (pagination) {
      let html = `<span style="font-size:12px; color:var(--ivory-dim);">Page ${page} / ${totalPages}</span>`;
      html += `<button class="btn btn-outline-grey btn-sm" ${page <= 1 ? 'disabled' : ''} onclick="renderCoachAssignments(${page - 1})">Prev</button>`;
      html += `<button class="btn btn-outline-grey btn-sm" ${page >= totalPages ? 'disabled' : ''} onclick="renderCoachAssignments(${page + 1})">Next</button>`;
      pagination.innerHTML = html;
    }
  };

  window.renderCoachSubmissions = function (query, page) {
    const tbody = document.getElementById('coach-submissions-tbody');
    const pagination = document.getElementById('coach-sub-pagination');
    const countEl = document.getElementById('coach-sub-count');
    if (!tbody) return;

    page = Number(page) || 1;
    window.coachSubPage = page;
    const q = (query || '').trim().toLowerCase();

    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">Coach ID not found.</td></tr>';
      if (pagination) pagination.innerHTML = '';
      if (countEl) countEl.textContent = '';
      return;
    }

    const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach(s.coach_id, coachId));
    const myStudentIds = myStudents.map(s => String(s.id));
    const submissions = Array.isArray(window.homeworkSubmissionCache) ? window.homeworkSubmissionCache : [];
    let filtered = submissions
      .filter(s => myStudentIds.includes(String(s.student_id)))
      .sort((a, b) => new Date(b.submitted_at || b.created_at) - new Date(a.submitted_at || a.created_at));

    if (q) {
      submissions = submissions.filter(s => {
        const student = myStudents.find(x => String(x.id) === String(s.student_id));
        const studentName = student ? (window.getStudentName ? window.getStudentName(student) : student.name) : '';
        const assignment = (window.allHomework || []).find(h => String(h.id) === String(s.assignment_id));
        const title = assignment ? assignment.title : '';
        const textMatch = (s.submission_text || '').toLowerCase().includes(q);
        const urlMatch = (s.submission_url || '').toLowerCase().includes(q);
        const fileMatch = (Array.isArray(s.file_urls) ? s.file_urls.join(' ') : '').toLowerCase().includes(q);
        const studentMatch = studentName.toLowerCase().includes(q);
        const titleMatch = title.toLowerCase().includes(q);
        const statusMatch = (s.status || '').toLowerCase().includes(q);
        return textMatch || urlMatch || fileMatch || studentMatch || titleMatch || statusMatch;
      });
    }

    const statusFilter = document.getElementById('coach-hw-sub-status')?.value || '';
    if (statusFilter) {
      submissions = submissions.filter(s => (s.status || '').toLowerCase() === statusFilter.toLowerCase());
    }

    const totalPages = Math.max(1, Math.ceil(submissions.length / window.coachSubPageSize));
    const start = (page - 1) * window.coachSubPageSize;
    const pageItems = submissions.slice(start, start + window.coachSubPageSize);

    if (submissions.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">No matching submissions found.</td></tr>';
    } else if (pageItems.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="coach-loading-cell">No submissions on this page.</td></tr>';
    } else {
      tbody.innerHTML = pageItems.map(s => {
        const assignment = (window.allHomework || []).find(h => String(h.id) === String(s.assignment_id));
        const student = myStudents.find(x => String(x.id) === String(s.student_id));
        const studentName = student ? (window.getStudentName ? window.getStudentName(student) : student.name) : "Unknown";
        const title = assignment ? assignment.title : "Untitled Assignment";
        const submittedDate = s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : "Today";
        const status = s.status || 'submitted';
        const statusClass = status === 'approved' ? 'badge badge-success' : status === 'needs_revision' ? 'badge badge-danger' : status === 'closed' ? 'badge badge-grey' : 'badge badge-warning';
        return `<tr>
          <td style="color:var(--ivory); max-width:180px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${window.escapeHtml ? window.escapeHtml(studentName) : studentName}">${window.escapeHtml ? window.escapeHtml(studentName) : studentName}</td>
          <td style="font-size:12px; max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${window.escapeHtml ? window.escapeHtml(title) : title}">${window.escapeHtml ? window.escapeHtml(title) : title}</td>
          <td style="font-size:11px; color:var(--ivory-dim); white-space:nowrap;">${submittedDate}</td>
          <td><span class="${statusClass}">${status.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span></td>
          <td style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-outline-grey btn-sm" onclick="window.reviewHomeworkSubmission('${s.id}', 'approved')">✔ Approve</button>
            <button class="btn btn-outline-grey btn-sm" onclick="window.reviewHomeworkSubmission('${s.id}', 'needs_revision')">✎ Revision</button>
            <button class="btn btn-outline-grey btn-sm" onclick="window.reviewHomeworkSubmission('${s.id}', 'closed')">✕ Close</button>
          </td>
        </tr>`;
      }).join('');
    }

    if (countEl) countEl.textContent = submissions.length ? `Showing ${submissions.length} submission(s)` : '';
    if (pagination) {
      let html = `<span style="font-size:12px; color:var(--ivory-dim);">Page ${page} / ${totalPages}</span>`;
      html += `<button class="btn btn-outline-grey btn-sm" ${page <= 1 ? 'disabled' : ''} onclick="renderCoachSubmissions(document.getElementById('coach-hw-search')?.value || '', ${page - 1}); document.getElementById('coach-hw-sub-status')?.value && (document.getElementById('coach-hw-sub-status').value = '${statusFilter}');">Prev</button>`;
      html += `<button class="btn btn-outline-grey btn-sm" ${page >= totalPages ? 'disabled' : ''} onclick="renderCoachSubmissions(document.getElementById('coach-hw-search')?.value || '', ${page + 1}); document.getElementById('coach-hw-sub-status')?.value && (document.getElementById('coach-hw-sub-status').value = '${statusFilter}');">Next</button>`;
      pagination.innerHTML = html;
    }
  };

  window.deleteCoachHomeworkAssignment = async function (id) {
    if (!window.confirm('Delete this assignment? This cannot be undone.')) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }
    const assignment = (window.allHomework || []).find(h => String(h.id) === String(id));
    if (!assignment) {
      toast('Assignment not found', 'error');
      return;
    }
    const myBatchIds = (window.allBatches || []).filter(b => window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId)).map(b => String(b.id));
    const myStudentIds = (window.allStudents || []).filter(s => window.ckSameCoach ? window.ckSameCoach(s.coach_id, coachId) : String(s.coach_id) === String(coachId)).map(s => String(s.id));
    const isOwner = assignment.target_type === 'all'
      || (assignment.created_by && window.ckSameCoach ? window.ckSameCoach(assignment.created_by, coachId) : String(assignment.created_by) === String(coachId))
      || (assignment.coach_id && window.ckSameCoach ? window.ckSameCoach(assignment.coach_id, coachId) : String(assignment.coach_id) === String(coachId))
      || (assignment.target_type === 'batch' && myBatchIds.includes(String(assignment.batch_id)))
      || (assignment.target_type === 'student' && myStudentIds.includes(String(assignment.student_id)));
    if (!isOwner) {
      toast('You can only delete your own assignments.', 'error');
      return;
    }

    let deleted = false;
    try {
      const res = await apiCall(`/api/homework?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (res && res.ok) {
        deleted = true;
      }
    } catch (apiErr) {
      console.warn('[Coach Homework] apiCall delete error:', apiErr);
    }

    // Direct Supabase fallback
    if (!deleted && window.supabaseClient && typeof window.supabaseClient.from === 'function') {
      try {
        const { error } = await window.supabaseClient.from('homework_assignments').delete().eq('id', id);
        if (!error) deleted = true;
      } catch (sbErr) {
        console.warn('[Coach Homework] Direct Supabase delete error:', sbErr);
      }
    }

    if (!deleted) {
      toast('Delete failed. Please try again.', 'error');
      return;
    }

    toast('Assignment deleted', 'success');
    window.allHomework = (window.allHomework || []).filter(h => String(h.id) !== String(id));
    try {
      const stored = JSON.parse(localStorage.getItem('ck_homework_assignments') || '[]');
      const filtered = stored.filter(h => String(h.id) !== String(id));
      localStorage.setItem('ck_homework_assignments', JSON.stringify(filtered));
    } catch (e) {}

    if (window.loadHomeworkData) await window.loadHomeworkData(true).catch(() => {});
    renderCoachAssignments(window.coachAssignPage || 1);
    if (typeof window.refreshHomeworkViews === 'function') window.refreshHomeworkViews();
  };

if (typeof window.setPage === 'function') {
  const origSetPage = window.setPage;
  window.setPage = function(p, btn) {
    origSetPage(p, btn);
    if (p === 'coach-dash' || p === 'coach-students' || p === 'coach-batches' || p === 'coach-schedule' || p === 'coach-events' || p === 'coach-attendance' || p === 'coach-homework' || p === 'coach-studypgn') {
      setTimeout(renderCoachDashboard, 100);
    }
  };
} else {
  window.setPage = function(p, btn) {
    if (p === 'coach-dash' || p === 'coach-students' || p === 'coach-batches' || p === 'coach-schedule' || p === 'coach-events' || p === 'coach-attendance' || p === 'coach-homework' || p === 'coach-studypgn') {
      setTimeout(renderCoachDashboard, 100);
    }
  };
}

  // ── Coach Batch CRUD ──────────────────────────────────────────────────────
  window.openCoachCreateBatchModal = function (id = null) {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }

    $('eb-id').value = id || '';

    const coachSel = $('eb-coach');
    if (coachSel) {
      const coachName = (window.allCoaches || []).find(c => String(c.id) === String(coachId))?.name || 'Me';
      coachSel.innerHTML = `<option value="${coachId}">${window.escapeHtml ? window.escapeHtml(coachName) : coachName}</option>`;
      coachSel.style.display = 'none';
    }

    const editingBatch = id ? (window.allBatches || []).find((x) => String(x.id) === String(id)) : null;
    const myStudentIds = new Set((window.allStudents || [])
      .filter(s => window.ckSameCoach(s.coach_id, coachId))
      .map(s => String(s.id)));

    const otherAssignedIds = new Set(
      (window.allBatches || [])
        .filter((b) => !editingBatch || String(b.id) !== String(editingBatch.id))
        .flatMap((b) => (Array.isArray(b.student_ids) ? b.student_ids.map(String) : []))
        .filter((sid) => sid)
    );

    const candidateStudents = (window.allStudents || [])
      .filter((s) => {
        if (s.status === 'archived') return false;
        if (!myStudentIds.has(String(s.id))) return false;
        if (!editingBatch) return !otherAssignedIds.has(String(s.id));
        return true;
      })
      .sort((a, b) => (window.getStudentName ? window.getStudentName(a) : a.name).localeCompare(window.getStudentName ? window.getStudentName(b) : b.name));

    let existingStudentIds = [];
    if (editingBatch) {
      $('eb-name').value = editingBatch.name || '';
      $('eb-level').value = editingBatch.level || 'Beginner';
      $('eb-status').value = editingBatch.status || 'active';
      const daysContainer = $('eb-days');
      if (daysContainer) {
        const selectedDays = String(editingBatch.days || '')
          .split(/[&,]+/)
          .map((d) => d.trim())
          .filter(Boolean);
        daysContainer.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.checked = selectedDays.includes(cb.value);
        });
      }
      const timeSlot = editingBatch.time_slot || '';
      const timeMatch = timeSlot.match(/(.+?)\s*-\s*(.+)/);
      const setTimeDisplay = (prefix, str) => {
        const m = str.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
        if (!m) return;
        const h = parseInt(m[1], 10);
        const mins = m[2];
        const ap = m[3].toUpperCase();
        const h12 = h % 12 || 12;
        const display = document.getElementById(prefix + '-display');
        if (display) display.textContent = h12 + ':' + mins + ' ' + ap;
        const hInput = document.getElementById(prefix + '-hour');
        if (hInput) hInput.value = String(h12);
        const mInput = document.getElementById(prefix + '-minute');
        if (mInput) mInput.value = mins;
        const aInput = document.getElementById(prefix + '-ampm');
        if (aInput) aInput.value = ap;
      };
      if (timeMatch) {
        setTimeDisplay('eb-from', timeMatch[1]);
        setTimeDisplay('eb-to', timeMatch[2]);
      } else {
        ['eb-from', 'eb-to'].forEach(prefix => {
          const display = document.getElementById(prefix + '-display');
          if (display) display.textContent = '';
          const hInput = document.getElementById(prefix + '-hour');
          if (hInput) hInput.value = '';
          const mInput = document.getElementById(prefix + '-minute');
          if (mInput) mInput.value = '';
          const aInput = document.getElementById(prefix + '-ampm');
          if (aInput) aInput.value = '';
        });
      }
      $('eb-notes').value = editingBatch.notes || '';
      if ($('eb-chessable')) $('eb-chessable').value = editingBatch.meet_link || '';
      $('eb-modal-title').textContent = 'Edit Batch';
      existingStudentIds = Array.isArray(editingBatch.student_ids) ? editingBatch.student_ids.map(String) : [];
    } else {
      $('eb-name').value = '';
      $('eb-level').value = 'Beginner';
      $('eb-status').value = 'active';
      const daysContainer = $('eb-days');
      if (daysContainer) {
        daysContainer.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
          cb.checked = false;
        });
      }
      const setDefault = (prefix, h, m, ap) => {
        const display = document.getElementById(prefix + '-display');
        if (display) display.textContent = h + ':' + m + ' ' + ap;
        const hInput = document.getElementById(prefix + '-hour');
        if (hInput) hInput.value = h;
        const mInput = document.getElementById(prefix + '-minute');
        if (mInput) mInput.value = m;
        const aInput = document.getElementById(prefix + '-ampm');
        if (aInput) aInput.value = ap;
      };
      setDefault('eb-from', '5', '00', 'PM');
      setDefault('eb-to', '6', '00', 'PM');
      $('eb-notes').value = '';
      if ($('eb-chessable')) $('eb-chessable').value = '';
      $('eb-modal-title').textContent = 'Create New Batch';
    }

    const stList = $('eb-student-list');
    stList.innerHTML = candidateStudents
      .map((s) => {
        const isChecked = existingStudentIds.includes(String(s.id)) ? 'checked' : '';
        const displayName = window.getStudentName ? window.getStudentName(s) : s.name;
        return `
          <label style="display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid rgba(255,255,255,0.05);cursor:pointer">
            <input type="checkbox" class="batch-st-cb" value="${s.id}" ${isChecked} onchange="window.updateBatchStudentCount()">
            <span>${window.escapeHtml ? window.escapeHtml(displayName) : displayName} <span style="opacity:0.5;font-size:10px">(${s.level || 'Beginner'})</span></span>
          </label>
        `;
      })
      .join('');

    window.updateBatchStudentCount();
    openModal('edit-batch-modal');
  };

  window.deleteCoachBatch = async function (id) {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }
    const batch = (window.allBatches || []).find((b) => String(b.id) === String(id));
    if (!batch || !window.ckSameCoach(batch.coach_id, coachId)) {
      toast('Access denied: You can only delete your own batches.', 'error');
      return;
    }
    if (!confirm(`Delete batch "${batch.name || 'this batch'}"? This cannot be undone.`)) return;

    try {
      let saved = false;
      const res = await window.apiCall(`/api/batches?id=${id}`, { method: 'DELETE' });
      if (res && res.ok) {
        saved = true;
      } else if (window.supabaseClient) {
        const { error: sbErr } = await window.supabaseClient
          .from('batches')
          .delete()
          .eq('id', id);
        if (!sbErr) saved = true;
      }

    if (saved) {
      toast('Batch deleted', 'success');
      window.allBatches = (window.allBatches || []).filter((b) => String(b.id) !== String(id));
      if (typeof window.loadAllData === 'function') window.loadAllData(true);
      window.renderCoachBatches();
      window.renderCoachDashboard();
    } else {
      toast('Delete failed', 'error');
    }
  } catch (e) {
    toast('Error: ' + (e.message || 'connection error'), 'error');
  }
  };

  window.openCoachBatchSchedulePopup = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) {
      toast('Coach ID not found', 'error');
      return;
    }

    const myBatches = (window.allBatches || []).filter(b => (window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId)) && b.status !== 'archived');
    const myStudents = (window.allStudents || []).filter(s => window.ckSameCoach ? window.ckSameCoach(s.coach_id, coachId) : String(s.coach_id) === String(coachId));
    const coachObj = (window.allCoaches || []).find((c) => String(c.id) === String(coachId));
    const coachName = coachObj ? (window.getCoachName ? window.getCoachName(coachObj) : (coachObj.name || 'Coach')) : 'Coach';

    const container = document.getElementById('batch-schedule-container');
    if (!container) return;

    if (!myBatches.length) {
      container.innerHTML = '<div style="padding:24px; text-align:center; color:var(--ivory-dim);">No batches found. Create a batch to see its schedule here.</div>';
      openModal('coach-batch-schedule-modal');
      return;
    }

    const DAYS_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

    container.innerHTML = myBatches.map(b => {
      const daysStr = (b.days || b.schedule || '').toLowerCase();
      const timeStr = b.time_slot || (b.schedule && b.schedule.includes('|') ? b.schedule.split('|')[1].trim() : 'TBD');
      
      const bStudentIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      const enrolledStudents = myStudents.filter(st => bStudentIds.includes(String(st.id)) || (st.batch_id && String(st.batch_id) === String(b.id)) || (st.batch && String(st.batch) === String(b.name)));

      const scheduleDays = DAYS_ORDER.filter(dayName => {
        const dLow = dayName.toLowerCase();
        return daysStr.includes(dLow) || daysStr.includes(dLow.slice(0, 3));
      });

      const calLink = window.generateGoogleCalendarLink ? window.generateGoogleCalendarLink({
        title: b.name + ' - Chess Class',
        days: scheduleDays.join(', '),
        timeStr: timeStr,
        coachName: coachName,
        meetLink: b.meet_link || '',
        description: `Batch: ${b.name}\nCoach: ${coachName}\nTime: ${timeStr}\nStudents: ${enrolledStudents.map(s => window.getStudentName ? window.getStudentName(s) : s.name).join(', ')}`
      }) : '';

      return `
        <div style="background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:14px; box-shadow:0 4px 16px rgba(0,0,0,0.2);">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
            <div>
              <div style="font-size:18px; font-weight:800; color:var(--gold); margin-bottom:4px;">${window.escapeHtml ? window.escapeHtml(b.name) : b.name}</div>
              <div style="font-size:12px; color:var(--ivory-dim);">Coach: ${window.escapeHtml ? window.escapeHtml(coachName) : coachName}</div>
            </div>
            <span style="background:rgba(218,163,62,0.15); color:var(--gold); font-size:11px; font-weight:700; padding:3px 10px; border-radius:20px;">
              ${b.level || 'Batch'}
            </span>
          </div>
          
          <div style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
            ${scheduleDays.map(day => `
              <div style="background:var(--bg2); border:1px solid rgba(255,255,255,0.06); border-radius:10px; padding:10px 12px; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;">
                <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
                  <span style="font-weight:700; color:var(--ivory); font-size:13px; text-transform:uppercase; letter-spacing:0.5px; white-space:nowrap;">${day.slice(0, 3)}</span>
                  <span style="background:rgba(59,130,246,0.15); color:#60a5fa; font-size:11px; font-weight:700; padding:2px 8px; border-radius:4px; font-family:var(--font-mono); white-space:nowrap;">
                    ⏰ ${window.escapeHtml ? window.escapeHtml(timeStr) : timeStr}
                  </span>
                </div>
                <a href="${b.meet_link || 'https://meet.google.com/new'}" target="_blank" class="btn btn-gold btn-sm" style="font-size:11px; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:5px 10px;">
                  📹 Join Class
                </a>
              </div>
            `).join('')}
          </div>

          <div style="display:flex; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
            ${calLink ? `<a href="${calLink}" target="_blank" class="btn btn-outline btn-sm" style="font-size:12px; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; gap:4px; padding:6px 12px;">📅 Google Calendar</a>` : ''}
          </div>

          <div style="font-size:12px; color:var(--ivory-dim); margin-bottom:10px;">
            <strong style="color:var(--ivory);">${enrolledStudents.length} Student${enrolledStudents.length === 1 ? '' : 's'}:</strong>
            ${enrolledStudents.length ? enrolledStudents.map(s => `<span style="display:inline-block; background:rgba(255,255,255,0.04); padding:2px 8px; border-radius:4px; margin:2px 2px 0 0; font-size:11px;">👤 ${window.escapeHtml ? window.escapeHtml(window.getStudentName ? window.getStudentName(s) : (s.name || 'Student')) : (s.name || 'Student')}</span>`).join('') : '<span style="font-style:italic;">No students assigned yet</span>'}
          </div>

          <div style="display:flex; gap:8px; border-top:1px solid rgba(255,255,255,0.06); padding-top:10px;">
            <button class="btn btn-outline btn-sm" onclick="window.openCoachCreateBatchModal('${b.id}'); closeModals();" style="font-size:12px; flex:1;">✏️ Edit</button>
            <button class="btn btn-outline-danger btn-sm" onclick="window.deleteCoachBatch('${b.id}'); closeModals();" style="font-size:12px; flex:1;">🗑️ Delete</button>
          </div>
        </div>
      `;
    }).join('');

    openModal('coach-batch-schedule-modal');
  };

  // ── Coach Study Lab Renderer ──────────────────────────────────────────────
  window.renderCoachStudyLab = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) return;

    const repertoireKey = 'ck_coach_repertoire_' + coachId;
    let repertoire = [];
    try {
      repertoire = JSON.parse(localStorage.getItem(repertoireKey) || '[]');
    } catch (e) {}

    const container = document.getElementById('coach-studypgn-subview-custom');
    if (!container) return;

    const fenInput = document.getElementById('custom-fen-input');
    const saveBtn = document.getElementById('btn-save-coach-repertoire');
    const listContainer = document.getElementById('coach-repertoire-list');

    if (saveBtn) {
      saveBtn.onclick = () => {
        const fen = fenInput ? fenInput.value : '';
        if (!fen) {
          toast('Please set up a position on the board first', 'warning');
          return;
        }
        const title = prompt('Enter a title for this repertoire position:');
        if (!title) return;
        repertoire.push({ id: Date.now().toString(), title: title, fen: fen, coach_id: coachId });
        try {
          localStorage.setItem(repertoireKey, JSON.stringify(repertoire));
        } catch (e) {}
        toast('Position saved to Coach Repertoire!', 'success');
        window.renderCoachStudyLab();
      };
    }

    if (listContainer) {
      listContainer.innerHTML = repertoire.length === 0
        ? '<div style="color:var(--ivory-dim); font-size:12px;">No saved repertoire positions yet.</div>'
        : repertoire.map((r, idx) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border-bottom:1px solid var(--border);">
            <div>
              <div style="font-weight:600; color:var(--ivory); font-size:13px;">${window.escapeHtml ? window.escapeHtml(r.title) : r.title}</div>
              <div style="font-size:11px; color:var(--ivory-dim); font-family:monospace;">${window.escapeHtml ? window.escapeHtml(r.fen) : r.fen}</div>
            </div>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-outline btn-sm" onclick="window.StudyPGN.loadFenToCustomBoard('${r.fen.replace(/'/g, "\\'")}')">Load</button>
              <button class="btn btn-outline-danger btn-sm" onclick="window.deleteCoachRepertoireItem('${r.id}')">Delete</button>
            </div>
          </div>
        `).join('');
    }
  };

  window.deleteCoachRepertoireItem = function (itemId) {
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) return;
    const repertoireKey = 'ck_coach_repertoire_' + coachId;
    let repertoire = [];
    try {
      repertoire = JSON.parse(localStorage.getItem(repertoireKey) || '[]');
    } catch (e) {}
    repertoire = repertoire.filter(r => String(r.id) !== String(itemId));
    try {
      localStorage.setItem(repertoireKey, JSON.stringify(repertoire));
    } catch (e) {}
    toast('Repertoire item deleted', 'info');
    window.renderCoachStudyLab();
  };

  // ── Navigation hook ────────────────────────────────────────────────────────
if (typeof window.setPage === 'function') {
  const origSetPage = window.setPage;
  window.setPage = function(p, btn) {
    origSetPage(p, btn);
    if (p === 'coach-dash' || p === 'coach-students' || p === 'coach-batches' || p === 'coach-schedule' || p === 'coach-events' || p === 'coach-attendance' || p === 'coach-homework' || p === 'coach-studypgn') {
      setTimeout(renderCoachDashboard, 100);
    }
  };
} else {
  window.setPage = function(p, btn) {
    if (p === 'coach-dash' || p === 'coach-students' || p === 'coach-batches' || p === 'coach-schedule' || p === 'coach-events' || p === 'coach-attendance' || p === 'coach-homework' || p === 'coach-studypgn') {
      setTimeout(renderCoachDashboard, 100);
    }
  };
}


// ============================================================================
// COACH SESSIONS & DATA SHEET MODAL (Google Sheet Tracker)
// ============================================================================

window.openCoachDataSheetModal = function(coachId, batchId, studentId) {
  const cId = coachId || window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
  
  // Remove any existing modal
  const old = document.getElementById('coach-datasheet-modal');
  if (old) old.remove();

  const coaches = window.allCoaches || [];
  const batches = (window.allBatches || []).filter(b => !cId || window.ckSameCoach(b.coach_id, cId));
  const students = (window.allStudents || []).filter(s => !cId || window.ckSameCoach(s.coach_id, cId));

  const modalHtml = `
    <div class="modal active" id="coach-datasheet-modal" style="z-index:9999;display:flex;align-items:center;justify-content:center;position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.8);padding:16px;">
      <div class="modal-card" style="max-width:1100px;width:100%;max-height:92vh;display:flex;flex-direction:column;background:var(--bg2);border:1px solid var(--border);border-radius:14px;padding:24px;position:relative;box-shadow:0 10px 40px rgba(0,0,0,0.5);">
        
        <!-- Header & Close -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;border-bottom:1px solid var(--border);padding-bottom:12px;">
          <div>
            <h2 style="margin:0;color:var(--gold);font-family:var(--font-head);font-size:22px;display:flex;align-items:center;gap:8px;">
              <span>📊</span> Coach Attendance &amp; Lesson Data Sheet
            </h2>
            <p style="margin:4px 0 0 0;color:var(--ivory-dim);font-size:12px;">Comprehensive multi-batch attendance and curriculum tracking sheet</p>
          </div>
          <button onclick="document.getElementById('coach-datasheet-modal').remove()" style="background:none;border:none;color:var(--ivory);font-size:24px;cursor:pointer;">✕</button>
        </div>

        <!-- Filter Controls Bar -->
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:16px;background:var(--bg3);padding:10px 14px;border-radius:8px;border:1px solid var(--border);">
          <div style="display:flex;align-items:center;gap:6px;">
            <label style="font-size:12px;color:var(--ivory-dim);margin:0;">Coach:</label>
            <select id="cd-coach-select" style="background:var(--bg2);color:var(--ivory);border:1px solid var(--border);border-radius:6px;padding:5px 10px;font-size:12px;" onchange="window.filterCoachDataSheet()">
              <option value="">All Coaches</option>
              ${coaches.map(c => `<option value="${c.id}" ${String(c.id) === String(cId) ? 'selected' : ''}>${window.escapeHtml ? window.escapeHtml(c.name) : c.name}</option>`).join('')}
            </select>
          </div>

          <div style="display:flex;align-items:center;gap:6px;">
            <label style="font-size:12px;color:var(--ivory-dim);margin:0;">Student:</label>
            <select id="cd-student-select" style="background:var(--bg2);color:var(--ivory);border:1px solid var(--border);border-radius:6px;padding:5px 10px;font-size:12px;" onchange="window.filterCoachDataSheet()">
              <option value="">All Students</option>
              ${students.map(st => `<option value="${st.id}" ${String(st.id) === String(studentId) ? 'selected' : ''}>${window.escapeHtml ? window.escapeHtml(window.getStudentName ? window.getStudentName(st) : st.name) : st.name}</option>`).join('')}
            </select>
          </div>

          <div style="margin-left:auto;display:flex;gap:8px;align-items:center;">
            <a href="https://docs.google.com/spreadsheets/d/1Z2IUrgRZ89omzS_Jpl72aMQYur_kt9wFkyYnd58UTUM/edit?usp=sharing" target="_blank" class="btn btn-sm" style="background:#ffffff; color:#0f172a; text-decoration:none; font-weight:700; border-radius:6px; font-size:11px; padding:5px 12px; display:inline-flex; align-items:center; gap:4px;">
              📊 Live Google Sheet ↗
            </a>
            <button class="btn btn-outline btn-sm" onclick="window.exportDataSheetCSV()">📥 Export CSV</button>
            <button class="btn btn-gold btn-sm" onclick="window.print()">🖨️ Print</button>
          </div>
        </div>

        <!-- Sheet Container (Scrollable) -->
        <div id="coach-datasheet-content" style="flex:1;overflow-y:auto;min-height:350px;">
          <!-- Rendered by window.filterCoachDataSheet -->
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', modalHtml);
  window.filterCoachDataSheet();
};

window.filterCoachDataSheet = function() {
  const coachId = document.getElementById('cd-coach-select')?.value;
  const studentId = document.getElementById('cd-student-select')?.value;
  const container = document.getElementById('coach-datasheet-content');
  if (!container) return;

  if (studentId) {
    window.renderSessionSheet(studentId, container);
  } else {
    // Show all students for this coach
    const students = (window.allStudents || []).filter(s => !coachId || window.ckSameCoach(s.coach_id, coachId));
    if (students.length === 0) {
      container.innerHTML = '<div style="padding:40px;text-align:center;color:var(--ivory-dim);">No students assigned to this coach.</div>';
      return;
    }
    // Render first student or consolidated list
    window.renderSessionSheet(students[0].id, container);
  }
};

window.exportDataSheetCSV = function(targetStudentId) {
  const studentId = targetStudentId || document.getElementById('cd-student-select')?.value;
  const s = (window.allStudents || []).find(st => String(st.id) === String(studentId)) || window.currentStudent || (window.allStudents || [])[0];
  if (!s) return;

  const attList = (window.allAttendance || []).filter(a => String(a.student_id || a.studentId) === String(s.id));
  const hwList = window.allHomework || [];
  let csv = "DATE,DAY,CLASSWORK / TOPIC,HOMEWORK NOTES,GENERAL NOTES,SESSION COMPLETED,ATTENDEE NAME,TOTAL PRESENT,TIME DURATION\n";

  attList.forEach(rec => {
    const d = new Date(rec.date);
    const dStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    const dayStr = d.toLocaleDateString('en-US', { weekday: 'long' });
    const p = window.parseAttendanceNotes ? window.parseAttendanceNotes(rec.notes || rec.note || '') : { topic: 'Chess Training', cw: 'Chess Training', hw: '', general: '', subject: 'Chess (Core)', duration: 'One Hour' };
    const sName = window.getStudentName ? window.getStudentName(s) : s.name;
    const isPres = (rec.status || '').toLowerCase() === 'present' ? '1/1' : '0/1';
    
    // Check matching homework on date
    const dIso = rec.date ? rec.date.slice(0, 10) : '';
    const hwOnDate = hwList.filter(h => (h.due_date || h.created_at || '').slice(0, 10) === dIso);
    const hwDisplay = p.hw || (hwOnDate.length > 0 ? hwOnDate.map(h => h.title).join('; ') : 'None');

    csv += `"${dStr}","${dayStr}","${p.cw || p.topic}","${hwDisplay}","${p.general || 'Class completed'}","${p.subject}","${sName}","${isPres}","${p.duration}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `chesskidoo_attendance_homework_${(s.name || 'student').toLowerCase().replace(/[^a-z0-9]/g, '_')}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  if (window.toast) window.toast('📊 Sheet exported! Ready to import/upload into Google Sheets.', 'success');
};

  window.openCoachMyAttendanceModal = function () {
    if (window.role !== 'coach' && !window.__adminImpersonatingCoach) return;
    const monthInput = document.getElementById('coach-my-attendance-month');
    if (monthInput && !monthInput.value) {
      const now = new Date();
      monthInput.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    }
    if (typeof openModal === 'function') openModal('coach-my-attendance-modal');
    if (typeof window.renderCoachMyAttendance === 'function') window.renderCoachMyAttendance();
  };

  window.renderCoachMyAttendance = function () {
    const coachId = window.currentCoachId || window.userId || getCurrentCoachIdFromStorage();
    if (!coachId) return;

    const monthInput = document.getElementById('coach-my-attendance-month');
    const labelEl = document.getElementById('coach-my-attendance-month-label');
    const bodyEl = document.getElementById('coach-my-attendance-body');
    if (!bodyEl) return;

    let year, month;
    if (monthInput && monthInput.value) {
      const [y, m] = monthInput.value.split('-').map(Number);
      year = y;
      month = m - 1;
    } else {
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth();
    }

    if (labelEl) {
      labelEl.textContent = new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }

    const myBatches = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, coachId));
    const myStudentIds = new Set();
    myBatches.forEach(b => {
      const rawIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);
      rawIds.forEach(id => myStudentIds.add(String(id)));
    });
    (window.allStudents || []).forEach(s => {
      if (window.ckSameCoach(s.coach_id, coachId)) myStudentIds.add(String(s.id));
    });

    const batchIds = new Set(myBatches.map(b => String(b.id)));
    const allHomework = window.allHomework || [];
    const allAttendance = window.allAttendance || [];

    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = new Date();
    const todayStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');

    const cells = [];
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const dateKey = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
      const dayOfWeek = date.getDay();
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const dayName = dayNames[dayOfWeek];

      const hasClass = myBatches.some(b => {
        const daysStr = String(b.days || b.schedule || '').toLowerCase();
        return daysStr.includes(dayName.toLowerCase()) || daysStr.includes(dayName.slice(0, 3).toLowerCase());
      });

      let status = 'no-class';
      let details = '';

      if (hasClass) {
        const homeworkOnDay = allHomework.filter(h => {
          const assignedDate = (h.created_at || h.due_date || '').slice(0, 10);
          if (assignedDate !== dateKey) return false;
          const targetType = String(h.target_type || '').toLowerCase();
          if (targetType === 'student') return myStudentIds.has(String(h.student_id));
          if (targetType === 'batch') return batchIds.has(String(h.batch_id));
          return false;
        });

        if (homeworkOnDay.length > 0) {
          status = 'present';
          details = homeworkOnDay.map(h => h.title || 'Homework').join(', ');
        } else {
          const attendanceOnDay = allAttendance.filter(a => {
            const aDate = (a.date || '').slice(0, 10);
            if (aDate !== dateKey) return false;
            const sid = String(a.studentId || a.student_id);
            return myStudentIds.has(sid);
          });
          if (attendanceOnDay.length > 0) {
            status = 'absent';
            details = 'Attendance marked, no homework';
          } else {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            if (date >= today) {
              status = 'upcoming';
              details = 'Class scheduled';
            } else {
              status = 'absent';
              details = 'No homework or attendance';
            }
          }
        }
      }

      cells.push({ date, dateKey, day, status, details, isCurrentMonth: true, isToday: dateKey === todayStr });
    }

    const SHORT_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const startDayOfWeek = firstDay.getDay();
    const startOffset = (startDayOfWeek + 6) % 7;

    let html = '<div class="monthly-cal-grid">';
    SHORT_DAYS.forEach(day => {
      html += `<div class="cal-col-header">${day}</div>`;
    });

    for (let i = 0; i < startOffset; i++) {
      html += '<div class="cal-cell other-month"></div>';
    }

    cells.forEach(cell => {
      const cellClass = 'cal-cell' + (cell.isToday ? ' today' : '');
      let statusHtml = '';
      if (cell.status === 'present') {
        statusHtml = '<div style="font-size:10px; color:#22c55e; font-weight:700;">✅ Present</div>';
      } else if (cell.status === 'absent') {
        statusHtml = '<div style="font-size:10px; color:#ef4444; font-weight:700;">❌ Absent</div>';
      } else if (cell.status === 'pending') {
        statusHtml = '<div style="font-size:10px; color:#f59e0b; font-weight:700;">⏳ Pending</div>';
      } else if (cell.status === 'upcoming') {
        statusHtml = '<div style="font-size:10px; color:#3b82f6; font-weight:700;">📅 Upcoming</div>';
      } else {
        statusHtml = '<div class="cal-cell-empty">No class</div>';
      }

      if (cell.details) {
        statusHtml += `<div style="font-size:10px; color:var(--ivory-dim); margin-top:2px; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">${window.escapeHtml ? window.escapeHtml(cell.details) : cell.details}</div>`;
      }

      html += `
        <div class="${cellClass}">
          <div class="cal-date-num">${cell.day}</div>
          ${statusHtml}
        </div>
      `;
    });

    const remainingCells = (7 - ((startOffset + cells.length) % 7)) % 7;
    for (let i = 0; i < remainingCells; i++) {
      html += '<div class="cal-cell other-month"></div>';
    }

    html += '</div>';

    const presentCount = cells.filter(c => c.status === 'present').length;
    const absentCount = cells.filter(c => c.status === 'absent').length;
    const pendingCount = cells.filter(c => c.status === 'pending').length;
    const noClassCount = cells.filter(c => c.status === 'no-class').length;

    html = `
      <div style="margin-bottom:14px; display:flex; gap:10px; flex-wrap:wrap; justify-content:center;">
        <div style="background:rgba(34,197,94,0.1); border:1px solid rgba(34,197,94,0.3); border-radius:8px; padding:8px 14px; text-align:center;">
          <div style="font-size:18px; font-weight:800; color:#22c55e;">${presentCount}</div>
          <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase;">Present</div>
        </div>
        <div style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); border-radius:8px; padding:8px 14px; text-align:center;">
          <div style="font-size:18px; font-weight:800; color:#ef4444;">${absentCount}</div>
          <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase;">Absent</div>
        </div>
        <div style="background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.3); border-radius:8px; padding:8px 14px; text-align:center;">
          <div style="font-size:18px; font-weight:800; color:#f59e0b;">${pendingCount}</div>
          <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase;">Pending</div>
        </div>
        <div style="background:rgba(100,116,139,0.1); border:1px solid rgba(100,116,139,0.3); border-radius:8px; padding:8px 14px; text-align:center;">
          <div style="font-size:18px; font-weight:800; color:#94a3b8;">${noClassCount}</div>
          <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase;">No Class</div>
        </div>
      </div>
    ` + html;

    bodyEl.innerHTML = html;
  };
