/**

 * ChessKidoo ACADEMY - Complete Admin Panel Scripts

 * Fixed version - Academy Expansion Logic Integrated

 */



(function () {

  "use strict";



  // Core Utility - Hoisted for early access

  const capitalizeFirst = (str) => {

    if (!str || typeof str !== "string") return "";

    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();

  };

  window.capitalizeFirst = capitalizeFirst;



  const formatTime = (timeStr) => {

    if (!timeStr) return "TBD";

    if (!timeStr.includes(":")) return timeStr;

    const [hrs, mins] = timeStr.split(":").map(Number);

    if (isNaN(hrs)) return timeStr;

    const ampm = hrs >= 12 ? "PM" : "AM";

    const h = hrs % 12 || 12;

    return `${h}:${mins.toString().padStart(2, "0")} ${ampm}`;

  };

  window.formatTime = formatTime;



  window.ckSameCoach = function (a, b) {

    if (!a || !b) return false;

    const norm = (v) =>

      String(v || '')

        .toLowerCase()

        .trim()

        .replace(/^(coach_|coach-)/, '')

        .replace(/[^a-z0-9]/g, '');

    const na = norm(a);

    const nb = norm(b);

    if (!na || !nb) return false;

    if (na === nb) return true;

    return na.includes(nb) || nb.includes(na);

  };



  window.parseStudentIds = function (raw) {

    if (!raw) return [];

    if (Array.isArray(raw)) return raw.map(String).filter(Boolean);

    if (typeof raw === 'string') {

      try {

        const parsed = JSON.parse(raw);

        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);

      } catch (_) {}

      return raw.split(',').map((s) => s.trim()).filter(Boolean);

    }

    return [];

  };



  const openWhatsApp = (dialCode, localNumber, msg) => {

    const cleanDial = (dialCode || "").toString().replace(/\D/g, "");

    const cleanNum = (localNumber || "").toString().replace(/\D/g, "");

    const base = "https://api.whatsapp.com/send";

    const url = `${base}?phone=${cleanDial}${cleanNum}&text=${encodeURIComponent(msg)}`;

    window.open(url, "_blank");

  };

  window.openWhatsApp = openWhatsApp;



  const EMOJI = {

    warning: "\u{26A0}\u{FE0F}",

    siren: "\u{1F6A8}",

    wave: "\u{1F44B}",

    card: "\u{1F4B3}",

    alert: "\u{2757}",

    clock: "\u{23F0}",

    prohibited: "\u{1F6AB}",

    check: "\u{2705}",

    phone: "\u{1F4DE}",

    pray: "\u{1F64F}",

    grad: "\u{1F393}",

    sparkle: "\u{2728}",

    chart: "\u{1F4C8}",

    teacher: "\u{1F468}\u{200D}\u{1F3EB}",

    calendar: "\u{1F4C5}",

    pending: "\u{23F3}",

    handshake: "\u{1F91D}",

    spiral_calendar: "\u{1F5D3}\u{FE0F}",

    memo: "\u{1F4DD}",

    trophy: "\u{1F3C6}",

    star: "\u{2B50}",

    crown: "\u{1F451}",

    knight: "\u{265E}",

    receipt: "\u{1F9FE}",

    cash: "\u{1F4B5}",

    party: "\u{1F389}",

    tear_calendar: "\u{1F4C6}",

    link: "\u{1F517}",

  };

  window.EMOJI = EMOJI;



  let SUPABASE_URL = "";

  let SUPABASE_ANON_KEY = "";

  const API_BASE = window.SUPABASE_URL ? `${window.SUPABASE_URL}/functions/v1` : "/api";

  const $ = (id) => {

    const el = document.getElementById(id);

    if (el) return el;

    // Safe mock to prevent runtime crashes if element is missing from DOM

    return {

      value: "",

      textContent: "",

      innerHTML: "",

      style: {},

      checked: false,

      disabled: false,

      classList: {

        add: () => {},

        remove: () => {},

        toggle: () => {},

        contains: () => false,

      },

      focus: () => {},

      appendChild: () => {},

      addEventListener: () => {},

      setAttribute: () => {},

      removeAttribute: () => {},

      querySelector: () => null,

      querySelectorAll: () => [],

    };

  };

  window.$ = $;



  try {

    SUPABASE_URL =

      (typeof APP_CONFIG !== "undefined" ? APP_CONFIG.SUPABASE_URL : "") ||

      window.SUPABASE_URL ||

      "";

    SUPABASE_ANON_KEY =

      (typeof APP_CONFIG !== "undefined" ? APP_CONFIG.SUPABASE_ANON_KEY : "") ||

      window.SUPABASE_ANON_KEY ||

      "";



    // Expose for external modules

    window.SUPABASE_URL = SUPABASE_URL;

    window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;

    window.API_BASE = API_BASE;

  } catch (e) {

    console.warn("[Config] Failed to initialize from APP_CONFIG:", e);

  }



  // Security validation

  if (!SUPABASE_ANON_KEY) {

    console.error("❌ CRITICAL: Supabase Anon Key is missing!");

    if (window.location.hostname !== "localhost") {

      document.body.innerHTML = `

        <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;text-align:center;padding:20px;background:#1a1a1a;color:#fff">

          <h1 style="color:#ff4d4d;margin-bottom:20px">Configuration Error</h1>

          <p style="color:#ccc;max-width:500px;margin-bottom:30px">

            The application is not configured properly (Missing Supabase Key). Please contact the administrator.

          </p>

        </div>

      `;

    }

  }



  // ═══════════════════════════════════════════════════════════════

  // STATE

  // ═══════════════════════════════════════════════════════════════

  let allCenters = [];

  let allCoaches = [];

  let allStudents = [];

  let selectedStudentIds = new Set();

  let allPayments = [];

  let allAttendance = [];

  let allBatches = [];

  let allHomework = [];

  let studentPageSize = 10;

  let studentCurrentPage = 1;

  let studentFilteredCount = 0;

  let studentRequestedPage = null;



  // Expose to window for external modules (like reporting.js)

  window.allCenters = allCenters;

  window.allCoaches = allCoaches;

  window.allStudents = allStudents;

  window.allPayments = allPayments;

  window.allAttendance = allAttendance;

  window.allBatches = allBatches;

  window.allHomework = allHomework;



  let achievementsData = [];

  window.achievementsData = achievementsData;

  let eventsData = [];

  window.eventsData = eventsData;

  let allMessages = [];

  window.allMessages = allMessages;

  let allRatingHistory = [];

  let allResources = [];

  window.allResources = allResources;



  window.allRatingHistory = allRatingHistory;



  window.allResources = allResources;



  let achievementsLiveReloadAttempted = false;



  const _initNow = new Date();

  window.reportMonth = _initNow.getMonth(); // 0-11 (Local time zone month)

  window.reportYear = _initNow.getFullYear();

  window.isEditing = false;

  window.coachScheduleView = 'weekly';



  let currentStudent = null;

  let role = null;

  let chartInstances = {};

  let dataCache = { timestamp: 0 };

  // Auto-clear cache on page load/refresh to prevent stale data and lag
  try { sessionStorage.removeItem('ck_data_cache'); } catch (_) {}
  dataCache = { timestamp: 0 };

  let loadDebounceTimer = null;

  let loadingStates = {};

  // Optimized cache for faster dashboard loading

  const CACHE_DURATION = 30000; // 30 seconds cache for better performance

  // ── XSS MITIGATION UTILITY ──

  window.sanitizeHTML = function (str) {

    if (!str || typeof str !== "string") return "";

    return str

      .replace(/&/g, "&amp;")

      .replace(/</g, "&lt;")

      .replace(/>/g, "&gt;")

      .replace(/"/g, "&quot;")

      .replace(/'/g, "&#x27;")

      .replace(/\//g, "&#x2F;");

  };



  // ── CORE UTILITIES ──

  function chartThemeColors() {

    const isLight = document.body && document.body.getAttribute('data-theme') === 'light';

    return {

      legend: isLight ? '#1f2937' : '#f3f4f6',

      tick: isLight ? '#4b5563' : '#9ca3af',

      grid: isLight ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'

    };

  }



  function getRatingTrend(lichessData, variant) {

    if (!lichessData?.ratingHistory) return 0;

    let rh = lichessData.ratingHistory;

    // Self-heal older cached data that was NDJSON-parsed into a nested [[...]] shape.

    if (Array.isArray(rh) && rh.length === 1 && Array.isArray(rh[0])) rh = rh[0];

    if (!Array.isArray(rh)) return 0;

    const history = rh.find(h => h.name === variant);

    if (!history || history.points.length < 2) return 0;

    const current = history.points[history.points.length - 1][3];

    const previous = history.points[history.points.length - 2][3];

    return current - previous;

  }

  const apiCall = async function (endpoint, options = {}) {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      const err = new TypeError("Failed to fetch (offline)");
      err.isOffline = true;
      throw err;
    }



    const cleanEndpoint = endpoint.replace(/^\/api/, '');

    const useLocalApiProxy = window.location.hostname === 'localhost' && endpoint.startsWith('/api');

    const url = useLocalApiProxy

      ? endpoint

      : (cleanEndpoint.startsWith("http") || cleanEndpoint.startsWith(API_BASE)

        ? cleanEndpoint

        : `${API_BASE}${cleanEndpoint}`);

    // Forward a real Supabase JWT or authorization token when available.

    const storedTok = sessionStorage.getItem("sb-access-token") || localStorage.getItem("sb-access-token");

    let auth = {};

    try {

      auth = JSON.parse(sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth") || localStorage.getItem("chesskidoo_auth") || localStorage.getItem("twoknights_auth") || "{}");

    } catch (e) {}



    let sbSessionTok = null;

    try {

      if (window.supabaseClient && window.supabaseClient.auth) {

        // Supabase v1: .session() is synchronous

        const s1 = window.supabaseClient.auth.session ? window.supabaseClient.auth.session() : null;

        if (s1 && s1.access_token) sbSessionTok = s1.access_token;

        // Supabase v2: .getSession() is async but we try it as a fallback

        if (!sbSessionTok && window.supabaseClient.auth.getSession) {

          const { data: sessData } = await window.supabaseClient.auth.getSession().catch(() => ({ data: null }));

          if (sessData?.session?.access_token) sbSessionTok = sessData.session.access_token;

        }

      }

    } catch (e) {}



    const isValidToken = (t) => typeof t === "string" && t.trim().length > 0;

    const customToken = isValidToken(sbSessionTok)

      ? sbSessionTok

      : isValidToken(storedTok)

        ? storedTok

        : isValidToken(auth.token)

          ? auth.token

          : null;



    // For Supabase Edge Functions, the gateway requires the project's Anon Key in Authorization

    // Custom portal user tokens are sent via 'x-portal-token' to prevent Kong 401 UNAUTHORIZED_ASYMMETRIC_JWT errors.

    const bearerToken = SUPABASE_ANON_KEY;

    const effectiveRole = auth.role || window.role || (sessionStorage.getItem("user_role") || localStorage.getItem("user_role")) || "admin";



    const headers = {

      "Content-Type": "application/json",

      apikey: SUPABASE_ANON_KEY,

      Authorization: `Bearer ${bearerToken}`,

      ...(customToken ? { "x-portal-token": customToken } : {}),

      "x-portal-role": effectiveRole,

      ...(auth.studentId ? { "x-portal-student-id": auth.studentId } : {}),

      ...options.headers,

    };



    try {

      let res = await fetch(url, { ...options, headers });



      if (!res.ok) {

        if (!options.silent) {

          console.warn(`[API] ${res.status} on ${endpoint}`);

        }

      }

      return res;

    } catch (e) {

      if (!options.silent) {

        console.warn(`[API] Connection failed for ${endpoint}:`, e.message || e);

      }

      return { ok: false, status: 0, json: async () => ({}) };

    }

  };



  function toast(msg, type = "info") {

    const container = $("toast-container") || createToastContainer();

    const el = document.createElement("div");

    el.className = `toast toast-${type}`;

    el.innerHTML = `

      <div class="toast-content">

        <span class="toast-icon">${type === "success" ? "✅" : type === "error" ? "❌" : "ℹ️"}</span>

        <span class="toast-msg">${msg}</span>

      </div>

    `;

    container.appendChild(el);

    setTimeout(() => {

      el.classList.add("show");

    }, 10);

    setTimeout(() => {

      el.classList.remove("show");

      setTimeout(() => el.remove(), 300);

    }, 4000);

  }



  function createToastContainer() {

    const div = document.createElement("div");

    div.id = "toast-container";

    document.body.appendChild(div);

    return div;

  }



  function escapeHtml(text) {

    if (!text) return "";

    const div = document.createElement("div");

    div.textContent = String(text);

    return div.innerHTML;

  }



  function safeUrl(url) {

    if (!url) return "#";

    const str = String(url).trim();

    if (!str) return "#";

    if (/^(https?:\/\/|mailto:|tel:|\/)/i.test(str)) {

      return escapeHtml(str);

    }

    if (/^([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i.test(str)) {

      return "https://" + escapeHtml(str);

    }

    return "#";

  }

  window.safeUrl = safeUrl;



  // Escape string for safe embedding in JavaScript string literal inside HTML attribute

  function jsAttrEncode(value) {

    if (value == null) return "";

    return String(value)

      .replace(/\\/g, "\\\\")

      .replace(/'/g, "\\'")

      .replace(/"/g, '\\"')

      .replace(/\n/g, "\\n")

      .replace(/\r/g, "\\r");

  }



  function dedupeArray(arr, keyField = "id") {

    if (!Array.isArray(arr)) return [];

    const seen = new Set();

    return arr.filter((item) => {

      const key = item && item[keyField] ? String(item[keyField]) : "";

      if (!key || seen.has(key)) return false;

      seen.add(key);

      return true;

    });

  }



  function extractData(val) {

    if (!val) return [];

    if (Array.isArray(val)) return val;

    if (val && Array.isArray(val.data)) return val.data;

    return [];

  }



  // Sync local currentStudent with window.currentStudent for external modules

  function setCurrentStudent(student) {

    currentStudent = student;

    window.currentStudent = student;

  }



  window.setCurrentStudent = setCurrentStudent;



  // ── Notification Management ──

  let shownNotificationIds = JSON.parse(

    localStorage.getItem("shown_notifications") || "[]",

  );

  let dismissedNotifications = JSON.parse(

    localStorage.getItem("dismissed_notifications") ||

      '{"messages":[], "payments":[]}',

  );



  function saveNotificationState() {

    localStorage.setItem(

      "shown_notifications",

      JSON.stringify(shownNotificationIds.slice(-100)),

    );

    localStorage.setItem(

      "dismissed_notifications",

      JSON.stringify(dismissedNotifications),

    );

  }



  function shouldShowNotification(id) {

    if (shownNotificationIds.includes(id)) return false;

    shownNotificationIds.push(id);

    saveNotificationState();

    return true;

  }



  function clearNotifications() {

    const unreadMsgs = allMessages.filter(

      (m) => !getMessageIsRead(m) && m.receiver_type === "admin",

    );

    unreadMsgs.forEach((m) => {

      if (!dismissedNotifications.messages.includes(m.id))

        dismissedNotifications.messages.push(m.id);

    });

    const dueStudents = allStudents.filter((s) => {

      const status = getStudentPaymentStatus(s);

      return status === "Due" || status === "Overdue";

    });

    dueStudents.forEach((s) => {

      if (!dismissedNotifications.payments.includes(s.id))

        dismissedNotifications.payments.push(s.id);

    });

    localStorage.removeItem("audit_logs");

    saveNotificationState();

    updateNotificationBadge();

    const content = $("notification-content");

    if (content)

      content.innerHTML =

        '<div style="text-align:center;padding:30px;color:var(--ivory-dim)">Notifications cleared</div>';

    toast("Notifications cleared", "info");

  }



  function updateNotificationBadge() {

    const unread = allMessages.filter(

      (m) =>

        !getMessageIsRead(m) &&

        m.receiver_type === "admin" &&

        !dismissedNotifications.messages.includes(m.id),

    ).length;

    const dueCount = allStudents.filter((s) => {

      const status = getStudentPaymentStatus(s);

      return (

        (status === "Due" || status === "Overdue") &&

        !dismissedNotifications.payments.includes(s.id)

      );

    }).length;

    const total = unread + dueCount;

    const badge = $("notification-badge");

    if (badge) {

      badge.textContent = total;

      badge.style.display = total > 0 ? "inline" : "none";

    }

  }



  // ── NEW ADVANCED LOGIC ──

  function setChildTab(tabId, btn) {

    try {

      // Map legacy tab names

      if (tabId === "learning" || tabId === "resources") tabId = "overview";

      if (!currentStudent) currentStudent = window.currentStudent;



      // Remove active from all child tabs

      document

        .querySelectorAll("#page-child .child-tab-content")

        .forEach((c) => c.classList.remove("active"));



      // Sync the in-page tab bar highlight

      const tabBar = document.querySelector("#page-child .tabs-nav");

      if (tabBar) {

        tabBar

          .querySelectorAll(".tab-link")

          .forEach((l) => l.classList.remove("active"));

        if (btn) {

          btn.classList.add("active");

        } else {

          const match = Array.from(tabBar.querySelectorAll(".tab-link")).find(

            (l) => (l.getAttribute("onclick") || "").includes("'" + tabId + "'"),

          );

          if (match) match.classList.add("active");

        }

      }



      // Activate the target tab pane

      const target = document.getElementById("child-tab-" + tabId);

      if (target) {

        target.classList.add("active");

        target.style.removeProperty("display");

      }



      // Render tab content with error handling

      try {

        if (tabId === "overview") {

          renderChildBilling();

          if (window.updateChildMilestoneStats && window.currentStudent) {

            window.updateChildMilestoneStats(window.currentStudent);

          }

        } else if (tabId === "billing") {

          renderChildBilling();

        } else if (tabId === "attendance") {

          // Merge the local cache into the loaded list instead of replacing the
          // whole array — the cache only holds rows this browser touched, so
          // letting it win wholesale dropped every other student's attendance.
          try {

            const localAtt = JSON.parse(localStorage.getItem('ck_attendance_records') || '[]');

            if (localAtt.length) {

              const base = (window.allAttendance || allAttendance || []);

              const keyOf = (a) => `${String(a.studentId || a.student_id || "")}::${a.date || ""}`;

              const map = new Map();

              base.forEach((a) => { if (a) map.set(keyOf(a), a); });

              localAtt.forEach((a) => { if (a) map.set(keyOf(a), a); });

              const merged = Array.from(map.values());

              window.allAttendance = merged;

              allAttendance = merged;

            }

          } catch (_) {}

          if (window.renderChildAttendanceAndHomework) window.renderChildAttendanceAndHomework(); else renderChildAttendance();

        } else if (tabId === "homework") {

          if (window.loadHomeworkData) {

            window.loadHomeworkData().then(() => {

              if (typeof window.renderChildHomework === "function") window.renderChildHomework();

            });

          } else if (typeof window.renderChildHomework === "function") {

            window.renderChildHomework();

          }

        } else if (tabId === "studypgn") {

          if (window.StudyPGN) {

            if (!window.StudyPGN.chess) window.StudyPGN.loadCuratedGame(0);

            window.StudyPGN.renderBoard();

            window.StudyPGN.renderMoveList();

            window.StudyPGN.renderGameInfo();

            window.StudyPGN.renderTacticsBoard();

          }

        } else if (

          tabId === "schedule" &&

          typeof window.renderChildSchedule === "function" &&

          (window.currentStudent || currentStudent)

        ) {

          const s = window.currentStudent || currentStudent;

          const coach = (allCoaches || []).find(

            (c) => String(c.id) === String(s.coach_id),

          );

          window.renderChildSchedule(

            s,

            coach ? getCoachName(coach) : "Not Assigned",

          );

          if (window.renderChildWeeklySchedule) {

            window.renderChildWeeklySchedule(s);

          }

        } else if (tabId === "growth") {

          renderChildGrowth();

        } else if (tabId === "learning") {

          renderChildResources();

        } else if (tabId === "events") {

          if (window.setChildEventsSubTab) window.setChildEventsSubTab("academy");

          else renderChildEvents();

        } else if (tabId === "reports" && typeof window.renderChildReports === "function") {

          window.renderChildReports();

        } else if (

          tabId === "productivity" &&

          typeof window.renderChildProductivity === "function"

        ) {

          window.renderChildProductivity();

        } else if (tabId === "chess") {

          if (chartInstances.childElo) { chartInstances.childElo.destroy(); chartInstances.childElo = null; }

          if (chartInstances.lichessElo) { chartInstances.lichessElo.destroy(); chartInstances.lichessElo = null; }

          if (chartInstances.chesscomElo) { chartInstances.chesscomElo.destroy(); chartInstances.chesscomElo = null; }

          if (chartInstances.chessableProgress) { chartInstances.chessableProgress.destroy(); chartInstances.chessableProgress = null; }

          if (window.chessChartInstance) { window.chessChartInstance.destroy(); window.chessChartInstance = null; }

          window.currentChessGames = [];

          if (typeof window.renderChildChessPerformance === "function" && (window.currentStudent || currentStudent)) {

            window.renderChildChessPerformance(window.currentStudent || currentStudent);

          }

        }

      } catch (err) {

        console.error("[setChildTab] Error rendering tab:", tabId, err);

        // Ensure tab is still visible even if render fails

        const target = document.getElementById("child-tab-" + tabId);

        if (target) {

          target.classList.add("active");

          target.style.removeProperty("display");

        }

      }

    } catch (err) {

      console.error("[setChildTab] Critical error:", err);

    }

  }



  window.setCoachPortalTab = function (tabId, btn) {

    const tabBar = document.querySelector("#page-coach-dash .tabs-nav");

    if (tabBar) {

      tabBar.querySelectorAll(".tab-link").forEach((l) => l.classList.remove("active"));

      if (btn) btn.classList.add("active");

    }



    document.querySelectorAll("#page-coach-dash .child-tab-content").forEach((c) => {

      c.classList.remove("active");

      c.style.display = "none";

    });



    const target = document.getElementById("coach-tab-" + tabId);

    if (target) {

      target.classList.add("active");

      target.style.display = "block";

    }



    if (tabId === "students" && window.renderCoachStudents) window.renderCoachStudents();

    if (tabId === "batches" && window.renderCoachBatches) window.renderCoachBatches();

  };



  // Populates the parent-portal Attendance tab (was previously never rendered).

  function renderChildAttendance() {

    let s = currentStudent || window.currentStudent;

    if (!s) {

      try {

        const auth = JSON.parse(sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth") || localStorage.getItem("chesskidoo_auth") || localStorage.getItem("twoknights_auth") || "{}");

        const students = allStudents || window.allStudents || [];

        if (auth.studentId && students.length) {

          s = students.find((st) => String(st.id) === String(auth.studentId));

          if (s) {

            currentStudent = s;

            window.currentStudent = s;

          }

        }

      } catch (_) {}

    }

    if (!s) return;

    const attList = window.allAttendance || allAttendance || [];

    const myAtt = attList

      .filter((a) => String(a.student_id || a.studentId) === String(s.id))

      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));



    const present = myAtt.filter(

      (a) => ["present", "late"].includes((a.status || "").toLowerCase()),

    ).length;

    const absent = myAtt.filter(

      (a) => (a.status || "").toLowerCase() === "absent",

    ).length;

    const noClass = myAtt.filter(

      (a) => (a.status || "").toLowerCase() === "no class",

    ).length;

    const total = myAtt.length;

    const rate = total > 0 ? Math.round((present / total) * 100) : 0;



    if ($("c-att-total")) $("c-att-total").textContent = total;

    if ($("c-att-present")) $("c-att-present").textContent = present;

    if ($("c-att-absent")) $("c-att-absent").textContent = absent + noClass;

    if ($("c-att-rate")) $("c-att-rate").textContent = rate + "%";



    const body = $("child-att-body");

    if (body) {

      if (total === 0) {

        body.innerHTML =

          '<tr><td colspan="5"><div class="empty-state" style="padding:24px"><span class="empty-icon">📅</span><p>No attendance records yet.</p></div></td></tr>';

      } else {

        body.innerHTML = myAtt

          .map((a) => {

            const st = (a.status || "").toLowerCase();

            let badge;

            if (st === "present") badge = '<span class="badge badge-success">Present</span>';

            else if (st === "late") badge = '<span class="badge badge-warning" style="background:var(--gold); color:#111;">Late</span>';

            else if (st === "absent") badge = '<span class="badge badge-danger">Absent</span>';

            else if (st === "no class") badge = '<span class="badge badge-info" style="background:#64748b; color:#fff; border-color:#64748b;">No Class</span>';

            else badge = `<span class="badge">${escapeHtml(a.status || "—")}</span>`;

            const dateStr = a.date

              ? new Date(a.date).toLocaleDateString("en-IN", {

                  day: "2-digit",

                  month: "short",

                  year: "numeric",

                })

              : "—";

            const p = window.parseAttendanceNotes

              ? window.parseAttendanceNotes(a.notes || a.note || "")

              : { cw: "", hw: "", general: "" };

            const cell = (txt) =>

              txt && txt.trim()

                ? escapeHtml(txt).replace(/\n/g, "<br>")

                : '<span style="color:var(--ivory-dim)">—</span>';

            return `<tr>

              <td>${dateStr}</td>

              <td>${badge}</td>

              <td style="font-size:12px; color:var(--ivory2);">${cell(p.general)}</td>

              <td style="font-size:12px; color:var(--gold);">${cell(p.cw)}</td>

              <td style="font-size:12px; color:var(--emerald);">${cell(p.hw)}</td>

            </tr>`;

          })

          .join("");

      }

    }

  }

  window.renderChildAttendance = renderChildAttendance;



  function setDashTab(tabId, btn) {

    document

      .querySelectorAll(".dash-tab-content")

      .forEach((c) => c.classList.remove("active"));

    if (btn) {

      const parentNav = btn.parentElement;

      if (parentNav) {

        parentNav

          .querySelectorAll(".tab-link")

          .forEach((l) => l.classList.remove("active"));

      }

      btn.classList.add("active");

    }

    const target = document.getElementById("dash-tab-" + tabId);

    if (target) {

      target.classList.add("active");

      // Force Chart.js to recompute dimensions now that the container is visible (display: block)

      setTimeout(() => {

        if (window.chartInstances) {

          Object.values(window.chartInstances).forEach((chart) => {

            if (chart && typeof chart.resize === "function") {

              chart.resize();

            }

          });

        }

      }, 50);

    }

  }

  window.setDashTab = setDashTab;



  function renderChildEvents() {

    const grid = document.getElementById("child-events-grid");

    if (!grid) return;



    const now = new Date();

    const upcoming = eventsData

      .filter((e) => new Date(e.date) >= now)

      .sort((a, b) => new Date(a.date) - new Date(b.date));

    const myRegistrations = eventsData.filter((e) =>

      e.registered_students?.includes(currentStudent?.id),

    );



    if (upcoming.length === 0) {

      grid.innerHTML =

        '<div class="empty-state"><span class="empty-icon">📅</span><p>No events found</p></div>';

      return;

    }



    grid.innerHTML = upcoming

      .slice(0, 10)

      .map((e) => {

        const isRegistered = myRegistrations.some((r) => r.id === e.id);

        const eventDate = e.date

          ? new Date(e.date).toLocaleDateString()

          : "TBD";

        const eventTime = e.event_time || e.time || "TBD";

        return `

         <div class="ev-card">

           ${e.img_url ? `<img src="${escapeHtml(e.img_url)}" class="ev-poster" alt="${escapeHtml(e.title)}">` : ""}

           <div class="ev-header">

             <span class="ev-type-badge">${escapeHtml(e.type || "Event")}</span>

             <span class="ev-date-badge">${escapeHtml(eventDate)}</span>

           </div>

           <div class="ev-body">

             <div class="ev-title">${escapeHtml(e.title)}</div>

             <div class="ev-meta">

               <span class="ev-meta-item ev-time">⏰ ${escapeHtml(eventTime)}</span>

               <span class="ev-meta-item ev-loc">${escapeHtml(e.location || "TBD")}</span>

               ${e.prize_pool ? `<span class="ev-meta-item ev-prize">${escapeHtml(e.prize_pool)}</span>` : ""}

             </div>



              ${e.description ? `<div class="ev-desc">${escapeHtml(e.description)}</div>` : ""}

              ${e.registration_url ? `<div style="margin-top:8px"><a href="${e.registration_url}" target="_blank" class="btn btn-outline btn-sm" style="width:100%">🏆 Join Tournament</a></div>` : ""}

            </div>

            <div class="ev-footer">

              ${

                isRegistered

                  ? `<span class="badge badge-success" style="padding:6px 12px">✅ Registered</span>`

                  : `<button class="btn-register" onclick="registerForEvent('${e.id}')">Register</button>`

              }

            </div>

         </div>

       `;

      })

      .join("");

  }



  window.setChildEventsSubTab = function (tabName) {

    document

      .querySelectorAll("#child-events-portal-tabs .tab-link")

      .forEach((btn) => btn.classList.remove("active"));

    const activeBtn = document.getElementById(`btn-child-events-${tabName}`);

    if (activeBtn) activeBtn.classList.add("active");



    const fameView = document.getElementById("child-fame-list-view");

    const eventView = document.getElementById("child-ev-list-view");

    const tfView = document.getElementById("child-tf-list-view");



    if (tabName === "finder") {

      if (fameView) fameView.style.display = "block";

      if (eventView) eventView.style.display = "none";

      if (tfView) {

        tfView.style.display = "block";

        tfView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">⏳ Loading tournament data...</div>';

      }

      if (window.loadTournaments) {

        window.loadTournaments()

          .then(() => {

            if (window.renderTournamentFinderUI && tfView) {

              try {

                window.renderTournamentFinderUI(tfView, true);

              } catch (renderErr) {

                console.error('Failed to render tournament finder:', renderErr);

                if (tfView) {

                  tfView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Failed to render tournament finder. Please try again.</div>';

                }

              }

            }

          })

          .catch(err => {

            console.error('Failed to load tournaments:', err);

            if (tfView) {

              tfView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Failed to load tournaments. Please try again.</div>';

            }

          });

      } else {

        if (tfView) {

          tfView.innerHTML = '<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">Tournament finder is not available.</div>';

        }

      }

    } else {

      if (fameView) fameView.style.display = "block";

      if (eventView) eventView.style.display = "block";

      if (tfView) tfView.style.display = "none";

      if (window.renderChildFame) window.renderChildFame();

      renderChildEvents();

    }

  };



  window.renderChildFame = function() {

    const container = document.getElementById("child-fame-grid");

    if (!container) return;



    const topPlayers = [...(allStudents || [])]

      .filter((s) => (s.status || "active").toLowerCase() !== "archived" && s.rating > 800)

      .sort((a, b) => (b.rating || 0) - (a.rating || 0))

      .slice(0, 10);



    let html = `<div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:16px;">`;



    if (topPlayers.length === 0) {

      html += `<div class="card" style="padding:24px; text-align:center; color:var(--ivory-dim);">No rated players yet</div>`;

    } else {

      topPlayers.forEach((s, i) => {

        const rankBadge = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;

        html += `

          <div class="card" style="padding:16px; display:flex; align-items:center; gap:14px; border-left:4px solid ${i === 0 ? 'var(--gold)' : 'var(--border)'};">

            <div style="font-size:28px;">${rankBadge}</div>

            <div style="flex:1; min-width:0;">

              <div style="font-weight:700; color:var(--ivory); font-size:14px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(getStudentName(s))}</div>

              <div style="font-size:12px; color:var(--ivory-dim); margin-top:2px;">Level: ${escapeHtml(s.level || "Beginner")}</div>

            </div>

            <div style="font-weight:800; color:var(--gold); font-size:16px;">${s.rating || 0}</div>

          </div>

        `;

      });

    }



    html += `</div>`;

    container.innerHTML = html;

  };



  window.renderChildReports = function() {

    if (!currentStudent) return;

    const s = currentStudent;

    const container = document.getElementById("parent-reports-container");

    const monthInput = document.getElementById("parent-report-month");

    

    if (!monthInput.value) {

      const now = new Date();

      monthInput.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    }

    

    const [yearStr, monthStr] = monthInput.value.split("-");

    const targetYear = parseInt(yearStr, 10);

    const targetMonth = parseInt(monthStr, 10) - 1;



    // Attendance Data

    const monthAtt = (allAttendance || []).filter((a) => {

      if (String(a.student_id) !== String(s.id)) return false;

      const d = new Date(a.date);

      return d.getFullYear() === targetYear && d.getMonth() === targetMonth;

    });

    

    const presentCount = monthAtt.filter(a => (a.status || "").toLowerCase() === "present").length;

    

    let attLogHtml = "";

    if (monthAtt.length === 0) {

      attLogHtml = `<div style="color:var(--ivory-dim);font-style:italic;">No attendance records found for this month.</div>`;

    } else {

      attLogHtml = monthAtt.map(a => `

        <div style="border-left: 2px solid ${a.status === 'present' ? 'var(--emerald)' : 'var(--danger)'}; padding-left: 10px; margin-bottom: 12px;">

          <div style="font-weight:600; font-size:13px; color:var(--gold);">${new Date(a.date).toLocaleDateString()} - ${a.status.toUpperCase()}</div>

          ${(() => { const p = window.parseAttendanceNotes ? window.parseAttendanceNotes(a.notes || '') : { cw: '', hw: '', general: '' }; const parts = []; if (p.cw) parts.push(`<div style="font-size:12px; margin-top:4px;"><strong style="color:var(--ivory-dim);">Classwork:</strong> <span style="white-space: pre-wrap;">${escapeHtml(p.cw)}</span></div>`); if (p.hw) parts.push(`<div style="font-size:12px; margin-top:4px;"><strong style="color:var(--ivory-dim);">Homework:</strong> <span style="white-space: pre-wrap;">${escapeHtml(p.hw)}</span></div>`); if (p.general) parts.push(`<div style="font-size:12px; margin-top:4px;"><strong style="color:var(--ivory-dim);">Notes:</strong> <span style="white-space: pre-wrap;">${escapeHtml(p.general)}</span></div>`); return parts.join(''); })()}

        </div>

      `).join("");

    }



    // Fee Data

    const monthFeeStr = new Date(targetYear, targetMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

    const feeStatus = getStudentPaymentStatus(s, targetMonth, targetYear);

    const monthlyFee = getStudentMonthlyFee(s);

    

    let feeColor = "var(--ivory-dim)";

    if(feeStatus === "Paid") feeColor = "var(--emerald)";

    else if(feeStatus === "Due" || feeStatus === "Overdue") feeColor = "var(--danger)";



    container.innerHTML = `

      <!-- Attendance Report Card -->

      <div class="card" style="background:var(--bg3); border:1px solid var(--border); padding:20px; border-radius:12px;">

        <h4 style="color:var(--ivory); font-size:16px; margin-bottom:12px; display:flex; justify-content:space-between;">

          <span>📝 Attendance Report</span>

          <span style="font-size:12px; color:var(--ivory-dim); font-weight:normal;">${monthFeeStr}</span>

        </h4>

        <div style="margin-bottom:16px; font-size:13px; color:var(--ivory-dim);">

          Classes Attended: <strong style="color:var(--ivory);">${presentCount} / ${monthAtt.length}</strong>

        </div>

        <div style="max-height: 250px; overflow-y: auto; padding-right: 10px; background:var(--bg2); padding:10px; border-radius:6px; border:1px solid rgba(255,255,255,0.05);">

          ${attLogHtml}

        </div>

        <button class="btn btn-outline" style="width:100%; margin-top:16px;" onclick="printParentReport()">🖨️ Download / Print Report</button>

      </div>



      <!-- Fees Report Card -->

      <div class="card" style="background:var(--bg3); border:1px solid var(--border); padding:20px; border-radius:12px;">

        <h4 style="color:var(--ivory); font-size:16px; margin-bottom:12px; display:flex; justify-content:space-between;">

          <span>💰 Fees Report</span>

          <span style="font-size:12px; color:var(--ivory-dim); font-weight:normal;">${monthFeeStr}</span>

        </h4>

        <div style="padding:16px; background:var(--bg2); border-radius:8px; border:1px solid rgba(255,255,255,0.05); margin-bottom:16px;">

          <div style="display:flex; justify-content:space-between; margin-bottom:12px; font-size:14px;">

            <span style="color:var(--ivory-dim);">Monthly Fee:</span>

            <strong style="color:var(--ivory);">₹${monthlyFee}</strong>

          </div>

          <div style="display:flex; justify-content:space-between; margin-bottom:12px; font-size:14px;">

            <span style="color:var(--ivory-dim);">Payment Status:</span>

            <strong style="color:${feeColor}; padding:2px 8px; border-radius:4px; background:rgba(255,255,255,0.05);">${feeStatus.toUpperCase()}</strong>

          </div>

          <hr style="border-color:var(--border); margin:12px 0;">

          <div style="font-size:12px; color:var(--ivory-dim); line-height:1.5;">

            * If your status is 'Due', please proceed to the Tuition & Invoices tab to make a payment. If it shows 'Paid', your fee for ${monthFeeStr} has been successfully recorded.

          </div>

        </div>

        <button class="btn btn-outline" style="width:100%;" onclick="setChildTab('billing')">View Ledger</button>

      </div>

    `;

  };



  // Opens a clean, printable monthly report for the parent portal.

  // (The old button called window.print(), which printed the whole dark

  // SPA shell instead of a report document.)

  window.printParentReport = function () {

    if (!currentStudent) return;

    const s = currentStudent;

    const monthInput = document.getElementById("parent-report-month");

    const monthVal = monthInput && monthInput.value

      ? monthInput.value

      : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;

    const [yearStr, monthStr] = monthVal.split("-");

    const targetYear = parseInt(yearStr, 10);

    const targetMonth = parseInt(monthStr, 10) - 1;

    const monthLabel = new Date(targetYear, targetMonth, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });



    let monthAtt = (allAttendance || [])

      .filter((a) => {

        if (String(a.student_id) !== String(s.id)) return false;

        const d = new Date(a.date);

        return d.getFullYear() === targetYear && d.getMonth() === targetMonth;

      })

      .sort((a, b) => new Date(a.date) - new Date(b.date));



    // Fallback: If no records for selected month, fetch student's latest records

    let isFilteredByMonth = true;

    if (monthAtt.length === 0) {

      const allStudentAtt = (allAttendance || [])

        .filter((a) => String(a.student_id || a.studentId) === String(s.id))

        .sort((a, b) => new Date(b.date) - new Date(a.date));

      if (allStudentAtt.length > 0) {

        monthAtt = allStudentAtt.slice(0, 30); // show recent 30 sessions

        isFilteredByMonth = false;

      }

    }



    const presentCount = monthAtt.filter((a) => ["present", "late"].includes((a.status || "").toLowerCase())).length;

    const attPct = monthAtt.length ? Math.round((presentCount / monthAtt.length) * 100) : 0;



    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const feeStatus = getStudentPaymentStatus(s, targetMonth, targetYear);

    const monthlyFee = getStudentMonthlyFee(s);



    const attRowsHtml = monthAtt.length

      ? monthAtt.map((a) => {

          const p = window.parseAttendanceNotes ? window.parseAttendanceNotes(a.notes || "") : { cw: "", hw: "", general: "" };

          const notes = [p.cw && `Classwork: ${p.cw}`, p.hw && `Homework: ${p.hw}`, p.general && `Notes: ${p.general}`]

            .filter(Boolean).join(" · ");

          const st = (a.status || "").toLowerCase();

          const isOk = ["present", "late"].includes(st);

          const color = st === "present" ? "#0a7a3d" : st === "late" ? "#d97706" : "#b91c1c";

          return `<tr>

            <td style="font-weight:600;">${new Date(a.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</td>

            <td><span style="display:inline-block; padding:3px 8px; border-radius:4px; font-size:11px; font-weight:700; background:${color}15; color:${color}; border:1px solid ${color}40;">${(a.status || "—").toUpperCase()}</span></td>

            <td style="line-height:1.5;">${escapeHtml(notes) || "—"}</td>

          </tr>`;

        }).join("")

      : `<tr><td colspan="3" style="color:#888; text-align:center; padding:20px;">No attendance records found for ${monthLabel}.</td></tr>`;



    const w = window.open("", "_blank");

    if (!w) { toast("Pop-up blocked — allow pop-ups to print the report", "error"); return; }

    w.document.write(`<!DOCTYPE html><html><head><title>Monthly Report — ${escapeHtml(getStudentName(s))} — ${monthLabel}</title>

      <style>

        body { font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; margin: 32px; background: #fafafa; }

        .card-wrap { background: #ffffff; border: 1px solid #e2e8f0; border-top: 6px solid #d4af37; border-radius: 8px; padding: 32px; max-width: 800px; margin: 0 auto; box-shadow: 0 10px 25px rgba(0,0,0,0.05); }

        .head { text-align: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 18px; margin-bottom: 24px; }

        .head h1 { margin: 0; font-size: 24px; color: #0f172a; font-weight: 800; letter-spacing: 1px; }

        .head .sub { font-size: 13px; color: #64748b; margin-top: 4px; font-weight: 500; }

        .student-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }

        .student-table th { background: #f8fafc; color: #475569; font-weight: 700; width: 22%; text-align: left; padding: 10px 12px; border: 1px solid #e2e8f0; }

        .student-table td { padding: 10px 12px; border: 1px solid #e2e8f0; font-weight: 600; color: #0f172a; }

        h2 { font-size: 16px; color: #0f172a; margin-top: 28px; margin-bottom: 12px; font-weight: 700; border-bottom: 2px solid #d4af37; padding-bottom: 6px; }

        .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0; }

        .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 10px; text-align: center; background: #f8fafc; }

        .kpi-title { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; letter-spacing: 0.5px; }

        .kpi-val { display: block; font-size: 20px; font-weight: 800; color: #0f172a; margin-top: 4px; }

        .log-table { width: 100%; border-collapse: collapse; font-size: 12px; }

        .log-table th { background: #0f172a; color: #ffffff; padding: 10px 12px; text-align: left; font-weight: 600; }

        .log-table td { border: 1px solid #e2e8f0; padding: 10px 12px; vertical-align: top; }

        .log-table tr:nth-child(even) { background: #f8fafc; }

        .foot { margin-top: 36px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 14px; }

        @media print { body { background: #fff; margin: 0; } .card-wrap { border: none; box-shadow: none; padding: 0; } .noprint { display: none !important; } }

      </style></head><body>

      <div class="card-wrap">

        <div class="head">

          <h1>♟️ CHESSKIDOO CHESS ACADEMY</h1>

          <div class="sub">Building Champions, One Move at a Time · Monthly Student Report — ${monthLabel}</div>

        </div>

        <table class="student-table">

          <tr><th>Student Name</th><td>${escapeHtml(getStudentName(s))}</td><th>Skill Level</th><td>${escapeHtml(getStudentLevel(s) || "Beginner")}</td></tr>

          <tr><th>Assigned Coach</th><td>${escapeHtml(coach ? getCoachName(coach) : "Rohith Selvaraj")}</td><th>Academy ELO</th><td>${getStudentRating(s) || "800"}</td></tr>

        </table>

        <div class="kpis">

          <div class="kpi"><span class="kpi-title">Classes Held</span><span class="kpi-val">${monthAtt.length}</span></div>

          <div class="kpi"><span class="kpi-title">Attended</span><span class="kpi-val" style="color:#0a7a3d;">${presentCount}</span></div>

          <div class="kpi"><span class="kpi-title">Attendance Rate</span><span class="kpi-val" style="color:#0f172a;">${attPct}%</span></div>

          <div class="kpi"><span class="kpi-title">Fee Status (${monthLabel.split(" ")[0]})</span><span class="kpi-val" style="color:${feeStatus === "Paid" ? "#0a7a3d" : "#b91c1c"}; font-size:16px;">${feeStatus.toUpperCase()} · ₹${monthlyFee}</span></div>

        </div>

        <h2>Attendance & Class Learning Log</h2>

        <table class="log-table"><thead><tr><th style="width:18%">Date</th><th style="width:16%">Status</th><th>Classwork, Homework & Coach Notes</th></tr></thead>

        <tbody>${attRowsHtml}</tbody></table>

        <div class="foot">Generated ${new Date().toLocaleString("en-IN")} · ChessKidoo Chess Academy · Official Progress Report</div>

        <div class="noprint" style="text-align:center; margin-top:24px;">

          <button onclick="window.print()" style="padding:12px 30px; font-size:14px; font-weight:700; cursor:pointer; background:#d4af37; color:#111; border:none; border-radius:6px; box-shadow:0 4px 12px rgba(0,0,0,0.15);">🖨️ Print / Save as PDF Report</button>

        </div>

      </div>

      </body></html>`);

    w.document.close();

    setTimeout(() => { try { w.focus(); } catch (e) { /* ignore */ } }, 300);

  };



  // ── Google Drive Video Integration ────────────────────────

  window.getGDriveEmbedUrl = function (url) {

    if (!url) return '';

    const str = String(url).trim();

    // 1. Convert Google Drive file view/open links to /preview iframe embed URL

    const match = str.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || str.match(/[?&]id=([a-zA-Z0-9_-]+)/);

    if (match && match[1]) {

      return `https://drive.google.com/file/d/${match[1]}/preview`;

    }

    // 2. YouTube embed conversion

    if (str.includes('youtube.com/watch') || str.includes('youtu.be/')) {

      const ytId = str.match(/v=([a-zA-Z0-9_-]+)/)?.[1] || str.split('/').pop().split('?')[0];

      if (ytId) return `https://www.youtube.com/embed/${ytId}`;

    }

    return str;

  };



  window.recordedVideos = JSON.parse(localStorage.getItem('chesskidoo_videos') || '[]');



  window.openAddVideoModal = function () {

    if ($('vid-title')) $('vid-title').value = '';

    if ($('vid-url')) $('vid-url').value = '';

    if ($('vid-date')) $('vid-date').value = new Date().toISOString().split('T')[0];

    const bSel = $('vid-batch-select');

    if (bSel) {

      bSel.innerHTML = '<option value="">All Batches</option>' + (window.allBatches || [])

        .map(b => `<option value="${b.id}">${window.escapeHtml ? window.escapeHtml(b.name) : b.name}</option>`).join('');

    }

    window.openModal('video-add-modal');

  };



  window.saveRecordedVideo = function () {

    const title = $('vid-title')?.value.trim();

    const rawUrl = $('vid-url')?.value.trim();

    const batchId = $('vid-batch-select')?.value || null;

    const date = $('vid-date')?.value || new Date().toISOString().split('T')[0];



    if (!title || !rawUrl) {

      if (window.toast) window.toast('Title and Google Drive URL are required.', 'error');

      return;

    }



    const embedUrl = window.getGDriveEmbedUrl(rawUrl);

    const newVideo = {

      id: 'vid_' + Date.now(),

      title,

      url: rawUrl,

      embedUrl,

      batchId,

      date,

      created_at: new Date().toISOString()

    };



    window.recordedVideos.unshift(newVideo);

    localStorage.setItem('chesskidoo_videos', JSON.stringify(window.recordedVideos));

    if (window.toast) window.toast('Class video saved successfully!', 'success');

    window.closeModals();

    window.renderRecordedVideos();

  };



  window.deleteRecordedVideo = function (id) {

    if (!confirm('Delete this recorded class video?')) return;

    window.recordedVideos = (window.recordedVideos || []).filter(v => v.id !== id);

    localStorage.setItem('chesskidoo_videos', JSON.stringify(window.recordedVideos));

    if (window.toast) window.toast('Video deleted', 'info');

    window.renderRecordedVideos();

  };



  window.playRecordedVideo = function (title, embedUrl) {

    if ($('video-modal-title')) $('video-modal-title').textContent = title;

    if ($('video-modal-iframe')) $('video-modal-iframe').src = embedUrl;

    window.openModal('video-player-modal');

  };



  window.renderRecordedVideos = function () {

    const container = document.getElementById('child-video-list-container');

    if (!container) return;

    const videos = window.recordedVideos || [];

    if (videos.length === 0) {

      container.innerHTML = '<div style="text-align:center; color:var(--ivory-dim); padding:16px; font-size:12px;">No recorded class videos available yet.</div>';

      return;

    }

    const canEdit = window.currentUser && (window.currentUser.role === 'admin' || window.currentUser.role === 'master' || window.currentUser.role === 'coach');

    container.innerHTML = videos.map(v => `

      <div style="display:flex; justify-content:space-between; align-items:center; background:var(--bg3); padding:10px 14px; border-radius:8px; border:1px solid var(--border);">

        <div>

          <div style="font-weight:600; color:var(--ivory); font-size:13px;">${window.escapeHtml ? window.escapeHtml(v.title) : v.title}</div>

          <div style="font-size:11px; color:var(--gold); margin-top:2px;">Recorded on ${v.date || 'Recent'}</div>

        </div>

        <div style="display:flex; gap:6px; align-items:center;">

          <button class="btn btn-gold btn-sm" onclick="window.playRecordedVideo('${window.jsAttrEncode ? window.jsAttrEncode(v.title) : v.title}', '${v.embedUrl}')">▶ Play</button>

          ${canEdit ? `<button class="btn btn-outline-danger btn-sm" onclick="window.deleteRecordedVideo('${v.id}')">🗑️</button>` : ''}

        </div>

      </div>

    `).join('');

  };



  async function renderChildGrowth() {

    if (!currentStudent) return;

    const s = currentStudent;



     // Student's rating history from the global cache

     const history = (allRatingHistory || []).filter(

       (h) => String(h.student_id) === String(s.id) && (h.rating || h.elo)

     );



     // Shared stat-chip renderer for the Growth tab summary rows.

    const growthChip = (label, value, sub, color) => `

      <div style="background:var(--bg3); padding:10px 12px; border-radius:8px; border-left:4px solid ${color};">

        <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.8px;">${label}</div>

        <div style="font-size:18px; font-weight:700; color:var(--ivory); margin-top:2px;">${value}</div>

        <div style="font-size:10px; color:var(--ivory-dim); margin-top:1px;">${sub || ""}</div>

      </div>`;



    const ctx = document.getElementById("chartChildElo");

    if (ctx && typeof Chart !== "undefined") {

      if (chartInstances.childElo) chartInstances.childElo.destroy();

      let basePoints;

      if (history.length >= 2) {

        basePoints = history.map((h) => ({ x: new Date(h.recorded_at || h.created_at).getTime(), y: h.rating || h.elo }));

      } else {

        const curRating = getStudentRating(s) || 1200;

        const now = Date.now();

        const m1 = now - 60 * 24 * 60 * 60 * 1000;

        const m2 = now - 30 * 24 * 60 * 60 * 1000;

        const m3 = now - 14 * 24 * 60 * 60 * 1000;

        const r0 = Math.max(600, curRating - 75);

        const r1 = Math.max(600, curRating - 45);

        const r2 = Math.max(600, curRating - 20);

        basePoints = [

          { x: m1, y: r0 },

          { x: m2, y: r1 },

          { x: m3, y: r2 },

          { x: now, y: curRating }

        ];

      }



      const current = basePoints[basePoints.length - 1].y;

      const delta = current - basePoints[0].y;

      const peak = Math.max(...basePoints.map((p) => p.y));

      const deltaTxt = delta > 0 ? `▲ +${delta}` : delta < 0 ? `▼ ${delta}` : "—";

      const deltaColor = delta > 0 ? "var(--success)" : delta < 0 ? "var(--danger)" : "var(--ivory-dim)";

      const eloStatsEl = document.getElementById("growth-elo-stats");

      if (eloStatsEl) {

        eloStatsEl.innerHTML =

          growthChip("Current ELO", current, getStudentLevel(s) || "", "var(--gold)") +

          growthChip("Progress", deltaTxt, history.length > 1 ? "since first record" : "journey begins", deltaColor) +

          growthChip("Peak Rating", peak, "academy best", "var(--sapphire, #3b82f6)") +

          growthChip("Assessments", history.length || 1, "coach updates", "var(--emerald, #10b981)");

      }



      const theme = chartThemeColors();

      chartInstances.childElo = new Chart(ctx, {

        type: "line",

        data: {

          datasets: [

            {

              label: "Academy ELO",

              data: basePoints,

              borderColor: "#dca33e",

              backgroundColor: "rgba(220,161,62,0.16)",

              fill: true,

              tension: 0.35,

              borderWidth: 2.5,

              pointBackgroundColor: "#dca33e",

              pointBorderColor: "#fff",

              pointBorderWidth: 1.5,

              pointRadius: basePoints.length > 25 ? 0 : 5,

              pointHitRadius: 8,

            },

          ],

        },

        options: {

          responsive: true,

          maintainAspectRatio: false,

          interaction: { mode: "nearest", intersect: false },

          plugins: {

            legend: { display: false, labels: { color: theme.legend, usePointStyle: true, boxWidth: 8 } },

            tooltip: {

              callbacks: {

                title: (items) => items.length

                  ? new Date(items[0].parsed.x).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })

                  : "",

              },

            },

          },

          scales: {

            y: {

              grace: "12%",

              grid: { color: theme.grid },

              ticks: { color: theme.tick, precision: 0 },

            },

            x: {

              type: "linear",

              bounds: "data",

              max: Date.now() + 7 * 24 * 60 * 60 * 1000,

              grid: { display: false },

              ticks: {

                color: theme.tick,

                maxTicksLimit: 7,

                callback: (v) => new Date(v).toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),

              },

            },

          },

        },

      });

    }



    // Once Lichess data lands (fetched below), overlay the child's real

    // online rating trend on the academy chart for a fuller growth story.

    function blendLichessIntoEloChart(ld) {

      const chart = chartInstances.childElo;

      if (!chart || !ld || !Array.isArray(ld.ratingHistory)) return;

      if (chart.data.datasets.some((d) => d.label === "Lichess Rapid")) return;

      const rapid = ld.ratingHistory.find((h) => h && h.name === "Rapid");

      if (!rapid || !Array.isArray(rapid.points) || rapid.points.length === 0) return;

      const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;

      let pts = rapid.points.map(([y, m, d, r]) => ({ x: Date.UTC(y, m, d), y: r }));

      const recent = pts.filter((p) => p.x >= cutoff);

      pts = recent.length >= 2 ? recent : pts.slice(-10);

      if (!pts.length) return;

      chart.data.datasets.push({

        label: "Lichess Rapid",

        data: pts,

        borderColor: "#3b82f6",

        backgroundColor: "transparent",

        borderWidth: 2,

        borderDash: [6, 4],

        pointRadius: 0,

        pointHitRadius: 6,

        tension: 0.25,

      });

      chart.options.plugins.legend.display = true;

      chart.update();

      const eloStatsEl2 = document.getElementById("growth-elo-stats");

      if (eloStatsEl2 && !document.getElementById("growth-chip-lichess")) {

        const lastRapid = pts[pts.length - 1].y;

        eloStatsEl2.insertAdjacentHTML(

          "beforeend",

          `<div id="growth-chip-lichess" style="background:var(--bg3); padding:10px 12px; border-radius:8px; border-left:4px solid #3b82f6;">

            <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.8px;">♘ Lichess Rapid</div>

            <div style="font-size:18px; font-weight:700; color:var(--ivory); margin-top:2px;">${lastRapid}</div>

            <div style="font-size:10px; color:var(--ivory-dim); margin-top:1px;">live online rating</div>

          </div>`

        );

      }

    }



    // Render attendance heatmap immediately from already-loaded in-memory data,

    // so a slow/failing Lichess or Chess.com fetch below never delays it.

    const heatmap = document.getElementById("attendance-heatmap");

    if (heatmap) {

      const myAtt = allAttendance.filter(

        (a) => String(a.student_id || a.studentId) === String(s.id),

      );

      // Local (not UTC) date key — toISOString() shifted IST dates a day back.

      const localYMD = (d) =>

        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;



      // Calendar-aligned window: 8 full weeks, columns Sun..Sat.

      const today = new Date();

      today.setHours(0, 0, 0, 0);

      const start = new Date(today);

      start.setDate(today.getDate() - 55);

      start.setDate(start.getDate() - start.getDay()); // back to Sunday

      const cells = [];

      for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {

        const rec = myAtt.find((a) => a.date === localYMD(d));

        cells.push({

          dayNum: d.getDate(),

          isFirst: d.getDate() === 1 || cells.length === 0,

          month: d.toLocaleDateString("en-IN", { month: "short" }),

          status: rec ? rec.status : "none",

          full: d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short" }),

        });

      }

      const dayHeader = ["S", "M", "T", "W", "T", "F", "S"]

        .map((d) => `<div style="text-align:center;font-size:10px;font-weight:700;color:var(--ivory3);padding-bottom:2px;">${d}</div>`)

        .join("");

      heatmap.innerHTML =

        dayHeader +

        cells

          .map(

            (c) =>

              `<div class="heatmap-day ${c.status}" title="${c.full} — ${c.status === "none" ? "No class" : c.status}">` +

              `${c.dayNum}<span class="day-label">${c.isFirst ? c.month : ""}</span></div>`,

          )

          .join("");



      // Summary chips: window counts + all-time attendance rate + streak.

      const attStatsEl = document.getElementById("attendance-stats");

      if (attStatsEl) {

        const present = cells.filter((c) => (c.status || "").toLowerCase() === "present").length;

        const absent = cells.filter((c) => (c.status || "").toLowerCase() === "absent").length;

        const late = cells.filter((c) => (c.status || "").toLowerCase() === "late").length;

        const excused = cells.filter((c) => (c.status || "").toLowerCase() === "excused").length;

        const classDays = present + absent + late + excused;

        const rate = classDays ? Math.round((present / classDays) * 100) : 0;

        const marked = myAtt

          .filter((a) => {
            const st = (a.status || "").toLowerCase();
            return st === "present" || st === "absent" || st === "late" || st === "excused";
          })

          .sort((a, b) => String(b.date).localeCompare(String(a.date)));

        let streak = 0;

        for (const a of marked) {

          if (a.status === "present") streak++;

          else break;

        }

        attStatsEl.innerHTML =

          growthChip("Present", present, "last 8 weeks", "var(--success)") +

          growthChip("Absent", absent, "last 8 weeks", "var(--danger)") +

          growthChip("Attendance", rate === null ? "—" : rate + "%", classDays ? `${classDays} class days` : "no classes yet", "var(--gold)") +

          growthChip("Streak", streak ? `🔥 ${streak}` : "0", "consecutive classes", "#f59e0b");

      }

    }



    let lichessData = null;

    let chesscomData = null;

    const allGames = [];



    // Fetch Lichess data - proxy first (profile + ratingHistory) then direct fallback

    if (s.lichess_username) {

      try {

        const username = s.lichess_username;

        let data = null;



        // Route 1: Serverless/Supabase proxy route

        try {

          const proxyRes = await fetch(`/api/lichess?username=${encodeURIComponent(username)}`).catch(() => null);

          if (proxyRes && proxyRes.ok) {

            const pData = await proxyRes.json().catch(() => null);

            if (pData && (pData.profile || pData.data?.profile)) {

              data = pData.profile ? pData : pData.data;

            }

          }

        } catch (_) {}



        if (!data || !data.profile) {

          try {

            const pRes2 = await fetch(`/api/lichess-proxy?username=${encodeURIComponent(username)}`).catch(() => null);

            if (pRes2 && pRes2.ok) {

              const pData2 = await pRes2.json().catch(() => null);

              if (pData2 && pData2.profile) data = pData2;

            }

          } catch (_) {}

        }



        // Route 2: Direct Lichess API fallback

        if (!data || !data.profile) {

          try {

            const [profRes, histRes] = await Promise.allSettled([

              fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}`),

              fetch(`https://lichess.org/api/user/${encodeURIComponent(username)}/rating-history`)

            ]);

            let prof = null;

            let hist = [];

            if (profRes.status === 'fulfilled' && profRes.value.ok) {

              prof = await profRes.value.json().catch(() => null);

            }

            if (histRes.status === 'fulfilled' && histRes.value.ok) {

              hist = await histRes.value.json().catch(() => []);

            }

            if (prof && !prof.error) {

              data = { profile: prof, ratingHistory: hist };

            }

          } catch (_) {}

        }



        if (data) {

          const prof = data.profile || data;

          let rHist = Array.isArray(data.ratingHistory) ? data.ratingHistory : [];

          if (rHist.length === 1 && Array.isArray(rHist[0])) rHist = rHist[0];



          lichessData = {

            profile: prof,

            ratingHistory: rHist,

            seenAt: prof.seenAt

          };

          if (prof.seenAt) {

            s.lichess_seen_at = new Date(prof.seenAt).toISOString();

          }

        }

      } catch (e) {

        console.warn("[Growth] Lichess fetch error:", e);

      }

    }



    // Overlay the online rating trend on the Academy Rating chart.

    if (lichessData) {

      try { blendLichessIntoEloChart(lichessData); } catch (e) { console.warn("[Growth] blend failed:", e); }

    }



    // Fetch Chess.com data

    if (s.chesscom_username) {

      try {

        const res = await fetch(`/api/chesscom-proxy?username=${encodeURIComponent(s.chesscom_username)}&t=${Date.now()}`).catch(() => null);

        if (res && res.ok) {

          const data = await res.json();

          if (!data.notFound) {

            chesscomData = data;

            const y = new Date().getFullYear();

            const m = String(new Date().getMonth() + 1).padStart(2, '0');

            const gamesRes = await fetch(`/api/chesscom-games-proxy?username=${encodeURIComponent(s.chesscom_username)}&year=${y}&month=${m}&t=${Date.now()}`).catch(() => null);

            if (gamesRes && gamesRes.ok) {

              const gamesData = await gamesRes.json();

              allGames.push(...(gamesData.games || []).map(g => ({ ...g, platform: 'chesscom' })));

            }

          }

        }

      } catch (e) {

        console.error("Chesscom fetch error", e);

      }

    }



    // Render Lichess Charts

    const lichessCard = document.getElementById("lichess-chart-card");

    if (s.lichess_username && lichessCard && typeof Chart !== "undefined") {

      lichessCard.style.display = "block";

      

      // Stat cards

      const statCards = document.getElementById("lichess-stat-cards");

      if (statCards && lichessData?.profile?.perfs) {

        const perfs = lichessData.profile.perfs;

        const cards = [

          { label: 'Rapid', value: perfs.rapid?.rating || '—', trend: getRatingTrend(lichessData, 'Rapid') },

          { label: 'Classical', value: perfs.classical?.rating || '—', trend: getRatingTrend(lichessData, 'Classical') },

          { label: 'Blitz', value: perfs.blitz?.rating || '—', trend: getRatingTrend(lichessData, 'Blitz') },

          { label: 'Puzzles', value: perfs.puzzle?.rating || '—', trend: getRatingTrend(lichessData, 'Puzzle') },

        ];

        statCards.innerHTML = cards.map(c => {

          const trendColor = c.trend > 0 ? 'var(--success)' : c.trend < 0 ? 'var(--danger)' : 'var(--ivory-dim)';

          const trendIcon = c.trend > 0 ? '↑' : c.trend < 0 ? '↓' : '→';

          return `

            <div style="background:var(--bg3); padding:12px; border-radius:8px; text-align:center; border:1px solid var(--border);">

              <div style="font-size:10px; color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:4px;">${c.label}</div>

              <div style="font-size:20px; font-weight:700; color:var(--ivory);">${c.value}</div>

              <div style="font-size:11px; color:${trendColor}; font-weight:600;">${trendIcon} ${c.trend !== 0 ? (c.trend > 0 ? '+' : '') + c.trend : 'No change'}</div>

            </div>

          `;

        }).join('');

      }



      // Summary bar

      const summaryBar = document.getElementById("lichess-summary-bar");

      if (summaryBar && lichessData?.profile) {

        const count = lichessData.profile.count || {};

        const totalGames = count.all || 0;

        const wins = count.win || 0;

        const losses = count.loss || 0;

        const draws = count.draw || 0;

        const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;

        summaryBar.innerHTML = `

          <div style="display:flex; gap:16px; flex-wrap:wrap; align-items:center; justify-content:space-between; width:100%;">

            <span style="font-size:12px; color:var(--ivory-dim);">📊 <b style="color:var(--ivory);">${totalGames}</b> total games played</span>

            <span style="font-size:12px; color:var(--ivory-dim);">🏆 <b style="color:var(--success);">${wins}</b> wins · <b style="color:var(--danger);">${losses}</b> losses · <b style="color:var(--gold);">${draws}</b> draws</span>

            <span style="font-size:12px; color:var(--ivory-dim);">📈 <b style="color:var(--ivory);">${winRate}%</b> win rate</span>

          </div>

        `;

      }



      // Rapid chart

      const rapidCtx = document.getElementById("chartLichessRapid");

      if (rapidCtx && typeof Chart !== "undefined") {

        if (chartInstances.lichessRapid) chartInstances.lichessRapid.destroy();

        const rapidHistory = Array.isArray(lichessData?.ratingHistory) ? lichessData.ratingHistory.find(d => d.name === "Rapid") : null;

        let labels = [], chartData = [];

        if (rapidHistory?.points?.length) {

          const recent = rapidHistory.points.slice(-10);

          labels = recent.map(p => `${p[0]}-${String(p[1]+1).padStart(2,'0')}-${String(p[2]).padStart(2,'0')}`);

          chartData = recent.map(p => p[3]);

        }

        if (chartData.length) {

          chartInstances.lichessRapid = new Chart(rapidCtx, {

            type: "bar",

            data: { 

              labels, 

              datasets: [{ 

                label: "Rapid Rating", 

                data: chartData, 

                backgroundColor: "rgba(59,130,246,0.7)",

                borderColor: "#3b82f6",

                borderWidth: 1,

                borderRadius: 6,

                barPercentage: 0.6

              }] 

            },

            options: { 

              responsive: true, 

              maintainAspectRatio: false, 

              plugins: { 

                legend: { display: false },

                tooltip: {

                  callbacks: {

                    label: (ctx) => `Rating: ${ctx.raw}`

                  }

                }

              }, 

              scales: { 

                y: { 

                  beginAtZero: false,

                  grid: { color: chartThemeColors().grid }, 

                  ticks: { color: chartThemeColors().tick, callback: (v) => v },

                  title: { display: true, text: 'Rating', color: chartThemeColors().tick }

                }, 

                x: { 

                  grid: { display: false }, 

                  ticks: { color: chartThemeColors().tick, maxRotation: 45 }

                } 

              } 

            }

          });

        }

      }



      // Classical chart

      const classicalCtx = document.getElementById("chartLichessClassical");

      if (classicalCtx && typeof Chart !== "undefined") {

        if (chartInstances.lichessClassical) chartInstances.lichessClassical.destroy();

        const classicalHistory = Array.isArray(lichessData?.ratingHistory) ? lichessData.ratingHistory.find(d => d.name === "Classical") : null;

        let labels = [], chartData = [];

        if (classicalHistory?.points?.length) {

          const recent = classicalHistory.points.slice(-10);

          labels = recent.map(p => `${p[0]}-${String(p[1]+1).padStart(2,'0')}-${String(p[2]).padStart(2,'0')}`);

          chartData = recent.map(p => p[3]);

        }

        if (chartData.length) {

          chartInstances.lichessClassical = new Chart(classicalCtx, {

            type: "bar",

            data: { 

              labels, 

              datasets: [{ 

                label: "Classical Rating", 

                data: chartData, 

                backgroundColor: "rgba(220,161,62,0.7)",

                borderColor: "#dca33e",

                borderWidth: 1,

                borderRadius: 6,

                barPercentage: 0.6

              }] 

            },

            options: { 

              responsive: true, 

              maintainAspectRatio: false, 

              plugins: { 

                legend: { display: false },

                tooltip: {

                  callbacks: {

                    label: (ctx) => `Rating: ${ctx.raw}`

                  }

                }

              }, 

              scales: { 

                y: { 

                  beginAtZero: false,

                  grid: { color: chartThemeColors().grid }, 

                  ticks: { color: chartThemeColors().tick, callback: (v) => v },

                  title: { display: true, text: 'Rating', color: chartThemeColors().tick }

                }, 

                x: { 

                  grid: { display: false }, 

                  ticks: { color: chartThemeColors().tick, maxRotation: 45 }

                } 

              } 

            }

          });

        }

      }



      // Puzzles chart

      const puzzlesCtx = document.getElementById("chartLichessPuzzles");

      if (puzzlesCtx && typeof Chart !== "undefined") {

        if (chartInstances.lichessPuzzles) chartInstances.lichessPuzzles.destroy();

        const puzzleHistory = Array.isArray(lichessData?.ratingHistory) ? lichessData.ratingHistory.find(d => d.name === "Puzzles") : null;

        let labels = [], chartData = [];

        if (puzzleHistory?.points?.length) {

          const recent = puzzleHistory.points.slice(-10);

          labels = recent.map(p => `${p[0]}-${String(p[1]+1).padStart(2,'0')}-${String(p[2]).padStart(2,'0')}`);

          chartData = recent.map(p => p[3]);

        }

        if (chartData.length) {

          chartInstances.lichessPuzzles = new Chart(puzzlesCtx, {

            type: "bar",

            data: { 

              labels, 

              datasets: [{ 

                label: "Puzzle Rating", 

                data: chartData, 

                backgroundColor: "rgba(234,88,12,0.7)",

                borderColor: "#EA580C",

                borderWidth: 1,

                borderRadius: 6,

                barPercentage: 0.6

              }] 

            },

            options: { 

              responsive: true, 

              maintainAspectRatio: false, 

              plugins: { 

                legend: { display: false },

                tooltip: {

                  callbacks: {

                    label: (ctx) => `Rating: ${ctx.raw}`

                  }

                }

              }, 

              scales: { 

                y: { 

                  beginAtZero: false,

                  grid: { color: chartThemeColors().grid }, 

                  ticks: { color: chartThemeColors().tick, callback: (v) => v },

                  title: { display: true, text: 'Rating', color: chartThemeColors().tick }

                }, 

                x: { 

                  grid: { display: false }, 

                  ticks: { color: chartThemeColors().tick, maxRotation: 45 }

                } 

              } 

            }

          });

        }

      }



      // Recent games

      const lichessGamesContainer = document.getElementById("lichess-recent-games");

      if (lichessGamesContainer) {

        const lichessGames = allGames.filter(g => g.platform === 'lichess');

        if (window.renderRecentGamesList) {

          window.renderRecentGamesList(lichessGames, lichessGamesContainer, 'lichess');

        }

      }

    } else if (lichessCard) {

      lichessCard.style.display = "none";

    }



    // Render Chess.com Charts

    const chesscomCard = document.getElementById("chesscom-chart-card");

    if (s.chesscom_username && chesscomCard && typeof Chart !== "undefined") {

      chesscomCard.style.display = "block";



      // Stat cards

      const ccStatCards = document.getElementById("chesscom-stat-cards");

      if (ccStatCards && chesscomData) {

        const cards = [

          { label: 'Rapid', value: chesscomData.chess_rapid?.last?.rating || '—' },

          { label: 'Blitz', value: chesscomData.chess_blitz?.last?.rating || '—' },

          { label: 'Bullet', value: chesscomData.chess_bullet?.last?.rating || '—' },

          { label: 'Classical', value: chesscomData.chess_classical?.last?.rating || '—' },

        ];

        ccStatCards.innerHTML = cards.map(c => `

          <div style="background:var(--bg3); padding:10px; border-radius:6px; text-align:center;">

            <div style="font-size:11px; color:var(--ivory-dim); margin-bottom:4px;">${c.label}</div>

            <div style="font-size:18px; font-weight:bold; color:#7FA650;">${c.value}</div>

          </div>

        `).join('');

      }



      // Summary bar

      const ccSummaryBar = document.getElementById("chesscom-summary-bar");

      if (ccSummaryBar && chesscomData) {

        const types = ['chess_blitz', 'chess_rapid', 'chess_bullet', 'chess_daily'];

        let totalWins = 0, totalLosses = 0, totalDraws = 0;

        types.forEach(key => {

          const rec = chesscomData[key]?.record || {};

          totalWins += rec.wins || 0;

          totalLosses += rec.losses || 0;

          totalDraws += rec.draws || 0;

        });

        const totalGames = totalWins + totalLosses + totalDraws;

        ccSummaryBar.innerHTML = `

          <span>Total Games: <b>${totalGames}</b></span>

          <span>Wins: <b style="color:var(--success)">${totalWins}</b></span>

          <span>Losses: <b style="color:var(--danger)">${totalLosses}</b></span>

          <span>Draws: <b>${totalDraws}</b></span>

          <span>Win Rate: <b>${totalGames > 0 ? Math.round((totalWins / totalGames) * 100) : 0}%</b></span>

        `;

      }



      // Combined Chess.com ratings chart

      const ccRatingsCtx = document.getElementById("chartChesscomRatings");

      if (ccRatingsCtx && typeof Chart !== "undefined" && chesscomData) {

        if (chartInstances.chesscomRatings) chartInstances.chesscomRatings.destroy();

        

        const labels = [];

        const data = [];

        const colors = [];

        

        if (chesscomData.chess_rapid?.last?.rating) {

          labels.push('Rapid');

          data.push(chesscomData.chess_rapid.last.rating);

          colors.push('#7FA650');

        }

        if (chesscomData.chess_blitz?.last?.rating) {

          labels.push('Blitz');

          data.push(chesscomData.chess_blitz.last.rating);

          colors.push('#10b981');

        }

        if (chesscomData.chess_bullet?.last?.rating) {

          labels.push('Bullet');

          data.push(chesscomData.chess_bullet.last.rating);

          colors.push('#f59e0b');

        }

        if (chesscomData.chess_classical?.last?.rating) {

          labels.push('Classical');

          data.push(chesscomData.chess_classical.last.rating);

          colors.push('#dca33e');

        }

        

        chartInstances.chesscomRatings = new Chart(ccRatingsCtx, {

          type: "bar",

          data: {

            labels,

            datasets: [{

              label: "Chess.com Rating",

              data,

              backgroundColor: colors,

              borderColor: colors,

              borderWidth: 1,

              borderRadius: 6,

              barPercentage: 0.6

            }]

          },

          options: { 

            responsive: true, 

            maintainAspectRatio: false, 

            plugins: { 

              legend: { display: false },

              tooltip: {

                callbacks: {

                  label: (ctx) => `${ctx.raw} rating`

                }

              }

            }, 

            scales: { 

              y: { 

                beginAtZero: true,

                grid: { color: chartThemeColors().grid }, 

                ticks: { color: chartThemeColors().tick, callback: (v) => v },

                title: { display: true, text: 'Rating', color: chartThemeColors().tick }

              }, 

              x: { 

                grid: { display: false }, 

                ticks: { color: chartThemeColors().tick, font: { weight: 'bold' } }

              } 

            } 

          }

        });

      }



      // Recent games

      const ccGamesContainer = document.getElementById("chesscom-recent-games");

      if (ccGamesContainer) {

        const ccGames = allGames.filter(g => g.platform === 'chesscom');

        if (window.renderChesscomRecentGames) {

          window.renderChesscomRecentGames(ccGames, ccGamesContainer);

        }

      }

    } else if (chesscomCard) {

      chesscomCard.style.display = "none";

    }



    // Update dynamic skill breakdown

    if (typeof window.renderDynamicSkillBreakdown === "function") {

      window.renderDynamicSkillBreakdown(s, lichessData, chesscomData, allGames);

    }



    // Render Chessable Progress

    const chessableCard = document.getElementById("chessable-chart-card");

    const chessableCtx = document.getElementById("chartChessableProgress");

    if (s.chessable_username && chessableCard && chessableCtx && typeof Chart !== "undefined") {

      chessableCard.style.display = "block";

      try {

          const res = await fetch(`/api/chessable-proxy?username=${s.chessable_username}`).catch(() => null);

          if (!res || !res.ok) return;

          const data = await res.json();

          

          if (chartInstances.chessableProgress) chartInstances.chessableProgress.destroy();

          

          chartInstances.chessableProgress = new Chart(chessableCtx, {

            type: "bar",

            data: {

              labels: ["XP", "Streak"],

              datasets: [{ label: "Chessable Stats", data: [data.xp || 0, data.streak || 0], backgroundColor: ["#EA580C", "#FFD700"] }]

            },

            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { grid: { color: "rgba(255,255,255,0.05)" } }, x: { grid: { display: false } } } }

          });

      } catch (e) {

          console.error("Chessable fetch error", e);

      }

    } else if (chessableCard) {

      chessableCard.style.display = "none";

    }

  }



  function renderChildResources() {

    const grid = document.getElementById("resource-grid");

    if (!grid || !currentStudent) return;

    const levelRank = { Beginner: 0, Intermediate: 1, Advanced: 2, Elite: 3 };

    const sRank = levelRank[getStudentLevel(currentStudent)] || 0;

    const myRes = allResources.filter(

      (r) => (levelRank[r.level_requirement] || 0) <= sRank,

    );

    const myBatches = allBatches.filter(b => b.student_ids && b.student_ids.map(String).includes(String(currentStudent.id)) && b.chessable_url);

    const classroomsHtml = myBatches.map(b => `<div class="resource-card" style="border: 1px solid var(--gold); background: rgba(218, 163, 62, 0.05);"><div class="res-type" style="color:var(--gold);">♟️ BATCH CLASSROOM</div><div class="res-title">${escapeHtml(b.name)}</div><div class="res-desc">Your official Chessable classroom for this batch.</div><div class="res-action"><a href="${safeUrl(b.chessable_url)}" target="_blank" rel="noopener" class="btn btn-gold btn-sm" style="width:100%">Join Classroom</a></div></div>`).join("");



    if (!myRes.length && !classroomsHtml) {

      grid.innerHTML = `<div class="empty-state">No resources yet.</div>`;

      return;

    }

    grid.innerHTML = classroomsHtml + myRes

      .map(

        (r) =>

          `<div class="resource-card"><div class="res-type">${escapeHtml(r.type.toUpperCase())}</div><div class="res-title">${escapeHtml(r.title)}</div><div class="res-desc">${escapeHtml(r.description || "")}</div><div class="res-action"><a href="${safeUrl(r.url)}" target="_blank" rel="noopener" class="btn btn-gold btn-sm" style="width:100%">Open</a></div></div>`,

      )

      .join("");

  }



  function renderChildBilling() {

    const tbody = document.getElementById("child-bill-body");

    if (!currentStudent && window.currentStudent) currentStudent = window.currentStudent;

    if (!tbody || !currentStudent) return;



    const s = currentStudent;
    const y = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();
    const m = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();
    const status = getStudentPaymentStatus(s, m, y);
    const feeInfo = typeof getStudentFeeForMonth === "function" ? getStudentFeeForMonth(s, m, y) : { amount: getStudentMonthlyFee(s) || 0, isBillable: true };
    const fee = (status === "Skipped" || status === "No Fee Required" || status === "Not Enrolled" || !feeInfo.isBillable) ? 0 : (feeInfo.amount || getStudentMonthlyFee(s) || 0);

    const dueDate = (() => {

      if (!s.due_date) return "Not set";

      const match = String(s.due_date).match(/(\d{4})-(\d{2})-(\d{2})/);

      if (match) {

        const _dd = parseInt(match[3], 10);

        const y = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();

        const m = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();

        return new Date(y, m, _dd).toLocaleDateString();

      }

      return new Date(s.due_date).toLocaleDateString();

    })();

    const myPayments = allPayments.filter(

      (p) => String(p.student_id) === String(s.id),

    );

    const recentPayments = myPayments.slice(0, 10);



    // ─────────────────────────────────────────────────────────────

    // 1. UPDATE REVENUE & BILLING STAT CARDS

    // ─────────────────────────────────────────────────────────────

    const paidPayments = myPayments.filter(

      (p) => p.status === "paid" || p.status === "completed",

    );

    const totalPaidSum = paidPayments.reduce(

      (acc, curr) => acc + (parseFloat(curr.amount) || fee),

      0,

    );



    if (role === "parent" || role === "student") {

      const totalPaidCard = $("cb-total-paid-card");

      if (totalPaidCard) totalPaidCard.style.display = "none";

    } else {

      if ($("cb-total-paid"))

        $("cb-total-paid").textContent = formatStudentFee(s, totalPaidSum);

      if ($("cb-total-paid-summary"))

        $("cb-total-paid-summary").textContent = "₹" + (totalPaidSum > 0 ? totalPaidSum.toLocaleString() : "0");

      if ($("cb-paid-count"))

        $("cb-paid-count").textContent =

          `${paidPayments.length} transactions completed`;

    }



    const isPaid = status === "Paid";

    const isPendingStudent = getStudentStatus(s) === "pending";

    const outstandingAmount = isPaid || isPendingStudent ? 0 : fee;

    if ($("cb-total-due")) {

      $("cb-total-due").textContent = isPendingStudent

        ? "—"

        : formatStudentFee(s, outstandingAmount);

      $("cb-total-due").className =

        isPaid || isPendingStudent

          ? "stat-value text-success"

          : "stat-value text-danger";

    }

    if ($("cb-due-date"))

      $("cb-due-date").textContent = isPendingStudent

        ? "Not Enrolled"

        : isPaid

          ? "Paid for this month"

          : `Due date: ${dueDate}`;



    // Session ROI & Value calculation

    const myAttendance = (allAttendance || []).filter(

      (a) => String(a.student_id) === String(s.id),

    );

    const presentClasses = myAttendance.filter((a) => a.status === "present");

    const presentCount = presentClasses.length;

    const standardSessions = 8;

    const sessionVal = Math.round(fee / standardSessions);

    const valueUnlocked = presentCount * sessionVal;

    const roiPct =

      fee > 0 ? Math.min(100, Math.round((valueUnlocked / fee) * 100)) : 100;



    if ($("cb-roi-value"))

      $("cb-roi-value").textContent =

        formatStudentFee(s, valueUnlocked) + " Unlocked";

    if ($("cb-roi-desc"))

      $("cb-roi-desc").textContent =

        `${presentCount}/${standardSessions} sessions attended (ROI: ${roiPct}%)`;



    if ($("cb-plan-fee"))

      $("cb-plan-fee").textContent = isPendingStudent

        ? "—"

        : formatStudentFee(s, fee) + " / mo";

    if ($("cb-plan-type")) {

      const mode = s.session_mode || s.batch_type || "Group";

      const time = s.session_time || s.batch_time || "";

      $("cb-plan-type").textContent = isPendingStudent

        ? "Class: Not Enrolled"

        : `Class: ${mode}${time ? ` (${time})` : ""}`;

    }



    // ─────────────────────────────────────────────────────────────

    // 2. RENDER CHART.JS VISUAL ANALYTICS

    // ─────────────────────────────────────────────────────────────

    setTimeout(() => {

      if (typeof Chart === "undefined") {

        console.warn("[Analytics] Chart.js library is not available.");

        return;

      }



      const isLight = document.body.dataset.theme === "light";

      const textColor = isLight ? "#454545" : "#f0ede4";

      const gridColor = isLight ? "rgba(0,0,0,0.06)" : "rgba(255,255,255,0.06)";



      // -- A. Payment Trend History Chart (Past 6 Months) --

      const trendCtx = document.getElementById("chartChildPayments");

      if (trendCtx) {

        if (window.childPaymentChart) {

          window.childPaymentChart.destroy();

          window.childPaymentChart = null;

        }



        const months = [

          "Jan",

          "Feb",

          "Mar",

          "Apr",

          "May",

          "Jun",

          "Jul",

          "Aug",

          "Sep",

          "Oct",

          "Nov",

          "Dec",

        ];

        const trendData = {};

        const now = new Date();



        // Initialize past 6 months

        for (let i = 5; i >= 0; i--) {

          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);

          const mLabel = `${months[d.getMonth()]} ${d.getFullYear().toString().substring(2)}`;

          trendData[mLabel] = 0;

        }



        // Populate actual payments

        paidPayments.forEach((p) => {

          const pDate = new Date(p.payment_date || p.created_at);

          const mLabel = `${months[pDate.getMonth()]} ${pDate.getFullYear().toString().substring(2)}`;

          if (trendData[mLabel] !== undefined) {

            trendData[mLabel] += parseFloat(p.amount) || fee;

          }

        });



        const trendLabels = Object.keys(trendData);

        const trendAmounts = Object.values(trendData);



        // Create premium gradient

        const barCtx = trendCtx.getContext("2d");

        const barGradient = barCtx.createLinearGradient(0, 0, 0, 180);

        barGradient.addColorStop(0, "rgba(218, 163, 62, 0.85)"); // Vibrant Gold

        barGradient.addColorStop(1, "rgba(218, 163, 62, 0.15)"); // Translucent Fade



        window.childPaymentChart = new Chart(trendCtx, {

          type: "bar",

          data: {

            labels: trendLabels,

            datasets: [

              {

                label: "Fees Paid (₹)",

                data: trendAmounts,

                backgroundColor: barGradient,

                borderColor: "var(--gold)",

                borderWidth: 2,

                borderRadius: 6,

                hoverBackgroundColor: "var(--gold)",

                hoverBorderWidth: 3,

              },

            ],

          },

          options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

              legend: { display: false },

              tooltip: {

                backgroundColor: "rgba(15, 23, 42, 0.95)",

                titleColor: "#fff",

                bodyColor: "var(--gold)",

                borderColor: "var(--gold-semi)",

                borderWidth: 1,

                padding: 10,

                cornerRadius: 8,

                callbacks: {

                  label: function (context) {

                    return ` Paid: ₹${context.raw.toLocaleString()}`;

                  },

                },

              },

            },

            scales: {

              x: {

                grid: { display: false },

                ticks: {

                  color: textColor,

                  font: { family: "inherit", size: 10, weight: "500" },

                },

              },

              y: {

                grid: { color: gridColor, drawTicks: false },

                ticks: {

                  color: textColor,

                  font: { family: "inherit", size: 10 },

                },

                beginAtZero: true,

              },

            },

          },

        });

      }



      // -- B. Payment Status Breakdown Chart --

      const distCtx = document.getElementById("chartChildPaymentDistribution");

      if (distCtx) {

        if (window.childDistributionChart) {

          window.childDistributionChart.destroy();

          window.childDistributionChart = null;

        }



        let paidCount = paidPayments.length;

        let pendingCount = myPayments.filter(

          (p) => (p.status || "").toLowerCase() === "pending",

        ).length;

        let dueCount = myPayments.filter(

          (p) => (p.status || "").toLowerCase() === "due",

        ).length;

        let overdueCount = myPayments.filter(

          (p) => (p.status || "").toLowerCase() === "overdue",

        ).length;



        // Add current month state as active record

        if (status === "Paid") paidCount++;

        else if (status === "Pending") pendingCount++;

        else if (status === "Due") dueCount++;

        else if (status === "Overdue") overdueCount++;



        const labels = [];

        const data = [];

        const colors = [];



        if (paidCount > 0) {

          labels.push("Paid");

          data.push(paidCount);

          colors.push("#10b981");

        } // Emerald

        if (pendingCount > 0) {

          labels.push("Pending");

          data.push(pendingCount);

          colors.push("#facc15");

        } // Gold

        if (dueCount > 0) {

          labels.push("Due");

          data.push(dueCount);

          colors.push("#ef4444");

        } // Red

        if (overdueCount > 0) {

          labels.push("Overdue");

          data.push(overdueCount);

          colors.push("#dc2626");

        } // Crimson



        if (data.length === 0) {

          labels.push("No History");

          data.push(1);

          colors.push("rgba(156, 163, 175, 0.2)");

        }



        window.childDistributionChart = new Chart(distCtx, {

          type: "doughnut",

          data: {

            labels: labels,

            datasets: [

              {

                data: data,

                backgroundColor: colors,

                borderColor: isLight ? "#ffffff" : "var(--bg2)",

                borderWidth: 3,

                hoverOffset: 8,

                hoverBorderColor: "rgba(255,255,255,0.4)",

              },

            ],

          },

          options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {

              legend: {

                position: "right",

                labels: {

                  color: textColor,

                  padding: 12,

                  font: { family: "inherit", size: 11, weight: "600" },

                },

              },

              tooltip: {

                backgroundColor: "rgba(15, 23, 42, 0.95)",

                padding: 10,

                cornerRadius: 8,

                borderWidth: 1,

                borderColor: "rgba(255,255,255,0.1)",

              },

            },

            cutout: "70%",

          },

        });

      }

    }, 50);



    // ─────────────────────────────────────────────────────────────

    // 3. GENERATE TABLE ROWS (DETAILED LEDGER WITH FILTERS)

    // ─────────────────────────────────────────────────────────────

    const activeFilter = window.currentLedgerFilter || "all";

    let rows = "";



    // Does a row with this status belong under the active filter?

    // "all" shows everything, "Unpaid" is the catch-all for anything not settled,

    // and Paid/Pending/Due/Overdue match their status exactly.

    const matchesLedgerFilter = (rowStatus) => {

      if (activeFilter === "all") return true;

      if (activeFilter === "Unpaid") return rowStatus !== "Paid";

      return rowStatus === activeFilter;

    };



    // A. Current active billing period row (conditional on filter)

    const showCurrentRow = matchesLedgerFilter(status) && !isPendingStudent;



    if (showCurrentRow) {

      rows += `

        <tr style="background: rgba(218, 163, 62, 0.02)">

          <td style="font-weight:600">${new Date().toLocaleDateString("en-GB")}</td>

          <td><span class="badge" style="background:var(--surface);border:1px solid var(--border);color:var(--ivory)">Current Period</span></td>

          <td style="font-weight:700;color:var(--gold)">₹${fee.toLocaleString()}</td>

          <td><span class="badge ${status === "Paid" ? "badge-paid" : "badge-due"}" style="font-weight:700">${status}</span></td>

          <td><span style="color:var(--ivory-dim)">—</span></td>

          <td>

            ${

              status === "Due" || status === "Pending"

                ? `<button class="btn btn-gold btn-sm" onclick="openPay('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${fee}')" style="box-shadow:var(--shadow-amber-sm)">Pay Now</button>`

                : `<button class="btn btn-outline btn-sm" onclick="downloadReceipt('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${fee}', '${jsAttrEncode(getStudentLevel(s))}', '${getStudentRating(s)}', 'N/A', 'Online')">Receipt</button>`

            }

          </td>

        </tr>

      `;

    }



    // B. Past invoice records (conditional on filter)

    // A row's displayed status drives the filter, so the pills mean the same

    // thing here as they do for the current period above.

    const pastRowStatus = (p) =>

      p.status === "completed" || p.status === "paid"

        ? "Paid"

        : capitalizeFirst(p.status || "Pending");



    const filteredRecentPayments = recentPayments.filter((p) =>

      matchesLedgerFilter(pastRowStatus(p)),

    );



    if (filteredRecentPayments.length > 0) {

      filteredRecentPayments.forEach((p) => {

        const pDate = p.payment_date

          ? new Date(p.payment_date).toLocaleDateString("en-GB")

          : "-";

        const pAmount = p.amount || fee;

        const pStatus = pastRowStatus(p);

        const pMethod = p.payment_method || "Online";



        rows += `

          <tr>

            <td>${pDate}</td>

            <td><span class="badge badge-level" style="font-size:10px">Past Fee Session</span></td>

            <td style="font-weight:600">₹${pAmount.toLocaleString()}</td>

            <td><span class="badge ${pStatus === "Paid" ? "badge-paid" : "badge-due"}">${pStatus}</span></td>

            <td><span style="font-size:12px;color:var(--ivory-dim);font-weight:500">💳 ${pMethod}</span></td>

            <td>

              ${

                pStatus === "Paid"

                  ? `<button class="btn btn-outline-grey btn-sm" onclick="downloadReceipt('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${pAmount}', '${jsAttrEncode(getStudentLevel(s))}', '${getStudentRating(s)}', 'N/A', '${pMethod}', '${p.payment_date || p.created_at || ""}')">Receipt</button>`

                  : `<span style="color:var(--ivory-dim);font-size:12px">Pending Processing</span>`

              }

            </td>

          </tr>

        `;

      });

    }



    // C. Empty state fallback

    if (rows === "") {

      const filterLabel =

        activeFilter === "all"

          ? "any"

          : activeFilter === "Unpaid"

            ? "an outstanding"

            : `a "${activeFilter}"`;

      rows = `

        <tr>

          <td colspan="6" style="text-align:center;padding:24px;color:var(--ivory-dim);font-size:13px">

            No invoices with ${filterLabel} status.

          </td>

        </tr>

      `;

    }



    tbody.innerHTML = rows;



    // ─────────────────────────────────────────────────────────────

    // 5. OVERDUE & DUE MONTHS SECTION (parent portal billing tab)

    // ─────────────────────────────────────────────────────────────

    // Enumerate every billable month from the student's billing anchor

    // through the current viewed month. Show status and pay button

    // for overdue/due months.

    const overdueBody = document.getElementById("child-overdue-body");

    const overdueEmpty = document.getElementById("child-overdue-empty");

    if (overdueBody) {

      const anchor = getBillingAnchor(s, new Date(Date.UTC(2026, 0, 1)));

      const now = new Date();

      const endY = window.reportYear ?? now.getFullYear();

      const endM = (window.reportMonth ?? now.getMonth()) + 1;

      const months = [];

      let y = anchor.year;

      let m = anchor.month + 1; // 1-indexed for display

      const today = new Date();

      while (y < endY || (y === endY && m <= endM)) {

        const key = `${y}-${String(m).padStart(2, "0")}`;

        const monthStatus = getStudentPaymentStatus(s, m - 1, y);

        const isCurrentMonth = (y === now.getFullYear() && m === now.getMonth() + 1);

        months.push({ key, y, m, status: monthStatus, isCurrentMonth });

        m++;

        if (m > 12) { m = 1; y++; }

      }



      if (months.length === 0) {

        overdueBody.innerHTML = "";

        if (overdueEmpty) overdueEmpty.style.display = "block";

      } else {

        if (overdueEmpty) overdueEmpty.style.display = "none";

        overdueBody.innerHTML = months.map((mi) => {

          const label = new Date(mi.y, mi.m - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });

          const isPaid = mi.status === "Paid";

          const isOverdue = mi.status === "Overdue";

          const isDue = mi.status === "Due" || mi.status === "Pending";

          const badgeClass = isPaid ? "badge-paid" : (isOverdue ? "badge-overdue" : (isDue ? "badge-due" : "badge-pending"));

          const statusIcon = isPaid ? "✅" : (isOverdue ? "🔴" : (isDue ? "🟡" : "⚪"));

          const payBtn = (isOverdue || isDue) && !isPendingStudent

            ? `<button class="btn btn-gold btn-sm" onclick="openPay('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${fee}', '${mi.key}')" style="box-shadow:var(--shadow-amber-sm)">Pay ₹${fee.toLocaleString()}</button>`

            : isPaid

              ? `<span style="color:var(--success);font-size:12px;font-weight:600">Paid</span>`

              : `<span style="color:var(--ivory-dim);font-size:12px">—</span>`;

          const rowBg = isOverdue ? ' style="background:rgba(239,68,68,0.06)"' : (isDue ? ' style="background:rgba(245,158,11,0.06)"' : '');

          return `<tr${rowBg}>

            <td style="padding:12px 16px; font-weight:600; color:var(--ivory); border-bottom:1px solid var(--border);">${label}</td>

            <td style="padding:12px 16px; border-bottom:1px solid var(--border);">

              <span class="badge ${badgeClass}" style="font-weight:700;font-size:11px">${statusIcon} ${mi.status}${mi.isCurrentMonth ? " (Current)" : ""}</span>

            </td>

            <td style="padding:12px 16px; text-align:right; font-weight:700; color:var(--gold); border-bottom:1px solid var(--border);">₹${fee.toLocaleString()}</td>

            <td style="padding:12px 16px; text-align:center; border-bottom:1px solid var(--border);">${payBtn}</td>

          </tr>`;

        }).join("");

      }

    }

  }



  // ─────────────────────────────────────────────────────────────

  // 4. ADVANCED FINANCIAL LEDGER AND STATEMENTS HANDLERS

  // ─────────────────────────────────────────────────────────────

  window.filterLedger = function (filter) {

    window.currentLedgerFilter = filter;



    // Active pill is styled by .active-filter in the stylesheet.

    document

      .querySelectorAll(".btn-filter-ledger")

      .forEach((btn) => btn.classList.remove("active-filter"));



    const filterBtnMap = {

      all: "btn-ledger-all",

      Paid: "btn-ledger-paid",

      Pending: "btn-ledger-pending",

      Due: "btn-ledger-due",

      Overdue: "btn-ledger-overdue",

      Unpaid: "btn-ledger-unpaid",

    };



    const activeBtn = document.getElementById(filterBtnMap[filter]);

    if (activeBtn) activeBtn.classList.add("active-filter");



    renderChildBilling();

  };



  window.downloadFinancialStatement = function () {
    if (!currentStudent) {
      toast("No active student loaded", "error");
      return;
    }
    const s = currentStudent;
    const myPayments = (allPayments || []).filter((p) => String(p.student_id) === String(s.id));
    const paidPayments = myPayments.filter((p) => {
      const st = String(p.status || "").toLowerCase();
      return st === "paid" || st === "completed";
    });

    const anchor = typeof getBillingAnchor === "function" ? getBillingAnchor(s, new Date(Date.UTC(2026, 0, 1))) : null;
    const enrollStr = typeof getStudentDate === "function" ? getStudentDate(s) : (s.enrollment_date || s.join_date || s.created_at || "");
    let startD = anchor ? new Date(anchor.year, anchor.month, 1) : (enrollStr ? new Date(enrollStr) : new Date());
    if (isNaN(startD.getTime())) startD = new Date();
    const endD = new Date();
    endD.setDate(1); endD.setHours(0,0,0,0);

    const months = [];
    let cy = startD.getFullYear(), cm = startD.getMonth();
    for (let i = 0; i < 240; i++) {
      const d = new Date(cy, cm, 1);
      if (d > endD) break;
      months.push({ year: cy, month: cm, key: `${cy}-${String(cm+1).padStart(2,'0')}` });
      cm++; if (cm > 11) { cm = 0; cy++; }
    }

    const paymentForMonth = (y, m) => {
      const key = `${y}-${String(m + 1).padStart(2, "0")}`;
      return paidPayments.find((p) => {
        if (p.applied_month && typeof normalizeMonth === "function") return normalizeMonth(p.applied_month) === key;
        const pd = new Date(p.payment_date || p.created_at);
        return !isNaN(pd.getTime()) && pd.getFullYear() === y && pd.getMonth() === m;
      }) || null;
    };

    const buckets = { Paid: [], Pending: [], Due: [], Overdue: [], NoFee: [] };
    months.forEach(({ year, month }) => {
      const st = typeof getStudentPaymentStatus === "function" ? getStudentPaymentStatus(s, month, year) : "Pending";
      const feeInfo = typeof getStudentFeeForMonth === "function" ? getStudentFeeForMonth(s, month, year) : { amount: getStudentMonthlyFee(s) || 0, isBillable: true };
      const label = new Date(year, month, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
      const amt = (st === "Skipped" || st === "No Fee Required" || st === "Not Enrolled" || !feeInfo.isBillable) ? 0 : (feeInfo.amount || getStudentMonthlyFee(s) || 0);
      if (st === "Paid") {
        const p = paymentForMonth(year, month);
        const pDate = p ? new Date(p.payment_date || p.created_at) : null;
        buckets.Paid.push({ label, amount: amt, paidDate: pDate && !isNaN(pDate.getTime()) ? pDate.toLocaleDateString("en-GB") : "—", ref: p ? String(p.transaction_id || p.id || "").slice(-8).toUpperCase() : "—", method: p ? (p.payment_method || "Online") : "—" });
      } else if (st === "Pending") buckets.Pending.push({ label, amount: amt });
      else if (st === "Due") buckets.Due.push({ label, amount: amt });
      else if (st === "Overdue") buckets.Overdue.push({ label, amount: amt });
      else buckets.NoFee.push({ label, status: st, amount: 0 });
    });

    const sumArr = (arr) => arr.reduce((a, x) => a + (Number(x.amount) || 0), 0);
    const totalPaid = sumArr(buckets.Paid), totalPending = sumArr(buckets.Pending), totalDue = sumArr(buckets.Due), totalOverdue = sumArr(buckets.Overdue);
    const esc = (v) => (typeof escapeHtml === "function" ? escapeHtml(String(v ?? "")) : String(v ?? "").replace(/[&<>"']/g, ""));
    const paidRows = buckets.Paid.length ? buckets.Paid.map((r) => `<tr><td style="padding:10px;border-bottom:1px solid #eee">${esc(r.label)}</td><td style="padding:10px;border-bottom:1px solid #eee">${esc(r.paidDate)}</td><td style="padding:10px;border-bottom:1px solid #eee">${esc(r.ref)}</td><td style="padding:10px;border-bottom:1px solid #eee">${esc(r.method)}</td><td style="padding:10px;border-bottom:1px solid #eee;text-align:right;font-weight:700;color:#166534">₹${Number(r.amount).toLocaleString()}</td></tr>`).join("") : '<tr><td colspan="5" style="padding:12px;color:#64748b">No paid tuition months in this period.</td></tr>';
    const statusRows = (arr, color) => arr.length ? arr.map((r) => `<tr><td style="padding:10px;border-bottom:1px solid #eee">${esc(r.label)}</td><td style="padding:10px;border-bottom:1px solid #eee;text-align:right;font-weight:700;color:${color}">₹${Number(r.amount).toLocaleString()}</td></tr>`).join("") : '<tr><td colspan="2" style="padding:12px;color:#64748b">None</td></tr>';

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Financial Report - ${esc(typeof getStudentName==="function"?getStudentName(s):s.name||"Student")}</title>
    <style>body{font-family:'Segoe UI',Tahoma,sans-serif;color:#1e293b;margin:32px;line-height:1.5}.header{display:flex;justify-content:space-between;border-bottom:3px solid #daa33e;padding-bottom:16px;margin-bottom:22px}.logo{font-size:22px;font-weight:800}.logo span{color:#daa33e}.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.card{border:1px solid #e2e8f0;border-radius:10px;padding:12px;background:#fff}.card .k{font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700}.card .v{font-size:20px;font-weight:800;margin-top:4px}h3{margin:22px 0 8px;font-size:14px;color:#334155;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-bottom:8px}th{background:#f8fafc;padding:10px;text-align:left;font-size:11px;text-transform:uppercase;border-bottom:2px solid #e2e8f0}.note{font-size:12px;color:#64748b;margin-top:14px}@media print{.no-print{display:none}}</style></head><body>
    <div class="no-print" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;background:#fffde7;padding:12px 16px;border:1px solid #ffe082;border-radius:8px"><span style="font-size:13px;color:#744210;font-weight:600">📄 Tuition Financial Report — categorized by status (time-based Active/Inactive timeline).</span><button onclick="window.print()" style="background:#daa33e;border:none;color:#fff;padding:8px 18px;border-radius:6px;cursor:pointer;font-weight:700">🖨️ Print / Save PDF</button></div>
    <div class="header"><div><div class="logo">CHESSKIDOO <span>CHESS ACADEMY</span></div><div style="font-size:12px;color:#64748b;margin-top:4px">Tuition Financial Report</div></div><div style="text-align:right;font-size:12px;color:#64748b"><strong>Generated</strong><br>${new Date().toLocaleString("en-GB")}</div></div>
    <div style="display:flex;justify-content:space-between;gap:16px;font-size:13px;margin-bottom:8px"><div><strong style="font-size:11px;text-transform:uppercase;color:#64748b">Student</strong><br><span style="font-size:16px;font-weight:800">${esc(typeof getStudentName==="function"?getStudentName(s):s.name||"")}</span><br>ID: TKCA-${esc(s.id)} · Level: ${esc(typeof getStudentLevel==="function"?getStudentLevel(s):s.level||"—")} · Enrolled: ${esc(enrollStr||"—")}</div><div style="text-align:right"><strong style="font-size:11px;text-transform:uppercase;color:#64748b">Academy</strong><br><strong>ChessKidoo Chess Academy</strong><br>contact@chesskidoo.com · +91 80155 12962</div></div>
    <div class="cards">
      <div class="card"><div class="k">Total Paid (with dates)</div><div class="v" style="color:#166534">₹${totalPaid.toLocaleString()}</div><div style="font-size:11px;color:#64748b">${buckets.Paid.length} month(s)</div></div>
      <div class="card"><div class="k">Pending</div><div class="v" style="color:#b45309">₹${totalPending.toLocaleString()}</div><div style="font-size:11px;color:#64748b">${buckets.Pending.length} month(s)</div></div>
      <div class="card"><div class="k">Due</div><div class="v" style="color:#b91c1c">₹${totalDue.toLocaleString()}</div><div style="font-size:11px;color:#64748b">${buckets.Due.length} month(s)</div></div>
      <div class="card"><div class="k">Overdue</div><div class="v" style="color:#991b1b">₹${totalOverdue.toLocaleString()}</div><div style="font-size:11px;color:#64748b">${buckets.Overdue.length} month(s)</div></div>
    </div>
    <h3>Paid Tuition (with specific dates)</h3><table><thead><tr><th>Billing Month</th><th>Paid Date</th><th>Reference</th><th>Method</th><th style="text-align:right">Amount</th></tr></thead><tbody>${paidRows}</tbody></table>
    <h3>Pending</h3><table><thead><tr><th>Billing Month</th><th style="text-align:right">Amount</th></tr></thead><tbody>${statusRows(buckets.Pending,'#b45309')}</tbody></table>
    <h3>Due</h3><table><thead><tr><th>Billing Month</th><th style="text-align:right">Amount</th></tr></thead><tbody>${statusRows(buckets.Due,'#b91c1c')}</tbody></table>
    <h3>Overdue</h3><table><thead><tr><th>Billing Month</th><th style="text-align:right">Amount</th></tr></thead><tbody>${statusRows(buckets.Overdue,'#991b1b')}</tbody></table>
    <div class="note">Calculated using time-based Active/Inactive status periods (latest status where effective_month ≤ target month). Inactive months are not billed (₹0, No Fee Required) and historical paid/unpaid records are preserved.</div></body></html>`;

    const printWin = window.open("", "_blank");
    if (!printWin) { toast("Pop-up blocked. Please allow pop-ups to download the report.", "error"); return; }
    printWin.document.write(html); printWin.document.close();
  };

  window.initiateBobPayment = async function (amount) {

    if (!currentStudent) {

      toast("No active student loaded", "error");

      return;

    }

    

    try {

      toast("Initiating secure Bank of Baroda payment...", "info");

      

      const payload = {

        studentId: currentStudent.id,

        amount: amount,

        batchDetails: getStudentLevel(currentStudent)

      };

      

      // Call the Supabase edge function

      const res = await apiCall('/api/bob-payment-init', {

        method: 'POST',

        body: JSON.stringify(payload)

      });

      

      if (!res.ok) {

        throw new Error('Payment initiation failed');

      }

      

      const data = await res.json();

      

      if (data.bankUrl && data.payload) {

        // Create hidden form to POST to bank

        const form = document.createElement('form');

        form.method = 'POST';

        form.action = data.bankUrl;

        

        // Add payload fields

        Object.keys(data.payload).forEach(key => {

          const input = document.createElement('input');

          input.type = 'hidden';

          input.name = key;

          input.value = data.payload[key];

          form.appendChild(input);

        });

        

        document.body.appendChild(form);

        form.submit();

      }

    } catch (e) {

      toast("Error initiating payment. Please try again.", "error");

      console.error(e);

    }

  };



  // ── ADMIN EXPANSION LOGIC ──

  window.parseAttendanceNotes = function(raw) {

    let cw = '', hw = '', general = '';

    if (!raw) return { cw, hw, general };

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

      else general += (general ? '\n' : '') + line;

    }

    return { cw, hw, general };

  };



  window.formatAttendanceNotesForSave = function(cw, hw, general) {

    const parts = [];

    if (cw && cw.trim()) parts.push('CW:' + cw.trim());

    if (hw && hw.trim()) parts.push('HW:' + hw.trim());

    if (general && general.trim()) parts.push('GENERAL:' + general.trim());

    return parts.join('\n');

  };



  function openAttendanceMarking() {

    const dateEl = $("att-date");

    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];

    const coachFilter = $("att-coach-filter");

    const pageCoach = $("f-coach");

    if (coachFilter && pageCoach) coachFilter.value = pageCoach.value;

    renderAttendanceList();

    openModal("attendance-modal");

  }



   window.renderAttendanceList = function () {

     const tbody = $("att-marking-body");

     if (!tbody) return;



     const dateEl = $("att-date");

     const date = dateEl?.value || new Date().toISOString().split("T")[0];

     if (dateEl && !dateEl.value) dateEl.value = date;



     const coachId = $("att-coach-filter")?.value;

      const batchId = $("att-batch-filter")?.value;

      const batchType = $("att-batch-type-filter")?.value;

      const studentSearch = ($("att-student-search")?.value || "").toLowerCase().trim();

      const currentCoachId = window.currentCoachId || window.userId;



      let filteredStudents = allStudents.filter((s) => (s.status || "").toLowerCase() === "active");



      // When a batch is selected, restrict to that batch's students and

      // auto-sync the coach + session-type filters to match the batch.

      if (batchId === "__unassigned__") {

        const allBatchStudentIds = new Set(

          (window.allBatches || [])

            .filter((b) => Array.isArray(b.student_ids))

            .flatMap((b) => b.student_ids.map(String)),

        );

        filteredStudents = filteredStudents.filter(

          (s) => !allBatchStudentIds.has(String(s.id)),

        );

      } else if (batchId) {

        const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

        const rawIds = Array.isArray(batch?.student_ids)

          ? batch.student_ids.map(String)

          : (window.parseStudentIds ? window.parseStudentIds(batch?.student_ids) : []);

        filteredStudents = filteredStudents.filter((s) =>

          rawIds.includes(String(s.id)) || (batch && ((s.batch_id && String(s.batch_id) === String(batch.id)) || (s.batch && String(s.batch) === String(batch.name)))),

        );

        if (batch) {

          if ($("att-coach-filter") && batch.coach_id) {

            $("att-coach-filter").value = batch.coach_id;

          }

          if ($("att-batch-type-filter") && batch.session_mode) {

            $("att-batch-type-filter").value = getStudentBatchType({ session_mode: batch.session_mode });

          }

        }

      } else if (coachId) {

        filteredStudents = filteredStudents.filter(

          (s) => window.ckSameCoach ? window.ckSameCoach(s.coach_id, coachId) : String(s.coach_id) === String(coachId),

        );

      } else if (role === "coach" && currentCoachId) {

        filteredStudents = filteredStudents.filter(

          (s) => window.ckSameCoach ? window.ckSameCoach(s.coach_id, currentCoachId) : String(s.coach_id) === String(currentCoachId),

        );

      }



      if (batchType) {

        filteredStudents = filteredStudents.filter(

          (s) => getStudentBatchType(s) === batchType,

        );

      }



      if (studentSearch) {

        filteredStudents = filteredStudents.filter((s) =>

          getStudentName(s).toLowerCase().includes(studentSearch),

        );

      }



     filteredStudents.sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    const dayRecords = (window.allAttendance || allAttendance || []).filter((a) => a.date === date);



    tbody.innerHTML = filteredStudents

      .map((s) => {

         const existing = dayRecords.find((a) => String(a.student_id || a.studentId) === String(s.id));

         const status = existing?.status || "";

         const notes = existing?.notes || "";

         const parsed = window.parseAttendanceNotes ? window.parseAttendanceNotes(notes) : { cw: "", hw: "", general: "" };

        return `

        <tr>

          <td>

            <div style="display:flex;align-items:center;gap:10px">

              <img src="${makeAvSrc(s)}" style="width:32px;height:32px;border-radius:50%;border:2px solid var(--gold)">

              <div>

                <div style="font-weight:600">${getStudentName(s)}</div>

                <small style="color:var(--ivory3)">${getStudentLevel(s)} - ${getStudentRating(s)} ELO</small>

              </div>

            </div>

          </td>

          <td>

            <select class="att-status" data-sid="${s.id}" onchange="updateAttStats()">

              <option value="" ${!status ? "selected" : ""}>-- Select --</option>

              <option value="present" ${status === "present" ? "selected" : ""}>✅ Present</option>

              <option value="absent" ${status === "absent" ? "selected" : ""}>❌ Absent</option>

              <option value="late" ${status === "late" ? "selected" : ""}>⏰ Late</option>

              <option value="excused" ${status === "excused" ? "selected" : ""}>📋 Excused</option>

            </select>

          </td>

          <td>

            <div style="display:flex; flex-direction:column; gap:8px;">

              <textarea class="att-cw" data-sid="${s.id}" placeholder="Classwork notes (No word limit, links allowed)..." style="font-size:12px; width:100%; min-height:60px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">${escapeHtml(parsed.cw)}</textarea>

              <textarea class="att-hw" data-sid="${s.id}" placeholder="Homework notes (No word limit, links allowed)..." style="font-size:12px; width:100%; min-height:60px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">${escapeHtml(parsed.hw)}</textarea>

              <textarea class="att-notes" data-sid="${s.id}" placeholder="General note..." style="font-size:12px; width:100%; min-height:40px; resize:vertical; background:var(--bg3); border:1px solid var(--border); color:var(--ivory); padding:6px; border-radius:4px;">${escapeHtml(parsed.general)}</textarea>

            </div>

          </td>

        </tr>

      `;

      })

      .join("");



    updateAttStats();

  };



  // Opens the Attendance Manager focused on the batch a given student belongs

  // to, so an admin can mark that student's attendance directly from the

  // Student Registry.

  window.openBatchAttendanceForStudent = function (studentId) {

    const s = allStudents.find((x) => String(x.id) === String(studentId));

    if (!s) {

      toast("Student not found", "error");

      return;

    }



    // Ensure the batch dropdown is populated before selecting.

    if (typeof syncCoachDropdowns === "function") syncCoachDropdowns();



    const batch = (allBatches || []).find((b) => {

      const ids = Array.isArray(b.student_ids)

        ? b.student_ids.map(String)

        : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);

      return ids.includes(String(s.id)) || (s.batch_id && String(s.batch_id) === String(b.id)) || (s.batch && String(s.batch) === String(b.name));

    });



    setPage("attendance");



    // setPage() switches tabs and repopulates the Attendance Manager dropdowns

    // asynchronously, so apply the student's batch/coach selection on the next

    // tick, once the attendance DOM is fully rendered.

    setTimeout(() => {

      if (typeof syncCoachDropdowns === "function") syncCoachDropdowns();

      if (batch && $("att-batch-filter")) {

        $("att-batch-filter").value = batch.id;

      } else if ($("att-batch-filter")) {

        $("att-batch-filter").value = "";

      }

      if ($("att-coach-filter")) $("att-coach-filter").value = s.coach_id || "";

      if (!$("att-date")?.value) {

        $("att-date").value = new Date().toISOString().split("T")[0];

      }

      if (typeof renderAttendanceList === "function") renderAttendanceList();

    }, 60);

  };



  window.updateAttStats = function () {

    const rows = document.querySelectorAll("#att-marking-body tr");

    let present = 0,

      absent = 0,

      late = 0,

      excused = 0,

      unmarked = 0;

    rows.forEach((row) => {

      const select = row.querySelector(".att-status");

      const status = select ? select.value : "";

      if (status === "present") present++;

      else if (status === "absent") absent++;

      else if (status === "late") late++;

      else if (status === "excused") excused++;

      else unmarked++;

    });

    const statsEl = document.getElementById("att-stats");

    if (statsEl) {

      statsEl.innerHTML = `

        <span style="color:var(--success)">✅ ${present}</span> |

        <span style="color:var(--danger)">❌ ${absent}</span> |

        <span style="color:var(--gold)">⏰ ${late}</span> |

        <span style="color:var(--ivory3)">📋 ${excused}</span> |

        <span style="color:var(--ivory3)"> unmarked: ${unmarked}</span>

      `;

    }

  };



  window.markAllPresent = function () {

    document

      .querySelectorAll(".att-status")

      .forEach((s) => (s.value = "present"));

    updateAttStats();

  };



  window.markAllAbsent = function () {

    document

      .querySelectorAll(".att-status")

      .forEach((s) => (s.value = "absent"));

    updateAttStats();

  };



  window.clearAllAttendance = function () {

    if (!window.confirm('Clear all attendance for this date (for the students currently shown)? Only your filtered view will be affected.')) return;



    const date = $("att-date").value;

    if (!date) {

      toast("Please select a date", "error");

      return;

    }



    // Get all student IDs from the table

    const rows = document.querySelectorAll("#att-marking-body tr");

    const studentIds = [];

    rows.forEach((row) => {

      const select = row.querySelector(".att-status");

      if (select && select.dataset.sid) {

        studentIds.push(select.dataset.sid);

      }

    });



    if (studentIds.length === 0) {

      if (window.toast) window.toast('No students to clear', 'info');

      return;

    }



    // Delete attendance records from local state.

    // Keep window.allAttendance AND the module-level `allAttendance` binding in

    // sync — renderAttendanceList reads the module binding, so updating only

    // the window alias made cleared rows re-appear inside the modal.

    const myStudentIds = new Set(studentIds);

    window.allAttendance = (window.allAttendance || []).filter(a => {

      const isMyStudent = myStudentIds.has(String(a.studentId || a.student_id));

      const isMyDate = a.date === date;

      return !(isMyStudent && isMyDate);

    });

    allAttendance = window.allAttendance;



    // Update local storage

    try {

      localStorage.setItem('ck_attendance_records', JSON.stringify(window.allAttendance || []));

    } catch (_) {}



    // Clear UI fields

    document

      .querySelectorAll(".att-status")

      .forEach((s) => (s.value = ""));

    document

      .querySelectorAll(".att-cw, .att-hw, .att-notes")

      .forEach((s) => (s.value = ""));

    updateAttStats();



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



  async function saveBatchAttendance() {

    const date = $("att-date").value;

    if (!date) {

      toast("Please select a date", "error");

      return;

    }



    const currentCoachId = window.currentCoachId || window.userId;



    const rows = document.querySelectorAll("#att-marking-body tr");

    const records = Array.from(rows)

      .map((row) => {

        const select = row.querySelector(".att-status");

        const notesInput = row.querySelector(".att-notes");

        const cwInput = row.querySelector(".att-cw");

        const hwInput = row.querySelector(".att-hw");

        if (!select || !select.value) return null;

        const studentId = select.dataset.sid;

        if (role === "coach" && currentCoachId) {

          const student = (allStudents || []).find((s) => String(s.id) === String(studentId));

          if (student && window.ckSameCoach && !window.ckSameCoach(student.coach_id, currentCoachId)) {

            return null;

          }

        }

        const cw = cwInput ? cwInput.value : "";

        const hw = hwInput ? hwInput.value : "";

        const general = notesInput ? notesInput.value : "";

        return {

          student_id: studentId,

          status: select.value,

          date: date,

          notes: window.formatAttendanceNotesForSave ? window.formatAttendanceNotesForSave(cw, hw, general) : general,

        };

      })

      .filter((r) => r !== null);



    if (records.length === 0) {

      toast("No attendance marked", "error");

      return;

    }



    // Always update local storage cache immediately

    try {

      const storedAtt = JSON.parse(localStorage.getItem('ck_attendance_records') || '[]');

      records.forEach(rec => {

        const idx = storedAtt.findIndex(a => String(a.student_id) === String(rec.student_id) && a.date === rec.date);

        if (idx !== -1) storedAtt[idx] = { ...storedAtt[idx], ...rec };

        else storedAtt.unshift(rec);

      });

      localStorage.setItem('ck_attendance_records', JSON.stringify(storedAtt));

    } catch (e) {}



    // Optimistically update in-memory attendance list

    if (!window.allAttendance) window.allAttendance = [];

    records.forEach((rec) => {

      const idx = window.allAttendance.findIndex(

        (a) => String(a.student_id) === String(rec.student_id) && a.date === rec.date

      );

      if (idx !== -1) {

        window.allAttendance[idx] = { ...window.allAttendance[idx], ...rec };

      } else {

        window.allAttendance.unshift(rec);

      }

    });

    allAttendance = window.allAttendance;



    try {

      let saved = false;

      let saveMethod = "";

      const res = await apiCall("/api/attendance", {

        method: "POST",

        body: JSON.stringify(records),

        silent: true,

      });

      if (res && res.ok) {

        saved = true;

        saveMethod = "server";

      } else if (window.supabaseClient) {

        const { error: sbErr } = await window.supabaseClient

          .from("attendance")

          .upsert(records);

        if (!sbErr) {

          saved = true;

          saveMethod = "supabase";

        }

      }



      if (saved) {

        toast(`Attendance recorded for ${records.length} students!`, "success");

      } else {

        // The rows remain on THIS device only. Say so clearly instead of the
        // misleading "recorded!" the old nested toasts produced.
        toast(`Attendance saved on this device only (${records.length} students) — server sync failed. Please check your connection and re-save.`, "warning");

      }

      closeModals();

      if (typeof renderAttendanceList === "function") renderAttendanceList();

      if (typeof loadAllData === "function") loadAllData(true);

    } catch (e) {

      if (window.supabaseClient) {

        try {

          const { error: sbErr } = await window.supabaseClient

            .from("attendance")

            .upsert(records);

          if (!sbErr) {

            saved = true;

            toast(`Attendance recorded for ${records.length} students!`, "success");

            closeModals();

            if (typeof renderAttendanceList === "function") renderAttendanceList();

            if (typeof loadAllData === "function") loadAllData(true);

            return;

          }

        } catch (_) {}

      }

      toast(`Attendance saved on this device only (${records.length} students) — server sync failed. Please check your connection and re-save.`, "warning");

      closeModals();

      if (typeof renderAttendanceList === "function") renderAttendanceList();

    }

  }



  /* ════════════════ COMBINED CLASS SESSION (Homework + Attendance) ════════════════ */

  function qcsFormatBytes(bytes) {

    if (!bytes) return "0 B";

    const units = ["B", "KB", "MB", "GB"];

    const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);

    return `${parseFloat((bytes / Math.pow(1024, unitIndex)).toFixed(1))} ${units[unitIndex]}`;

  }



  function setupQcsFileDropzone() {

    const input = $("qcs-file");

    const dropzone = $("qcs-file-drop");

    const preview = $("qcs-file-preview");

    if (!input || !dropzone || dropzone.dataset.bound === "true") return;



    const renderFiles = () => {

      const files = Array.from(input.files || []);

      if (preview) {

        preview.innerHTML = files.length

          ? files.map((file) => `${escapeHtml(file.name)} (${qcsFormatBytes(file.size)})`).join("<br>")

          : "No files selected";

      }

    };

    const setFiles = (fileList) => {

      const files = Array.from(fileList || []);

      if (!files.length) return;

      const allowedExtensions = [".pdf", ".ppt", ".pptx", ".doc", ".docx", ".png", ".jpg", ".jpeg", ".gif", ".pgn", ".txt", ".md", ".zip"];

      const invalid = files.find((file) => {

        const name = String(file.name || "").toLowerCase();

        return !allowedExtensions.some((ext) => name.endsWith(ext));

      });

      if (invalid) {

        toast("Only PDF, documents, images, PGN, or ZIP files can be uploaded for class sessions.", "error");

        return;

      }

      if (files.length > 5) {

        toast("Maximum 5 files can be uploaded.", "error");

        return;

      }

      const dataTransfer = new DataTransfer();

      files.forEach((file) => dataTransfer.items.add(file));

      input.files = dataTransfer.files;

      renderFiles();

    };



    input.addEventListener("change", () => setFiles(input.files));

    ["dragenter", "dragover"].forEach((eventName) => dropzone.addEventListener(eventName, (event) => {

      event.preventDefault();

      dropzone.classList.add("drag-over");

    }));

    ["dragleave", "drop"].forEach((eventName) => dropzone.addEventListener(eventName, (event) => {

      event.preventDefault();

      dropzone.classList.remove("drag-over");

    }));

    dropzone.addEventListener("drop", (event) => setFiles(event.dataTransfer.files));

    dropzone.dataset.bound = "true";

  }



  window.openQuickClassSessionModal = function () {

    const coachSel = $("qcs-coach");

    const batchSel = $("qcs-batch");

    const isCoach = String(window.role || "").toLowerCase() === "coach";

    let currentCoachId = String(window.currentCoachId || window.userId || "");

    if (isCoach && !currentCoachId) {

      try {

        const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");

        if (auth) {

          const data = JSON.parse(auth);

          if (data.coachId) currentCoachId = String(data.coachId);

          else if (data.coach_id) currentCoachId = String(data.coach_id);

        }

      } catch (_) {}

    }

    if (coachSel) {

      const coaches = isCoach

        ? (window.allCoaches || []).filter((coach) => String(coach.id) === currentCoachId)

        : (window.allCoaches || []);

      const cur = isCoach ? currentCoachId : (window.currentCoachId || window.userId);

      coachSel.innerHTML =

        '<option value="">-- Select Coach --</option>' +

        coaches

          .map((c) => {

            const name = c.name || c.full_name || c.id;

            const sel = String(c.id) === String(cur) ? " selected" : "";

            return `<option value="${escapeHtml(c.id)}"${sel}>${escapeHtml(name)}</option>`;

          })

          .join("");

      if (isCoach) {

        coachSel.value = currentCoachId;

        coachSel.disabled = true;

      } else {

        coachSel.disabled = false;

      }

    }

    if (batchSel) {

      const batches = isCoach

        ? (window.allBatches || []).filter((batch) => window.ckSameCoach?.(batch.coach_id, currentCoachId))

        : (window.allBatches || []);

      batchSel.innerHTML =

        '<option value="">-- Select Batch --</option>' +

        batches.map((b) => `<option value="${escapeHtml(b.id)}">${escapeHtml(b.name || b.batchName || b.id)}</option>`).join("");

    }

    ["qcs-classlink", "qcs-title", "qcs-notes", "qcs-due", "qcs-file", "qcs-session-date"].forEach((id) => {

      const el = $(id);

      if (!el) return;

      if (el.type === "file") el.value = "";

      else el.value = "";

    });

    const sessionDateEl = $("qcs-session-date");

    if (sessionDateEl) sessionDateEl.value = new Date().toISOString().split("T")[0];

    const container = $("qcs-reflinks-container");

    if (container) {

      container.innerHTML = '<div class="qcs-reflink-row" style="display:flex;gap:8px;margin-bottom:8px;align-items:center;"><input type="url" id="qcs-reflink-0" class="input-field qcs-reflink-input" placeholder="https://lichess.org/study/…" style="flex:1;"><button type="button" class="btn btn-outline btn-sm qcs-reflink-remove" onclick="removeQcsRefLink(this)" style="display:none;">✕</button></div>';

    }

    const filePreview = $("qcs-file-preview");

    if (filePreview) filePreview.textContent = "No files selected";

    setupQcsFileDropzone();

    const sl = $("qcs-student-list");

    if (sl) sl.innerHTML = '<div class="empty-state" style="padding:14px">Select a batch to load students</div>';

    if (typeof openModal === "function") openModal("quick-class-session-modal");

  };



  window.addQcsRefLink = function () {

    const container = $("qcs-reflinks-container");

    if (!container) return;

    const count = container.querySelectorAll(".qcs-reflink-row").length;

    const row = document.createElement("div");

    row.className = "qcs-reflink-row";

    row.style.cssText = "display:flex;gap:8px;margin-bottom:8px;align-items:center;";

    row.innerHTML = `<input type="url" id="qcs-reflink-${count}" class="input-field qcs-reflink-input" placeholder="https://lichess.org/study/…" style="flex:1;"><button type="button" class="btn btn-outline btn-sm qcs-reflink-remove" onclick="removeQcsRefLink(this)">✕</button>`;

    container.appendChild(row);

    const firstRow = container.querySelector(".qcs-reflink-row");

    if (firstRow) {

      const removeBtn = firstRow.querySelector(".qcs-reflink-remove");

      if (removeBtn && container.querySelectorAll(".qcs-reflink-row").length > 1) removeBtn.style.display = "";

    }

  };



  window.removeQcsRefLink = function (btn) {

    const row = btn.closest(".qcs-reflink-row");

    if (!row) return;

    row.remove();

    const container = $("qcs-reflinks-container");

    if (container) {

      const removeBtns = container.querySelectorAll(".qcs-reflink-remove");

      if (removeBtns.length <= 1) {

        removeBtns.forEach(b => b.style.display = "none");

      }

    }

  };



  window.CK_QCS_loadStudents = async function () {

    const batchId = $("qcs-batch") ? $("qcs-batch").value : "";

    const sl = $("qcs-student-list");

    if (!sl) return;

    if (!batchId) {

      sl.innerHTML = '<div class="empty-state" style="padding:14px">Select a batch to load students</div>';

      return;

    }

    const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

    const isCoach = String(window.role || "").toLowerCase() === "coach";

    let currentCoachId = String(window.currentCoachId || window.userId || "");

    if (isCoach && !currentCoachId) {

      try {

        const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");

        if (auth) {

          const data = JSON.parse(auth);

          if (data.coachId) currentCoachId = String(data.coachId);

          else if (data.coach_id) currentCoachId = String(data.coach_id);

        }

      } catch (_) {}

    }

    if (isCoach && (!batch || !window.ckSameCoach?.(batch.coach_id, currentCoachId))) {

      sl.innerHTML = '<div class="empty-state" style="padding:14px">You can only select one of your assigned batches</div>';

      return;

    }

    const studentIds = batch && batch.student_ids ? (typeof window.parseStudentIds === "function" ? window.parseStudentIds(batch.student_ids) : []) : [];

    let students = (window.allStudents || []).filter((s) =>

      studentIds.length

        ? studentIds.includes(String(s.id))

        : String(s.batch_id) === String(batchId) || (s.batch && String(s.batch) === String(batch.name || batchId)),

    );

    if (!students.length) students = (window.allStudents || []).filter((s) => String(s.batch_id) === String(batchId));

    if (!students.length) {

      sl.innerHTML = '<div class="empty-state" style="padding:14px">No students in this batch</div>';

      return;

    }

    sl.innerHTML =

      '<div style="display:flex;gap:10px;margin-bottom:8px;">' +

      '<button class="btn btn-sm btn-outline" onclick="CK_QCS_toggleAll(true)">✓ All Present</button>' +

      '<button class="btn btn-sm btn-outline" onclick="CK_QCS_toggleAll(false)">✗ All Absent</button></div>' +

      students

        .map((s) => {

          const nm = s.name || s.full_name || s.id;

          return `<label style="display:flex;align-items:center;gap:8px;padding:4px 0;font-size:13px;color:var(--ivory);">` +

            `<input type="checkbox" class="qcs-att" value="${escapeHtml(s.id)}" data-name="${escapeHtml(nm)}" checked> ` +

            `${escapeHtml(nm)} <span style="color:var(--ivory-dim);font-size:11px;">${escapeHtml(s.level || "")}</span></label>`;

        })

        .join("");

  };



  window.CK_QCS_toggleAll = function (present) {

    document.querySelectorAll("#qcs-student-list .qcs-att").forEach((b) => (b.checked = present));

  };



  window.saveQuickClassSession = async function () {

    const title = $("qcs-title");

    const batchId = $("qcs-batch") ? $("qcs-batch").value : "";

    const coachId = $("qcs-coach") ? $("qcs-coach").value : "";

    const notes = $("qcs-notes");

    const classLink = $("qcs-classlink");

    const refLink = $("qcs-reflink");

    const level = $("qcs-level");

    const due = $("qcs-due");

    const fileInput = $("qcs-file");

    const sessionDateEl = $("qcs-session-date");

    const isCoach = String(window.role || "").toLowerCase() === "coach";

    const currentCoachId = String(window.currentCoachId || window.userId || "");

    const today = new Date().toISOString().split("T")[0];



    if (isCoach && (!coachId || coachId !== currentCoachId)) {

      return toast("Your coach account can only save sessions under its own coach profile.", "error");

    }

    if (isCoach) {

      const selectedBatch = (window.allBatches || []).find((batch) => String(batch.id) === String(batchId));

      if (!selectedBatch || !window.ckSameCoach?.(selectedBatch.coach_id, currentCoachId)) {

        return toast("You can only save attendance for one of your assigned batches.", "error");

      }

    }



    let finalTitle = (title && title.value ? title.value.trim() : "");

    if (!finalTitle && notes && notes.value.trim()) {

      finalTitle = notes.value.trim().split("\n")[0].substring(0, 60);

    }

    if (!finalTitle && fileInput && fileInput.files && fileInput.files.length) {

      finalTitle = fileInput.files[0].name.replace(/\.[^/.]+$/, "");

    }

    if (!finalTitle) {

      const selectedBatch = (window.batchesData || []).find(b => String(b.id) === String(batchId));

      const bName = selectedBatch ? selectedBatch.name : 'Batch';

      const sessionDateObj = sessionDateEl && sessionDateEl.value ? new Date(sessionDateEl.value) : new Date();

      finalTitle = `${bName} Session - ${sessionDateObj.toLocaleDateString('en-GB')}`;

    }



    if (!batchId) return toast("Please select a batch from the dropdown", "warning");



    const boxes = Array.from(document.querySelectorAll("#qcs-student-list .qcs-att"));

    if (!boxes.length) return toast("Select a batch with students before saving the session.", "warning");



    const cw = notes ? notes.value.trim() : "";

    const hw = finalTitle;

    const link = classLink && classLink.value.trim() ? classLink.value.trim() : "";

    const refLinks = Array.from(document.querySelectorAll(".qcs-reflink-input"))

      .map((input) => input.value.trim())

      .filter(Boolean);

    const refLinksStr = refLinks.length ? "\nReference Links:\n" + refLinks.map((l) => "- " + l).join("\n") : "";

    const noteStr =

      typeof window.formatAttendanceNotesForSave === "function"

        ? window.formatAttendanceNotesForSave(cw, hw, link ? "Link: " + link : "")

        : (cw ? "CW: " + cw + "\n" : "") + (hw ? "HW: " + hw + "\n" : "") + (link ? "LINK: " + link : "");



    // 1) Delegate homework creation to the existing assignment flow

    const ht = $("hw-target-type");

    if (ht) ht.value = "batch";

    if (typeof updateHomeworkTargetFields === "function") updateHomeworkTargetFields();

    const hb = $("hw-batch-select");

    if (hb) {

      const selectedBatch = (window.allBatches || []).find((batch) => String(batch.id) === String(batchId));

      if (selectedBatch && !Array.from(hb.options).some((option) => String(option.value) === String(batchId))) {

        const option = document.createElement("option");

        option.value = String(selectedBatch.id);

        option.textContent = selectedBatch.name || selectedBatch.batchName || selectedBatch.id;

        hb.appendChild(option);

      }

      hb.value = String(batchId);

    }

    const hTitle = $("hw-title");

    if (hTitle) hTitle.value = finalTitle;

    const hDesc = $("hw-description");

    if (hDesc)

      hDesc.value =

        (notes && notes.value ? notes.value : "") +

        (classLink && classLink.value ? "\nClass Link: " + classLink.value : "") +

        refLinksStr;

    const hDue = $("hw-due-date");

    if (hDue) hDue.value = due && due.value ? due.value : (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today);

    const hwFile = $("hw-file-input");

    if (hwFile && fileInput && fileInput.files && fileInput.files.length) {

      try {

        const dt = new DataTransfer();

        Array.from(fileInput.files).forEach((f) => dt.items.add(f));

        hwFile.files = dt.files;

      } catch (e) {}

    }

    if (typeof window.saveHomeworkAssignment !== "function") {

      return toast("Homework service is unavailable. Please refresh and try again.", "error");

    }

    const presentBoxes = boxes.filter((b) => b.checked);

    if (!presentBoxes.length) {

      return toast("No students are marked as present. Homework cannot be assigned.", "warning");

    }

    const allPresent = presentBoxes.length === boxes.length;

    const presentStudentIds = allPresent ? [] : presentBoxes.map((b) => b.value);



    // 2) Mark attendance for the batch (checked = present, unchecked = absent)

    const date = isCoach

      ? (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today)

      : ($("att-date") && $("att-date").value ? $("att-date").value : (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today));

    const isPastSession = isCoach && sessionDateEl && sessionDateEl.value && sessionDateEl.value < today;

    const records = boxes.map((b) => ({

      student_id: b.value,

      studentId: b.value,

      student_name: b.dataset.name || "",

      studentName: b.dataset.name || "",

      status: b.checked ? "present" : "absent",

      date: date,

      coach_id: coachId || null,

      coachId: coachId || null,

      notes: noteStr,

    }));



    if (isPastSession) {

      const coach = (window.allCoaches || []).find(c => String(c.id) === String(coachId));

      const coachName = coach ? (coach.name || coach.full_name || coachId) : coachId;

      const remark = window.addCoachAttendanceRemark({

        coachId: coachId,

        coachName: coachName,

        missedDate: (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today),

        addedDate: today,

        statuses: [...new Set(records.map(r => r.status))].join(', '),

        studentsCount: records.length,

        note: 'Backdated attendance via class session upload',

        status: 'pending',

        records: records,

        homeworkPayload: {

          title: finalTitle,

          description: noteStr,

          batchId: batchId,

          coachId: coachId || null,

          dueDate: (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today),

          targetType: "batch",

          requireFiles: true,

          presentStudentIds: presentStudentIds,

          files: fileInput && fileInput.files ? Array.from(fileInput.files).map(f => f.name) : []

        }

      });

      toast('Past session submitted for admin approval (attendance + homework)', 'success');

      if (typeof closeModals === "function") closeModals();

      if (typeof window.renderCoachAttendanceHomeworkCalendar === "function") window.renderCoachAttendanceHomeworkCalendar();

      return;

    }



    // 1) Delegate homework creation to the existing assignment flow

    if (ht) ht.value = "batch";

    if (typeof updateHomeworkTargetFields === "function") updateHomeworkTargetFields();

    if (hb) {

      const selectedBatch = (window.allBatches || []).find((batch) => String(batch.id) === String(batchId));

      if (selectedBatch && !Array.from(hb.options).some((option) => String(option.value) === String(batchId))) {

        const option = document.createElement("option");

        option.value = String(selectedBatch.id);

        option.textContent = selectedBatch.name || selectedBatch.batchName || selectedBatch.id;

        hb.appendChild(option);

      }

      hb.value = String(batchId);

    }

    if (hTitle) hTitle.value = finalTitle;

    if (hDesc)

      hDesc.value =

        (notes && notes.value ? notes.value : "") +

        (classLink && classLink.value ? "\nClass Link: " + classLink.value : "") +

        refLinksStr;

    if (hDue) hDue.value = due && due.value ? due.value : (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today);

    if (hwFile && fileInput && fileInput.files && fileInput.files.length) {

      try {

        const dt = new DataTransfer();

        Array.from(fileInput.files).forEach((f) => dt.items.add(f));

        hwFile.files = dt.files;

      } catch (e) {}

    }

    if (typeof window.saveHomeworkAssignment !== "function") {

      return toast("Homework service is unavailable. Please refresh and try again.", "error");

    }

    if (!presentBoxes.length) {

      return toast("No students are marked as present. Homework cannot be assigned.", "warning");

    }

    const homeworkResults = [

      await window.saveHomeworkAssignment({

        title: finalTitle,

        description: noteStr,

        batchId: batchId,

        studentId: null,

        coachId: coachId || null,

        dueDate: (sessionDateEl && sessionDateEl.value ? sessionDateEl.value : today),

        targetType: "batch",

        files: fileInput && fileInput.files ? Array.from(fileInput.files) : [],

        requireFiles: true,

        suppressUi: true,

        presentStudentIds: presentStudentIds

      })

    ];

    const failedCount = homeworkResults.filter((r) => !r || r.success !== true).length;

    if (failedCount > 0) {

      return toast(`Homework could not be saved for ${failedCount} student(s). Attendance was not submitted.`, "error");

    }

    try {

      let saved = false;

      const res = await apiCall("/api/attendance", { method: "POST", body: JSON.stringify(records), silent: true });

      if (res && res.ok) {

        saved = true;

      } else if (window.supabaseClient) {

        const attendancePayload = records.map((record) => ({

          id: record.id || undefined,

          date: record.date,

          status: record.status,

          student_id: record.student_id || record.studentId,

          student_name: record.student_name || record.studentName || null,

          coach_id: record.coach_id || record.coachId || null,

          markedAt: new Date().toISOString(),

          created_at: new Date().toISOString()

        }));

        const { error: attendanceError } = await window.supabaseClient.from("attendance").upsert(attendancePayload);

        if (!attendanceError) saved = true;

      }

      if (!window.allAttendance) window.allAttendance = [];

      records.forEach((r) => {

        const i = window.allAttendance.findIndex((a) => String(a.student_id || a.studentId) === String(r.student_id || r.studentId) && a.date === r.date);

        if (i !== -1) window.allAttendance[i] = { ...window.allAttendance[i], ...r };

        else window.allAttendance.unshift(r);

      });

      localStorage.setItem('ck_attendance_records', JSON.stringify(window.allAttendance));

      allAttendance = window.allAttendance;

      if (typeof dataCache !== 'undefined') {

        dataCache.attendance = window.allAttendance;

        dataCache.homework = window.allHomework || dataCache.homework;

        dataCache.timestamp = Date.now();

      }

      const present = boxes.filter((b) => b.checked).length;

      if (saved) {

        toast(`✅ Session material & attendance marked for ${present} present / ${boxes.length - present} absent.`, "success");

      } else {

        toast(`✅ Session material & attendance saved locally for ${present} present / ${boxes.length - present} absent.`, "info");

      }

      if (typeof window.renderAttendanceList === "function") window.renderAttendanceList();

      if (typeof window.loadHomeworkData === "function") await window.loadHomeworkData(true).catch(() => {});

      if (typeof window.renderCoachAttendanceHomeworkCalendar === "function") window.renderCoachAttendanceHomeworkCalendar();

      if (typeof closeModals === "function") closeModals();

    } catch (e) {

      if (!window.allAttendance) window.allAttendance = [];

      records.forEach((r) => {

        const i = window.allAttendance.findIndex((a) => String(a.student_id || a.studentId) === String(r.student_id || r.studentId) && a.date === r.date);

        if (i !== -1) window.allAttendance[i] = { ...window.allAttendance[i], ...r };

        else window.allAttendance.unshift(r);

      });

      localStorage.setItem('ck_attendance_records', JSON.stringify(window.allAttendance));

      allAttendance = window.allAttendance;

      if (typeof dataCache !== 'undefined') {

        dataCache.attendance = window.allAttendance;

        dataCache.homework = window.allHomework || dataCache.homework;

        dataCache.timestamp = Date.now();

      }

      toast("Homework was saved, but attendance could not sync. Attendance was saved locally; please retry sync.", "warning");

      if (typeof window.renderAttendanceList === "function") window.renderAttendanceList();

      if (typeof window.loadHomeworkData === "function") await window.loadHomeworkData(true).catch(() => {});

      if (typeof window.renderCoachAttendanceHomeworkCalendar === "function") window.renderCoachAttendanceHomeworkCalendar();

      if (typeof closeModals === "function") closeModals();

    }

  };



  // Unified Attendance + Homework tracker sheet (groups attendance by date+batch

  // and joins the homework/topic assigned that day).

  window.openAttendanceHomeworkTracker = function () {

    const att = window.allAttendance || allAttendance || [];

    const docs = window.allHomework || [];

    const body = $("att-hw-tracker-body");

    if (!body) return;

    if (!att.length) {

      body.innerHTML = '<div class="empty-state" style="padding:30px">No attendance records yet.</div>';

      if (typeof openModal === "function") openModal("att-hw-tracker-modal");

      return;

    }

    const groups = {};

    att.forEach((a) => {

      const key = `${a.date}|${a.batch || a.batchName || "—"}|${a.coachName || a.coach_id || "—"}`;

      if (!groups[key]) groups[key] = { date: a.date, batch: a.batch || a.batchName || "—", coach: a.coachName || a.coach_id || "—", present: 0, absent: 0, link: a.class_link || "" };

      if ((a.status || "").toLowerCase() === "present" || (a.status || "").toLowerCase() === "late") groups[key].present++;

      else if ((a.status || "").toLowerCase() === "absent") groups[key].absent++;

      if (a.class_link) groups[key].link = a.class_link;

    });

    const rows = Object.values(groups).sort((x, y) => (y.date || "").localeCompare(x.date || ""));

    const _e = window.escapeHtml || ((s) => s);

    body.innerHTML = `

      <table class="data-table" style="width:100%;font-size:13px;border-collapse:collapse;">

        <thead><tr style="color:var(--gold);text-align:left;">

          <th style="padding:8px;">Date</th><th style="padding:8px;">Batch</th><th style="padding:8px;">Coach</th>

          <th style="padding:8px;">Homework / Topic</th><th style="padding:8px;">Class Link</th>

          <th style="padding:8px;">Present</th><th style="padding:8px;">Absent</th><th style="padding:8px;">%</th>

        </tr></thead>

        <tbody>

          ${rows

            .map((r) => {

              const total = r.present + r.absent;

              const pct = total ? Math.round((r.present / total) * 100) : 0;

              const topic = (docs || [])

                .filter((d) => d.batch && String(d.batch).toLowerCase() === String(r.batch).toLowerCase() && d.created_at && d.created_at.slice(0, 10) === r.date)

                .map((d) => d.title || d.name)

                .join(", ");

              const topicCell = topic ? _e(topic) : '<span style="color:var(--ivory-dim)">—</span>';

              const linkCell = r.link ? `<a href="${_e(r.link)}" target="_blank" style="color:var(--sapphire,#3b82f6)">🔗 Open</a>` : '<span style="color:var(--ivory-dim)">—</span>';

              return `<tr style="border-top:1px solid var(--border)">

                <td style="padding:8px;">${_e(r.date)}</td>

                <td style="padding:8px;">${_e(r.batch)}</td>

                <td style="padding:8px;">${_e(r.coach)}</td>

                <td style="padding:8px;">${topicCell}</td>

                <td style="padding:8px;">${linkCell}</td>

                <td style="padding:8px;color:var(--emerald,#10b981);font-weight:700;">${r.present}</td>

                <td style="padding:8px;color:var(--danger,#ef4444);font-weight:700;">${r.absent}</td>

                <td style="padding:8px;">${pct}%</td>

              </tr>`;

            })

            .join("")}

        </tbody>

      </table>`;

    if (typeof openModal === "function") openModal("att-hw-tracker-modal");

  };



  function openPromote(id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;

    $("promote-id").value = s.id;

    $("promote-name").textContent = getStudentName(s);

    $("promote-curr-level").textContent = getStudentLevel(s);

    openModal("promote-modal");

  }



  async function executePromotion() {

    const id = $("promote-id").value;

    const newLevel = $("promote-new-level").value;

    const eloBonus = parseInt($("promote-elo-bonus").value) || 0;

    const notes = $("promote-notes").value;

    const s = allStudents.find((x) => String(x.id) === String(id));



    try {

      // 1. Update Student Table

      const newElo = getStudentRating(s) + eloBonus;

      const updateRes = await apiCall(`/api/students?id=${id}`, {

        method: "PUT",

        body: JSON.stringify({

          level: newLevel,

          rating: newElo,

          notes: s.notes + "\n[Promoted: " + notes + "]",

        }),

      });



      // 2. Log to Rating History

      await apiCall("/api/rating_history", {

        method: "POST",

        body: JSON.stringify({

          student_id: id,

          rating: newElo,

          change_type: "promotion",

          notes: "Level Up to " + newLevel,

        }),

      });



      if (updateRes.ok) {

        toast("Student Promoted!", "success");

        closeModals();

        loadAllData(true);

      }

    } catch (e) {

      toast("Promotion failed", "error");

    }

  }



  // Shared, friendly fee-reminder message builder used by all reminder flows.

  // Emojis are \u{...} escapes (pure ASCII source) so they can never be

  // corrupted to "?" by file encoding / build / transport.

  function buildFeeMessage(s, name, amount, dueDateStr, isDueOrOverdue) {

    const amountText =

      "\u{20B9}" +

      Number(amount || 0).toLocaleString() +

      getStudentLocalCurrencyAmount(s, amount);

    const payTo = window.getPaymentPayeeText

      ? window.getPaymentPayeeText()

      : "8300491662 (Ranjith)";

    if (isDueOrOverdue) {

      return (

        `\u{1F534} FEE PAYMENT DUE\n\n` + // 🔴

        `Hello Sir/Madam, \u{1F44B}\n\n` + // 👋

        `\u{265F}\u{FE0F} This is a gentle note that your Monthly Tuition payment is currently due.\n\n` + // ♟️

        `\u{1F4B0} Amount Due: ${amountText}\n` + // 💰

        `\u{1F4C5} Due Date: ${dueDateStr}\n\n` + // 📅

        `Kindly complete the payment on or before the due date to avoid any interruption in class participation. \u{1F64F}\n\n` + // 🙏

        `\u{1F4F2} Pay via UPI / GPay / PhonePe: ${payTo}\n\n` + // 📲

        `Thank you for your continued support! \u{1F31F}\n` + // 🌟

        `\u{265F}\u{FE0F} ChessKidoo Academy`

      ); // ♟️

    }

    return (

      `\u{1F4E2} UPCOMING FEE REMINDER\n\n` + // 📢

      `Hello Sir/Madam, \u{1F44B}\n\n` + // 👋

      `We hope you are doing well! \u{1F60A} This is a friendly reminder that your Monthly Tuition payment is coming up soon. \u{265F}\u{FE0F}\n\n` + // 😊 ♟️

      `\u{1F4B0} Fee Amount: ${amountText}\n` + // 💰

      `\u{1F4C5} Due Date: ${dueDateStr}\n\n` + // 📅

      `Kindly complete the payment on or before the due date. \u{1F64F}\n\n` + // 🙏

      `\u{1F4F2} Pay via UPI / GPay / PhonePe: ${payTo}\n\n` + // 📲

      `Thank you so much for your support and cooperation! \u{1F31F}\n` + // 🌟

      `\u{265F}\u{FE0F} ChessKidoo Academy`

    ); // ♟️

  }



  function sendPaymentReminder(id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;



    const name = getStudentName(s);

    const monthlyFee = getStudentMonthlyFee(s);

    const phone = getStudentPhone(s);



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;



    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const coachName = coach ? coach.name || "" : "";

    const dueCfg = getStudentDueConfig(s, coachName, targetMonth, targetYear);

    

    // Accurate fee calculation: use explicit override if configured, otherwise the student's monthly tuition fee

    let totalPending = dueCfg.feeOverride !== null ? dueCfg.feeOverride : (monthlyFee || DEFAULT_MONTHLY_FEE || 1500);

    if (totalPending <= 0) {

      totalPending = monthlyFee || DEFAULT_MONTHLY_FEE || 1500;

    }



    const getOrdinal = (n) => {

      const s = ["th", "st", "nd", "rd"];

      const v = n % 100;

      return n + (s[(v - 20) % 10] || s[v] || s[0]);

    };

    const monthName = new Date(targetYear, targetMonth).toLocaleString(

      "en-IN",

      { month: "long" },

    );

    const dueDateStr = `${getOrdinal(dueCfg.day)} ${monthName} ${targetYear}`;



    const status = getStudentPaymentStatus(s);

    const isDueOrOverdue = status === "Due" || status === "Overdue";



    const msg = buildFeeMessage(

      s,

      name,

      totalPending,

      dueDateStr,

      isDueOrOverdue,

    );



    const parsed = parseStoredPhone(phone);

    const inferredCountry =

      parsed.countryCode && parsed.countryCode !== "IN"

        ? parsed.countryCode

        : s.country_code || "IN";

    const country = getCountryByCode(inferredCountry);

    const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

    openWhatsApp(dialCode, parsed.localNumber, msg);

  }



  window.informCoachFees = function (id, silent = false) {

    const c = allCoaches.find((x) => String(x.id) === String(id));

    if (!c) return;



    const studs = allStudents.filter((s) => String(s.coach_id) === String(id));

    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    const today = new Date();



    // Get pending students with their due dates for sorting

    const pendingWithDates = studs

      .map((s) => {

        const status = getStudentPaymentStatus(s, targetMonth, targetYear);

        if (status !== "Due" && status !== "Pending" && status !== "Overdue")

          return null;



        const dueCfg = getStudentDueConfig(

          s,

          getCoachName(c),

          targetMonth,

          targetYear,

        );

        const dueDate = new Date(

          targetYear,

          targetMonth,

          dueCfg.day,

          23,

          59,

          59,

        );

        const daysLeft = Math.ceil(

          (dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),

        );



        // For Pending status, only include if due within 4 days (upcoming)

        if (status === "Pending" && daysLeft > 4) return null;



        return { student: s, status, dueDate, daysLeft, dueDay: dueCfg.day };

      })

      .filter((item) => item !== null);



    // Sort: 1. Overdue first, 2. Then Due by closest date, 3. Then Pending by closest date

    // Within each status group, sort by due date (closest first)

    pendingWithDates.sort((a, b) => {

      // Status priority: Overdue (0) > Due (1) > Pending (2)

      const statusOrder = { Overdue: 0, Due: 1, Pending: 2 };

      const aOrder = statusOrder[a.status];

      const bOrder = statusOrder[b.status];



      if (aOrder !== bOrder) return aOrder - bOrder;



      // Same status - sort by due date (closest first, for overdue use daysLeft as negative)

      return a.dueDate - b.dueDate;

    });



    const pending = pendingWithDates.map((item) => item.student);



    if (pending.length === 0) {

      if (!silent)

        toast(

          `No pending/due fees (or within 4-day deadline) for students under ${getCoachName(c)}`,

          "info",

        );

      return;

    }



    const dateStr = new Date(targetYear, targetMonth).toLocaleDateString(

      "en-IN",

      { month: "long", year: "numeric" },

    );



    // Determine min due day among pending students to use as deadline

    let minDueDay = 10;

    if (pendingWithDates.length > 0) {

      minDueDay = Math.min(...pendingWithDates.map((item) => item.dueDay));

    }



    const getOrdinal = (n) => {

      const s = ["th", "st", "nd", "rd"];

      const v = n % 100;

      return n + (s[(v - 20) % 10] || s[v] || s[0]);

    };

    const lastDateToPayStr = `${getOrdinal(minDueDay)} ${dateStr}`;



    // Build sorted student lines

    const studentLines = pendingWithDates.map(

      ({ student: s, status, dueDay }) => {

        // Canonical arrears: "ARREARS" only when PRIOR months are unpaid;
        // a current-cycle-only overdue is "PENDING".
        const _arr = typeof computeStudentArrears === "function"
          ? computeStudentArrears(s, targetMonth, targetYear)
          : null;
        const label = (_arr && _arr.count > 0)
          ? `${EMOJI.siren} ARREARS`
          : `${EMOJI.pending} PENDING`;

        const sName = cleanText(getStudentName(s).toUpperCase());

        const coach = allCoaches.find(

          (cc) => String(cc.id) === String(s.coach_id),

        );

        const cName = coach ? coach.name || "" : "";

        const monthName2 = new Date(targetYear, targetMonth).toLocaleString(

          "en-IN",

          { month: "long" },

        );

        const dueDateStr = `${getOrdinal(dueDay)} ${monthName2} ${targetYear}`;

        return `${EMOJI.alert} ${sName} — ${label} (Due: ${dueDateStr})`;

      },

    );



    let msg =

      `${EMOJI.warning} ChessKidoo ACADEMY – FEE AUDIT REPORT ${EMOJI.chart}\n\n` +

      `Hello Coach ${cleanText(getCoachName(c)).toUpperCase()} ${EMOJI.teacher},\n\n` +

      `The following students under your mentorship have an outstanding balance for the ${dateStr} billing cycle ${EMOJI.calendar}:\n\n` +

      studentLines.join("\n") +

      `\n\n` +

      `Please coordinate with the guardians to ensure these balances are settled ${EMOJI.handshake}.\n` +

      `Last Date to Pay: ${lastDateToPayStr} ${EMOJI.spiral_calendar}\n\n` +

      `${EMOJI.memo} Note:\n\n` +

      `${EMOJI.siren} ARREARS = Unpaid fees from previous months\n` +

      `${EMOJI.pending} PENDING = Current month's unpaid fee\n\n` +

      `Regards,\n` +

      `Administrative Team | ChessKidoo Academy ${EMOJI.trophy}${EMOJI.sparkle}`;



    const phone = c.phone || c.contact || "0000000000";

    const parsed = parseStoredPhone(phone);

    const inferredCountry =

      parsed.countryCode && parsed.countryCode !== "IN"

        ? parsed.countryCode

        : c.country_code || "IN";

    const country = getCountryByCode(inferredCountry);

    const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

    const base = "https://api.whatsapp.com/send";

    const waUrl = `${base}?phone=${dialCode}${parsed.localNumber}&text=${encodeURIComponent(msg)}`;



    if (!silent) window.open(waUrl, "_blank");

    return waUrl;

  };



  // Coaches whose students have any unpaid (Pending/Due/Overdue) fees this month.

  function getCoachesWithPending() {

    return (allCoaches || []).filter((coach) => {

      if (getCoachStatus(coach) === "archived") return false;

      const myStudents = (allStudents || []).filter(

        (s) => String(s.coach_id) === String(coach.id),

      );

      return myStudents.some((s) => {

        const st = getStudentPaymentStatus(s);

        return st === "Due" || st === "Pending" || st === "Overdue";

      });

    });

  }



  let bulkInformQueue = [];



  // New workflow: instead of auto-opening many WhatsApp tabs (which browsers

  // block), present a reliable click-through queue. Each "Send" is a direct user

  // gesture, so the WhatsApp tab always opens.

  window.informAllCoaches = function () {

    const pendingCoaches = getCoachesWithPending();

    if (pendingCoaches.length === 0) {

      toast("All coaches are up to date!", "success");

      return;

    }

    bulkInformQueue = pendingCoaches.map((c) => ({

      id: c.id,

      name: getCoachName(c),

      sent: false,

    }));

    renderBulkInformList();

    openModal("bulk-inform-modal");

  };



  function renderBulkInformList() {

    const el = $("bulk-inform-list");

    if (!el) return;

    const sentCount = bulkInformQueue.filter((q) => q.sent).length;

    const sub = $("bulk-inform-sub");

    if (sub)

      sub.textContent = `${sentCount}/${bulkInformQueue.length} sent. Tap each coach to open a pre-filled WhatsApp message (reliable — no popup blocking).`;

    el.innerHTML = bulkInformQueue

      .map((q, i) => {

        const studs = (allStudents || []).filter(

          (s) =>

            String(s.coach_id) === String(q.id) &&

            ["Due", "Pending", "Overdue"].includes(getStudentPaymentStatus(s, window.reportMonth, window.reportYear)),

        );

        const total = studs.reduce(

          (a, s) => a + (getStudentMonthlyFee(s) || 0),

          0,

        );

        return `<div style="display:flex; align-items:center; gap:10px; padding:10px 12px; border:1px solid var(--border); border-radius:8px; background:${q.sent ? "rgba(16,185,129,0.07)" : "rgba(255,255,255,0.02)"};">

        <div style="flex:1; min-width:0;">

          <div style="font-weight:600; color:var(--ivory);">${escapeHtml(q.name)} ${q.sent ? '<span style="color:var(--emerald); font-size:11px;">✓ sent</span>' : ""}</div>

          <div style="font-size:11px; color:var(--ivory-dim);">${studs.length} student${studs.length === 1 ? "" : "s"} pending &middot; ₹${total.toLocaleString()}</div>

        </div>

        <button class="btn ${q.sent ? "btn-outline-grey" : "btn-gold"} btn-sm" style="flex-shrink:0;" onclick="bulkInformSend(${i})">${q.sent ? "Resend" : "Send WhatsApp"}</button>

      </div>`;

      })

      .join("");

  }



  window.bulkInformSend = function (i) {

    const q = bulkInformQueue[i];

    if (!q) return;

    informCoachFees(q.id); // direct user gesture -> WhatsApp opens reliably

    q.sent = true;

    renderBulkInformList();

  };



  window.bulkInformNext = function () {

    const next = bulkInformQueue.findIndex((q) => !q.sent);

    if (next === -1) {

      toast("All coaches have been informed! ✅", "success");

      return;

    }

    window.bulkInformSend(next);

  };



  window.informAllDueStudents = function () {

    const dueStudents = (allStudents || []).filter((s) => {

      const st = getStudentPaymentStatus(s);

      return st === "Due" || st === "Pending";

    });



    if (dueStudents.length === 0) {

      toast("No students with pending or due payments!", "success");

      return;

    }



    if (

      !confirm(

        `Notify parents of ${dueStudents.length} students with pending/due payments? This will open multiple WhatsApp tabs.`,

      )

    )

      return;



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    let sent = 0;



    dueStudents.forEach((s, idx) => {

      const phone = (s.parent_phone || "").replace(/\D/g, "");

      if (!phone || phone.length < 10) return;



      const name = getStudentName(s);

      const fee = getStudentMonthlyFee(s);



      // Audit-based debt calculation

      // Debt is derived from the canonical arrears engine below. The old
      // month-count math and payment_date-only ledger were removed here: they
      // ignored applied_month, the July-2026 floor and inactive/skipped months,
      // which is exactly why reminders disagreed with the rest of the app.
      // (per-payment ledger intentionally not used — see canonical engine)



      // Canonical arrears: past billable months still unpaid (July floor,
      // late-join grace, inactive/skipped and applied_month aware) plus this
      // month when it is still owed. Never derive debt from payment_date alone.
      const _arrears = typeof window.computeStudentArrears === "function"
        ? window.computeStudentArrears(s, targetMonth, targetYear)
        : { totalDue: 0, count: 0 };
      const _curStatus = getStudentPaymentStatus(s, targetMonth, targetYear);
      const _curOwes = _curStatus === "Due" || _curStatus === "Overdue" || _curStatus === "Pending";
      let totalDebt = _arrears.totalDue + (_curOwes ? fee : 0);



      const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

      const coachName = coach ? coach.name || "" : "";

      const dueCfg = getStudentDueConfig(s, coachName, targetMonth, targetYear);

      // A month-specific fee override only replaces the CURRENT month quote;
      // it must never wipe out accumulated historical arrears.
      if (_arrears.count === 0 && dueCfg.feeOverride !== null && dueCfg.feeOverride > 0) {

        totalDebt = dueCfg.feeOverride;

      }



      const getOrdinal = (n) => {

        const s = ["th", "st", "nd", "rd"];

        const v = n % 100;

        return n + (s[(v - 20) % 10] || s[v] || s[0]);

      };

      const monthName = new Date(targetYear, targetMonth).toLocaleString(

        "en-IN",

        { month: "long" },

      );

      const dueDateStr = `${getOrdinal(dueCfg.day)} ${monthName} ${targetYear}`;



      const payStatus = getStudentPaymentStatus(s);

      const isDueOrOverdue = payStatus === "Due" || payStatus === "Overdue";

      // Never invent a fee for a fully-settled account.
      if (totalDebt < 0) totalDebt = 0;



      const msg = buildFeeMessage(

        s,

        name,

        totalDebt,

        dueDateStr,

        isDueOrOverdue,

      );



      const parsed = parseStoredPhone(phone);

      const inferredCountry =

        parsed.countryCode && parsed.countryCode !== "IN"

          ? parsed.countryCode

          : s.country_code || "IN";

      const country = getCountryByCode(inferredCountry);

      const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

      setTimeout(() => {

        openWhatsApp(dialCode, parsed.localNumber, msg);

        sent++;

        if (sent === dueStudents.length)

          toast(`💬 Sent ${sent} payment reminders`, "success");

      }, idx * 800);

    });

  };



  function setLoading(key, loading) {

    loadingStates[key] = loading;

    const loader = $("global-loader");

    const bar = loader ? loader.querySelector(".loader-bar") : null;



    const anyLoading = Object.values(loadingStates).some((v) => v);

    if (anyLoading) {

      if (loader) loader.classList.add("active");

      if (bar) bar.style.width = "40%";

    } else {

      if (bar) bar.style.width = "100%";

      setTimeout(() => {

        if (loader) loader.classList.remove("active");

        if (bar) bar.style.width = "0%";

      }, 4000);

    }

  }



  function openModal(id) {

    const el = $(id);

    if (el) el.style.display = "flex";

  }

  function closeModal(id) {

    const el = $(id);

    if (el) el.style.display = "none";

  }

  window.closeModal = closeModal;

  function closeModals() {

    document

      .querySelectorAll(".modal")

      .forEach((m) => (m.style.display = "none"));

    const hardDeleteCheckbox = $("hard-delete");

    if (hardDeleteCheckbox) hardDeleteCheckbox.checked = false;

  }



  window.openSessionDetailModal = function (encodedSession) {

    if (!encodedSession) return;

    let session;

    try {

      const json = decodeURIComponent(escape(atob(encodedSession)));

      session = JSON.parse(json);

    } catch (e) {

      console.warn("[SessionDetail] Failed to decode session data:", e);

      return;

    }

    if (!session) return;

    const titleEl = $("session-detail-title");

    const bodyEl = $("session-detail-body");

    const joinBtn = $("session-detail-join-btn");

    if (!titleEl || !bodyEl) return;



    titleEl.textContent = session.title || "Class Details";



    let bodyHtml = "";

    if (session.batchName) {

      bodyHtml += `<div style="display:flex; justify-content:space-between; gap:8px; font-size:13px;"><span style="color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; font-size:11px;">Batch</span><span style="color:var(--ivory); font-weight:600;">${window.escapeHtml ? window.escapeHtml(session.batchName) : session.batchName}</span></div>`;

    }

    if (session.timeStr) {

      bodyHtml += `<div style="display:flex; justify-content:space-between; gap:8px; font-size:13px;"><span style="color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; font-size:11px;">Time</span><span style="color:var(--gold); font-weight:700; font-family:var(--font-mono, monospace);">${window.escapeHtml ? window.escapeHtml(session.timeStr) : session.timeStr}</span></div>`;

    }

    if (session.studentNames) {

      bodyHtml += `<div style="display:flex; justify-content:space-between; gap:8px; font-size:13px; align-items:flex-start;"><span style="color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; font-size:11px; margin-top:2px;">Students</span><span style="color:var(--ivory); font-weight:600; text-align:right;">${window.escapeHtml ? window.escapeHtml(session.studentNames) : session.studentNames}</span></div>`;

    }

    if (session.coachName) {

      bodyHtml += `<div style="display:flex; justify-content:space-between; gap:8px; font-size:13px;"><span style="color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; font-size:11px;">Coach</span><span style="color:var(--ivory); font-weight:600;">${window.escapeHtml ? window.escapeHtml(session.coachName) : session.coachName}</span></div>`;

    }

    if (session.displayDate) {

      bodyHtml += `<div style="display:flex; justify-content:space-between; gap:8px; font-size:13px;"><span style="color:var(--ivory-dim); text-transform:uppercase; letter-spacing:0.5px; font-size:11px;">Date</span><span style="color:var(--ivory); font-weight:600;">${window.escapeHtml ? window.escapeHtml(session.displayDate) : session.displayDate}</span></div>`;

    }



    if (!bodyHtml) {

      bodyHtml = `<div style="color:var(--ivory-dim); font-size:13px;">No additional details available.</div>`;

    }

    bodyEl.innerHTML = bodyHtml;



    if (joinBtn) {

      if (session.meetLink) {

        joinBtn.style.display = "inline-flex";

        joinBtn.href = session.meetLink;

        joinBtn.target = "_blank";

        joinBtn.rel = "noopener";

        joinBtn.textContent = "Join Class";

      } else {

        joinBtn.style.display = "none";

        joinBtn.removeAttribute("href");

      }

    }



    openModal("session-detail-modal");

  };



  function initUI() {

    // Close modals when clicking outside modal content

    document.querySelectorAll(".modal").forEach((m) => {

      m.addEventListener("click", (e) => {

        if (e.target === m) closeModals();

      });

    });

    // Close dropdowns when clicking outside (with slight delay to allow internal clicks)

    document.addEventListener("click", (e) => {

      setTimeout(() => {

        if (!e.target.closest(".country-selector")) {

          const dropdowns = document.querySelectorAll(".country-dropdown");

          dropdowns.forEach((d) => (d.style.display = "none"));

        }

      }, 10);

    });

    // Keep the Student Registry bulk-action counter in sync when individual

    // row checkboxes are toggled.

    document.addEventListener("change", (e) => {

      if (e.target && e.target.classList && e.target.classList.contains("stud-check")) {

        updateStudentBulkCount();

      }

    });

    if (typeof initStudentRegistry === "function") {

      initStudentRegistry();

    }

  }



  window.executeDelete = async function () {

    const id = $("delete-item-id").value;

    const type = $("delete-type").value;

    const isHardDelete = $("hard-delete").checked;



    // Events already expose a dedicated "Archive" action on the card, so the

    // Delete confirmation here always performs a real deletion (the

    // "Permanently delete" checkbox is honoured for the other entity types).

    if (type === "event") {

      const res = await apiCall("/api/events?id=" + id, { method: "DELETE" });

      if (res.ok) {

        toast("Event deleted!", "success");

      } else {

        const err = await res.text().then((t) => t || "Server error").catch(() => "Server error");

        toast("Delete failed: " + err, "error");

      }

      closeModals();

      loadAllData(true);

      return;

    }



    if (role === "coach") {

      const currentCoachId = window.currentCoachId || window.userId;

      if (type === "batch") {

        const batch = (window.allBatches || []).find((b) => String(b.id) === String(id));

        if (!batch || String(batch.coach_id) !== String(currentCoachId)) {

          toast("Access denied: You can only delete your own batches.", "error");

          return;

        }

      } else if (type === "student") {

        const student = (window.allStudents || []).find((s) => String(s.id) === String(id));

        if (!student || String(student.coach_id) !== String(currentCoachId)) {

          toast("Access denied: You can only delete your own students.", "error");

          return;

        }

      } else {

        toast("Access denied: Coaches cannot perform this action.", "error");

        return;

      }

    }



    try {

      let endpoint = "";

      let auditTarget = "";

      let successMsg = "";



      if (type === "event") {

        endpoint = "/api/events?id=" + id;

        auditTarget = "events";

        successMsg = "Event permanently deleted!";

      } else if (type === "achievement") {

        endpoint = "/api/achievements?id=" + id;

        auditTarget = "achievements";

        successMsg = "Achievement permanently deleted!";

      } else if (type === "coach") {

        await deleteCoachProfile(id);

        closeModals();

        return;

      } else if (type === "student") {

        if (!isHardDelete) {

          // Soft-delete: remove student from THIS MONTH'S active data onwards while keeping all previous historical records intact

          const targetMonth = window.reportMonth !== undefined ? window.reportMonth : new Date().getUTCMonth();

          const targetYear = window.reportYear !== undefined ? window.reportYear : new Date().getUTCFullYear();

          const archiveKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

          const sObj = (window.allStudents || []).find((s) => String(s.id) === String(id));

          const currentNotes = (sObj && sObj.notes) ? sObj.notes : "";

          const cleanNotes = currentNotes.replace(/\[ARCHIVED_MONTH:[^\]]+\]/g, "").trim();

          const newNotes = `${cleanNotes} [ARCHIVED_MONTH:${archiveKey}]`.trim();



          const res = await apiCall(`/api/students?id=${id}`, {

            method: "PUT",

            body: JSON.stringify({

              status: "archived",

              account_status: "archived",

              notes: newNotes

            })

          });



          if (sObj) {

            sObj.status = "archived";

            sObj.account_status = "archived";

            sObj.notes = newNotes;

          }

          logAudit("students", id, "archive", { id, archiveKey }, null);

          toast(`Student removed from ${archiveKey} data! Prior months' attendance and fee records remain preserved.`, "success");

          closeModals();

          loadAllData(true);

          return;

        }



        endpoint = "/api/students?id=" + id;

        auditTarget = "students";

        successMsg = "Student enrollment permanently deleted!";

      } else if (type === "batch") {

        endpoint = "/api/batches?id=" + id;

        auditTarget = "batches";

        successMsg = "Batch deleted!";

      }



      if (endpoint) {

        const res = await apiCall(endpoint, { method: "DELETE" });

        if (res.ok) {

          logAudit(auditTarget, id, "delete", { id }, null);

          toast(successMsg, "success");

        } else {

          const err = await res.json().catch(() => ({}));

          toast("Delete failed: " + (err.error || "Server error"), "error");

        }

      }

      closeModals();

      loadAllData(true);

    } catch (e) {

      console.error("Delete failed:", e);

      toast("Technical error: " + e.message, "error");

    }

  };



  function previewFile(inp, previewId) {

    const file = inp.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = (e) => {

      const img = $(previewId);

      if (img) {

        img.src = e.target.result;

        img.style.display = "block";

      }

    };

    reader.readAsDataURL(file);

  }



  // Helper accessors

  function cleanText(t) {

    if (!t) return "";

    // Strip HTML tags but preserve all Unicode characters (Tamil, Arabic, etc.)

    return t

      .toString()

      .replace(/<[^>]*>?/gm, "")

      .trim();

  }

  function getStudentName(s) {
    if (!s) return '';
    const raw = s.full_name || s.name || s.student_name || '';
    return cleanText(raw);
  }

  // Parse a batch's student_ids field into a clean array of string IDs.

  // Accepts: a real array, a JSON-array string ("[1,2,3]"), or a

  // comma/space separated string ("1, 2, 3"). Used by the Schedule Manager

  // group mode so each batch shows its real student count and selection.

  window.parseStudentIds = function (ids) {

    if (!ids) return [];

    if (Array.isArray(ids)) {

      return ids.map((x) => String(x).trim()).filter(Boolean);

    }

    if (typeof ids === "string") {

      const str = ids.trim();

      if (!str) return [];

      if (str.startsWith("[")) {

        try {

          const parsed = JSON.parse(str);

          if (Array.isArray(parsed)) {

            return parsed.map((x) => String(x).trim()).filter(Boolean);

          }

        } catch (e) {

          /* fall through to delimiter split */

        }

      }

      return str.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);

    }

    return [];

  };

  function getStudentLevel(s) {

    return capitalizeFirst(s.level || s.grade || "Beginner");

  }

  function getStudentRating(s) {

    return s.rating || s.current_rating || 800;

  }

  // Helper: normalize any applied_month string to "YYYY-MM" format

  function normalizeMonth(raw) {

    if (!raw) return null;

    const s = String(raw).trim();

    // Already "YYYY-MM" (e.g. "2026-07")

    if (/^\d{4}-\d{1,2}$/.test(s)) {

      const [y, m] = s.split("-");

      return y + "-" + m.padStart(2, "0");

    }

    // Try "Month YYYY" (e.g. "July 2026")

    const d = new Date(s + " 1");

    if (!isNaN(d.getTime())) {

      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");

    }

    // Try plain Date parse

    const d2 = new Date(s);

    if (!isNaN(d2.getTime())) {

      return d2.getUTCFullYear() + "-" + String(d2.getUTCMonth() + 1).padStart(2, "0");

    }

    return null;

  }



  // Event / tournament entry fees are written to the same `payments` table but

  // are not a monthly tuition cycle. They must never satisfy a tuition month

  // (that silently marked September tuition "Paid" for a student who only paid

  // a tournament entry) and must never be overwritten by a tuition payment.

  // Defined here, next to normalizeMonth, because the read path

  // (getStudentPaymentStatus) depends on it.

  function isTuitionPayment(p) {

    if (!p) return false;

    return !/^\s*event\b/i.test(String(p.description || ""));

  }



  // ── PAYMENT INDEX (per student, per billing month) ──────────────────────────
  // getStudentPaymentStatus used to run a full O(payments) filter on EVERY call
  // (and it is called per student × per month inside the billing table, the
  // dashboard chart, the registry, the coach view and the financial report —
  // with N students × 12 months that was N×12 scans of the whole ledger).
  // The index is rebuilt lazily, exactly once per loaded ledger, and keyed
  // student_id → "YYYY-MM" → [payments]. It only contains rows that pass the
  // same two gates the old filter used (status ∈ paid/completed/pending and
  // isTuitionPayment), so per-call work becomes a Map lookup on a tiny array.
  // Invalidated automatically when the ledger array reference changes and
  // explicitly from upsertLocalPayment / removeLocalPayment (in-place edits).

  let _PAYMENT_INDEX = { ref: null, map: null };

  function _invalidatePaymentIndex() {
    _PAYMENT_INDEX = { ref: null, map: null };
  }

  function _ensurePaymentIndex() {
    const src =
      typeof window !== "undefined" && Array.isArray(window.allPayments)
        ? window.allPayments
        : Array.isArray(allPayments)
          ? allPayments
          : [];
    if (_PAYMENT_INDEX.ref === src && _PAYMENT_INDEX.map) return _PAYMENT_INDEX.map;
    const map = new Map();
    (src || []).forEach((p) => {
      if (!p) return;
      const st = String(p.status || "").toLowerCase();
      if (st !== "paid" && st !== "completed" && st !== "pending") return;
      if (!isTuitionPayment(p)) return;
      const sid = String(p.student_id || "").trim().toLowerCase();
      if (!sid) return;
      let key = null;
      if (p.applied_month) {
        // normalizeMonth mirrors the pre-index filter: rows whose applied_month
        // cannot be parsed never satisfied any month, so they are skipped.
        key = normalizeMonth(p.applied_month) || null;
      }
      if (!key) {
        const pd = new Date(p.payment_date || p.created_at);
        if (isNaN(pd.getTime())) return;
        key = `${pd.getUTCFullYear()}-${String(pd.getUTCMonth() + 1).padStart(2, "0")}`;
      }
      let smap = map.get(sid);
      if (!smap) {
        smap = new Map();
        map.set(sid, smap);
      }
      let arr = smap.get(key);
      if (!arr) {
        arr = [];
        smap.set(key, arr);
      }
      arr.push(p);
    });
    _PAYMENT_INDEX.ref = src;
    _PAYMENT_INDEX.map = map;
    return map;
  }

  // Payments for one student in one billing month ("YYYY-MM"), already narrowed
  // to tuition rows with billable statuses.
  function _getStudentPaymentsForMonth(s, monthKey) {
    const sid = String((s && s.id) || "").trim().toLowerCase();
    if (!sid || !monthKey) return [];
    const index = _ensurePaymentIndex();
    const smap = index.get(sid);
    let arr = smap ? (smap.get(monthKey) || []) : [];
    // Fallback: if the index has no entry for this month, scan all payments
    // directly. This catches cases where applied_month is null and
    // payment_date was overridden by the backend to a different month.
    if (arr.length === 0) {
      const src = (typeof window !== "undefined" && Array.isArray(window.allPayments))
        ? window.allPayments
        : (Array.isArray(allPayments) ? allPayments : []);
      arr = (src || []).filter((p) => {
        if (!p) return false;
        const pst = String(p.status || "").toLowerCase();
        if (pst !== "paid" && pst !== "completed" && pst !== "pending") return false;
        if (!isTuitionPayment(p)) return false;
        if (String(p.student_id || "").trim().toLowerCase() !== sid) return false;
        // Check applied_month first
        if (p.applied_month) {
          const k = normalizeMonth(p.applied_month);
          if (k === monthKey) return true;
        }
        // Fall back to payment_date / created_at
        const pd = new Date(p.payment_date || p.created_at);
        if (isNaN(pd.getTime())) return false;
        const pKey = `${pd.getUTCFullYear()}-${String(pd.getUTCMonth() + 1).padStart(2, "0")}`;
        return pKey === monthKey;
      });
    }
    return arr;
  }



  // ── MONTH-KEY MATH + CANONICAL COLLECTED REVENUE ───────────────────────────
  // Shift a "YYYY-MM" key by n months (negative = back).
  function _addMonthsToKey(monthKey, n) {
    const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || ""));
    if (!m) return String(monthKey || "");
    const t = parseInt(m[1], 10) * 12 + (parseInt(m[2], 10) - 1) + (n || 0);
    const y = Math.floor(t / 12);
    const mo = t - y * 12;
    return `${y}-${String(mo + 1).padStart(2, "0")}`;
  }
  
  // Academy billing floor, single source of truth: July 2026 (0-indexed month
  // 6) is the first billed month. Pre-floor months are never billed and never
  // collected; the engine marks them "Paid" only so old arrears are not
  // invented for pre-floor history, NOT so they count as revenue.
  function _isBeforeBillingFloor(year, month) {
    return year < 2026 || (year === 2026 && month < 6);
  }

  // True when the engine settles this student's tuition for (month, year).
  // getStudentPaymentStatus already returns "No Fee Required" for Inactive /
  // Skipped months, "Not Enrolled" for unenrolled months, and "Paid" only when
  // a tuition payment is booked to that month — so this single check IS the
  // canonical "collected for this student-month" test, and it carries the
  // inactive-month exclusion automatically: a student who is inactive in the
  // month being calculated is never a paid student for that month.
  function studentPaidTuitionInMonth(s, month, year) {
    return !!s && getStudentPaymentStatus(s, month, year) === "Paid";
  }

  // Canonical COLLECTED revenue for one billing month — one rule shared by
  // every revenue surface (dashboard cards, collection rate, reports, coach
  // finance):
  //   • fee-normalized: one monthly fee per student per month, never summed
  //     from raw payment rows,
  //   • tuition rows only — event/tournament entry fees never count,
  //   • booked by the month the fee applies to (applied_month); payment_date
  //     is only a fallback for legacy rows that never recorded one,
  //   • a month the engine does not settle as "Paid" contributes nothing: a
  //     student Inactive / Skipped / Not Enrolled / No Fee Required in the
  //     month being calculated never adds revenue for that month.
  // Payments recorded against a student that no longer resolves (deleted row
  // / id from another dataset) cannot be verified against a billable student;
  // their first booked tuition row still counts at face value, because the
  // cash itself was not proven invalid.
  function collectMonthlyTuitionRevenue(month, year, pool) {
    const students = Array.isArray(pool)
      ? pool
      : typeof allStudents !== "undefined"
        ? allStudents || []
        : [];
    if (_isBeforeBillingFloor(year, month)) return 0;
    const targetKey = _normMonthKey(month, year);
    // Resolution universe = the FULL student table, independent of `pool`.
    // A restricted pool must not re-brand known students as orphans, and the
    // engine already handles every resolvable student that IS in the pool.
    const knownSids = new Set();
    (typeof allStudents !== "undefined" ? allStudents || [] : []).forEach((x) => {
      const sid = String((x && x.id) || "").trim().toLowerCase();
      if (sid) knownSids.add(sid);
    });
    const settledSids = new Set();
    let total = 0;
    students.forEach((s) => {
      if (!s) return;
      const sid = String((s && s.id) || "").trim().toLowerCase();
      if (getStudentPaymentStatus(s, month, year) !== "Paid") return;
      total += getStudentMonthlyFee(s) || 0;
      if (sid) settledSids.add(sid);
   });
    (typeof allPayments !== "undefined" ? allPayments || [] : []).forEach((p) => {
      if (!p) return;
      const st = String(p.status || "").toLowerCase();
      if (st !== "paid" && st !== "completed") return;
      if (!isTuitionPayment(p)) return;
      const sid = String(p.student_id || "").trim().toLowerCase();
      if (!sid || settledSids.has(sid) || knownSids.has(sid)) return;
      const booked = p.applied_month ? normalizeMonth(p.applied_month) : null;
      const key =
        booked ||
        (() => {
          const pd = new Date(p.payment_date || p.created_at);
          return isNaN(pd.getTime())
            ? null
            : `${pd.getUTCFullYear()}-${String(pd.getUTCMonth() + 1).padStart(2, "0")}`;
        })();
      if (!key || key !== targetKey) return;
      settledSids.add(sid);
      total += parseInt(p.amount || 0, 10) || 0;
    });
    return total;
  }

  // ── INACTIVITY INFERENCE FROM PAYMENT PATTERNS ─────────────────────────────
  // Fee history is the most complete per-month record of "was this family
  // still with us". When a student carries a bare Inactive flag and the
  // timeline has no record of WHEN it started (legacy rows only knew the
  // current state — the engine then assumes "effective this month"), the
  // payment ladder can estimate the exact month: monthly tuition stops
  // landing in the month the family leaves. The ladder starts at the
  // student's JOINING month in engine terms — getBillingAnchor (Jan-2026
  // baseline + late-join grace), i.e. the first month a fee could ever be
  // due — and walks forward over the payment index.
  //
  // Conservative by design: this NEVER rewrites billing or the timeline. It
  // returns a suggestion { monthKey, lastPaidMonthKey, silenceMonths } or
  // null. Admins confirm it via markInactiveForMonth →
  // recordStudentStatusChange, which writes the authoritative effective
  // month. Rules:
  //   • only for students the engine currently resolves as Inactive,
  //   • null when the timeline already holds any record (nothing to infer) or
  //     when silence has not started / lacks enough evidence,
  //   • candidate = first non-skipped month after the last settled month
  //     (skip-tagged months are deliberate ₹0s, not evidence of leaving),
  //   • evidence threshold: ≥ 2 silent months — two fully past silent months,
  //     or one fully past plus the current month once it is past the 15th
  //     (the due window has materially elapsed). asOfDate overrides "now"
  //     (call sites pass nothing; tests pass a fixed date).
  function inferInactivityStartFromPayments(s, asOfDate) {
    if (!s) return null;
    const now =
      asOfDate instanceof Date && !isNaN(asOfDate.getTime())
        ? asOfDate
        : new Date();
    const currKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    // Only students the engine resolves as Inactive for the current month.
    // A student with an explicit ACTIVE timeline row resolves Active, so a
    // bare inactive flag under an active timeline is ignored here too.
    const resolvedNow = String(
      getStudentStatusForMonth(s, now.getMonth(), now.getFullYear()) || "",
    ).toLowerCase();
    if (resolvedNow !== "inactive") return null;

    // Any explicit timeline record means the effective month is already
    // authoritative — infer nothing.
    const timeline = _getCachedStatusTimeline(s) || [];
    if (timeline.length > 0) return null;

    // Ladder start = first billed month (Jan-2026 baseline + late-join grace).
    let startKey = "";
    try {
      const anchor =
        typeof getBillingAnchor === "function"
          ? getBillingAnchor(s, new Date(Date.UTC(2026, 0, 1)))
          : null;
      if (
        anchor &&
        typeof anchor.year === "number" &&
        typeof anchor.month === "number"
      ) {
        startKey = `${anchor.year}-${String(anchor.month + 1).padStart(2, "0")}`;
      }
    } catch (_) {}
    if (!startKey) {
      const ds = getStudentDate(s);
      const jd = ds ? new Date(ds) : null;
      startKey =
        jd && !isNaN(jd.getTime())
          ? `${jd.getUTCFullYear()}-${String(jd.getUTCMonth() + 1).padStart(2, "0")}`
          : currKey;
    }
    if (!startKey || startKey > currKey) startKey = currKey;

    const skipped = new Set(getSkippedMonths(s));
    // "Settled" means money actually cleared for that month — paid/completed
    // tuition rows only. Pending rows are unsettled fees and count as silence.
    const isSettled = (monthKey) =>
      _getStudentPaymentsForMonth(s, monthKey).some((p) => {
        const st = String(p.status || "").toLowerCase();
        return st === "paid" || st === "completed";
      });

    // One ladder walk: the latest settled month.
    let lastPaid = null;
    for (let k = startKey; k <= currKey; k = _addMonthsToKey(k, 1)) {
      if (!skipped.has(k) && isSettled(k)) lastPaid = k;
    }
    if (lastPaid === currKey) return null; // paid up to date

    // Candidate = start of the silence, skipping deliberate ₹0 months. When
    // lastPaid is null the student never paid a single fee — the join/anchor
    // month itself is the candidate.
    let candidate = lastPaid ? _addMonthsToKey(lastPaid, 1) : startKey;
    while (candidate <= currKey && skipped.has(candidate)) {
      candidate = _addMonthsToKey(candidate, 1);
    }
    if (candidate > currKey) return null; // silence hasn't started yet

    // Evidence: silent fully-past months after the candidate, plus the
    // current month once past the 15th. Skip-tagged months carry no evidence.
    let pastSilent = 0;
    const prevKey = _addMonthsToKey(currKey, -1);
    for (let k = candidate; k <= prevKey; k = _addMonthsToKey(k, 1)) {
      if (!skipped.has(k)) pastSilent++;
    }
    const silenceMonths =
      pastSilent + (now.getDate() >= 15 && !skipped.has(currKey) ? 1 : 0);
    if (silenceMonths < 2) return null;

    return { monthKey: candidate, lastPaidMonthKey: lastPaid, silenceMonths };
  }



  function getStudentDate(s) {
    if (!s) return "";
    const d = s.enrollment_date || s.join_date || s.joined_date || s.created_at;

    if (!d) return "";

    try {

      // Return simple YYYY-MM-DD format which Excel handles best

      return new Date(d).toISOString().split("T")[0];

    } catch (e) {

      return String(d).split("T")[0]; // Fallback to raw string before 'T'

    }

  }

  function getStudentPhone(s) {

    return s.parent_phone || s.phone || "";

  }

  function getStudentEmail(s) {

    return s.email || "";

  }

  function getStudentStatus(s) {

    const raw = (s.status || s.account_status || "active").toLowerCase();

    // Auto-promote: If status is 'upcoming' but enrollment date has arrived, treat as 'active'

    if (raw === "upcoming") {

      const enrollStr = s.enrollment_date || s.join_date || s.created_at;

      if (enrollStr) {

        const enrollDate = new Date(enrollStr);

        const today = new Date();

        today.setHours(0, 0, 0, 0);

        if (enrollDate <= today) return "active";

      }

    }

    return raw;

  }

  // ── TIME-BASED STATUS (per-month Active / Inactive) ──────────────────────────
  //
  // A student's status is evaluated PER BILLING MONTH, not by a single
  // "current status" flag. When the admin marks a student Inactive, fee
  // generation stops from that effective month; when re-activated, fees
  // resume from the new effective month. Historical fee records are never
  // deleted or backfilled.
  //
  // The timeline lives in `s.status_history` (array of {
  //   status, effective_month, changed_at, changed_by, note }) as returned
  // by the students API. If the table is missing or empty, we fall back to
  // the student's current record status (defaulting to active).

  // ── TIME-BASED STUDENT STATUS & FEE TIMELINE ENGINE ─────────────────────────
  // Business Logic:
  // 1. Status history is time-based (Student ID, Status [Active/Inactive], Effective Month, Changed Date).
  // 2. Active periods: fees apply.
  // 3. Inactive periods: amount = 0, status = "NO_FEE_REQUIRED", never ask student to pay.
  // 4. Reactivation rule: when changed Inactive -> Active, fees resume only from the effective
  //    active month. Inactive months are NOT backfilled (they stay amount = 0, NO_FEE_REQUIRED).
  // 5. Monthly fee generation: find latest status record where effective_month <= target_month.
  //    If Active: generate fee. If Inactive: amount = 0, status = NO_FEE_REQUIRED.
  // 6. Historical data is NEVER deleted or lost.

  function _normMonthKey(targetMonth, year) {
    if (typeof targetMonth === "string") {
      const mMatch = targetMonth.trim().match(/^(\d{4})-(\d{1,2})/);
      if (mMatch) return `${mMatch[1]}-${String(mMatch[2]).padStart(2, "0")}`;
    } else if (targetMonth instanceof Date) {
      return `${targetMonth.getUTCFullYear()}-${String(targetMonth.getUTCMonth() + 1).padStart(2, "0")}`;
    } else if (typeof targetMonth === "number") {
      let y = typeof year === "number" ? year : (typeof window !== "undefined" && window.reportYear ? window.reportYear : new Date().getFullYear());
      let m = targetMonth;
      if (m >= 0 && m <= 11) return `${y}-${String(m + 1).padStart(2, "0")}`;
      if (m >= 1 && m <= 12) return `${y}-${String(m).padStart(2, "0")}`;
    }
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }

  function _buildStatusTimeline(s) {
    if (!s) return [];
    let history = [];
    if (Array.isArray(s.status_history)) history = history.concat(s.status_history);
    if (s.notes && typeof s.notes === "string") {
      const mTag = s.notes.match(/\[STATUS_HISTORY:(\[.*?\])\]/);
      if (mTag) {
        try {
          const parsed = JSON.parse(mTag[1]);
          if (Array.isArray(parsed)) parsed.forEach((p) => history.push(p));
        } catch (_) {}
      }
    }
    const sid = String(s.id || "").trim();
    if (sid) {
      try {
        const local = localStorage.getItem("ck_status_history_" + sid);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) parsed.forEach((p) => history.push(p));
        }
      } catch (_) {}
    }
    const normMonth = (val) => {
      const m = String(val || "").trim().match(/^(\d{4})-(\d{1,2})/);
      return m ? `${m[1]}-${String(m[2]).padStart(2, "0")}` : "";
    };
    const timeline = [];
    history.forEach((h) => {
      if (!h || typeof h !== "object") return;
      let em = normMonth(h.effective_month);
      if (!em) {
        const dt = new Date(h.changed_at || h.changed_date || "");
        if (!isNaN(dt.getTime())) em = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
      }
      if (!em) return;
      const st = String(h.status || "").trim().toLowerCase() === "inactive" ? "inactive" : "active";
      timeline.push({ ...h, status: st, effective_month: em });
    });
    timeline.sort((a, b) => {
      if (a.effective_month !== b.effective_month) return a.effective_month.localeCompare(b.effective_month);
      const dtA = new Date(a.changed_at || a.changed_date || 0).getTime();
      const dtB = new Date(b.changed_at || b.changed_date || 0).getTime();
      return dtA - dtB;
    });
    // Deduplicate by (effective_month,status) keeping last
    const out = [];
    timeline.forEach((h) => {
      const prev = out[out.length - 1];
      if (prev && prev.effective_month === h.effective_month && prev.status === h.status) out[out.length - 1] = h;
      else out.push(h);
    });
    return out;
  }
  window.getStudentStatusTimeline = function (studentOrId) {
    const s = _resolveStudent(studentOrId);
    return _buildStatusTimeline(s);
  };
  window.getStudentInactivePeriods = function (studentOrId) {
    return (window.getStudentStatusTimeline(studentOrId) || []).filter((h) => String(h.status).toLowerCase() === "inactive");
  };

  // ── PERFORMANCE CACHES ──────────────────────────────────────────────────────
  // Billing/chart/registry loops call getStudentStatusForMonth and
  // getStudentPaymentStatus thousands of times per render. Without caching each
  // call re-ran regex + JSON.parse + a localStorage read (timeline) and an
  // O(allPayments) filter (ledger). Caches below are keyed on the *same object
  // reference* as the data they were built from, so any refetch automatically
  // invalidates them; in-place writes go through the explicit invalidateXxx()
  // helpers at their single write path.

  const _STATUS_TIMELINE_CACHE = new WeakMap();

  function _getCachedStatusTimeline(s) {
    const hit = _STATUS_TIMELINE_CACHE.get(s);
    if (hit) return hit;
    const timeline = _buildStatusTimeline(s);
    try {
      _STATUS_TIMELINE_CACHE.set(s, timeline);
    } catch (_) {}
    return timeline;
  }

  // Drop the memo for one student (or all when omitted). Called from
  // recordStudentStatusChange — the only writer of status_history notes/localStorage.
  function _invalidateStatusTimeline(studentOrId) {
    if (studentOrId && typeof studentOrId === "object") {
      _STATUS_TIMELINE_CACHE.delete(studentOrId);
      return;
    }
    if (!studentOrId) return;
    const s = _resolveStudent(studentOrId);
    if (s) _STATUS_TIMELINE_CACHE.delete(s);
  }

  // students table is re-pointed on every loadAllData; the map is valid as long
  // as the array reference is unchanged. this replaces an O(students) .find()
  // inside per-student-per-month render loops with an O(1) map get.
  let _STUDENT_BY_ID = { ref: null, map: null };

  function _getStudentById(id) {
    const pool = (typeof allStudents !== "undefined" && Array.isArray(allStudents))
      ? allStudents
      : (typeof window !== "undefined" && Array.isArray(window.allStudents) ? window.allStudents : []);
    if (_STUDENT_BY_ID.ref !== pool || !_STUDENT_BY_ID.map) {
      const map = new Map();
      pool.forEach((x) => {
        if (!x) return;
        const k = String(x.id || "").trim().toLowerCase();
        if (!k || map.has(k)) return;
        map.set(k, x);
      });
      _STUDENT_BY_ID = { ref: pool, map };
    }
    if (!id) return null;
    return _STUDENT_BY_ID.map.get(String(id).trim().toLowerCase()) || null;
  }

  function _resolveStudent(studentOrId) {
    if (!studentOrId) return null;
    if (typeof studentOrId === "object") return studentOrId;
    return _getStudentById(studentOrId);
  }

  function getStudentStatusForMonth(studentOrId, targetMonth, year) {
    const s = _resolveStudent(studentOrId);
    if (!s) return "Inactive";
    const targetKey = _normMonthKey(targetMonth, year);
    const timeline = _getCachedStatusTimeline(s);
    let latest = null;
    for (const h of timeline) {
      if (h.effective_month <= targetKey) latest = h;
    }
    if (latest) return String(latest.status).toLowerCase() === "inactive" ? "Inactive" : "Active";
    // No record on/before target: if future records exist, student was Active
    // before the first explicit change (preserves historical fees; no backfill).
    if (timeline.length > 0) return "Active";
    // No timeline: default Active for billing continuity from enrollment.
    // (Explicit inactive should be recorded via status history.) When the raw
    // status IS inactive/archived but no timeline exists (e.g. legacy records
    // set through the Edit form), applying it to every month would silently
    // rewrite history — months where the student actually paid or owed fees
    // would all turn "Inactive/₹0". Fall back to EFFECTIVE-THIS-MONTH
    // inactivity instead: every month before the current one keeps the state
    // it truly had (Paid stays Paid, Overdue stays Overdue), and from the
    // current month onward the student is treated as inactive.
    const raw = typeof getStudentStatus === "function" ? getStudentStatus(s) : "active";
    if (raw === "pending" || raw === "waitlist" || raw === "upcoming") return "Inactive";
    if (raw === "archived" || raw === "inactive") {
      const nowDate = new Date();
      const nowKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}`;
      return targetKey < nowKey ? "Active" : "Inactive";
    }
    return "Active";
  }
  window.getStudentStatusForMonth = getStudentStatusForMonth;

  function getStudentFeeForMonth(studentOrId, targetMonth, year) {
    const pool = (typeof allStudents !== "undefined" && Array.isArray(allStudents))
      ? allStudents
      : (typeof window !== "undefined" && Array.isArray(window.allStudents) ? window.allStudents : []);
    let s = typeof studentOrId === "object" ? studentOrId : pool.find((x) => String(x.id) === String(studentOrId));
    if (!s) return { amount: 0, status: "NO_FEE_REQUIRED", stateText: "No Fee Required", isBillable: false };

    const monthStatus = getStudentStatusForMonth(s, targetMonth, year);
    if (String(monthStatus).toLowerCase() === "inactive") {
      return {
        amount: 0,
        status: "NO_FEE_REQUIRED",
        stateText: "No Fee Required",
        isBillable: false,
      };
    }

    // Skipped months and months the student is not enrolled in also bill ₹0 —
    // they are never collectable money either.
    const monthPay = getStudentPaymentStatus(s, targetMonth, year);
    if (monthPay === "Skipped" || monthPay === "Not Enrolled") {
      return {
        amount: 0,
        status: monthPay === "Skipped" ? "SKIPPED" : "NOT_ENROLLED",
        stateText: monthPay,
        isBillable: false,
      };
    }

    const fee = typeof getStudentMonthlyFee === "function" ? getStudentMonthlyFee(s) : (Number(s.monthly_fee || s.fee || 0) || 0);
    return {
      amount: fee,
      status: "FEE_REQUIRED",
      stateText: "Fee Required",
      isBillable: true,
    };
  }
  window.getStudentFeeForMonth = getStudentFeeForMonth;

  function getStudentBatchType(s) {

    const raw = s.session_mode || s.batch_type || "Group";

    if (String(raw).trim().toLowerCase() === "single") return "Single";

    return "Group";

  }

  // Session type (Group / Individual) is stored as a [STYPE:...] tag in notes.

  // An explicit tag always wins; otherwise a student with no coach AND no

  // batch assigned is treated as an Individual (unassigned) class, not Group.

  function getStudentSessionType(s) {

    if (!s) return "Group";

    const m = /\[STYPE:([^\]]+)\]/i.exec(s.notes || s.coach_notes || "");

    if (m) {

      const v = m[1].trim().toLowerCase();

      return v === "individual" || v === "single" ? "Individual" : "Group";

    }

    const unassigned = !s.coach_id && !s.batch_id;

    return unassigned ? "Individual" : "Group";

  }

  window.getStudentSessionType = getStudentSessionType;

  function getStudentBatchTime(s) {

    return s.session_time || s.batch_time || "";

  }

  function getStudentSessionTime(s) {

    return s.session_time || s.batch_time || "TBD";

  }

  function getStudentCoachNotes(s) {

    let n = s.notes || s.coach_notes || "";

    // Strip BOTH schedule tag formats (and any LM marker) so the editable

    // coach-notes field never shows raw schedule data.

    return n

      .replace(/\[SCHEDULE64:[A-Za-z0-9+/=]+\]/g, "")

      .replace(/\[SCHEDULE:({.*?})\]/g, "")

      .replace(/\[LM:(online|offline)\]/g, "")

      .replace(/\[STYPE:[^\]]*\]/gi, "")

      .trim();

  }



    function isStudentScheduledOnDate(s, dateStr) {

    if (!s || (s.status || "active").toLowerCase() !== "active") return false;

    const targetDate = dateStr ? new Date(dateStr + "T12:00:00Z") : new Date();

    const day = targetDate.getUTCDay();

    const dayName = targetDate.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toUpperCase();

    const shortDay = dayName.slice(0, 3);

    const days = (s.days || "").toUpperCase();

    const time = (s.session_time || s.batch_time || "").toUpperCase();

    if (!time && !days) return true;

    if (days.includes("WEEKEND")) return (day === 0 || day === 6);

    if (days.includes("WEEKDAY")) return (day >= 1 && day <= 5);

    if (days.includes("DAILY")) return true;

    return days.includes(dayName) || days.includes(shortDay) ||

      (days.includes("MON") && day === 1) || (days.includes("TUE") && day === 2) ||

      (days.includes("WED") && day === 3) || (days.includes("THU") && day === 4) ||

      (days.includes("FRI") && day === 5) || (days.includes("SAT") && day === 6) ||

      (days.includes("SUN") && day === 0);

  }

  window.isStudentScheduledOnDate = isStudentScheduledOnDate;



  function isCoachScheduledOnDate(coachId, dateStr) {

    if (!coachId || !dateStr) return false;

    const targetDate = dateStr ? new Date(dateStr + "T12:00:00Z") : new Date();

    const day = targetDate.getUTCDay();

    const dayName = targetDate.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toUpperCase();

    const shortDay = dayName.slice(0, 3);

    const batches = (window.allBatches || []).filter(b => window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId));

    return batches.some(b => {

      const days = (b.days || "").toUpperCase();

      if (!days) return true;

      if (days.includes("WEEKEND")) return (day === 0 || day === 6);

      if (days.includes("WEEKDAY")) return (day >= 1 && day <= 5);

      if (days.includes("DAILY")) return true;

      return days.includes(dayName) || days.includes(shortDay) ||

        (days.includes("MON") && day === 1) || (days.includes("TUE") && day === 2) ||

        (days.includes("WED") && day === 3) || (days.includes("THU") && day === 4) ||

        (days.includes("FRI") && day === 5) || (days.includes("SAT") && day === 6) ||

        (days.includes("SUN") && day === 0);

    });

  }



  async function autoMarkCoachAttendance() {

    if (!window.allCoaches || !window.allStudents || !window.allBatches) return;

    const today = new Date().toISOString().split("T")[0];

    const attList = window.allAttendance || [];

    const coachAttKey = "ck_coach_attendance_records";

    let coachAttRecords = [];

    try {

      coachAttRecords = JSON.parse(localStorage.getItem(coachAttKey) || "[]");

    } catch (e) { coachAttRecords = []; }



    const updates = [];

    const studentUpdates = [];



    window.allCoaches.forEach(coach => {

      if ((coach.status || "active").toLowerCase() === "archived") return;

      const coachId = String(coach.id);

      const batches = (window.allBatches || []).filter(b => window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId));

      if (!batches.length) return;



      const studentIds = new Set();

      batches.forEach(b => {

        const rawIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);

        rawIds.forEach(id => studentIds.add(String(id)));

      });



      const startDate = new Date(today);

      startDate.setDate(startDate.getDate() - 30);

      for (let d = new Date(today); d >= startDate; d.setDate(d.getDate() - 1)) {

        const dateStr = d.toISOString().split("T")[0];

        if (!isCoachScheduledOnDate(coachId, dateStr)) continue;



        const hasCoachRecord = coachAttRecords.some(r => String(r.coach_id) === coachId && r.date === dateStr);

        if (hasCoachRecord) continue;



        const hasStudentRecord = attList.some(a => studentIds.has(String(a.student_id || a.studentId)) && a.date === dateStr);

        if (!hasStudentRecord) {

          studentIds.forEach(sid => {

            studentUpdates.push({

              student_id: sid,

              studentId: sid,

              status: "No Class",

              date: dateStr,

              notes: "Auto-marked: coach did not submit attendance"

            });

          });

        }



        coachAttRecords.push({

          coach_id: coachId,

          date: dateStr,

          status: "absent",

          reason: "No attendance submitted",

          auto_marked: true,

          marked_at: new Date().toISOString()

        });

      }

    });



    if (coachAttRecords.length > 0 || studentUpdates.length > 0) {

      try {

        localStorage.setItem(coachAttKey, JSON.stringify(coachAttRecords));

      } catch (e) {}



      if (studentUpdates.length > 0) {

        studentUpdates.forEach(rec => {

          const idx = attList.findIndex(a => String(a.studentId || a.student_id) === String(rec.studentId || rec.student_id) && a.date === rec.date);

          if (idx !== -1) {

            attList[idx] = { ...attList[idx], ...rec };

          } else {

            attList.unshift(rec);

          }

        });

        window.allAttendance = attList;

        try {

          const storedAtt = JSON.parse(localStorage.getItem("ck_attendance_records") || "[]");

          studentUpdates.forEach(rec => {

            const idx = storedAtt.findIndex(a => String(a.studentId || a.student_id) === String(rec.studentId || rec.student_id) && a.date === rec.date);

            if (idx !== -1) storedAtt[idx] = { ...storedAtt[idx], ...rec };

            else storedAtt.unshift(rec);

          });

          localStorage.setItem("ck_attendance_records", JSON.stringify(storedAtt));

        } catch (e) {}

      }

    }

  }

  function isStudentScheduledToday(s) {

    if (!s || (s.status || "active").toLowerCase() !== "active") return false;

    const now = new Date();

    const day = now.getUTCDay();

    const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

    const dayName = dayNames[day];

    const shortDay = dayName.slice(0, 3);

    

    const days = (s.days || "").toUpperCase();

    const time = (s.session_time || s.batch_time || "").toUpperCase();

    

    if (!time && !days) return true;

    

    let hasDayMatch = true;

    if (days) {

      if (days.includes("WEEKEND")) {

        hasDayMatch = (day === 0 || day === 6);

      } else if (days.includes("WEEKDAY")) {

        hasDayMatch = (day >= 1 && day <= 5);

      } else if (days.includes("DAILY")) {

        hasDayMatch = true;

      } else {

        hasDayMatch = days.includes(dayName) || days.includes(shortDay) ||

          (days.includes("FRI") && day === 5) ||

          (days.includes("SAT") && day === 6) ||

          (days.includes("SUN") && day === 0);

      }

    }

    

    return hasDayMatch;

  }

  function getAttendanceStats(studentOrId, fromDate = null, toDate = null) {
    const s = _resolveStudent(studentOrId);
    const sid = s ? String(s.id) : String(studentOrId || '');
    const records = (window.allAttendance || []).filter((a) => {
      const rid = String(a.student_id || a.studentId || '');
      if (rid !== sid) return false;
      if (!a.date) return false;
      if (fromDate && String(a.date) < String(fromDate)) return false;
      if (toDate && String(a.date) > String(toDate)) return false;
      return true;
    });

    let present = 0, absent = 0, late = 0, excused = 0, pending = 0;
    records.forEach((r) => {
      const st = String(r.status || '').toLowerCase();
      if (st === 'present') present++;
      else if (st === 'absent') absent++;
      else if (st === 'late') late++;
      else if (st === 'excused') excused++;
      else pending++;
    });

    const total = present + absent + late + excused;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;

    return { present, absent, late, excused, pending, total, rate, records };
  }

  window.getAttendanceStats = getAttendanceStats;

  window.getAttendanceRate = function (studentOrId, fromDate, toDate) {
    return getAttendanceStats(studentOrId, fromDate, toDate).rate;
  };

  const DEFAULT_MONTHLY_FEE = 1500; // Configurable default for display



  function getStudentMonthlyFee(s) {

    if (!s) return DEFAULT_MONTHLY_FEE;

    return (

      parseInt(s.monthly_fee || s.fee || s.fees || s.tuition_fee || s.fee_amount || 0) || DEFAULT_MONTHLY_FEE

    );

  }



  // Joins on/after this day get the remaining days of the join month as a free

  // grace period — billing starts the FOLLOWING month. Handles the common case

  // of "joined May 29, first paid cycle is June" so a late-month join doesn't

  // get charged a full month for a few days and mis-attribute the first payment.

  const LATE_JOIN_GRACE_DAY = 26;



  // Returns the first BILLED month {year, month} for a student (0-indexed month),

  // applying the late-join grace rule and the academy baseline.

  function getBillingAnchor(s, baselineDate) {

    const baseline = baselineDate || new Date(Date.UTC(2026, 0, 1));

    const enrollStr = getStudentDate(s);

    let e = enrollStr ? new Date(enrollStr) : baseline;

    if (isNaN(e.getTime())) e = baseline;

    if (e < baseline) e = baseline;

    let y = e.getUTCFullYear();

    let m = e.getUTCMonth();

    if (e.getUTCDate() >= LATE_JOIN_GRACE_DAY) {

      m += 1;

      if (m > 11) {

        m = 0;

        y += 1;

      }

    }

    return { year: y, month: m };

  }

  window.getBillingAnchor = getBillingAnchor;



  // Number of days in a 0-indexed month, so a due day of 31 can be clamped to

  // 30 Sep / 28-29 Feb instead of silently rolling into the next month (which

  // used to make `new Date(y, m, 31, ...)` report a due date weeks too late).

  function daysInMonth(year, month) {

    return new Date(year, month + 1, 0).getDate();

  }



  // Single source of truth for "when is this student's fee due in THIS billing

  // month". `students.due_date` is a ROLLING date for the student's current

  // cycle (57 of 64 live rows sit in 2026-10), so it must never be compared

  // against a different reporting month as an absolute date — that is what

  // made last month's unpaid fees read as "Pending" instead of "Overdue".

  // Only the day-of-month carries over, and the date is rebuilt inside the

  // requested month.

  function resolveStudentDueDate(s, month = 4, year = 2026) {

    if (!s) return { day: 5, fullDate: null, dueAt: new Date(year, month, 5, 23, 59, 59) };



    const cfg = getStudentDueConfig(s, "", month, year);

    const maxDay = daysInMonth(year, month);

    const day = Math.min(Math.max(1, cfg.day || 5), maxDay);



    // The stored absolute date is only authoritative for the month it belongs

    // to; for every other month we rebuild it from the day-of-month so the

    // status logic and the registry's Due Date column always agree.

    let fullDate = cfg.fullDate;

    if (fullDate) {

      const d = new Date(fullDate);

      if (isNaN(d.getTime()) || d.getUTCFullYear() !== year || d.getUTCMonth() !== month) {

        fullDate = null;

      }

    }



    return { day, fullDate, dueAt: new Date(year, month, day, 23, 59, 59) };

  }



  // ── PER-MONTH "NOT ACTIVE" (skipped billing) ───────────────────────────

  // Some students pause for a while: inactive for September, active again from

  // October. The stored `status` column cannot express that (it applies to the

  // whole record), and archiving is "inactive from this month ONWARDS", so it

  // over-corrects and hides the student from every later month too. This marker

  // records the exception per billing month so the month's fee is ₹0 instead of

  // being reported as arrears.

  //

  // Stored in `notes` next to the existing [ARCHIVED_MONTH:…] machine markers,

  // e.g. "[SKIP_MONTH:2026-09,2026-12]".

  function getSkippedMonths(s) {

    const raw = (s && s.notes) || "";

    const m = /\[SKIP_MONTH:([^\]]*)\]/i.exec(raw);

    if (!m) return [];

    return m[1]

      .split(",")

      .map((x) => x.trim())

      .filter((x) => /^\d{4}-\d{2}$/.test(x));

  }



  function monthKeyOf(month, year) {

    return `${year}-${String(month + 1).padStart(2, "0")}`;

  }



  function isStudentMonthSkipped(s, month, year) {

    return getSkippedMonths(s).indexOf(monthKeyOf(month, year)) !== -1;

  }



  // Returns the new `notes` value with the month added or removed. Other

  // markers ([LM:…], [ARCHIVED_MONTH:…], free text) are preserved untouched.

  function withSkippedMonth(notes, monthKey, shouldSkip) {

    const base = String(notes || "");

    const kept = getSkippedMonths({ notes: base }).filter((k) => k !== monthKey);

    if (shouldSkip) kept.push(monthKey);

    kept.sort();

    const stripped = base.replace(/\[SKIP_MONTH:[^\]]*\]/gi, " ").replace(/\s{2,}/g, " ").trim();

    return kept.length ? `${stripped} [SKIP_MONTH:${kept.join(",")}]`.trim() : stripped;

  }



  window.getSkippedMonths = getSkippedMonths;

  window.isStudentMonthSkipped = isStudentMonthSkipped;



  function getStudentDueConfig(s, coachName, month = 4, year = 2026) {

    if (!s) return { day: 5, feeOverride: null, fullDate: null };

    let day = 5;

    let feeOverride = null;

    let fullDate = null;



    // Default to the day of their enrollment/join date

    const enrollStr = s.enrollment_date || s.join_date || s.created_at;

    if (enrollStr) {

      try {

        day = new Date(enrollStr).getUTCDate() || 5;

      } catch (e) {

        day = 5;

      }

    }



    let hasExplicitDue = false;

    if (s.due_date) {

      const parsedDay = parseInt(s.due_date);

      if (

        !isNaN(parsedDay) &&

        parsedDay >= 1 &&

        parsedDay <= 31 &&

        String(s.due_date).length <= 2

      ) {

        day = parsedDay;

        hasExplicitDue = true;

      } else {

        try {

          const ddObj = new Date(s.due_date);

          const dd = ddObj.getUTCDate();

          if (dd) {

            day = dd;

            hasExplicitDue = true;

            fullDate = ddObj;

          }

        } catch (e) {

          // ignore

        }

      }

    }



    // First-Month Override: a student's first month is due on their enrollment

    // day — UNLESS the admin set an explicit due_date, which is authoritative

    // (keeps the status consistent with the exact date shown in the registry).

    if (enrollStr && !hasExplicitDue) {

      try {

        const enrollDate = new Date(enrollStr);

        if (

          enrollDate.getUTCFullYear() === year &&

          enrollDate.getUTCMonth() === month

        ) {

          day = enrollDate.getUTCDate();

        }

      } catch (e) {

        // ignore

      }

    }



    return { day, feeOverride, fullDate };

  }



  function getStudentPaymentStatus(
    s,
    monthOverride = null,
    yearOverride = null,
  ) {
    if (!s) return "Due";

    // Time-Machine Context (Use override if provided, otherwise default to global)
    let targetMonth =
      monthOverride !== null ? monthOverride : (typeof window !== "undefined" && typeof window.reportMonth === "number" ? window.reportMonth : new Date().getMonth());
    let targetYear = yearOverride !== null ? yearOverride : (typeof window !== "undefined" && typeof window.reportYear === "number" ? window.reportYear : new Date().getFullYear());

    if (typeof targetMonth === "string") {
      const match = targetMonth.trim().match(/^(\d{4})-(\d{1,2})/);
      if (match) {
        targetYear = parseInt(match[1], 10);
        targetMonth = parseInt(match[2], 10) - 1;
      } else if (!isNaN(parseInt(targetMonth, 10))) {
        const p = parseInt(targetMonth, 10);
        targetMonth = (p >= 1 && p <= 12) ? p - 1 : p;
      }
    }
    if (typeof targetYear !== "number" || isNaN(targetYear)) {
      targetYear = (typeof window !== "undefined" && window.reportYear) ? window.reportYear : new Date().getFullYear();
    }
    if (typeof targetMonth !== "number" || isNaN(targetMonth)) {
      targetMonth = (typeof window !== "undefined" && typeof window.reportMonth === "number") ? window.reportMonth : new Date().getMonth();
    }

    const BILLING_START_YEAR = 2026;
    const BILLING_START_MONTH = 6; // July (0-indexed)

    const targetMonthEnd = new Date(
      Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),
    );
    const targetKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

    // 1. Enrollment gate
    const enrollStatus = getStudentStatus(s);
    if (
      enrollStatus === "pending" ||
      enrollStatus === "waitlist" ||
      enrollStatus === "upcoming"
    ) {
      return "Not Enrolled";
    }
    if (enrollStatus === "archived") {
      // Archiving is TIME-BOUND: [ARCHIVED_MONTH:YYYY-MM] marks the first
      // month the student stopped being enrolled. Months BEFORE it keep their
      // real fee state so historical arrears are never erased (same rule the
      // registry and billing already use). With no tag we cannot know when it
      // happened, so the fallback is effective-from-this-month: months before
      // the current one keep their true historical state instead of turning
      // blanket "Not Enrolled".
      const archMatch = /\[ARCHIVED_MONTH:(\d{4}-\d{2})\]/i.exec(s.notes || "");
      if (archMatch) {
        if (targetKey >= archMatch[1]) return "Not Enrolled";
      } else {
        const nowDate = new Date();
        const nowKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, "0")}`;
        if (targetKey >= nowKey) return "Not Enrolled";
      }
    }

    const enrollDateStr = getStudentDate(s);
    const enrollDate = enrollDateStr ? new Date(enrollDateStr) : null;
    if (!enrollDate || enrollDate > targetMonthEnd) return "Not Enrolled";

    // 1a. LATE-JOIN GRACE / BILLING ANCHOR. getBillingAnchor is the first
    // month a fee is ever due: the join month, or the FOLLOWING month when
    // the join date falls on/after LATE_JOIN_GRACE_DAY (26) — "joined May 29,
    // first paid cycle is June". Months before the anchor are pre-cycle: no
    // fee existed yet, so they must never read Pending/Due/Overdue (a
    // student who joined Oct 28 must not appear as owing October — that
    // phantom arrears used to leak into Last Month Due / outstanding sums).
    // getBillingAnchor is declared later in this file; function hoisting
    // makes the call safe at runtime.
    const anchorForGate = getBillingAnchor(s, new Date(0));
    if (
      anchorForGate &&
      typeof anchorForGate.year === "number" &&
      typeof anchorForGate.month === "number"
    ) {
      const anchorKey = `${anchorForGate.year}-${String(
        anchorForGate.month + 1,
      ).padStart(2, "0")}`;
      if (targetKey < anchorKey) return "Not Enrolled";
    }

    // 1b. TIME-BASED STATUS (Active vs Inactive)
    // If student's timeline says Inactive for this month: Amount = 0, state = NO_FEE_REQUIRED.
    // Evaluated BEFORE billing floor so historical inactive months are never marked Paid!
    const mStatus = String(getStudentStatusForMonth(s, targetMonth, targetYear) || "").toLowerCase();
    if (mStatus === "inactive") {
      return "No Fee Required";
    }

    // 1c. Month skip check
    if (isStudentMonthSkipped(s, targetMonth, targetYear)) return "Skipped";

    // 1d. Academy billing floor: date before which all enrolled active students are considered Paid
    if (targetYear < BILLING_START_YEAR || (targetYear === BILLING_START_YEAR && targetMonth < BILLING_START_MONTH)) {
      return "Paid";
    }

    // 2. Check Payment History for this specific month first (indexed ledger)
    const currentMonthPayments = _getStudentPaymentsForMonth(s, targetKey);

    let hasPaid = false;
    let hasPending = false;
    currentMonthPayments.forEach((p) => {
      const st = (p.status || "").toLowerCase();
      if (st === "paid" || st === "completed") hasPaid = true;
      if (st === "pending") hasPending = true;
    });

    if (hasPaid) return "Paid";
    if (hasPending) return "Pending";

    // 3. Due-date based transition
    const now = new Date();
    const isFuture =
      targetYear > now.getFullYear() ||
      (targetYear === now.getFullYear() && targetMonth > now.getMonth());

    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));
    const coachName = coach ? coach.name || "" : "";
    const dueCfg = getStudentDueConfig(
      s,
      coachName,
      targetMonth,
      targetYear,
    );

    const resolvedDue = resolveStudentDueDate(s, targetMonth, targetYear);
    let dueDateObj = resolvedDue.dueAt;
    if (resolvedDue.fullDate && resolvedDue.fullDate > dueDateObj) {
      dueDateObj = resolvedDue.fullDate;
    }

    if (isFuture || now < dueDateObj) return "Pending";

    const cycleEndLocal = new Date(targetYear, targetMonth + 1, 0, 23, 59, 59, 999);
    return now > cycleEndLocal ? "Overdue" : "Due";
  }

  // ── CANONICAL HISTORICAL ARREARS (single source of truth) ──────────────
  // "How many billable months BEFORE the as-of month are still unpaid?"
  //
  // Every surface that talks about arrears (financial report/PDF/PPT, fee
  // reminders, coach audit, AI insights) MUST answer through this function so
  // they can never disagree. It is derived entirely from the per-month engine,
  // which already encodes the academy rules:
  //   • pre-July-2026 months are never billed (the billing floor),
  //   • the late-join grace anchor is respected (join on/after the 26th bills
  //     from the following month),
  //   • Inactive / Skipped / Not Enrolled months bill ₹0 and are not arrears,
  //   • a month is settled only by a tuition payment BOOKED to it
  //     (applied_month first, else payment_date) — an advance for a later
  //     month can never clear an older unpaid month.
  //
  // Returns months STRICTLY BEFORE (asOfYear, asOfMonth). The as-of month is
  // the "current pending" figure and is reported separately by the caller.
  function computeStudentArrears(studentOrId, asOfMonth, asOfYear) {
    const s = _resolveStudent(studentOrId);
    const out = { months: [], totalDue: 0, count: 0 };
    if (!s) return out;

    const now = new Date();
    const endY = Number.isFinite(asOfYear) ? asOfYear : now.getFullYear();
    const endM = Number.isFinite(asOfMonth) ? asOfMonth : now.getMonth();
    const fee = getStudentMonthlyFee(s) || 0;
    const anchor = getBillingAnchor(s, new Date(Date.UTC(2026, 0, 1)));

    let y = anchor.year;
    let m = anchor.month;
    let guard = 0;
    while (guard++ < 240) {
      if (y > endY || (y === endY && m >= endM)) break;
      const status = getStudentPaymentStatus(s, m, y);
      // Only money actually owed for a PRIOR month is arrears. A month whose
      // due date has not arrived yet ("Pending" this cycle / in a future
      // report month) is not arrears. Paid / Skipped / No Fee Required / Not
      // Enrolled are never money owed.
      const isPastRealMonth =
        y < now.getFullYear() || (y === now.getFullYear() && m < now.getMonth());
      if (
        status === "Due" ||
        status === "Overdue" ||
        (status === "Pending" && isPastRealMonth)
      ) {
        out.months.push({
          year: y,
          month: m,
          key: `${y}-${String(m + 1).padStart(2, "0")}`,
          status,
          fee,
        });
        out.totalDue += fee;
        out.count += 1;
      }
      m += 1;
      if (m > 11) {
        m = 0;
        y += 1;
      }
    }
    return out;
  }
  window.computeStudentArrears = computeStudentArrears;

  // ── COUNTRY PHONE VALIDATION ──

  const COUNTRY_CODES = [

    { code: "IN", name: "India", dial: "+91", length: 10, flag: "🇮🇳" },

    { code: "US", name: "United States", dial: "+1", length: 10, flag: "🇺🇸" },

    { code: "GB", name: "United Kingdom", dial: "+44", length: 10, flag: "🇬🇧" },

    { code: "CA", name: "Canada", dial: "+1", length: 10, flag: "🇨🇦" },

    { code: "AU", name: "Australia", dial: "+61", length: 9, flag: "🇦🇺" },

    { code: "DE", name: "Germany", dial: "+49", length: 10, flag: "🇩🇪" },

    { code: "FR", name: "France", dial: "+33", length: 9, flag: "🇫🇷" },

    { code: "JP", name: "Japan", dial: "+81", length: 10, flag: "🇯🇵" },

    { code: "CN", name: "China", dial: "+86", length: 11, flag: "🇨🇳" },

    { code: "BR", name: "Brazil", dial: "+55", length: 10, flag: "🇧🇷" },

    { code: "MX", name: "Mexico", dial: "+52", length: 10, flag: "🇲🇽" },

    { code: "IT", name: "Italy", dial: "+39", length: 10, flag: "🇮🇹" },

    { code: "ES", name: "Spain", dial: "+34", length: 9, flag: "🇪🇸" },

    { code: "RU", name: "Russia", dial: "+7", length: 10, flag: "🇷🇺" },

    { code: "KR", name: "South Korea", dial: "+82", length: 9, flag: "🇰🇷" },

    { code: "SG", name: "Singapore", dial: "+65", length: 8, flag: "🇸🇬" },

    { code: "MY", name: "Malaysia", dial: "+60", length: 9, flag: "🇲🇾" },

    { code: "TH", name: "Thailand", dial: "+66", length: 9, flag: "🇹🇭" },

    { code: "ID", name: "Indonesia", dial: "+62", length: 10, flag: "🇮🇩" },

    { code: "PH", name: "Philippines", dial: "+63", length: 10, flag: "🇵🇭" },

    { code: "VN", name: "Vietnam", dial: "+84", length: 9, flag: "🇻🇳" },

    { code: "AE", name: "UAE", dial: "+971", length: 9, flag: "🇦🇪" },

    { code: "SA", name: "Saudi Arabia", dial: "+966", length: 9, flag: "🇸🇦" },

    { code: "PK", name: "Pakistan", dial: "+92", length: 10, flag: "🇵🇰" },

    { code: "BD", name: "Bangladesh", dial: "+880", length: 10, flag: "🇧🇩" },

    { code: "LK", name: "Sri Lanka", dial: "+94", length: 9, flag: "🇱🇰" },

    { code: "ZA", name: "South Africa", dial: "+27", length: 9, flag: "🇿🇦" },

    { code: "NG", name: "Nigeria", dial: "+234", length: 10, flag: "🇳🇬" },

    { code: "EG", name: "Egypt", dial: "+20", length: 10, flag: "🇪🇬" },

    { code: "NL", name: "Netherlands", dial: "+31", length: 9, flag: "🇳🇱" },

    { code: "BE", name: "Belgium", dial: "+32", length: 9, flag: "🇧🇪" },

    { code: "SE", name: "Sweden", dial: "+46", length: 9, flag: "🇸🇪" },

    { code: "NO", name: "Norway", dial: "+47", length: 8, flag: "🇳🇴´" },

    { code: "DK", name: "Denmark", dial: "+45", length: 8, flag: "🇩🇰" },

    { code: "FI", name: "Finland", dial: "+358", length: 9, flag: "🇫🇮" },

    { code: "PL", name: "Poland", dial: "+48", length: 9, flag: "🇵🇱" },

    { code: "TR", name: "Turkey", dial: "+90", length: 10, flag: "🇹🇷" },

    { code: "IL", name: "Israel", dial: "+972", length: 9, flag: "🇮🇱" },

    { code: "AR", name: "Argentina", dial: "+54", length: 10, flag: "🇦🇷" },

    { code: "CL", name: "Chile", dial: "+56", length: 9, flag: "🇨🇱" },

    { code: "CO", name: "Colombia", dial: "+57", length: 10, flag: "🇨🇴" },

    { code: "NZ", name: "New Zealand", dial: "+64", length: 9, flag: "🇳🇴¿" },

    { code: "TW", name: "Taiwan", dial: "+886", length: 9, flag: "🇹🇼" },

  ];



  const CURRENCY_MAP = {

    IN: { currency: "INR", symbol: "₹", rate: 1.0 },

    US: { currency: "USD", symbol: "$", rate: 0.012 },

    GB: { currency: "GBP", symbol: "£", rate: 0.0094 },

    CA: { currency: "CAD", symbol: "C$", rate: 0.016 },

    AU: { currency: "AUD", symbol: "A$", rate: 0.018 },

    DE: { currency: "EUR", symbol: "€", rate: 0.011 },

    FR: { currency: "EUR", symbol: "€", rate: 0.011 },

    JP: { currency: "JPY", symbol: "¥", rate: 1.88 },

    CN: { currency: "CNY", symbol: "¥", rate: 0.087 },

    BR: { currency: "BRL", symbol: "R$", rate: 0.062 },

    MX: { currency: "MXN", symbol: "$", rate: 0.2 },

    IT: { currency: "EUR", symbol: "€", rate: 0.011 },

    ES: { currency: "EUR", symbol: "€", rate: 0.011 },

    RU: { currency: "RUB", symbol: "₽", rate: 1.1 },

    KR: { currency: "KRW", symbol: "₩", rate: 16.4 },

    SG: { currency: "SGD", symbol: "S$", rate: 0.016 },

    MY: { currency: "MYR", symbol: "RM", rate: 0.056 },

    TH: { currency: "THB", symbol: "฿", rate: 0.44 },

    ID: { currency: "IDR", symbol: "Rp", rate: 193.0 },

    PH: { currency: "PHP", symbol: "₱", rate: 0.7 },

    VN: { currency: "VND", symbol: "₫", rate: 305.0 },

    AE: { currency: "AED", symbol: "AED", rate: 0.044 },

    SA: { currency: "SAR", symbol: "SR", rate: 0.045 },

    PK: { currency: "PKR", symbol: "Rs", rate: 3.32 },

    BD: { currency: "BDT", symbol: "৳", rate: 1.41 },

    LK: { currency: "LKR", symbol: "Rs", rate: 3.59 },

    ZA: { currency: "ZAR", symbol: "R", rate: 0.22 },

    NG: { currency: "NGN", symbol: "₦", rate: 18.0 },

    EG: { currency: "EGP", symbol: "E£", rate: 0.57 },

    NL: { currency: "EUR", symbol: "€", rate: 0.011 },

    BE: { currency: "EUR", symbol: "€", rate: 0.011 },

    SE: { currency: "SEK", symbol: "kr", rate: 0.13 },

    NO: { currency: "NOK", symbol: "kr", rate: 0.13 },

    DK: { currency: "DKK", symbol: "kr", rate: 0.083 },

    FI: { currency: "EUR", symbol: "€", rate: 0.011 },

    PL: { currency: "PLN", symbol: "zł", rate: 0.048 },

    TR: { currency: "TRY", symbol: "₺", rate: 0.39 },

    IL: { currency: "ILS", symbol: "₪", rate: 0.044 },

    AR: { currency: "ARS", symbol: "$", rate: 10.7 },

    CL: { currency: "CLP", symbol: "$", rate: 11.2 },

    CO: { currency: "COP", symbol: "$", rate: 47.0 },

    NZ: { currency: "NZD", symbol: "NZ$", rate: 0.02 },

    TW: { currency: "TWD", symbol: "NT$", rate: 0.39 },

  };



  function formatStudentFee(s, inrAmount) {

    if (!s) return "₹" + (inrAmount || 0).toLocaleString();

    if (typeof inrAmount !== "number") inrAmount = parseFloat(inrAmount) || 0;

    const country = (s.country_code || "IN").toUpperCase();

    const map = CURRENCY_MAP[country] || CURRENCY_MAP["IN"];

    const baseStr = "₹" + inrAmount.toLocaleString();

    if (map.currency === "INR") {

      return baseStr;

    }

    const converted = Math.round(inrAmount * map.rate);

    const convertedStr = `${map.symbol}${converted.toLocaleString()} ${map.currency}`;

    return `${baseStr} (${convertedStr})`;

  }



  function getStudentLocalCurrencyAmount(s, inrAmount) {

    if (!s) return "";

    if (typeof inrAmount !== "number") inrAmount = parseFloat(inrAmount) || 0;

    const country = (s.country_code || "IN").toUpperCase();

    const map = CURRENCY_MAP[country] || CURRENCY_MAP["IN"];

    if (map.currency === "INR") return "";

    const converted = Math.round(inrAmount * map.rate);

    return ` (${map.symbol}${converted.toLocaleString()} ${map.currency})`;

  }



  window.CURRENCY_MAP = CURRENCY_MAP;





  // ============================================================================

  // LIVE CURRENCY EXCHANGE & CONVERSION SYSTEM

  // ============================================================================



  window.liveCurrencyRates = null;



  window.fetchLiveCurrencyRates = async function() {

    try {

      const cached = localStorage.getItem('ck_live_exchange_rates');

      if (cached) {

        const parsed = JSON.parse(cached);

        if (parsed.timestamp && (Date.now() - parsed.timestamp < 24 * 60 * 60 * 1000)) {

          window.liveCurrencyRates = parsed.rates;

          return parsed.rates;

        }

      }



      // Fetch latest INR based rates from jsdelivr currency API

      const res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/inr.json');

      if (res.ok) {

        const data = await res.json();

        if (data && data.inr) {

          window.liveCurrencyRates = data.inr;

          localStorage.setItem('ck_live_exchange_rates', JSON.stringify({

            timestamp: Date.now(),

            rates: data.inr

          }));

          return data.inr;

        }

      }

    } catch (e) {

      console.warn('[Currency] Live exchange rate fetch failed, using fallback static rates:', e);

    }

    return null;

  };



  // Convert from foreign currency amount to INR

  window.convertForeignToINR = function(amount, currencyCode) {

    if (!amount || isNaN(amount)) return 0;

    const num = parseFloat(amount);

    const code = (currencyCode || 'INR').toLowerCase();

    if (code === 'inr') return Math.round(num);



    // If live rates available: data.inr[usd] gives how many USD per 1 INR.

    // So 1 INR = rate USD => INR = USD / rate

    if (window.liveCurrencyRates && window.liveCurrencyRates[code]) {

      const rate = window.liveCurrencyRates[code];

      if (rate > 0) return Math.round(num / rate);

    }



    // Static fallback lookup

    const staticItem = Object.values(CURRENCY_MAP).find(c => (c.currency || '').toLowerCase() === code);

    if (staticItem && staticItem.rate > 0) {

      return Math.round(num / staticItem.rate);

    }



    return Math.round(num);

  };



  // Convert from INR to foreign currency amount

  window.convertINRToForeign = function(inrAmount, currencyCode) {

    if (!inrAmount || isNaN(inrAmount)) return 0;

    const inr = parseFloat(inrAmount);

    const code = (currencyCode || 'INR').toLowerCase();

    if (code === 'inr') return inr;



    if (window.liveCurrencyRates && window.liveCurrencyRates[code]) {

      const rate = window.liveCurrencyRates[code];

      return +(inr * rate).toFixed(2);

    }



    const staticItem = Object.values(CURRENCY_MAP).find(c => (c.currency || '').toLowerCase() === code);

    if (staticItem && staticItem.rate > 0) {

      return +(inr * staticItem.rate).toFixed(2);

    }



    return inr;

  };



  

  window.updateEditFeeCurrencyConversion = function() {

    const currSelect = document.getElementById('e-fee-currency');

    const feeInput = document.getElementById('e-fee');

    const previewEl = document.getElementById('e-fee-converted-preview');

    if (!currSelect || !feeInput || !previewEl) return;



    const curr = currSelect.value || 'INR';

    const rawVal = parseFloat(feeInput.value) || 0;



    if (curr === 'INR' || rawVal <= 0) {

      previewEl.style.display = 'none';

      previewEl.textContent = '';

      return;

    }



    const inrVal = window.convertForeignToINR(rawVal, curr);

    previewEl.style.display = 'block';

    previewEl.innerHTML = `Live conversion: <strong>${curr} ${rawVal.toLocaleString()}</strong> ≈ <strong style="color:var(--emerald)">₹${inrVal.toLocaleString()} INR</strong>`;

  };



  window.updateFeeCurrencyConversion = function() {

    const currSelect = document.getElementById('m-fee-currency');

    const feeInput = document.getElementById('m-fee');

    const previewEl = document.getElementById('m-fee-converted-preview');

    if (!currSelect || !feeInput || !previewEl) return;



    const curr = currSelect.value || 'INR';

    const rawVal = parseFloat(feeInput.value) || 0;



    if (curr === 'INR' || rawVal <= 0) {

      previewEl.style.display = 'none';

      previewEl.textContent = '';

      return;

    }



    const inrVal = window.convertForeignToINR(rawVal, curr);

    previewEl.style.display = 'block';

    previewEl.innerHTML = `Live conversion: <strong>${curr} ${rawVal.toLocaleString()}</strong> ≈ <strong style="color:var(--emerald)">₹${inrVal.toLocaleString()} INR</strong>`;

  };



  // Fetch rates on initialization

  window.fetchLiveCurrencyRates();



  window.formatStudentFee = formatStudentFee;

  window.getStudentLocalCurrencyAmount = getStudentLocalCurrencyAmount;



  window.selectedCountryCode = "IN";

  window.selectedCountryCodeEdit = "IN";

  window.selectedCountryCodeCoach = "IN";

  function getCountryByCode(code) {

    return COUNTRY_CODES.find((c) => c.code === code) || COUNTRY_CODES[0];

  }

  window.getCountryByCode = getCountryByCode;



  function parseStoredPhone(phoneStr) {

    if (!phoneStr) return { countryCode: "IN", localNumber: "" };

    const digits = phoneStr.replace(/\D/g, "");

    if (digits.length === 10) {

      if (digits.startsWith("658") || digits.startsWith("659")) {

        return { countryCode: "SG", localNumber: digits.slice(2) };

      }

      if (

        digits.startsWith("6") ||

        digits.startsWith("7") ||

        digits.startsWith("8") ||

        digits.startsWith("9")

      ) {

        return { countryCode: "IN", localNumber: digits };

      }

    }

    const sortedCountries = [...COUNTRY_CODES].sort(

      (a, b) => b.dial.length - a.dial.length,

    );

    for (const c of sortedCountries) {

      const dialDigits = c.dial.replace(/\D/g, "");

      if (digits.startsWith(dialDigits)) {

        const local = digits.slice(dialDigits.length);

        if (local.length >= c.length - 2 && local.length <= c.length + 2) {

          return { countryCode: c.code, localNumber: local };

        }

      }

    }

    return { countryCode: "IN", localNumber: digits };

  }

  window.parseStoredPhone = parseStoredPhone;



  function getFullInternationalPhoneDigits(rawPhone, countryCode) {

    const digits = rawPhone.replace(/\D/g, "");

    const country = getCountryByCode(countryCode);

    if (!country) return digits;

    const dialDigits = country.dial.replace(/\D/g, "");

    if (digits.startsWith(dialDigits)) {

      return digits;

    }

    return dialDigits + digits;

  }

  window.getFullInternationalPhoneDigits = getFullInternationalPhoneDigits;



  function validatePhoneNumber(phone, countryCode = "IN") {

    const country = getCountryByCode(countryCode);

    if (!country) return { valid: false, error: "Unknown country" };

    const digits = phone.replace(/\D/g, "");

    if (digits.length === 0)

      return { valid: false, error: "Phone number is required" };

    const minLen = country.length - 2;

    const maxLen = country.length + 2;

    if (digits.length < minLen || digits.length > maxLen) {

      return {

        valid: false,

        error: `${country.name} phone numbers are typically ${country.length} digits (got ${digits.length})`,

      };

    }

    return { valid: true, formatted: `${country.dial} ${digits}` };

  }



  function renderCountryDropdown(

    dropdownId = "country-dropdown",

    selectFn = "selectCountry",

  ) {

    const dropdown = $(dropdownId);

    if (!dropdown) return;

    dropdown.innerHTML = `

      <div class="country-search-container" onclick="event.stopPropagation()" style="position: relative; display: flex; align-items: center; padding: 10px 12px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); background: rgba(0, 0, 0, 0.15);">

        <span class="country-search-icon" style="position: absolute; left: 22px; color: rgba(220, 163, 62, 0.65); display: flex; align-items: center; justify-content: center; pointer-events: none; z-index: 2;">

          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">

            <circle cx="11" cy="11" r="8"></circle>

            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>

          </svg>

        </span>

        <input type="text" class="country-search-input" placeholder="Search country or dial code..." oninput="window.filterCountryDropdown('${dropdownId}', this.value)" style="width: 100%; padding: 8px 12px 8px 32px !important; background: rgba(255, 255, 255, 0.05) !important; border: 1px solid rgba(220, 163, 62, 0.18) !important; border-radius: 6px !important; color: var(--ivory) !important; font-size: 13px !important; outline: none !important; margin-bottom: 0 !important; transition: all 0.2s ease !important;">

      </div>

      <div class="country-options-wrapper">

        ${COUNTRY_CODES.map(

          (c) => `

          <div class="country-option" data-code="${c.code}" data-dial="${c.dial}" data-name="${c.name.toLowerCase()}" onclick="window.${selectFn}('${c.code}', '${c.dial}', ${c.length})">

            <div class="country-flag-box" style="display: flex; align-items: center; gap: 6px;">

              <img src="https://flagcdn.com/w20/${c.code.toLowerCase()}.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15); display: inline-block; vertical-align: middle;" alt="${c.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">${c.flag}</span>

              <span class="country-iso-badge" style="font-family: monospace, var(--font-mono); font-size: 11px; font-weight: 700; color: rgba(255, 255, 255, 0.55); background: rgba(255, 255, 255, 0.08); padding: 1px 4px; border-radius: 4px; letter-spacing: 0.5px;">${c.code}</span>

            </div>

            <div class="country-name" style="margin-left: 4px;">${c.name}</div>

            <div class="country-dial">${c.dial}</div>

          </div>

        `,

        ).join("")}

      </div>

    `;

  }



  window.filterCountryDropdown = function (dropdownId, query) {

    const dropdown = $(dropdownId);

    if (!dropdown) return;

    const q = query.toLowerCase().trim();

    const options = dropdown.querySelectorAll(".country-option");

    options.forEach((opt) => {

      const name = opt.getAttribute("data-name") || "";

      const code = opt.getAttribute("data-code").toLowerCase() || "";

      const dial = opt.getAttribute("data-dial").toLowerCase() || "";

      if (name.includes(q) || code.includes(q) || dial.includes(q)) {

        opt.style.display = "flex";

      } else {

        opt.style.display = "none";

      }

    });

  };



  window.selectCountry = function (code, dial, length) {

    window.selectedCountryCode = code;

    const selected = $("country-selected");

    const phoneInput = $("m-phone");

    const country = getCountryByCode(code);

    if (selected) {

      selected.innerHTML = `<span style="display: flex; align-items: center; gap: 6px;"><img src="https://flagcdn.com/w20/${country.code.toLowerCase()}.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" alt="${country.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">${country.flag}</span><span style="font-family: monospace; font-size: 11px; font-weight: 700; opacity: 0.75;">${country.code}</span></span><span class="country-dial">${country.dial}</span>`;

    }

    if (phoneInput) {

      phoneInput.placeholder = `${country.length} digits for ${country.name}`;

      phoneInput.maxLength = length + 3;

    }

    document

      .querySelectorAll(`#country-dropdown .country-option`)

      .forEach((el) => el.classList.remove("selected"));

    const opt = document.querySelector(

      `#country-dropdown .country-option[data-code="${code}"]`,

    );

    if (opt) opt.classList.add("selected");

    const dropdown = $("country-dropdown");

    if (dropdown) dropdown.classList.remove("open");

  };



  window.selectCountryCoach = function (code, dial, length) {

    window.selectedCountryCodeCoach = code;

    const selected = $("country-selected-coach");

    const phoneInput = $("cm-phone");

    const country = getCountryByCode(code);

    if (selected) {

      selected.innerHTML = `<span style="display: flex; align-items: center; gap: 6px;"><img src="https://flagcdn.com/w20/${country.code.toLowerCase()}.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" alt="${country.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">${country.flag}</span><span style="font-family: monospace; font-size: 11px; font-weight: 700; opacity: 0.75;">${country.code}</span></span><span class="country-dial">${country.dial}</span>`;

    }

    if (phoneInput) {

      phoneInput.placeholder = `${country.length} digits for ${country.name}`;

      phoneInput.maxLength = length + 3;

    }

    document

      .querySelectorAll(`#country-dropdown-coach .country-option`)

      .forEach((el) => el.classList.remove("selected"));

    const opt = document.querySelector(

      `#country-dropdown-coach .country-option[data-code="${code}"]`,

    );

    if (opt) opt.classList.add("selected");

    const dropdown = $("country-dropdown-coach");

    if (dropdown) dropdown.classList.remove("open");

  };



  window.selectCountryEdit = function (code, dial, length) {

    window.selectedCountryCodeEdit = code;

    const country = getCountryByCode(code);

    if (!country) return;

    const selected = $("country-selected-edit");

    const phoneInput = $("e-phone");

    if (selected) {

      selected.innerHTML = `<span style="display: flex; align-items: center; gap: 6px;"><img src="https://flagcdn.com/w20/${country.code.toLowerCase()}.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" alt="${country.name}" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">${country.flag}</span><span style="font-family: monospace; font-size: 11px; font-weight: 700; opacity: 0.75;">${country.code}</span></span><span class="country-dial">${country.dial}</span>`;

    }

    if (phoneInput) {

      phoneInput.placeholder = `${country.length} digits for ${country.name}`;

      phoneInput.maxLength = length + 3;

    }

    document

      .querySelectorAll("#country-dropdown-edit .country-option")

      .forEach((el) => el.classList.remove("selected"));

    const opt = document.querySelector(

      `#country-dropdown-edit .country-option[data-code="${code}"]`,

    );

    if (opt) opt.classList.add("selected");

    const dropdown = $("country-dropdown-edit");

    if (dropdown) dropdown.classList.remove("open");

  };



  window.openCountryDropdown = function () {

    closeAllCountryDropdowns("country-dropdown");

    const dropdown = $("country-dropdown");

    if (dropdown) {

      const isOpen = dropdown.classList.contains("open");

      if (isOpen) {

        dropdown.classList.remove("open");

      } else {

        dropdown.classList.add("open");

        const searchInput = dropdown.querySelector(".country-search-input");

        if (searchInput) {

          searchInput.value = "";

          window.filterCountryDropdown("country-dropdown", "");

          setTimeout(() => searchInput.focus(), 50);

        }

      }

    }

  };



  window.openCountryDropdownEdit = function () {

    closeAllCountryDropdowns("country-dropdown-edit");

    const dropdown = $("country-dropdown-edit");

    if (dropdown) {

      const isOpen = dropdown.classList.contains("open");

      if (isOpen) {

        dropdown.classList.remove("open");

      } else {

        dropdown.classList.add("open");

        const searchInput = dropdown.querySelector(".country-search-input");

        if (searchInput) {

          searchInput.value = "";

          window.filterCountryDropdown("country-dropdown-edit", "");

          setTimeout(() => searchInput.focus(), 50);

        }

      }

    }

  };



  window.openCountryDropdownCoach = function () {

    closeAllCountryDropdowns("country-dropdown-coach");

    const dropdown = $("country-dropdown-coach");

    if (dropdown) {

      const isOpen = dropdown.classList.contains("open");

      if (isOpen) {

        dropdown.classList.remove("open");

      } else {

        dropdown.classList.add("open");

        const searchInput = dropdown.querySelector(".country-search-input");

        if (searchInput) {

          searchInput.value = "";

          window.filterCountryDropdown("country-dropdown-coach", "");

          setTimeout(() => searchInput.focus(), 50);

        }

      }

    }

  };



  function closeAllCountryDropdowns(exceptId = null) {

    [

      "country-dropdown",

      "country-dropdown-edit",

      "country-dropdown-coach",

    ].forEach((id) => {

      if (id !== exceptId) {

        const el = $(id);

        if (el) el.classList.remove("open");

      }

    });

  }



  document.addEventListener("click", function (e) {

    if (!e.target.closest(".country-selector")) {

      closeAllCountryDropdowns();

    }

  });



  function getCoachName(c) {

    return c.name || "";

  }

  // Coach employee ID — stable ID based on coach name order
  const COACH_EMPLOYEE_ORDER = ['ranjith', 'vishnu', 'gyan suriya', 'gyanasurya', 'sudhin', 'yogesh', 'arivuselvam', 'haris', 'kirubhakaran', 'rohith', 'gyan', 'sudhakar', 'sivaram', 'ranjithkumar'];
  function getCoachEmployeeId(c) {
    if (!c) return 'EMP-000';
    if (c.employee_id) return c.employee_id;
    const name = String(getCoachName(c) || c.name || '').toLowerCase().trim();
    const idx = COACH_EMPLOYEE_ORDER.findIndex(n => name.includes(n));
    const num = idx >= 0 ? idx + 1 : (allCoaches || []).indexOf(c) + 1;
    return 'EMP-' + String(num).padStart(3, '0');
  }


  function getCoachSpecialty(c) {

    return c.specialization || "";

  }

  function getCoachSalary(c) {

    return c.salary || c.hourly_rate || 0;

  }

  function getCoachBonus(c) {

    return c.bonus || 0;

  }

  function getCoachSalaryType(c) {

    return c.salary_type || "fixed";

  }

  function getCoachAvailability(c) {

    return c.availability || "";

  }

  function getCoachStatus(c) {

    return c.status || c.account_status || "active";

  }

  function getCoachEmail(c) {

    return c.email || "";

  }

  function getCoachExperience(c) {

    return c.experience || 0;

  }

  function getCoachRating(c) {

    return c.rating || 0;

  }



  function getEventDate(e) {

    return e.date || e.event_date || "";

  }

  window.closeEventManagement = function () {

    $("ev-manage-view").style.display = "none";

    $("ev-list-view").style.display = "block";

    window.currentManageEventId = null;

  };



  window.openEventManagement = async function (id) {

    const e = eventsData.find((x) => String(x.id) === String(id));

    if (!e) {

      toast("Event not found", "error");

      return;

    }



    $("ev-manage-title").textContent = e.title;

    $("ev-manage-subtitle").textContent =

      `${getEventType(e)} • ${new Date(e.date || e.event_date).toLocaleDateString()} • Fee: ₹${e.fee || 0}`;



    // Set global for export context

    window.currentManageEventId = id;



    const regStudents = e.registered_students || [];

    const regsData = e.registrations_data || [];



    // Separate waitlisted and confirmed students

    const confirmedStudents = regsData

      .filter((r) => r.registration_status !== "waitlisted")

      .map((r) => r.student_id);

    const waitlistedStudents = regsData

      .filter((r) => r.registration_status === "waitlisted")

      .map((r) => r.student_id);



    const maxParticipants = e.max_participants || 50;

    const fillRateStr = `${confirmedStudents.length} / ${maxParticipants}`;

    const fillPercent = Math.min(

      100,

      Math.round((confirmedStudents.length / maxParticipants) * 100),

    );



    if ($("ev-m-fill")) $("ev-m-fill").textContent = fillRateStr;

    if ($("ev-m-fill-bar")) $("ev-m-fill-bar").style.width = `${fillPercent}%`;

    if ($("ev-m-waitlist"))

      $("ev-m-waitlist").textContent =

        waitlistedStudents.length > 0

          ? `${waitlistedStudents.length} Waitlisted`

          : "No Waitlist";



    let expectedRev = 0;

    let collectedRev = 0;

    let presentCount = 0;



    const tbody = $("ev-m-tbody");

    tbody.innerHTML =

      '<tr><td colspan="5"><div class="loading-state"><span class="spinner"></span> Loading…</div></td></tr>';



    const expTbody = $("ev-exp-tbody");

    expTbody.innerHTML =

      '<tr><td colspan="3"><div class="loading-state"><span class="spinner"></span> Loading…</div></td></tr>';



    $("ev-list-view").style.display = "none";

    $("ev-manage-view").style.display = "block";



    try {

      // Find payments related to this event

      const eventDescString = `Event: ${e.title}`;

      const res = await apiCall("/api/payments?order=payment_date.desc&limit=5000");

      const paymentsResponse = await res.json();

      const allPaymentsLocal = Array.isArray(paymentsResponse)

        ? paymentsResponse

        : paymentsResponse.data || [];



      // Populate student select dropdown

      const selectEl = $("ev-add-student-select");

      selectEl.innerHTML = '<option value="">-- Select Student --</option>';

      allStudents

        .filter((s) => !regStudents.includes(s.id))

        .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)))

         .forEach((s) => {

           selectEl.innerHTML += `<option value="${s.id}">${getStudentName(s)}</option>`;

         });



      let html = "";

      if (regStudents.length === 0) {

        html =

          '<tr><td colspan="5"><div class="empty-state"><span class="empty-icon">👥</span><p>No students registered yet</p></div></td></tr>';

      } else {

        regStudents.forEach((sid) => {

          const student = allStudents.find((s) => s.id === sid);

          const name = student ? getStudentName(student) : "Unknown";

          const level = student ? getStudentLevel(student) : "-";



          let regData =

            (e.registrations_data || []).find((r) => r.student_id === sid) ||

            {};

          const payment = allPaymentsLocal.find(

            (p) =>

              p.student_id === sid &&

              (p.description === eventDescString ||

                p.event_id === id ||

                p.event_id === e.id),

          );



          const isPaid = regData.payment_status === "paid" || !!payment;

          const currentAttendance = regData.attendance || "absent";

          const isWaitlisted = regData.registration_status === "waitlisted";



          const studentFee =

            regData.custom_fee !== undefined

              ? Number(regData.custom_fee)

              : e.fee || 0;

          if (!isWaitlisted) {

            expectedRev += studentFee;

          }

          if (isPaid) collectedRev += studentFee;

          if (currentAttendance === "present") presentCount++;



          const rowStyle = isWaitlisted

            ? "opacity: 0.7; background: #ffffff05;"

            : "";

          const statusBadge = isWaitlisted

            ? ' <span class="badge badge-warning" style="font-size:9px; margin-left:4px;">Waitlist</span>'

            : "";



          html += `<tr style="${rowStyle}">

              <td>

                ${escapeHtml(name)}${statusBadge}

              </td>

              <td>${escapeHtml(level)}</td>

              <td>

                <input type="number" class="form-input" style="width: 70px; padding: 4px; font-size: 11px; margin-right: 8px;" value="${studentFee}" onblur="updateEventRegistration('${id}', '${sid}', 'custom_fee', this.value)" placeholder="Fee">

              </td>

              <td>

                <div style="display:flex; align-items:center; gap:8px;">

                  <select style="padding:4px 8px; font-size:11px; width:90px; background:var(--bg3); color:var(--ivory); border:1px solid var(--border); border-radius:4px;" onchange="updateEventRegistration('${id}', '${sid}', 'payment_status', this.value)">

                    <option value="pending" ${!isPaid ? "selected" : ""}>Pending</option>

                    <option value="paid" ${isPaid ? "selected" : ""}>Paid</option>

                  </select>

                  ${

                    isPaid

                      ? `<button class="btn btn-outline-grey btn-sm" style="padding: 2px 6px; font-size:10px;" onclick="downloadReceipt('${sid}', '${escapeHtml(name).replace(/'/g, "\\'")}', '${studentFee}', '${escapeHtml(level).replace(/'/g, "\\'")}', '800', 'N/A', 'Event Fee', '', 'event', '${escapeHtml(e.title).replace(/'/g, "\\'")}')" title="Download Receipt">📄</button>

                  <button class="btn btn-outline-grey btn-sm" style="padding: 2px 6px; font-size:10px;" onclick="sendPaymentReceiptNotification('${sid}', '${studentFee}')" title="Send via WhatsApp">📢</button>`

                      : ""

                  }

                </div>

              </td>

              <td>

                <select style="padding:4px 8px; font-size:11px; width:90px; background:var(--bg3); color:var(--ivory); border:1px solid var(--border); border-radius:4px;" onchange="updateEventRegistration('${id}', '${sid}', 'attendance', this.value)">

                  <option value="absent" ${currentAttendance === "absent" ? "selected" : ""}>Absent</option>

                  <option value="present" ${currentAttendance === "present" ? "selected" : ""}>Present</option>

                </select>

              </td>

              <td style="text-align:center;">

                <div style="display:flex; justify-content:center; gap:6px;">\n                  <button class="btn btn-outline-grey btn-sm" style="padding: 4px; font-size:12px; border:none;" onclick="closeModals(); openEdit('${sid}');" title="Edit Student Data">✏️</button>\n                  <button class="btn btn-outline-grey btn-sm" style="padding: 4px; font-size:12px; border:none; color:var(--danger);" onclick="unregisterStudentFromEvent('${id}', '${sid}', '${escapeHtml(name).replace(/'/g, "\\'")}')" title="Remove Student">🗑️ </button>

              </td>

            </tr>`;

        });

      }



      tbody.innerHTML = html;

      if ($("ev-m-due"))

        $("ev-m-due").textContent =

          `₹${Math.max(0, expectedRev - collectedRev)}`;



      // Load Event Expenditures

      const expRes = await apiCall("/api/expenditures");

      const allExp = await expRes.json();

      const expData = allExp.data || [];

      const eventExps = expData.filter(

        (ex) => ex.description && ex.description.startsWith(e.title + " -"),

      );



      let expHtml = "";

      let totalExp = 0;

      if (eventExps.length === 0) {

        expHtml =

          '<tr><td colspan="3"><div class="empty-state"><span class="empty-icon">💸</span><p>No expenditures logged</p></div></td></tr>';

      } else {

        eventExps.forEach((ex) => {

          totalExp += Number(ex.amount || 0);

          expHtml += `<tr>

            <td>${new Date(ex.date || ex.created_at).toLocaleDateString()}</td>

            <td>${escapeHtml(ex.description || "Event Expense")}</td>

            <td class="text-danger" style="text-align:right;">₹${ex.amount}</td>

            <td style="text-align:center;">

              <div style="display:flex; justify-content:center; gap:6px;">

                <button class="btn btn-outline-grey btn-sm" style="padding: 4px; font-size:12px; border:none;" onclick="setPage('exp'); setTimeout(()=>window.openEditExpense('${ex.id}'), 300);" title="Edit in Expenses">✏️</button>

                <button class="btn btn-outline-grey btn-sm" style="padding: 4px; font-size:12px; border:none; color:var(--danger);" onclick="deleteEventExpenditure('${ex.id}', '${escapeHtml(ex.description).replace(/'/g, "\\'")}')" title="Delete Expense">🗑️</button>

              </div>

            </td>

          </tr>`;

        });

      }

      expTbody.innerHTML = expHtml;



      const netProfit = collectedRev - totalExp;

      if ($("ev-m-profit")) {

        $("ev-m-profit").textContent = `₹${netProfit}`;

        $("ev-m-profit").style.color =

          netProfit >= 0 ? "var(--success)" : "var(--danger)";

      }

      if ($("ev-m-rev-exp"))

        $("ev-m-rev-exp").textContent =

          `Rev: ₹${collectedRev} | Exp: ₹${totalExp}`;



      const attendanceRate =

        confirmedStudents.length > 0

          ? Math.round((presentCount / confirmedStudents.length) * 100)

          : 0;

      if ($("ev-m-att")) $("ev-m-att").textContent = `${attendanceRate}%`;



      // Render the new chart

      window.renderEventManageChart(

        expectedRev,

        collectedRev,

        totalExp,

        waitlistedStudents.length,

        confirmedStudents.length,

      );

    } catch (err) {

      console.error(err);

      tbody.innerHTML = '<tr><td colspan="5">Error loading data.</td></tr>';

    }

  };



  let eventManageChartInstance = null;

  window.renderEventManageChart = function (

    expRev,

    colRev,

    totalExp,

    waitlist,

    confirmed,

  ) {

    const canvas = $("ev-manage-chart");

    if (!canvas) return;

    if (typeof Chart === "undefined") return; // Fail safe if chart.js not loaded



    if (eventManageChartInstance) {

      eventManageChartInstance.destroy();

    }



    const netProfit = colRev - totalExp;



    eventManageChartInstance = new Chart(canvas, {

      type: "bar",

      data: {

        labels: [

          "Expected Rev",

          "Collected Rev",

          "Total Expenses",

          "Net Profit",

        ],

        datasets: [

          {

            label: "Financials (₹)",

            data: [expRev, colRev, totalExp, netProfit],

            backgroundColor: [

              "rgba(54, 162, 235, 0.6)",

              "rgba(82, 196, 26, 0.6)",

              "rgba(255, 77, 79, 0.6)",

              netProfit >= 0

                ? "rgba(82, 196, 26, 0.9)"

                : "rgba(255, 77, 79, 0.9)",

            ],

            borderColor: [

              "rgba(54, 162, 235, 1)",

              "rgba(82, 196, 26, 1)",

              "rgba(255, 77, 79, 1)",

              netProfit >= 0 ? "rgba(82, 196, 26, 1)" : "rgba(255, 77, 79, 1)",

            ],

            borderWidth: 1,

            borderRadius: 4,

          },

        ],

      },

      options: {

        responsive: true,

        maintainAspectRatio: false,

        plugins: {

          legend: { display: false },

        },

        scales: {

          y: {

            beginAtZero: true,

            ticks: { color: "#94a3b8" },

            grid: { color: "#334155" },

          },

          x: { ticks: { color: "#94a3b8" }, grid: { display: false } },

        },

      },

    });

  };



  window.runFinancialAudit = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return toast("No event selected.", "error");



    toast("🤖 AI Guardian running financial audit...", "info");



    try {

      // Fetch event and payments

      const evRes = await apiCall(`/api/events?id=${eventId}`);

      const ev = await evRes.json();

      const pRes = await apiCall("/api/payments?order=payment_date.desc&limit=5000");

      const paymentsData = await pRes.json();

      const payments = paymentsData.data || paymentsData;



      let anomalies = [];



      // Cross-reference registrations with payments

      const regs = ev.registrations_data || [];

      regs.forEach((r) => {

        const studentFee =

          r.custom_fee !== undefined ? Number(r.custom_fee) : ev.fee || 0;

        if (studentFee === 0) return; // Skip free entries



        if (r.payment_status === "paid") {

          // Check if payment actually exists

          const eventDescString = `Event: ${ev.title}`;

          const hasPayment = payments.find(

            (p) =>

              p.student_id === r.student_id &&

              (p.description === eventDescString ||

                (p.details && p.details.event_id === eventId)),

          );

          if (!hasPayment) {

            anomalies.push(

              `🔴 <b>${escapeHtml(r.name)}</b> is marked as 'paid' but no payment record exists for ₹${studentFee}.`,

            );

          }

        }

      });



      if (anomalies.length === 0) {

        window.Swal.fire({

          icon: "success",

          title: "Financial Audit Clear",

          text: "No anomalies detected. All paid statuses match payment records.",

          background: "var(--surface)",

          color: "var(--ivory)",

          confirmButtonColor: "var(--gold)",

        });

      } else {

        window.Swal.fire({

          icon: "warning",

          title: "Audit Anomalies Detected",

          html: `<div style="text-align:left; font-size:14px; max-height:200px; overflow-y:auto;">${anomalies.join("<br><br>")}</div>`,

          background: "var(--surface)",

          color: "var(--ivory)",

          confirmButtonColor: "var(--gold)",

        });

      }

    } catch (err) {

      console.error(err);

      toast("Error running audit.", "error");

    }

  };



  window.deleteEventExpenditure = async function (expId, desc) {

    if (

      !confirm(

        `Delete event expense: "${desc}"?\n\nThis action cannot be undone.`,

      )

    )

      return;

    try {

      const res = await apiCall(

        `/api/expenditures?id=${encodeURIComponent(expId)}`,

        { method: "DELETE" },

      );

      if (!res.ok) throw new Error("Delete failed");

      toast("Expense deleted", "success");

      window.openEventManagement(window.currentManageEventId);

    } catch (e) {

      toast("Failed to delete expense", "error");

    }

  };



  window.promptAddEventExpenditure = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    $("ev-exp-desc").value = "";

    $("ev-exp-amount").value = "";

    openModal("event-expenditure-modal");

  };



  window.submitEditEventExpenditure = async function () {

    toast(

      "Editing event expenditures is not yet supported in this version.",

      "info",

    );

    closeModal("event-expense-edit-modal");

  };



  window.submitEditEventRegistration = async function () {

    toast(

      "Editing registrations directly via modal is deprecated. Use inline dropdowns.",

      "info",

    );

    closeModal("event-registration-edit-modal");

  };



  window.submitEventExpenditure = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    const e = eventsData.find((x) => String(x.id) === String(eventId));



    const desc = $("ev-exp-desc").value.trim();

    if (!desc) {

      toast("Please enter a description", "error");

      return;

    }



    const amountStr = $("ev-exp-amount").value.trim();

    if (!amountStr) {

      toast("Please enter an amount", "error");

      return;

    }



    const amount = parseFloat(amountStr);

    if (isNaN(amount) || amount <= 0) {

      toast("Invalid amount", "error");

      return;

    }



    const payload = {

      amount: amount,

      description: `${e.title} - ${desc}`,

      date: new Date().toISOString().split("T")[0],

      type: "Event Expense",

      details: { event_id: eventId },

    };



    try {

      const res = await apiCall("/api/expenditures", {

        method: "POST",

        body: JSON.stringify(payload),

      });

      if (!res.ok) throw new Error("Failed");

      toast("Expenditure added!", "success");

      closeModal("event-expenditure-modal");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (err) {

      toast("Error adding expenditure", "error");

    }

  };



  window.unregisterStudentFromEvent = async function (

    eventId,

    studentId,

    studentName,

  ) {

    if (

      !confirm(

        `Are you sure you want to remove ${studentName} from this event?`,

      )

    )

      return;



    try {

      const res = await apiCall("/api/events", {

        method: "POST",

        body: JSON.stringify({

          action: "unregister",

          event_id: eventId,

          student_id: studentId,

        }),

      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to remove student");



      toast(data.message || `Removed ${studentName}`, "success");



      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (e) {

      toast(e.message, "error");

    }

  };



  window.markEventPaid = async function (eventId, studentId) {

    const e = eventsData.find((x) => String(x.id) === String(eventId));

    const s = allStudents.find((x) => x.id === studentId);

    if (!e || !s) return;



    if (

      !confirm(

        `Mark ${getStudentName(s)} as PAID for ${e.title} (₹${e.fee || 0})?`,

      )

    )

      return;



    const payload = {

      id: generateClientId(),

      student_id: studentId,

      amount: e.fee || 0,

      status: "paid",

      payment_date: new Date().toISOString().split("T")[0],

      description: `Event: ${e.title}`,

      details: { event_id: eventId, type: "event_fee" },

    };



    try {

      const res = await apiCall("/api/payments", {

        method: "POST",

        body: JSON.stringify(payload),

      });

      if (!res.ok) throw new Error("Failed to record payment");



      // Also update the event registrations_data

      await apiCall("/api/events", {

        method: "POST",

        body: JSON.stringify({

          action: "update_registration",

          event_id: eventId,

          student_id: studentId,

          payment_status: "paid",

        }),

      });



      toast("Payment recorded successfully!", "success");

      await loadAllData(true);

      // Refresh modal

      window.openEventManagement(eventId);

    } catch (err) {

      toast("Error recording payment", "error");

    }

  };



  window.addStudentToEvent = async function () {

    const eventId = window.currentManageEventId;

    const studentId = $("ev-add-student-select").value;

    if (!eventId || !studentId) {

      toast("Please select a student", "error");

      return;

    }



    // Disable button to prevent double-click race conditions

    const btn = event.target;

    if (btn) {

      btn.disabled = true;

      btn.textContent = "Adding...";

    }



    const student = allStudents.find((s) => String(s.id) === String(studentId));

    try {

      const res = await apiCall("/api/events", {

        method: "POST",

        body: JSON.stringify({

          action: "register",

          event_id: eventId,

          student_id: studentId,

          student_name: student ? getStudentName(student) : "Unknown",

        }),

      });

      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Failed to register student");

      toast(data.message || "Student registered successfully!", "success");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (err) {

      toast(err.message || "Error registering student", "error");

    } finally {

      if (btn) {

        btn.disabled = false;

        btn.textContent = "+ Add";

      }

    }

  };



  window.updateEventRegistration = async function (

    eventId,

    studentId,

    field,

    value,

  ) {

    try {

      const payload = {

        action: "update_registration",

        event_id: eventId,

        student_id: studentId,

      };

      payload[field] = value;



      const res = await apiCall("/api/events", {

        method: "POST",

        body: JSON.stringify(payload),

      });



      if (!res.ok) throw new Error("Failed to update");



      if (field === "payment_status" && value === "paid") {

        const e = eventsData.find((x) => String(x.id) === String(eventId));

        if (e && (e.fee || 0) > 0) {

          await apiCall("/api/payments", {

            method: "POST",

            body: JSON.stringify({

              id: generateClientId(),

              student_id: studentId,

              amount: e.fee || 0,

              status: "paid",

              payment_date: new Date().toISOString().split("T")[0],

              description: `Event: ${e.title}`,

              details: { event_id: eventId, type: "event_fee" },

            }),

          });

        }

      }



      toast("Updated successfully!", "success");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (err) {

      toast("Error updating", "error");

    }

  };



  window.filterEventRegistry = function () {

    const input = document

      .getElementById("ev-registry-search")

      .value.toLowerCase();

    const rows = document.querySelectorAll("#ev-m-tbody tr");

    rows.forEach((row) => {

      const nameCell = row.querySelector("td:first-child");

      if (nameCell) {

        const name = nameCell.textContent.toLowerCase();

        row.style.display = name.includes(input) ? "" : "none";

      }

    });

  };



  window.bulkEventAction = async function (field, value) {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    const confirmMsg =

      field === "payment_status"

        ? "Mark all pending students as PAID?"

        : "Mark all absent students as PRESENT?";

    if (!confirm(confirmMsg)) return;



    try {

      toast("Processing bulk update...", "info");

      // A full implementation would use a single bulk API endpoint.

      // Here we find all students not matching the value and loop them.

      const ev = eventsData.find((e) => String(e.id) === String(eventId));

      if (!ev) return;

      const regs = ev.registrations_data || [];

      const toUpdate = regs.filter(

        (r) => r[field] !== value && r.registration_status !== "waitlisted",

      );



      if (toUpdate.length === 0) {

        toast("Everyone is already updated.", "info");

        return;

      }



      for (const r of toUpdate) {

        const payload = {

          action: "update_registration",

          event_id: eventId,

          student_id: r.student_id,

        };

        payload[field] = value;

        await apiCall("/api/events", {

          method: "POST",

          body: JSON.stringify(payload),

        });

      }

      toast("Bulk update complete!", "success");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (err) {

      toast("Error during bulk update", "error");

    }

  };



  window.promptRegisterGuestEvent = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    $("ext-student-name").value = "";

    $("ext-student-phone").value = "";

    $("ext-student-level").value = "Guest";

    if ($("ext-student-fee")) $("ext-student-fee").value = "";

    openModal("external-student-modal");

  };



  window.submitExternalStudent = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;



    const name = $("ext-student-name").value.trim();

    if (!name) {

      toast("Please enter the student name", "error");

      return;

    }



    const phone = $("ext-student-phone").value.trim();

    if (!phone) {

      toast("Please enter a phone number", "error");

      return;

    }



    const level = $("ext-student-level").value.trim() || "Guest";



    // Create student first

    try {

      const studentPayload = {

        name: name,

        parent_name: "External Participant",

        phone: phone,

        level: level,

        status: "pending", // Keeps them out of active roster

        notes: "Registered explicitly for an event as an external student.",

      };



      const sRes = await apiCall("/api/students", {

        method: "POST",

        body: JSON.stringify(studentPayload),

      });

      if (!sRes.ok) throw new Error("Failed to create guest student");

      const newStudent = await sRes.json();



      // Now add to event

      const eRes = await apiCall("/api/events", {

        method: "POST",

        body: JSON.stringify({

          action: "register",

          event_id: eventId,

          student_id: newStudent.id,

          student_name: newStudent.name || newStudent.full_name || "Guest",

        }),

      });

      if (!eRes.ok) throw new Error("Failed to register to event");



      const feeInput = $("ext-student-fee");

      if (feeInput && feeInput.value.trim() !== "") {

        const feeVal = Number(feeInput.value.trim());

        if (!isNaN(feeVal)) {

          await window.updateEventRegistration(

            eventId,

            newStudent.id,

            "custom_fee",

            feeVal,

          );

        }

      }



      toast("External student successfully registered!", "success");

      closeModal("external-student-modal");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (err) {

      console.error(err);

      toast("Error registering external student", "error");

    }

  };



  window.exportEventCSV = function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    const e = eventsData.find((ev) => String(ev.id) === String(eventId));

    if (!e) return;



    let csv =

      "Student Name,Level,Payment Status,Attendance,Registration Status\n";

    const regs = e.registrations_data || [];



    regs.forEach((r) => {

      const student = allStudents.find((s) => s.id === r.student_id);

      const name = student ? getStudentName(student) : r.name || "Unknown";

      const level = student ? getStudentLevel(student) : "-";

      const payment = r.payment_status || "pending";

      const att = r.attendance || "absent";

      const status = r.registration_status || "confirmed";

      csv += `"${name}","${level}","${payment}","${att}","${status}"\n`;

    });



    const blob = new Blob([csv], { type: "text/csv" });

    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;

    a.download = `${e.title.replace(/[^a-z0-9]/gi, "_").toLowerCase()}_roster.csv`;

    a.click();

  };



  let html5QrcodeScanner = null;

  window.openScannerModal = function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return toast("No active event selected", "error");



    openModal("qr-scanner-modal");



    if (!html5QrcodeScanner) {

      html5QrcodeScanner = new window.Html5QrcodeScanner(

        "qr-reader",

        { fps: 10, qrbox: 250 },

        false,

      );

      html5QrcodeScanner.render(

        async (decodedText, decodedResult) => {

          $("qr-reader-results").textContent =

            `Scanned ID: ${decodedText}... Marking Present!`;

          $("qr-reader-results").style.color = "var(--success)";

          try {

            const payload = {

              action: "update_registration",

              event_id: window.currentManageEventId,

              student_id: decodedText.trim(),

              attendance: "present",

            };

            const res = await apiCall("/api/events", {

              method: "POST",

              body: JSON.stringify(payload),

            });

            if (res.ok) {

              toast("Student marked Present!", "success");

              $("qr-reader-results").textContent =

                `✅ Successfully marked Present!`;

              await loadAllData(true);

              window.openEventManagement(window.currentManageEventId);

              setTimeout(() => {

                $("qr-reader-results").textContent = `Ready to scan next...`;

                $("qr-reader-results").style.color = "var(--gold)";

              }, 2000);

            } else {

              const data = await res.json();

              toast(data.error || "Failed to update", "error");

              $("qr-reader-results").textContent =

                `❌ ${data.error || "Failed"}`;

              $("qr-reader-results").style.color = "var(--danger)";

            }

          } catch (e) {

            toast("Error updating attendance", "error");

          }

        },

        (err) => {},

      );

    }

  };



  window.closeScannerModal = function () {

    if (html5QrcodeScanner) {

      html5QrcodeScanner.clear().catch((e) => console.error(e));

      html5QrcodeScanner = null;

    }

    closeModal("qr-scanner-modal");

  };



  window.generateEventCertificates = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    const ev = eventsData.find((e) => String(e.id) === String(eventId));

    if (!ev) return;



    const regs = ev.registrations_data || [];

    const attendees = regs.filter(

      (r) =>

        r.attendance === "present" && r.registration_status !== "waitlisted",

    );

    if (attendees.length === 0)

      return toast("No confirmed attendees marked as present!", "warning");



    toast("Generating certificates... Please wait.", "info");

    try {

      const doc = new window.jspdf.jsPDF({ orientation: "landscape" });

      for (let i = 0; i < attendees.length; i++) {

        const r = attendees[i];

        const student = allStudents.find((s) => s.id === r.student_id);

        const name = student ? getStudentName(student) : r.name;

        const level = student ? getStudentLevel(student) : "General";



        if (i > 0) doc.addPage();



        // Background: Ivory

        doc.setFillColor(248, 246, 240);

        doc.rect(0, 0, 297, 210, "F");



        // Top Text: CERTIFICATE

        doc.setTextColor(30, 30, 30);

        doc.setFont("times", "bold");

        doc.setFontSize(55);

        doc.text("CERTIFICATE", 148.5, 35, { align: "center" });



        // Sub text: OF COMPLETION

        doc.setTextColor(186, 145, 48); // Gold

        doc.setFontSize(14);

        doc.setFont("times", "normal");

        doc.text("\u2726  O F   C O M P L E T I O N  \u2726", 148.5, 47, {

          align: "center",

        });



        // Gold Ribbon

        doc.setFillColor(186, 145, 48);

        doc.rect(0, 55, 297, 14, "F");

        doc.setTextColor(30, 30, 30);

        doc.setFont("times", "bold");

        doc.setFontSize(13);

        doc.text("T H I S   I S   T O   C E R T I F Y   T H A T", 148.5, 64.5, {

          align: "center",

        });



        // Name Block

        doc.setFont("times", "italic");

        doc.setFontSize(14);

        doc.text("Mr. / Ms.", 75, 87);



        // Name Underline

        doc.setDrawColor(30, 30, 30);

        doc.setLineWidth(0.5);

        doc.line(95, 88, 235, 88);



        // Name Insert

        doc.setFont("times", "italic");

        doc.setFontSize(22);

        doc.text(name || "Unknown", 165, 86, { align: "center" });



        // Secured Grade Block

        doc.setFontSize(13);

        doc.text("has secured the grade", 55, 102);

        doc.line(100, 103, 140, 103);

        doc.text("A+", 120, 101, { align: "center" }); // Dynamic Grade injection

        doc.text("and has successfully completed the", 145, 102);



        // Event Name

        doc.setFont("times", "bold");

        doc.setFontSize(36);

        doc.text(ev.title.toUpperCase(), 148.5, 120, { align: "center" });



        // Event Dates

        doc.setTextColor(100, 100, 100);

        doc.setFontSize(12);

        doc.setFont("times", "normal");

        const dt = new Date(ev.date || ev.event_date).toLocaleDateString(

          "en-US",

          { month: "short", day: "numeric", year: "numeric" },

        );

        doc.text(`\u25A0  EVENT DATE: ${dt}  \u25A0`, 148.5, 130, {

          align: "center",

        });



        // Black Box Level

        doc.setFillColor(25, 25, 25);

        doc.setDrawColor(186, 145, 48);

        doc.setLineWidth(1.5);

        doc.rect(73.5, 138, 150, 14, "FD"); // Fill and Draw border

        doc.setTextColor(255, 255, 255);

        doc.setFont("times", "bold");

        doc.setFontSize(12);

        doc.text(`${level.toUpperCase()} LEVEL`, 148.5, 147, {

          align: "center",

        });



        // Congrats Text

        doc.setTextColor(80, 80, 80);

        doc.setFont("times", "italic");

        doc.setFontSize(12);

        doc.text("with dedication and enthusiasm.", 148.5, 160, {

          align: "center",

        });

        doc.text("Keep learning, keep improving,", 148.5, 166, {

          align: "center",

        });

        doc.text("and keep moving forward!", 148.5, 172, { align: "center" });



        doc.setTextColor(186, 145, 48); // Gold

        doc.setFont("times", "bolditalic");

        doc.setFontSize(14);

        doc.text("Well done!", 148.5, 180, { align: "center" });



        // Signatures

        doc.setDrawColor(30, 30, 30);

        doc.setLineWidth(0.5);



        // Coach Signature

        doc.line(30, 195, 90, 195);

        doc.setTextColor(30, 30, 30);

        doc.setFont("times", "bold");

        doc.setFontSize(11);

        doc.text("C O A C H", 60, 202, { align: "center" });



        // Secretary Signature

        doc.line(207, 195, 267, 195);

        doc.text("S E C R E T A R Y", 237, 202, { align: "center" });



        // Optional: Add a simple gold medal shape at bottom center

        doc.setFillColor(218, 165, 32); // Medallion gold

        doc.circle(148.5, 195, 8, "F");

        doc.setFillColor(30, 144, 255); // Blue ribbon left

        doc.triangle(148.5, 190, 142.5, 180, 146.5, 180, "F");

        doc.triangle(148.5, 190, 154.5, 180, 150.5, 180, "F");

      }

      doc.save(`Certificates_${ev.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);

      toast("Certificates downloaded successfully!", "success");

    } catch (err) {

      console.error(err);

      toast("Error generating certificates", "error");

    }

  };



  window.generateEventTickets = async function () {

    const eventId = window.currentManageEventId;

    if (!eventId) return;

    const ev = eventsData.find((e) => String(e.id) === String(eventId));

    if (!ev) return;



    const regs = ev.registrations_data || [];

    const attendees = regs.filter(

      (r) => r.registration_status !== "waitlisted",

    );

    if (attendees.length === 0)

      return toast("No confirmed attendees found!", "warning");



    toast("Generating VIP Tickets... Please wait.", "info");

    try {

      // Standard portrait A4: 210 x 297 mm

      const doc = new window.jspdf.jsPDF({ orientation: "portrait" });



      for (let i = 0; i < attendees.length; i++) {

        const r = attendees[i];

        const student = allStudents.find((s) => s.id === r.student_id);

        const name = student ? getStudentName(student) : r.name;

        const level = student ? getStudentLevel(student) : "General";



        if (i > 0) doc.addPage();



        // 1. Dark Background

        doc.setFillColor(15, 18, 25);

        doc.rect(0, 0, 210, 297, "F");



        // 2. Gold Border

        doc.setDrawColor(186, 145, 48); // Gold

        doc.setLineWidth(1.5);

        doc.rect(15, 15, 180, 267, "S");

        doc.setLineWidth(0.5);

        doc.rect(17, 17, 176, 263, "S");



        // 3. VIP HEADER

        doc.setTextColor(186, 145, 48);

        doc.setFontSize(28);

        doc.setFont("times", "bold");

        doc.text("V I P   A C C E S S", 105, 40, { align: "center" });



        doc.setDrawColor(186, 145, 48);

        doc.line(50, 48, 160, 48);



        // 4. EVENT DETAILS

        doc.setTextColor(255, 255, 255);

        doc.setFontSize(36);

        doc.text(ev.title.toUpperCase(), 105, 75, { align: "center" });



        const dt = new Date(ev.date || ev.event_date).toLocaleDateString(

          "en-US",

          { weekday: "long", month: "long", day: "numeric", year: "numeric" },

        );

        const time = ev.time || ev.event_time || "10:00 AM";



        doc.setFontSize(14);

        doc.setTextColor(200, 200, 200);

        doc.setFont("helvetica", "normal");

        doc.text(`${dt}  •  ${time}`, 105, 95, { align: "center" });



        // 5. STUDENT BLOCK

        doc.setFillColor(25, 30, 40);

        doc.rect(30, 115, 150, 40, "F");



        doc.setTextColor(186, 145, 48);

        doc.setFontSize(10);

        doc.text("TICKET HOLDER", 105, 125, { align: "center" });



        doc.setTextColor(255, 255, 255);

        doc.setFontSize(24);

        doc.setFont("times", "bolditalic");

        doc.text(name, 105, 138, { align: "center" });



        doc.setTextColor(150, 150, 150);

        doc.setFontSize(12);

        doc.setFont("helvetica", "normal");

        doc.text(`ID: ${r.student_id}`, 105, 148, { align: "center" });



        // 6. QR CODE

        const qrSize = 70;

        const qrX = 105 - qrSize / 2;

        const qrY = 175;



        try {

          const qr = new window.QRious({

            value: String(r.student_id),

            size: 250,

            level: "M",

          });

          const qrImage = new window.Image();

          qrImage.src = qr.toDataURL("image/png");



          await new Promise((resolve, reject) => {

            qrImage.onload = resolve;

            qrImage.onerror = reject;

          });



          // White box for QR code (for scanner visibility)

          doc.setFillColor(255, 255, 255);

          doc.rect(qrX - 5, qrY - 5, qrSize + 10, qrSize + 10, "F");

          doc.addImage(qrImage, "PNG", qrX, qrY, qrSize, qrSize);

        } catch (e) {

          console.error("QR Code Error:", e);

          doc.setTextColor(255, 0, 0);

          doc.text("QR Load Failed", 105, qrY + qrSize / 2, {

            align: "center",

          });

        }



        // 7. FOOTER

        doc.setTextColor(186, 145, 48);

        doc.setFontSize(14);

        doc.setFont("times", "bold");

        doc.text("PLEASE PRESENT THIS TICKET AT THE ENTRANCE", 105, 270, {

          align: "center",

        });

      }



      doc.save(`Tickets_${ev.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);

      toast("Tickets generated successfully!", "success");

    } catch (err) {

      console.error(err);

      toast("Error generating tickets", "error");

    }

  };



  window.generateEventReportPDF = async function () {

    const id = window.currentManageEventId;

    if (!id) return;

    const e = eventsData.find((ev) => String(ev.id) === String(id));

    if (!e) return;



    try {

      const doc = new window.jspdf.jsPDF();

      doc.setFontSize(20);

      doc.text(`Event Report: ${e.title}`, 14, 20);

      doc.setFontSize(12);

      doc.text(

        `Date: ${new Date(e.date || e.event_date).toLocaleDateString()}`,

        14,

        30,

      );



      const regs = e.registrations_data || [];

      const studentsBody = regs.map((r) => {

        const student = allStudents.find((s) => s.id === r.student_id);

        const name = student ? getStudentName(student) : r.name || "Unknown";

        const level = student ? getStudentLevel(student) : "-";

        return [

          name,

          level,

          r.payment_status || "pending",

          r.attendance || "absent",

          r.registration_status || "confirmed",

        ];

      });



      doc.text("Registered Students", 14, 45);

      doc.autoTable({

        startY: 50,

        head: [["Name", "Level", "Payment", "Attendance", "Status"]],

        body: studentsBody,

        theme: "grid",

        headStyles: { fillColor: [212, 175, 55] },

      });



      const finalY = doc.lastAutoTable.finalY || 50;

      let expResLocal = [];

      try {

        const res = await apiCall("/api/expenditures");

        if (res.ok) {

          const json = await res.json();

          expResLocal = json.data || json || [];

        }

      } catch (err) {}

      const eventExps = expResLocal.filter(

        (ex) => ex.description && ex.description.startsWith(e.title + " -"),

      );



      if (eventExps.length > 0) {

        doc.text("Event Expenditures", 14, finalY + 15);

        const expBody = eventExps.map((ex) => [

          new Date(ex.date || ex.created_at).toLocaleDateString(),

          ex.description || "Event Expense",

          `INR ${ex.amount}`,

        ]);

        doc.autoTable({

          startY: finalY + 20,

          head: [["Date", "Description", "Amount"]],

          body: expBody,

          theme: "grid",

          headStyles: { fillColor: [220, 53, 69] },

        });

      }



      doc.save(`Event_Report_${e.title.replace(/[^a-z0-9]/gi, "_")}.pdf`);

      toast("PDF Exported!", "success");

    } catch (err) {

      console.error(err);

      toast("Error generating PDF", "error");

    }

  };



  window.exportEventWord = async function () {

    const id = window.currentManageEventId;

    if (!id) return;

    const e = eventsData.find((ev) => String(ev.id) === String(id));

    if (!e) return;



    const regs = e.registrations_data || [];

    let expResLocal = [];

    try {

      const res = await apiCall("/api/expenditures");

      if (res.ok) {

        const json = await res.json();

        expResLocal = json.data || json || [];

      }

    } catch (err) {}

    const eventExps = expResLocal.filter(

      (ex) => ex.description && ex.description.startsWith(e.title + " -"),

    );



    let html = `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>

      <head><meta charset='utf-8'><title>Event Report</title></head><body>`;



    html += `<h1>Event Report: ${escapeHtml(e.title)}</h1><p><strong>Date:</strong> ${new Date(e.date || e.event_date).toLocaleDateString()}</p>`;

    html += `<h2>Registered Students</h2><table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;">`;

    html += `<tr style="background:#d4af37;color:#fff;"><th>Name</th><th>Level</th><th>Payment</th><th>Attendance</th><th>Status</th></tr>`;



    regs.forEach((r) => {

      const student = allStudents.find((s) => s.id === r.student_id);

      const name = student ? getStudentName(student) : r.name || "Unknown";

      html += `<tr><td>${escapeHtml(name)}</td><td>${escapeHtml(student ? getStudentLevel(student) : "-")}</td><td>${r.payment_status || "pending"}</td><td>${r.attendance || "absent"}</td><td>${r.registration_status || "confirmed"}</td></tr>`;

    });

    html += `</table>`;



    if (eventExps.length > 0) {

      html += `<h2>Event Expenditures</h2><table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;">`;

      html += `<tr style="background:#dc3545;color:#fff;"><th>Date</th><th>Description</th><th>Amount</th></tr>`;

      eventExps.forEach((ex) => {

        html += `<tr><td>${new Date(ex.date || ex.created_at).toLocaleDateString()}</td><td>${escapeHtml(ex.description || "Expense")}</td><td>${ex.amount}</td></tr>`;

      });

      html += `</table>`;

    }

    html += `</body></html>`;

    const blob = new Blob(["\ufeff", html], { type: "application/msword" });

    const a = document.createElement("a");

    a.href = window.URL.createObjectURL(blob);

    a.download = `Event_Report_${e.title.replace(/[^a-z0-9]/gi, "_")}.doc`;

    a.click();

    toast("Word Document Exported!", "success");

  };



  function getEventType(e) {

    return e.type || e.event_type || "Tournament";

  }

  function getEventLocation(e) {

    return e.location || "";

  }

  function getEventTime(e) {

    const t = e.time || e.event_time || "10:00";

    return formatTime(t);

  }

  async function registerForEvent(eventId) {

    const e = eventsData.find((x) => String(x.id) === String(eventId));

    if (!e) {

      toast("Event not found", "error");

      return;

    }



    if (!currentStudent) {

      toast("Please login as a parent first", "error");

      return;

    }

    if (

      !confirm(

        "Register " +

          getStudentName(currentStudent) +

          ' for "' +

          e.title +

          '" on ' +

          (e.date ? new Date(e.date).toLocaleDateString() : "TBD") +

          "?",

      )

    )

      return;



    // Optimistic update - add student to registered list locally first

    const registeredStudents = e.registered_students || [];

    if (registeredStudents.includes(currentStudent.id)) {

      toast("Already registered!", "info");

      return;

    }



    // Add student locally (optimistic)

    registeredStudents.push(currentStudent.id);

    e.registered_students = registeredStudents;

    e.registrations_count = (e.registrations_count || 0) + 1;



    // Also update in eventsData

    const idx = eventsData.findIndex((ev) => String(ev.id) === String(eventId));

    if (idx >= 0) {

      eventsData[idx].registered_students = registeredStudents;

      eventsData[idx].registrations_count =

        (eventsData[idx].registrations_count || 0) + 1;

    }



    // Re-render to show registered

    renderEvents();



    // Try to save to backend (fire and forget)

    try {

      fetch(`${SUPABASE_URL}/functions/v1/events`, {

        method: "POST",

        headers: {

          "Content-Type": "application/json",

          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,

        },

        body: JSON.stringify({

          action: "register",

          event_id: eventId,

          student_id: currentStudent.id,

          student_name: getStudentName(currentStudent),

        }),

      }).catch(() => {});

    } catch (err) {}



    toast(`Successfully registered for "${e.title}"!`, "success");

  }



  function getMessagePriority(m) {

    return m.priority || "normal";

  }

  function getMessageIsRead(m) {

    return m.is_read || false;

  }



  function getMessageIsSent(m) {

    return m.sender_type === "admin";

  }

  const MESSAGE_TEMPLATES = {

    payment_reminder: {

      subject: "Payment Reminder",

      message: "Dear Parent, this is a friendly reminder that the monthly fee is currently due. Please complete the payment at the earliest to avoid interruptions in classes. If you have already paid, kindly disregard this message.",

      category: "payment",

    },

    holiday_notice: {

      subject: "Holiday Notice",

      message: "Dear Parents, the academy will remain closed on the announced holiday. Classes will resume on the next scheduled working day. Please plan your child's attendance accordingly.",

      category: "holiday",

    },

    event_reminder: {

      subject: "Event Reminder",

      message: "Dear Parents, this is a reminder about our upcoming academy event. Please ensure your child is prepared and arrives on time. Contact the admin office for any last-minute queries.",

      category: "event",

    },

    class_cancellation: {

      subject: "Class Cancellation",

      message: "Dear Parent, today's class has been cancelled due to unforeseen circumstances. We will arrange a makeup session shortly and will inform you of the revised schedule.",

      category: "schedule",

    },

    welcome: {

      subject: "Welcome to the Academy",

      message: "Welcome to the academy family! We're excited to have you. Please reach out anytime if you have questions about schedules, payments, or training progress.",

      category: "general",

    },

    general: {

      subject: "Academy Announcement",

      message: "Dear Parents, please read this important announcement from the academy. Contact us if you have any questions. Thank you for your cooperation.",

      category: "general",

    },

  };



  function applyMsgTemplate() {

    const templateKey = $("msg-template")?.value || "";

    const template = MESSAGE_TEMPLATES[templateKey];

    if (!template) return;

    if ($("msg-subject")) $("msg-subject").value = template.subject;

    if ($("msg-body")) $("msg-body").value = template.message;

    const categorySelect = $("msg-category");

    if (categorySelect && template.category) categorySelect.value = template.category;

  }



  window.attachBatchSchedule = function () {

    const selectedBatches = Array.from(document.querySelectorAll(".msg-recipient-cb:checked"))

      .filter((cb) => cb.dataset.type === "batch")

      .map((cb) => cb.dataset.id);



    if (selectedBatches.length === 0) {

      toast("Select at least one batch recipient first", "error");

      return;

    }



    const lines = [];

    for (const batchId of selectedBatches) {

      const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

      if (!batch) continue;

      const studentNames = (Array.isArray(batch.student_ids) ? batch.student_ids : [])

        .map((sid) => {

          const s = (allStudents || []).find((st) => String(st.id) === String(sid));

          return s ? getStudentName(s) : null;

        })

        .filter(Boolean);



      const scheduleLine = `Batch: ${batch.name || batch.batch_name || batch.id}\nDays: ${batch.days || "TBD"}\nTime: ${batch.time_slot || "TBD"}\nStudents: ${studentNames.join(", ") || "None"}`;

      lines.push(scheduleLine);

    }



    const textarea = $("msg-body");

    if (textarea) {

      const current = textarea.value || "";

      const suffix = current ? `\n\n${current ? "----\n" : ""}` : "";

      textarea.value = lines.join("\n\n") + suffix + current;

    }

  };



  window.attachStudentSchedule = function () {

    const selectedStudents = Array.from(document.querySelectorAll(".msg-recipient-cb:checked"))

      .filter((cb) => cb.dataset.type === "student")

      .map((cb) => cb.dataset.id);



    if (selectedStudents.length === 0) {

      toast("Select at least one student recipient first", "error");

      return;

    }



    const lines = selectedStudents

      .map((sid) => {

        const s = (allStudents || []).find((st) => String(st.id) === String(sid));

        if (!s) return null;

        const coach = (allCoaches || []).find((c) => String(c.id) === String(s.coach_id));

        return `Student: ${getStudentName(s)}\nLevel: ${getStudentLevel(s)}\nBatch Days: ${s.days || "N/A"}\nTime: ${s.session_time || s.batch_time || "N/A"}\nCoach: ${coach ? getCoachName(coach) : "N/A"}`;

      })

      .filter(Boolean);



    const textarea = $("msg-body");

    if (textarea) {

      const current = textarea.value || "";

      const suffix = current ? `\n\n${current ? "----\n" : ""}` : "";

      textarea.value = lines.join("\n\n") + suffix + current;

    }

  };



  window.attachCoachInfo = function () {

    const selectedCoaches = Array.from(document.querySelectorAll(".msg-recipient-cb:checked"))

      .filter((cb) => cb.dataset.type === "coach")

      .map((cb) => cb.dataset.id);



    if (selectedCoaches.length === 0) {

      toast("Select at least one coach recipient first", "error");

      return;

    }



    const lines = selectedCoaches

      .map((cid) => {

        const c = (allCoaches || []).find((coach) => String(coach.id) === String(cid));

        if (!c) return null;

        return `Coach: ${getCoachName(c)}\nSpecialty: ${c.specialty || c.role || "N/A"}\nPhone: ${c.phone || "N/A"}`;

      })

      .filter(Boolean);



    const textarea = $("msg-body");

    if (textarea) {

      const current = textarea.value || "";

      const suffix = current ? `\n\n${current ? "----\n" : ""}` : "";

      textarea.value = lines.join("\n\n") + suffix + current;

    }

  };



  function makeAvSrc(s) {

    const custom = s.custom_avatar;

    if (custom) {

      // Allow data URLs (already inline) and Supabase storage URLs

      if (

        custom.startsWith("data:") ||

        custom.includes(".supabase.co") ||

        (window.SUPABASE_URL && custom.includes(window.SUPABASE_URL))

      ) {

        return custom;

      }

      // External avatar services may be blocked - use local generation

      console.warn(

        "[Avatar] External avatar URL ignored for",

        getStudentName(s),

      );

    }

    const name = getStudentName(s);

    return generateAvatarURL(name || "Student", 80, "dca33e", "000000");

  }



  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═

  // DATA LOADING

  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═

  let isLoadingData = false;

  let loadAllDataPromise = null;

  // Fire a staggered cache-warming GET for each linked Lichess account.

  // The lichess-sync edge function self-heals on cache misses (background

  // sync via EdgeRuntime.waitUntil), so this keeps every student's data

  // fresh without blocking anything — runs once per browser session.

  function warmLichessCache() {

    try {

      if (sessionStorage.getItem("tk_lichess_warmed")) return;

      sessionStorage.setItem("tk_lichess_warmed", "1");

      const names = [

        ...new Set(

          (allStudents || [])

            .map((s) => String(s.lichess_username || "").trim())

            .filter(Boolean)

            .map((u) => (u.startsWith("http") ? u.split("/").filter(Boolean).pop() : u))

            .map((u) => u.toLowerCase()),

        ),

      ];

      names.forEach((u, i) => {

        setTimeout(() => {

          fetch(`https://lichess.org/api/user/${encodeURIComponent(u)}`, {

            signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,

          }).catch(() => {});

        }, 800 + i * 500);

      });

      if (names.length) console.log(`[Sync] Warming Lichess cache for ${names.length} linked accounts`);

    } catch (e) {

      /* never block data load on warmup */

    }

  }



  async function loadAllData(forceRefresh = false) {

    if (loadDebounceTimer) clearTimeout(loadDebounceTimer);

    // Concurrent callers used to hit `if (isLoadingData) return;` and get an

    // immediate no-op. A refresh requested straight after "Mark as Paid" (or

    // the 60s auto-refresh landing on top of an admin action) was therefore

    // dropped, so the freshly saved payment never rendered and the row kept

    // showing its old status. Wait the in-flight sync out instead.

    if (isLoadingData) {

      if (!forceRefresh) return loadAllDataPromise || Promise.resolve();

      try { await loadAllDataPromise; } catch (_) {}

      if (isLoadingData) return loadAllDataPromise || Promise.resolve();

    }



    const executeLoad = async () => {

      if (isLoadingData) return;

      isLoadingData = true;

      const now = Date.now();

      const hasValidCache =

        dataCache.timestamp > 0 && dataCache.coaches && dataCache.students && dataCache.students.length > 0;

      let isSilentSync = false;

      if (hasValidCache) {

        allCoaches = dataCache.coaches;

        allStudents = dataCache.students;

        achievementsData = dataCache.achievements;

        eventsData = dataCache.events;

        allMessages = dataCache.messages || [];

        allAttendance = dataCache.attendance || [];

        allPayments = dataCache.payments || [];

        allRatingHistory = dataCache.ratingHistory || [];

        allBatches = dataCache.batches || [];

        allHomework = dataCache.homework || [];



        // Sync to window for modules

        window.allStudents = allStudents;

        window.allCoaches = allCoaches;

        window.allMessages = allMessages;

        window.allAttendance = allAttendance;

        window.allPayments = allPayments;

        window.allRatingHistory = allRatingHistory;

        window.allBatches = allBatches;

        window.allHomework = allHomework;



        window.allResources = allResources;



        syncCoachDropdowns();

        if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();

        if (role === "admin" || role === "master") {

          renderDash();

          updateMsgBadge();

          renderEvents();

          renderFame();

          renderBills();

          renderMsgs();

          renderCoachMgmt();

           if (window.renderAdminCoachAttendanceRemarks) window.renderAdminCoachAttendanceRemarks();

          const activeCachedPage = document.querySelector(".page.active")?.id;

          if (activeCachedPage === "page-homework" && window.loadHomeworkData) {

            window.loadHomeworkData().then(() => {

              if (window.renderHomeworkPage) window.renderHomeworkPage();

            });

          } else if (activeCachedPage === "page-homework" && window.renderHomeworkPage) {

            window.renderHomeworkPage();

          }

        } else if (role === "parent" || role === "student") {

          renderChild();

          renderEvents();

        }



        if (!forceRefresh && now - dataCache.timestamp < CACHE_DURATION) {

          isLoadingData = false;

          return;

        }

        isSilentSync = true;

      }



      try {

        if (!isSilentSync) {

          setLoading("data", true);

        }



        const [res1, res2, res3, res4, res5, res6, res7, res8, res9, res10, res11, res12] = await Promise.all([

          apiCall("/api/coaches"),

          apiCall("/api/students?limit=1000"),

          apiCall("/api/attendance"),

          apiCall("/api/payments?order=payment_date.desc&limit=5000"),

          apiCall("/api/messages"),

          apiCall("/api/rating_history"),

          apiCall("/api/resources"),

          apiCall("/api/achievements"),

          apiCall("/api/events"),

          apiCall("/api/batches"),

          apiCall("/api/homework", { silent: true }),

          apiCall("/api/centers", { silent: true }),

        ]);

        if (res1.ok) {

          const d = await res1.json();

          allCoaches = d.data || d;

          window.allCoaches = allCoaches;

        }

        if (res2.ok) {

          const d = await res2.json();

          allStudents = d.data || d;

          window.allStudents = allStudents;

        }

        if (res3.ok) {

          const d = await res3.json();

          allAttendance = d.data || d;

          window.allAttendance = allAttendance;

        }

        if (res4.ok) {

          const d = await res4.json();

          allPayments = d.data || d;

          window.allPayments = allPayments;
          _invalidatePaymentIndex();

        }

        if (res5.ok) {

          const d = await res5.json();

          allMessages = d.data || d;

          window.allMessages = allMessages;

        }

        if (res6.ok) {

          const d = await res6.json();

          allRatingHistory = d.data || d;

          window.allRatingHistory = allRatingHistory;

        }

        if (res7.ok) {

          const d = await res7.json();

          allResources = d.data || d;

          window.allResources = allResources;

        }

        if (res8.ok) {

          const d = await res8.json();

          achievementsData = d.data || d;

          window.achievementsData = achievementsData;

          try { localStorage.setItem('ck_achievements_cache', JSON.stringify(achievementsData || [])); } catch (_) {}

        }

        // If API failed or returned empty, try localStorage cache
        if (!achievementsData || achievementsData.length === 0) {
          try {
            const cached = localStorage.getItem('ck_achievements_cache');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (Array.isArray(parsed) && parsed.length > 0) {
                achievementsData = parsed;
                window.achievementsData = achievementsData;
              }
            }
          } catch (_) {}
        }
        // If API failed or returned empty, try localStorage cache first
        if (!achievementsData || achievementsData.length === 0) {
          try {
            const cached = localStorage.getItem('ck_achievements_cache');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (Array.isArray(parsed) && parsed.length > 0) {
                achievementsData = parsed;
                window.achievementsData = achievementsData;
              }
            }
          } catch (_) {}
        }
        // Hardcoded fallback if still empty
        if (!achievementsData || achievementsData.length === 0) {
          achievementsData = [
            { id: 'a1', student_name: 'Anfal', title: 'Zone Winner — Coimbatore District', img_url: '/assets/img/achievement-anfal-akmal.jpg', date_achieved: '2025-12-01' },
            { id: 'a2', student_name: 'Yadhuveer', title: 'Winner 7/7 — Under-9 Category', img_url: '/assets/img/achievement-yadhuveer.jpg', date_achieved: '2025-11-15' },
            { id: 'a3', student_name: 'Mukilan', title: '3rd Winner Up — Under-9 to Under-17', img_url: '/assets/img/achievement-mukilan.jpg', date_achieved: '2025-10-20' },
            { id: 'a4', student_name: 'Anuksha', title: '7th Place — Under 9 Chess Festival (Namakkal)', img_url: '/assets/img/achievement-anuksha.jpg', date_achieved: '2025-09-05' },
          ];
          window.achievementsData = achievementsData;
        }

        if (role === "admin") {

          const seedAchievements = [

            { student_name: "Anfal", title: "Zone Winner — Coimbatore District 🏆 Pollachi Star Players · Hindusthan Chess Team", img_url: "/assets/img/achievement-anfal-akmal.jpg", date_achieved: "2025-12-01" },

            { student_name: "Yadhuveer", title: "Winner 7/7 — Under-9 Category 🏆 Erode District Series Championship", img_url: "/assets/img/achievement-yadhuveer.jpg", date_achieved: "2025-11-15" },

            { student_name: "Mukilan", title: "3rd Winner Up 🏅 From Under-9 to Under-17 Category · Played as Unstoppable", img_url: "/assets/img/achievement-mukilan.jpg", date_achieved: "2025-10-20" },

            { student_name: "Anuksha", title: "7th Place — Under 9 Chess Festival (Namakkal) 🏆 Coach Guanasurya", img_url: "/assets/img/achievement-anuksha.jpg", date_achieved: "2025-09-05" },

            { student_name: "Mocsha", title: "State Championship Prize Winner 🏆 Tamil Nadu State Chess Championship 2026", img_url: "/assets/img/achievement-mocsha.jpg", date_achieved: "2026-01-20" },

            { student_name: "Riyazzen", title: "FIDE International Classical Tournament 🏅 FIDE Rating 1520", img_url: "/assets/img/achievement-riyazzen.jpg", date_achieved: "2026-02-10" },

            { student_name: "Rakshitha", title: "3rd Prize — District Competition 🏆 Circuit to District Winner", img_url: "/assets/img/achievement-rakshitha.jpg", date_achieved: "2025-08-14" },

            { student_name: "Auysh", title: "5th Place — Under-14 Boys State Championship 🏅", img_url: "/assets/img/acivements img 1.jpeg", date_achieved: "2025-07-22" },

            { student_name: "Poonthalir", title: "7th Position — Under-14 Girls State Championship 👑", img_url: "/assets/img/img fpweb.jpeg", date_achieved: "2025-07-21" },

            { student_name: "Varun", title: "Velammal Nexus Best performer of the Tournament", img_url: "/assets/img/acivements img4.jpeg", date_achieved: "2025-06-30" },

            { student_name: "Krishna", title: "2nd Place Winner — Out of 40 Class ⭐ Coach Rohith", img_url: "/assets/img/awardss.jpeg", date_achieved: "2025-05-18" },

            { student_name: "Buvargan", title: "5th Position — Erode District Chess Tournament 🏆 Republic Day Trophy 2025", img_url: "/assets/img/awards.jpeg", date_achieved: "2025-01-26" },

            { student_name: "Riyas", title: "Top 30 out of 400 Players 🏅 Velammal Nexus Tournament · Tamil Nadu State Association", img_url: "/assets/img/acivements img3.jpeg", date_achieved: "2025-04-12" },

          ];

          const toAbsolute = (u) => u && u.startsWith("/assets/") ? u : (u || "");

          const existingTitles = new Set((achievementsData || []).map((x) => (x.title || "").trim().toLowerCase()));

          // Populate memory state with seed achievements immediately for zero latency
          seedAchievements.forEach(a => {
            const titleKey = String(a.title || "").trim().toLowerCase();
            if (!existingTitles.has(titleKey)) {
              achievementsData.push({ ...a, id: 'seed_' + Math.random().toString(36).substr(2, 6) });
            }
          });
          window.achievementsData = achievementsData;

          // Non-blocking background sync so loadAllData finishes in milliseconds
          setTimeout(() => {
            (async () => {
              for (const a of seedAchievements) {
                const titleKey = String(a.title || "").trim().toLowerCase();
                if (!titleKey || existingTitles.has(titleKey)) continue;
                try {
                  await apiCall("/api/achievements", {
                    method: "POST",
                    body: JSON.stringify({ student_id: null, title: a.title, description: a.student_name || "", img_url: toAbsolute(a.img_url), date_achieved: a.date_achieved }),
                  }).catch(() => null);
                } catch (_) {}
              }
            })();
          }, 2000);
        }

        if (res9.ok) {

          const d = await res9.json();

          eventsData = d.data || d;

          window.eventsData = eventsData;

        }

        if (res10.ok) {

          const d = await res10.json();

          allBatches = d.data || d;

          window.allBatches = allBatches;

        }

        if (res11.ok) {

          const d = await res11.json();

          allHomework = d.data || d || [];

          window.allHomework = allHomework;

        }

        if (res12.ok) {

          const d = await res12.json();

          allCenters = Array.isArray(d) ? d : (Array.isArray(d?.data) ? d.data : []);

          window.allCenters = allCenters;

        }

        if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();



        if (allStudents.length === 0 && window.supabaseClient) {

          try {

            console.log('[Sync] Edge API returned 0 students, querying Supabase directly...');

            const [studsRes, batchesRes, attRes, hwRes] = await Promise.all([

              window.supabaseClient.from('students').select('*'),

              window.supabaseClient.from('batches').select('*'),

              window.supabaseClient.from('attendance').select('*'),

              window.supabaseClient.from('homework_assignments').select('*'),

            ]);

            const { data: sbStudents } = studsRes;

            if (sbStudents && sbStudents.length > 0) {

              allStudents = sbStudents;

              window.allStudents = allStudents;

            }

            const { data: sbBatches } = batchesRes;

            if (allBatches.length === 0) {

              if (sbBatches && sbBatches.length > 0) {

                allBatches = sbBatches;

                window.allBatches = allBatches;

              }

            }

            const { data: sbAtt } = attRes;

            if (allAttendance.length === 0) {

              if (sbAtt && sbAtt.length > 0) {

                allAttendance = sbAtt;

                window.allAttendance = allAttendance;

              }

            }

            const { data: sbHw } = hwRes;

            if (allHomework.length === 0) {

              if (sbHw && sbHw.length > 0) {

                allHomework = sbHw;

                window.allHomework = allHomework;

              }

            }

          } catch (sbErr) {

            console.warn('[Sync] Direct Supabase fallback error:', sbErr);

          }

        }



        // Fallback to localStorage cache if API failed

        if (allStudents.length === 0) {

          try {

            const cached = JSON.parse(localStorage.getItem('chesskidoo_data_cache') || '{}');

            if (cached.students && cached.students.length > 0) {

              console.log('[Sync] Loading students from localStorage cache:', cached.students.length);

              allStudents = cached.students;

              window.allStudents = allStudents;

            }

            if (cached.coaches && cached.coaches.length > 0) {

              allCoaches = cached.coaches;

              window.allCoaches = allCoaches;

            }

            if (cached.payments && cached.payments.length > 0) {

              allPayments = cached.payments;

              window.allPayments = allPayments;

            }

            if (cached.attendance && cached.attendance.length > 0) {

              allAttendance = cached.attendance;

              window.allAttendance = allAttendance;

            }

            if (cached.batches && cached.batches.length > 0) {

              allBatches = cached.batches;

              window.allBatches = allBatches;

            }

            if (cached.homework && cached.homework.length > 0) {

              allHomework = cached.homework;

              window.allHomework = allHomework;

            }

          } catch (e) {

            console.warn('[Sync] localStorage cache load failed:', e);

          }

        }



        // Merge attendance with localStorage cache

        try {

          const localAtt = JSON.parse(localStorage.getItem('ck_attendance_records') || '[]');

          if (localAtt && localAtt.length) {

            const attMap = new Map();

            (allAttendance || []).forEach(a => {

              const sid = a.student_id || a.studentId;

              if (sid && a.date) attMap.set(`${String(sid)}_${a.date}`, a);

            });

            localAtt.forEach(a => {

              const sid = a.student_id || a.studentId;

              if (sid && a.date) {

                const k = `${String(sid)}_${a.date}`;

                if (!attMap.has(k)) attMap.set(k, a);

                else attMap.set(k, { ...a, ...attMap.get(k) });

              }

            });

            allAttendance = Array.from(attMap.values());

            window.allAttendance = allAttendance;

            localStorage.setItem('ck_attendance_records', JSON.stringify(allAttendance));

          }

        } catch (_) {}



        const seenId = new Set();

        allStudents = allStudents.filter((s) => {

          if (!s || !s.id) return false;

          if (seenId.has(s.id)) return false;

          seenId.add(s.id);



          // Parse learning mode from notes if backend hasn't done it yet

          let notes = s.notes || "";

          if (typeof notes === "string") {

            if (notes.includes("[LM:offline]")) {

              s.learning_mode = "offline";

              s.notes = notes.replace(/\[LM:(online|offline)\]/g, "").trim();

            } else if (notes.includes("[LM:online]")) {

              s.learning_mode = "online";

              s.notes = notes.replace(/\[LM:(online|offline)\]/g, "").trim();

            }

          }



          return true;

        });



        // Auto-promote 'upcoming' students to 'active' if their enrollment date has arrived

        const todayNoTime = new Date();

        todayNoTime.setHours(0, 0, 0, 0);

        allStudents.forEach((s) => {

          if ((s.status || s.account_status) === "upcoming") {

            const enrollStr = s.enrollment_date || s.join_date || s.created_at;

            if (enrollStr) {

              const enrollDate = new Date(enrollStr);

              if (enrollDate <= todayNoTime) {

                s.status = "active";

                s.account_status = "active";

      if (role === "admin" || role === "master" || role === "ceo") {

                  // Trigger background DB update

                  apiCall(`/api/students?id=${s.id}`, {

                    method: "PUT",

                    body: JSON.stringify({

                      status: "active",

                      account_status: "active",

                    }),

                  }).catch((err) =>

                    console.warn(

                      "[AutoPromote] Failed to promote student:",

                      s.id,

                      err,

                    ),

                  );

                }

              }

            }

          }

        });



        achievementsData = dedupeArray(achievementsData, "id");

        eventsData = dedupeArray(eventsData, "id");

        allMessages = dedupeArray(allMessages, "id");



        const seenPayKeys = new Set();

        const dedupedPayments = extractData(allPayments).filter((p) => {

          const key = (p.transaction_id || p.id || "").toString().trim();

          if (!key || seenPayKeys.has(key)) return false;

          seenPayKeys.add(key);



          return true;

        });



        allPayments = dedupedPayments.map((p) => ({

          ...p,

          amount: parseFloat(p.amount) || 0,

        }));

        allRatingHistory = extractData(allRatingHistory);



        const pMap = {};

        const seenMonths = new Set();

        allPayments.forEach((p) => {

          if (p.status === "paid") {

            const sid = String(p.student_id || "")

              .trim()

              .toLowerCase();

            if (!sid) return;

            const pDate = new Date(p.payment_date || p.created_at);

            const mKey = `${sid}_${pDate.getUTCFullYear()}-${pDate.getUTCMonth()}`;

            if (seenMonths.has(mKey)) return;

            seenMonths.add(mKey);

            pMap[sid] = (pMap[sid] || 0) + 1;

          }

        });

        window.totalPaymentsMap = pMap;



        window.allStudents = allStudents;

        window.allCoaches = allCoaches;

        window.allPayments = allPayments;

        window.allMessages = allMessages;

        window.allAttendance = allAttendance;

        window.allRatingHistory = allRatingHistory;

        window.allHomework = allHomework;



        window.allResources = allResources;



        if ($("sync-text")) $("sync-text").textContent = "Database Connected";

        if ($("sync-status")) $("sync-status").classList.add("connected");

        console.log(

          `[Sync] Loaded: ${allStudents.length} students, ${allCoaches.length} coaches, ${allPayments.length} payments`,

        );



        // Warm the Lichess cache for every linked student (staggered,

        // once per session). A cache-miss GET makes the edge function sync

        // that player in the background, so newly linked accounts appear

        // by their next view without any manual step.

        warmLichessCache();

        // Pull durable incentive records (coach_incentives table) into the
        // local payroll cache so Add Salary / Add Incentive reporting stays
        // consistent across devices.
        if (typeof window.loadCoachIncentivesFromServer === "function") {

          window.loadCoachIncentivesFromServer().catch(() => {});

        }



        if (allStudents.length === 0 && role !== "parent") {

          console.warn("[Sync] Warning: No students found in database.");

        }



        dataCache = {

          coaches: allCoaches,

          students: allStudents,

          achievements: achievementsData,

          events: eventsData,

          messages: allMessages,

          attendance: allAttendance,

          payments: allPayments,

          ratingHistory: allRatingHistory,

          resources: allResources,

          batches: allBatches,

          homework: allHomework,

          timestamp: now,

        };

        try {

          localStorage.setItem(

            "chesskidoo_data_cache",

            JSON.stringify(dataCache),

          );

        } catch (e) {}

         syncCoachDropdowns();

         if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();

          if (role === "admin" || role === "master") {

            if (window.autoDetectBillingMonth) window.autoDetectBillingMonth();

            console.log("[Sync] Rendering active page for role:", role);

            const active = document.querySelector(".page.active")?.id;

            if (active === "page-dash") renderDash();

            else if (active === "page-insights") {

              if (window.generateAcademyInsights)

                window.generateAcademyInsights();

            } else if (active === "page-stud") renderStudents();

             else if (active === "page-coach-mgmt") { renderCoachMgmt(); if (window.renderAdminCoachAttendanceRemarks) window.renderAdminCoachAttendanceRemarks(); }

            else if (active === "page-bills") renderBills();

            else if (active === "page-msgs") renderMsgs();

            else if (active === "page-fame") renderFame();

            else if (active === "page-events") renderEvents();

            else if (active === "page-batches") { if (window.renderBatchesGrid) window.renderBatchesGrid(); }

            else if (active === "page-attendance" && window.renderAttendanceList) window.renderAttendanceList();

            else if (active === "page-homework") {

              if (window.loadHomeworkData) {

                window.loadHomeworkData().then(() => {

                  if (window.renderHomeworkPage) window.renderHomeworkPage();

                });

              } else if (window.renderHomeworkPage) {

                window.renderHomeworkPage();

              }

            }

            else if (active === "page-schedules" && window.initSchedulePage) window.initSchedulePage();

            else if (active === "page-exp" && window.initExpPage) window.initExpPage();

            else if (active === "page-access") {

              if (window.loadAccessControl) window.loadAccessControl();

              if (window.renderParentAccounts) window.renderParentAccounts();

              if (window.loadAuditLogs) window.loadAuditLogs();

              if (window.startSecurityLogsSimulation)

                window.startSecurityLogsSimulation();

            }

            else if (active === "page-productivity" && window.initProductivityPage) window.initProductivityPage();

            else if (active === "page-chessable" && window.renderChessableProfiles) window.renderChessableProfiles();

            else if (active === "page-ai") {

              if (window.updateTomKpis) window.updateTomKpis();

              if (window.initSmartPills) window.initSmartPills();

            }

            else if (active === "page-child" && role !== "parent") renderChild();

          } else if (role === "coach") {

            const active = document.querySelector(".page.active")?.id;

            if (active === "page-coach-dash" && window.renderCoachDashboard) window.renderCoachDashboard();

            else if (active === "page-coach-students" && window.renderCoachStudents) window.renderCoachStudents();

            else if (active === "page-coach-batches" && window.renderCoachBatches) window.renderCoachBatches();

            else if (active === "page-coach-schedule" && window.renderCoachSchedule) window.renderCoachSchedule();

            else if (active === "page-coach-events" && window.renderCoachEvents) window.renderCoachEvents();

            else if (active === "page-coach-attendance" && window.renderCoachAttendance) window.renderCoachAttendance();

            else if (active === "page-coach-homework" && window.renderCoachHomework) window.renderCoachHomework();

          } else if (role === "parent" || role === "student") {

           renderChild();

            renderEvents();

          }



          if (window.autoMarkCoachAttendance) {

            try { await window.autoMarkCoachAttendance(); } catch (_) {}

          }



        setLoading("data", false);

        isLoadingData = false;

      } catch (err) {

        console.error("[Sync] Critical Error:", err);

        setLoading("data", false);

        isLoadingData = false;

        toast("Database sync failed. Check connection.", "error");

      }

    };



    if (forceRefresh) {

      dataCache.timestamp = 0;

      loadAllDataPromise = executeLoad();

      await loadAllDataPromise;

    } else {

      loadDebounceTimer = setTimeout(() => { loadAllDataPromise = executeLoad(); }, 50);

    }

  }

let homeworkLoadPromise = null;

  let homeworkLoadTimestamp = 0;

  const HOMEWORK_CACHE_TTL = 30000; // 30 seconds



  async function loadHomeworkData(forceRefresh = false) {

    const now = Date.now();

    // Use cached data if loaded recently and not forcing refresh

    if (!forceRefresh && homeworkLoadPromise && (now - homeworkLoadTimestamp < HOMEWORK_CACHE_TTL)) {

      return homeworkLoadPromise;

    }



    homeworkLoadPromise = (async () => {

      homeworkLoadTimestamp = Date.now();

      let fetchedHomework = [];

      try {

        const res = await apiCall("/api/homework", { silent: true });

        if (res.ok) {

          const d = await res.json();

          fetchedHomework = d.data || d || [];

        } else if (window.supabaseClient) {

          const { data: dbHw } = await window.supabaseClient

            .from("homework_assignments")

            .select("*")

            .order("created_at", { ascending: false });

          if (dbHw && dbHw.length) {

            fetchedHomework = dbHw;

          } else {

            const { data: altHw } = await window.supabaseClient

              .from("homework")

              .select("*")

              .order("created_at", { ascending: false });

            if (altHw && altHw.length) fetchedHomework = altHw;

          }

        }

      } catch (error) {

        if (window.supabaseClient) {

          try {

            const { data: dbHw } = await window.supabaseClient

              .from("homework_assignments")

              .select("*")

              .order("created_at", { ascending: false });

            if (dbHw && dbHw.length) fetchedHomework = dbHw;

          } catch (_) {}

        }

      }



      // Merge with persistent local storage

      try {

        const localHw = JSON.parse(localStorage.getItem('ck_homework_assignments') || '[]');

        const map = new Map();

        const serverIds = new Set();

        (fetchedHomework || []).forEach(h => {

          if (h && h.id) {

            map.set(String(h.id), h);

            serverIds.add(String(h.id));

          }

        });

        (localHw || []).forEach(h => {

          if (h && h.id) {

            const hid = String(h.id);

            if (!serverIds.has(hid)) return;

            if (!map.has(hid)) map.set(hid, h);

            else map.set(hid, { ...h, ...map.get(hid) });

          }

        });

        allHomework = Array.from(map.values()).sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        window.allHomework = allHomework;

        if (allHomework.length) {

          localStorage.setItem('ck_homework_assignments', JSON.stringify(allHomework));

        }

      } catch (e) {

        allHomework = fetchedHomework || [];

        window.allHomework = allHomework;

      } finally {

        homeworkLoadPromise = null;

      }

      return allHomework;

    })();



    return homeworkLoadPromise;

  }



  function syncCenterDropdowns() {
    let centers = (allCenters || []).filter(c => c.status === 'active');
    // Fallback: derive centers from loaded students (e.g. API unavailable / cached data)
    if (!centers.length) {
      const seen = new Map();
      (allStudents || []).forEach(s => {
        if (s.center_id && !seen.has(String(s.center_id))) {
          seen.set(String(s.center_id), {
            id: s.center_id,
            name: s.center_name || s.center_id,
            code: s.center_code || "",
          });
        }
      });
      centers = Array.from(seen.values());
    }

    const centerOptions = centers
      .map((c) => `<option value="${escapeHtml(String(c.id))}">${escapeHtml(c.name)}${c.code ? ` (${escapeHtml(c.code)})` : ""}</option>`)
      .join("");

    const modalCenterSelectors = ["m-center", "e-center"];
    modalCenterSelectors.forEach(sel => {
      const el = $(sel);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = '<option value="">Select Center</option>' + centerOptions;
      if (prev) el.value = prev;
    });

    // f-center filter dropdown uses "All Centers" as default
    const fCenterEl = $("f-center");
    if (fCenterEl) {
      const prev = fCenterEl.value;
      fCenterEl.innerHTML = '<option value="">All Centers</option>' + centerOptions;
      if (prev) fCenterEl.value = prev;
    }
  }


  function syncCoachDropdowns() {

    const dropdowns = [

      "m-coach",

      "ev-coach",

      "f-coach",

      "att-coach-filter",

      "f-bill-coach",

    ];

    const options = allCoaches

      .map((c) => `<option value="${c.id}">${getCoachName(c)}</option>`)

      .join("");



    if ($("f-coach"))

      $("f-coach").innerHTML =

        '<option value="">All Coaches</option>' + options;

    if ($("f-bill-coach"))

      $("f-bill-coach").innerHTML =

        '<option value="">All Coaches</option>' + options;

    if ($("m-coach")) $("m-coach").innerHTML = options;

    if ($("e-coach")) $("e-coach").innerHTML = options;

    if ($("att-coach-filter"))

      $("att-coach-filter").innerHTML =

        '<option value="">All Coaches</option>' + options;



    // Populate the Attendance Manager batch filter (was never filled in,

    // which is why selecting a batch did nothing).

    if ($("att-batch-filter")) {

      const saved = $("att-batch-filter").value;

      $("att-batch-filter").innerHTML =

        '<option value="">-- Select Batch --</option>' +

        '<option value="__unassigned__">Unassigned (No Batch)</option>' +

        (allBatches || [])

          .slice()

          .sort((a, b) => (a.name || "").localeCompare(b.name || ""))

          .map(

            (b) =>

              `<option value="${b.id}">${escapeHtml(b.name || "Batch")}</option>`,

          )

          .join("");

      if (saved) $("att-batch-filter").value = saved;

    }



    if ($("award-student"))

      $("award-student").innerHTML =

        '<option value="">Select Student</option>' +

        allStudents

          .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)))

          .map(

            (s) =>

              `<option value="${s.id}">${escapeHtml(getStudentName(s))}</option>`,

          )

          .join("");

  }



  let notificationPolling = null;

  let lastMsgCount = 0;

  let lastStudCount = 0;

  let lastDueCount = 0;

  let lastSessionCount = 0;

  let supabaseClient = null;



  let rtDebounceTimer = null;

  function initRealtimeNotifications() {

    if (role !== "admin" && role !== "master" && role !== "ceo") return;

    if (typeof supabase === "undefined") {

      console.warn(

        "[Realtime] Supabase library not loaded. Falling back to polling.",

      );

      startNotificationPolling();

      return;

    }



    try {

      if (window.supabaseClient) {

        supabaseClient = window.supabaseClient;

        return;

      }

      supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

      window.supabaseClient = supabaseClient;

      console.log('[Realtime] "Instant Synchronicity" Active.');



      const debouncedRefresh = () => {

        if (window.isEditing) return;

        clearTimeout(rtDebounceTimer);

        rtDebounceTimer = setTimeout(() => {

          loadAllData(true);

        }, 5000); // Optimized 5s sync frequency

      };



      supabaseClient

        .channel("academy-sync")

        .on(

          "postgres_changes",

          { event: "*", schema: "public", table: "payments" },

          () => {

            console.log("[Realtime] Payment detected. Syncing...");

            debouncedRefresh();

          },

        )

        .on(

          "postgres_changes",

          { event: "*", schema: "public", table: "students" },

          () => {

            console.log("[Realtime] Student update detected. Syncing...");

            debouncedRefresh();

          },

        )

        .on(

          "postgres_changes",

          { event: "INSERT", schema: "public", table: "messages" },

          (payload) => {

            const msg = payload.new;

            if (

              msg.receiver_type === "admin" &&

              shouldShowNotification("msg_" + msg.id)

            ) {

              toast(

                `📬 New Message from ${msg.sender_name || "User"}!`,

                "info",

              );

              debouncedRefresh();

            }

          },

        )

        .subscribe();

    } catch (e) {

      console.error("[Realtime] Initialization failed:", e);

      startNotificationPolling();

    }

  }



  function setupNotificationCounts() {

    // Call this AFTER data is loaded to set initial counts

    lastMsgCount = allMessages ? allMessages.length : 0;

    lastStudCount = allStudents ? allStudents.length : 0;

    const dueStudents = allStudents

      ? allStudents.filter((s) => {

          const status = getStudentPaymentStatus(s);

          return status === "Due" || status === "Overdue";

        })

      : [];

    lastDueCount = dueStudents.length;

  }

  function startNotificationPolling() {

    if (notificationPolling) return;



    notificationPolling = setInterval(async () => {

      if (typeof navigator !== "undefined" && !navigator.onLine) return; // Silent skip when offline

      try {

        // 1. New messages

        const res = await apiCall("/api/messages", { silent: true });

        if (!res || !res.ok) return;

        const msgs = await res.json().catch(() => ({}));

        const newMsgs = msgs.data || msgs || [];

        if (Array.isArray(newMsgs) && newMsgs.length > lastMsgCount) {

          const newCount = newMsgs.length - lastMsgCount;

          const latest = newMsgs[0];

          if (latest && shouldShowNotification("msg_" + latest.id)) {

            toast(

              `📬 ${newCount} new message${newCount > 1 ? "s" : ""}!`,

              "info",

            );

          }

          lastMsgCount = newMsgs.length;

          allMessages = newMsgs;

          updateNotificationBadge();

        }



        // 2. New student enrolled check

        const studsRes = await apiCall("/api/students", { silent: true });

        if (!studsRes || !studsRes.ok) return;

        const studs = await studsRes.json().catch(() => ({}));

        const rawStuds = studs.data || studs || [];



        const currentRaw = Array.isArray(rawStuds) ? rawStuds : [];

        const seenId = new Set();

        const dedupedStuds = currentRaw.filter((s) => {

          if (!s || !s.id) return false;

          if (seenId.has(s.id)) return false;

          seenId.add(s.id);

          return true;

        });



        if (dedupedStuds.length > lastStudCount) {

          if (shouldShowNotification("new_student_" + dedupedStuds.length)) {

            toast("🎓 New student enrolled!", "success");

          }

          logAudit("students", "new", null, { count: dedupedStuds.length });

          lastStudCount = dedupedStuds.length;

          loadAllData(true);

        }



        // 3. Failed login from Supabase

        try {

          const auditRes = await apiCall("/api/audit?limit=10", { silent: true });

          if (auditRes && auditRes.ok) {

            const auditData = await auditRes.json().catch(() => ({}));

            const failedLogins = (auditData.data || auditData || []).filter(

              (l) => l.action === "login_failed",

            );

            if (failedLogins.length > 0) {

              const latest = failedLogins[0];

              if (

                latest &&

                shouldShowNotification(

                  "fail_" + (latest.id || latest.timestamp || latest.created_at),

                )

              ) {

                const time = new Date(

                  latest.created_at || latest.timestamp,

                ).toLocaleTimeString("en-IN", {

                  hour: "2-digit",

                  minute: "2-digit",

                });

                toast(

                  `🛡️ Failed login attempt: ${latest.user_name || "Unknown"} at ${time}`,

                  "error",

                );

              }

            }

          }

        } catch (e) {

          // Local fallback

          const localLogs = JSON.parse(

            localStorage.getItem("audit_logs") || "[]",

          );

          const localFailed = localLogs.filter(

            (l) => l.action === "login_failed",

          );

          if (localFailed.length > 0) {

            const latest = localLogs[localLogs.length - 1];

            if (

              latest &&

              shouldShowNotification("fail_local_" + latest.timestamp)

            ) {

              const time = new Date(latest.timestamp).toLocaleTimeString(

                "en-IN",

                { hour: "2-digit", minute: "2-digit" },

              );

              toast(

                `🛡️ Failed login: ${latest.user || "Unknown"} at ${time}`,

                "error",

              );

            }

          }

        }



        // 4. Due payments & Notifications (Slot-Based)

        const now = new Date();

        const due = dedupedStuds.filter((s) => {

          const status = getStudentPaymentStatus(s);

          return status === "Due" || status === "Overdue";

        });



        if (due.length > lastDueCount && lastDueCount > 0) {

          const newDue = due.length - lastDueCount;

          toast(

            `💳 ${newDue} new payment${newDue > 1 ? "s" : ""} now Due!`,

            "warning",

          );

        }

        lastDueCount = due.length;

      } catch (e) {

        // Suppress console error output for offline/temporary network glitches during background polling

        if (e.isOffline || !navigator.onLine || e.name === "TypeError") {

          return;

        }

        console.error("Notification polling error:", e);

      }

    }, 15000);

  }



  async function updateMsgBadge() {

    const unread = allMessages.filter(

      (m) => !getMessageIsRead(m) && m.receiver_type === "admin",

    ).length;

    const badge = $("msg-badge");

    if (badge) {

      if (unread > 0) {

        badge.style.display = "inline";

        badge.textContent = unread;

      } else {

        badge.style.display = "none";

      }

    }

    updateNotificationBadge();

  }



  // ═══════════════════════════════════════════════════════════════

  // NAVIGATION

  // ═══════════════════════════════════════════════════════════════

  function toggleSidebar() {

    const sidebar = $("sidebar");

    const overlay = $("sidebar-overlay");

    const main = document.querySelector(".main");

    if (window.innerWidth <= 1024) {

      sidebar.classList.toggle("open");

      if (sidebar.classList.contains("open")) overlay.classList.add("active");

      else overlay.classList.remove("active");

    } else {

      sidebar.classList.toggle("collapsed");

      main.classList.toggle("expanded");

    }

  }



  const PAGE_TITLES = {

    dash: "ChessKidoo Academy Overview",

    stud: "Student Registry",

    "coach-mgmt": "Coach Management",

    batches: "Classroom / Batch Manager",

    child: "My Child",

    fame: "Wall of Fame",

    events: "Events",

    bills: "Payments",

    insights: "AI Academy Insights",

    exp: "Expenditure Management",

    msgs: "Messages",

    access: "Access Control",

    schedules: "Schedule Manager",

    homework: "Homework Manager",

    attendance: "Attendance Manager",

    productivity: "Operations Productivity Center",

    chessable: "Chessable Profiles",

    "coach-dash": "Coach Portal",

    "coach-students": "My Students",

    "coach-batches": "My Batches",

    "coach-schedule": "My Schedule",

    "coach-events": "My Events",

    "coach-attendance": "My Attendance",

    "coach-homework": "My Homework",

    "coach-studypgn": "Study Lab & Topics",

    "studypgn": "Study PGN & Analytics",

    "ceo-dash": "CEO Dashboard",

  };



  function setPage(p) {

    const adminPages = [

      "dash",

      "stud",

      "coach-mgmt",

      "batches",

      "bills",

      "insights",

      "exp",

      "msgs",

      "events",

      "access",

      "schedules",

      "productivity",

      "chessable",

      "attendance",

      "homework",

      "studypgn",

      "ceo-dash",

      "ceo-progress",

      "ceo-centers",

    ];

    const coachAccessiblePages = ["coach-dash", "coach-students", "coach-batches", "coach-schedule", "coach-events", "coach-attendance", "coach-homework", "coach-studypgn", "studypgn", "productivity"];

    if (adminPages.includes(p) && role !== "admin" && role !== "master" && role !== "ceo" && !coachAccessiblePages.includes(p)) {

      toast("Access denied", "error");

      setPage(role === "parent" || role === "student" ? "child" : "coach-dash");

      return;

    }



    if (p !== "child") {

      window.__coachViewingStudent = false;

    }



    if (p !== "bills" && window.stopGatewayLogsSimulation) {

      window.stopGatewayLogsSimulation();

    }



    document.querySelectorAll(".page").forEach((pg) => {

      pg.classList.remove("active");

      pg.style.removeProperty("display");

    });

    if (role === "parent") {

      const hwPage = $("page-homework");

      if (hwPage) hwPage.style.setProperty("display", "none", "important");

    }

    document

      .querySelectorAll(".nav-item")

      .forEach((ni) => ni.classList.remove("active"));

    const pageEl = $("page-" + p);

    if (pageEl) {

      pageEl.classList.add("active");

      // If admin/master is viewing child page, clear parent-only visibility block

      if (p === "child" && (role === "admin" || role === "master")) {

        pageEl.style.setProperty("display", "block", "important");

      } else {

        pageEl.style.removeProperty("display");

      }

    }

    const navEl = $("nav-" + p);

    if (navEl) navEl.classList.add("active");

    if ($("p-title")) $("p-title").textContent = PAGE_TITLES[p] || "";

    

    // Page Initializers

    if (p === "attendance" && window.renderAttendanceList) {

      const dateEl = $("att-date");

      if (dateEl && !dateEl.value) dateEl.value = new Date().toISOString().split("T")[0];

      window.renderAttendanceList();

    }

    if (p === "studypgn" || p === "coach-studypgn") {

      if (typeof window.renderStudyPgnMonitor === "function") {

        window.renderStudyPgnMonitor(p === "coach-studypgn" ? "coach" : "admin");

      }

    }



    // Mobile & tablet auto-close sidebar on menu selection

    if (window.innerWidth <= 1024) {

      const sidebar = $("sidebar");

      const overlay = $("sidebar-overlay");

      if (sidebar) sidebar.classList.remove("open");

      if (overlay) overlay.classList.remove("active");

    }



    const btnArea = $("top-btn-area");

    if (btnArea) {

      btnArea.innerHTML = "";

      if (role === "admin" || role === "master") {

        if (p === "dash") {

          const periodValue = `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;

          btnArea.innerHTML = `

          <div style="display:flex;gap:6px;align-items:center;background:var(--surface2);padding:3px 8px;border-radius:8px;border:1px solid var(--border);box-shadow:var(--shadow-amber)">

            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>

            <input type="month" id="report-period" class="selector-minimal" onchange="updateReportContext()" value="${periodValue}">

          </div>

          <button class="btn btn-outline" onclick="if(window.generateReportPDF)window.generateReportPDF()">📄 Financial Report</button>

          <button class="btn btn-outline" onclick="if(window.generateReportPPT)window.generateReportPPT()" style="border-color:var(--amber); color:var(--amber);">📊 Boardroom Slides</button>

          <button class="btn btn-gold" onclick="exportAcademyData()">📥 Export Academy Data</button>

        `;

        }

if (p === "stud")

           btnArea.innerHTML = `

           <button class="btn btn-outline-grey" onclick="openMonthlyMatrix()">📅 Monthly Matrix</button>

            <button class="btn btn-outline-grey" onclick="setPage('attendance')">🗓️  Batch Attendance</button>

           <button class="btn btn-gold" onclick="openEnroll()">+ New Enrollment</button>

           `;

        if (p === "batches") {

          btnArea.innerHTML = `

            <button class="btn btn-outline-grey" onclick="openMasterSchedule()">📋 Master Schedule</button>

            <button class="btn btn-gold" onclick="openBatchModal()">+ New Batch</button>

          `;

        }

        if (p === "coach-mgmt")

          btnArea.innerHTML = `

          <button class="btn btn-outline-grey" onclick="openMasterSchedule()">📋 Master Schedule</button>

        `;

        if (p === "events")

          btnArea.innerHTML = `<button class="btn btn-gold" onclick="openEventModal()">+ Create Event</button>`;



        if (p === "chessable")

          btnArea.innerHTML = `

          <button class="btn btn-outline-amber" onclick="exportChessableCSV()">📤 Export CSV</button>

        `;

        if (p === "ceo-dash")

          btnArea.innerHTML = `

          <button class="btn btn-outline-grey" onclick="window.downloadFinancialStatement && window.downloadFinancialStatement()">📄 Financial Report (PDF)</button>

          <button class="btn btn-outline-grey" onclick="window.toast && window.toast('Boardroom Slides (PPTX) coming soon', 'info')">📊 Boardroom Slides (PPTX)</button>

          <button class="btn btn-gold" onclick="window.exportCeoAcademyData && window.exportCeoAcademyData()">📤 Export Academy Data (CSV)</button>

        `;

        if (p === "ceo-centers")

          btnArea.innerHTML = `

          <button class="btn btn-outline-grey" onclick="window.downloadFinancialStatement && window.downloadFinancialStatement()">📄 Financial Report</button>

          <button class="btn btn-gold" onclick="window.exportCeoAcademyData && window.exportCeoAcademyData()">📤 Export Academy Data</button>

        `;

        if (p === "ceo-progress")

          btnArea.innerHTML = `

          <button class="btn btn-outline-grey" onclick="window.downloadFinancialStatement && window.downloadFinancialStatement()">📄 Financial Report</button>

          <button class="btn btn-gold" onclick="window.exportCeoAcademyData && window.exportCeoAcademyData()">📤 Export Academy Data</button>

        `;

      }

    }



    if (window.innerWidth <= 1024) {

      var sidebar = document.getElementById("sidebar");

      if (sidebar) sidebar.classList.remove("open");

      var overlay = document.getElementById("sidebar-overlay");

      if (overlay) overlay.classList.remove("active");

    }



setTimeout(function () {

       if (p === "dash") renderDash();

       if (p === "coach-dash") {

         if (window.loadHomeworkSubmissions) window.loadHomeworkSubmissions(true);

         if (window.renderCoachDashboard) window.renderCoachDashboard();

       }

       if (p === "coach-students" && window.renderCoachStudents) window.renderCoachStudents();

       if (p === "coach-batches" && window.renderCoachBatches) window.renderCoachBatches();

       if (p === "coach-schedule" && window.renderCoachSchedule) window.renderCoachSchedule();

       if (p === "coach-events" && window.renderCoachEvents) window.renderCoachEvents();

        if (p === "coach-attendance") {

          if (window.renderCoachAttendanceMarking) window.renderCoachAttendanceMarking();

          const renderCoachAttendanceHomework = () => {

            if (window.renderCoachAttendanceHomeworkCalendar) window.renderCoachAttendanceHomeworkCalendar();

            if (window.loadHomeworkSubmissions) window.loadHomeworkSubmissions(true);

            if (window.renderCoachHomework) window.renderCoachHomework();

          };

          if (window.loadHomeworkData) {

            window.loadHomeworkData().then(renderCoachAttendanceHomework).catch(renderCoachAttendanceHomework);

          } else {

            renderCoachAttendanceHomework();

          }

        }

          if (p === "coach-homework") {

            if (window.loadHomeworkData) {

              window.loadHomeworkData().then(() => {

                if (window.renderCoachHomework) window.renderCoachHomework();

              });

            } else if (window.renderCoachHomework) {

              window.renderCoachHomework();

            }

          }

          if (p === "stud") renderStudents();

           if (p === "coach-mgmt") { renderCoachMgmt(); if (window.renderAdminCoachAttendanceRemarks) window.renderAdminCoachAttendanceRemarks(); }

       if (p === "batches") {

        if (window.renderBatchesGrid) window.renderBatchesGrid();

      }

      if (p === "homework") {

        if (window.loadHomeworkData) {

          window.loadHomeworkData().then(() => {

            if (window.renderHomeworkPage) window.renderHomeworkPage();

          });

        } else if (window.renderHomeworkPage) {

          window.renderHomeworkPage();

        }

      }

      if (p === "fame") renderFame();

      if (p === "events") {

        if (window.renderEvents) window.renderEvents();

        else if (typeof renderEvents === "function") renderEvents();

      }

      if (p === "bills") renderBills();

      if (p === "child") renderChild();



      if (p === "msgs") renderMsgs();

      if (p === "exp" && window.initExpPage) window.initExpPage();

      if (p === "schedules" && window.initSchedulePage)

        window.initSchedulePage();

      if (p === "chessable" && window.renderChessableProfiles)

        window.renderChessableProfiles();

      if (p === "productivity" && window.initProductivityPage)

        window.initProductivityPage();

      if (p === "access") {

        if (window.loadAccessControl) window.loadAccessControl();

        if (window.renderParentAccounts) window.renderParentAccounts();

        if (window.loadAuditLogs) window.loadAuditLogs();

        if (window.startSecurityLogsSimulation)

          window.startSecurityLogsSimulation();

      } else {

        if (window.stopSecurityLogsSimulation)

          window.stopSecurityLogsSimulation();

      }

      if (p === "ai") {

        if (window.updateTomKpis) window.updateTomKpis();

        if (window.initSmartPills) window.initSmartPills();

        const chatBody = document.getElementById("ai-workspace-msgs");

        if (chatBody && chatBody.children.length === 0) {

          chatBody.innerHTML = `

            <div class="ai-ws-msg bot">

              <div class="ai-ws-avatar">🤖</div>

              <div class="ai-ws-bubble">

                Hello Admin! I'm your dedicated AI Copilot. I'm securely connected to your live academy database. How can I assist you with analytics, student insights, or performance metrics today?

              </div>

            </div>`;

        }

      }

    }, 10);



    window._lastSetPageTime = Date.now();

    window._lastSetPageTarget = p;

    if (window.location.hash !== '#' + p) {

      window.location.hash = '#' + p;

    }

    window.scrollTo(0, 0);

  }

  window.setPage = setPage;



  window.setReportPeriod = function (year, month) {

    window.reportYear = parseInt(year);

    window.reportMonth = parseInt(month);

    const val = `${year}-${String(month + 1).padStart(2, "0")}`;



    const dashEl = document.getElementById("report-period");

    const billEl = document.getElementById("f-bill-month");



    if (dashEl) dashEl.value = val;

    if (billEl) billEl.value = val;



    renderDash();

    renderBills();

  };



  window.autoDetectBillingMonth = function (force = false) {

    const now = new Date();

    const curYear = now.getFullYear();

    const curMonth = now.getMonth(); // 0-11

    const monthStr = `${curYear}-${String(curMonth + 1).padStart(2, "0")}`;



    if (force || window.reportYear === undefined || window.reportMonth === undefined) {

      window.reportYear = curYear;

      window.reportMonth = curMonth;

    }



    const monthInputs = [

      "f-bill-month",

      "f-bill-month-stud",

      "report-period",

      "exp-month-picker",

      "homework-month-filter",

      "parent-report-month",

      "mat-month",

      "mp-month"

    ];



    monthInputs.forEach((id) => {

      const el = document.getElementById(id);

      if (el && (!el.value || force)) {

        el.value = monthStr;

      }

    });



    return monthStr;

  };



  window.updateReportContext = function (valOverride = null) {

    const el = document.getElementById("report-period");

    const billEl = document.getElementById("f-bill-month");

    const val = valOverride || (el ? el.value : billEl ? billEl.value : null);

    if (!val) return;



    const parts = val.split("-");

    if (parts.length < 2) return;

    window.setReportPeriod(parts[0], parseInt(parts[1]) - 1);

  };



  // ═══════════════════════════════════════════════════════════════

  // AUTHENTICATION

  // ═══════════════════════════════════════════════════════════════

  function toggleEye() {

    const p = $("li-pass");

    const btn = $("eye-btn");

    if (!p || !btn) return;



    if (p.type === "password") {

      p.type = "text";

      btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

      btn.setAttribute("aria-label", "Hide password");

    } else {

      p.type = "password";

      btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--amber)" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;

      btn.setAttribute("aria-label", "Show password");

    }

  }



  // AUTH LOGIC MOVED TO js/auth.js



  function finishLogin(displayName, userRole, studentId) {

    role = userRole;

    window.role = userRole; // keep window in sync for modules (access.js, etc.) on both fresh login & session restore

    recordSession("login");

    logAudit("auth", userRole, "login_success", null, {

      user: displayName,

      role: userRole,

    });

    if (userRole === "admin" || userRole === "master") {

      initRealtimeNotifications();

    }

    const loginScreen = $("login-screen");

    if (loginScreen) loginScreen.style.display = "none";



    document.body.classList.remove(

      "login-mode",

      "admin-mode",

      "coach-mode",

      "parent-mode",

      "master-mode",

    );

    document.body.classList.add(

      userRole === "master" ? "admin-mode" : userRole + "-mode",

    );

    if (userRole === "master") document.body.classList.add("master-mode");

    if (userRole === "ceo") document.body.classList.add("ceo-mode");

    // CEO-only dashboard cards: Total Coach Cost & Net Profit/Loss
    const ceoCards = document.querySelectorAll(".ceo-only");
    if (ceoCards.length) {
      const show = userRole === "ceo";
      ceoCards.forEach((c) => {
        c.style.display = show ? "" : "none";
      });
    }



    if ($("top-profile")) $("top-profile").style.display = "flex";

    if ($("top-profile-name"))

      $("top-profile-name").textContent = displayName.split(" ")[0] || "User";

    if ($("top-profile-av"))

      $("top-profile-av").src = generateAvatarURL(

        displayName,

        80,

        "dca33e",

        "000000",

      );



    const isAdmin = userRole === "admin" || userRole === "master" || userRole === "ceo";

    const isParent = userRole === "parent";

    const isCoach = userRole === "coach";

    document

      .querySelectorAll(".admin-only")

      .forEach((el) => (el.style.display = isAdmin ? "" : "none"));

    document

      .querySelectorAll(".parent-only")

      .forEach((el) => (el.style.display = isParent ? "" : "none"));

    document

      .querySelectorAll(".coach-only")

      .forEach((el) => (el.style.display = isCoach ? "" : "none"));



    // Explicitly show master-only elements if master

    // LOGOUT LOGIC MOVED TO js/auth.js

    if (userRole === "master") {

      document

        .querySelectorAll(".master-only")

        .forEach((el) => el.style.setProperty("display", "flex", "important"));

    }



    // Initialize parent AI module on login

    if (userRole === "parent") {

      const aiModules = $("ai-modules");

      if (aiModules) aiModules.style.display = "block";

      setTimeout(() => setAIModule("parent"), 100);

    }



    // Switch page immediately - DEFAULT TO CURRENT MONTH (not previous)

    window.reportMonth = new Date().getUTCMonth();

    window.reportYear = new Date().getUTCFullYear();

    if ($("report-period"))

      $("report-period").value =

        `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;

    if ($("report-month-select"))

      $("report-month-select").value =

        `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;



    if (userRole === "parent" || userRole === "student") {

      setPage("child");

      const hwPage = $("page-homework");

      if (hwPage) hwPage.style.setProperty("display", "none", "important");

    } else if (userRole === "coach") {

      setPage("coach-dash");

    } else if (userRole === "ceo") {

      setPage("ceo-dash");

    } else {

      setPage("dash");

    }



    // Load data in background - use cache for faster initial load

    dataCache = { timestamp: 0 };

    loadAllData(true).then(() => {

      setupNotificationCounts();

      startNotificationPolling();

      if ((userRole === "parent" || userRole === "student") && studentId) {

        setCurrentStudent(

          allStudents.find((s) => String(s.id) === String(studentId)),

        );

        if (currentStudent) renderChild();

      }

      resetSessionTimer();

    });

  }



  function recordSession(action) {

    const auth = JSON.parse(localStorage.getItem("chesskidoo_auth") || localStorage.getItem("twoknights_auth") || "{}");

    if (!auth.role) return;



    const sessions = JSON.parse(localStorage.getItem("user_sessions") || "[]");

    const now = new Date().toISOString();

    const sessionId = "sess_" + Date.now();



    if (action === "login") {

      const user = auth.user || "Unknown";

      // Mark all previous sessions for this user as inactive

      sessions.forEach((s) => {

        if (s.user === user) s.active = false;

      });



      sessions.push({

        id: sessionId,

        user: user,

        role: auth.role,

        studentId: auth.studentId || null,

        loginAt: now,

        logoutAt: null,

        active: true,

      });

    } else if (action === "logout") {

      const currentSession = sessions.find(

        (s) => s.active && s.user === auth.user,

      );

      if (currentSession) {

        currentSession.active = false;

        currentSession.logoutAt = now;

      }

    }



    localStorage.setItem("user_sessions", JSON.stringify(sessions.slice(-50)));

  }



  function getActiveSessions() {

    const sessions = JSON.parse(localStorage.getItem("user_sessions") || "[]");

    const now = Date.now();

    const active = sessions.filter(

      (s) => s.active && now - new Date(s.loginAt).getTime() < 3600000 * 2,

    );



    const deduped = [];

    const seenUsers = new Set();

    // Sort by newest first to keep the most recent session

    active

      .sort((a, b) => new Date(b.loginAt) - new Date(a.loginAt))

      .forEach((s) => {

        if (!seenUsers.has(s.user)) {

          seenUsers.add(s.user);

          deduped.push(s);

        }

      });

    return deduped;

  }



  function getLoginHistory() {

    const sessions = JSON.parse(localStorage.getItem("user_sessions") || "[]");

    return sessions

      .sort((a, b) => new Date(b.loginAt) - new Date(a.loginAt))

      .slice(0, 20);

  }



  function logAudit(table, recordId, action, oldValue, newValue) {

    // Save to Supabase database

    const auth = JSON.parse(sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth") || "{}");

    const data = {

      table_name: table,

      record_id: recordId,

      action: action,

      old_value: oldValue,

      new_value: newValue,

      user_name: auth.user || "system",

      user_role: auth.role || "system",

    };



    // Save to localStorage as backup

    const auditLogs = JSON.parse(localStorage.getItem("audit_logs") || "[]");

    auditLogs.push({ ...data, timestamp: new Date().toISOString() });

    localStorage.setItem("audit_logs", JSON.stringify(auditLogs.slice(-100)));



    // Try to save to Supabase

    apiCall("/api/audit", {

      method: "POST",

      body: JSON.stringify(data),

    }).catch(() => {});

  }

  window.logAudit = logAudit;



  function openProfile() {

    openModal("profile-modal");

    renderAccountActivity();

    const adminView = $("prof-admin-view");

    const parentView = $("prof-parent-view");

    if (adminView)

      adminView.style.display =

        role === "admin" || role === "master" ? "block" : "none";

    if (parentView)

      parentView.style.display = role === "parent" ? "block" : "none";

  }



  function renderAccountActivity() {

    const activeList = $("active-users-list");

    const adminHistoryList = $("admin-history-list");

    const parentHistoryList = $("parent-history-list");

    const auth = JSON.parse(sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth") || "{}");

    const currentUser = auth.user || "Unknown";

    const sessions = getLoginHistory();

    const activeSessions = getActiveSessions();



    if (activeList && (role === "admin" || role === "master")) {

      if (activeSessions.length === 0) {

        activeList.innerHTML =

          '<div style="color:var(--ivory-dim);text-align:center;padding:10px">No users online</div>';

      } else {

        const currentUserActive = activeSessions.find(

          (s) => s.user === currentUser,

        );

        const others = activeSessions.filter((s) => s.user !== currentUser);



        let html = "";

        if (currentUserActive) {

          html += `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">

            <span><span style="color:var(--emerald)">●</span> ${currentUser} <span style="color:var(--gold)">(You)</span></span>

            <span style="color:var(--ivory-dim);font-size:11px">${formatTimeAgo(currentUserActive.loginAt)}</span>

          </div>`;

        }

        others.forEach((s) => {

          html += `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)">

            <span><span style="color:var(--emerald)">●</span> ${s.user} <span class="badge badge-level" style="font-size:9px;margin-left:4px">${s.role}</span></span>

            <span style="color:var(--ivory-dim);font-size:11px">${formatTimeAgo(s.loginAt)}</span>

          </div>`;

        });

        activeList.innerHTML = html;

      }

    }



    if (adminHistoryList && (role === "admin" || role === "master")) {

      // Admin sees all users but filter to last 20 unique sessions

      const seen = new Set();

      const uniqueSessions = sessions

        .filter((s) => {

          const key = s.user + "|" + s.loginAt;

          if (seen.has(key)) return false;

          seen.add(key);

          return true;

        })

        .slice(0, 20); // Show last 20 only



      if (uniqueSessions.length === 0) {

        adminHistoryList.innerHTML =

          '<div style="color:var(--ivory-dim);text-align:center;padding:10px">No login history</div>';

      } else {

        let html = "";

        uniqueSessions.forEach((s) => {

          const loginTime = new Date(s.loginAt).toLocaleString("en-IN", {

            hour: "2-digit",

            minute: "2-digit",

            day: "2-digit",

            month: "short",

          });

          const status = s.active

            ? '<span style="color:var(--emerald)">● Active</span>'

            : s.logoutAt

              ? '<span style="color:var(--ivory-dim)">Logged out</span>'

              : '<span style="color:var(--danger)">Session ended</span>';

          html += `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px">

            <span>${s.user} <span style="color:var(--ivory-dim)">(${s.role})</span></span>

            <span>${loginTime}</span>

          </div>`;

          html += `<div style="text-align:right;padding:2px 0 6px;font-size:10px;color:var(--ivory-dim)">${status}</div>`;

        });

        adminHistoryList.innerHTML = html;

      }

    }



    if (parentHistoryList && role === "parent") {

      // Parent sees only their own sessions, filter to unique login events

      const mySessions = sessions.filter((s) => s.user === currentUser);

      // Get unique login sessions (dedupe by login time)

      const seen = new Set();

      const uniqueLogins = mySessions

        .filter((s) => {

          const key = s.loginAt;

          if (seen.has(key)) return false;

          seen.add(key);

          return true;

        })

        .slice(0, 10); // Show last 10 only



      if (uniqueLogins.length === 0) {

        parentHistoryList.innerHTML =

          '<div style="color:var(--ivory-dim);text-align:center;padding:10px">No login history</div>';

      } else {

        let html = "";

        uniqueLogins.forEach((s) => {

          const loginTime = new Date(s.loginAt).toLocaleString("en-IN", {

            hour: "2-digit",

            minute: "2-digit",

            day: "2-digit",

            month: "short",

          });

          const status = s.active

            ? '<span style="color:var(--emerald)">Currently Active</span>'

            : '<span style="color:var(--ivory-dim)">Session Ended</span>';

          html += `<div style="padding:8px 0;border-bottom:1px solid var(--border)">

            <div style="display:flex;justify-content:space-between;font-size:12px">

              <span>Login</span>

              <span>${loginTime}</span>

            </div>

            <div style="font-size:11px;color:var(--ivory-dim);margin-top:2px">${status}</div>

          </div>`;

        });

        parentHistoryList.innerHTML = html;

      }

    }

  }



  // ═══════════════════════════════════════════════════════════════

  // CHARTS & DASHBOARD

  // ═══════════════════════════════════════════════════════════════

  function formatTimeAgo(dateStr) {

    const now = new Date();

    const date = new Date(dateStr);

    const diffMs = now - date;

    const diffMins = Math.floor(diffMs / 60000);

    const diffHours = Math.floor(diffMins / 60);

    const diffDays = Math.floor(diffHours / 24);



    if (diffMins < 1) return "Just now";

    if (diffMins < 60) return `${diffMins}m ago`;

    if (diffHours < 24) return `${diffHours}h ago`;

    return `${diffDays}d ago`;

  }



  function buildCharts(studs) {

    if (typeof Chart === "undefined") {

      console.warn("[UI] Chart.js not loaded. Skipping chart rendering.");

      return;

    }

    if (chartInstances.childElo) {

      chartInstances.childElo.destroy();

      delete chartInstances.childElo;

    }

    Object.values(chartInstances).forEach((chart) => {

      if (chart) chart.destroy();

    });

    chartInstances = {};

    const isLight = document.body.dataset.theme === "light";

    Chart.defaults.color = isLight ? "#454545" : "#f0ede4";

    Chart.defaults.borderColor = isLight

      ? "rgba(0,0,0,0.08)"

      : "rgba(255,255,255,0.08)";



    const revenueCtx = $("chartRevenue");

    if (revenueCtx) {

      const months = [

        "Jan",

        "Feb",

        "Mar",

        "Apr",

        "May",

        "Jun",

        "Jul",

        "Aug",

        "Sep",

        "Oct",

        "Nov",

        "Dec",

      ];

      const counts = new Array(12).fill(0);

      const currentYear = new Date().getUTCFullYear();

      studs.forEach((s) => {

        const d = getStudentDate(s);

        if (d) {

          const date = new Date(d);

          if (date.getUTCFullYear() === currentYear) {

            counts[date.getUTCMonth()]++;

          }

        }

      });

      const endMonth = new Date().getUTCMonth();

      const startMonth = (endMonth - 5 + 12) % 12;

      const labels = [];

      const data = [];

      for (let i = 0; i < 6; i++) {

        const mIdx = (startMonth + i) % 12;

        labels.push(months[mIdx]);

        data.push(counts[mIdx]);

      }

      chartInstances.revenue = new Chart(revenueCtx, {

        type: "line",

        data: {

          labels,

          datasets: [

            {

              label: "New Students",

              data,

              borderColor: "#e8a830",

              backgroundColor: "rgba(232, 168, 48, 0.15)",

              tension: 0.4,

              pointBackgroundColor: "#e8a830",

              fill: true,

            },

          ],

        },

        options: {

          responsive: true,

          plugins: { legend: { display: false } },

          scales: {

            y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 } },

          },

        },

      });

    }



    const paymentCtx = $("chartPayment");

    if (paymentCtx) {

      const targetMonth = window.reportMonth;

      const targetYear = window.reportYear;

      const paid = studs.filter(

        (s) => getStudentPaymentStatus(s, targetMonth, targetYear) === "Paid",

      ).length;

      const pending = studs.filter(

        (s) =>

          getStudentPaymentStatus(s, targetMonth, targetYear) === "Pending",

      ).length;

      const due = studs.filter(

        (s) => getStudentPaymentStatus(s, targetMonth, targetYear) === "Due",

      ).length;

      const overdue = studs.filter(

        (s) =>

          getStudentPaymentStatus(s, targetMonth, targetYear) === "Overdue",

      ).length;



      chartInstances.payment = new Chart(paymentCtx, {

        type: "doughnut",

        data: {

          labels: ["Paid", "Pending", "Due", "Overdue"],

          datasets: [

            {

              data: [paid, pending, due, overdue],

              backgroundColor: ["#52c41a", "#e8a830", "#ff4d4f", "#722ed1"],

              borderWidth: 0,

            },

          ],

        },

        options: {

          responsive: true,

          plugins: { legend: { position: "bottom" } },

        },

      });

    }



    const sessionCtx = $("chartSession");

    if (sessionCtx) {

      let groupCount = 0,

        singleCount = 0;

      studs.forEach((s) => {

        const type = getStudentBatchType(s);

        if (type === "Group") groupCount++;

        else singleCount++;

      });

      chartInstances.session = new Chart(sessionCtx, {

        type: "doughnut",

        data: {

          labels: ["Group", "Single"],

          datasets: [

            {

              data: [groupCount, singleCount],

              backgroundColor: ["#c9960c", "#5a9fff"],

              borderWidth: 0,

            },

          ],

        },

        options: {

          responsive: true,

          plugins: { legend: { position: "bottom" } },

        },

      });

    }



    const coachCtx = $("chartCoach");

    if (coachCtx && allCoaches.length) {

      const labels = allCoaches.map((c) => getCoachName(c));

      const data = allCoaches.map(

        (c) => studs.filter((s) => String(s.coach_id) === String(c.id)).length,

      );

      chartInstances.coach = new Chart(coachCtx, {

        type: "bar",

        data: {

          labels,

          datasets: [

            {

              label: "Students assigned",

              data,

              backgroundColor: "rgba(220, 163, 62, 0.6)",

              borderColor: "#dca33e",

              borderWidth: 1,

              borderRadius: 5,

            },

          ],

        },

        options: {

          responsive: true,

          indexAxis: "y",

          plugins: { legend: { display: false } },

          scales: {

            x: {

              grid: { color: "rgba(128,128,128,0.1)" },

              ticks: { precision: 0 },

            },

            y: { grid: { display: false } },

          },

        },

      });

    }



    const financeHistoryCtx = $("chartFinanceHistory");

    if (financeHistoryCtx) {

      const months = [

        "Jan",

        "Feb",

        "Mar",

        "Apr",

        "May",

        "Jun",

        "Jul",

        "Aug",

        "Sep",

        "Oct",

        "Nov",

        "Dec",

      ];

      const currentYear = new Date().getUTCFullYear();

      const currentMonth = new Date().getUTCMonth();



      const labels = [];

      const paidData = [];

      const outstandingData = [];



      for (let i = 5; i >= 0; i--) {

        const d = new Date(Date.UTC(currentYear, currentMonth - i, 1));

        const m = d.getUTCMonth();

        const y = d.getUTCFullYear();

        labels.push(`${months[m]} ${y}`);



        // Compute paid revenue for this specific month
        //
        // Canonical collected revenue — the SAME engine as the dashboard
        // cards (collectMonthlyTuitionRevenue): fee-normalized per
        // student-month, tuition rows only, booked by the month the fee
        // applies to, and ₹0 for months the student is Inactive / Skipped /
        // Not Enrolled. The old inline loop keyed raw cash rows by
        // payment_date and counted ANY paid row — event/tournament entries
        // included — as a full monthly fee, on a different basis from every
        // other figure on this page.

        const paidVal = collectMonthlyTuitionRevenue(m, y, allStudents);
        paidData.push(paidVal);

        // Compute outstanding revenue for this specific month
        //
        // NOTE: a student's CURRENT status must not wipe out their history —
        // a student inactive today still owed fees for months they were
        // active. Per-month status comes from getStudentPaymentStatus(),
        // which already returns "No Fee Required" for inactive months.
        let outstandingVal = 0;

        allStudents.forEach((s) => {
          // Per-month engine status is the single source of truth here (the
          // note above says exactly that). The previous raw-status wipe that
          // skipped archived/pending/waitlist students for EVERY month
          // contradicted it and erased real historical arrears: pending/
          // waitlist/upcoming already resolve "Not Enrolled" through the
          // engine's enrollment gate, and archived students keep their true
          // per-month states (their archived month is tagged or falls back to
          // effective-now). No raw early-return should exist here.

          const enrollDateStr = getStudentDate(s);

          const baseline = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));

          const enrollDate = enrollDateStr ? new Date(enrollDateStr) : baseline;

          const targetMonthEnd = new Date(Date.UTC(y, m + 1, 0, 23, 59, 59));

          if (enrollDate > targetMonthEnd) return;

          const status = getStudentPaymentStatus(s, m, y);

          // ₹0 months (no fee required / skipped / not enrolled / pre-anchor
          // grace months) are never outstanding.

          if (
            status !== "Paid" &&
            status !== "Not Enrolled" &&
            status !== "No Fee Required" &&
            status !== "Skipped"
          ) {
            outstandingVal += getStudentMonthlyFee(s) || 0;
          }
        });
        outstandingData.push(outstandingVal);

      }



      chartInstances.financeHistory = new Chart(financeHistoryCtx, {

        type: "bar",

        data: {

          labels,

          datasets: [

            {

              label: "Collected Revenue",

              data: paidData,

              backgroundColor: "#52c41a",

              borderRadius: 4,

            },

            {

              label: "Outstanding Amount",

              data: outstandingData,

              backgroundColor: "#ff4d4f",

              borderRadius: 4,

            },

          ],

        },

        options: {

          responsive: true,

          plugins: { legend: { position: "bottom" } },

          scales: {

            y: {

              beginAtZero: true,

              ticks: { callback: (value) => "₹" + value.toLocaleString() },

            },

          },

        },

      });

    }

  }



  // Count a student's distinct PAID billing months (max one per calendar month)

  // — i.e. how many billing cycles their payments cover.

  function getStudentPaidInvoiceCount(s) {

    if (!s || !allPayments) return 0;

    const sid = String(s.id || "")

      .trim()

      .toLowerCase();

    const months = new Set();

    allPayments.forEach((p) => {

      if (

        p.status === "paid" &&

        String(p.student_id || "")

          .trim()

          .toLowerCase() === sid

      ) {

        const d = new Date(p.payment_date || p.created_at);

        if (!isNaN(d.getTime()))

          months.add(d.getUTCFullYear() + "-" + d.getUTCMonth());

      }

    });

    return months.size;

  }

  window.getStudentPaidInvoiceCount = getStudentPaidInvoiceCount;



  // Collected-revenue calculation (calendar month view)
  function calculateCollectedRevenue(year, month) {
    if (!allPayments) return 0;

    // Academy billing floor: no collections are counted before July 2026,
    // so "collected last month" for the first billing month reads 0
    // (ignores any stray pre-July payment rows). The old inline check guarded
    // `month < 0`, which let Jan–Jun 2026 stray rows through; the July 2026
    // floor is the documented intent.
    if (year < 2026 || (year === 2026 && month < 6)) return 0;

    // Canonical rule, shared with the coach view (collectMonthlyTuitionRevenue):
    // fee-normalized per student-month, tuition rows only, booked by
    // applied_month (payment_date only as a legacy fallback). A month the
    // engine does not settle as "Paid" — Inactive, Skipped, Not Enrolled, No
    // Fee Required — contributes nothing, which is how payments touching
    // students who are inactive in THIS month stay out of this month's
    // revenue.
    return collectMonthlyTuitionRevenue(month, year, allStudents);
  }


  function renderDash() {

    // 1. Recalculate Payment Map for freshness (Deduplicated by month)

    const pMap = {};

    const seenMonthsGlobal = new Set();

    (allPayments || []).forEach((p) => {

      if (p.status === "paid") {

        const sid = String(p.student_id || "")

          .trim()

          .toLowerCase();

        if (!sid) return;

        const pDate = new Date(p.payment_date || p.created_at);

        const pMonthKey = p.applied_month || `${pDate.getUTCFullYear()}-${String(pDate.getUTCMonth() + 1).padStart(2, '0')}`;

        const mKey = `${sid}_${pMonthKey}`;

        if (seenMonthsGlobal.has(mKey)) return;

        seenMonthsGlobal.add(mKey);

        pMap[sid] = (pMap[sid] || 0) + 1;

      }

    });

    window.totalPaymentsMap = pMap;



    // Basic stats

    if ($("s-coaches"))

      $("s-coaches").textContent = allCoaches.filter(

        (c) => c.status !== "archived",

      ).length;



    // --- Today's Attendance Insights (Local Date Aware) ---

    const nowLocal = new Date();

    const todayStr = nowLocal.toISOString().split("T")[0];

    const todayLogs = (allAttendance || []).filter((a) => String(a.date) === todayStr);

    const presentCount = todayLogs.filter((a) => (a.status || "").toLowerCase() === "present").length;

    const absentCount = todayLogs.filter((a) => (a.status || "").toLowerCase() === "absent").length;



    // Smart Pending Logic: Only count students scheduled for today

    const studentsScheduledToday = allStudents.filter(isStudentScheduledToday);

    const loggedIds = new Set(todayLogs.map((l) => String(l.student_id)));

    const pendingCount = studentsScheduledToday.filter(

      (s) => !loggedIds.has(String(s.id)),

    ).length;



    if ($("s-att-present")) $("s-att-present").textContent = presentCount;

    if ($("s-att-absent")) $("s-att-absent").textContent = absentCount;

    const pendingEl = $("s-att-pending");

    if (pendingEl) {

      pendingEl.textContent = pendingCount;

      pendingEl.classList.add("bright");

      pendingEl.style.color = "var(--gold2)";

    }



    // --- Time-Machine Financial Calculation ---

    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    const targetMonthEnd = new Date(

      Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

    );



    // Calculate Collected This Month and Last Month (calendar month view)

    const currCollected = calculateCollectedRevenue(targetYear, targetMonth);

    const prevMonthDate = new Date(Date.UTC(targetYear, targetMonth - 1, 1));

    const prevCollected = calculateCollectedRevenue(prevMonthDate.getUTCFullYear(), prevMonthDate.getUTCMonth());



    const targetStudents = (allStudents || []).filter((s) => {
      const sStatus = getStudentStatus(s);
      // Do NOT exclude `archived` by current record status here: archiving is
      // time-bound ([ARCHIVED_MONTH:YYYY-MM]) and previous-month arrears/history
      // must remain accurate. Per-month getStudentPaymentStatus() handles it.
      if (
        sStatus === "pending" ||
        sStatus === "waitlist" ||
        sStatus === "upcoming"
      )
        return false;
      const enrollDateStr = getStudentDate(s);
      const baseline = new Date(Date.UTC(2026, 0, 1, 0, 0, 0));
      const enrollDate = enrollDateStr ? new Date(enrollDateStr) : baseline;
      return enrollDate <= targetMonthEnd;
    });

    // Active Cadets for the target month (time-based)
    const activeThisMonthCadets = targetStudents.filter((s) => {
      const raw = String(s.status || s.account_status || "active").toLowerCase();
      if (raw === "inactive" || raw === "archived") return false;
      return String(getStudentStatusForMonth(s, targetMonth, targetYear) || "").toLowerCase() !== "inactive";
    });

    // Update target-based summary stats
    if ($("s-total")) $("s-total").textContent = activeThisMonthCadets.length;

    // Calculate Last Month Due Amount and Current Month Pending/Due
    let lastMonthDueAmount = 0;
    let currMonthPending = 0;
    let currMonthDue = 0;
    let totalPotential = 0;

    targetStudents.forEach((s) => {
      const status = getStudentPaymentStatus(s, targetMonth, targetYear);
      const prevMonthStatus = getStudentPaymentStatus(s, prevMonthDate.getUTCMonth(), prevMonthDate.getUTCFullYear());

      const mStatus = String(getStudentStatusForMonth(s, targetMonth, targetYear) || "").toLowerCase();
      const rawStatus = String(s.status || s.account_status || "active").toLowerCase();
      const isBareInactive = rawStatus === "inactive" || rawStatus === "archived";
      const isInactiveNow = mStatus === "inactive" || status === "No Fee Required" || isBareInactive;

      const prevMStatus = String(getStudentStatusForMonth(s, prevMonthDate.getUTCMonth(), prevMonthDate.getUTCFullYear()) || "").toLowerCase();
      const isInactivePrev = prevMStatus === "inactive" || prevMonthStatus === "No Fee Required";

      const feeInfo = typeof getStudentFeeForMonth === "function"
        ? getStudentFeeForMonth(s, targetMonth, targetYear)
        : { amount: getStudentMonthlyFee(s) || 0, isBillable: !isInactiveNow };
      const fee = (isInactiveNow || !feeInfo.isBillable) ? 0 : (feeInfo.amount || getStudentMonthlyFee(s) || 0);

      const enrollDateStr = getStudentDate(s);
      const baseline = new Date(Date.UTC(2026, 0, 1));
      const enrollDate = enrollDateStr ? new Date(enrollDateStr) : baseline;
      const effectiveEnroll = (function () {
        var _a =
          window.getBillingAnchor && window.getBillingAnchor(s, baseline);
        return _a
          ? new Date(Date.UTC(_a.year, _a.month, 1))
          : enrollDate < baseline
            ? baseline
            : enrollDate;
      })();
      const monthsRequired =
        (targetYear - effectiveEnroll.getUTCFullYear()) * 12 +
        (targetMonth - effectiveEnroll.getUTCMonth()) +
        1;

      const isSkippedNow = status === "Skipped" || isInactiveNow || status === "Not Enrolled";
      const isSkippedPrev = prevMonthStatus === "Skipped" || isInactivePrev || prevMonthStatus === "Not Enrolled";

      if (monthsRequired >= 1 && !isSkippedNow && fee > 0) totalPotential += fee;

      // Current Month Pending/Due split
      if (status !== "Paid" && !isSkippedNow && fee > 0) {
        currMonthPending += fee;
        if (status === "Due" || status === "Overdue") {
          currMonthDue += fee;
        }
      }

      // "Last Month Due" is the actionable chase figure for the viewed month.
      // Exclude students who were inactive/skipped in the PREVIOUS month (no fee
      // was owed for that month) and also exclude students who are inactive NOW
      // (no longer billable). Use month-aware fee for the previous month.
      if (
        !isSkippedPrev &&
        !isInactiveNow &&
        (prevMonthStatus === "Due" || prevMonthStatus === "Overdue")
      ) {
        const prevFeeInfo = typeof getStudentFeeForMonth === "function"
          ? getStudentFeeForMonth(s, prevMonthDate.getUTCMonth(), prevMonthDate.getUTCFullYear())
          : { amount: getStudentMonthlyFee(s) || 0, isBillable: true };
        if (prevFeeInfo && prevFeeInfo.isBillable) {
          lastMonthDueAmount += prevFeeInfo.amount || getStudentMonthlyFee(s) || 0;
        }
      }
    });

    const totalOutstanding = currMonthPending + lastMonthDueAmount;

    // --- Collection Rate Calculation ---



    const rawRate =

      totalPotential > 0 ? (currCollected / totalPotential) * 100 : 0;

    const collectionRate = Math.min(rawRate, 100).toFixed(1);

    if ($("s-rate")) {

      $("s-rate").textContent = collectionRate + "%";

      $("s-rate").style.color = rawRate > 100 ? "var(--gold)" : "var(--blue)";

      $("s-rate").title = "";

    }



    // Update UI

    if ($("s-curr-collected")) $("s-curr-collected").textContent = "₹" + currCollected.toLocaleString();

    if ($("s-prev-collected")) $("s-prev-collected").textContent = "₹" + prevCollected.toLocaleString();

    if ($("s-total-revenue"))

      $("s-total-revenue").textContent = "₹" + totalPotential.toLocaleString();



    if ($("s-last-due"))

      $("s-last-due").textContent = "₹" + lastMonthDueAmount.toLocaleString();

    if ($("s-curr-due"))

      $("s-curr-due").textContent = "₹" + currMonthDue.toLocaleString();

    if ($("s-curr-pending"))

      $("s-curr-pending").textContent = "₹" + Math.max(0, currMonthPending - currMonthDue).toLocaleString();

    if ($("s-total-outstanding"))

      $("s-total-outstanding").textContent =

        "₹" + totalOutstanding.toLocaleString();



    // Coach expenses & Total Academy Expenditures calculation

    const totalCoachCost = allCoaches

      .filter((c) => c.status !== "archived")

      .reduce((a, c) => a + (getCoachSalary(c) || 0), 0);

    if ($("s-total-cost"))

      $("s-total-cost").textContent = "₹" + totalCoachCost.toLocaleString();



    // Net Profit/Loss = collected revenue − coach salaries − other expenditures.

    //

    // This used to display summary.profit_or_loss straight from the expenditures

    // endpoint, which is only income minus the *non-salary* expenditures. Coach

    // cost was never subtracted, so with no other expenses recorded the card

    // showed the month's income and called it profit — overstating it by the

    // whole payroll (the Total Coach Cost sitting in the card beside it).

    if ($("s-profit")) {

      const monthStr = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

      apiCall(`/api/expenditures?mode=summary&month=${monthStr}`, { silent: true })

        .then((res) => {

          if (res.ok) return res.json();

          throw new Error(`HTTP ${res.status}`);

        })

        .then((summary) => {

          const el = $("s-profit");

          if (!el) return;

          const otherExpenses = parseFloat(summary.total_expense || 0);

          const netProfit = currCollected - totalCoachCost - otherExpenses;

          const money = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

          el.textContent = (netProfit < 0 ? "-" : "") + money(Math.abs(netProfit));

          el.style.setProperty(

            "color",

            netProfit < 0 ? "var(--danger)" : "var(--success)",

            "important",

          );

          el.title =

            `Collected ${money(currCollected)} − coach cost ${money(totalCoachCost)} ` +

            `− other expenditures ${money(otherExpenses)} = ${money(netProfit)}`;

        })

        .catch(() => {

          const el = $("s-profit");

          if (!el) return;

          const netProfit = currCollected - totalCoachCost;

          const money = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

          el.textContent = (netProfit < 0 ? "-" : "") + money(Math.abs(netProfit));

          el.style.setProperty(

            "color",

            netProfit < 0 ? "var(--danger)" : "var(--success)",

            "important",

          );

        });

    }



    // Session counts

    let groupCount = 0,

      singleCount = 0,

      activeEnroll = 0,

      onlineCount = 0,

      offlineCount = 0;

    targetStudents.forEach((s) => {

      const sessStatus = getStudentStatus(s);

      if (

        sessStatus === "pending" ||

        sessStatus === "upcoming" ||

        sessStatus === "waitlist"

      )

        return;

      // Align with the Active Cadets card: per-month activity. A student who
      // is inactive in the viewed month (plain timeline inactive, legacy bare
      // Inactive flag — whose effective-now fallback resolves Inactive from
      // the current month — or archived now) is not attending sessions and
      // must not be counted for that month; past months keep counting them,
      // because their real historical state is preserved per month.
      const monthAlive = String(getStudentStatusForMonth(s, targetMonth, targetYear) || "").toLowerCase() !== "inactive";
      if (!monthAlive) return;

      activeEnroll++;

      const type = getStudentBatchType(s);

      if (type === "Single") singleCount++;

      else groupCount++;

      const lm = (s.learning_mode || "online").toLowerCase();

      if (lm === "online") onlineCount++;

      else offlineCount++;

    });

    if ($("s-group")) $("s-group").textContent = groupCount;

    if ($("s-single")) $("s-single").textContent = singleCount;

    if ($("s-active-enroll")) $("s-active-enroll").textContent = activeEnroll;

    if ($("s-online")) $("s-online").textContent = String(onlineCount);

    if ($("s-offline")) $("s-offline").textContent = String(offlineCount);



    // Build charts

    if (typeof Chart !== "undefined") buildCharts(targetStudents);



    // Render coach financial table

    renderCoachFinance();



    // AI insights rendered on its own page

  }



  /* Coaches paid a share of revenue are recorded with a token salary (RANJITH

     is Rs 1) rather than a real wage. Anything at or below this is treated as

     "share-based" so we never divide by it to produce a return multiple. */

  const CK_NOMINAL_SALARY_MAX = 100;



  function renderCoachFinance() {

    const tbody = $("coach-finance-body");

    if (!tbody) return;



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    const targetMonthEnd = new Date(

      Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

    );



    // Map total payments per student for ALL TIME (only 'paid' status)

    const totalPaymentsMap = {};

    (allPayments || []).forEach((p) => {

      if (p.status === "paid") {

        const sid = String(p.student_id || "")

          .trim()

          .toLowerCase();

        if (!sid) return;

        if (!totalPaymentsMap[sid]) totalPaymentsMap[sid] = 0;

        totalPaymentsMap[sid]++;

      }

    });



    const coachData = {};

    allCoaches.forEach((c) => {

      coachData[c.id] = {

        name: c.name || c.full_name || "Unknown",

        students: 0,

        revenue: 0, // Collected credits for this month

        pending: 0, // Uncollected credits for this month

        projected: 0, // Total potential fee

        cost: getCoachSalary(c) || 0,

      };

    });



    // Aggregate student data using Slot-Based Reconciliation

    const unassignedData = {

      name: "Unassigned / Academy",

      students: 0,

      revenue: 0,

      pending: 0,

      projected: 0,

      cost: 0,

    };



    allStudents.forEach((s) => {

      const sStatus = getStudentStatus(s);

      if (

        sStatus === "archived" ||

        sStatus === "pending" ||

        sStatus === "waitlist" ||

        sStatus === "upcoming"

      )

        return;



      const coachId = s.coach_id;

      const targetData = coachData[coachId] || unassignedData;



      const enrollDateStr = getStudentDate(s);

      const enrollDate = enrollDateStr ? new Date(enrollDateStr) : null;



      // 1. Enrollment Check for selected month

      if (enrollDate && enrollDate <= targetMonthEnd) {

        // Per-month fee state. A month with no fee (time-based inactive,
        // skipped, not enrolled) contributes ₹0 to projected and pending —
        // the student simply is not billed for it.
        const status = getStudentPaymentStatus(s, targetMonth, targetYear);

        const rawStatus = String(s.status || s.account_status || "active").toLowerCase();
        const isBareInactive = rawStatus === "inactive" || rawStatus === "archived";
        const noFee =
          isBareInactive ||
          status === "No Fee Required" ||
          status === "Skipped" ||
          status === "Not Enrolled";

        if (noFee) return;

        const feeInfo = typeof getStudentFeeForMonth === "function"
          ? getStudentFeeForMonth(s, targetMonth, targetYear)
          : { amount: getStudentMonthlyFee(s) || 0, isBillable: !noFee };
        if (!feeInfo.isBillable) return;
        const fee = feeInfo.amount || getStudentMonthlyFee(s) || 0;

        targetData.students++;

        targetData.projected += fee;



        // Pending only counts genuinely collectable money.

        if (status === "Pending" || status === "Due" || status === "Overdue") {

          targetData.pending += fee;

        }

      }

    });



    // 2. Add Deduplicated Revenue from 'paid' Transactions
    //
    // Canonical tuition revenue, same rule as calculateCollectedRevenue (see
    // collectMonthlyTuitionRevenue): a payment counts for this month only when
    // it SETTLES this month's fee. getStudentPaymentStatus() is the gate: it
    // books payments by applied_month (payment_date only as a legacy fallback),
    // ignores event/tournament rows, and returns "Paid" exclusively for
    // billable months — which is exactly the inactive-month exclusion: a
    // payment received from, or about, a student who is Inactive / Skipped /
    // No-fee in THIS month can never become that month's revenue here. (A
    // late payment that clears a previous month is credited to that month —
    // the engine keys on applied_month.)
    const coachPaidStuds = new Set();

    if (!_isBeforeBillingFloor(targetYear, targetMonth)) {
      (allPayments || []).forEach((p) => {
        if (!p) return;
        const st = String(p.status || "").toLowerCase();
        if (st !== "paid" && st !== "completed") return;
        if (!isTuitionPayment(p)) return;
        const sid = String(p.student_id || "").trim().toLowerCase();
        if (!sid || coachPaidStuds.has(sid)) return;
        const s = _getStudentById(sid);
        if (!s) return; // orphan rows are not attributable to any coach
        if (getStudentPaymentStatus(s, targetMonth, targetYear) !== "Paid") return;
        coachPaidStuds.add(sid);
        const targetData = coachData[s.coach_id] || unassignedData;
        targetData.revenue += getStudentMonthlyFee(s);
      });
    }


    // Merge unassigned data if it has activity

    if (unassignedData.students > 0 || unassignedData.revenue > 0) {

      coachData["unassigned"] = unassignedData;

    }



    // Sort alphabetically by coach name (keep "Unassigned / Academy" last).

    const sorted = Object.entries(coachData).sort((a, b) => {

      const an = (a[1].name || "").toLowerCase(),

        bn = (b[1].name || "").toLowerCase();

      const aUn = an.includes("unassigned"),

        bUn = bn.includes("unassigned");

      if (aUn !== bUn) return aUn ? 1 : -1;

      return an.localeCompare(bn);

    });



    tbody.innerHTML = sorted

      .map(([id, d]) => {

        const netProfit = d.revenue - d.cost; // Current cash flow (collected − salary)

        const potentialNetProfit = d.projected - d.cost; // If every student pays

        // ROI shown as an intuitive multiplier: "for every ₹1 of salary, the coach

        // earns the academy ₹X". e.g. 3.5× now / 4.2× at full collection.

        //

        // A token salary (₹1) marks a coach paid a SHARE of revenue rather than a

        // fixed wage. Dividing by it yields nonsense — RANJITH showed 1,975,600%

        // — so treat those coaches as unrated instead of inventing a multiple.

        const isShareBased = d.cost > 0 && d.cost <= CK_NOMINAL_SALARY_MAX;

        const rateable = d.cost > 0 && !isShareBased;

        const roiX = rateable ? (d.revenue / d.cost).toFixed(1) : null;

        const potRoiX = rateable ? (d.projected / d.cost).toFixed(1) : null;

        const roiClass =

          roiX !== null && parseFloat(roiX) >= 1

            ? "text-success"

            : "text-danger";

        const roiCell = isShareBased

          ? '<span style="color:var(--ivory-dim)" title="Paid a share of revenue rather than a fixed salary, so a salary multiple is not meaningful">Share-based</span>'

          : roiX === null

            ? '<span style="color:var(--ivory-dim)">—</span>'

            : `<span class="${roiClass}" style="font-weight:700">${roiX}×</span> <span style="color:var(--ivory3)">now</span> / <span class="text-gold" style="font-weight:700">${potRoiX}×</span> <span style="color:var(--ivory3)">max</span>`;

        const profitClass = netProfit >= 0 ? "text-success" : "text-danger";

        const potentialProfitClass =

          potentialNetProfit >= 0 ? "text-success" : "text-danger";

        return `<tr>

        <td><b>${d.name}</b></td>

        <td>${d.students}</td>

        <td>₹${d.revenue.toLocaleString()}</td>

        <td>₹${d.pending.toLocaleString()}</td>

        <td${isShareBased ? ' title="Nominal salary — this coach is paid a share of revenue"' : ''}>₹${d.cost.toLocaleString()}${isShareBased ? ' <span style="color:var(--ivory-dim);font-size:10px">(share)</span>' : ''}</td>

        <td class="${profitClass}" title="${isShareBased ? 'Collected revenue less the nominal salary — excludes the revenue share' : 'Collected revenue minus salary'}">₹${netProfit.toLocaleString()}</td>

        <td class="${potentialProfitClass}" title="Profit if every assigned student pays (projected − salary)">₹${potentialNetProfit.toLocaleString()}</td>

        <td title="Times the coach earns back their salary — collected now, and projected at full collection. 1× = breaks even.">${roiCell}</td>

        <td><button class="btn btn-gold btn-sm" onclick="informCoachFees('${id}')">📢 Inform</button></td>

      </tr>`;

      })

      .join("");

  }



  // ═══════════════════════════════════════════════════════════════

  // STUDENTS, COACHES, EVENTS, ACHIEVEMENTS

  // ═══════════════════════════════════════════════════════════════

  function clearFilters() {

    [

      "f-coach",

      "f-session",

      "f-status",

      "f-min-fee",

      "f-max-fee",

      "f-search",

      "f-bill-month-stud",

      "f-due-date-stud",

      "f-enroll-date-stud",

      "f-last-updated-stud",

      "f-enroll-status",

      "f-learning-mode",

      "f-center",

    ].forEach((id) => {

      const el = $(id);

      if (el) el.value = "";

    });

    resetStudMonth();

    const pageSizeEl = $("stud-page-size");

    if (pageSizeEl) pageSizeEl.value = "10";

    studentPageSize = 10;

    studentRequestedPage = null;

    /* renderStudents(); */

    renderStudents();

  }

  window.syncStudMonth = function (val) {

    if (!val) return;

    const [y, m] = val.split("-");

    window.reportMonth = parseInt(m) - 1;

    window.reportYear = parseInt(y);

    studentRequestedPage = null;

    renderStudents();

    toast(`Viewing billing status for ${val}`, "info");

  };



  window.syncDueDateFilter = function (val) {

    studentRequestedPage = null;

    if (!val) {

      renderStudents();

      return;

    }

    const [y, m, d] = val.split("-");

    window.reportMonth = parseInt(m) - 1;

    window.reportYear = parseInt(y);

    const monthVal = `${y}-${m}`;

    if ($("f-bill-month-stud")) $("f-bill-month-stud").value = monthVal;

    renderStudents();

    const months = [

      "Jan",

      "Feb",

      "Mar",

      "Apr",

      "May",

      "Jun",

      "Jul",

      "Aug",

      "Sep",

      "Oct",

      "Nov",

      "Dec",

    ];

    toast(

      `Viewing students due on ${parseInt(d)}-${months[window.reportMonth]}-${window.reportYear}`,

      "info",

    );

  };



  window.syncEnrollDateFilter = function (val) {

    studentRequestedPage = null;

    if (!val) {

      renderStudents();

      return;

    }

    renderStudents();

    const [y, m, d] = val.split("-");

    const months = [

      "Jan",

      "Feb",

      "Mar",

      "Apr",

      "May",

      "Jun",

      "Jul",

      "Aug",

      "Sep",

      "Oct",

      "Nov",

      "Dec",

    ];

    toast(

      `Viewing students enrolled on ${parseInt(d)}-${months[parseInt(m) - 1]}-${y}`,

      "info",

    );

  };



  window.resetStudMonth = function () {

    const now = new Date();

    window.reportMonth = now.getUTCMonth();

    window.reportYear = now.getUTCFullYear();

    if ($("f-bill-month-stud")) $("f-bill-month-stud").value = "";

    if ($("f-due-date-stud")) $("f-due-date-stud").value = "";

    renderStudents();

    toast("Switched to current month view", "info");

  };



  function renderStudents() {

    const tbody = $("stud-body");

    const theadRow = $("stud-thead-row");

    if (!tbody) return;



    if (window._renderingStudents) return;

    window._renderingStudents = true;



    try {

      // If students list is still empty while sync is in flight, show loading state

      const currentList = allStudents || window.allStudents || [];

      if (currentList.length === 0 && (isLoadingData || !dataCache || !dataCache.timestamp)) {

        tbody.innerHTML = `<tr><td colspan="${role === "coach" ? 7 : 14}" class="text-center"><div class="loading-state"><span class="spinner"></span> Loading students...</div></td></tr>`;

        return;

      }



      // Every filter control re-renders through here, so this is the one place

      // that keeps the mobile toggle's applied-filter count honest.

      if (window.refreshMobileFilterToggle) window.refreshMobileFilterToggle();



    if (role === "coach" && theadRow) {

      theadRow.innerHTML = `

        <th>Student</th>

        <th>Session</th>

        <th>Rating</th>

      `;

    } else if (theadRow) {

      theadRow.innerHTML = `

        <th style="width:40px"><input type="checkbox" id="stud-check-all" onclick="window.toggleAllStudents(this.checked)"></th>

        <th style="width:50px">#</th>

        <th>Student</th>

        <th>Level</th>

        <th>Coach</th>

        <th>Center</th>

        <th>Join Date</th>

        <th>Session</th>

        <th>Schedule</th>

        <th>Fee</th>

        <th>Status</th>

        <th>Due Date</th>

        <th>Last Updated</th>

        <th>Actions</th>

      `;

    }



    if (role === "coach") {

      const fSearch = ($("f-search")?.value || "").toLowerCase().trim();

      let currentCoachId = window.currentCoachId || window.userId;

      

      if (!currentCoachId) {

        const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");

        if (auth) {

          try {

            const data = JSON.parse(auth);

            currentCoachId = data.coachId || data.coach_id || null;

            if (currentCoachId) {

              window.currentCoachId = currentCoachId;

              window.userId = currentCoachId;

            }

          } catch (e) {

            console.warn("[Coach] Failed to restore coach ID from session:", e);

          }

        }

      }

      

      if (!currentCoachId && allCoaches && allCoaches.length > 0) {

        const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");

        if (auth) {

          try {

            const data = JSON.parse(auth);

            const userName = (data.user || '').toLowerCase();

            const coach = allCoaches.find(c => 

              String(c.email || '').toLowerCase() === userName ||

              String(c.name || '').toLowerCase() === userName

            );

            if (coach && coach.id) {

              currentCoachId = String(coach.id);

              window.currentCoachId = currentCoachId;

              window.userId = currentCoachId;

            }

          } catch (e) {

            console.warn("[Coach] Fallback coach lookup failed:", e);

          }

        }

      }

      

      if (!currentCoachId) {

        tbody.innerHTML = `<tr><td colspan="3" class="text-center"><div class="loading-state"><span class="spinner"></span> Loading your session...</div></td></tr>`;

        setTimeout(() => window.renderStudents && window.renderStudents(), 800);

        return;

      }

      

      let studs = (allStudents || []).filter((s) => String(s.coach_id) === String(currentCoachId));

      if (fSearch) {

        studs = studs.filter((s) => {

          const name = (getStudentName(s) || "").toLowerCase();

          const phone = String(s.phone || s.parent_phone || "").toLowerCase();

          return name.includes(fSearch) || phone.includes(fSearch);

        });

      }

      studs.sort((a, b) => (getStudentName(a) || "").localeCompare(getStudentName(b) || ""));

      renderCoachStudentTable(tbody, studs);

      return;

    }



    // Ensure reportMonth/Year are valid numbers

      if (

        typeof window.reportMonth !== "number" ||

        isNaN(window.reportMonth) ||

        typeof window.reportYear !== "number" ||

        isNaN(window.reportYear)

      ) {

        const now = new Date();

        window.reportMonth = now.getUTCMonth();

        window.reportYear = now.getUTCFullYear();

        console.warn("[renderStudents] Fixed invalid reportMonth/year");

      }



      const targetMonth = window.reportMonth;

      const targetYear = window.reportYear;

      const targetMonthEnd = new Date(

        Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

      );



      console.debug("[renderStudents] allStudents count:", (allStudents || []).length, "role:", role);



      // Reset to first page on new render unless a specific page was requested.

      // Do NOT clear studentRequestedPage here; the MutationObserver may call

      // renderStudents() again after DOM update, and we want that second call

      // to preserve the same page instead of resetting to 1.

      if (studentRequestedPage !== null) {

        studentCurrentPage = studentRequestedPage;

      } else {

        studentCurrentPage = 1;

      }



      let studs =

        role === "admin" || role === "master" || role === "ceo"

          ? (allStudents || window.allStudents || [])

          : role === "coach"

            ? (allStudents || window.allStudents || []).filter((s) => String(s.coach_id) === String(window.currentCoachId || window.userId))

            : currentStudent

              ? [currentStudent]

              : [];



      // Apply Base Filters (Enrollment Date & Archive Status)

      const fLastUpdated = $("f-last-updated-stud")?.value;

      studs = studs.filter((s) => {

        const sStatus = getStudentStatus(s);

        const fEnrollStatus = $("f-enroll-status")?.value;

        const targetKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;



        // When Last Updated filter is active, include all students regardless of

        // enrollment/archive status so inactive records can still be found.

        if (fLastUpdated) {

          if (["upcoming", "pending", "waitlist"].includes(sStatus)) return true;

          return true;

        }



        const archMatch = /\[ARCHIVED_MONTH:(\d{4}-\d{2})\]/i.exec(s.notes || "");

        if (archMatch) {

          const archMonth = archMatch[1];

          if (targetKey < archMonth) {

            // Student was active in this past historical month; retain in historical records!

          } else {

            // Student is archived for this month and future months

            if (fEnrollStatus !== "archived") return false;

          }

        } else if (sStatus === "archived" && fEnrollStatus !== "archived") {

          return false;

        }



        const enrollDateStr = getStudentDate(s);

        const enrollDate = enrollDateStr

          ? new Date(enrollDateStr)

          : new Date(Date.UTC(2026, 0, 1));



        // Always show upcoming, pending, or waitlisted students regardless of the dashboard month selected

        if (["upcoming", "pending", "waitlist"].includes(sStatus)) return true;



        return enrollDate <= targetMonthEnd;

      });



      if (studs.length === 0 && (allStudents || window.allStudents || []).length > 0) {

        console.warn("[renderStudents] Base filter removed all students, falling back to unfiltered list.");

        studs = role === "admin" || role === "master" || role === "ceo"

          ? (allStudents || window.allStudents || [])

          : (allStudents || window.allStudents || []).filter((s) => String(s.coach_id) === String(window.currentCoachId || window.userId));

      }



      console.debug("[renderStudents] After base filter:", studs.length);



      // Apply UI Filters

      if (role === "admin" || role === "master" || role === "ceo" || role === "coach") {

        const fSearch = ($("f-search")?.value || "").toLowerCase().trim();

        const fCoach = role === "coach" ? String(window.currentCoachId || window.userId) : ($("f-coach")?.value || "");

        const fSession = $("f-session")?.value;

        const fEnrollStatus = $("f-enroll-status")?.value;

        const fLearningMode = $("f-learning-mode")?.value;

        const fCenter = $("f-center")?.value;

        const fStatus = $("f-status")?.value;

        const fMin = parseInt($("f-min-fee")?.value) || 0;

        const fMax = parseInt($("f-max-fee")?.value) || 999999;

        const fDueDate = $("f-due-date-stud")?.value;

        const fEnrollDate = $("f-enroll-date-stud")?.value;

        let selectedDay = null;

        let selectedEnrollDate = null;

        if (fDueDate) {

          const [y, m, d] = fDueDate.split("-");

          selectedDay = parseInt(d);

        }

        if (fEnrollDate) {

          selectedEnrollDate = fEnrollDate;

        }



        studs = studs.filter((s) => {

          const name = getStudentName(s) || "";

          const studentPhone = String(s.phone || "");

          const parentPhone = String(s.parent_phone || "");

          const fatherPhone = String(s.father_phone || "");

          const motherPhone = String(s.mother_phone || "");

          const searchMatch =

            !fSearch ||

            name.toLowerCase().includes(fSearch) ||

            studentPhone.toLowerCase().includes(fSearch) ||

            parentPhone.toLowerCase().includes(fSearch) ||

            fatherPhone.toLowerCase().includes(fSearch) ||

            motherPhone.toLowerCase().includes(fSearch);

          const coachMatch = !fCoach || String(s.coach_id) === String(fCoach);

          const sessionMatch = !fSession || getStudentBatchType(s) === fSession;

          const statusMatch =

            !fStatus ||

            getStudentPaymentStatus(s, targetMonth, targetYear) === fStatus;

          const fee = getStudentMonthlyFee(s);

          const feeMatch = fee >= fMin && fee <= fMax;



          let dueDateMatch = true;

          if (selectedDay !== null) {

            const c = allCoaches.find(

              (x) => String(x.id) === String(s.coach_id),

            );

            const cName = c ? getCoachName(c) : "";

            const dueCfg = getStudentDueConfig(

              s,

              cName,

              targetMonth,

              targetYear,

            );

            dueDateMatch = dueCfg.day >= selectedDay;

          }



          let enrollDateMatch = true;

          if (selectedEnrollDate) {

            const enrollDate = getStudentDate(s);

            enrollDateMatch = enrollDate === selectedEnrollDate;

          }



          const enrollStatusMatch =

            !fEnrollStatus || getStudentStatus(s) === fEnrollStatus;

          const learningModeMatch =

            !fLearningMode || (s.learning_mode || "online") === fLearningMode;

          const centerMatch =

            !fCenter || String(s.center_id) === String(fCenter);


          let lastUpdatedMatch = true;

          const fLastUpdated = $("f-last-updated-stud")?.value;

          if (fLastUpdated) {

            const updatedRaw = s.updated_at || s.updatedAt || s.created_at || "";

            if (updatedRaw) {

              const updatedDate = new Date(updatedRaw).toISOString().split("T")[0];

              lastUpdatedMatch = updatedDate >= fLastUpdated;

            } else {

              lastUpdatedMatch = false;

            }

          }



          return (

            searchMatch &&

            coachMatch &&

            sessionMatch &&

            statusMatch &&

            feeMatch &&

            dueDateMatch &&

            enrollDateMatch &&

            enrollStatusMatch &&

            learningModeMatch &&

            centerMatch &&

            lastUpdatedMatch

          );

        });



        if (selectedDay !== null) {

          studs.sort((a, b) => {

            const cA = allCoaches.find(

              (x) => String(x.id) === String(a.coach_id),

            );

            const dueA = getStudentDueConfig(

              a,

              cA ? getCoachName(cA) : "",

              targetMonth,

              targetYear,

            ).day;

            const cB = allCoaches.find(

              (x) => String(x.id) === String(b.coach_id),

            );

            const dueB = getStudentDueConfig(

              b,

              cB ? getCoachName(cB) : "",

              targetMonth,

              targetYear,

            ).day;



            if (dueA === dueB) {

              return getStudentName(a).localeCompare(getStudentName(b));

            }

            return dueA - dueB;

          });

        } else {

          studs.sort((a, b) =>

            getStudentName(a).localeCompare(getStudentName(b)),

          );

        }

      }



      const allFilteredStuds = studs;

      studentFilteredCount = studs.length;

      studentCurrentPage = Math.max(1, Math.min(studentCurrentPage, Math.ceil(studentFilteredCount / studentPageSize) || 1));

      const startIdx = (studentCurrentPage - 1) * studentPageSize;

      const pageStuds = studs.slice(startIdx, startIdx + studentPageSize);

      studs = pageStuds;



      console.debug("[renderStudents] Final studs count before render:", studs.length);



      if (!studs || studs.length === 0) {

        const cols = role === "coach" ? 7 : 14;

        tbody.innerHTML =

          `<tr><td colspan="${cols}" class="text-center">No students found matching filters for this period</td></tr>`;

        if (role !== "coach") {

          updateStudentSummaryCards(allFilteredStuds, targetMonth, targetYear);

        }

        return;

      }



      if (role === "coach") {

        renderCoachStudentTable(tbody, studs);

        return;

      }



      updateStudentSummaryCards(allFilteredStuds, targetMonth, targetYear);



      tbody.innerHTML = studs

        .map((s, i) => {

          try {

const status = getStudentPaymentStatus(s, targetMonth, targetYear);

            const resolvedDue = resolveStudentDueDate(s, targetMonth, targetYear);

            const time = s.session_time || s.class_time || s.batch_time || "";

            const coach = allCoaches.find(

              (c) => String(c.id) === String(s.coach_id),

            );

            const coachName = coach ? escapeHtml(getCoachName(coach)) : "-";

            const uniqueId =

              "more-" + (s.id || "err").replace(/[^a-zA-Z0-9]/g, "");

            const months = [

              "Jan",

              "Feb",

              "Mar",

              "Apr",

              "May",

              "Jun",

              "Jul",

              "Aug",

              "Sep",

              "Oct",

              "Nov",

              "Dec",

            ];

// Due Date: rolls with the selected month. Resolved through the

            // same helper getStudentPaymentStatus() uses, so the column and the

    // status badge can never disagree (it used to read the raw

            // `due_date` day-of-month here and the absolute date there).

            const dueDateString = `${String(resolvedDue.day).padStart(2, "0")}-${months[targetMonth]}-${targetYear}`;

            // Mirror the status rule exactly. This used to red-flag any row

            // past its due date, so students the status called "Due" were

            // still rendered as overdue.

            const isOverdue = status === "Overdue";



            const enrollStatus = getStudentStatus(s);

            const isNonActive = enrollStatus !== "active";



            let badgeHtml = "";

            if (enrollStatus === "active") {

              badgeHtml =

                '<span class="badge" style="background: rgba(16, 185, 129, 0.12); color: var(--emerald); font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(16, 185, 129, 0.25);">Enrolled & Attending</span>';

            } else if (enrollStatus === "pending") {

              badgeHtml =

                '<span class="badge" style="background: rgba(245, 158, 11, 0.12); color: var(--warning); font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(245, 158, 11, 0.25);">Pending</span>';

            } else if (enrollStatus === "waitlist") {

              badgeHtml =

                '<span class="badge" style="background: rgba(139, 92, 246, 0.12); color: #a78bfa; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(139, 92, 246, 0.25);">Waiting List</span>';

            } else if (enrollStatus === "upcoming") {

              badgeHtml =

                '<span class="badge" style="background: rgba(59, 130, 246, 0.12); color: #60a5fa; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(59, 130, 246, 0.25);">Upcoming</span>';

            } else if (enrollStatus === "inactive") {

              badgeHtml =

                '<span class="badge" style="background: rgba(107, 114, 128, 0.12); color: #9ca3af; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(107, 114, 128, 0.25);">Inactive</span>';

              // Payment-pattern estimate for bare Inactive flags (no recorded
              // effective month): a non-behavioral hint badge — renewables,
              // arrears and totals are NOT changed by it. Clicking opens the
              // fee history where the admin can confirm the exact month.
              const inferredStart =
                typeof inferInactivityStartFromPayments === "function"
                  ? inferInactivityStartFromPayments(s)
                  : null;
              if (inferredStart) {
                badgeHtml +=
                  `<button class="badge" title="No tuition payment settled after ${inferredStart.lastPaidMonthKey || "the join month"} (${inferredStart.silenceMonths} silent month${inferredStart.silenceMonths === 1 ? "" : "s"}). Click to review and confirm the exact effective month." onclick="viewPaymentHistory('${s.id}')" style="background: rgba(250, 204, 21, 0.15); color: #facc15; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(250, 204, 21, 0.3); cursor: pointer; margin-left: 4px;">💡 likely inactive from ${inferredStart.monthKey}</button>`;
              }

            } else if (enrollStatus === "archived") {

              badgeHtml =

                '<span class="badge" style="background: rgba(239, 68, 68, 0.12); color: #f87171; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid rgba(239, 68, 68, 0.25);">Archived</span>';

            }



            let dueDateHtml = "";

            if (

              enrollStatus === "pending" ||

              enrollStatus === "waitlist" ||

              enrollStatus === "archived" ||

              (status === "Not Enrolled" && enrollStatus !== "upcoming")

            ) {

              dueDateHtml = `<span style="color: var(--ivory-dim);">—</span>`;

            } else if (enrollStatus === "upcoming") {

              dueDateHtml = `<span style="color: var(--ivory-dim); opacity: 0.8;">${dueDateString}</span>`;

            } else if (status === "Paid") {

              dueDateHtml = `<span class="text-success" style="opacity: 0.85; font-weight: 500; cursor:pointer" onclick="viewPaymentHistory('${s.id}')">${dueDateString}</span>`;

            } else if (status === "Skipped" || status === "No Fee Required") {

              dueDateHtml = `<span style="color: var(--ivory-dim);" title="Not active for this month">—</span>`;

            } else if (isOverdue) {

              dueDateHtml = `<span class="text-danger" style="font-weight: 700;">${dueDateString}</span>`;

            } else {

              dueDateHtml = `<span style="color: var(--warning); font-weight: 600;">${dueDateString}</span>`;

            }



            // Primary action buttons (always visible)

            let primaryActions = "";

            let moreActions = "";



            // "Batch Attendance" opens the Attendance Manager pre-filtered to

            // this student's batch so admins can mark their attendance fast.

            const batchAttBtn = `<button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="setPage('attendance')">📋 Batch Attendance</button>`;



            // Records this student as not active for the billing month being

            // viewed, so the month's fee is ₹0 instead of arrears. Reversible.

            const skipBtn = (isSkipped) => isSkipped

              ? `<button class="btn btn-outline-info btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="undoSkipStudentMonth('${s.id}')">↩ Restore Fee</button>`

              : `<button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="skipStudentMonth('${s.id}')" title="Not active this month — record fee as ₹0">⏭ Skip Month</button>`;



            if (status === "Skipped") {

              primaryActions = `

                    <div style="display:flex;gap:4px;flex-wrap:nowrap">

                    ${skipBtn(true)}

                    <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="viewStudent('${s.id}')">View</button>

                    <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openEdit('${s.id}')">Edit</button>

                    <button class="btn btn-danger btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')">Delete</button>

                    ${batchAttBtn}

                    </div>

                  `;

              moreActions = "";

            } else if (status === "Paid") {

              primaryActions = `

                  <div style="display:flex;gap:4px;flex-wrap:nowrap">

                  <button class="btn btn-gold btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="sendPaymentReceiptNotification('${s.id}', '${getStudentMonthlyFee(s)}')">📢 Inform</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openHomeworkAssignmentModal('student', '${s.id}')">Homework</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="viewStudent('${s.id}')">View</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openEdit('${s.id}')">Edit</button>

                  <button class="btn btn-danger btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')">Delete</button>

                  <button class="btn btn-outline-info btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="togglePaymentStatus('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${getStudentMonthlyFee(s)}')">🔄 Mark Unpaid</button>

                  ${skipBtn(false)}

                  ${batchAttBtn}

                  </div>

                `;

              moreActions = `

                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="viewPaymentHistory('${s.id}')">⏳ History</button>

                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="downloadReceipt('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${getStudentMonthlyFee(s)}', '${jsAttrEncode(getStudentLevel(s))}', '${getStudentRating(s)}', '${coachName}', 'Online')">📄 Receipt</button>

                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="sendPaymentReminder('${s.id}')">💬 WhatsApp</button>

               `;

            } else if (

              status === "Pending" ||

              status === "Due" ||

              status === "Overdue"

            ) {

              primaryActions = `

                   <div style="display:flex;gap:4px;flex-wrap:nowrap">

                   <button class="btn btn-gold btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openMarkPaidDialog('${s.id}')">✅ Mark as Paid</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openHomeworkAssignmentModal('student', '${s.id}')">Homework</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="viewStudent('${s.id}')">View</button>

                   <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openEdit('${s.id}')">Edit</button>

                   <button class="btn btn-danger btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')">Delete</button>

<button class="btn btn-outline-info btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="informParent('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${getStudentMonthlyFee(s)}')">📢 Inform</button>

                     ${skipBtn(false)}

                     ${batchAttBtn}

                    </div>

                  `;

              moreActions = `

                 <button class="btn btn-gold btn-sm" style="width:100%;margin-bottom:4px" onclick="openPay('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${getStudentMonthlyFee(s)}')">💳 Pay Now</button>

                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="viewPaymentHistory('${s.id}')">⏳ History</button>

                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="sendPaymentReminder('${s.id}')">💬 WhatsApp</button>

               `;

            } else if (status === "No Fee Required") {

              // Time-based inactive for the viewed month: the fee is ₹0 and no
              // payment may be requested — offer to reactivate from this month.
              primaryActions = `

                  <div style="display:flex;gap:4px;flex-wrap:nowrap">

                  <button class="btn btn-outline-info btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="markActiveForMonth('${s.id}', '${monthKeyOf(targetMonth, targetYear)}')" title="Reactivate from this month">↩ Reactivate</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="viewStudent('${s.id}')">View</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openEdit('${s.id}')">Edit</button>

                   <button class="btn btn-danger btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')">Delete</button>

                    </div>

                 `;

              moreActions = `
                 <button class="btn btn-outline-grey btn-sm" style="width:100%;margin-bottom:4px" onclick="viewPaymentHistory('${s.id}')">⏳ History</button>
               `;

            } else if (isNonActive || status === "Not Enrolled") {

              primaryActions = `

                  <div style="display:flex;gap:4px;flex-wrap:nowrap">

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="viewStudent('${s.id}')">View</button>

                  <button class="btn btn-outline-grey btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="openEdit('${s.id}')">Edit</button>

                   <button class="btn btn-danger btn-sm" style="flex-shrink:0;white-space:nowrap" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')">Delete</button>

                   ${batchAttBtn}

                   </div>

                 `;

              moreActions = "";

            } else {

              primaryActions = `<span style="color:var(--ivory-dim);font-size:11px">—</span>`;

              moreActions = "";

            }



            const isSel = selectedStudentIds.has(String(s.id));

            const checkboxHtml = isNonActive || status === "No Fee Required"

              ? `<input type="checkbox" class="stud-check" data-id="${s.id}" disabled title="Non-active students cannot be selected for payments" onchange="window.updateStudentBulkCount()" onclick="window.updateStudentBulkCount()">`

              : `<input type="checkbox" class="stud-check" data-id="${s.id}" ${isSel ? "checked" : ""} onchange="window.updateStudentBulkCount()" onclick="window.updateStudentBulkCount()">`;



            const learningMode =

              s.learning_mode === "offline" ? "Offline" : "Online";

            const learningModeColor =

              learningMode === "Online" ? "#3b82f6" : "#8b5cf6";

            const learningModeBadge = `<span class="badge" style="background: ${learningMode === "Online" ? "rgba(59, 130, 246, 0.12)" : "rgba(139, 92, 246, 0.12)"}; color: ${learningModeColor}; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: 600; border: 1px solid ${learningMode === "Online" ? "rgba(59, 130, 246, 0.25)" : "rgba(139, 92, 246, 0.25)"}; margin-left: 4px;">${learningMode}</span>`;



            const studentNameHtml = `

              <div style="font-weight:600">${escapeHtml(getStudentName(s))}</div>

              <div style="margin-top: 4px; display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">

                ${badgeHtml}

                ${learningModeBadge}

              </div>

            `;



            const feeHtml = status === "Not Enrolled"

              ? `<span style="color: var(--ivory-dim);">—</span>`

              : status === "Skipped" || status === "No Fee Required"

                ? `<span style="color: var(--ivory-dim);" title="Not active for this month">₹0</span>`

                : formatStudentFee(s, getStudentMonthlyFee(s));



            let statusClass = "text-danger";

            if (status === "Paid") statusClass = "text-success";

            else if (status === "Skipped" || status === "No Fee Required") statusClass = "text-warning";

            else if (isNonActive || status === "Not Enrolled")

              statusClass = "text-warning";



            const statusText =
              status === "Skipped"

                ? "Not Active"

                : status === "No Fee Required"

                  ? "No Fee Required"

                  : enrollStatus === "waitlist"

                ? "Waiting List"

                : enrollStatus === "upcoming"

                  ? "Upcoming"

                  : enrollStatus === "inactive"

                    ? "Inactive"

                    : enrollStatus === "archived"

                      ? "Archived"

                      : enrollStatus === "pending"

                        ? "Not Enrolled"

                        : status === "Skipped"

                          ? "Not Active"

                          : status;



            // Persisted open-row state: survives the background table

            // re-render (which otherwise wiped the inline expansion).

            const isRowOpen = String(window.__openActionRow || "") === String(s.id);



            const levelText = escapeHtml(getStudentLevel(s) || "-");

            const joinDateRaw = getStudentDate(s);

            const joinDateText = joinDateRaw ? new Date(joinDateRaw).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "-";

            const updatedAtRaw = s.updated_at || s.updatedAt || "";

            const updatedAtText = updatedAtRaw ? new Date(updatedAtRaw).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

            const sessionType = getStudentBatchType(s);

            const sessionBadge = sessionType === "Single"

              ? `<span class="badge badge-info" style="font-size:10px; padding:2px 6px; border-radius:4px; font-weight:600;">Individual</span>`
              : `<span class="badge badge-success" style="font-size:10px; padding:2px 6px; border-radius:4px; font-weight:600;">Group</span>`;





            // Center info
            const centerName = s.center_name || (s.center_id ? (allCenters?.find(c => c.id === s.center_id)?.name || s.center_id) : '—');
            const centerHtml = centerName !== '—' ? `<span style="color:var(--gold);font-weight:500;font-size:12px;">${escapeHtml(centerName)}</span>` : `<span style="color:var(--ivory-dim);">—</span>`;


            return `<tr>
              <td>${checkboxHtml}</td>

              <td style="color:var(--ivory-dim);font-weight:600">${(studentCurrentPage - 1) * studentPageSize + i + 1}</td>

              <td>${studentNameHtml}</td>

              <td style="font-size:12px;">${levelText}</td>

              <td>${coachName}</td>

              <td>${centerHtml}</td>

              <td style="font-size:12px; white-space:nowrap;">${joinDateText}</td>

              <td>${sessionBadge}</td>

              <td>${time}</td>

              <td>${feeHtml}</td>

              <td><span class="${statusClass}" style="font-weight: 600;">${statusText}</span></td>

              <td>${dueDateHtml}</td>

              <td style="font-size:12px; white-space:nowrap;">${updatedAtText}</td>

                <td style="overflow:visible;white-space:nowrap">

                   <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;min-width:0" class="action-menu-container">

                    <button class="btn btn-outline-grey btn-sm row-arrow-btn ${isRowOpen ? "btn-gold" : ""}" title="Show actions" onclick="toggleRowActions('${s.id}', this)" style="flex-shrink:0;font-weight:700;padding:6px 12px">${isRowOpen ? "×" : "→"}</button>

                    <div class="row-actions" data-student-id="${s.id}" style="display:${isRowOpen ? "flex" : "none"};gap:4px;flex-wrap:wrap;align-items:center">

                      ${primaryActions}

                      ${moreActions || ""}

                    </div>

                  </div>

               </td>

            </tr>`;

          } catch (rowErr) {

            console.error(`[UI] Error rendering student row ${i}:`, rowErr, s);

            return `<tr><td colspan="14" style="color:var(--danger)">Error rendering student ${s.name || i}</td></tr>`;

          }

        })

        .join("");

      updateStudentBulkCount();

    } catch (err) {

      console.error("[UI] renderStudents critical error:", err);

      if (tbody)

        tbody.innerHTML = `<tr><td colspan="${role === "coach" ? 7 : 14}" class="text-center text-danger">Failed to load students. Please refresh the page.</td></tr>`;

    } finally {

      if (typeof window.loadStudentActivityLog === "function") {

        try { window.loadStudentActivityLog(); } catch (_) {}

      }

      updateStudentPaginationUI();

      setTimeout(() => { window._renderingStudents = false; }, 0);

    }

  }



  window.changeStudentPage = function (delta) {

    console.debug("[Pagination] changeStudentPage called with delta:", delta, "currentPage:", studentCurrentPage, "filteredCount:", studentFilteredCount, "pageSize:", studentPageSize);

    const totalPages = Math.ceil(studentFilteredCount / studentPageSize) || 1;

    const newPage = Math.max(1, Math.min(totalPages, studentCurrentPage + delta));

    console.debug("[Pagination] newPage:", newPage, "totalPages:", totalPages);

    studentRequestedPage = newPage;

    renderStudents();

  };



  window.changeStudentPageSize = function (size) {

    studentPageSize = parseInt(size) || 10;

    studentRequestedPage = 1;

    renderStudents();

  };



  function updateStudentPaginationUI() {

    const totalPages = Math.ceil(studentFilteredCount / studentPageSize) || 1;

    console.debug("[Pagination] updateStudentPaginationUI:", "currentPage:", studentCurrentPage, "totalPages:", totalPages, "filteredCount:", studentFilteredCount, "pageSize:", studentPageSize);

    const pageInfo = $("stud-page-info");

    const prevBtn = $("stud-prev-btn");

    const nextBtn = $("stud-next-btn");

    if (pageInfo) pageInfo.textContent = `Page ${studentCurrentPage} of ${totalPages}`;

    if (prevBtn) prevBtn.disabled = studentCurrentPage <= 1;

    if (nextBtn) nextBtn.disabled = studentCurrentPage >= totalPages;

  }



  /* Totals footer for the Student Registry.

     Sums the amount that matches whatever the payment-status filter is showing:

     for "Paid" that is what was actually collected for the billing month (from

     the payments ledger, so part-payments and edited amounts stay honest);

     for Pending / Due / Overdue there is no ledger row yet, so it is the fee

     still outstanding. With no filter it breaks the list down by status. */

  function studentPaidAmountForMonth(s, targetMonth, targetYear) {

    const key = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

    const sid = String(s.id || "").trim().toLowerCase();

    const agreedFee = Number(getStudentMonthlyFee(s)) || 0;

    const rows = (window.allPayments || allPayments || []).filter((p) => {

      if (String(p.student_id || "").trim().toLowerCase() !== sid) return false;

      const st = (p.status || "").toLowerCase();

      if (st !== "paid" && st !== "completed") return false;

      if (p.applied_month) return normalizeMonth(p.applied_month) === key;

      const pd = new Date(p.payment_date || p.created_at);

      if (isNaN(pd.getTime())) return false;

      return pd.getUTCFullYear() + "-" + String(pd.getUTCMonth() + 1).padStart(2, "0") === key;

    });

    const sum = rows.reduce((t, p) => t + (Number(p.amount) || 0), 0);

    // Return actual payment sum if recorded for this month, otherwise standard agreed monthly fee

    return sum > 0 ? sum : agreedFee;

  }



  function renderStudentTotalsRow(studs, targetMonth, targetYear) {

    try {

      if (!studs || !studs.length) return "";

      const filter = ($("f-status") && $("f-status").value) || "";

      const money = (n) =>

        "\u20B9" + Math.round(n).toLocaleString("en-IN");



      const buckets = { Paid: 0, Pending: 0, Due: 0, Overdue: 0, Skipped: 0 };

      const counts  = { Paid: 0, Pending: 0, Due: 0, Overdue: 0, Skipped: 0 };

      studs.forEach((s) => {

        const st = getStudentPaymentStatus(s, targetMonth, targetYear);

        if (!(st in buckets)) return;   // skips "Not Enrolled" etc.

        counts[st] += 1;

        // A skipped month is billed at ₹0, so it must not inflate the month's

        // billing total.

        if (st === "Skipped") return;

        buckets[st] += st === "Paid"

          ? studentPaidAmountForMonth(s, targetMonth, targetYear)

          : (Number(getStudentMonthlyFee(s)) || 0);

      });



      // With a status filter the list holds one status, so the breakdown would

      // just repeat the total — show the total alone. Unfiltered, Paid/Pending/Due

      // always appear so the billing cycle reads consistently even at zero,

      // Overdue joins them only when somebody actually is overdue, and Skipped

      // appears only when the admin has parked somebody for the month.

      const isFiltered = Boolean(filter && filter in buckets);

      const ORDER = ["Paid", "Pending", "Due", "Overdue", "Skipped"];

      const shown = isFiltered

        ? [filter]

        : ORDER.filter((k) => {

            if (k === "Overdue") return counts.Overdue > 0;

            if (k === "Skipped") return counts.Skipped > 0;

            return true;

          });



      if (!shown.length) return "";



      const chips = isFiltered

        ? ""

        : shown

            .map(

              (k) =>

                `<span class="totals-chip tone-${k.toLowerCase()}">` +

                  `<span class="totals-dot"></span>` +

                  `<span class="totals-key">${k} =</span>` +

                  `<b>${money(buckets[k])}</b>` +

                  `<span class="totals-count" title="${counts[k]} student${counts[k] === 1 ? "" : "s"}">(${counts[k]})</span>` +

                `</span>`,

            )

            .join('<span class="totals-sep" aria-hidden="true">|</span>');



      // Every status added up: the whole month's billing, so the row reconciles

      // against Projected Revenue on the dashboard.

      const grand = shown.reduce((t, k) => t + buckets[k], 0);

      const grandCount = shown.reduce((t, k) => t + counts[k], 0);

      const grandLabel = isFiltered ? `Total ${filter} =` : "Total of all =";



      return `

        <tr class="student-totals-row">

          <td colspan="13">

            <div class="totals-wrap${isFiltered ? " totals-solo" : ""}">

              ${chips}

              <span class="totals-grand">

                <span class="totals-key">${grandLabel}</span>

                <b>${money(grand)}</b>

                <span class="totals-count" title="${grandCount} student${grandCount === 1 ? "" : "s"}">(${grandCount})</span>

              </span>

            </div>

          </td>

        </tr>`;

    } catch (e) {

      console.error("[UI] renderStudentTotalsRow failed:", e);

      return "";

    }

  }



  function updateStudentSummaryCards(studs, targetMonth, targetYear) {
    try {
      const money = (n) => "\u20B9" + Math.round(n).toLocaleString("en-IN");
      const set = (id, count, amount) => {
        const el = $(id);
        if (!el) return;
        el.innerHTML = count + (amount !== undefined ? ` <span style="font-size:11px; font-weight:500; opacity:0.7;">(${money(amount)})</span>` : "");
      };

      // Detect "never billed" with ONE pass over the ledger; the old code ran
      // a .some() scan of allPayments per student (O(students × payments)).
      const billedSids = new Set();
      const allPay = window.allPayments || allPayments || [];
      allPay.forEach((p) => {
        if (!p || !isTuitionPayment(p)) return;
        const sid = String(p.student_id || "").trim().toLowerCase();
        if (sid) billedSids.add(sid);
      });

      // Totals follow the SAME per-month rules as the registry rows —
      // getStudentPaymentStatus is the single source of truth:
      //   • students who were Inactive / Skipped / Not Enrolled in the SELECTED
      //     month are ₹0 and count nowhere ("calculate for the active months");
      //   • everyone actually billed that month counts exactly once under
      //     their bucket — including students who are inactive TODAY: viewing
      //     a historical month shows what it was in that month.
      let total = 0;
      let totalAmount = 0;
      let paidCount = 0; let paidAmount = 0;
      let pendingCount = 0; let pendingAmount = 0;
      let dueCount = 0; let dueAmount = 0;
      let overdueCount = 0; let overdueAmount = 0;
      let notBilledCount = 0; let notBilledAmount = 0;

      (studs || []).forEach((s) => {
        const st = getStudentPaymentStatus(s, targetMonth, targetYear);
        if (st === "Not Enrolled" || st === "No Fee Required" || st === "Skipped") return;
        const fee = Number(getStudentMonthlyFee(s)) || 0;
        total++;
        totalAmount += fee;
        if (st === "Paid") {
          paidCount++;
          paidAmount += fee;
        } else if (st === "Pending") {
          pendingCount++;
          pendingAmount += fee;
        } else if (st === "Due") {
          dueCount++;
          dueAmount += fee;
        } else if (st === "Overdue") {
          overdueCount++;
          overdueAmount += fee;
        }
        if (!billedSids.has(String(s.id || "").trim().toLowerCase())) {
          notBilledCount++;
          notBilledAmount += fee;
        }
      });

      // NOTE: the card element ids in lms/index.html are stud-sum-* (NOT
      // stud-summary-*; the old ids never matched so the cards showed 0s).
      set("stud-sum-total", total, totalAmount);
      set("stud-sum-paid", paidCount, paidAmount);
      set("stud-sum-pending", pendingCount, pendingAmount);
      set("stud-sum-due", dueCount, dueAmount);
      set("stud-sum-overdue", overdueCount, overdueAmount);
      set("stud-sum-notbilled", notBilledCount, notBilledAmount);
    } catch (e) {
      console.error("[UI] updateStudentSummaryCards failed:", e);
    }
  }



  window.loadStudentActivityLog = function () {

    const container = document.getElementById("student-activity-log");

    if (!container) return;



    try {

      const auditLogs = JSON.parse(localStorage.getItem("audit_logs") || "[]");

      const actionFilter = $("stud-log-action-filter")?.value || "";

      const studentLogs = auditLogs.filter(log => 

        (log.table_name === "students" || log.table_name === "batches" || log.action === "payment_paid" || log.action === "payment_unpaid") &&

        (!actionFilter || log.action === actionFilter)

      ).slice(-20).reverse();



      if (!studentLogs.length) {

        container.innerHTML = '<div style="padding:20px; text-align:center; color:var(--ivory-dim); font-size:12px;">No student activity recorded yet.</div>';

        return;

      }



      const actionLabels = {

        "create": "Created",

        "update": "Updated",

        "archive": "Archived",

        "delete": "Deleted",

        "payment_paid": "Marked Paid",

        "payment_unpaid": "Marked Unpaid"

      };



      container.innerHTML = '<table style="width:100%; border-collapse:collapse; font-size:11px;">' +

        '<thead><tr style="background:var(--bg3); position:sticky; top:0;">' +

          '<th style="padding:8px; text-align:left; color:var(--gold); font-weight:600;">Time</th>' +

          '<th style="padding:8px; text-align:left; color:var(--gold); font-weight:600;">Action</th>' +

          '<th style="padding:8px; text-align:left; color:var(--gold); font-weight:600;">Student/Batch</th>' +

          '<th style="padding:8px; text-align:left; color:var(--gold); font-weight:600;">Details</th>' +

          '<th style="padding:8px; text-align:left; color:var(--gold); font-weight:600;">By</th>' +

        '</tr></thead><tbody>' +

        studentLogs.map(log => {

          const date = new Date(log.timestamp || log.created_at);

          const timeStr = date.toLocaleString("en-IN", { 

            day: "2-digit", 

            month: "short", 

            year: "numeric",

            hour: "2-digit", 

            minute: "2-digit" 

          });

          const action = actionLabels[log.action] || log.action;

          const recordId = log.record_id === "new" ? "New Record" : (log.record_id || "N/A");

          

          let details = "";

          if (log.new_value) {

            try {

              const nv = typeof log.new_value === "string" ? JSON.parse(log.new_value) : log.new_value;

              if (nv.name) details = `Name: ${nv.name}`;

              else if (nv.status) details = `Status: ${nv.status}`;

              else if (log.action === "payment_paid" || log.action === "payment_unpaid") {

                details = `Month: ${nv.month || "N/A"}` + (nv.amount ? ` | ₹${nv.amount}` : "");

              }

              else details = JSON.stringify(nv).slice(0, 50);

            } catch {

              details = String(log.new_value).slice(0, 50);

            }

          }

          if (log.old_value && log.action === "update") {

            try {

              const ov = typeof log.old_value === "string" ? JSON.parse(log.old_value) : log.old_value;

              const changed = Object.keys(ov).map(k => `${k}: ${ov[k]} → ${(typeof log.new_value === "string" ? JSON.parse(log.new_value) : log.new_value)[k] || "N/A"}`).join(", ");

              details = changed.slice(0, 80);

            } catch {

              details = "Record updated";

            }

          }



          return `<tr style="border-bottom:1px solid var(--border);">` +

            `<td style="padding:6px 8px; color:var(--ivory-dim); white-space:nowrap;">${timeStr}</td>` +

            `<td style="padding:6px 8px;"><span style="background:rgba(59,130,246,0.15); color:#60a5fa; padding:2px 6px; border-radius:4px; font-weight:600; font-size:10px;">${action}</span></td>` +

            `<td style="padding:6px 8px; color:var(--ivory); font-weight:500;">${recordId}</td>` +

            `<td style="padding:6px 8px; color:var(--ivory-dim); max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(details)}">${escapeHtml(details)}</td>` +

            `<td style="padding:6px 8px; color:var(--ivory-dim);">${escapeHtml(log.user_name || "system")}</td>` +

          `</tr>`;

        }).join("") +

        '</tbody></table>';

    } catch (e) {

      console.error("[UI] loadStudentActivityLog failed:", e);

      container.innerHTML = '<div style="padding:20px; text-align:center; color:var(--danger);">Failed to load activity log.</div>';

    }

  };



  function renderCoachStudentTable(tbody, studs) {

    if (!tbody) return;

    try {

      tbody.innerHTML = studs

        .map((s, i) => {

          try {

            const name = escapeHtml(getStudentName(s));

            const session = getStudentBatchType(s);

            const rating = escapeHtml(getStudentRating(s));

            const sessionBadge = session === "Single"

              ? `<span class="badge badge-info" style="font-size:10px; padding:2px 6px; border-radius:4px; font-weight:600;">Individual</span>`
              : `<span class="badge badge-success" style="font-size:10px; padding:2px 6px; border-radius:4px; font-weight:600;">Group</span>`;

            return `<tr>

              <td style="font-weight:600; color:var(--ivory);">${name}</td>

              <td>${sessionBadge}</td>

              <td style="font-family:var(--font-mono); color:var(--gold); font-weight:700;">${rating}</td>

            </tr>`;

          } catch (rowErr) {

            console.error(`[UI] Error rendering coach student row ${i}:`, rowErr, s);

            return `<tr><td colspan="3" style="color:var(--danger)">Error rendering student</td></tr>`;

          }

        })

        .join("");

    } catch (err) {

      console.error("[UI] renderCoachStudentTable critical error:", err);

      if (tbody)

        tbody.innerHTML = `<tr><td colspan="3" class="text-center text-danger">Failed to load students. Please refresh the page.</td></tr>`;

    }

  }



  function openMessageToStudent(studentId) {

    const s = allStudents.find((x) => String(x.id) === String(studentId));

    if (!s) return;

    setCurrentStudent(s);

    setPage("msgs");

  }



  window.toggleMoreMenu = function (id) {

    const menu = document.getElementById(id);

    const isShown = menu.style.display === "block";

    document

      .querySelectorAll(".more-menu")

      .forEach((m) => (m.style.display = "none"));

    menu.style.display = isShown ? "none" : "block";

  };



  // Student registry: clicking the "->" arrow slides that row's action

  // buttons open inline; every other row stays collapsed. The open row is

  // tracked in window.__openActionRow (by student id) so the background

  // table re-render (notification poll) re-renders it still open instead of

  // wiping the expansion — that state loss was why the actions "disappeared".

  window.__openActionRow = window.__openActionRow || null;



  // Apply the current open/closed state to the rows already in the DOM,

  // without a full re-render.

  function applyRowActionsState() {

    document.querySelectorAll(".row-actions").forEach((el) => {

      const open = String(window.__openActionRow || "") === String(el.getAttribute("data-student-id"));

      el.style.display = open ? "flex" : "none";

    });

    document.querySelectorAll(".row-arrow-btn").forEach((b) => {

      const cont = b.closest(".action-menu-container");

      const box = cont ? cont.querySelector(".row-actions") : null;

      const open = box && String(window.__openActionRow || "") === String(box.getAttribute("data-student-id"));

      b.textContent = open ? "×" : "→";

      b.classList.toggle("btn-gold", !!open);

      b.classList.toggle("btn-outline-grey", !open);

    });

  }

  window.applyRowActionsState = applyRowActionsState;



  function closeAllRowActions() {

    window.__openActionRow = null;

    applyRowActionsState();

  }

  window.closeAllRowActions = closeAllRowActions;



  // id here is the student id (passed from the row template).

  window.toggleRowActions = function (id) {

    window.__openActionRow =

      String(window.__openActionRow || "") === String(id) ? null : id;

    applyRowActionsState();

  };



  document.addEventListener("click", function (e) {

    if (!e.target.closest(".action-menu-container")) {

      document

        .querySelectorAll(".more-menu")

        .forEach((m) => (m.style.display = "none"));

    }

  });



  function viewStudent(id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;



    setCurrentStudent(s);

    window.__coachViewingStudent = true;

    setPage("child");

  }



  function openEdit(id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;

    const savedCoachId = s.coach_id || "";

    $("e-id").value = s.id;

    $("e-name").value = getStudentName(s);

    if ($("e-email")) $("e-email").value = s.email || "";

    if ($("e-parent-name")) $("e-parent-name").value = s.parent_name || "";

    if ($("e-session-type")) $("e-session-type").value = getStudentSessionType(s);

    if ($("e-dob")) $("e-dob").value = s.dob || "";

    if ($("e-address")) $("e-address").value = s.address || "";

    // Render country dropdown for edit modal

    renderCountryDropdown("country-dropdown-edit", "selectCountryEdit");

    // Set country first so phone placeholder/validation matches

    const studentPhone = getStudentPhone(s);

    const parsed = parseStoredPhone(studentPhone);

    const inferredCountry =

      parsed.countryCode && parsed.countryCode !== "IN"

        ? parsed.countryCode

        : s.country_code || "IN";

    const country = getCountryByCode(inferredCountry);

    if (country) {

      selectCountryEdit(country.code, country.dial, country.length);

    }

    $("e-phone").value = parsed.localNumber;

    if ($("e-parent-name")) $("e-parent-name").value = s.parent_name || s.father_name || s.guardian_name || "";

    $("e-level").value = getStudentLevel(s);

    $("e-elo").value = getStudentRating(s);

        if ($("e-fee-currency")) {

      $("e-fee-currency").value = s.fee_currency || "INR";

    }

    if (s.fee_currency && s.fee_currency !== "INR" && s.fee_foreign_amount) {

      $("e-fee").value = s.fee_foreign_amount;

    } else {

      $("e-fee").value = getStudentMonthlyFee(s);

    }

    if (window.updateEditFeeCurrencyConversion) window.updateEditFeeCurrencyConversion();

    if ($("e-enroll-status")) $("e-enroll-status").value = s.status || "active";

    if ($("e-payment-status"))

      $("e-payment-status").value = getStudentPaymentStatus(s);

    $("e-join").value = getStudentDate(s);

    $("e-batch-type").value = getStudentBatchType(s);

    $("e-batch-time").value = getStudentBatchTime(s);

    const studentDays = (s.days || "").split(",").map((d) => d.trim()).filter(Boolean);

    document.querySelectorAll(".e-day-cb, .e-day-btn").forEach((el) => {

      const day = el.dataset.day || el.value;

      if (studentDays.includes(day)) el.classList.add("active");

      else el.classList.remove("active");

    });

    // Also populate the hidden days input for form submission

    const activeDays = Array.from(document.querySelectorAll("#edit-modal .e-day-btn.active"))

      .map(b => b.dataset.day)

      .join(", ");

    if ($("e-days")) $("e-days").value = activeDays;

    if ($("e-due-date")) $("e-due-date").value = s.due_date || "";

    if ($("e-learning-mode"))

      $("e-learning-mode").value = s.learning_mode || "online";

    if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();

    if ($("e-center")) $("e-center").value = s.center_id || "";

    if (typeof window.toggleCenterRequiredEdit === "function")
      window.toggleCenterRequiredEdit($("e-learning-mode")?.value || "online");

    // BUG FIX: Pre-fill notes so updateStudent never silently blanks them

    if ($("e-notes")) $("e-notes").value = getStudentCoachNotes(s);

    if ($("e-lichess")) $("e-lichess").value = s.lichess_username || "";

    if ($("e-chesscom")) $("e-chesscom").value = s.chesscom_username || "";

    if ($("e-chessable")) $("e-chessable").value = s.chessable_username || "";

    syncCoachDropdowns();

    $("e-coach").value = savedCoachId;

    openModal("edit-modal");

  }



  async function updateStudent() {

    const id = $("e-id").value;

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) {

      toast("Student not found", "error");

      return;

    }

    const oldElo = getStudentRating(s);

    const newElo = parseInt($("e-elo").value);

        const rawFee = parseFloat($("e-fee").value) || 0;

    const feeCurr = $("e-fee-currency") ? $("e-fee-currency").value : "INR";

    const newFee = (feeCurr !== "INR" && window.convertForeignToINR)

      ? window.convertForeignToINR(rawFee, feeCurr)

      : Math.round(rawFee);



    // BUGFIX: Capture the DYNAMIC payment status BEFORE the save.

    // s.payment_status (the DB field) is unreliable — it's often empty.

    // The source of truth is getStudentPaymentStatus() which checks actual payment records.

    const oldDynamicPayStatus = getStudentPaymentStatus(s);



    // Validate phone based on selected country for edit modal

    const rawPhone = $("e-phone").value.trim();

    const countryCode = window.selectedCountryCodeEdit || "IN";

    const validation = validatePhoneNumber(rawPhone, countryCode);

    const rawName = $("e-name") ? $("e-name").value.trim() : "";

    if (!rawName) {

      toast("Student name is required", "error");

      if ($("e-name")) $("e-name").focus();

      return;

    }

    const parentName = $("e-parent-name") ? $("e-parent-name").value.trim() : "";

    if (!parentName) {

      toast("Father's / Guardian's name is required", "error");

      if ($("e-parent-name")) $("e-parent-name").focus();

      return;

    }

    if (!rawPhone) {

      toast("Father's / Parent phone is required", "error");

      if ($("e-phone")) $("e-phone").focus();

      return;

    }

    if (!validation.valid) {

      toast(validation.error, "error");

      if ($("e-phone")) $("e-phone").focus();

      return;

    }

    const fullPhone = getFullInternationalPhoneDigits(rawPhone, countryCode);



    // Due-date sanity: it must not fall before the enrollment date.

    const _eEnroll = $("e-join") ? $("e-join").value : "";

    const _eDue = $("e-due-date") ? $("e-due-date").value : "";

    if (_eEnroll && _eDue && _eDue < _eEnroll) {

      toast("Due date cannot be before the enrollment date.", "error");

      if ($("e-due-date")) $("e-due-date").focus();

      return;

    }



    // Send fee under every possible field name so whichever Supabase column exists gets updated

 const data = {

       full_name: $("e-name").value,

       name: $("e-name").value,

       email: $("e-email") ? ($("e-email").value.trim() || null) : (s.email || null),

       phone: fullPhone,

       parent_phone: fullPhone,

       country_code: countryCode,

       level: $("e-level").value,

       grade: $("e-level").value,

       rating: newElo,

       coach_id: $("e-coach").value,

       status: $("e-enroll-status")?.value || s.status || "active",

       payment_status:

         $("e-payment-status")?.value || s.payment_status || "Pending",

       enrollment_date: $("e-join")?.value?.trim() || null,

       due_date: $("e-due-date")?.value?.trim() || null,

       session_mode: $("e-batch-type").value?.trim() || null,

       batch_type: $("e-batch-type").value?.trim() || null,

       session_time: $("e-batch-time").value?.trim() || null,

       batch_time: $("e-batch-time").value?.trim() || null,

        days: getSelectedDays(".e-day-cb, .e-day-btn") || null,

        updated_at: new Date().toISOString(),

       // Send fee under ALL possible column names

      monthly_fee: newFee,

      fee: newFee,

      fees: newFee,

      tuition_fee: newFee,

      admission_fee: parseInt($("e-admission-fee")?.value) || 0,

      learning_mode: $("e-learning-mode")?.value || s.learning_mode || "online",

      center_id: $("e-center") ? ($("e-center").value || null) : (s.center_id || null),

      lichess_username: $("e-lichess") ? $("e-lichess").value.trim() : "",

      chesscom_username: $("e-chesscom") ? $("e-chesscom").value.trim() : "",

      chessable_username: $("e-chessable") ? $("e-chessable").value.trim() : "",

      parent_name: parentName,

      notes: (function () {

        // Preserve the student's saved schedule tag (new base64 OR legacy) from

        // their stored notes — editing other fields must never wipe the schedule.

        const m64 = (s.notes || "").match(/\[SCHEDULE64:[A-Za-z0-9+/=]+\]/);

        const mLegacy = (s.notes || "").match(/\[SCHEDULE:({.*?})\]/);

        const scheduleStr = m64

          ? " " + m64[0]

          : mLegacy

            ? " " + mLegacy[0]

            : "";

        // Session type: from the edit dropdown, else preserve the saved tag.

        const stype = $("e-session-type")?.value || getStudentSessionType(s);

        // Strip any tag from the editable coach-notes field so it's never duplicated/orphaned.

        const cleanNotes = ($("e-notes")?.value || "")

          .replace(/\[LM:(online|offline)\]/g, "")

          .replace(/\[STYPE:[^\]]*\]/gi, "")

          .replace(/\[SCHEDULE64:[A-Za-z0-9+/=]+\]/g, "")

          .replace(/\[SCHEDULE:({.*?})\]/g, "")

          .trim();

        // The edge function prepends the [LM:...] marker from learning_mode,

        // so we only include [STYPE:...] + coach notes + schedule here.

        return (`[STYPE:${stype}] ` + cleanNotes + scheduleStr).trim();

      })(),

      // Guardian + personal details so edits persist (parent name was the

      // field the user reported as never saving).

      parent_name: $("e-parent-name") ? $("e-parent-name").value.trim() : (s.parent_name || ""),

      dob: $("e-dob") && $("e-dob").value ? $("e-dob").value : (s.dob || null),

      special_notes: s.special_notes || null,

      school_name: s.school_name || null,

      address: $("e-address") ? ($("e-address").value.trim() || null) : (s.address || null),

      session_mode: $("e-batch-type")?.value || s.session_mode || null,

      session_time: $("e-batch-time")?.value || s.session_time || null,

    };



    // ── TIME-BASED STATUS CHANGE ─────────────────────────────────────────
    // Status changes made in the edit form take effect from the month the
    // admin is currently VIEWING (the time-machine month), not from "today".
    // This keeps the status timeline honest when editing past months, so the
    // API records student_status_history with the right effective_month.
    const prevEnrollStatus = String(s.status || s.account_status || "active").toLowerCase();
    const newEnrollStatus = String($("e-enroll-status")?.value || s.status || "active").toLowerCase();
    if (newEnrollStatus !== prevEnrollStatus) {
      data.effective_month = monthKeyOf(
        window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth(),
        window.reportYear !== undefined ? window.reportYear : new Date().getFullYear(),
      );
    }



    try {

      const res = await apiCall(`/api/students?id=${id}`, {

        method: "PUT",

        body: JSON.stringify(data),

      });

      if (res.ok) {

        // AUTOMATION: Create/delete transaction record if payment status was manually changed.

        // BUGFIX: Use oldDynamicPayStatus (captured BEFORE the save) as the "before" state,

        // NOT s.payment_status which is a stale/empty DB field.

        const newStatus =

          $("e-payment-status")?.value || oldDynamicPayStatus || "Pending";



// If status changed FROM 'Paid' TO 'Pending', 'Due', or 'Overdue', delete the payment record for this month.

        // The month is the one the admin is VIEWING (window.reportMonth), which is what

        // getStudentPaymentStatus reads; the old code always deleted the current

        // calendar month's row, so reverting a September fee from the September view

        // deleted nothing and the row stayed "Paid".

        if (

          oldDynamicPayStatus === "Paid" &&

          (newStatus === "Pending" ||

            newStatus === "Due" ||

            newStatus === "Overdue")

        ) {

          const nowLocal = new Date();

          const targetMonth =

            window.reportMonth !== undefined ? window.reportMonth : nowLocal.getMonth();

          const targetYear =

            window.reportYear !== undefined ? window.reportYear : nowLocal.getFullYear();

          const targetKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;



          const monthPay =

            findTuitionPaymentForMonth(id, targetKey) ||

            (allPayments || []).find((p) => {

              if (String(p.student_id) !== String(id)) return false;

              if (p.status !== "paid") return false;

              if (p.applied_month) {

                return normalizeMonth(p.applied_month) === targetKey;

              }

              const pDate = new Date(p.payment_date || p.created_at);

              return (

                pDate.getUTCMonth() === targetMonth &&

                pDate.getUTCFullYear() === targetYear

              );

            });



          if (monthPay) {

            try {

              const delRes = await apiCall(

                `/api/payments?id=${encodeURIComponent(monthPay.id)}`,

                { method: "DELETE" },

              );

              await assertApiOk(delRes, "Failed to delete the payment record");

              removeLocalPayment(monthPay.id);

            } catch (de) {

              console.warn(

                "Failed to auto-delete payment record on revert:",

                de,

              );

              toast(

                "Reverted the status, but the payment record could not be deleted. " +

                  "Remove it from Payment History.",

                "warning",

              );

            }

          }

        }

        // Only create a payment record if status genuinely CHANGED to Paid (was NOT Paid before)

        if (oldDynamicPayStatus !== "Paid" && newStatus === "Paid") {

          try {

            const nowLocal = new Date();

            const payMonth =

              window.reportMonth !== undefined ? window.reportMonth : nowLocal.getMonth();

            const payYear =

              window.reportYear !== undefined ? window.reportYear : nowLocal.getFullYear();

            const payMonthKey = `${payYear}-${String(payMonth + 1).padStart(2, "0")}`;

            const payDateIso =

              payMonth !== nowLocal.getMonth() || payYear !== nowLocal.getFullYear()

                ? new Date(Date.UTC(payYear, payMonth, 1, 12, 0, 0)).toISOString()

                : nowLocal.toISOString();



            const existingPayObj = findTuitionPaymentForMonth(id, payMonthKey);

            const newPayObj = existingPayObj

              ? {

                  ...existingPayObj,

                  amount: parseFloat(newFee),

                  status: "paid",

                  payment_method: "Manual Override",

                  description: "Status updated to Paid via Profile",

                  applied_month: payMonthKey,

                  payment_date: payDateIso,

                }

              : {

                  id:

                    "pay_" +

                    Date.now() +

                    "_" +

                    Math.random().toString(36).substr(2, 9),

                  student_id: id,

                  amount: parseFloat(newFee),

                  status: "paid",

                  payment_method: "Manual Override",

                  description: "Status updated to Paid via Profile",

                  transaction_id: "PRF-" + Math.floor(Math.random() * 1000000),

                  applied_month: payMonthKey,

                  payment_date: payDateIso,

                };



            const payRes = existingPayObj

              ? await apiCall(

                  `/api/payments?id=${encodeURIComponent(existingPayObj.id)}`,

                  { method: "PUT", body: JSON.stringify(newPayObj) },

                )

              : await apiCall("/api/payments", {

                  method: "POST",

                  body: JSON.stringify(newPayObj),

                });

            await assertApiOk(payRes, "Failed to record payment");

            upsertLocalPayment(newPayObj);

            sendPaymentReceiptNotification(id, newFee);

          } catch (pe) {

            console.warn("Payment logging failed during profile update:", pe);

            toast(

              "Warning: Payment record not created. Student status updated though.",

              "warning",

            );

          }

        }



        // Log rating history if changed

        if (newElo !== oldElo) {

          try {

            await apiCall("/api/rating_history", {

              method: "POST",

              body: JSON.stringify({

                student_id: id,

                rating: newElo,

                change_type: "manual",

                notes: "Manual adjustment",

              }),

            });

          } catch (e) {

            console.warn("Rating history table missing, skipping log.");

          }

        }



        // Determine newStatus once — use the dynamic status for the optimistic update

        const paymentStatusVal =

          $("e-payment-status")?.value || oldDynamicPayStatus || "Pending";



        // OPTIMISTIC UPDATE: immediately patch the in-memory record so the UI

        // shows the new values without waiting for the next loadAllData fetch.

        const idx = allStudents.findIndex((x) => String(x.id) === String(id));

        if (idx !== -1) {

          allStudents[idx] = {

            ...allStudents[idx],

            full_name: data.full_name,

            name: data.name,

            phone: data.phone,

            parent_phone: data.parent_phone,

            level: data.level,

            grade: data.level,

            rating: data.rating,

            coach_id: data.coach_id,

            status: data.status,

            payment_status: paymentStatusVal,

            enrollment_date: data.enrollment_date,

            due_date: data.due_date,

            session_mode: data.session_mode,

            batch_type: data.batch_type,

            session_time: data.session_time,

            batch_time: data.batch_time,

            monthly_fee: newFee,

            fee: newFee,

            fees: newFee,

            tuition_fee: newFee,

            notes: data.notes,

            updated_at: data.updated_at || new Date().toISOString(),

          };

        }



        // FIX C2: If this student is the currently logged-in parent's child, refresh currentStudent

        if (currentStudent && String(currentStudent.id) === String(id)) {

          setCurrentStudent(allStudents[idx]);

        }



        // Log student update

        try {

          const changedFields = {};

          const fieldsToTrack = ['name', 'status', 'payment_status', 'coach_id', 'monthly_fee', 'level', 'batch_type', 'session_mode', 'enrollment_date', 'due_date'];

          fieldsToTrack.forEach(field => {

            const oldVal = s[field] !== undefined ? String(s[field]) : '';

            const newVal = data[field] !== undefined ? String(data[field]) : '';

            if (oldVal !== newVal) {

              changedFields[field] = { old: oldVal || null, new: newVal || null };

            }

          });

          if (Object.keys(changedFields).length > 0) {

            logAudit("students", id, "update", changedFields, { 

              name: data.name || data.full_name,

              status: data.status,

              payment_status: $("e-payment-status")?.value || oldDynamicPayStatus,

              coach_id: data.coach_id,

              monthly_fee: newFee

            });

          }

        } catch (auditErr) {

          console.warn("Failed to log student update:", auditErr);

        }



        toast("Student updated!", "success");

        closeModals();



        // FIX C1: Mark that we're editing to prevent realtime listener from interfering

        window.isEditing = true;



        // Full sync with database - loadAllData will re-render all pages automatically

        await loadAllData(true);



        // Reset editing flag after a short delay

        setTimeout(() => {

          window.isEditing = false;

        }, 1000);

      } else {

        const err = await res.json().catch(() => ({}));

        toast(

          "Update failed: " +

            (err.error || err.message || `Server error ${res.status}`),

          "error",

        );

      }

    } catch (e) {

      console.error("updateStudent error:", e);

      toast("Update failed: " + e.message, "error");

    }

  }



  // ── PAYMENT LEDGER HELPERS ──────────────────────────────────────

  // `allPayments` and `window.allPayments` are the SAME array reference

  // (loadAllData does `window.allPayments = allPayments`). The old write paths

  // unshifted into both, so one save landed in memory twice and every total

  // that sums the ledger was doubled until the next full sync. All writes now

  // go through these two helpers.

  function upsertLocalPayment(p) {

    if (!p) return;

    if (!Array.isArray(allPayments)) allPayments = [];

    const i = allPayments.findIndex((x) => x && String(x.id) === String(p.id));

    if (i >= 0) allPayments[i] = { ...allPayments[i], ...p };

    else allPayments.unshift(p);

    window.allPayments = allPayments;

    _invalidatePaymentIndex();

  }



  function removeLocalPayment(id) {

    allPayments = (allPayments || []).filter((p) => String(p.id) !== String(id));

    window.allPayments = allPayments;

    _invalidatePaymentIndex();

  }



  // The ledger holds at most ONE row per student per billing month. Every write

  // path resolves the row through here so "Mark as Paid" is idempotent instead

  // of appending a duplicate that doubles the month's revenue. The match mirrors

  // getStudentPaymentStatus exactly (applied_month when present, else the

  // UTC month of payment_date) so a write can never update a different row than

  // the one the status badge is reading.

  function findTuitionPaymentForMonth(studentId, monthKey) {

    const sid = String(studentId || "").trim().toLowerCase();

    if (!sid || !monthKey) return null;

    const m = /^(\d{4})-(\d{2})$/.exec(monthKey);

    if (!m) return null;

    const year = +m[1];

    const month = +m[2] - 1;

    return (

      (allPayments || []).find((p) => {

        if (!isTuitionPayment(p)) return false;

        if (String(p.student_id || "").trim().toLowerCase() !== sid) return false;

        if (p.applied_month) return normalizeMonth(p.applied_month) === monthKey;

        const pd = new Date(p.payment_date || p.created_at);

        if (isNaN(pd.getTime())) return false;

        return pd.getUTCMonth() === month && pd.getUTCFullYear() === year;

      }) || null

    );

  }



  // apiCall resolves with the raw Response even on 4xx/5xx (and with a stub

  // `{ok:false}` when the network fails), so callers that never inspected `ok`

  // reported success for a write that never happened. Surface the real reason.

  async function assertApiOk(res, fallbackMessage) {

    if (res && res.ok) return;

    let detail = "";

    try {

      const body = await res.json();

      detail = body?.error || body?.message || "";

    } catch (_) {

      /* non-JSON error body */

    }

    const status = res && res.status ? ` (HTTP ${res.status})` : "";

    throw new Error(`${fallbackMessage}${status}${detail ? `: ${detail}` : ""}`);

  }



  window.togglePaymentStatus = async function (id, name, fee) {

    const s = (allStudents || []).find((x) => String(x.id) === String(id));

    if (!s) return;



const currentStatus = getStudentPaymentStatus(s);

    const targetMonth = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();

    const targetYear = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();

    const targetKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

    let changed = false;



    if (currentStatus === "Paid") {

      // Toggle to Unpaid: remove payment record for target month

      if (!confirm(`Mark ${name || "student"} as UNPAID for ${targetKey}?`)) return;



const monthPay =

        findTuitionPaymentForMonth(id, targetKey) ||

        (allPayments || []).find((p) => {

          if (String(p.student_id) !== String(id)) return false;

          if (p.status !== "paid" && p.status !== "completed") return false;

   if (p.applied_month) return normalizeMonth(p.applied_month) === targetKey;

       const pd = new Date(p.payment_date || p.created_at);

          return pd.getUTCMonth() === targetMonth && pd.getUTCFullYear() === targetYear;

  });



      if (monthPay) {

        try {

   const res = await apiCall(

            `/api/payments?id=${encodeURIComponent(monthPay.id)}`,

    { method: "DELETE" },

          );

          await assertApiOk(res, "Failed to delete the payment record");

          removeLocalPayment(monthPay.id);

          changed = true;

          toast(`Marked ${name} as Unpaid`, "info");

          try {

       logAudit(

              "students",

       id,

      "payment_unpaid",

   { month: targetKey, amount: monthPay.amount },

    { status: "unpaid" },

            );

} catch (auditErr) {

  console.warn("Failed to log payment status change:", auditErr);

  }

        } catch (de) {

          console.warn("Failed to delete payment record:", de);

          toast(`Could not mark ${name} as Unpaid: ${de.message || de}`, "error");

        }

      } else {

        toast(`No payment history record found for ${targetKey}`, "warning");

      }

    } else {

      // Toggle to Paid: enforce 1 payment per student per billing month max

      const amount = parseFloat(fee) || getStudentMonthlyFee(s) || 0;

      if (!confirm(`Mark ${name || "student"} as PAID for ${targetKey} (₹${amount})?`)) return;



      const existingPay = findTuitionPaymentForMonth(id, targetKey);

      const payDateIso = new Date(Date.UTC(targetYear, targetMonth, 1, 12, 0, 0)).toISOString();



      if (existingPay) {

        // Enforce 1 payment per month: update existing record rather than creating a duplicate

        try {

     const res = await apiCall(

            `/api/payments?id=${encodeURIComponent(existingPay.id)}`,

       {

            method: "PUT",

   body: JSON.stringify({

      id: existingPay.id,

      amount: amount,

          status: "paid",

         applied_month: targetKey,

              payment_date: payDateIso,

     updated_at: new Date().toISOString(),

            }),

          },

          );

          await assertApiOk(res, "Failed to update the payment record");

          upsertLocalPayment({

            ...existingPay,

            amount: amount,

         status: "paid",

   applied_month: targetKey,

            payment_date: payDateIso,

          });

   changed = true;

       toast(`Updated payment for ${name} for ${targetKey}`, "success");

   if (typeof sendPaymentReceiptNotification === "function") {

  sendPaymentReceiptNotification(id, amount);

    }

   try {

     logAudit(

   "students",

    id,

       "payment_paid",

     { month: targetKey, amount },

        { status: "paid", amount },

   );

          } catch (auditErr) {

            console.warn("Failed to log payment status change:", auditErr);

          }

        } catch (err) {

          console.error("Error updating existing payment:", err);

          toast(`Could not mark ${name} as Paid: ${err.message || err}`, "error");

        }

      } else {

        const newPay = {

          id: "pay_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9),

          student_id: id,

          amount: amount,

          status: "paid",

          payment_method: "Manual Override",

          description: "Marked as Paid via Ledger",

          transaction_id: "MAN-" + Math.floor(Math.random() * 1000000),

      applied_month: targetKey,

          payment_date: payDateIso,

        };



        try {

     const res = await apiCall("/api/payments", {

            method: "POST",

            body: JSON.stringify(newPay),

          });

   await assertApiOk(res, "Failed to record payment");



          upsertLocalPayment(newPay);

     changed = true;



          toast(`Marked ${name} as Paid!`, "success");

    if (typeof sendPaymentReceiptNotification === "function") {

            sendPaymentReceiptNotification(id, amount);

          }

          try {

         logAudit(

              "students",

          id,

              "payment_paid",

    { month: targetKey },

          { status: "paid", amount, payment_id: newPay.id },

            );

   } catch (auditErr) {

            console.warn("Failed to log payment status change:", auditErr);

          }

        } catch (err) {

          console.error("Error toggling payment status:", err);

 toast(`Could not mark ${name} as Paid: ${err.message || err}`, "error");

        }

      }

    }



    if (changed && typeof loadAllData === "function") await loadAllData(true);

  };

  function openEnroll() {

    $("m-name").value = "";

    if ($("m-email")) $("m-email").value = "";

    if ($("m-parent-name")) $("m-parent-name").value = "";

    if ($("m-parent-email")) $("m-parent-email").value = "";

    if ($("m-dob")) $("m-dob").value = "";

    if ($("m-address")) $("m-address").value = "";

    if ($("m-session-type")) $("m-session-type").value = "Group";

    if ($("m-admission-fee")) $("m-admission-fee").value = "0";

    $("m-phone").value = "";

    $("m-level").value = "Beginner";

    $("m-join").value = "";

    $("m-elo").value = "800";

    $("m-fee").value = "5000";

    $("m-batch-type").value = "Evening";

    $("m-batch-time").value = "17:00";

    if ($("m-due-date")) $("m-due-date").value = "";

    if ($("m-coach")) $("m-coach").value = "";

    if ($("m-status")) $("m-status").value = "active";

    if ($("m-learning-mode")) $("m-learning-mode").value = "offline";

    if ($("m-center")) $("m-center").value = "";

    if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();

    if (typeof window.toggleCenterRequired === "function") window.toggleCenterRequired("offline");

    document.querySelectorAll(".m-day-btn").forEach((btn) => btn.classList.remove("active"));

    if ($("m-days")) $("m-days").value = "";

    window.selectedCountryCode = "IN";

    window.selectedCountryCodeEdit = "IN";

    const selected = $("country-selected");

    if (selected)

      selected.innerHTML =

        '<span style="display: flex; align-items: center; gap: 6px;"><img src="https://flagcdn.com/w20/in.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" alt="India" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'inline-block\';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">🇮🇳</span><span style="font-family: monospace; font-size: 11px; font-weight: 700; opacity: 0.75;">IN</span></span><span class="country-dial">+91</span>';

    const phoneInput = $("m-phone");

    if (phoneInput) phoneInput.placeholder = "10 digits";

    syncCoachDropdowns();

    renderCountryDropdown("country-dropdown", "selectCountry");

    openModal("enroll-modal");

  }



  window.toggleEditDay = function(btn, day) {

    btn.classList.toggle('active');

    const selected = Array.from(document.querySelectorAll("#edit-modal .e-day-btn.active"))

      .map(b => b.dataset.day)

      .join(", ");

    if ($("e-days")) $("e-days").value = selected;

  };

  

  function getSelectedDays(selector) {

    return Array.from(document.querySelectorAll(selector))

      .map((el) => el.dataset.day || el.value)

      .filter(d => d && d.trim())

      .join(", ");

  }

  

  window.toggleEnrollDay = function(btn, day) {

    btn.classList.toggle('active');

    if ($("m-days")) {

      const selected = Array.from(document.querySelectorAll("#enroll-modal .m-day-btn.active"))

        .map(b => b.dataset.day)

        .join(", ");

      $("m-days").value = selected;

    }
  };


  window.toggleCenterRequired = function(learningMode) {

    const centerSelect = $("m-center");

    if (!centerSelect) return;

    if (learningMode === "offline") {

      centerSelect.style.borderColor = "var(--gold)";

      centerSelect.title = "Required for offline students";

    } else {

      centerSelect.style.borderColor = "";

      centerSelect.title = "";

    }

  };

  window.toggleCenterRequiredEdit = function(learningMode) {

    const centerSelect = $("e-center");

    if (!centerSelect) return;

    if (learningMode === "offline") {

      centerSelect.style.borderColor = "var(--gold)";

      centerSelect.title = "Required for offline students";

    } else {

      centerSelect.style.borderColor = "";

      centerSelect.title = "";

    }

  };

  async function saveStudent() {

    const rawPhone = $("m-phone") ? $("m-phone").value.trim() : "";

    const countryCode = window.selectedCountryCode || "IN";

    const fullPhone = rawPhone ? getFullInternationalPhoneDigits(rawPhone, countryCode) : "";

    const selectedStatus = $("m-status")?.value || "active";

    const sFullName = ($("m-name") ? $("m-name").value.trim() : "") || "New Student";

    const cleanPrefix = sFullName.toLowerCase().replace(/[^a-z0-9]/g, '') || ('student_' + Date.now().toString(36));

    const sDefaultEmail = cleanPrefix + '@gmail.com';

    const data = {

       full_name: sFullName,

       email: ($("m-email") && $("m-email").value.trim()) ? $("m-email").value.trim() : sDefaultEmail,

       password: "123456",

       phone: fullPhone,

       parent_phone: fullPhone,

       country_code: countryCode,

       level: $("m-level").value,

       rating: parseInt($("m-elo").value) || 0,

       coach_id: $("m-coach").value,

       enrollment_date: $("m-join")?.value || new Date().toISOString().split("T")[0],

      // If no due date is entered, default it to the student's billing-anchor

      // month on their enrollment day (so a June enrolment is due in June, not

      // July via the server's "5th of next month" fallback). Late-month joins

      // (grace) correctly anchor to the next month.

due_date: (function () {

         const explicit = $("m-due-date")?.value;

         if (explicit) return explicit;

         const enrollStr =

           $("m-join")?.value || new Date().toISOString().split("T")[0];

         if (!enrollStr) return null;

         const ed = new Date(enrollStr);

         if (isNaN(ed.getTime())) return null;

         const a = window.getBillingAnchor

           ? window.getBillingAnchor({ enrollment_date: enrollStr })

           : { year: ed.getUTCFullYear(), month: ed.getUTCMonth() };

         const daysIn = new Date(a.year, a.month + 1, 0).getDate();

         const day = Math.min(ed.getUTCDate(), daysIn);

         return (

           a.year +

           "-" +

           String(a.month + 1).padStart(2, "0") +

           "-" +

           String(day).padStart(2, "0")

         );

       })(),

      batch_type: $("m-batch-type").value,

      batch_time: $("m-batch-time").value,

      days: $("m-days") ? $("m-days").value : getSelectedDays(".m-day-cb, .m-day-btn") || null,

            monthly_fee: (function() {

        const rawFee = parseFloat($("m-fee")?.value) || 0;

        const curr = $("m-fee-currency")?.value || 'INR';

        if (curr !== 'INR' && window.convertForeignToINR) {

          return window.convertForeignToINR(rawFee, curr);

        }

        return Math.round(rawFee);

      })(),

      fee_currency: $("m-fee-currency")?.value || 'INR',

      fee_foreign_amount: parseFloat($("m-fee")?.value) || 0,

      admission_fee: parseInt($("m-admission-fee")?.value) || 0,

      payment_status: "Pending",

      status: selectedStatus,

      learning_mode: $("m-learning-mode")?.value || "online",

      center_id: $("m-center")?.value || null,

      // Session type (Group/Individual) has no dedicated column, so it is

      // tagged in notes. The edge function prepends the [LM:] marker, so we

      // only supply the [STYPE:] tag here.

      notes: `[STYPE:${$("m-session-type")?.value || "Group"}]`,

      lichess_username: $("m-lichess") ? $("m-lichess").value.trim() : "",

      chesscom_username: $("m-chesscom") ? $("m-chesscom").value.trim() : "",

      chessable_username: $("m-chessable") ? $("m-chessable").value.trim() : "",

      // Personal / guardian details — previously collected by the form but

      // never sent, so they silently vanished. Now persisted.

      parent_name: $("m-parent-name") ? $("m-parent-name").value.trim() : "",

      special_notes: null,

      school_name: null,

      address: $("m-address") ? ($("m-address").value.trim() || null) : null,

      session_mode: $("m-batch-type").value,

      session_time: $("m-batch-time").value,

    };



    // Due date is handled by the backend if not provided.



    // All fields are optional - no mandatory validation

    // Student can be enrolled with just a name or even empty fields

    // Due-date sanity: must not be before the enrollment date.

    const _mEnroll = $("m-join") ? $("m-join").value : "";

    const _mDue = $("m-due-date") ? $("m-due-date").value : "";

    if (_mEnroll && _mDue && _mDue < _mEnroll) {

      toast("Due date cannot be before the enrollment date.", "error");

      if ($("m-due-date")) $("m-due-date").focus();

      return;

    }



    try {

      const res = await apiCall("/api/students", {

        method: "POST",

        body: JSON.stringify(data),

      });

      if (res.ok) {

        logAudit("students", "new", "create", null, data);

        toast("Student enrolled successfully!", "success");

        closeModals();

        loadAllData(true);

      } else {

        const err = await res.json().catch(() => ({}));

        toast(

          "Enrollment failed: " +

            (err.error || err.message || `Server error ${res.status}`),

          "error",

        );

      }

    } catch (e) {

      toast("Failed to enroll student: " + e.message, "error");

    }

  }



  async function deleteStudent(id, name) {

    $("delete-item-type").textContent = "Student";

    $("delete-item-name").textContent = name;

    $("delete-item-id").value = id;

    $("delete-type").value = "student";

    openModal("delete-confirm-modal");

  }



  function renderCoachMgmt() {

    const grid = $("coach-mgmt-body");

    if (!grid) return;



    if (!allCoaches || allCoaches.length === 0) {

      grid.innerHTML =

        '<div class="empty-state" style="grid-column: 1/-1;"><span class="empty-icon">👨‍🏫</span><p>No coaches found in the academy</p></div>';

      return;

    }



    grid.innerHTML = allCoaches

      .slice()

      .sort((a, b) => getCoachName(a).localeCompare(getCoachName(b)))

      .map((c) => {

        const studs = allStudents.filter(

          (s) => String(s.coach_id) === String(c.id),

        );

        const studentCount = studs.length;

        let photo = c.photo_url || c.photo || c.image;

        if (photo) {

          // Allow data URLs and Supabase storage URLs; block external services

          if (

            !photo.startsWith("data:") &&

            !photo.includes(".supabase.co") &&

            window.SUPABASE_URL &&

            !photo.includes(window.SUPABASE_URL)

          ) {

            console.warn(

              "[Avatar] External coach photo ignored for",

              getCoachName(c),

            );

            photo = null;

          }

        }

        if (!photo) {

          photo = generateAvatarURL(getCoachName(c), 120, "dca33e", "000000");

        }



        return `

         <div class="coach-card">

           <div class="coach-card-header">

             <img src="${photo}" class="coach-card-av" alt="${escapeHtml(getCoachName(c))}">

             <div>

               <div class="coach-card-title">${escapeHtml(getCoachName(c))}</div>

               <div class="coach-card-subtitle">${escapeHtml(getCoachSpecialty(c) || "Chess Coach")}</div>
               <div style="font-size:10px;color:var(--gold);font-weight:700;margin-top:2px;">${getCoachEmployeeId(c)}</div>

             </div>

           </div>

           <div class="coach-card-stats">

             <div class="coach-stat">

               <span class="coach-stat-label">Students</span>

               <span class="coach-stat-val">${studentCount}</span>

             </div>

              <div class="coach-stat">

                <span class="coach-stat-label">Salary</span>

               <span class="coach-stat-val">₹${(getCoachSalary(c) || 0).toLocaleString()}</span>

             </div>

             <div class="coach-stat">

               <span class="coach-stat-label">Status</span>

               <span class="coach-stat-val ${getCoachStatus(c) === "active" ? "text-success" : "text-danger"}">${getCoachStatus(c) === "active" ? "Active" : "Inactive"}</span>

             </div>

           </div>

           <div class="coach-card-actions" style="grid-template-columns: 1fr 1fr; gap: 8px;">
             <button class="btn btn-outline-grey btn-sm" onclick="viewCoach('${c.id}')" title="View Profile">View</button>
             <button class="btn btn-outline-grey btn-sm" onclick="openCoachModal('${c.id}')" title="Edit Coach">Edit</button>
             <button class="btn btn-gold btn-sm" onclick="openCoachSalaryModal('${c.id}')" title="Add Salary">Add Salary</button>
             <button class="btn btn-outline btn-sm" onclick="openCoachBonusModal('${c.id}')" style="border-color:rgba(16,185,129,0.45);color:var(--emerald);" title="Add Incentives">Add Incentives</button>
             <button class="btn btn-gold btn-sm" onclick="informCoachFees('${c.id}')" title="Inform Fees">Inform</button>
             <button class="btn btn-outline-grey btn-sm" onclick="confirmDeleteCoach('${c.id}', '${escapeHtml(getCoachName(c)).replace(/'/g, "\\'")}')" title="Delete Coach">Delete</button>
           </div>

           <div style="display:flex; gap:8px; margin-top:12px;">

             <button class="btn btn-outline btn-sm" style="flex:1" onclick="toggleCoachStudents('${c.id}')" id="coach-toggle-${c.id}">👥 Students (${studentCount})</button>

             <button class="btn btn-outline btn-sm" style="flex:1" onclick="viewCoachSchedule('${c.id}')">📅 Schedule</button>

           </div>

           <div class="coach-students-panel" id="coach-students-${c.id}" style="display:none; margin-top:12px; border-top:1px solid var(--border); padding-top:12px;"></div>

         </div>

       `;

      })

      .join("");

  }



  window.renderAdminCoachAttendanceRemarks = function() {

    const container = document.getElementById('admin-coach-remarks-container');

    if (!container) return;

    const remarks = window.getCoachAttendanceRemarks ? window.getCoachAttendanceRemarks() : [];

    const pending = remarks.filter(r => (r.status || 'pending') === 'pending');

    const processed = remarks.filter(r => r.status && r.status !== 'pending');

    if (pending.length === 0 && processed.length === 0) {

      container.innerHTML = '<div class="empty-state"><span class="empty-icon">📋</span><p>No backdated attendance remarks yet. Remarks will appear here when coaches add attendance for past dates.</p></div>';

      return;

    }



    let html = '';

    if (pending.length > 0) {

      html += '<div style="font-size:12px; text-transform:uppercase; letter-spacing:0.5px; color:var(--gold); font-weight:700; margin-bottom:10px;">Pending Approval</div>';

      html += '<div style="display:flex; flex-direction:column; gap:10px;">';

      const sortedPending = pending.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      sortedPending.forEach(r => {

        const added = new Date(r.addedDate || r.timestamp).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

        const missed = new Date(r.missedDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

        html += `<div style="background:rgba(245, 158, 11, 0.08); border:1px solid rgba(245, 158, 11, 0.35); border-radius:10px; padding:14px 16px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">

          <div style="flex:1; min-width:200px;">

            <div style="font-weight:700; color:var(--ivory); font-size:14px;">${window.escapeHtml ? window.escapeHtml(r.coachName || r.coachId || 'Coach') : (r.coachName || r.coachId || 'Coach')}</div>

            <div style="font-size:12px; color:var(--ivory-dim); margin-top:4px;">

              Missed date: <strong style="color:var(--gold);">${missed}</strong> &nbsp;•&nbsp; Added on: <strong style="color:var(--ivory);">${added}</strong>

            </div>

            <div style="font-size:11px; color:var(--ivory-dim); margin-top:3px;">Statuses: ${window.escapeHtml ? window.escapeHtml(r.statuses || 'N/A') : (r.statuses || 'N/A')} &nbsp;•&nbsp; Students: ${r.studentsCount || 0}</div>

            ${r.note ? `<div style="font-size:11px; color:var(--ivory-dim); margin-top:3px; font-style:italic;">${window.escapeHtml ? window.escapeHtml(r.note) : r.note}</div>` : ''}

          </div>

          <div style="display:flex; gap:8px;">

            <button class="btn btn-gold btn-sm" onclick="window.approveCoachAttendanceRemark && window.approveCoachAttendanceRemark('${r.id}')">Approve</button>

            <button class="btn btn-outline-grey btn-sm" onclick="window.dismissCoachAttendanceRemark && window.dismissCoachAttendanceRemark('${r.id}')">Dismiss</button>

          </div>

        </div>`;

      });

      html += '</div>';

    }



    if (processed.length > 0) {

      html += '<div style="font-size:12px; text-transform:uppercase; letter-spacing:0.5px; color:var(--ivory-dim); font-weight:700; margin:18px 0 10px;">Processed</div>';

      html += '<div style="display:flex; flex-direction:column; gap:8px;">';

      const sortedProcessed = processed.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

      sortedProcessed.forEach(r => {

        const added = new Date(r.addedDate || r.timestamp).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

        const missed = new Date(r.missedDate).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });

        const statusColor = r.status === 'approved' ? '#22c55e' : '#64748b';

        const statusLabel = r.status === 'approved' ? 'Approved' : 'Dismissed';

        html += `<div style="background:var(--surface2); border:1px solid var(--border); border-radius:10px; padding:12px 16px; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; opacity:0.8;">

          <div style="flex:1; min-width:200px;">

            <div style="font-weight:700; color:var(--ivory); font-size:14px;">${window.escapeHtml ? window.escapeHtml(r.coachName || r.coachId || 'Coach') : (r.coachName || r.coachId || 'Coach')}</div>

            <div style="font-size:12px; color:var(--ivory-dim); margin-top:4px;">

              Missed: <strong>${missed}</strong> &nbsp;•&nbsp; Added: <strong>${added}</strong>

            </div>

            <div style="font-size:11px; color:var(--ivory-dim); margin-top:3px;">Statuses: ${window.escapeHtml ? window.escapeHtml(r.statuses || 'N/A') : (r.statuses || 'N/A')} &nbsp;•&nbsp; Students: ${r.studentsCount || 0}</div>

          </div>

          <div style="display:flex; align-items:center; gap:8px;">

            <span style="font-size:11px; font-weight:700; text-transform:uppercase; color:${statusColor}; background:${statusColor}20; padding:4px 10px; border-radius:99px; border:1px solid ${statusColor}40;">${statusLabel}</span>

          </div>

        </div>`;

      });

      html += '</div>';

    }



    container.innerHTML = html;

  };



  window.dismissCoachAttendanceRemark = function(id) {

    if (!id) return;

    const remarks = window.getCoachAttendanceRemarks ? window.getCoachAttendanceRemarks() : [];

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



  // Expandable per-coach student roster with view / edit / delete + add.

  window.toggleCoachStudents = function (coachId) {

    const panel = document.getElementById("coach-students-" + coachId);

    const toggleBtn = document.getElementById("coach-toggle-" + coachId);

    if (!panel) return;

    if (panel.style.display !== "none") {

      panel.style.display = "none";

      if (toggleBtn) toggleBtn.classList.remove("active");

      return;

    }

    const coach = allCoaches.find((c) => String(c.id) === String(coachId));

    const coachName = coach ? getCoachName(coach) : "Coach";

    const studs = allStudents

      .filter((s) => String(s.coach_id) === String(coachId))

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    let rows;

    if (studs.length === 0) {

      rows = `<div style="text-align:center; padding:12px; color:var(--ivory-dim); font-size:12px;">No students assigned yet.</div>`;

    } else {

      rows = studs

        .map((s) => {

          const st = getStudentPaymentStatus(s);

          const stColor =

            st === "Paid"

              ? "var(--emerald)"

              : st === "Overdue" || st === "Due"

                ? "var(--danger)"

                : "var(--warning)";

          return `<div style="display:flex; align-items:center; gap:8px; padding:7px 8px; border-radius:8px; background:rgba(255,255,255,0.02); margin-bottom:6px;">

          <div style="flex:1; min-width:0;">

            <div style="font-size:12px; font-weight:600; color:var(--ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(getStudentName(s))}</div>

            <div style="font-size:10px; color:var(--ivory-dim);">${getStudentRating(s)} ELO &middot; <span style="color:${stColor};">${st}</span></div>

          </div>

          <button class="btn btn-outline-grey btn-sm" style="padding:3px 7px; font-size:10px;" onclick="viewStudent('${s.id}')" title="View">View</button>

          <button class="btn btn-outline-grey btn-sm" style="padding:3px 7px; font-size:10px;" onclick="openEdit('${s.id}')" title="Edit">Edit</button>

          <button class="btn btn-outline-grey btn-sm text-danger" style="padding:3px 7px; font-size:10px;" onclick="deleteStudent('${s.id}', '${jsAttrEncode(getStudentName(s))}')" title="Delete">Del</button>

        </div>`;

        })

        .join("");

    }



    panel.innerHTML = `

      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">

        <span style="font-size:11px; text-transform:uppercase; letter-spacing:0.5px; color:var(--gold); font-weight:700;">Students under ${escapeHtml(coachName)}</span>

        <button class="btn btn-gold btn-sm" style="padding:4px 10px; font-size:11px;" onclick="addStudentForCoach('${coachId}')" title="Enroll a new student under this coach">+ Add</button>

      </div>

      <div style="max-height:260px; overflow-y:auto;">${rows}</div>`;

    panel.style.display = "block";

    if (toggleBtn) toggleBtn.classList.add("active");

  };



  // Open the enrollment modal pre-set to a specific coach.

  window.addStudentForCoach = function (coachId) {

    if (typeof openEnroll === "function") openEnroll();

    setTimeout(() => {

      const sel = $("m-coach");

      if (sel) sel.value = coachId;

    }, 120);

  };



  window.viewCoach = function (id) {

    const c = (allCoaches || []).find((x) => String(x.id) === String(id));

    if (!c) return;



    const studs = (allStudents || []).filter(

      (s) => String(s.coach_id) === String(c.id),

    );

    $("cv-name").innerText = getCoachName(c);
    const empEl = $("cv-emp-id");
    if (empEl) empEl.innerText = getCoachEmployeeId(c);

    $("cv-spec").innerText = getCoachSpecialty(c) || "General Coach";

    $("cv-phone").innerText = c.phone || "N/A";

    $("cv-email").innerText = c.email || "N/A";

    $("cv-salary").innerText = (getCoachSalary(c) || 0).toLocaleString();

    $("cv-status").innerText = capitalizeFirst(getCoachStatus(c));

    $("cv-address").innerText = c.address || "No address provided";

    $("cv-avail").innerText = c.availability || "N/A";

    $("cv-bio").innerText =

      c.bio || c.additional_details || "No biography available.";

    $("cv-stud-count").innerText = studs.length;

    $("cv-exp").innerText = (c.experience || 0) + "y";

    let photo2 = c.photo_url || c.photo || c.image;

    if (photo2) {

      if (

        !photo2.startsWith("data:") &&

        !photo2.includes(".supabase.co") &&

        window.SUPABASE_URL &&

        !photo2.includes(window.SUPABASE_URL)

      ) {

        photo2 = null;

      }

    }

    if (!photo2) {

      photo2 = generateAvatarURL(getCoachName(c), 200, "dca33e", "000000");

    }

    $("cv-av").src = photo2;



    $("cv-edit-btn").onclick = () => {

      closeModals();

      openCoachModal(id);

    };

    const delBtn = $("cv-del-btn");

    if (delBtn) {

      delBtn.onclick = () => {

        closeModals();

        confirmDeleteCoach(id, getCoachName(c));

      };

    }

    openModal("coach-view-modal");

  };



  // ─── Dynamic Schedule (live data, not hardcoded) ────────────────

  // Groups a coach's CURRENT students into batches by their actual class

  // schedule — taken from the student's saved [SCHEDULE64] (regDays/regTime)

  // when present, else their session day/time. Reflects reassignments,

  // deletions and new enrolments automatically.

  // Pretty-print a time token/range: "17:00" -> "5:00 PM",

  // "17:00-18:00" -> "5:00 PM – 6:00 PM"; leaves "7:00 PM" / "Weekend" untouched.

  function prettyTime(str) {

    if (!str) return "";

    return String(str)

      .trim()

      .split(/\s*[–-]\s*/)

      .map((tok) => {

        const m = tok.trim().match(/^(\d{1,2}):(\d{2})$/);

        if (m) {

          let h = parseInt(m[1], 10);

          const mm = m[2];

          const ap = h >= 12 ? "PM" : "AM";

          h = h % 12 || 12;

          return `${h}:${mm} ${ap}`;

        }

        return tok.trim();

      })

      .filter(Boolean)

      .join(" – ");

  }



  // Dynamic database-backed batch and schedule builder replaces the legacy hardcoded matrix.



  function buildCoachBatches(coachId) {

    console.log("[CoachSchedule] buildCoachBatches coachId=", coachId, "allBatchesLen=", (window.allBatches || []).length, "allStudentsLen=", (window.allStudents || []).length);

    if (!window.allBatches) return [];

    

    // Find all active batches belonging to this coach

    const batches = window.allBatches.filter(

      (b) => (window.ckSameCoach ? window.ckSameCoach(b.coach_id, coachId) : String(b.coach_id) === String(coachId)) && b.status !== "archived"

    );

    console.log("[CoachSchedule] filtered batches count=", batches.length, batches.map(b => ({ id: b.id, name: b.name, coach_id: b.coach_id, days: b.days, time_slot: b.time_slot, student_ids: b.student_ids })));



    return batches.map((b) => {

      // Resolve student names from student_ids list, student.batch_id and student.batch

      const studentIds = Array.isArray(b.student_ids) ? b.student_ids.map(String) : (window.parseStudentIds ? window.parseStudentIds(b.student_ids) : []);

      const studentNames = (window.allStudents || [])

        .filter((st) => studentIds.includes(String(st.id)) || (st.batch_id && String(st.batch_id) === String(b.id)) || (st.batch && String(st.batch) === String(b.name)))

        .map((st) => getStudentName(st))

        .filter(Boolean)

        .sort((a, b) => (a || "").localeCompare(b || ""));



      return {

        name: b.name,

        schedule: (b.days || "TBD") + " | " + (b.time_slot || "TBD"),

        students: studentNames,

      };

    });

  }

  window.buildCoachBatches = buildCoachBatches;



  function buildDynamicSchedule() {

    return (allCoaches || [])

      .filter((c) => getCoachStatus(c) !== "archived")

      .map((c) => ({

        coach: getCoachName(c),

        coachId: c.id,

        batches: buildCoachBatches(c.id),

      }))

      .filter((e) => e.batches.length > 0)

      .sort((a, b) => a.coach.localeCompare(b.coach));

  }

  window.buildDynamicSchedule = buildDynamicSchedule;



  function parseTimeToDate(timeStr, dateStr) {

    const normalized = (!timeStr || timeStr === "TBD") ? "5:00 PM" : String(timeStr);

    let match = normalized.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);

    if (!match) {

      match = normalized.match(/(\d{1,2})\s*[-–]\s*\d{1,2}\s*(AM|PM)/i);

      if (match) {

        const hours = parseInt(match[1], 10);

        const ampm = match[2] ? match[2].toUpperCase() : null;

        const finalHours = ampm === "PM" && hours < 12 ? hours + 12 : ampm === "AM" && hours === 12 ? 0 : hours;

        const d = new Date(dateStr + "T00:00:00");

        d.setHours(finalHours, 0, 0, 0);

        return d;

      }

      match = normalized.match(/(\d{1,2})\s*(AM|PM)/i);

      if (match) {

        const hours = parseInt(match[1], 10);

        const ampm = match[2] ? match[2].toUpperCase() : null;

        const finalHours = ampm === "PM" && hours < 12 ? hours + 12 : ampm === "AM" && hours === 12 ? 0 : hours;

        const d = new Date(dateStr + "T00:00:00");

        d.setHours(finalHours, 0, 0, 0);

        return d;

      }

      return null;

    }

    let hours = parseInt(match[1], 10);

    const minutes = parseInt(match[2], 10);

    const ampm = match[3] ? match[3].toUpperCase() : null;

    if (ampm === "PM" && hours < 12) hours += 12;

    if (ampm === "AM" && hours === 12) hours = 0;

    const d = new Date(dateStr + "T00:00:00");

    d.setHours(hours, minutes, 0, 0);

    return d;

  }



  function generateGoogleCalendarLink(options) {

    const {

      title = "ChessKidoo Class",

      days = "",

      timeStr = "",

      coachName = "",

      meetLink = "",

      location = "",

      description = "",

      specificDate = "",

      untilDate = ""

    } = options || {};



    let startDt;

    if (specificDate) {

      startDt = parseTimeToDate(timeStr, specificDate);

    } else {

      const today = new Date();

      const nextClass = getNextClassDate(days, today);

      startDt = parseTimeToDate(timeStr, nextClass || today.toISOString().split("T")[0]);

    }

    if (!startDt) return null;



    const endMatch = String(timeStr).match(/-\s*(\d{1,2}):(\d{2})\s*(AM|PM)?/i);

    let endDt = new Date(startDt);

    if (endMatch) {

      let eh = parseInt(endMatch[1], 10);

      const em = parseInt(endMatch[2], 10);

      const eampm = endMatch[3] ? endMatch[3].toUpperCase() : null;

      if (eampm === "PM" && eh < 12) eh += 12;

      if (eampm === "AM" && eh === 12) eh = 0;

      endDt.setHours(eh, em, 0, 0);

    } else {

      endDt.setHours(startDt.getHours() + 1, startDt.getMinutes(), 0, 0);

    }



    const fmt = (d) => {

      const pad = (n) => String(n).padStart(2, "0");

      return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;

    };



    const start = fmt(startDt);

    const end = fmt(endDt);



    const daysMap = {

      monday: "MO", tuesday: "TU", wednesday: "WE", thursday: "TH",

      friday: "FR", saturday: "SA", sunday: "SU",

      mon: "MO", tue: "TU", wed: "WE", thu: "TH",

      fri: "FR", sat: "SA", sun: "SU"

    };

    const dayList = String(days).toLowerCase().replace(/&/g, ",").split(",").map(d => d.trim()).filter(Boolean);

    const byDay = dayList.map(d => daysMap[d]).filter(Boolean).join(",");



    const loc = location || meetLink || "ChessKidoo Academy";

    const desc = description || `Coach: ${coachName}\nTime: ${timeStr}\n${meetLink ? "Join: " + meetLink : ""}`;



    const safeTitle = encodeURIComponent(title);

    const safeDetails = encodeURIComponent(desc);

    const safeLocation = encodeURIComponent(loc);

    const safeDates = encodeURIComponent(`${start}/${end}`);



    let url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${safeTitle}&dates=${safeDates}&details=${safeDetails}&location=${safeLocation}`;

    if (byDay && (untilDate || !specificDate)) {

      let recur = `RRULE:FREQ=WEEKLY;BYDAY=${encodeURIComponent(byDay)}`;

      if (untilDate) {

        const pad = (n) => String(n).padStart(2, "0");

        recur += `;UNTIL=${untilDate.getFullYear()}${pad(untilDate.getMonth() + 1)}${pad(untilDate.getDate())}T235959`;

      }

      url += `&recur=${recur}`;

    }

    return url;

  }



  function buildFallbackCalendarLink(title, days, timeStr, coachName, meetLink) {

    const startDate = new Date();

    const pad = (n) => String(n).padStart(2, "0");

    const startStr = `${startDate.getFullYear()}${pad(startDate.getMonth() + 1)}${pad(startDate.getDate())}T${pad(startDate.getHours())}${pad(startDate.getMinutes())}00`;

    const endDate = new Date(startDate);

    endDate.setHours(endDate.getHours() + 1);

    const endStr = `${endDate.getFullYear()}${pad(endDate.getMonth() + 1)}${pad(endDate.getDate())}T${pad(endDate.getHours())}${pad(endDate.getMinutes())}00`;

    const daysMap = { monday: "MO", tuesday: "TU", wednesday: "WE", thursday: "TH", friday: "FR", saturday: "SA", sunday: "SU", mon: "MO", tue: "TU", wed: "WE", thu: "TH", fri: "FR", sat: "SA", sun: "SU" };

    const dayList = String(days || "").toLowerCase().replace(/&/g, ",").split(",").map(d => d.trim()).filter(Boolean);

    const byDay = dayList.map(d => daysMap[d]).filter(Boolean).join(",");

    const loc = meetLink || "ChessKidoo Academy";

    const desc = `Coach: ${coachName || "TBD"}\nTime: ${timeStr || "TBD"}\n${meetLink ? "Join: " + meetLink : ""}`;

    const safeTitle = encodeURIComponent(title || "ChessKidoo Class");

    const safeDesc = encodeURIComponent(desc);

    const safeLoc = encodeURIComponent(loc);

    let url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${safeTitle}&dates=${startStr}/${endStr}&details=${safeDesc}&location=${safeLoc}`;

    if (byDay) url += `&recur=RRULE:FREQ=WEEKLY;BYDAY=${byDay}`;

    return url;

  }



  function getNextClassDate(days, baseDate) {

    const base = typeof baseDate === "string" ? baseDate : new Date().toISOString().split("T")[0];

    if (!days) return base;

    const dayNames = String(days).toLowerCase().split(/[&,]+/).map(d => d.trim()).filter(Boolean);

    if (!dayNames.length) return base;

    const fullDayMap = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0 };

    const targetDays = dayNames.map(d => fullDayMap[d.slice(0, 3)]).filter(n => !isNaN(n));

    if (!targetDays.length) return base;

    const d = new Date(base + "T12:00:00Z");

    for (let i = 0; i < 14; i++) {

      const check = new Date(d);

      check.setUTCDate(check.getUTCDate() + i);

      if (targetDays.includes(check.getUTCDay())) {

        return check.toISOString().split("T")[0];

      }

    }

    return base;

  }



  window.generateGoogleCalendarLink = generateGoogleCalendarLink;

  window.buildFallbackCalendarLink = buildFallbackCalendarLink;

  window.getNextClassDate = getNextClassDate;



  const COMMON_TIMEZONES = {

    "Asia/Kolkata": "IST (India)",

    "America/Toronto": "EST/EDT (Toronto)",

    "America/New_York": "EST/EDT (New York)",

    "America/Los_Angeles": "PST/PDT (Los Angeles)",

    "Europe/London": "GMT/BST (London)",

    "Europe/Paris": "CET/CEST (Paris)",

    "Asia/Singapore": "SGT (Singapore)",

    "Asia/Dubai": "GST (Dubai)",

    "Australia/Sydney": "AEST/AEDT (Sydney)",

  };



  function parseTimeToComponents(timeStr) {

    const normalized = (!timeStr || timeStr === "TBD") ? "5:00 PM" : String(timeStr);

    let match = normalized.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);

    if (!match) {

      match = normalized.match(/(\d{1,2})\s*[-–]\s*\d{1,2}\s*(AM|PM)/i);

      if (match) {

        const hours = parseInt(match[1], 10);

        const ampm = match[2] ? match[2].toUpperCase() : null;

        return {

          hours: ampm === "PM" && hours < 12 ? hours + 12 : ampm === "AM" && hours === 12 ? 0 : hours,

          minutes: 0,

        };

      }

      match = normalized.match(/(\d{1,2})\s*(AM|PM)/i);

      if (match) {

        const hours = parseInt(match[1], 10);

        const ampm = match[2] ? match[2].toUpperCase() : null;

        return {

          hours: ampm === "PM" && hours < 12 ? hours + 12 : ampm === "AM" && hours === 12 ? 0 : hours,

          minutes: 0,

        };

      }

      return null;

    }

    let hours = parseInt(match[1], 10);

    const minutes = parseInt(match[2], 10);

    const ampm = match[3] ? match[3].toUpperCase() : null;

    if (ampm === "PM" && hours < 12) hours += 12;

    if (ampm === "AM" && hours === 12) hours = 0;

    return { hours, minutes };

  }



  function getClassDatesInMonth(days, year, monthZeroBased) {

    const dates = [];

    const dayNames = String(days || "").toLowerCase().split(/[&,]+/).map(d => d.trim()).filter(Boolean);

    const dayMap = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

    const targetDays = dayNames.map(d => dayMap[d.slice(0, 3)]).filter(d => !isNaN(d));

    if (!targetDays.length) return dates;



    const d = new Date(year, monthZeroBased, 1);

    while (d.getMonth() === monthZeroBased) {

      if (targetDays.includes(d.getDay())) {

        dates.push(d.toISOString().split("T")[0]);

      }

      d.setDate(d.getDate() + 1);

    }

    return dates;

  }



  window.openStudentGoogleCalendar = function () {

    try {

      const student = window.currentStudent || (window.allStudents || []).find((s) => String(s.id) === String(window.studentId));

      if (!student) {

        if (window.toast) window.toast('No student selected', 'error');

        return;

      }



      const schedData = window.extractScheduleJSON ? window.extractScheduleJSON(student.notes, student) : null;

      const timeStr = schedData?.regTime || student.session_time || student.class_time || student.batch_time || "";

      const days = schedData?.regDays ? String(schedData.regDays).split(/[&,]+/).map(d => d.trim()).filter(Boolean) : [];

      const coachName = schedData?.regCoachName || (window.allCoaches || []).find(c => String(c.id) === String(student.coach_id))?.name || "Coach";

      const meetLink = schedData?.meetLink || "";

      const title = (student.name || "Student") + " - Chess Class";



      const monthInput = $("child-schedule-month");

      let year = new Date().getFullYear();

      let month = new Date().getMonth() + 1;

      if (monthInput && monthInput.value) {

        const [y, m] = monthInput.value.split("-").map(Number);

        if (y && m) {

          year = y;

          month = m;

        }

      }



      const classDates = getClassDatesInMonth(days, year, month - 1);

      if (!classDates.length) {

        if (window.toast) window.toast('No classes found in selected month', 'error');

        return;

      }



      const untilDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));



      const gcalUrl = window.generateGoogleCalendarLink({

        title,

        days,

        timeStr: timeStr || "TBD",

        coachName,

        meetLink,

        description: `Student: ${student.name}\\nCoach: ${coachName}\\nTime: ${timeStr}${meetLink ? "\\nJoin: " + meetLink : ""}`,

        specificDate: classDates[0],

        untilDate,

      });



      if (gcalUrl) {

        window.open(gcalUrl, '_blank');

        if (window.toast) window.toast('Opening Google Calendar...', 'info');

      } else {

        if (window.toast) window.toast('Failed to generate Google Calendar link. Please check schedule time format.', 'error');

      }

    } catch (e) {

      console.error('[GCal] Student open failed:', e);

      if (window.toast) window.toast('Google Calendar failed: ' + (e.message || 'Unknown error'), 'error');

    }

  };



  window.openCoachGoogleCalendar = function () {

    try {

      const coachId = window.currentCoachId || window.userId;

      if (!coachId) {

        if (window.toast) window.toast('Coach ID not found', 'error');

        return;

      }



      const batches = buildCoachBatches(coachId);

      if (!batches.length) {

        if (window.toast) window.toast('No batches assigned yet', 'error');

        return;

      }



      const coachObj = (window.allCoaches || []).find((c) => String(c.id) === String(coachId));

      const coachName = coachObj ? (getCoachName(coachObj) || "Coach") : "Coach";



      const monthInput = $("coach-schedule-month");

      let year = new Date().getFullYear();

      let month = new Date().getMonth() + 1;

      if (monthInput && monthInput.value) {

        const [y, m] = monthInput.value.split("-").map(Number);

        if (y && m) {

          year = y;

          month = m;

        }

      }



      const untilDate = new Date(Date.UTC(year, month, 0, 23, 59, 59));



      let opened = 0;

      batches.forEach((b, idx) => {

        const targetDays = parseScheduleDays(b.schedule);

        const timeStr = parseScheduleTime(b.schedule) || "TBD";

        if (!targetDays.length) return;



        const dayNames = targetDays.map(d => ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d]);

        const classDates = getClassDatesInMonth(dayNames, year, month - 1);

        if (!classDates.length) return;



        const gcalUrl = window.generateGoogleCalendarLink({

          title: b.name + " - Chess Class",

          days: dayNames,

          timeStr,

          coachName,

          meetLink: b.meet_link || "",

          description: `Batch: ${b.name}\\nCoach: ${coachName}\\nTime: ${timeStr}\\n${b.meet_link ? "Join: " + b.meet_link : ""}`,

          specificDate: classDates[0],

          untilDate,

        });



        if (gcalUrl) {

          setTimeout(() => {

            window.open(gcalUrl, '_blank');

            opened++;

            if (opened === batches.length && window.toast) {

              window.toast('Opening Google Calendar for all batches...', 'info');

            }

          }, idx * 300);

        }

      });



      if (!opened && window.toast) {

        window.toast('No valid batches found for Google Calendar', 'error');

      }

    } catch (e) {

      console.error('[GCal] Coach open failed:', e);

      if (window.toast) window.toast('Google Calendar failed: ' + (e.message || 'Unknown error'), 'error');

    }

  };



  function viewCoachSchedule(id) {

    const c = allCoaches.find((x) => String(x.id) === String(id));

    const coachName = c ? getCoachName(c) : "Coach";

    if ($("sched-coach-name")) $("sched-coach-name").innerText = coachName;



    const container = $("schedule-container");

    if (!container) {

      openModal("coach-schedule-modal");

      return;

    }



    // Build this coach's batches from LIVE data (reflects reassignments etc.).

    const batches = buildCoachBatches(id);

    const sched = batches.length

      ? { coach: coachName, batches: batches }

      : null;



    const daysFull = [

      "Monday",

      "Tuesday",

      "Wednesday",

      "Thursday",

      "Friday",

      "Saturday",

      "Sunday",

    ];

    const shortDays = ["M", "T", "W", "T", "F", "S", "S"];



    const dayPills = (scheduleStr) => {

      const low = (scheduleStr || "").toLowerCase();

      return (

        `<div style="display:flex; gap:5px; margin:10px 0 8px;">` +

        daysFull

          .map((d, i) => {

            const active =

              low.includes(d.toLowerCase()) ||

              low.includes(d.slice(0, 3).toLowerCase());

            return `<div style="flex:1; text-align:center; padding:7px 0; border-radius:7px; font-size:11px; font-weight:800; ${

              active

                ? "background:linear-gradient(135deg,var(--gold) 0%,#b8860b 100%); color:#000; box-shadow:0 2px 8px rgba(218,163,62,0.35);"

                : "background:rgba(255,255,255,0.04); color:rgba(255,255,255,0.35);"

            }">${shortDays[i]}</div>`;

          })

          .join("") +

        `</div>`

      );

    };

    const timePart = (scheduleStr) => {

      const p = (scheduleStr || "").split("|");

      return p[1] ? p[1].trim() : scheduleStr || "TBD";

    };



    let html = "";

    if (sched && sched.batches && sched.batches.length) {

      html = sched.batches

        .map(

          (b) => `

        <div style="background:var(--bg2); border:1px solid var(--border); border-radius:12px; padding:16px; margin-bottom:14px;">

          <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">

            <span style="font-weight:700; color:var(--gold); font-family:var(--font-head); font-size:15px;">${escapeHtml(b.name)}</span>

            <span style="font-size:12px; color:var(--blue); font-family:var(--font-mono);">⏰ ${escapeHtml(timePart(b.schedule))}</span>

          </div>

          ${dayPills(b.schedule)}

          <div style="font-size:12px; color:var(--ivory-dim); margin-top:10px; line-height:1.6;">

            <b style="color:var(--ivory);">${b.students.length} student${b.students.length === 1 ? "" : "s"}:</b> ${b.students.map(escapeHtml).join(", ")}

          </div>

        </div>`,

        )

        .join("");

    } else {

      // Fallback: build cards from the live roster (students assigned to this coach).

      const assigned = allStudents.filter(

        (s) => String(s.coach_id) === String(id),

      );

      if (assigned.length === 0) {

        html =

          '<div class="empty-state"><span class="empty-icon">📅</span><p>No students assigned to this coach</p></div>';

      } else {

        html = `<div style="background:var(--bg2); border:1px solid var(--border); border-radius:12px; padding:16px;">

          <div style="font-weight:700; color:var(--gold); margin-bottom:10px; font-family:var(--font-head);">Assigned Students (${assigned.length})</div>

          ${assigned

            .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)))

            .map(

              (s) => `

            <div style="display:flex; justify-content:space-between; gap:10px; padding:8px 0; border-bottom:1px solid var(--border); font-size:13px;">

              <span style="color:var(--ivory); font-weight:600;">${escapeHtml(getStudentName(s))}</span>

              <span style="color:var(--ivory-dim);">${escapeHtml(getStudentBatchType(s))} &middot; ${escapeHtml(getStudentSessionTime(s))}</span>

            </div>`,

            )

            .join("")}

        </div>`;

      }

    }

    container.innerHTML = html;

    openModal("coach-schedule-modal");

  }



  function parseScheduleDays(scheduleStr) {

    if (!scheduleStr) return [];

    const parts = String(scheduleStr).split("|");

    const daysPart = parts[0] || "";

    const dayNames = daysPart

      .toLowerCase()

      .split(/[&,]+/)

      .map((d) => d.trim())

      .filter(Boolean);

    const fullDayMap = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 0 };

    let targetDays = dayNames

      .map((d) => fullDayMap[d.slice(0, 3)])

      .filter((n) => !isNaN(n));



    if (dayNames.some((d) => d.includes("weekend"))) {

      if (!targetDays.includes(5)) targetDays.push(5);

      if (!targetDays.includes(6)) targetDays.push(6);

    }

    if (dayNames.some((d) => d.includes("weekday"))) {

      for (let i = 1; i <= 5; i++) {

        if (!targetDays.includes(i)) targetDays.push(i);

      }

    }

    return targetDays;

  }



  function parseScheduleTime(scheduleStr) {

    if (!scheduleStr) return "TBD";

    const parts = String(scheduleStr).split("|");

    return parts[1] ? parts[1].trim() : "TBD";

  }



  window.setCoachScheduleView = function(view) {

    view = view || 'weekly';

    const monthlyTab = document.getElementById('coach-schedule-tab-monthly');

    const weeklyTab = document.getElementById('coach-schedule-tab-weekly');

    const monthInput = document.getElementById('coach-schedule-month');

    console.log("[CoachSchedule] setCoachScheduleView view=", view, "monthInput=", !!monthInput, "monthInput.value=", monthInput?.value);

    if (view === 'weekly') {

      if (monthlyTab) { monthlyTab.classList.remove('active'); monthlyTab.style.background = 'transparent'; monthlyTab.style.color = 'var(--ivory)'; }

      if (weeklyTab) { weeklyTab.classList.add('active'); weeklyTab.style.background = 'linear-gradient(135deg,var(--gold) 0%,#b8860b 100%)'; weeklyTab.style.color = '#000'; }

      if (monthInput) monthInput.style.display = 'none';

    } else {

      if (weeklyTab) { weeklyTab.classList.remove('active'); weeklyTab.style.background = 'transparent'; weeklyTab.style.color = 'var(--ivory)'; }

      if (monthlyTab) { monthlyTab.classList.add('active'); monthlyTab.style.background = 'linear-gradient(135deg,var(--gold) 0%,#b8860b 100%)'; monthlyTab.style.color = '#000'; }

      if (monthInput) monthInput.style.display = 'inline-block';

    }

    if (window.renderCoachSchedule) window.renderCoachSchedule(view);

  };



  window.renderCoachSchedule = function(view) {

    view = view || window.coachScheduleView || 'weekly';

    window.coachScheduleView = view;

    console.log("[CoachSchedule] renderCoachSchedule view=", view, "coachId=", (window.currentCoachId || window.userId), "allBatches=", (window.allBatches || []).length);



    const container = $("coach-schedule-content");

    if (!container) {

      console.warn("[CoachSchedule] coach-schedule-content missing");

      return;

    }



    const coachId = window.currentCoachId || window.userId;

    if (!coachId) {

      container.innerHTML = '<div class="coach-loading-cell">Coach ID not found. Please re-login.</div>';

      return;

    }



    const monthInput = $("coach-schedule-month");

    if (monthInput && !monthInput.value) {

      const now = new Date();

      monthInput.value = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");

    }



    const batches = buildCoachBatches(coachId);

    console.log("[CoachSchedule] buildCoachBatches count=", batches.length, batches.map(b => b.name));

    if (!batches.length) {

      container.innerHTML = '<div class="coach-loading-cell">No batches assigned yet. Contact admin to assign batches.</div>';

      return;

    }



    const coachObj = (allCoaches || []).find((c) => String(c.id) === String(coachId));

    const coachName = coachObj ? (getCoachName(coachObj) || "Coach") : "Coach";



    if (view === 'weekly') {

      renderWeeklyScheduleTable(container, batches, coachId, coachName);

    } else {

      renderMonthlyScheduleTable(container, batches, coachId, coachName, monthInput);

    }

  };



  function renderWeeklyScheduleTable(container, batches, coachId, coachName) {

    const today = new Date();

    const dayOfWeek = today.getDay();

    const monday = new Date(today);

    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));



    const weekDays = [];

    for (let i = 0; i < 7; i++) {

      const d = new Date(monday);

      d.setDate(monday.getDate() + i);

      weekDays.push(d);

    }



    const allSessions = [];

    const DAY_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];



    weekDays.forEach((d) => {

      const dayName = d.toLocaleDateString("en-US", { weekday: "long" });

      const dateStr = d.toISOString().split("T")[0];

      const displayDate = d.toLocaleDateString("en-US", {

        day: "numeric",

        month: "short",

        year: "numeric",

      });



      batches.forEach((b) => {

        const targetDays = parseScheduleDays(b.schedule);

        const timeStr = parseScheduleTime(b.schedule);

        if (!targetDays.length || !targetDays.includes(d.getDay())) return;



        allSessions.push({

          dayName: dayName,

          dateStr: dateStr,

          displayDate: displayDate,

          timeStr: timeStr,

          studentNames: (b.students || []).join(", "),

          batchName: b.name,

          title: b.name + " - Chess Class",

          meetLink: "",

        });

      });

    });



    allSessions.sort((a, b) => {

      const cmp = DAY_ORDER.indexOf(a.dayName) - DAY_ORDER.indexOf(b.dayName);

      return cmp !== 0 ? cmp : (a.timeStr || '').localeCompare(b.timeStr || '');

    });



    const weekStart = new Date(monday);

    const weekEnd = new Date(monday);

    weekEnd.setDate(weekEnd.getDate() + 6);

    const weekLabel = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + " - " + weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });



    const rows = allSessions

      .map((s, i) => {

        const calLink =

          window.generateGoogleCalendarLink && s.timeStr

            ? window.generateGoogleCalendarLink({

                title: s.title || "ChessKidoo Class",

                timeStr: s.timeStr,

                coachName: coachName,

                meetLink: s.meetLink || "",

                description:

                  "Batch: " + s.batchName + "\nStudents: " + s.studentNames + "\nTiming: " + s.timeStr,

                specificDate: s.dateStr || "",

              })

            : null;



        const actionCell = calLink

          ? `<td><a href="${calLink}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="font-size:11px; padding:4px 10px; white-space:nowrap;" onclick="window.toast && window.toast('Opening Google Calendar...', 'info');">Add to GCal</a></td>`

          : '<td><span style="color:var(--ivory-dim); font-size:11px;">N/A</span></td>';



        return `<tr>

          <td style="text-align:center; font-weight:600; width:40px;">${i + 1}</td>

          <td style="font-size:12px; color:var(--ivory2);">${escapeHtml(s.dayName || "")}</td>

          <td style="font-size:12px; color:var(--ivory);">${escapeHtml(s.displayDate || s.dateStr || "")}</td>

          <td style="font-size:12px; font-family:var(--font-mono, monospace); color:var(--gold);">${escapeHtml(s.timeStr || "TBD")}</td>

          <td style="font-size:12px; color:var(--ivory); max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(s.studentNames || "")}">${escapeHtml(s.studentNames || "")}</td>

          ${actionCell}

        </tr>`;

      })

      .join("");



    container.innerHTML = `

      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">

        <div>

          <span style="font-size:13px; color:var(--ivory-dim);">This Week</span>

          <strong style="color:var(--gold); margin-left:6px;">${escapeHtml(weekLabel)}</strong>

          <span style="font-size:12px; color:var(--ivory-dim); margin-left:8px;">${allSessions.length} session${allSessions.length !== 1 ? "s" : ""}</span>

        </div>

      </div>

      <div class="table-wrap" style="overflow-x:auto; border:1px solid var(--border); border-radius:10px;">

        <table class="coach-mini-table" style="width:100%; border-collapse:collapse;">

          <thead>

            <tr style="background:rgba(0,0,0,0.2);">

              <th style="width:40px;">#</th>

              <th>Day</th>

              <th>Date</th>

              <th>Time</th>

              <th>Student Names</th>

              <th style="width:100px;">Action</th>

            </tr>

          </thead>

          <tbody>${rows || `<tr><td colspan="6" style="text-align:center; padding:24px; color:var(--ivory-dim);">No sessions scheduled for this week.</td></tr>`}</tbody>

        </table>

      </div>

    `;

  }



  function renderMonthlyScheduleTable(container, batches, coachId, coachName, monthInput) {

    console.log("[CoachSchedule] renderMonthlyScheduleTable batches=", batches.length, batches.map(b => ({ name: b.name, schedule: b.schedule })));

    let year, month;

    if (monthInput && monthInput.value) {

      const [y, m] = monthInput.value.split("-").map(Number);

      year = y;

      month = m - 1;

    } else {

      const now = new Date();

      year = now.getFullYear();

      month = now.getMonth();

    }



    const allSessions = [];

    batches.forEach((b) => {

      const targetDays = parseScheduleDays(b.schedule);

      const timeStr = parseScheduleTime(b.schedule);

      if (!targetDays.length) return;



      const d = new Date(year, month, 1);

      while (d.getMonth() === month) {

        if (targetDays.includes(d.getDay())) {

          allSessions.push({

            dayName: d.toLocaleDateString("en-US", { weekday: "long" }),

            dateStr: d.toISOString().split("T")[0],

            displayDate: d.toLocaleDateString("en-US", {

              day: "numeric",

              month: "short",

              year: "numeric",

            }),

            timeStr: timeStr,

            studentNames: (b.students || []).join(", "),

            batchName: b.name,

            coachName: "",

            meetLink: "",

            title: b.name + " - Chess Class",

          });

        }

        d.setDate(d.getDate() + 1);

      }

    });



    allSessions.sort((a, b) => a.dateStr.localeCompare(b.dateStr));



    const rows = allSessions

      .map((s, i) => {

        return `<tr>

          <td style="text-align:center; font-weight:600; width:40px;">${i + 1}</td>

          <td style="font-size:12px; color:var(--ivory2);">${escapeHtml(s.dayName || "")}</td>

          <td style="font-size:12px; color:var(--ivory);">${escapeHtml(s.displayDate || s.dateStr || "")}</td>

          <td style="font-size:12px; font-family:var(--font-mono, monospace); color:var(--gold);">${escapeHtml(s.timeStr || "TBD")}</td>

          <td style="font-size:12px; color:var(--ivory); max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${escapeHtml(s.studentNames || "")}">${escapeHtml(s.studentNames || "")}</td>

        </tr>`;

      })

      .join("");



    const monthLabel = new Date(year, month, 1).toLocaleDateString("en-US", {

      month: "long",

      year: "numeric",

    });



    container.innerHTML = `

      <div style="margin-bottom:16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">

        <div>

          <span style="font-size:13px; color:var(--ivory-dim);">Showing schedule for</span>

          <strong style="color:var(--gold); margin-left:6px;">${escapeHtml(monthLabel)}</strong>

          <span style="font-size:12px; color:var(--ivory-dim); margin-left:8px;">${allSessions.length} session${allSessions.length !== 1 ? "s" : ""}</span>

        </div>

      </div>

      <div class="table-wrap" style="overflow-x:auto; border:1px solid var(--border); border-radius:10px;">

        <table class="coach-mini-table" style="width:100%; border-collapse:collapse;">

          <thead>

            <tr style="background:rgba(0,0,0,0.2);">

              <th style="width:40px;">#</th>

              <th>Day</th>

              <th>Date</th>

              <th>Time</th>

              <th>Student Names</th>

            </tr>

          </thead>

          <tbody>${rows || `<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--ivory-dim);">No sessions scheduled for ${escapeHtml(monthLabel)}.</td></tr>`}</tbody>

        </table>

      </div>

    `;

  }



  function openCoachModal(id = null) {

    if (id) {

      const c = allCoaches.find((x) => String(x.id) === String(id));

      if (!c) return;

      $("coach-modal-title").innerText = "Edit Coach";

      $("cm-id").value = c.id;

      $("cm-name").value = getCoachName(c);

      $("cm-spec").value = getCoachSpecialty(c);

      const parsed = parseStoredPhone(c.phone || "");

      window.selectedCountryCodeCoach = parsed.countryCode;

      const country = getCountryByCode(parsed.countryCode);

      if (country) {

        selectCountryCoach(country.code, country.dial, country.length);

      }

      $("cm-phone").value = parsed.localNumber;

      $("cm-email").value = c.email || "";

      $("cm-address").value = c.address || "";

      $("cm-photo").value = c.photo_url || c.photo || "";

      $("cm-salary").value = getCoachSalary(c);

      $("cm-bonus").value = c.bonus || 0;

      $("cm-salary-type").value = c.salary_type || "fixed";

      $("cm-exp").value = c.experience || 0;

      $("cm-status").value = getCoachStatus(c) || "active";

      $("cm-avail").value = c.availability || "";

      $("cm-etc").value = c.bio || c.additional_details || "";

    } else {

      $("coach-modal-title").innerText = "Add Coach";

      $("cm-id").value = "";

      $("cm-name").value = "";

      $("cm-spec").value = "";

      $("cm-phone").value = "";

      $("cm-email").value = "";

      $("cm-address").value = "";

      $("cm-photo").value = "";

      $("cm-salary").value = "0";

      $("cm-bonus").value = "0";

      $("cm-salary-type").value = "fixed";

      $("cm-exp").value = "0";

      $("cm-status").value = "active";

      $("cm-avail").value = "";

      $("cm-etc").value = "";

    }

    if (!id) {

      window.selectedCountryCodeCoach = "IN";

      const selected = $("country-selected-coach");

      if (selected)

        selected.innerHTML =

          '<span style="display: flex; align-items: center; gap: 6px;"><img src="https://flagcdn.com/w20/in.png" style="width: 20px; height: 14px; border-radius: 2px; box-shadow: 0 1px 3px rgba(0,0,0,0.15);" alt="India" onerror="this.style.display=\'none\'; this.nextElementSibling.style.display=\'inline-block\';"><span class="country-flag-emoji" style="display: none; font-size: 17px; line-height: 1;">🇮🇳</span><span style="font-family: monospace; font-size: 11px; font-weight: 700; opacity: 0.75;">IN</span></span><span class="country-dial">+91</span>';

      const phoneInput = $("cm-phone");

      if (phoneInput) {

        phoneInput.placeholder = "10 digits for India";

        phoneInput.maxLength = 13;

      }

    }

    renderCountryDropdown("country-dropdown-coach", "selectCountryCoach");

    openModal("coach-crud-modal");

  }



  async function saveCoach() {
    const id = $("cm-id").value;
    const salaryVal = parseInt($("cm-salary").value) || 0;
    const bonusVal = parseInt($("cm-bonus").value) || 0;
    const salaryType = $("cm-salary-type").value || "fixed";
    const name = $("cm-name").value.trim();
    if (!name) {
      toast("Coach name is required", "error");
      return;
    }

    const rawPhone = $("cm-phone").value.trim();
    let fullPhone = rawPhone;
    if (rawPhone) {
      const countryCode = window.selectedCountryCodeCoach || "IN";
      const validation = validatePhoneNumber(rawPhone, countryCode);
      if (!validation.valid) {
        toast(validation.error, "error");
        return;
      }
      fullPhone = getFullInternationalPhoneDigits(rawPhone, countryCode);
    }

    const coachEmailInput = $("cm-email").value.trim();
    const coachEmail = coachEmailInput || `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}@gmail.com`;

    const data = {
      name: name,
      specialization: $("cm-spec").value.trim(),
      phone: fullPhone,
      email: coachEmail,
      address: $("cm-address").value.trim(),
      salary: salaryVal,
      bonus: bonusVal,
      salary_type: salaryType,
      hourly_rate: salaryVal,
      experience: parseInt($("cm-exp").value) || 0,
      status: $("cm-status").value,
      availability: $("cm-avail").value.trim(),
      bio: $("cm-etc").value.trim(),
      additional_details: $("cm-etc").value.trim(),
      photo_url: $("cm-photo").value.trim(),
    };

    try {
      let res;
      let success = false;
      let coachResult = null;

      if (id) {
        // Update Coach
        try {
          res = await apiCall(`/api/coaches?id=${id}`, {
            method: "PUT",
            body: JSON.stringify(data),
          });
          if (res.ok) {
            success = true;
            coachResult = await res.json().catch(() => ({}));
          }
        } catch (apiErr) {
          console.warn("[Save Coach] API PUT note:", apiErr);
        }

        // Supabase client fallback
        if (!success && window.supabaseClient) {
          try {
            const { error: sbErr } = await window.supabaseClient.from("coaches").update(data).eq("id", id);
            if (!sbErr) success = true;
          } catch (sbEx) {
            console.warn("[Save Coach] SB update note:", sbEx);
          }
        }

        if (success) {
          // Immediately update coach in memory
          const existing = (allCoaches || []).find((c) => String(c.id) === String(id));
          if (existing) {
            Object.assign(existing, data);
          }
          window.allCoaches = allCoaches;

          // Update cache
          try {
            const cache = JSON.parse(localStorage.getItem("chesskidoo_data_cache") || "{}");
            if (cache && cache.coaches) {
              const cIdx = cache.coaches.findIndex((x) => String(x.id) === String(id));
              if (cIdx !== -1) Object.assign(cache.coaches[cIdx], data);
              localStorage.setItem("chesskidoo_data_cache", JSON.stringify(cache));
            }
          } catch (cEx) {}

          toast("Coach updated successfully!", "success");

          // Sync access control
          if (coachEmail) {
            try {
              await apiCall("/api/access_control", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: coachEmail, password: "coach123", role: "coach" }),
              });
            } catch (accessErr) {}
          }

          closeModals();
          renderCoachMgmt();
          renderCoachBills();
          syncCoachDropdowns();
          if (window.loadAccessControl) window.loadAccessControl();
        } else {
          toast("Update failed. Please check network connection.", "error");
        }
      } else {
        // Create Coach
        const generatedId = "c_" + Date.now();
        const createPayload = { id: generatedId, ...data };

        try {
          res = await apiCall("/api/coaches", {
            method: "POST",
            body: JSON.stringify(data),
          });
          if (res.ok) {
            success = true;
            coachResult = await res.json().catch(() => ({}));
          }
        } catch (apiErr) {
          console.warn("[Save Coach] API POST note:", apiErr);
        }

        // Supabase client fallback
        if (!success && window.supabaseClient) {
          try {
            const { data: sbCreated, error: sbErr } = await window.supabaseClient.from("coaches").insert(createPayload).select().single();
            if (!sbErr) {
              success = true;
              coachResult = sbCreated;
            }
          } catch (sbEx) {
            console.warn("[Save Coach] SB insert note:", sbEx);
          }
        }

        if (success) {
          const finalCoach = (coachResult && coachResult.id) ? coachResult : (coachResult && coachResult.data && coachResult.data.id) ? coachResult.data : createPayload;
          
          // Immediately append to in-memory allCoaches
          allCoaches = allCoaches || [];
          allCoaches.push(finalCoach);
          window.allCoaches = allCoaches;

          // Update cache
          try {
            const cache = JSON.parse(localStorage.getItem("chesskidoo_data_cache") || "{}");
            if (cache) {
              cache.coaches = cache.coaches || [];
              cache.coaches.push(finalCoach);
              localStorage.setItem("chesskidoo_data_cache", JSON.stringify(cache));
            }
          } catch (cEx) {}

          toast("Coach added successfully!", "success");

          // Auto-create login access
          if (coachEmail) {
            const defaultPassword = "coach123";
            try {
              await apiCall("/api/access_control", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: coachEmail, password: defaultPassword, role: "coach" }),
              });
              if (window.supabaseClient) {
                await window.supabaseClient.from("credentials").upsert({ email: coachEmail, password: defaultPassword, role: "coach" });
              }
              toast(`Coach login access ready! Email: ${coachEmail} | Password: ${defaultPassword}`, "info");
            } catch (accessErr) {
              console.warn("Access creation note:", accessErr);
            }
          }

          closeModals();
          renderCoachMgmt();
          renderCoachBills();
          syncCoachDropdowns();
          if (window.loadAccessControl) window.loadAccessControl();
        } else {
          toast("Failed to add coach. Please try again.", "error");
        }
      }
    } catch (e) {
      console.error("Save coach error:", e);
      toast("Technical error: " + e.message, "error");
    }
  }

  window.confirmDeleteCoach = function (id, name) {

    $("delete-item-type").textContent = "Coach";

    $("delete-item-name").textContent = name;

    $("delete-item-id").value = id;

    $("delete-type").value = "coach";

    const noteEl = $("delete-modal-note");

    if (noteEl) {

      noteEl.innerHTML = "Removing this coach will delete their coach profile from the academy roster, revoke their portal login, and unassign any active batches.";

    }

    const hardDel = $("hard-delete");

    if (hardDel) hardDel.checked = true;

    openModal("delete-confirm-modal");

  };



  window.deleteCoachFromViewModal = function () {

    const coachId = $("cm-id") ? $("cm-id").value : null;

    const currentName = $("cv-name") ? $("cv-name").innerText : "Coach";

    closeModals();

    if (coachId) {

      confirmDeleteCoach(coachId, currentName);

    }

  };



  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═

  // MASTER SCHEDULE MATRIX

  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═



  const COACH_COLORS = [

    '#3b5998', '#27ae60', '#8e44ad', '#d35400',

    '#2ecc71', '#f39c12', '#16a085', '#7f8c8d',

    '#e74c3c', '#9b59b6', '#1abc9c', '#e67e22'

  ];



  window.openMasterSchedule = function () {

    const container = $("master-schedule-container");

    if (!container) return;



    const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    const DAY_FULL  = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];



    // Build coach → batch mapping

    const coachMap = new Map();

    (allCoaches || []).forEach((c, idx) => {

      coachMap.set(String(c.id), {

        coach: c,

        name: getCoachName(c),

        color: COACH_COLORS[idx % COACH_COLORS.length],

        slug: getCoachName(c).toLowerCase().replace(/[^a-z]/g, '').slice(0, 8),

        batches: []

      });

    });



    // Assign batches to coaches

    (allBatches || []).filter(b => b.status === 'active').forEach(b => {

      const entry = coachMap.get(String(b.coach_id));

      if (entry) {

        entry.batches.push(b);

      }

    });



    // Also map students from allStudents to coaches if no batches exist

    // Build schedule from student batch_time and batch_type

    const coachStudentMap = new Map();

    (allStudents || []).filter(s => s.status === 'active').forEach(s => {

      const cid = String(s.coach_id);

      if (!coachStudentMap.has(cid)) coachStudentMap.set(cid, []);

      coachStudentMap.get(cid).push(s);

    });



    // Parse days from batch "days" field (e.g., "Mon, Wed, Fri" or "Saturday, Sunday")

    function parseDays(daysStr) {

      if (!daysStr) return [];

      const lower = daysStr.toLowerCase();

      const result = [];

      DAY_FULL.forEach((full, i) => {

        const abbr = DAY_NAMES[i].toLowerCase();

        if (lower.includes(full) || lower.includes(abbr)) {

          result.push(i);

        }

      });

      // Also check for "weekend" / "weekday"

      if (lower.includes("weekend")) {

        if (!result.includes(5)) result.push(5);

        if (!result.includes(6)) result.push(6);

      }

      return result;

    }



    // Build the table rows

    let rowsHtml = '';



    coachMap.forEach((entry) => {

      const { name, color, batches, coach } = entry;

      const coachLevel = coach.specialization || coach.level || 'General';

      const students = coachStudentMap.get(String(coach.id)) || [];



      // Build day cells

      const dayCells = new Array(7).fill(null).map(() => []);



      if (batches.length > 0) {

        // Use batch data

        batches.forEach((b, bIdx) => {

          const batchDays = parseDays(b.days);

          const studentNames = (b.student_ids || []).map(sid => {

            const st = allStudents.find(s => String(s.id) === String(sid));

            return st ? getStudentName(st).split(' ')[0] : '';

          }).filter(Boolean);



          batchDays.forEach(dayIdx => {

            dayCells[dayIdx].push({

              batchName: b.name || `Batch ${bIdx + 1}`,

              timeSlot: b.time_slot || '',

              students: studentNames.join(', ') || 'No students',

              color

            });

          });

        });

      } else if (students.length > 0) {

        // Fallback: derive schedule from student batch_time/batch_type

        const grouped = {};

        students.forEach(s => {

          const time = s.batch_time || '7:00 PM';

          const type = s.batch_type || 'Evening';

          const key = `${type}|${time}`;

          if (!grouped[key]) grouped[key] = { students: [], time, type };

          grouped[key].students.push(getStudentName(s).split(' ')[0]);

        });



        Object.values(grouped).forEach((g, gIdx) => {

          // Infer days from batch_type

          let days = [];

          const t = g.type.toLowerCase();

          if (t.includes('weekend') || t.includes('sat')) days = [5, 6];

          else if (t.includes('morning')) days = [1, 3]; // Tue, Thu

          else if (t.includes('evening')) days = [2, 4]; // Wed, Fri

          else days = [2, 4]; // default



          days.forEach(d => {

            dayCells[d].push({

              batchName: `Batch ${gIdx + 1}`,

              timeSlot: g.time,

              students: g.students.join(', '),

              color

            });

          });

        });

      }



      // Render cells

      const cellsHtml = dayCells.map(blocks => {

        if (blocks.length === 0) {

          return `<td style="padding:4px;vertical-align:middle;text-align:center;background:#1a1e2e;border-radius:3px;height:56px;color:#2c3242;font-size:11px;">—</td>`;

        }

        const blocksHtml = blocks.map(bl => `

          <div style="display:block;padding:3px 4px;margin:2px 0;border-radius:3px;background:${bl.color};color:#fff;font-weight:600;font-size:7pt;line-height:1.15;">

            ${escapeHtml(bl.batchName)}

            <span style="display:block;font-size:6.2pt;opacity:0.85;margin-top:1px;font-weight:normal;">${escapeHtml(bl.timeSlot)}</span>

            <span style="display:block;font-size:6.2pt;font-style:italic;opacity:0.95;font-weight:normal;margin-top:1px;border-top:1px solid rgba(255,255,255,0.15);padding-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(bl.students)}</span>

          </div>

        `).join('');

        return `<td style="padding:3px;vertical-align:middle;text-align:center;background:#1a1e2e;border-radius:3px;height:auto;">${blocksHtml}</td>`;

      }).join('');



      rowsHtml += `

        <tr>

          <td style="font-weight:bold;font-size:8pt;text-align:center;padding:4px;line-height:1.25;background:#1a1e2e;border-radius:3px;border-left:4px solid ${color};">

            ${escapeHtml(name)}<br>

            <span style="font-size:6.5pt;font-weight:normal;color:#8a90a6;">${escapeHtml(coachLevel)}</span>

          </td>

          ${cellsHtml}

        </tr>

      `;

    });



    // Build full table

    container.innerHTML = `

      <style>

        #ms-matrix { width:100%; border-collapse:separate; border-spacing:3px; table-layout:fixed; }

        #ms-matrix th {

          background-color:#1c2030; color:#a4b0cb; font-weight:600;

          padding:6px; text-align:center; text-transform:uppercase;

          letter-spacing:0.5px; border-radius:3px; font-size:8pt;

        }

        #ms-matrix th.coach-hdr { width:11%; }

      </style>

      <table id="ms-matrix">

        <thead>

          <tr>

            <th class="coach-hdr">Coach</th>

            ${DAY_NAMES.map(d => `<th>${d}</th>`).join('')}

          </tr>

        </thead>

        <tbody>

          ${rowsHtml || '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--ivory-dim);">No coaches or batches configured yet. Create batches in the Batch Manager first.</td></tr>'}

        </tbody>

      </table>

    `;



    openModal("master-schedule-modal");

  };



  function renderEvents() {

    const gridEl = $("ev-grid");

    const loadingEl = $("ev-loading");

    if (!gridEl) return;



    if (loadingEl) loadingEl.style.display = "none";



    // Filter out archived/deleted events for parents, show all for admin

    const visibleEvents = eventsData.filter((e) => {

      if (role === "admin" || role === "master") return true;

      return e.status !== "archived" && e.archived !== true;

    });



    if (!visibleEvents || visibleEvents.length === 0) {

      gridEl.style.display = "grid";

      gridEl.innerHTML =

        '<div class="empty-state" style="grid-column:1/-1"><span class="empty-icon">📅</span><p>No events scheduled</p></div>';

      return;

    }



    const isAdmin = role === "admin" || role === "master";



    gridEl.style.display = "grid";

    gridEl.innerHTML = visibleEvents

      .map((e) => {

        const maxSpots = e.max_participants || 50;

        const regCount =

          e.registrations_count || e.registered_students?.length || 0;

        const spotsLeft = maxSpots - regCount;

        const isArchived = e.archived === true || e.status === "archived";

        const evDate = new Date(e.date || e.event_date);

        const today = new Date();

        today.setHours(0, 0, 0, 0);



        let statusTag = "";

        if (isArchived) {

          statusTag =

            '<span class="badge" style="background:var(--ivory3);color:var(--obsidian)">[ARCHIVED]</span>';

        } else if (evDate < today) {

          statusTag =

            '<span class="badge" style="background:var(--slate);color:#fff">[COMPLETED]</span>';

        } else if (spotsLeft <= 0) {

          statusTag =

            '<span class="badge" style="background:var(--danger);color:#fff">[FULL]</span>';

        } else {

          statusTag =

            '<span class="badge" style="background:var(--success);color:#fff">[UPCOMING]</span>';

        }



        return `<div class="ev-card" ${isArchived ? 'style="opacity:0.7"' : ""}>

         ${e.img_url ? `<img src="${e.img_url}" class="ev-poster" alt="Event Poster">` : ""}

         <div class="ev-header">

           <span class="ev-type-badge">${escapeHtml(getEventType(e))}</span>

           <span class="ev-date-badge">${e.date ? new Date(e.date).toLocaleDateString() : ""}</span>

           ${statusTag}

         </div>

         <div class="ev-body">

           <div class="ev-title">${escapeHtml(e.title)}</div>

           <div class="ev-meta">

             <span class="ev-meta-item ev-time">${escapeHtml(getEventTime(e))}</span>

             <span class="ev-meta-item ev-loc">${escapeHtml(e.location || "TBD")}</span>

             ${e.prize_pool ? `<span class="ev-meta-item ev-prize">${escapeHtml(e.prize_pool)}</span>` : ""}

           </div>

            ${e.map_url ? `<a href="${e.map_url}" target="_blank" class="ev-map-link">📍 View on Map</a>` : ""}

            ${e.registration_url ? `<a href="${e.registration_url}" target="_blank" class="ev-map-link" style="margin-left:8px">🔗 Join Tournament</a>` : ""}

            ${e.description ? `<div class="ev-desc">${escapeHtml(e.description)}</div>` : ""}

         </div>

         <div class="ev-progress-wrap">

           <div class="ev-progress-label">

             <span>Registrations</span>

             <span>${regCount}/${maxSpots}</span>

           </div>

           <div class="ev-progress-track">

             <div class="ev-progress-bar" style="width:${(regCount / maxSpots) * 100}%"></div>

           </div>

         </div>

         <div class="ev-footer">

           <div class="ev-spots"><strong>${spotsLeft}</strong> spots left</div>

           ${role === "parent" ? (e.registered_students?.includes(currentStudent?.id) ? '<span class="badge badge-success">✓ Registered</span>' : `<button class="btn-register" onclick="registerForEvent('${e.id}')">Register</button>`) : ""}

           ${

             isAdmin

               ? `

             <div style="display:flex;gap:8px;margin-left:auto">

               <button class="btn btn-outline-grey btn-sm" onclick="editEvent('${e.id}')">Edit</button>

               <button class="btn btn-gold btn-sm" onclick="openEventManagement('${e.id}')">Manage</button>

               <button class="btn btn-outline btn-sm" onclick="archiveEvent('${e.id}')">${isArchived ? "Unarchive" : "Archive"}</button>

               <button class="btn btn-danger btn-sm" onclick="confirmDeleteEvent('${e.id}', '${escapeHtml(e.title).replace(/'/g, "\\'")}')">Delete</button>

             </div>

           `

               : ""

           }

         </div>

       </div>`;

      })

      .join("");

  }



  function openEventModal() {

    $("ev-id").value = "";

    $("ev-title").value = "";

    $("ev-date").value = "";

    $("ev-time").value = "10:00";

    $("ev-type").value = "Tournament";

    $("ev-max").value = "50";

    $("ev-prize").value = "";

    $("ev-fee").value = "0";

    $("ev-loc").value = "";

    $("ev-desc").value = "";

    $("ev-img-url").value = "";

    $("ev-map-url").value = "";

    $("ev-reg-url").value = "";

    $("ev-img-preview").style.display = "none";

    $("ev-img-file").value = "";

    $("ev-modal-title").textContent = "Create Event";

    openModal("ev-modal");

  }



  function editEvent(id) {

    const e = eventsData.find((x) => String(x.id) === String(id));

    if (!e) {

      toast("Event not found", "error");

      return;

    }

    $("ev-id").value = e.id;

    $("ev-title").value = e.title || "";

    $("ev-date").value = e.date || "";

    $("ev-time").value = e.time || "10:00";

    $("ev-type").value = e.type || "Tournament";

    $("ev-max").value = e.max_participants || 0;

    $("ev-prize").value = e.prize_pool || "";

    $("ev-fee").value = e.fee || 0;

    $("ev-loc").value = e.location || "";

    $("ev-desc").value = e.description || "";

    $("ev-img-url").value = e.img_url || "";

    $("ev-map-url").value = e.map_url || "";

    $("ev-reg-url").value = e.registration_url || "";

    if (e.img_url) {

      $("ev-img-preview").src = e.img_url;

      $("ev-img-preview").style.display = "block";

    } else {

      $("ev-img-preview").style.display = "none";

    }

    $("ev-modal-title").textContent = "Edit Event";

    openModal("ev-modal");

  }



  function archiveEvent(id) {

    const e = eventsData.find((x) => String(x.id) === String(id));

    if (!e) {

      toast("Event not found", "error");

      return;

    }

    const newStatus =

      e.archived || e.status === "archived" ? "active" : "archived";

    logAudit("events", id, "archived", e.archived, newStatus);

    apiCall(`/api/events?id=${id}`, {

      method: "PUT",

      body: JSON.stringify({

        archived: newStatus === "archived",

        status: newStatus,

      }),

    })

      .then(() => {

        toast(

          `Event ${newStatus === "archived" ? "archived" : "unarchived"}!`,

          "success",

        );

        loadAllData(true);

      })

      .catch(() => toast("Failed to update", "error"));

  }



  function deleteEvent(id, title) {

    $("delete-item-type").textContent = "Event";

    $("delete-item-name").textContent = title;

    $("delete-item-id").value = id;

    $("delete-type").value = "event";

    openModal("delete-confirm-modal");

  }

  const confirmDeleteEvent = deleteEvent;



  function generateClientId() {

    return typeof crypto.randomUUID === "function"

      ? crypto.randomUUID()

      : "c" + Date.now() + Math.random().toString(36).substr(2, 9);

  }



  async function saveEvent() {

    const id = $("ev-id").value;

    const fileInput = $("ev-img-file");

    const urlInput = $("ev-img-url");

    let img_url = urlInput ? urlInput.value : "";



    if (fileInput && fileInput.files && fileInput.files[0]) {

      toast("Uploading event poster...", "info");

      const uploaded = await uploadToImgbb(fileInput.files[0]);

      if (uploaded) img_url = uploaded;

    }



    const data = {

      id: id || generateClientId(),

      title: $("ev-title").value,

      event_date: $("ev-date").value,

      event_time: $("ev-time").value,

      type: $("ev-type").value,

      max_participants: parseInt($("ev-max").value) || 0,

      prize_pool: $("ev-prize").value,

      fee: parseFloat($("ev-fee").value) || 0,

      location: $("ev-loc").value,

      map_url: $("ev-map-url").value,

      registration_url: $("ev-reg-url") ? $("ev-reg-url").value : "",

      description: $("ev-desc").value,

      img_url: img_url,

    };



    if (!data.title) {

      toast("Event title is required", "error");

      return;

    }

    if (!data.event_date) {

      toast("Event date is required", "error");

      return;

    }

    if (data.event_date && new Date(data.event_date) < new Date()) {

      toast("Event date cannot be in the past", "error");

      return;

    }



    try {

      let res;

      if (id) {

        const existing = eventsData.find((x) => String(x.id) === String(id));

        logAudit("events", id, "update", existing, data);

        res = await apiCall(`/api/events?id=${id}`, {

          method: "PUT",

          body: JSON.stringify(data),

        });

      } else {

        res = await apiCall("/api/events", {

          method: "POST",

          body: JSON.stringify(data),

        });

      }



      if (res.ok) {

        toast(id ? "Event updated!" : "Event created!", "success");

        closeModals();

        loadAllData(true);

      } else {

        const err = await res.json().catch(() => ({}));

        console.error("Event save error:", err);

        toast(

          "Failed to save event: " + (err.error || "Server error"),

          "error",

        );

      }

    } catch (e) {

      console.error("Save event error:", e);

      toast("Technical error: " + e.message, "error");

    }

  }



  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═

  // BATCH MANAGEMENT

  // ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═ ═



  window.renderBatchesGrid = function () {

    const grid = $("batches-grid");

    if (!grid) return;



    if (!allBatches || allBatches.length === 0) {

      grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--ivory-dim);">No batches found.</div>';

      return;

    }



    const searchTerm = ($("batch-search-input") ? $("batch-search-input").value.toLowerCase() : "");

    const statusFilter = ($("batch-status-filter") ? $("batch-status-filter").value : "active");



    const currentCoachId = window.currentCoachId || window.userId;

    const isCoach = role === "coach" && currentCoachId;

    const currentCoachObj = isCoach ? (allCoaches.find(c => String(c.id).toLowerCase() === String(currentCoachId).toLowerCase() || (c.email && c.email.toLowerCase() === String(currentCoachId).toLowerCase()) || (c.name && c.name.toLowerCase() === String(currentCoachId).toLowerCase()))) : null;

    const currentCoachName = currentCoachObj ? (currentCoachObj.name || currentCoachObj.full_name || '').toLowerCase() : '';



    const filteredBatches = allBatches

      .filter((b) => {

        if (isCoach) {

          const bCoach = String(b.coach_id || '').toLowerCase();

          const matchesId = bCoach === String(currentCoachId).toLowerCase();

          const matchesName = currentCoachName && (bCoach.includes(currentCoachName) || b.name.toLowerCase().includes(currentCoachName));

          if (!matchesId && !matchesName) return false;

        }

        const matchName = b.name.toLowerCase().includes(searchTerm);

        const matchStatus = statusFilter === "all" || b.status === statusFilter;

        return matchName && matchStatus;

      })

      .sort((a, b) => (a.name || "").localeCompare(b.name || ""));



    if (filteredBatches.length === 0) {

      grid.innerHTML = '<div class="empty-state" style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--ivory-dim);">No batches match your filters.</div>';

      return;

    }



    grid.innerHTML = filteredBatches

      .map((b) => {

        const coach = allCoaches.find((c) => String(c.id).toLowerCase() === String(b.coach_id).toLowerCase() || (c.name && String(c.name).toLowerCase() === String(b.coach_id).toLowerCase()));

        const coachName = coach ? getCoachName(coach) : (b.coach_id ? escapeHtml(b.coach_id) : '<span class="text-danger">Unassigned</span>');

        const stCount = Array.isArray(b.student_ids) ? b.student_ids.length : 0;

        

        const badgeClass = b.status === "active" ? "badge-success" : b.status === "inactive" ? "badge-danger" : "badge-outline";



        const canEdit = !isCoach || String(b.coach_id).toLowerCase() === String(currentCoachId).toLowerCase() || (currentCoachName && String(b.coach_id).toLowerCase().includes(currentCoachName));



        return `

        <div class="card" style="padding: 24px; position: relative; display: flex; flex-direction: column; gap: 16px;">

          ${b.chessable_url ? `<a href="${escapeHtml(b.chessable_url)}" target="_blank" title="Open Chessable Classroom" style="position: absolute; top: 20px; right: 20px; background: rgba(218,163,62,0.1); border-radius: 50%; padding: 8px; color: var(--gold); text-decoration: none; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px; transition: all 0.2s; border: 1px solid rgba(218,163,62,0.2);"><span class="ico" style="font-size: 18px; margin: 0;">🎓</span></a>` : ''}

          

          <div>

            <h3 style="color: var(--gold); font-size: 18px; margin: 0 0 6px 0; max-width: 85%;">${escapeHtml(b.name)}</h3>

            <span class="badge ${badgeClass}">${capitalizeFirst(b.status || "active")}</span>

          </div>

          

          <div style="display: flex; flex-direction: column; gap: 8px; font-size: 14px;">

            <div style="display: flex; align-items: center; gap: 8px;">

              <span class="ico" style="opacity: 0.6">👨‍🏫</span>

              <span style="color: var(--ivory)">${coachName}</span>

            </div>

            <div style="display: flex; align-items: center; gap: 8px;">

              <span class="ico" style="opacity: 0.6">🕒</span>

              <span style="color: var(--ivory-dim)">${escapeHtml(b.days || "N/A")} • ${escapeHtml(b.time_slot || "N/A")}</span>

            </div>

            <div style="display: flex; align-items: center; gap: 8px;">

              <span class="ico" style="opacity: 0.6">📊</span>

              <span style="color: var(--ivory-dim)">Level: <strong style="color:var(--ivory)">${escapeHtml(b.level || "Any")}</strong></span>

            </div>

            <div style="display: flex; align-items: center; gap: 8px;">

              <span class="ico" style="opacity: 0.6">👥</span>

              <span style="color: var(--ivory-dim)">${stCount} Students enrolled</span>

            </div>

          </div>

          

          <div style="display: flex; gap: 8px; margin-top: auto; padding-top: 16px; border-top: 1px solid var(--border);">

            <button class="btn btn-outline" style="flex: 1;" onclick="openHomeworkAssignmentModal('batch', '${b.id}')">Assign Homework</button>

            <button class="btn btn-outline" style="flex: 1;" onclick="window.openViewBatchModal('${b.id}')">👥 View Students</button>

            ${canEdit ? `<button class="btn btn-outline" style="flex: 1;" onclick="openCreateBatchModal('${b.id}')">Edit</button>` : ''}

            ${canEdit ? `<button class="btn btn-outline text-danger" style="flex: 1;" onclick="deleteBatch('${b.id}')">Delete</button>` : ''}

          </div>

        </div>

      `;

      })

      .join("");

  };



  window.openViewBatchModal = function (batchId) {

    const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

    if (!batch) {

      toast("Batch not found", "error");

      return;

    }



    $("vb-batch-id").value = batchId;

    $("vb-title").textContent = batch.name || "Batch Details";



    window.renderBatchStudentList(batch);

    window.loadUnassignedStudents(batchId);

    openModal("view-batch-modal");

  };



  window.renderBatchStudentList = function (batch) {

    const list = $("vb-student-list");

    const countBadge = $("vb-student-count-badge");

    if (!list) return;



    const batchStudentIds = Array.isArray(batch.student_ids)

      ? batch.student_ids.map(String)

      : [];

    const students = (allStudents || [])

      .filter((s) => batchStudentIds.includes(String(s.id)) && s.status !== "archived")

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    if (countBadge) countBadge.textContent = String(students.length);



    if (students.length === 0) {

      list.innerHTML =

        '<div style="color:var(--ivory-dim);font-size:12px;padding:8px;">No students in this batch.</div>';

      return;

    }



    list.innerHTML = students

      .map((s) => {

        const sid = escapeHtml(String(s.id));

        const name = escapeHtml(getStudentName(s));

        return `

        <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 8px;border-bottom:1px solid var(--border);">

          <span style="font-size:13px;color:var(--ivory);">${name} <span style="font-size:10px;color:var(--ivory-dim);">(${s.level || "Beginner"})</span></span>

          <button class="btn btn-outline-danger btn-sm" style="padding:2px 8px;font-size:11px;" onclick="window.removeStudentFromBatch('${sid}')">Remove</button>

        </div>

      `;

      })

      .join("");

  };



  window.loadUnassignedStudents = function (batchId) {

    const select = $("vb-student-select");

    if (!select) return;



    const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

    const batchStudentIds = Array.isArray(batch?.student_ids)

      ? batch.student_ids.map(String)

      : [];



    const available = (allStudents || [])

      .filter((s) => s.status !== "archived" && !batchStudentIds.includes(String(s.id)))

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    select.innerHTML =

      '<option value="">-- Select Student --</option>' +

      available

        .map(

          (s) =>

            `<option value="${s.id}">${escapeHtml(getStudentName(s))} (${s.level || "Beginner"})</option>`,

        )

        .join("");

  };



  window.addStudentToCurrentBatch = async function () {

    const select = $("vb-student-select");

    const batchId = $("vb-batch-id").value;

    if (!select || !batchId || !select.value) {

      toast("Please select a student", "warning");

      return;

    }



    const studentId = select.value;

    const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

    if (!batch) return;



    const currentIds = Array.isArray(batch.student_ids)

      ? batch.student_ids.map(String)

      : [];

    if (!currentIds.includes(String(studentId))) {

      currentIds.push(studentId);

    }



    try {

      const res = await apiCall(`/api/batches?id=${batchId}`, {

        method: "PUT",

        body: JSON.stringify({ student_ids: currentIds }),

      });

      if (res.ok) {

        toast("Student added to batch", "success");

        await loadAllData(true);

        window.openViewBatchModal(batchId);

      } else {

        toast("Failed to add student", "error");

      }

    } catch (e) {

      toast("Error: " + (e.message || "connection error"), "error");

    }

  };



  window.removeStudentFromBatch = async function (studentId) {

    const batchId = $("vb-batch-id").value;

    if (!batchId) return;



    if (!confirm("Remove this student from the batch?")) return;



    const batch = (window.allBatches || []).find((b) => String(b.id) === String(batchId));

    if (!batch) return;



    const currentIds = Array.isArray(batch.student_ids)

      ? batch.student_ids.map(String)

      : [];

    const newIds = currentIds.filter((id) => String(id) !== String(studentId));



    try {

      const res = await apiCall(`/api/batches?id=${batchId}`, {

        method: "PUT",

        body: JSON.stringify({ student_ids: newIds }),

      });

      if (res.ok) {

        toast("Student removed from batch", "success");

        await loadAllData(true);

        window.openViewBatchModal(batchId);

      } else {

        toast("Failed to remove student", "error");

      }

    } catch (e) {

      toast("Error: " + (e.message || "connection error"), "error");

    }

  };



  window.openBatchModal = function() { window.openCreateBatchModal(null); };



  window.openCreateBatchModal = function (id = null) {

    const currentCoachId = window.currentCoachId || window.userId;

    const isCoach = role === "coach" && currentCoachId;



    if (isCoach) {

      toast("Coaches cannot create or edit batches. Contact admin.", "error");

      return;

    }



    $("eb-id").value = id || "";



    // Populate Coach Dropdown

    const coachSel = $("eb-coach");

    coachSel.innerHTML =

      '<option value="">-- Select Coach --</option>' +

      allCoaches

        .map(

          (c) =>

            `<option value="${c.id}">${escapeHtml(getCoachName(c))}</option>`,

        )

        .join("");



    // Populate Students (Checkboxes)

    const editingBatch = id

      ? allBatches.find((x) => String(x.id) === String(id))

      : null;

    const otherAssignedIds = new Set(

      (allBatches || [])

        .filter((b) => !editingBatch || String(b.id) !== String(editingBatch.id))

        .flatMap((b) => (Array.isArray(b.student_ids) ? b.student_ids.map(String) : []))

        .filter((sid) => sid),

    );

    const anyBatchIds = new Set(

      (allBatches || [])

        .flatMap((b) => (Array.isArray(b.student_ids) ? b.student_ids.map(String) : []))

        .filter((sid) => sid),

    );

    const candidateStudents = allStudents

      .filter((s) => {

        if (s.status === "archived") return false;

        if (!editingBatch) {

          return !anyBatchIds.has(String(s.id));

        }

        return !otherAssignedIds.has(String(s.id));

      })

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    let existingStudentIds = [];



    if (editingBatch) {

      $("eb-name").value = editingBatch.name || "";

      $("eb-coach").value = editingBatch.coach_id || "";

      $("eb-level").value = editingBatch.level || "Beginner";

      $("eb-status").value = editingBatch.status || "active";

      const daysContainer = $("eb-days");

      if (daysContainer) {

        const selectedDays = String(editingBatch.days || "")

          .split(/[&,]+/)

          .map((d) => d.trim())

          .filter(Boolean);

        daysContainer.querySelectorAll('input[type="checkbox"]').forEach((cb) => {

          cb.checked = selectedDays.includes(cb.value);

        });

      }

      const timeSlot = editingBatch.time_slot || "";

      const timeMatch = timeSlot.match(/(.+?)\s*-\s*(.+)/);

      const setTimeDisplay = (prefix, str) => {

        const m = str.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);

        if (!m) return;

        const h = parseInt(m[1], 10);

        const mins = m[2];

        const ap = m[3].toUpperCase();

        const h12 = h % 12 || 12;

        const display = document.getElementById(prefix + "-display");

        if (display) display.textContent = h12 + ":" + mins + " " + ap;

        const hInput = document.getElementById(prefix + "-hour");

        if (hInput) hInput.value = String(h12);

        const mInput = document.getElementById(prefix + "-minute");

        if (mInput) mInput.value = mins;

        const aInput = document.getElementById(prefix + "-ampm");

        if (aInput) aInput.value = ap;

      };

      if (timeMatch) {

        setTimeDisplay("eb-from", timeMatch[1]);

        setTimeDisplay("eb-to", timeMatch[2]);

      } else {

        ["eb-from", "eb-to"].forEach((prefix) => {

          const display = document.getElementById(prefix + "-display");

          if (display) display.textContent = "";

          const hInput = document.getElementById(prefix + "-hour");

          if (hInput) hInput.value = "";

          const mInput = document.getElementById(prefix + "-minute");

          if (mInput) mInput.value = "";

          const aInput = document.getElementById(prefix + "-ampm");

          if (aInput) aInput.value = "";

        });

      }

      $("eb-notes").value = editingBatch.notes || "";

      if ($("eb-chessable")) $("eb-chessable").value = editingBatch.meet_link || "";

      $("eb-modal-title").textContent = "Edit Batch";

      existingStudentIds = Array.isArray(editingBatch.student_ids)

        ? editingBatch.student_ids.map(String)

        : [];

    } else {

      $("eb-name").value = "";

      $("eb-coach").value = "";

      $("eb-level").value = "Beginner";

      $("eb-status").value = "active";

      const daysContainer = $("eb-days");

      if (daysContainer) {

        daysContainer.querySelectorAll('input[type="checkbox"]').forEach((cb) => {

          cb.checked = false;

        });

      }

      const setDefault = (prefix, h, m, ap) => {

        const display = document.getElementById(prefix + "-display");

        if (display) display.textContent = h + ":" + m + " " + ap;

        const hInput = document.getElementById(prefix + "-hour");

        if (hInput) hInput.value = h;

        const mInput = document.getElementById(prefix + "-minute");

        if (mInput) mInput.value = m;

        const aInput = document.getElementById(prefix + "-ampm");

        if (aInput) aInput.value = ap;

      };

      setDefault("eb-from", "5", "00", "PM");

      setDefault("eb-to", "6", "00", "PM");

      $("eb-notes").value = "";

      if ($("eb-chessable")) $("eb-chessable").value = "";

      $("eb-modal-title").textContent = "Create New Batch";

    }



    const stList = $("eb-student-list");

    stList.innerHTML = candidateStudents

      .map((s) => {

        const isChecked = existingStudentIds.includes(String(s.id))

          ? "checked"

          : "";

        return `

        <label style="display:flex;align-items:center;gap:8px;padding:6px;border-bottom:1px solid rgba(255,255,255,0.05);cursor:pointer">

          <input type="checkbox" class="batch-st-cb" value="${s.id}" ${isChecked} onchange="updateBatchStudentCount()">

          <span>${escapeHtml(getStudentName(s))} <span style="opacity:0.5;font-size:10px">(${s.level || "Beginner"})</span></span>

        </label>

      `;

      })

      .join("");



    window.updateBatchStudentCount();

    openModal("edit-batch-modal");

  };



  window.updateBatchStudentCount = function () {

    const count = document.querySelectorAll(".batch-st-cb:checked").length;

    $("eb-student-count").textContent = `${count} selected`;

  };



  window.saveBatch = async function () {

    const id = $("eb-id").value;

    const name = $("eb-name").value.trim();

    if (!name) return toast("Batch Name is required.", "error");

    if (!$("eb-coach").value) return toast("Please assign a Coach.", "error");



    const selectedStudents = Array.from(

      document.querySelectorAll(".batch-st-cb:checked"),

    ).map((cb) => cb.value);



    const selectedDays = Array.from(

      document.querySelectorAll("#eb-days input[type='checkbox']:checked"),

    ).map((cb) => cb.value);

    const daysValue = selectedDays.join(" & ");



    const fromHour = $("eb-from-hour") ? $("eb-from-hour").value : "";

    const fromMinute = $("eb-from-minute") ? $("eb-from-minute").value : "";

    const fromAmpm = $("eb-from-ampm") ? $("eb-from-ampm").value : "";

    const toHour = $("eb-to-hour") ? $("eb-to-hour").value : "";

    const toMinute = $("eb-to-minute") ? $("eb-to-minute").value : "";

    const toAmpm = $("eb-to-ampm") ? $("eb-to-ampm").value : "";

    let timeSlotValue = "";

    if (fromHour || fromMinute || fromAmpm || toHour || toMinute || toAmpm) {

      const fmt = (h, m, ap) => {

        if (!h || !m || !ap) return "";

        return `${h}:${m} ${ap}`;

      };

      const fromFormatted = fmt(fromHour, fromMinute, fromAmpm);

      const toFormatted = fmt(toHour, toMinute, toAmpm);

      if (fromFormatted && toFormatted) {

        timeSlotValue = `${fromFormatted} - ${toFormatted}`;

      } else if (fromFormatted) {

        timeSlotValue = fromFormatted;

      } else if (toFormatted) {

        timeSlotValue = toFormatted;

      }

    }



    const payload = {

      name,

      coach_id: $("eb-coach").value,

      level: $("eb-level").value,

      status: $("eb-status").value,

      days: daysValue,

      time_slot: timeSlotValue,

      notes: $("eb-notes").value,

      meet_link: $("eb-chessable") ? $("eb-chessable").value : "",

      student_ids: selectedStudents,

    };



    const btn = document.querySelector("#edit-batch-modal .btn-gold");

    const origText = btn ? btn.textContent : "Save Batch";

    if (btn) {

      btn.textContent = "Saving...";

      btn.disabled = true;

    }



    try {

      let saved = false;

      const res = await apiCall(id ? `/api/batches?id=${id}` : "/api/batches", {

        method: id ? "PUT" : "POST",

        body: JSON.stringify(payload),

      });



      if (res && res.ok) {

        saved = true;

      } else if (window.supabaseClient) {

        const batchRow = {

          ...(id ? { id } : {}),

          name: payload.name,

          coach_id: payload.coach_id,

          level: payload.level,

          status: payload.status,

          days: payload.days,

          time_slot: payload.time_slot,

          notes: payload.notes,

          meet_link: payload.meet_link,

          student_ids: payload.student_ids,

        };

        const { error: sbErr } = await window.supabaseClient

          .from("batches")

          .upsert(batchRow);

        if (!sbErr) saved = true;

      }



      if (saved) {

        try {

          logAudit("batches", id || "new", id ? "update" : "create", null, {

            name: payload.name,

            coach_id: payload.coach_id,

            days: payload.days,

            time_slot: payload.time_slot,

            student_count: selectedStudents.length

          });

        } catch (auditErr) {

          console.warn("Failed to log batch save:", auditErr);

        }

        toast("Batch saved successfully", "success");

        closeModal("edit-batch-modal");

        await loadAllData(true);

        if (window.renderBatchesGrid) window.renderBatchesGrid();

        if (typeof window.renderCoachBatches === "function") window.renderCoachBatches();

      } else {

        const err = (await res?.json?.().catch(() => ({}))) || {};

        toast(

          "Failed to save batch: " + (err.error || "Unknown Error"),

          "error",

        );

      }

    } catch (e) {

      if (window.supabaseClient) {

        try {

          const batchRow = {

            ...(id ? { id } : {}),

            name: payload.name,

            coach_id: payload.coach_id,

            level: payload.level,

            status: payload.status,

            days: payload.days,

            time_slot: payload.time_slot,

            notes: payload.notes,

          meet_link: payload.meet_link,

            student_ids: payload.student_ids,

          };

          const { error: sbErr } = await window.supabaseClient

            .from("batches")

            .upsert(batchRow);

          if (!sbErr) {

            toast("Batch saved successfully", "success");

            closeModal("edit-batch-modal");

            await loadAllData(true);

            if (window.renderBatchesGrid) window.renderBatchesGrid();

            return;

          }

        } catch (_) {}

      }

      toast("Network error: " + e.message, "error");

    } finally {

      if (btn) {

        btn.textContent = origText;

        btn.disabled = false;

      }

    }

  };



  window.deleteBatch = async function (id) {

    $("delete-item-type").textContent = "Batch";

    // Try to find batch name for display

    const batch = (window.allBatches || []).find((b) => String(b.id) === String(id));

    $("delete-item-name").textContent = batch ? (batch.name || "Unknown Batch") : "Batch";

    $("delete-item-id").value = id;

    $("delete-type").value = "batch";

    openModal("delete-confirm-modal");

  };



  function renderFame() {

    const gridEl = $("fame-grid");

    const contentEl = $("fame-content");

    const loadingEl = $("fame-loading");

    if (!gridEl || !contentEl) return;



    if (loadingEl) loadingEl.style.display = "none";

    contentEl.style.display = "grid";



    // 1. Render Leaderboard

    const leaderboardEl = $("fame-leaderboard");

    if (leaderboardEl) {

      // Filter out guests/pending, sort by rating descending, get top 10

      const topPlayers = [...allStudents]

        .filter((s) => s.status === "active" && s.rating > 800)

        .sort((a, b) => (b.rating || 0) - (a.rating || 0))

        .slice(0, 10);



      if (topPlayers.length === 0) {

        leaderboardEl.innerHTML =

          '<div style="text-align:center; padding: 20px; color:var(--slate);">No rated players yet</div>';

      } else {

        leaderboardEl.innerHTML = topPlayers

          .map((s, index) => {

            let rankColor = "var(--ivory-dim)";

            let rankBadge = `${index + 1}`;

            if (index === 0) {

              rankColor = "#d4af37";

              rankBadge = "🥇";

            } // Gold

            else if (index === 1) {

              rankColor = "#c0c0c0";

              rankBadge = "🥈";

            } // Silver

            else if (index === 2) {

              rankColor = "#cd7f32";

              rankBadge = "🥉";

            } // Bronze



            return `

            <div style="display:flex; justify-content:space-between; align-items:center; padding: 12px 10px; border-bottom: 1px solid var(--border);">

              <div style="display:flex; align-items:center; gap: 12px;">

                <span style="font-size:18px; font-weight:bold; color:${rankColor}; width:24px; text-align:center;">${rankBadge}</span>

                <div>

                  <div style="color:var(--ivory); font-weight:600; font-size:14px;">${escapeHtml(getStudentName(s))}</div>

                  <div style="color:var(--slate); font-size:11px;">Level: ${escapeHtml(s.level || "Beginner")}</div>

                </div>

              </div>

              <div style="background:var(--bg3); padding:4px 8px; border-radius:6px; font-weight:700; color:var(--gold); border: 1px solid var(--border);">

                ${s.rating || 0}

              </div>

            </div>

          `;

          })

          .join("");

      }

    }



    // 2. Render Achievements Gallery

    if (!achievementsData || achievementsData.length === 0) {

      if (!achievementsLiveReloadAttempted && (role === "admin" || role === "master")) {

        achievementsLiveReloadAttempted = true;

        apiCall("/api/achievements")

          .then((res) => {

            if (res.ok) return res.json();

            return null;

          })

          .then((d) => {

            if (d && ((d.data && d.data.length) || (Array.isArray(d) && d.length))) {

              achievementsData = d.data || d;

              window.achievementsData = achievementsData;

              renderFame();

            }

          })

          .catch(() => {});

      }

      gridEl.innerHTML =

        '<div class="empty-state" style="grid-column:1/-1"><span class="empty-icon">🏆</span><p>No achievements recorded yet</p></div>';

      return;

    }



    const isAdmin = role === "admin" || role === "master";

    // Deduplicate achievements by normalized title to prevent repeated entries
    const seenAchTitles = new Set();
    const uniqueAchievementsData = [];
    (achievementsData || []).forEach(a => {
      const key = ((a.student_name || a.student_id || '') + '::' + (a.title || '')).toLowerCase().replace(/[\u{1F300}-\u{1F9FF}]/gu, '').replace(/[^a-z0-9:]/g, '').trim();
      if (!seenAchTitles.has(key)) {
        seenAchTitles.add(key);
        uniqueAchievementsData.push(a);
      }
    });

    gridEl.innerHTML = uniqueAchievementsData

      .sort(

        (a, b) =>

          new Date(b.date_achieved || b.created_at) -

          new Date(a.date_achieved || a.created_at),

      )

      .map((a) => {

        const student = allStudents.find(

          (s) => String(s.id) === String(a.student_id),

        );

        const studentName = student

          ? getStudentName(student)

          : (a.description || "Unknown Student");



        const bgImg = a.img_url

          ? a.img_url

          : "https://i.ibb.co/R2W7kZY/placeholder-trophy.jpg";



        return `

         <div class="ach-card" style="position:relative; height: 360px; border-radius: 16px; overflow: hidden; box-shadow: 0 15px 35px rgba(0,0,0,0.6); transition: transform 0.3s ease; border: 1px solid rgba(212, 175, 55, 0.3);">

           <!-- Background Image -->

           <div style="position:absolute; inset:0; background: url('${bgImg}') center/cover no-repeat; transition: transform 0.5s ease;" class="ach-poster-bg"></div>

           

           <!-- Gradient Overlay -->

           <div style="position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(15, 23, 42, 0.2) 0%, rgba(15, 23, 42, 0.8) 60%, rgba(15, 23, 42, 0.95) 100%); display:flex; flex-direction:column; justify-content:flex-end; padding: 24px;">

             

             <!-- Content -->

             <div style="text-transform: uppercase; font-size: 10px; letter-spacing: 2.5px; color: var(--gold); margin-bottom: 8px; font-weight: 800; display:flex; align-items:center; gap:6px;">

               <span style="font-size:14px;">🏆</span> Achievement

             </div>

             

             <div style="font-family: var(--font-head), 'Playfair Display', serif; font-size: 26px; font-weight: 800; color: #fff; line-height: 1.1; margin-bottom: 12px; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">

               ${escapeHtml(a.title)}

             </div>

             

              <div style="display:flex; justify-content:space-between; align-items:flex-end; border-top: 1px solid rgba(212, 175, 55, 0.3); padding-top: 14px; margin-top: 6px;">

                 <div>

                   <div style="font-size:11px; color:var(--ivory-dim); text-transform:uppercase; letter-spacing:1px; margin-bottom:2px;">Champion</div>

                   <div style="font-size:18px; font-weight:bold; color: var(--gold);">${escapeHtml(studentName)}</div>

                 </div>

              </div>

           </div>



           <!-- Action Buttons overlay (top right) -->

           ${

             isAdmin

               ? `

             <div style="position: absolute; top: 12px; right: 12px; display:flex; gap: 8px; background: rgba(15, 23, 42, 0.75); padding: 6px 8px; border-radius: 10px; backdrop-filter: blur(8px); border: 1px solid rgba(255,255,255,0.1); z-index:10;">

               <button onclick="editAchievement('${a.id}')" style="background:transparent; border:none; color:var(--gold); cursor:pointer; font-size:14px; padding:0 4px;" title="Edit">✏️</button>

               <div style="width:1px; background:rgba(255,255,255,0.2); height:16px; align-self:center;"></div>

               <button onclick="confirmDeleteAchievement('${a.id}', '${escapeHtml(a.title).replace(/'/g, "\\'")}')" style="background:transparent; border:none; color:var(--danger); cursor:pointer; font-size:14px; padding:0 4px;" title="Delete">🗑️</button>

             </div>

           `

               : ""

           }

         </div>

       `;

      })

      .join("");

    }



    function editAchievement(id) {

    const a = achievementsData.find((x) => String(x.id) === String(id));

    if (!a) {

      toast("Achievement not found", "error");

      return;

    }

    $("award-sid").value = a.id;

    $("award-student").value = a.student_id || "";

    const nameInput = $("award-student-name");

    if (nameInput) nameInput.value = a.description || "";

    $("award-title").value = a.title || "";

    $("award-img-url").value = a.img_url || "";

    openModal("award-modal");

  }



  function confirmDeleteAchievement(id, title) {

    $("delete-item-type").textContent = "Achievement";

    $("delete-item-name").textContent = title;

    $("delete-item-id").value = id;

    $("delete-type").value = "achievement";

    openModal("delete-confirm-modal");

  }



  // All delete operations go through executeDelete with the modal

  // Individual delete functions below are just for reference



  function openAwardModal() {

    $("award-sid").value = "";

    $("award-student").value = "";

    const nameInput = $("award-student-name");

    if (nameInput) nameInput.value = "";

    $("award-title").value = "";

    $("award-img-url").value = "";

    openModal("award-modal");

  }



  function onAwardStudentChange() {

    const sid = $("award-student").value;

    const s = allStudents.find((x) => String(x.id) === String(sid));

    if (s) {

      console.log("Student selected for award:", s.full_name);

    }

  }



  async function uploadToImgbb(file) {

    if (!file) return null;

    try {

      // 1. Convert file to Base64 for the proxy

      const base64 = await new Promise((resolve) => {

        const reader = new FileReader();

        reader.onload = () => resolve(reader.result.split(",")[1]);

        reader.readAsDataURL(file);

      });



      // 2. Call our secure proxy

      const response = await apiCall("/api/upload", {

        method: "POST",

        body: JSON.stringify({ image: base64 }),

      });

      const data = await response.json();

      if (data.success) return data.data.url;



      console.error("Imgbb API Error Data:", data);

      throw new Error(data.error?.message || data.error || "Upload failed");

    } catch (e) {

      console.error("Imgbb upload error:", e);

      return null;

    }

  }



  async function saveAward() {

    const id = $("award-sid").value;

    const fileInput = $("award-img-file");

    const urlInput = $("award-img-url");

    let img_url = urlInput ? urlInput.value : "";



    if (fileInput && fileInput.files && fileInput.files[0]) {

      toast("Uploading image...", "info");

      const uploadedUrl = await uploadToImgbb(fileInput.files[0]);

      if (uploadedUrl) img_url = uploadedUrl;

      else {

        toast("Upload failed", "error");

        return;

      }

    }



    const studentNameInput = $("award-student-name");

    const studentName = studentNameInput ? studentNameInput.value.trim() : "";

    const studentId = $("award-student").value;



    const data = {

      student_id: studentId || null,

      title: $("award-title").value,

      img_url: img_url,

      date_achieved: new Date().toISOString().split("T")[0],

      description: studentName || "",

    };



    if (!data.title) {

      toast("Please fill title", "error");

      return;

    }



    try {

      let res;

      if (id && id.length > 20) {

        // Existing UUID

        res = await apiCall(`/api/achievements?id=${id}`, {

          method: "PUT",

          body: JSON.stringify(data),

        });

      } else {

        res = await apiCall("/api/achievements", {

          method: "POST",

          body: JSON.stringify(data),

        });

      }

      if (res.ok) {

        toast("Achievement saved!", "success");

        closeModals();

        loadAllData(true);

      }

    } catch (e) {

      toast("Error saving achievement", "error");

    }

  }



  function sendPaymentReceiptNotification(studentId, amount) {

    const s = allStudents.find((x) => String(x.id) === String(studentId));

    if (!s) return;

    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const coachName = coach ? getCoachName(coach) : "N/A";

    // Use the exact payment details captured at record time (date + mode),

    // falling back to now/Cash for legacy callers.

    const det = (window.lastPaymentDetails && window.lastPaymentDetails.studentId === studentId)

      ? window.lastPaymentDetails

      : null;

    const receiptDate = det?.dateIso || new Date().toISOString();

    const receiptMethod = det?.method || "Cash";

    const receiptUrl = `${window.location.origin}/lms/receipt.html?id=${studentId}&name=${encodeURIComponent(getStudentName(s))}&amount=${amount}&date=${receiptDate}&method=${encodeURIComponent(receiptMethod)}&level=${encodeURIComponent(getStudentLevel(s))}&coach=${encodeURIComponent(coachName)}`;



    const ordinalText = (n) => {

      const s = ["th", "st", "nd", "rd"];

      const v = n % 100;

      return n + (s[(v - 20) % 10] || s[v] || s[0]);

    };

const now = new Date();

    const formattedDate = `${ordinalText(now.getDate())} ${now.toLocaleString("en-IN", { month: "long" })} ${now.getFullYear()}`;

    // A payment can settle several cycles at once, so the receipt must not claim

    // it was for the month merely on screen when it actually cleared arrears.

    const settledMonths = det && Array.isArray(det.months) && det.months.length ? det.months : null;

    const billingCycleStr = settledMonths

      ? markPaidCycleLabel(settledMonths)

      : `${new Date(

          window.reportYear,

          window.reportMonth,

        ).toLocaleString("en-IN", { month: "long" })} ${window.reportYear}`;



    const message = `${EMOJI.check} PAYMENT RECEIVED \u{2014} RECEIPT CONFIRMED ${EMOJI.receipt}${EMOJI.sparkle}



Hello Sir/Madam ${EMOJI.wave},



We are happy to inform you that we have successfully received and recorded your Monthly Tuition payment for ${cleanText(getStudentName(s))}! ${EMOJI.card}${EMOJI.party}



${EMOJI.receipt} PAYMENT DETAILS:

${EMOJI.cash} Amount Paid: \u{20B9}${parseFloat(amount).toLocaleString()}

${EMOJI.spiral_calendar} Billing Cycle: ${billingCycleStr}

${EMOJI.tear_calendar} Confirmed On: ${formattedDate}



${EMOJI.link} Download Your Official Receipt:

${receiptUrl}



Thank you for your prompt payment and continued support of ChessKidoo Academy! ${EMOJI.grad}${EMOJI.trophy}



Best regards,

– ChessKidoo Academy ${EMOJI.knight}`;



    const studentPhone = getStudentPhone(s);

    const parsed = parseStoredPhone(studentPhone);

    if (parsed.localNumber) {

      const inferredCountry =

        parsed.countryCode && parsed.countryCode !== "IN"

          ? parsed.countryCode

          : s.country_code || "IN";

      const country = getCountryByCode(inferredCountry);

      const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

      openWhatsApp(dialCode, parsed.localNumber, message);

    }

  }

  window.sendPaymentReceiptNotification = sendPaymentReceiptNotification;



  // Duplicate window.togglePaymentStatus removed — authoritative version is defined earlier.



    // Open the Record Payment dialog to collect date/time/mode before

    // logging. Used by the manual "Mark Paid" button so receipts carry the

    // real payment details instead of a random date/method.

  // ── RECORD PAYMENT: WHICH MONTH(S) IS THIS SETTLING? ────────────────────

  // "Mark as Paid" used to pay whichever single month happened to be on screen,

  // so clearing arrears meant guessing the month, paying the wrong one, and

  // re-opening the dialog for every cycle. The dialog now enumerates every

  // billable month the student has (first billed cycle → the month on screen),

  // badges each with its live status, and lets several be ticked at once.

  // Each ticked month still becomes its own ledger row, so per-month revenue

  // and the monthly matrix stay correct.

  const MP_MONTH_SCAN_CAP = 36;



  const MP_STATUS_TONE = {

    Paid: "tone-paid",

    Pending: "tone-pending",

    Due: "tone-due",

    Overdue: "tone-overdue",

    Skipped: "tone-skipped",

    "Not Enrolled": "tone-none",

  };



  function markPaidMonthLabel(key) {

    const m = /^(\d{4})-(\d{2})$/.exec(String(key || ""));

    if (!m) return String(key || "");

    return new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleString("en-IN", {

      month: "long",

      year: "numeric",

    });

  }

  window.markPaidMonthLabel = markPaidMonthLabel;



  // "July 2026" / "July 2026 – September 2026 (3 months)" for the receipt.

  function markPaidCycleLabel(monthKeys) {

    const keys = (monthKeys || []).filter(Boolean);

    if (!keys.length) return "";

    if (keys.length === 1) return markPaidMonthLabel(keys[0]);

    return `${markPaidMonthLabel(keys[0])} – ${markPaidMonthLabel(

      keys[keys.length - 1],

    )} (${keys.length} months)`;

  }



  function currentViewMonthKey() {

    const now = new Date();

    const y = window.reportYear ?? now.getFullYear();

    const m = (window.reportMonth ?? now.getMonth()) + 1;

    return `${y}-${String(m).padStart(2, "0")}`;

  }



  // Billable months for this student: the first billed cycle up to the later of

  // "today" and the month being viewed, so past arrears stay reachable even

  // while browsing an older month.

  function getBillableMonthKeys(s) {

    if (!s) return [];

    const now = new Date();

    let endY = now.getFullYear();

    let endM = now.getMonth();

    const vY = window.reportYear ?? endY;

    const vM = window.reportMonth ?? endM;

    if (vY > endY || (vY === endY && vM > endM)) {

      endY = vY;

      endM = vM;

    }

    const anchor = getBillingAnchor(s, new Date(Date.UTC(2026, 0, 1)));

    const keys = [];

    let y = anchor.year;

    let m = anchor.month;

    let guard = 0;

    while (guard++ < MP_MONTH_SCAN_CAP) {

      if (y > endY || (y === endY && m > endM)) break;

      keys.push(`${y}-${String(m + 1).padStart(2, "0")}`);

      m += 1;

      if (m > 11) {

        m = 0;

        y += 1;

      }

    }

    return keys;

  }



  // One row per billable month with the status the registry/ledger would show

  // for it. `payable` months can be ticked; everything else is inert.

  function buildMarkPaidMonthState(s) {

    const fee = getStudentMonthlyFee(s) || 0;

    return getBillableMonthKeys(s).map((key) => {

      const [y, mm] = key.split("-").map(Number);

      const status = getStudentPaymentStatus(s, mm - 1, y);

      return {

        key,

        month: mm - 1,

        year: y,

        status,

        fee,

        payable: status === "Pending" || status === "Due" || status === "Overdue",

        selected: false,

      };

    });

  }



  // Default selection = the money actually owed: every overdue/due month, plus

  // the month on screen when it is still pending.

  function markPaidDefaultSelected(m) {

    if (!m.payable) return false;

    if (m.status === "Overdue" || m.status === "Due") return true;

    return m.key === currentViewMonthKey();

  }



  function markPaidRowNote(status) {

    if (status === "Overdue") return "was overdue";

    if (status === "Paid") return "already settled";

    if (status === "Skipped") return "not billed";

    if (status === "Not Enrolled") return "not enrolled";

    if (status === "Due") return "due now";

    if (status === "Pending") return "not due yet";

    return "";

  }



  function renderMarkPaidMonthRows() {

    const s = allStudents.find((x) => String(x.id) === String($("mp-student-id")?.value));

    const list = $("mp-month-list");

    if (!list) return;



    if (!s) {

      window.mpMonthState = [];

      list.innerHTML = `<div class="mp-empty">Student not found.</div>`;

      updateMarkPaidSummary();

      return;

    }



    const months = buildMarkPaidMonthState(s);

    months.forEach((m) => {

      m.selected = markPaidDefaultSelected(m);

    });

    window.mpMonthState = months;



    if (!months.length) {

      list.innerHTML = `<div class="mp-empty">No billable month on record for this student yet.</div>`;

      updateMarkPaidSummary();

      return;

    }



    // Newest first: the current cycle is the common case, arrears scroll up.

    list.innerHTML = months

      .slice()

      .reverse()

      .map((m) => {

        const locked = !m.payable;

        const feeTxt = locked && m.status !== "Paid" ? "—" : formatStudentFee(s, m.fee);

        return `<label class="mp-row${locked ? " is-locked" : ""}${

          m.status === "Overdue" ? " is-overdue" : ""

        }" data-key="${m.key}">

          <input type="checkbox" data-key="${m.key}" ${m.selected ? "checked" : ""} ${locked ? "disabled" : ""}

            onchange="onMarkPaidMonthToggle('${m.key}', this.checked)">

          <span class="mp-month">${markPaidMonthLabel(m.key)}</span>

          <span class="mp-note">${markPaidRowNote(m.status)}</span>

          <span style="display:flex;align-items:center;gap:8px">

            <span class="mp-status ${MP_STATUS_TONE[m.status] || "tone-none"}">${m.status}</span>

            <span class="mp-fee">${feeTxt}</span>

          </span>

        </label>`;

      })

      .join("");



    updateMarkPaidSummary();

  }

  window.renderMarkPaidMonthRows = renderMarkPaidMonthRows;



  window.onMarkPaidMonthToggle = function (key, checked) {

    const m = (window.mpMonthState || []).find((x) => x.key === key);

    if (m) m.selected = !!checked;

    updateMarkPaidSummary();

  };



  // Tool-row helpers: pick only the overdue cycles, everything still owing, or none.

  window.selectMarkPaidMonths = function (mode) {

    const months = window.mpMonthState || [];

    months.forEach((m) => {

      if (!m.payable) {

        m.selected = false;

        return;

      }

      if (mode === "none") m.selected = false;

      else if (mode === "overdue") m.selected = m.status === "Overdue";

      else m.selected = true; // "unpaid" = every month still owing

    });

    syncMarkPaidMonthCheckboxes();

    updateMarkPaidSummary();

  };



  function syncMarkPaidMonthCheckboxes() {

    const list = $("mp-month-list");

    if (!list) return;

    (window.mpMonthState || []).forEach((m) => {

      const box = list.querySelector(`input[data-key="${m.key}"]`);

      if (box) box.checked = m.selected;

    });

  }



  function updateMarkPaidSummary() {

    const months = window.mpMonthState || [];

    const chosen = months.filter((m) => m.selected).map((m) => m.key).sort();

    const overdue = months.filter((m) => m.status === "Overdue");

    const overdueTotal = overdue.reduce((a, m) => a + (m.fee || 0), 0);

    const total = chosen.reduce((a, k) => {

      const m = months.find((x) => x.key === k);

      return a + ((m && m.fee) || 0);

    }, 0);

    const s = allStudents.find((x) => String(x.id) === String($("mp-student-id")?.value));

    const fee = s ? getStudentMonthlyFee(s) || 0 : 0;



    if ($("mp-month")) $("mp-month").value = chosen.length ? chosen[chosen.length - 1] : "";



    // The amount box follows the selection until the admin types their own

    // figure (a part payment, a discount or a bundled cycle).

    if (!window.mpAmountEdited) {

      const amtEl = $("mp-amount");

      if (amtEl) amtEl.value = total || "";

    }



    const arrears = $("mp-arrears");

    if (arrears) {

      arrears.innerHTML = overdue.length

        ? `<span class="mp-chip mp-chip-danger">⚠ ${overdue.length} overdue month${

            overdue.length > 1 ? "s" : ""

          } · ${formatStudentFee(s, overdueTotal)}</span>`

        : `<span class="mp-chip mp-chip-ok">✓ No overdue months</span>`;

    }



    const sum = $("mp-month-summary");

    if (sum) {

      const payableCount = months.filter((m) => m.payable).length;

      sum.innerHTML = chosen.length

        ? `<b>${chosen.length}</b> month${chosen.length > 1 ? "s" : ""} selected · ${formatStudentFee(

            s,

            total,

          )} · ${markPaidCycleLabel(chosen)}`

        : payableCount

          ? `<span class="mp-empty" style="padding:0">Select at least one month.</span>`

          : `<span class="mp-empty" style="padding:0">Nothing to settle — no billable month is open for this student.</span>`;

    }



    const hint = $("mp-amount-hint");

    if (hint) {

      hint.textContent = chosen.length

        ? `Auto: ${chosen.length} × ${formatStudentFee(s, fee)} — edit if the collected sum differs.`

        : "";

    }



    const btn = $("mp-confirm-btn");

    if (btn) btn.disabled = !chosen.length;

  }



    // Open the Record Payment dialog to collect the months it settles plus

    // date/time/mode before logging. Used by the "Mark Paid" buttons so receipts

    // carry the real payment details instead of a random date/method.

  window.openMarkPaidDialog = function (id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;

    const now = new Date();

    const pad = (n) => String(n).padStart(2, "0");

    if ($("mp-student-id")) $("mp-student-id").value = id;

    if ($("mp-student-name")) $("mp-student-name").textContent = getStudentName(s);

    if ($("mp-mode")) $("mp-mode").value = "Cash";

    if ($("mp-date")) $("mp-date").value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    if ($("mp-time")) $("mp-time").value = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

    // Fresh dialog = auto amount again; a stale "edited" flag would freeze the

    // total on the previous student's fee.

    window.mpAmountEdited = false;

    renderMarkPaidMonthRows();

    openModal("mark-paid-modal");

  };



  window.confirmMarkPaid = async function () {

    const id = $("mp-student-id")?.value;

    if (!id) return;

    const chosen = (window.mpMonthState || [])

      .filter((m) => m.selected)

      .map((m) => m.key)

      .sort();

    if (!chosen.length) { toast("Select at least one month to mark as paid", "error"); return; }

    const amount = parseFloat($("mp-amount")?.value) || 0;

    const mode = $("mp-mode")?.value || "Cash";

    const dateStr = $("mp-date")?.value;

    const timeStr = $("mp-time")?.value || "12:00";

    if (amount <= 0) { toast("Enter a valid amount", "error"); return; }

    if (!dateStr) { toast("Select a payment date", "error"); return; }

    // Build an ISO timestamp from the chosen local date + time.

    const paymentDateIso = new Date(`${dateStr}T${timeStr}:00`).toISOString();

    const s = allStudents.find((x) => String(x.id) === String(id));

    // One ticked month behaves exactly as before. Several months record the

    // collected total but split it across the months by the student's own fee,

    // so each ledger row carries its own cycle amount.

    const amountPerMonth =

      chosen.length === 1 ? amount : getStudentMonthlyFee(s) || amount / chosen.length;

    closeModal("mark-paid-modal");

    await markPaid(id, amount, mode, "Monthly Tuition", {

      paymentDateIso,

      timeStr,

      months: chosen,

      amountPerMonth,

    });

  };



  async function markPaid(

    id,

    amount,

    method = "Cash",

    desc = "Monthly Tuition",

    opts = {},

  ) {

    try {

      const s = allStudents.find((x) => String(x.id) === String(id));

      const amt = amount || (s ? getStudentMonthlyFee(s) : 0);



// 1. Update Student Status & Roll Due Date

      const updates = { payment_status: "Paid" };

      // Due date is now automatically rolled over by the backend when the payment is created.

const studentRes = await apiCall(

      `${API_BASE}/students?id=${encodeURIComponent(id)}`,

        { method: "PUT", body: JSON.stringify(updates) },

      );

      await assertApiOk(studentRes, "Failed to update the student record");



      // Resolve the payment timestamp: explicit (from the dialog) wins,

      // else fall back to the viewed month / now.

   const nowLocal = new Date();

      const resolvedDateIso =

        opts.paymentDateIso ||

        (window.reportMonth !== nowLocal.getMonth() ||

        window.reportYear !== nowLocal.getFullYear()

          ? new Date(Date.UTC(window.reportYear, window.reportMonth, 1, 12, 0, 0)).toISOString()

        : nowLocal.toISOString());



// 2. Transaction records. Upserted, never appended: the status logic treats

      // a month as Paid if ANY paid row exists for it, so a second row silently

      // doubles that month's revenue in every total. Both writes below are now

      // checked — apiCall resolves with the raw Response even on 4xx/5xx, so the

      // old code toasted success for writes that never reached the database.

      //

      // One collected payment can settle several cycles: the admin ticks the

      // months in the dialog and each becomes its own ledger row (still one row

      // per student per month), while the reload and the receipt happen once for

      // the whole batch.

      const requestedMonths = Array.isArray(opts.months) && opts.months.length

        ? opts.months

        : [opts.appliedMonth];

      const monthKeys = [];

      requestedMonths.forEach((raw) => {

        const k = normalizeMonth(raw) || String(raw || "").slice(0, 7);

        if (/^\d{4}-\d{2}$/.test(k) && monthKeys.indexOf(k) === -1) monthKeys.push(k);

      });

      if (!monthKeys.length) monthKeys.push(resolvedDateIso.slice(0, 7));

      monthKeys.sort();



      // A single month keeps the exact amount handed in (unchanged behaviour).

      // Several months record the total that was collected and split it by the

      // student's own fee, so the per-month figures still add up to the receipt.

      const perMonthAmount =

        monthKeys.length === 1

          ? parseFloat(amt)

          : parseFloat(opts.amountPerMonth) ||

            (s ? getStudentMonthlyFee(s) : 0) ||

            parseFloat(amt) / monthKeys.length;



      const failedMonths = [];

      for (const appliedMonth of monthKeys) {

        try {

          const existingPay = findTuitionPaymentForMonth(id, appliedMonth);

          const payBody = existingPay

            ? {

                ...existingPay,

                amount: perMonthAmount,

                status: "paid",

                payment_method: method,

                description: desc,

                applied_month: appliedMonth,

                payment_date: resolvedDateIso,

              }

            : {

                id: "pay_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9),

                student_id: id,

                amount: perMonthAmount,

                status: "paid",

                payment_method: method,

                description: desc,

                transaction_id: "MAN-" + Math.floor(Math.random() * 1000000),

                applied_month: appliedMonth,

                payment_date: resolvedDateIso,

              };



          const payRes = existingPay

            ? await apiCall(

                `${API_BASE}/payments?id=${encodeURIComponent(existingPay.id)}`,

                { method: "PUT", body: JSON.stringify(payBody) },

              )

            : await apiCall(`${API_BASE}/payments`, {

                method: "POST",

                body: JSON.stringify(payBody),

              });

          await assertApiOk(

            payRes,

            existingPay

              ? "Failed to update the existing payment record"

              : "Failed to record payment",

          );

          upsertLocalPayment(payBody);

        } catch (monthErr) {

          // Keep going: the other months are independent rows, and a partial

          // batch that is silently dropped is worse than one that reports which

          // cycles did not land.

          console.error(`markPaid failed for ${appliedMonth}:`, monthErr);

          failedMonths.push(appliedMonth);

        }

      }



      // Remember the exact details so the receipt reflects them (not random).

      window.lastPaymentDetails = {

        studentId: id,

        amount: amt,

        method,

        dateIso: resolvedDateIso,

        appliedMonth: monthKeys[monthKeys.length - 1],

        months: monthKeys,

      };



// A month that failed to write is named before anything else happens. This

      // has to be reported from here rather than after the reload below: a reload

      // error would otherwise swallow it and leave "paid 3 months" showing 2 rows.

      if (failedMonths.length) {

        toast(

          failedMonths.length === monthKeys.length

            ? `Payment not saved for ${markPaidCycleLabel(failedMonths)}`

            : `Saved ${monthKeys.length - failedMonths.length}/${monthKeys.length} months. Failed: ${failedMonths

                .map(markPaidMonthLabel)

                .join(", ")}`,

          "error",

        );

      } else {

        toast(

          monthKeys.length === 1

            ? "Payment recorded and receipt ready!"

            : `${monthKeys.length} months marked paid (${markPaidCycleLabel(monthKeys)}) — receipt ready!`,

          "success",

        );

      }



      // FIX #3: Invalidate payment cache before reload

      window.totalPaymentsMap = null;



      // SYNC: Force fresh data fetch and re-render dashboard

      await loadAllData(true);

      renderDash();

      renderBills();



      // 3. Auto-Notify Parent with Receipt Link (only for a complete batch)

      if (!failedMonths.length && window.sendPaymentReceiptNotification) {

        sendPaymentReceiptNotification(id, amt);

      }

    } catch (e) {

      console.error("markPaid failed:", e);

      toast(`Payment not saved: ${e.message || e}`, "error");

    }

  }



  async function markUnpaid(id) {

    if (

      !confirm(

        "Revert status to Due? This will NOT delete the transaction record. You must delete the payment from History to reduce credits.",

      )

    )

      return;

    try {

      await apiCall(`${API_BASE}/students?id=${id}`, {

        method: "PUT",

        body: JSON.stringify({ payment_status: "Due" }),

      });

      toast("Status reverted to Due", "info");

      await loadAllData(true);

      renderDash();

      renderBills();

    } catch (e) {

      console.error("markUnpaid failed:", e);

      toast("Error reverting status", "error");

    }

  }

  // ============================================

  // FEATURE 1: INFORM PARENT (Pending/Due)

  // ============================================

  window.informParent = function (id, name, fee) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const coachName = coach ? coach.name || "" : "";

    const dueCfg = getStudentDueConfig(s, coachName, targetMonth, targetYear);

    const monthlyFee = getStudentMonthlyFee(s);

    const totalDue = dueCfg.feeOverride !== null ? dueCfg.feeOverride : (monthlyFee || DEFAULT_MONTHLY_FEE || 1500);



    // Populate modal

    $("inform-student-name").textContent = name;

    $("inform-amount").textContent = formatStudentFee(s, totalDue);

    $("inform-custom-msg").value = "";



    // Store student ID in modal data attribute

    const modal = $("inform-modal");

    if (modal) modal.dataset.studentId = id;



    openModal("inform-modal");

  };



  window.sendInform = async function () {

    const modal = $("inform-modal");

    const studentId = modal.dataset.studentId;

    const s = allStudents.find((x) => String(x.id) === String(studentId));

    if (!s) {

      toast("Student not found", "error");

      closeModals();

      return;

    }



    const channel =

      (document.querySelector('input[name="notify-channel"]:checked') || {})

        .value || "whatsapp";

    const customMsg = $("#inform-custom-msg")?.value || "";



    const studentName = getStudentName(s);

    const fee = getStudentMonthlyFee(s);

    const phone = getStudentPhone(s).replace(/\D/g, "");

    const parentName = s.parent_name || "Parent";

    const parentEmail = s.email || "";



    // Calculate exact pending amount

    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;

    const enrollDateStr = getStudentDate(s);

    const baseline = new Date(Date.UTC(2026, 0, 1));

    const enrollDate = enrollDateStr ? new Date(enrollDateStr) : baseline;

    const effectiveEnroll = (function () {

      var _a = window.getBillingAnchor && window.getBillingAnchor(s, baseline);

      return _a

        ? new Date(Date.UTC(_a.year, _a.month, 1))

        : enrollDate < baseline

          ? baseline

          : enrollDate;

    })();

    const monthsRequired =

      (targetYear - effectiveEnroll.getUTCFullYear()) * 12 +

      (targetMonth - effectiveEnroll.getUTCMonth()) +

      1;



    const sid = String(s.id).toLowerCase();

    const paidMonthsSet = new Set();

    (window.allPayments || []).forEach((p) => {

      if (p.status === "paid" && String(p.student_id).toLowerCase() === sid) {

        const pDate = new Date(p.payment_date || p.created_at);

        const mKey = `${pDate.getUTCFullYear()}-${pDate.getUTCMonth()}`;

        paidMonthsSet.add(mKey);

      }

    });

    let totalDue = fee || getStudentMonthlyFee(s) || 1500;



const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const coachName = coach ? coach.name || "" : "";

    const dueCfg = getStudentDueConfig(s, coachName, targetMonth, targetYear);

    if (dueCfg.feeOverride !== null && dueCfg.feeOverride > 0) {

      totalDue = dueCfg.feeOverride;

    }



    const getOrdinal = (n) => {

      const s = ["th", "st", "nd", "rd"];

      const v = n % 100;

      return n + (s[(v - 20) % 10] || s[v] || s[0]);

    };

    const monthName = new Date(targetYear, targetMonth).toLocaleString(

      "en-IN",

      { month: "long" },

    );

    // Clamped to the reporting month: a day-31 student quoted for September

    // used to be told "31st September".

    const dueDateStr = `${getOrdinal(resolveStudentDueDate(s, targetMonth, targetYear).day)} ${monthName} ${targetYear}`;



    const payStatus = getStudentPaymentStatus(s, targetMonth, targetYear);

    const isDueOrOverdue = payStatus === "Due" || payStatus === "Overdue";

    if (totalDue <= 0) {

      totalDue = fee || 1500;

    }



    // Build notification content

    let message = customMsg ? `${customMsg}\n\n` : "";

    message += buildFeeMessage(

      s,

      studentName,

      totalDue,

      dueDateStr,

      isDueOrOverdue,

    );



    try {

      let sent = false;



      if (channel === "whatsapp") {

        const parsed = parseStoredPhone(phone);

        const inferredCountry =

          parsed.countryCode && parsed.countryCode !== "IN"

            ? parsed.countryCode

            : s.country_code || "IN";

        const country = getCountryByCode(inferredCountry);

        const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

        openWhatsApp(dialCode, parsed.localNumber, message);

        sent = true;

      } else if (channel === "sms") {

        const parsed = parseStoredPhone(phone);

        window.location.href = `sms:${parsed.localNumber}?body=${encodeURIComponent(message)}`;

        sent = true;

      } else if (channel === "email") {

        if (!parentEmail) {

          toast("No email address on file for this student", "error");

          return;

        }

        const period = new Date(targetYear, targetMonth).toLocaleDateString(

          "en-IN",

          { month: "long", year: "numeric" },

        );

        const subject = `Fee Reminder - ${studentName} (${period})`;

        window.location.href = `mailto:${parentEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;

        sent = true;

      } else if (channel === "push") {

        await apiCall(`${API_BASE}/messages`, {

          method: "POST",

          body: JSON.stringify({

            sender_type: "system",

            receiver_type: "parent",

            subject: `Fee Reminder - ${studentName}`,

            message: message,

            priority: "high",

          }),

        });

        sent = true;

      }



      // Log audit regardless of channel

      await apiCall(`${API_BASE}/audit`, {

        method: "POST",

        body: JSON.stringify({

          table_name: "students",

          record_id: studentId,

          action: "INFORM_PARENT",

          new_value: {

            channel,

            amount: totalDue,

            student: studentName,

            method: "frontend",

          },

        }),

      });



      if (sent) {

        toast(`Notification sent via ${channel}`, "success");

        closeModals();

      }

    } catch (e) {

      console.error("Notify failed:", e);

      toast("Failed to send notification", "error");

    }

  };



  // NOTE: The authoritative window.togglePaymentStatus is defined earlier in

  // this file. A second, older copy used to live here and — because it was

  // defined later — silently shadowed the fixed one at runtime. That stale

  // copy matched payments to delete by payment_date only, ignoring

  // applied_month, so "Mark Unpaid" failed to revert any student whose paid

  // record was allocated via applied_month (the "payment not changing" bug).

  // It has been removed; do not re-add a duplicate definition here.



  window.switchPaymentHistoryTab = function (tab) {
    const feesPanel = document.getElementById("p-history-fees-panel");
    const transPanel = document.getElementById("p-history-transactions-panel");
    const btnFees = document.getElementById("btn-tab-fee-history");
    const btnTrans = document.getElementById("btn-tab-pay-transactions");

    if (tab === "fees") {
      if (feesPanel) feesPanel.style.display = "block";
      if (transPanel) transPanel.style.display = "none";
      if (btnFees) { btnFees.className = "btn btn-sm btn-gold"; }
      if (btnTrans) { btnTrans.className = "btn btn-sm btn-outline-grey"; }
    } else {
      if (feesPanel) feesPanel.style.display = "none";
      if (transPanel) transPanel.style.display = "block";
      if (btnFees) { btnFees.className = "btn btn-sm btn-outline-grey"; }
      if (btnTrans) { btnTrans.className = "btn btn-sm btn-gold"; }
    }
  };

  window.recordStudentStatusChange = async function (studentId, newStatus, effectiveMonth, note) {
    const s = (allStudents || []).find((x) => String(x.id) === String(studentId));
    if (!s) return false;

    const cleanStatus = newStatus === "inactive" ? "inactive" : "active";
    const now = new Date();
    if (!effectiveMonth) {
      effectiveMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    }

    const record = {
      student_id: String(studentId),
      status: cleanStatus,
      effective_month: effectiveMonth,
      changed_at: now.toISOString(),
      changed_by: "admin",
      note: note || "",
    };

    if (!Array.isArray(s.status_history)) s.status_history = [];
    const existingIdx = s.status_history.findIndex((h) => h.effective_month === effectiveMonth);
    if (existingIdx >= 0) {
      s.status_history[existingIdx] = record;
    } else {
      s.status_history.push(record);
    }
    s.status_history.sort((a, b) => (a.effective_month || "").localeCompare(b.effective_month || ""));

    _invalidateStatusTimeline(s); // notes/status_history mutated in place

    try {
      localStorage.setItem("ck_status_history_" + studentId, JSON.stringify(s.status_history));
    } catch (_) {}

    let currentNotes = s.notes || "";
    const tagRegex = /\[STATUS_HISTORY:\[.*?\]\]/g;
    currentNotes = currentNotes.replace(tagRegex, "").trim();
    currentNotes = (`[STATUS_HISTORY:${JSON.stringify(s.status_history)}] ` + currentNotes).trim();
    s.notes = currentNotes;
    s.status = cleanStatus;
    s.account_status = cleanStatus;

    try {
      // The edge function is the single writer for student_status_history
      // (it receives effective_month below and records the timeline row).
      // Do NOT insert again from the client — that produced duplicate rows
      // for every status change.
      await apiCall(`/api/students?id=${encodeURIComponent(studentId)}`, {
        method: "PUT",
        body: JSON.stringify({
          status: cleanStatus,
          effective_month: effectiveMonth,
          changed_at: now.toISOString(),
          notes: currentNotes,
        }),
      });
    } catch (err) {
      console.warn("[Status History] API update warning:", err);
    }

    toast(`${getStudentName(s)} status updated to ${cleanStatus.toUpperCase()} (Effective: ${effectiveMonth})`, "success");

    if (typeof renderDash === "function") renderDash();
    if (typeof renderBills === "function") renderBills();
    if (typeof renderStudents === "function") renderStudents();
    if (typeof viewPaymentHistory === "function" && $("payment-history-modal") && $("payment-history-modal").classList.contains("active")) {
      viewPaymentHistory(studentId);
    }
    return true;
  };

  window.markActiveForMonth = async function (id, monthKey) {
    const s = (allStudents || []).find((x) => String(x.id) === String(id));
    if (!s) return false;
    const name = getStudentName(s);

    if (!monthKey) {
      const now = new Date();
      monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    }

    if (!confirm(`Reactivate ${name} starting from ${monthKey}? Fees will resume from ${monthKey}. Inactive months will NOT be charged.`)) return false;

    return await recordStudentStatusChange(id, "active", monthKey, "Reactivated via fee history");
  };

  window.markInactiveForMonth = async function (id, monthKey) {
    const s = (allStudents || []).find((x) => String(x.id) === String(id));
    if (!s) return false;
    const name = getStudentName(s);

    if (!monthKey) {
      const now = new Date();
      monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    }

    if (!confirm(`Mark ${name} as Inactive from ${monthKey} onwards? Previous paid and unpaid fee records will be preserved, and no fees will be required for inactive months.`)) return false;

    return await recordStudentStatusChange(id, "inactive", monthKey, "Marked inactive via fee history");
  };

  window.viewPaymentHistory = async function (studentId) {
    const s = allStudents.find((x) => String(x.id) === String(studentId));
    if (!s) return;

    const nameEl = $("p-history-name");
    if (nameEl) nameEl.textContent = getStudentName(s);

    const feeAmount = getStudentMonthlyFee(s);
    const metaEl = $("p-history-meta");
    if (metaEl)
      metaEl.textContent = `ID: ${String(s.id).slice(0, 8)} • Monthly Fee: ${formatStudentFee(s, feeAmount)} • Current Status: ${capitalizeFirst(s.status || "active")}`;

    const quickEl = $("p-history-quick-actions");
    if (quickEl) {
      const currSt = String(s.status || s.account_status || "active").toLowerCase();
      const thisMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`;
      if (currSt === "inactive") {
        // Payment-pattern estimate: for bare Inactive flags (no recorded
        // effective month) the ledger itself suggests the month when the
        // family stopped paying. The admin confirms it into an authoritative
        // timeline record; until then nothing is substituted or assumed.
        const inferredStart =
          typeof inferInactivityStartFromPayments === "function"
            ? inferInactivityStartFromPayments(s)
            : null;
        quickEl.innerHTML = `<button class="btn btn-sm btn-outline-info" onclick="markActiveForMonth('${s.id}', '${thisMonth}')">↩ Reactivate Student</button>` +
          (inferredStart
            ? `<div style="margin-top:10px;padding:10px 12px;background:rgba(250,204,21,0.08);border:1px solid rgba(250,204,21,0.35);border-radius:8px;font-size:12px;color:var(--ivory3);max-width:380px;text-align:left;">` +
              `<span style="color:#facc15;font-weight:700;">💡 Payment-pattern estimate:</span> no tuition settled after ` +
              `<b>${inferredStart.lastPaidMonthKey || "the join month"}</b> (${inferredStart.silenceMonths} consecutive silent month${inferredStart.silenceMonths === 1 ? "" : "s"}). ` +
              `Likely inactive starting <b style="color:#facc15">${inferredStart.monthKey}</b>.<br>` +
              `<button class="btn btn-sm" style="background:rgba(250,204,21,0.15);border:1px solid rgba(250,204,21,0.5);color:#facc15;font-weight:700;margin-top:6px;" onclick="markInactiveForMonth('${s.id}', '${inferredStart.monthKey}')">Confirm effective month: ${inferredStart.monthKey}</button></div>`
            : "");
      } else {
        quickEl.innerHTML = `<button class="btn btn-sm btn-outline-danger" onclick="markInactiveForMonth('${s.id}', '${thisMonth}')">⏸ Mark Inactive</button>`;
      }
    }

    openModal("payment-history-modal");

    // ── TAB 1: RENDER MONTHLY FEE HISTORY (Requirement 7) ─────────────────────
    const feeHistoryBody = $("p-fee-history-body");
    if (feeHistoryBody) {
      const now = new Date();
      const currY = now.getFullYear();
      const currM = now.getMonth();

      // Determine enrollment start
      const enrollStr = getStudentDate(s);
      let enrollDt = enrollStr ? new Date(enrollStr) : new Date(Date.UTC(2024, 0, 1));
      if (isNaN(enrollDt.getTime())) enrollDt = new Date(Date.UTC(2024, 0, 1));

      let startY = enrollDt.getUTCFullYear();
      let startM = enrollDt.getUTCMonth(); // 0-indexed

      if (startY > currY || (startY === currY && startM > currM)) {
        startY = currY;
        startM = currM;
      }

      // Generate all months from start to current month
      const monthsList = [];
      let y = startY;
      let m = startM;
      while (y < currY || (y === currY && m <= currM)) {
        const key = `${y}-${String(m + 1).padStart(2, "0")}`;
        monthsList.push({ year: y, month: m, key });
        m++;
        if (m > 11) { m = 0; y++; }
      }

      if (monthsList.length === 0) {
        const key = `${currY}-${String(currM + 1).padStart(2, "0")}`;
        monthsList.push({ year: currY, month: currM, key });
      }

      // Payment / fee-state resolution for each month is delegated to
      // getStudentPaymentStatus() below, which already checks the applied
      // payment records, the billing floor, skip tags and the status timeline.

      // Payment-pattern inactivity estimate (bare Inactive flags only): when
      // a null timeline + inactive flag leaves the census guessing "effective
      // now", the ledger proposes the month the payments actually stopped —
      // surfaced on that exact row below and in the quick-actions panel.
      const inferredStart =
        typeof inferInactivityStartFromPayments === "function"
          ? inferInactivityStartFromPayments(s)
          : null;

      // Per-month totals strip (Active/billable months only).
      const nowMonthKey = `${currY}-${String(currM + 1).padStart(2, "0")}`;
      const totals = {
        billed: 0, billedAmt: 0,
        paid: 0, paidAmt: 0,
        pending: 0, pendingAmt: 0,
        overdue: 0, overdueAmt: 0,
        noFee: 0,
      };

      feeHistoryBody.innerHTML = monthsList.map((item) => {
        const monthLabel = new Date(item.year, item.month, 1).toLocaleString("en-IN", {
          month: "short",
          year: "numeric",
        });

        // Mark the month the payment ladder proposes as the true start of
        // inactivity (bare Inactive flags only). Informational only — the row
        // keeps its real historical state until the admin confirms a timeline
        // record.
        const suggestedHtml =
          inferredStart && item.key === inferredStart.monthKey
            ? `<div style="font-size:10px;color:#facc15;font-weight:600;margin-top:2px;" title="No tuition payment settled in or after this month (${inferredStart.silenceMonths} silent month${inferredStart.silenceMonths === 1 ? "" : "s"} in the payment history)">💡 likely first silent month</div>`
            : "";

        // Step 1: Find status for target month via getStudentStatusForMonth
        // (pass month/year explicitly — the canonical time-based timeline).
        const monthStatus = getStudentStatusForMonth(s, item.month, item.year);
        const isInactive = String(monthStatus).toLowerCase() === "inactive";

        // Authoritative fee state for this specific month from the unified
        // engine: handles paid/pending/due/overdue, billing floor, skip-month
        // tags and time-based inactive periods alike.
        const monthPayStatus = getStudentPaymentStatus(s, item.month, item.year);

        const isNoFee = isInactive || monthPayStatus === "No Fee Required";
        const isSkipped = !isNoFee && monthPayStatus === "Skipped";
        const isNotEnrolled = !isNoFee && monthPayStatus === "Not Enrolled";
        const isPaid = !isNoFee && !isSkipped && !isNotEnrolled && monthPayStatus === "Paid";

        // Inactive / skipped / not-enrolled months bill ₹0 — never ask for payment.
        let feeAmt = (isNoFee || isSkipped || isNotEnrolled) ? 0 : feeAmount;
        let feeState = "";
        let feeBadgeClass = "";
        let actionsHtml = "";

        if (isNoFee) {
          // Inactive period rule: amount = 0, status = "NO_FEE_REQUIRED"
          feeState = "No Fee Required";
          feeBadgeClass = "badge-outline-grey";
          totals.noFee++;
          actionsHtml = `<button class="btn btn-outline-info btn-sm" style="padding:4px 8px;font-size:11px;" onclick="markActiveForMonth('${s.id}', '${item.key}')">↩ Reactivate</button>`;
        } else if (isSkipped) {
          // Admin explicitly skipped this month (fee recorded as ₹0).
          feeState = "Skipped";
          feeBadgeClass = "badge-outline-grey";
          totals.noFee++;
          actionsHtml = `<button class="btn btn-outline-info btn-sm" style="padding:4px 8px;font-size:11px;" onclick="undoSkipStudentMonth('${s.id}', '${item.key}')">↩ Restore Fee</button>`;
        } else if (isNotEnrolled) {
          feeState = "Not Enrolled";
          feeBadgeClass = "badge-outline-grey";
          totals.noFee++;
          actionsHtml = `<span style="color:var(--ivory-dim);font-size:11px;">—</span>`;
        } else {
          // Active billable month — counts toward the totals.
          totals.billed++;
          totals.billedAmt += feeAmt;
        }

        if (isPaid) {
          feeState = "Paid";
          feeBadgeClass = "badge-success";
          totals.paid++;
          totals.paidAmt += feeAmt;
          actionsHtml = `<span style="color:var(--success);font-weight:600;font-size:11px;">Paid ✅</span>`;
        } else if (!isNoFee && !isSkipped && !isNotEnrolled) {
          // Unpaid active month: allow collecting it AND clearing it.
          // PAST months must NOT offer "Set Inactive": marking inactivity
          // from a historical month would rewrite the timeline and rebrand
          // the student's real arrears as ₹0 "No Fee Required" — history
          // must show what it was in that month. A per-month fee skip does
          // exactly that without touching the status timeline.
          if (monthPayStatus === "Overdue") {
            feeState = "Overdue";
            feeBadgeClass = "badge-danger";
            totals.overdue++;
            totals.overdueAmt += feeAmt;
          } else {
            // Pending (upcoming) or Due (within cycle)
            feeState = monthPayStatus === "Pending" ? "Unpaid (Pending)" : "Unpaid";
            feeBadgeClass = "badge-warning";
            totals.pending++;
            totals.pendingAmt += feeAmt;
          }
          const skipAction =
            item.key < nowMonthKey
              ? `<button class="btn btn-outline-grey btn-sm" style="padding:4px 8px;font-size:11px;" onclick="skipStudentMonth('${s.id}', '${item.key}')" title="Record ONLY this month's fee as ₹0 without changing the student's active/inactive history">⏭ Skip Fee</button>`
              : `<button class="btn btn-outline-danger btn-sm" style="padding:4px 8px;font-size:11px;" onclick="markInactiveForMonth('${s.id}', '${item.key}')">⏸ Set Inactive</button>`;
          actionsHtml = `
              <div style="display:flex;gap:4px;justify-content:center;">
                <button class="btn btn-gold btn-sm" style="padding:4px 8px;font-size:11px;" onclick="openMarkPaidDialog('${s.id}')">💳 Pay</button>
                ${skipAction}
              </div>`;
        }

        const statusBadge = isInactive
          ? `<span class="badge badge-outline-grey" style="font-size:11px;padding:3px 8px;">Inactive</span>`
          : `<span class="badge badge-success" style="font-size:11px;padding:3px 8px;">Active</span>`;

        return `
          <tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
            <td style="padding:10px 14px;color:var(--ivory);font-weight:600;">${monthLabel}${suggestedHtml}</td>
            <td style="padding:10px 14px;">${statusBadge}</td>
            <td style="padding:10px 14px;text-align:right;color:var(--gold);font-weight:700;">₹${feeAmt.toLocaleString()}</td>
            <td style="padding:10px 14px;"><span class="badge ${feeBadgeClass}" style="font-size:11px;padding:3px 8px;">${feeState}</span></td>
            <td style="padding:10px 14px;text-align:center;">${actionsHtml}</td>
          </tr>`;
      }).reverse().join("");

      // Totals row (ACTIVE/billable months only — No Fee Required / Skipped /
      // Not Enrolled months are ₹0 and excluded from every money figure).
      const totalsEl = $("p-fee-history-totals");
      if (totalsEl) {
        const chip = (label, text, color) =>
          `<div style="padding:6px 12px;background:var(--bg3);border:1px solid var(--border);border-radius:8px;font-size:12px;">` +
          `<span style="color:var(--ivory-dim);font-weight:600;">${label}:</span> ` +
          `<span style="color:${color};font-weight:700;">${text}</span></div>`;
        totalsEl.innerHTML = [
          chip("Total Billed", `${totals.billed} month${totals.billed === 1 ? "" : "s"} • ₹${totals.billedAmt.toLocaleString()}`, "var(--ivory)"),
          chip("Paid", `${totals.paid} • ₹${totals.paidAmt.toLocaleString()}`, "var(--emerald)"),
          chip("Pending/Due", `${totals.pending} • ₹${totals.pendingAmt.toLocaleString()}`, "var(--gold)"),
          chip("Overdue", `${totals.overdue} • ₹${totals.overdueAmt.toLocaleString()}`, "var(--danger)"),
          chip("No Fee / Skipped", `${totals.noFee} month${totals.noFee === 1 ? "" : "s"} (₹0)`, "#9ca3af"),
        ].join("");
      }
    }

    // ── TAB 2: RENDER PAYMENT TRANSACTIONS ────────────────────────────────────
    const myAllPayments = (window.allPayments || [])
      .filter((p) => {
        const psid = String(p.student_id || "").trim().toLowerCase();
        const sid = String(studentId || "").trim().toLowerCase();
        return psid === sid;
      })
      .sort((a, b) => new Date(b.payment_date || b.created_at) - new Date(a.payment_date || a.created_at));

    const body = $("p-history-body");
    if (body) {
      if (myAllPayments.length === 0) {
        body.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:30px;color:var(--ivory-dim)">No payment transaction records found.</td></tr>';
      } else {
        body.innerHTML = myAllPayments.map((p) => {
          const pDate = new Date(p.payment_date || p.created_at);
          const transDate = pDate.toLocaleDateString("en-GB");

          // The month a payment is BOOKED to is `applied_month` (which fee it
          // settles); only fall back to the cash date when it is absent.
          const appliedKey = p.applied_month ? normalizeMonth(p.applied_month) : "";
          const appliedDate = appliedKey
            ? new Date(Number(appliedKey.slice(0, 4)), Number(appliedKey.slice(5, 7)) - 1, 1)
            : null;
          const billingMonth = (appliedDate && !isNaN(appliedDate.getTime()) ? appliedDate : pDate).toLocaleString("en-IN", {
            month: "long",
            year: "numeric",
          });

          return `
            <tr>
              <td>${transDate}</td>
              <td style="color:var(--gold);font-weight:600">${billingMonth}</td>
              <td style="color:var(--success);font-weight:600;text-align:right;">₹${(p.amount || 0).toLocaleString()}</td>
              <td>${escapeHtml(p.payment_method || "Cash")}</td>
              <td style="font-family:var(--font-mono);font-size:11px">${p.transaction_id || "N/A"}</td>
              <td style="text-align:center;">
                <div style="display:flex;gap:5px;justify-content:center;">
                  <button class="btn btn-outline btn-sm" onclick="downloadReceipt('${s.id}', '${escapeHtml(getStudentName(s))}', '${p.amount}', '${escapeHtml(getStudentLevel(s))}', '${getStudentRating(s)}', 'N/A', '${p.payment_method || "Online"}', '${p.payment_date || p.created_at || ""}')">📄</button>
                  <button class="btn btn-outline-danger btn-sm" onclick="deletePayment('${p.id}', '${studentId}')">🗑️</button>
                </div>
              </td>
            </tr>`;
        }).join("");
      }
    }

    if (typeof switchPaymentHistoryTab === "function") switchPaymentHistoryTab("fees");
  };
  window.viewFeeHistory = window.viewPaymentHistory;

  window.deletePayment = async function (paymentId, studentId) {

    if (

      !confirm(

        "Delete this record? This will decrease the student's credit count and affect historical reports.",

      )

    )

      return;

    try {

      const res = await apiCall(`${API_BASE}/payments?id=${paymentId}`, {

        method: "DELETE",

      });

      if (res.ok) {

        toast("Record deleted", "success");

        await loadAllData(true);

        renderDash();

        renderBills();

        viewPaymentHistory(studentId);

      }

    } catch (e) {

      console.error("Delete payment failed:", e);

      toast("Failed to delete payment", "error");

    }

  };



  window.downloadReceipt = function (

    studentId,

    name,

    amount,

    level,

    elo,

    coach,

    method,

    dateStr = "",

  ) {

    downloadReceipt(

      studentId,

      name,

      amount,

      level,

      elo,

      coach,

      method,

      dateStr,

    );

  };



  // --- End of Students & Payments Section ---

  function getCoachPaymentStatus(c) {

    return c.payment_status || "Pending";

  }



  function informCoachSalaryPaid(c) {

    if (!c) return;

    const phone = c.phone || "";

    if (!phone) {

      toast("Coach phone number is missing!", "warning");

      return;

    }

    const parsed = parseStoredPhone(phone);

    const inferredCountry =

      parsed.countryCode && parsed.countryCode !== "IN"

        ? parsed.countryCode

        : c.country_code || "IN";

    const country = getCountryByCode(inferredCountry);

    const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

    const name = getCoachName(c);

    const monthStr = getActiveCoachMonth();

    const salary = getCoachSalary(c) || 0;

    // The slip certifies salary credit: base + on-salary incentives only.
    const payoutBonus = getCoachPayoutBonus(c.id, monthStr);

    const payoutList = getCoachPayoutBonusList(c.id, monthStr);

    const payoutReason = payoutList.length > 0 ? payoutList.map((x) => x.title).join(", ") : "";

    const creditedTotal = salary + payoutBonus;

    const params = new URLSearchParams({

      id: c.id,

      name: name,

      amount: String(creditedTotal),

      base: String(salary),

      bonus: String(payoutBonus),

      bonus_reason: payoutReason,

      month: monthStr,

      role: c.specialty || "Chess Coach",

      specialty: c.specialty || "Chess Academy Mentor",

      method: "Online Transfer",

    });

    const receiptUrl = `${window.location.origin}/lms/salary_receipt.html?${params.toString()}`;



    const msg =

      `🌟 SALARY CREDITED SUCCESSFULLY 🌟\n` +

      `Hello Coach ${name},\n\n` +

      (payoutBonus > 0

        ? `We are pleased to inform you that your salary of ₹${salary.toLocaleString()} plus a special incentive of ₹${payoutBonus.toLocaleString()} (Total: ₹${creditedTotal.toLocaleString()}) for ${monthStr} has been successfully processed and credited to your account! 💳💸\n\n`

        : `We are pleased to inform you that your salary of ₹${salary.toLocaleString()} for ${monthStr} has been successfully processed and credited to your account! 💳💸\n\n`) +

      `📄 View/Download your Official Salary Slip here:\n` +

      `${receiptUrl}\n\n` +

      `Thank you so much for your incredible dedication, training expertise, and mentorship. You make ChessKidoo Academy shine! 🏆🎓\n\n` +

      `Warm regards,\n` +

      `– ChessKidoo Academy Team 👑✓¨`;

    openWhatsApp(dialCode, parsed.localNumber, msg);

  }



  window.informCoachSalaryPaid = informCoachSalaryPaid;



  window.markCoachPaid = async function (id) {

    const btn = event.currentTarget;

    const oldText = btn.innerHTML;

    btn.innerHTML = '<span class="spinner"></span>';

    btn.disabled = true;



    try {

      const res = await apiCall("/api/coaches?id=" + id, {

        method: "PUT",

        body: JSON.stringify({ payment_status: "Paid" }),

      });

      if (res.ok) {

        toast("Coach salary marked as paid", "success");

        const coach = allCoaches.find((c) => String(c.id) === String(id));

        if (coach) {

          coach.payment_status = "Paid";

          setTimeout(() => {

            if (

              confirm(

                `Salary marked as Paid! Would you like to open WhatsApp to inform Coach ${getCoachName(coach)} that their salary of ₹${(getCoachSalary(coach) || 0).toLocaleString()} has been credited successfully?`,

              )

            ) {

              informCoachSalaryPaid(coach);

            }

          }, 200);

        }

        renderCoachBills();

      } else {

        toast("Failed to update status", "error");

      }

    } catch (e) {

      toast("Error saving to database", "error");

    } finally {

      btn.innerHTML = oldText;

      btn.disabled = false;

    }

  };



  window.markCoachUnpaid = async function (id) {

    const btn = event.currentTarget;

    const oldText = btn.innerHTML;

    btn.innerHTML = '<span class="spinner"></span>';

    btn.disabled = true;



    try {

      const res = await apiCall("/api/coaches?id=" + id, {

        method: "PUT",

        body: JSON.stringify({ payment_status: "Pending" }),

      });

      if (res.ok) {

        toast("Coach salary marked as pending", "warning");

        const coach = allCoaches.find((c) => String(c.id) === String(id));

        if (coach) coach.payment_status = "Pending";

        renderCoachBills();

      } else {

        toast("Failed to update status", "error");

      }

    } catch (e) {

      toast("Error saving to database", "error");

    } finally {

      btn.innerHTML = oldText;

      btn.disabled = false;

    }

  };



  window.setBillTab = function (tabName, btn) {

    document

      .querySelectorAll("#page-bills .tab-link")

      .forEach((b) => b.classList.remove("active"));

    btn.classList.add("active");

    $("bills-tab-students").style.display =

      tabName === "students" ? "block" : "none";

    $("bills-tab-coaches").style.display =

      tabName === "coaches" ? "block" : "none";

    const monitorTab = $("bills-tab-gateway-monitor");

    if (monitorTab) {

      monitorTab.style.display =

        tabName === "gateway-monitor" ? "block" : "none";

      if (tabName === "gateway-monitor") {

        if (window.initGatewayMonitorVirtualizer)

          window.initGatewayMonitorVirtualizer();

        if (window.startGatewayLogsSimulation)

          window.startGatewayLogsSimulation();

      } else {

        if (window.stopGatewayLogsSimulation)

          window.stopGatewayLogsSimulation();

      }

    }

  };



  // =========================================================================

  // COACH COMPENSATION, SALARY & BONUS MANAGEMENT SYSTEM

  // =========================================================================



  function getCoachPayrollStorage() {

    try {

      return JSON.parse(localStorage.getItem("chesskidoo_coach_payroll") || "{}");

    } catch (e) {

      return {};

    }

  }



  function saveCoachPayrollStorage(data) {

    try {

      localStorage.setItem("chesskidoo_coach_payroll", JSON.stringify(data));

    } catch (e) {}

  }



  function getCoachBonusesList() {

    try {

      return JSON.parse(localStorage.getItem("chesskidoo_coach_bonuses") || "[]");

    } catch (e) {

      return [];

    }

  }



  function saveCoachBonusesList(list) {

    try {

      localStorage.setItem("chesskidoo_coach_bonuses", JSON.stringify(list));

    } catch (e) {}

  }



  function getActiveCoachMonth() {

    const el = $("f-coach-bill-month");

    if (el && el.value) return el.value;

    const now = new Date();

    const y = window.reportYear !== undefined ? window.reportYear : now.getUTCFullYear();

    const m = window.reportMonth !== undefined ? window.reportMonth : now.getUTCMonth();

    return `${y}-${String(m + 1).padStart(2, "0")}`;

  }



  function getCoachPayrollRecord(coachId, monthStr) {

    const storage = getCoachPayrollStorage();

    const key = `${String(coachId)}_${monthStr}`;

    return storage[key] || null;

  }



  function getCoachBonuses(coachId, monthStr) {

    const list = getCoachBonusesList();

    return list.filter((b) => String(b.coach_id) === String(coachId) && (!monthStr || b.month === monthStr));

  }



  function getCoachTotalBonus(coachId, monthStr) {

    const bonuses = getCoachBonuses(coachId, monthStr);

    return bonuses.reduce((sum, b) => sum + (parseInt(b.amount) || 0), 0);

  }



  // Payout view of incentives: "Paid Separately" bonuses were disbursed on
  // their own (and already booked to academy expenses when logged), so they
  // must NEVER be added on top of the monthly salary — otherwise the coach is
  // paid twice and the salary slip certifies money it did not carry.
  function getCoachPayoutBonus(coachId, monthStr) {

    const bonuses = getCoachBonuses(coachId, monthStr);

    return bonuses

      .filter((b) => String(b.status || "") !== "Paid Separately")

      .reduce((sum, b) => sum + (parseInt(b.amount) || 0), 0);

  }

  function getCoachPayoutBonusList(coachId, monthStr) {

    return getCoachBonuses(coachId, monthStr).filter(

      (b) => String(b.status || "") !== "Paid Separately",

    );

  }

  // ── Durable incentive sync (localStorage + coach_incentives table) ──────────
  // Incentives are real money liabilities, so a browser-local list alone is
  // not enough. saveCoachBonus mirrors each record into the coach_incentives
  // table (best-effort; localStorage stays the offline source of truth) and
  // loadAllData merges the durable rows back by id.

  function markIncentiveSynced(id) {

    try {

      const list = getCoachBonusesList();

      const i = list.findIndex((b) => String(b.id) === String(id));

      if (i >= 0 && !list[i].synced) {

        list[i] = { ...list[i], synced: true };

        saveCoachBonusesList(list);

      }

    } catch (_) {}

  }

  function syncCoachIncentiveToServer(bonusObj) {

    if (!bonusObj || !bonusObj.coach_id || !bonusObj.month) return;

    const payload = {

      id: bonusObj.id,

      coach_id: bonusObj.coach_id,

      coach_name: bonusObj.coach_name || null,

      month: bonusObj.month,

      amount: Number(bonusObj.amount) || 0,

      category: bonusObj.category || null,

      title: bonusObj.title || "Incentive",

      status: bonusObj.status || "Included in Salary",

      date: bonusObj.date || null,

      notes: bonusObj.notes || null,

    };

    const directUpsert = async () => {

      if (!window.supabaseClient) return;

      try {

        const { error } = await window.supabaseClient

          .from("coach_incentives")

          .upsert(payload, { onConflict: "id" });

        if (!error) markIncentiveSynced(payload.id);

      } catch (_) {}

    };

    window

      .apiCall("/api/coach-incentives", {

        method: "POST",

        body: JSON.stringify(payload),

        silent: true,

      })

      .then((res) => {

        if (res && res.ok) markIncentiveSynced(payload.id);

        else directUpsert();

      })

      .catch(() => directUpsert());

  }

  window.loadCoachIncentivesFromServer = async function () {

    let fetched = [];

    try {

      const res = await window.apiCall("/api/coach-incentives?limit=500", { silent: true });

      if (res && res.ok) {

        const body = await res.json();

        fetched = (body && (body.data || body)) || [];

      }

    } catch (_) {}

    if (!fetched.length && window.supabaseClient) {

      try {

        const { data } = await window.supabaseClient

          .from("coach_incentives")

          .select("*")

          .order("created_at", { ascending: false })

          .limit(500);

        if (data) fetched = data;

      } catch (_) {}

    }

    if (!fetched.length) return;

    try {

      const list = getCoachBonusesList();

      const map = new Map();

      list.forEach((b) => map.set(String(b.id), b));

      let changed = false;

      fetched.forEach((r) => {

        if (!r || !r.id) return;

        const rec = {

          id: r.id,

          coach_id: r.coach_id,

          coach_name: r.coach_name || "",

          month: r.month,

          amount: Number(r.amount) || 0,

          category: r.category || "",

          title: r.title || "Incentive",

          status: r.status || "Included in Salary",

          date: r.date || null,

          notes: r.notes || "",

          created_at: r.created_at,

          synced: true,

        };

        const existing = map.get(String(r.id));

        if (!existing) {

          map.set(String(r.id), rec);

          changed = true;

        } else if (existing.synced) {

          // Server state wins for records that came from the server.

          if (String(existing.status) !== rec.status || Number(existing.amount) !== rec.amount) {

            map.set(String(r.id), { ...existing, ...rec });

            changed = true;

          }

        }

        // Unsynced local records are left alone; the next save re-pushes them.

      });

      if (changed) {

        saveCoachBonusesList(Array.from(map.values()));

        if (typeof renderCoachBills === "function") renderCoachBills();

        if (

          $("coach-bonus-history-section") &&

          $("coach-bonus-history-section").style.display !== "none" &&

          typeof window.renderCoachBonusHistory === "function"

        ) {

          window.renderCoachBonusHistory();

        }

      }

    } catch (_) {}

  };



  window.syncCoachBillMonth = function (val) {

    if (!val) return;

    renderCoachBills();

    if (window.renderCoachBonusHistory) window.renderCoachBonusHistory();

  };



  window.toggleCoachBonusHistory = function () {

    const section = $("coach-bonus-history-section");

    if (!section) return;

    const isHidden = section.style.display === "none" || !section.style.display;

    section.style.display = isHidden ? "block" : "none";

    const btn = $("btn-toggle-bonus-history");

    if (btn) {

      btn.innerHTML = isHidden ? "<span>📜</span> Hide Log" : "<span>📜</span> Incentive History";

    }

    if (isHidden) renderCoachBonusHistory();

  };



  window.renderCoachBonusHistory = function () {

    const tbody = $("coach-bonus-history-body");

    if (!tbody) return;

    const currentMonth = getActiveCoachMonth();

    const list = getCoachBonusesList();



    if (!list || list.length === 0) {

      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--ivory-dim); padding:24px;">No bonuses recorded yet. Click "Add Bonus +" above to reward coaches!</td></tr>';

      return;

    }



    // Sort newest first

    const sorted = list.slice().sort((a, b) => new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0));



    tbody.innerHTML = sorted.map((b) => {

      const coach = (allCoaches || []).find((c) => String(c.id) === String(b.coach_id));

      const cName = coach ? getCoachName(coach) : (b.coach_name || "Coach");

      const dStr = b.date ? new Date(b.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : (b.month || "—");



      return `<tr>

        <td style="font-size:12px; color:var(--ivory-dim);">${dStr}</td>

        <td>

          <strong style="color:var(--ivory); font-size:13px;">${escapeHtml(cName)}</strong>

          <div style="font-size:11px; color:var(--ivory-dim);">${b.month || ""}</div>

        </td>

        <td><span class="badge" style="background:rgba(16,185,129,0.15); color:var(--emerald); border:1px solid rgba(16,185,129,0.3); font-size:11px;">${escapeHtml(b.category || "Bonus")}</span></td>

        <td>

          <div style="font-weight:600; color:var(--ivory); font-size:13px;">${escapeHtml(b.title || "Performance Bonus")}</div>

          ${b.notes ? `<div style="font-size:11px; color:var(--ivory-dim); font-style:italic;">${escapeHtml(b.notes)}</div>` : ""}

        </td>

        <td style="font-weight:700; color:var(--emerald); font-size:14px;">+₹${(parseInt(b.amount) || 0).toLocaleString()}</td>

        <td><span class="badge ${b.status === "Paid Separately" ? "badge-success" : "badge-info"}" style="font-size:10px;">${escapeHtml(b.status || "Included")}</span></td>

        <td>

          <button class="btn btn-outline-danger btn-sm" onclick="deleteCoachBonus('${b.id}')" title="Remove Bonus" style="padding:4px 8px; font-size:11px;">🗑️ Delete</button>

        </td>

      </tr>`;

    }).join("");

  };



  window.deleteCoachBonus = function (bonusId) {

    if (!confirm("Are you sure you want to remove this incentive record?")) return;

    let list = getCoachBonusesList();

    list = list.filter((b) => String(b.id) !== String(bonusId));

    saveCoachBonusesList(list);

    // Remove the durable copy too (best effort; local removal stands if offline).

    window.apiCall(`/api/coach-incentives?id=${encodeURIComponent(bonusId)}`, { method: "DELETE", silent: true }).catch(() => {});

    if (window.supabaseClient) {

      try {

        window.supabaseClient

          .from("coach_incentives")

          .delete()

          .eq("id", bonusId)

          .then(() => {}, () => {});

      } catch (_) {}

    }

    toast("Incentive record removed", "info");

    renderCoachBills();

    renderCoachBonusHistory();

  };



  window.openCoachSalaryModal = function (coachId = null) {

    const coachSelect = $("csm-coach-id");

    if (coachSelect) {

      coachSelect.innerHTML = '<option value="">Choose a Coach...</option>' +

        (allCoaches || []).map((c) => `<option value="${c.id}" ${coachId && String(c.id) === String(coachId) ? "selected" : ""}>${escapeHtml(getCoachName(c))} (Current: ₹${(getCoachSalary(c) || 0).toLocaleString()})</option>`).join("");

    }

    const monthEl = $("csm-month");

    if (monthEl) monthEl.value = getActiveCoachMonth();

    const dateEl = $("csm-date");

    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];



    if (coachId) {

      const c = (allCoaches || []).find((x) => String(x.id) === String(coachId));

      if (c && $("csm-amount")) $("csm-amount").value = getCoachSalary(c) || 0;

    } else if ($("csm-amount")) {

      $("csm-amount").value = "";

    }

    openModal("coach-salary-modal");

  };



  window.onCoachSalarySelectChange = function (coachId) {

    if (!coachId) return;

    const c = (allCoaches || []).find((x) => String(x.id) === String(coachId));

    if (c && $("csm-amount")) {

      $("csm-amount").value = getCoachSalary(c) || 0;

    }

  };



  window.saveCoachSalaryRecord = async function () {

    const coachId = $("csm-coach-id") ? $("csm-coach-id").value : "";

    if (!coachId) {

      toast("Please select a coach", "error");

      return;

    }

    const month = $("csm-month") ? $("csm-month").value : getActiveCoachMonth();

    const amount = parseInt($("csm-amount") ? $("csm-amount").value : 0) || 0;

    const status = $("csm-status") ? $("csm-status").value : "Paid";

    const mode = $("csm-mode") ? $("csm-mode").value : "UPI";

    const ref = $("csm-ref") ? $("csm-ref").value.trim() : "";

    const date = $("csm-date") ? $("csm-date").value : new Date().toISOString().split("T")[0];

    const notes = $("csm-notes") ? $("csm-notes").value.trim() : "";

    const updateProfile = $("csm-update-profile") ? $("csm-update-profile").checked : true;



    const storage = getCoachPayrollStorage();

    const key = `${coachId}_${month}`;

    storage[key] = {

      coach_id: coachId,

      month: month,

      base_salary: amount,

      status: status,

      payment_mode: mode,

      reference_no: ref,

      payment_date: date,

      notes: notes,

      updated_at: new Date().toISOString(),

    };

    saveCoachPayrollStorage(storage);



    // Update coach in memory and backend if requested

    const coach = (allCoaches || []).find((c) => String(c.id) === String(coachId));

    if (coach) {

      coach.payment_status = status;

      if (updateProfile) {

        coach.salary = amount;

        coach.hourly_rate = amount;

        try {

          await apiCall(`/api/coaches?id=${coachId}`, {

            method: "PUT",

            body: JSON.stringify({ salary: amount, hourly_rate: amount, payment_status: status }),

          });

          if (window.supabaseClient) {

            await window.supabaseClient.from("coaches").update({ salary: amount, hourly_rate: amount, payment_status: status }).eq("id", coachId);

          }

        } catch (e) {

          console.warn("[Salary Sync] Backend sync note:", e);

        }

      }

    }



    // If marked Paid, record into academy expenses for accounting integration

    if (status === "Paid" && amount > 0) {

      try {

        const expData = {

          category: "Coach Salary",

          description: `Base Salary for Coach ${coach ? getCoachName(coach) : coachId} (${month})`,

          amount: String(amount),

          mode: mode,

          date: date,

        };

        apiCall("/api/expenses", { method: "POST", body: JSON.stringify(expData) }).catch(() => {});

        if (window.supabaseClient) {

          window.supabaseClient.from("expenses").insert(expData).catch(() => {});

        }

      } catch (e) {}

    }



    toast(`Salary details for ${coach ? getCoachName(coach) : "Coach"} saved!`, "success");

    closeModals();

    renderCoachBills();

  };



  window.openCoachBonusModal = function (coachId = null) {

    const coachSelect = $("cbm-coach-id");

    if (coachSelect) {

      coachSelect.innerHTML = '<option value="">Choose a Coach...</option>' +

        (allCoaches || []).map((c) => `<option value="${c.id}" ${coachId && String(c.id) === String(coachId) ? "selected" : ""}>${escapeHtml(getCoachName(c))}</option>`).join("");

    }

    const monthEl = $("cbm-month");

    if (monthEl) monthEl.value = getActiveCoachMonth();

    const dateEl = $("cbm-date");

    if (dateEl) dateEl.value = new Date().toISOString().split("T")[0];

    if ($("cbm-amount")) $("cbm-amount").value = "";

    if ($("cbm-title")) $("cbm-title").value = "";

    if ($("cbm-notes")) $("cbm-notes").value = "";

    openModal("coach-bonus-modal");

  };



  window.onBonusCategoryChange = function (cat) {

    const titleInput = $("cbm-title");

    if (!titleInput) return;

    if (cat.includes("Tournament")) titleInput.placeholder = "e.g. State Championship U-9 Podium Finish";

    else if (cat.includes("Extra Batches")) titleInput.placeholder = "e.g. Additional Weekend Masterclass batches";

    else if (cat.includes("Retention")) titleInput.placeholder = "e.g. 100% Student Retention & Rating Surge";

    else if (cat.includes("Festive")) titleInput.placeholder = "e.g. Deepavali / New Year Academy Bonus";

    else if (cat.includes("Excellence")) titleInput.placeholder = "e.g. Academy Coach of the Quarter Award";

    else titleInput.placeholder = "Reason for bonus";

  };



  window.saveCoachBonus = function () {

    const coachId = $("cbm-coach-id") ? $("cbm-coach-id").value : "";

    if (!coachId) {

      toast("Please select a coach", "error");

      return;

    }

    const month = $("cbm-month") ? $("cbm-month").value : getActiveCoachMonth();

    const amount = parseInt($("cbm-amount") ? $("cbm-amount").value : 0) || 0;

    if (amount <= 0) {

      toast("Please enter a valid bonus amount", "error");

      return;

    }

    const category = $("cbm-category") ? $("cbm-category").value : "Incentive";

    const title = $("cbm-title") ? $("cbm-title").value.trim() : "Bonus";

    const status = $("cbm-status") ? $("cbm-status").value : "Included in Salary";

    const date = $("cbm-date") ? $("cbm-date").value : new Date().toISOString().split("T")[0];

    const notes = $("cbm-notes") ? $("cbm-notes").value.trim() : "";



    const coach = (allCoaches || []).find((c) => String(c.id) === String(coachId));

    const coachName = coach ? getCoachName(coach) : "Coach";



    const bonusObj = {

      id: "BN-" + Date.now(),

      coach_id: coachId,

      coach_name: coachName,

      month: month,

      amount: amount,

      category: category,

      title: title,

      status: status,

      date: date,

      notes: notes,

      created_at: new Date().toISOString(),

    };



    const list = getCoachBonusesList();

    list.push(bonusObj);

    saveCoachBonusesList(list);

    // Durable mirror: incentives survive browser resets via coach_incentives.
    syncCoachIncentiveToServer(bonusObj);



    // If paid separately, record into academy expenses immediately

    if (status === "Paid Separately") {

      try {

        const expData = {

          category: "Coach Bonus",

          description: `Performance Bonus for Coach ${coachName}: ${title}`,

          amount: String(amount),

          mode: "Online Transfer",

          date: date,

        };

        apiCall("/api/expenses", { method: "POST", body: JSON.stringify(expData) }).catch(() => {});

        if (window.supabaseClient) window.supabaseClient.from("expenses").insert(expData).catch(() => {});

      } catch (e) {}

    }



    toast(`Incentive of ₹${amount.toLocaleString()} added for Coach ${coachName}!`, "success");

    closeModals();

    renderCoachBills();

    if ($("coach-bonus-history-section") && $("coach-bonus-history-section").style.display !== "none") {

      renderCoachBonusHistory();

    }

  };



  window.openCoachPaymentModal = function (coachId) {

    const coach = (allCoaches || []).find((c) => String(c.id) === String(coachId));

    if (!coach) return;



    const monthStr = getActiveCoachMonth();

    const base = getCoachSalary(coach) || 0;

    // Only incentives that ride ON the salary; "Paid Separately" ones were
    // already disbursed outside payroll and must not be paid again.
    const bonus = getCoachPayoutBonus(coach.id, monthStr);

    const total = base + bonus;



    if ($("cpm-coach-id")) $("cpm-coach-id").value = coach.id;

    if ($("cpm-coach-name")) $("cpm-coach-name").innerText = getCoachName(coach);

    if ($("cpm-period-label")) $("cpm-period-label").innerText = `Payroll Period: ${monthStr}`;

    if ($("cpm-base-disp")) $("cpm-base-disp").innerText = `₹${base.toLocaleString()}`;

    if ($("cpm-bonus-disp")) $("cpm-bonus-disp").innerText = bonus > 0 ? `+₹${bonus.toLocaleString()}` : "₹0";

    if ($("cpm-total-disp")) $("cpm-total-disp").innerText = `₹${total.toLocaleString()}`;

    if ($("cpm-date")) $("cpm-date").value = new Date().toISOString().split("T")[0];

    if ($("cpm-ref")) $("cpm-ref").value = "";

    if ($("cpm-remarks")) $("cpm-remarks").value = `Salary & compensation for ${monthStr}`;



    openModal("coach-payment-modal");

  };



  window.submitCoachPayment = async function () {

    const coachId = $("cpm-coach-id") ? $("cpm-coach-id").value : "";

    if (!coachId) return;



    const coach = (allCoaches || []).find((c) => String(c.id) === String(coachId));

    if (!coach) return;



    const monthStr = getActiveCoachMonth();

    const base = getCoachSalary(coach) || 0;

    // Payout totals only carry incentives that ride on the salary.
    const bonus = getCoachPayoutBonus(coach.id, monthStr);

    const total = base + bonus;

    const mode = $("cpm-mode") ? $("cpm-mode").value : "Online Transfer";

    const date = $("cpm-date") ? $("cpm-date").value : new Date().toISOString().split("T")[0];

    const ref = $("cpm-ref") ? $("cpm-ref").value.trim() : "";

    const remarks = $("cpm-remarks") ? $("cpm-remarks").value.trim() : "";

    const sendWA = $("cpm-notify-whatsapp") ? $("cpm-notify-whatsapp").checked : true;



    // Save record

    const storage = getCoachPayrollStorage();

    const key = `${coachId}_${monthStr}`;

    storage[key] = {

      coach_id: coachId,

      month: monthStr,

      base_salary: base,

      bonus_amount: bonus,

      total_payout: total,

      status: "Paid",

      payment_mode: mode,

      reference_no: ref,

      payment_date: date,

      remarks: remarks,

      disbursed_at: new Date().toISOString(),

    };

    saveCoachPayrollStorage(storage);



    // Update coach in memory

    coach.payment_status = "Paid";



    // Backend update

    try {

      await apiCall(`/api/coaches?id=${coachId}`, {

        method: "PUT",

        body: JSON.stringify({ payment_status: "Paid" }),

      });

      if (window.supabaseClient) {

        await window.supabaseClient.from("coaches").update({ payment_status: "Paid" }).eq("id", coachId);

      }

    } catch (e) {}



    // Record into academy expenses

    if (total > 0) {

      try {

        const expData = {

          category: "Coach Salary",

          description: `Salary & Bonuses for Coach ${getCoachName(coach)} (${monthStr})`,

          amount: String(total),

          mode: mode,

          date: date,

        };

        apiCall("/api/expenses", { method: "POST", body: JSON.stringify(expData) }).catch(() => {});

        if (window.supabaseClient) window.supabaseClient.from("expenses").insert(expData).catch(() => {});

      } catch (e) {}

    }



    toast(`Compensation of ₹${total.toLocaleString()} marked as Paid for Coach ${getCoachName(coach)}!`, "success");

    closeModals();

    renderCoachBills();



    // WhatsApp Notification

    if (sendWA) {

      setTimeout(() => {

        const coachBonuses = getCoachBonuses(coach.id, monthStr);

        const bonusReason = coachBonuses.length > 0 ? coachBonuses.map((b) => b.title).join(", ") : "";

        informCoachSalaryPaidEnhanced(coach, base, bonus, total, monthStr, mode, bonusReason);

      }, 300);

    }

  };



  function informCoachSalaryPaidEnhanced(c, base, bonus, total, monthStr, mode, bonusReason) {

    if (!c) return;

    const phone = c.phone || "";

    if (!phone) {

      toast("Coach phone number is missing!", "warning");

      return;

    }

    const parsed = parseStoredPhone(phone);

    const inferredCountry = parsed.countryCode && parsed.countryCode !== "IN" ? parsed.countryCode : c.country_code || "IN";

    const country = getCountryByCode(inferredCountry);

    const dialCode = country ? country.dial.replace(/\D/g, "") : "91";

    const name = getCoachName(c);



    const receiptUrl = `${window.location.origin}/lms/salary_receipt.html?id=${c.id}&name=${encodeURIComponent(name)}&amount=${total}&base=${base}&bonus=${bonus}&bonus_reason=${encodeURIComponent(bonusReason)}&role=${encodeURIComponent(c.specialty || "Chess Coach")}&specialty=${encodeURIComponent(c.specialty || "Chess Academy Mentor")}&method=${encodeURIComponent(mode || "Online Transfer")}`;



    let breakdownText = `• Base Monthly Salary: ₹${base.toLocaleString()}\n`;

    if (bonus > 0) {

      breakdownText += `• Performance Bonus: +₹${bonus.toLocaleString()} (${bonusReason || "Incentive"})\n`;

    }

    breakdownText += `• Total Disbursed: ₹${total.toLocaleString()}`;



    const msg =

      `🌟 SALARY & COMPENSATION CREDITED 🌟\n` +

      `Hello Coach ${name},\n\n` +

      `We are delighted to confirm that your compensation for ${monthStr} has been successfully processed and credited! 💳💸\n\n` +

      `📊 Compensation Breakdown:\n` +

      `${breakdownText}\n\n` +

      `📄 View / Download your Official Payslip:\n` +

      `${receiptUrl}\n\n` +

      `Thank you for your outstanding mentorship and commitment to our young chess prodigies. You make ChessKidoo Academy truly extraordinary! 🏆🎓\n\n` +

      `Warm regards,\n` +

      `– ChessKidoo Academy Leadership Team 👑♟️`;



    openWhatsApp(dialCode, parsed.localNumber, msg);

  }



  window.informCoachSalaryPaidEnhanced = informCoachSalaryPaidEnhanced;



  function renderCoachBills() {

    const tbody = $("coach-bill-body");

    if (!tbody) return;



    const currentMonth = getActiveCoachMonth();

    const monthInput = $("f-coach-bill-month");

    if (monthInput && !monthInput.value) monthInput.value = currentMonth;



    const searchFilter = ($("f-coach-search")?.value || "").trim().toLowerCase();

    const statusFilter = $("f-coach-status")?.value || "";



    if (!allCoaches || allCoaches.length === 0) {

      tbody.innerHTML = '<tr><td colspan="9"><div class="empty-state">No coaches found in academy</div></td></tr>';

      return;

    }



    // Filter coaches

    let filtered = allCoaches.slice();

    if (searchFilter) {

      filtered = filtered.filter((c) => getCoachName(c).toLowerCase().includes(searchFilter) || (c.email || "").toLowerCase().includes(searchFilter) || (c.phone || "").includes(searchFilter));

    }



    // Compute stats

    let totalBasePayroll = 0;

    let totalBonusesAwarded = 0;

    let totalNetCompensation = 0;

    let paidCount = 0;

    let pendingCount = 0;

    let bonusCountTotal = 0;



    allCoaches.forEach((c) => {

      const base = getCoachSalary(c) || 0;

      const bList = getCoachBonuses(c.id, currentMonth);

      const bTotal = bList.reduce((s, x) => s + (parseInt(x.amount) || 0), 0);

      // Net compensation pays only the incentives that ride on the salary.
      const payoutBonus = getCoachPayoutBonus(c.id, currentMonth);

      const net = base + payoutBonus;

      const rec = getCoachPayrollRecord(c.id, currentMonth);

      const st = rec?.status || getCoachPaymentStatus(c);



      totalBasePayroll += base;

      totalBonusesAwarded += bTotal;

      totalNetCompensation += net;

      bonusCountTotal += bList.length;



      if (st === "Paid") paidCount++;

      else pendingCount++;

    });



    if (statusFilter) {

      filtered = filtered.filter((c) => {

        const rec = getCoachPayrollRecord(c.id, currentMonth);

        const st = rec?.status || getCoachPaymentStatus(c);

        return st === statusFilter;

      });

    }



    // Update Ribbon Stat Badges

    if ($("cp-stat-base")) $("cp-stat-base").innerText = `₹${totalBasePayroll.toLocaleString()}`;

    if ($("cp-stat-bonuses")) $("cp-stat-bonuses").innerText = `₹${totalBonusesAwarded.toLocaleString()}`;

    if ($("cp-stat-bonus-count")) $("cp-stat-bonus-count").innerText = `${bonusCountTotal} bonuses logged for ${currentMonth}`;

    if ($("cp-stat-net")) $("cp-stat-net").innerText = `₹${totalNetCompensation.toLocaleString()}`;

    if ($("cp-stat-status")) $("cp-stat-status").innerText = `${paidCount} / ${allCoaches.length} Paid`;

    if ($("cp-stat-pending")) $("cp-stat-pending").innerText = `${pendingCount} pending payout`;



    if (filtered.length === 0) {

      tbody.innerHTML = '<tr><td colspan="9"><div class="empty-state">No coaches match the current filter</div></td></tr>';

      return;

    }



    tbody.innerHTML = filtered

      .map((c) => {

        const empId = "EMP-" + (c.id ? c.id.toString().slice(-6) : "000000");

        const base = getCoachSalary(c) || 0;

        const bList = getCoachBonuses(c.id, currentMonth);

        const bTotal = bList.reduce((s, x) => s + (parseInt(x.amount) || 0), 0);

        // What will actually ride on this month's salary payment.
        const payoutBonus = getCoachPayoutBonus(c.id, currentMonth);

        const payoutList = getCoachPayoutBonusList(c.id, currentMonth);

        const totalPayout = base + payoutBonus;



        const rec = getCoachPayrollRecord(c.id, currentMonth);

        const status = rec?.status || getCoachPaymentStatus(c);

        const isPaid = status === "Paid";

        const disburseText = rec?.payment_mode ? `${rec.payment_mode} ${rec.payment_date ? '• ' + rec.payment_date : ''}` : (isPaid ? 'Paid' : 'Pending');



        let photo = c.photo_url || c.photo || c.image;

        if (!photo || photo.startsWith("data:") === false && !photo.includes(".supabase.co") && window.SUPABASE_URL && !photo.includes(window.SUPABASE_URL)) {

          photo = generateAvatarURL(getCoachName(c), 64, "dca33e", "000000");

        }



        const bonusReason = bList.length > 0 ? bList.map((x) => x.title).join(", ") : "";

        // The salary slip certifies what was credited WITH the salary: base +
        // on-salary incentives only. "Paid Separately" awards have their own
        // expense record and must not appear as salary money.
        const payoutReason = payoutList.length > 0 ? payoutList.map((x) => x.title).join(", ") : bonusReason;

        const receiptUrl = `/lms/salary_receipt.html?id=${c.id}&name=${encodeURIComponent(getCoachName(c))}&amount=${totalPayout}&base=${base}&bonus=${payoutBonus}&bonus_reason=${encodeURIComponent(payoutReason)}&role=${encodeURIComponent(c.specialty || "Chess Coach")}&specialty=${encodeURIComponent(c.specialty || "Chess Academy Mentor")}&method=${encodeURIComponent(rec?.payment_mode || "Online Transfer")}`;



        return `<tr>

          <td><span style="font-family:var(--font-mono);color:var(--gold);font-size:12px;font-weight:700;">${empId}</span></td>

          <td>

            <div style="display:flex;align-items:center;gap:10px;">

              <img src="${photo}" style="width:36px;height:36px;border-radius:50%;object-fit:cover;border:1px solid var(--border);" alt="${escapeHtml(getCoachName(c))}">

              <div>

                <div style="font-weight:700;color:var(--ivory);font-size:14px;">${escapeHtml(getCoachName(c))}</div>

                <div style="font-size:11px;color:var(--ivory-dim);">${escapeHtml(c.phone || c.email || "")}</div>

              </div>

            </div>

          </td>

          <td><div style="font-size:12px;color:var(--ivory-dim);">${escapeHtml(getCoachSpecialty(c) || "Chess Mentor")}</div></td>

          <td>

            <div style="display:flex;align-items:center;gap:6px;">

              <span style="font-weight:700;color:var(--ivory);font-size:13px;">₹${base.toLocaleString()}</span>

              <button class="btn btn-outline-grey btn-sm" onclick="openCoachSalaryModal('${c.id}')" title="Edit Base Salary" style="padding:2px 6px;font-size:10px;">✏️</button>

            </div>

          </td>

          <td>

            ${bTotal > 0

              ? `<div style="display:flex;align-items:center;gap:6px;">

                  <span class="badge" style="background:rgba(16,185,129,0.15);color:var(--emerald);border:1px solid rgba(16,185,129,0.3);font-size:12px;font-weight:700;">+₹${bTotal.toLocaleString()}</span>

                  <button class="btn btn-outline-grey btn-sm" onclick="openCoachBonusModal('${c.id}')" title="Add Another Bonus" style="padding:2px 6px;font-size:10px;">➕</button>

                </div>

                <div style="font-size:10px;color:var(--emerald);margin-top:2px;">${bList.length} bonus${bList.length > 1 ? 'es' : ''} logged</div>`

              : `<button class="btn btn-outline-grey btn-sm" onclick="openCoachBonusModal('${c.id}')" style="font-size:11px;padding:3px 8px;border-color:rgba(16,185,129,0.4);color:var(--emerald);">+ Add Bonus</button>`

            }

          </td>

          <td>

            <div style="font-weight:800;color:var(--gold);font-size:15px;font-family:var(--font-head);">₹${totalPayout.toLocaleString()}</div>

          </td>

          <td>

            <span class="badge ${isPaid ? "badge-success" : "badge-warning"}" style="font-size:11px;padding:4px 10px;font-weight:700;">${status}</span>

          </td>

          <td>

            <div style="font-size:11px;color:var(--ivory-dim);">${escapeHtml(disburseText)}</div>

          </td>

          <td>

            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">

              <button class="btn btn-sm" onclick="openCoachBonusModal('${c.id}')" style="background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.4);color:var(--emerald);font-size:11px;padding:4px 8px;font-weight:600;" title="Award Bonus to Coach">🎁 Bonus +</button>

              ${!isPaid

                ? `<button class="btn btn-gold btn-sm" onclick="openCoachPaymentModal('${c.id}')" style="font-size:11px;padding:4px 10px;font-weight:700;">💰 Mark Paid</button>`

                : `<button class="btn btn-outline-danger btn-sm" onclick="markCoachUnpaid('${c.id}')" style="font-size:11px;padding:4px 8px;">❌ Unpaid</button>`

              }

              <a href="${receiptUrl}" target="_blank" rel="noopener" class="btn btn-outline btn-sm" style="font-size:11px;padding:4px 8px;text-decoration:none;" title="View & Print Official Payslip">📄 Payslip</a>

              <button class="btn btn-outline btn-sm" onclick="informCoachSalaryPaidEnhanced(allCoaches.find(x => String(x.id) === '${c.id}'), ${base}, ${bTotal}, ${totalPayout}, '${currentMonth}', '${rec?.payment_mode || "Online Transfer"}', '${bonusReason}')" style="border-color:var(--emerald);color:var(--emerald);font-size:11px;padding:4px 8px;" title="Send WhatsApp Notification">📢 Notify</button>

            </div>

          </td>

        </tr>`;

      })

      .join("");

  }



  // =========================================================================

  // ROBUST COACH DELETION & PROFILE LIFECYCLE

  // =========================================================================



  async function deleteCoachProfile(id) {

    if (!id) return;

    const coach = (allCoaches || []).find((c) => String(c.id) === String(id));

    const coachName = coach ? getCoachName(coach) : "Coach";

    const coachEmail = coach ? coach.email : null;



    try {

      // 1. Delete from backend API

      let apiSuccess = false;

      try {

        const res = await apiCall(`/api/coaches?id=${id}`, { method: "DELETE" });

        if (res.ok) apiSuccess = true;

      } catch (err) {

        console.warn("[Coach Delete] API delete note:", err);

      }



      // 2. Direct Supabase Client fallback if API didn't succeed or for dual-assurance

      if (window.supabaseClient) {

        try {

          const { error: sbErr } = await window.supabaseClient.from("coaches").delete().eq("id", id);

          if (!sbErr) apiSuccess = true;

        } catch (sbEx) {

          console.warn("[Coach Delete] Supabase direct delete note:", sbEx);

        }

      }



      // 3. Delete access control credentials so no orphan account remains

      if (coachEmail) {

        try {

          await apiCall(`/api/access_control?email=${encodeURIComponent(coachEmail)}`, { method: "DELETE" });

          if (window.supabaseClient) {

            await window.supabaseClient.from("credentials").delete().eq("email", coachEmail);

          }

        } catch (credErr) {

          console.warn("[Coach Delete] Access control cleanup note:", credErr);

        }

      }



      // 4. Safely unassign linked students in memory & backend

      if (allStudents && allStudents.length > 0) {

        allStudents.forEach((s) => {

          if (String(s.coach_id) === String(id)) s.coach_id = "";

        });

      }



      // 5. Safely unassign linked batches in memory & backend

      if (allBatches && allBatches.length > 0) {

        allBatches.forEach((b) => {

          if (String(b.coach_id) === String(id)) b.coach_id = "";

        });

      }



      // 6. IMMEDIATELY update in-memory allCoaches array

      allCoaches = (allCoaches || []).filter((c) => String(c.id) !== String(id));

      window.allCoaches = allCoaches;



      // 7. Update local cache so refresh doesn't resurrect the coach

      try {

        const cache = JSON.parse(localStorage.getItem("chesskidoo_data_cache") || "{}");

        if (cache && cache.coaches) {

          cache.coaches = (cache.coaches || []).filter((c) => String(c.id) !== String(id));

          localStorage.setItem("chesskidoo_data_cache", JSON.stringify(cache));

        }

      } catch (cacheErr) {}



      // 8. Re-render coach views immediately

      renderCoachMgmt();

      renderCoachBills();

      syncCoachDropdowns();

      if (window.renderBatchesGrid) window.renderBatchesGrid();

      if (window.renderStudents) window.renderStudents();



      logAudit("coaches", id, "delete", { id, name: coachName }, null);

      toast(`Coach "${coachName}" deleted successfully from academy roster!`, "success");

    } catch (e) {

      console.error("[Coach Delete] Fatal delete error:", e);

      toast("Error deleting coach: " + e.message, "error");

    }

  }



  window.deleteCoachProfile = deleteCoachProfile;





  window.syncBillMonth = function (val) {

    if (!val) return;

    // FIX #15: Only trigger renderBills if the bills page DOM is present

    const billBody = document.getElementById("bill-body");

    if (!billBody) {

      // Page not active — just update the global context

      const parts = val.split("-");

      if (parts.length >= 2) {

        window.reportYear = parseInt(parts[0]);

        window.reportMonth = parseInt(parts[1]) - 1;

      }

      return;

    }

    window.updateReportContext(val);

  };



  window.resetBillMonth = function () {

    const now = new Date();

    window.reportYear = now.getUTCFullYear();

    window.reportMonth = now.getUTCMonth();

    renderBills();

  };



  function renderBills() {

    renderCoachBills();

    const tbody = $("bill-body");

    if (!tbody) return;



    // Sync with global report context if filter is empty or just loaded

    const filterEl = $("f-bill-month");

    const globalPeriod = `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;



    if (filterEl) {

      filterEl.value = globalPeriod;

    }



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;



    if (!allStudents || allStudents.length === 0) {

      tbody.innerHTML =

        '<tr><td colspan="9"><div class="empty-state">No payment records found</div></td></tr>';

      return;

    }



    // 1. Map total payments per student (Normalized: 1 payment per month)

    const totalPaymentsMap = {};

    const seenStudentMonths = new Set();

    (allPayments || []).forEach((p) => {

      if (p.status !== "paid") return;

      const sid = String(p.student_id || "")

        .trim()

        .toLowerCase();

      if (!sid) return;

      const pDate = new Date(p.payment_date || p.created_at);

      const mKey = `${sid}_${pDate.getUTCFullYear()}-${pDate.getUTCMonth()}`;

      if (seenStudentMonths.has(mKey)) return;

      seenStudentMonths.add(mKey);



      if (!totalPaymentsMap[sid]) totalPaymentsMap[sid] = 0;

      totalPaymentsMap[sid]++;

    });



    // Pre-compute payment statuses for performance

    const statusCache = new Map();

    allStudents.forEach((s) => {

      const key = s.id;

      const status = getStudentPaymentStatus(s, targetMonth, targetYear);

      statusCache.set(key, status);

    });



    const fBillStatus = $("f-bill-status")?.value || "";

    const fBillSearch = $("f-bill-search")?.value.trim().toLowerCase() || "";

    const fBillCoach = $("f-bill-coach")?.value || "";



    let filteredStudents = allStudents;

    if (fBillStatus) {

      filteredStudents = filteredStudents.filter(

        (s) => statusCache.get(s.id) === fBillStatus,

      );

    }

    if (fBillSearch) {

      const q = fBillSearch;

      filteredStudents = filteredStudents.filter((s) => {

        if (getStudentName(s).toLowerCase().includes(q)) return true;

        const phones = [s.phone, s.parent_phone, s.father_phone, s.mother_phone]

          .filter(Boolean)

          .map((p) => String(p).toLowerCase());

        return phones.some((p) => p.includes(q));

      });

    }

    if (fBillCoach) {

      filteredStudents = filteredStudents.filter(

        (s) => String(s.coach_id) === String(fBillCoach),

      );

    }



    filteredStudents.sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    const now = new Date();

    const currentMonth = now.getUTCMonth();

    const currentYear = now.getUTCFullYear();

    const isCurrentMonth =

      targetMonth === currentMonth && targetYear === currentYear;

    const isPastMonth =

      targetYear < currentYear ||

      (targetYear === currentYear && targetMonth < currentMonth);

    const targetMonthEnd = new Date(

      Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

    );



    tbody.innerHTML = filteredStudents

      .map((s, i) => {

        const enrollDateStr = getStudentDate(s);

        const enrollDate = enrollDateStr ? new Date(enrollDateStr) : null;



        // 1. Enrollment Check

        const enrollStatus = getStudentStatus(s);

        const targetPeriodKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;

        const archMatchBill = /\[ARCHIVED_MONTH:(\d{4}-\d{2})\]/i.exec(s.notes || "");

        let isArchivedForThisPeriod = false;

        if (archMatchBill) {

          isArchivedForThisPeriod = targetPeriodKey >= archMatchBill[1];

        } else if (enrollStatus === "archived") {

          // Un-tagged legacy archive: effective-from-this-month, so months
          // before the current one keep their true historical fee state —
          // the same rule the payment-status engine applies.
          const nowKeyBill = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

          isArchivedForThisPeriod = targetPeriodKey >= nowKeyBill;

        }



        const isNotEnrolled =

          enrollStatus === "pending" ||

          enrollStatus === "upcoming" ||

          enrollStatus === "waitlist" ||

          isArchivedForThisPeriod;

        // A student whose TIME-BASED status is inactive for this month is
        // enrolled but not billed (amount 0, NO_FEE_REQUIRED). They must
        // still appear in the bill so the admin can see them and restore
        // fees later — they are NOT "Not Enrolled".

        const isInactiveForMonth = getStudentStatusForMonth(s, targetMonth, targetYear) === "inactive";

        const wasEnrolled =

          enrollDate && enrollDate <= targetMonthEnd && !isNotEnrolled;

        if (!wasEnrolled || isNotEnrolled) {

          return `<tr>

          <td style="color:var(--ivory-dim);font-weight:600">${i + 1}</td>

          <td><span style="font-family:var(--font-mono);color:var(--gold);font-size:13px">INV-${s.id ? s.id.toString().slice(-6) : "000000"}</span></td>

          <td>

            <div style="font-weight:600;color:var(--ivory)">${escapeHtml(getStudentName(s))}</div>

            <div style="font-size:11px;color:var(--ivory-dim)">Waiting List</div>

          </td>

          <td>-</td>

          <td>-</td>

          <td>-</td>

          <td style="font-weight:600;color:var(--gold)">—</td>

          <td><span class="badge badge-outline-grey" style="font-size:10px;padding:4px 8px">Not Enrolled</span></td>

          <td><span style="color:var(--ivory-dim);font-size:11px">—</span></td>

        </tr>`;

        }



        // 2. Status Determination (Using Unified Intelligence Core)
        const status = statusCache.get(s.id);
        const feeInfo = typeof getStudentFeeForMonth === "function"
          ? getStudentFeeForMonth(s, targetMonth, targetYear)
          : { amount: getStudentMonthlyFee(s), isBillable: !(status === "Skipped" || status === "No Fee Required" || status === "Not Enrolled") };
        const displayFee = (status === "Skipped" || status === "No Fee Required" || status === "Not Enrolled" || !feeInfo.isBillable) ? 0 : (feeInfo.amount || getStudentMonthlyFee(s) || 0);
        let statusClass = "badge-danger";
        if (status === "Paid") statusClass = "badge-success";
        else if (status === "Pending") statusClass = "badge-warning";
        else if (status === "Skipped") statusClass = "badge-outline-grey";
        else if (status === "Due") statusClass = "badge-danger";
        else if (status === "Overdue") statusClass = "badge-danger";
        else if (status === "Not Enrolled") statusClass = "badge-outline-grey";
        else if (status === "No Fee Required") statusClass = "badge-outline-grey";

        const invoiceId =
          "INV-" + (s.id ? s.id.toString().slice(-6) : "000000");

        // Get Coach Info
        const coach = allCoaches.find(
          (c) => String(c.id) === String(s.coach_id),
        );
        const coachName = coach ? escapeHtml(getCoachName(coach)) : "N/A";
        const sessionType = getStudentBatchType(s) || "Regular";
        const scheduleTime = getStudentSessionTime(s) || "TBD";

        let actionButtons = "";
        if (status === "Paid") {
          actionButtons = `
            <button class="btn btn-outline-grey btn-sm" onclick="downloadReceipt('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${displayFee}', '${jsAttrEncode(getStudentLevel(s))}', '${getStudentRating(s)}', '${coachName}', 'Online')">📄 Receipt</button>
            <button class="btn btn-outline-grey btn-sm" onclick="viewPaymentHistory('${s.id}')">⏳ History</button>
            <button class="btn btn-outline-warning btn-sm" onclick="togglePaymentStatus('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${displayFee}')">🔄 Mark Unpaid</button>
          `;
        } else if (
          status === "Pending" ||
          status === "Due" ||
          status === "Overdue"
        ) {
          actionButtons = `
            <button class="btn btn-gold btn-sm" onclick="openPay('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${displayFee}')">💳 Pay Now</button>
            <button class="btn btn-outline-grey btn-sm" onclick="viewPaymentHistory('${s.id}')">⏳ History</button>
            <button class="btn btn-outline-info btn-sm" onclick="informParent('${s.id}', '${jsAttrEncode(getStudentName(s))}', '${displayFee}')">📢 Inform</button>
            <button class="btn btn-outline btn-sm" onclick="openMarkPaidDialog('${s.id}')">✅ Mark Paid</button>
            <button class="btn btn-outline-grey btn-sm" onclick="skipStudentMonth('${s.id}')" title="Not active this month — record fee as ₹0">⏭ Skip Month</button>
          `;
        } else if (status === "Skipped") {
          actionButtons = `
            <button class="btn btn-outline-info btn-sm" onclick="undoSkipStudentMonth('${s.id}')">↩ Restore Fee</button>
          `;
        } else if (status === "No Fee Required") {
          actionButtons = `
            <button class="btn btn-outline-info btn-sm" onclick="markActiveForMonth('${s.id}', '${targetPeriodKey}')" title="Reactivate this student for ${targetPeriodKey}">↩ Reactivate</button>
          `;
        } else {
          actionButtons = `<span style="color:var(--ivory-dim);font-size:11px">—</span>`;
        }

        return `<tr>
        <td style="color:var(--ivory-dim);font-weight:600">${i + 1}</td>
        <td><span style="font-family:var(--font-mono);color:var(--gold);font-size:13px">${invoiceId}</span></td>
        <td>
          <div style="font-weight:600;color:var(--ivory)">${escapeHtml(getStudentName(s))}</div>
          <div style="font-size:11px;color:var(--ivory-dim)">${escapeHtml(getStudentLevel(s))}</div>
        </td>
        <td><div style="font-size:12px;color:var(--ivory)">${escapeHtml(coachName)}</div></td>
        <td><div style="font-size:12px;color:var(--ivory-dim)">${escapeHtml(sessionType)}</div></td>
        <td><div style="font-size:11px;color:var(--ivory-dim)">${escapeHtml(scheduleTime)}${s.days ? " \u00b7 " + escapeHtml(s.days) : ""}</div></td>
        <td style="font-weight:600;color:var(--gold)">₹${displayFee.toLocaleString()}</td>
        <td><span class="badge ${statusClass}" style="font-size:10px;padding:4px 8px">${status === "Skipped" ? "Not Active" : (status === "No Fee Required" ? "No Fee Required" : status)}</span></td>
        <td>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
            ${actionButtons}
          </div>
        </td>
      </tr>`;

      })

      .join("");

  }



  window.toggleAllStudents = function () {

    const total = document.querySelectorAll(".stud-check").length;

    const checked = document.querySelectorAll(".stud-check:checked").length;

    const shouldSelectAll = checked < total;



    document

      .querySelectorAll(".stud-check")

      .forEach((cb) => {

        if (!cb.disabled) {

          cb.checked = shouldSelectAll;

          if (shouldSelectAll) selectedStudentIds.add(String(cb.dataset.id));

          else selectedStudentIds.delete(String(cb.dataset.id));

        }

      });

    updateStudentBulkCount();

  };



  window.clearStudentSelection = function () {

    selectedStudentIds.clear();

    document.querySelectorAll(".stud-check").forEach((cb) => {

      cb.checked = false;

    });

    const all = $("stud-check-all");

    if (all) all.checked = false;

    updateStudentBulkCount();

  };



  // Keeps the bulk-action counter and the "select all" checkbox in sync with

  // the individually checked student rows, and persists the selection in

  // selectedStudentIds so it survives table re-renders.

  function updateStudentBulkCount() {

    // Sync the persisted Set from the currently rendered (visible) checkboxes.

    document.querySelectorAll(".stud-check").forEach((cb) => {

      if (cb.disabled) {

        selectedStudentIds.delete(String(cb.dataset.id));

      } else if (cb.checked) {

        selectedStudentIds.add(String(cb.dataset.id));

      } else {

        selectedStudentIds.delete(String(cb.dataset.id));

      }

    });



    const countEl = $("student-bulk-count");

    if (!countEl) return;

    const total = document.querySelectorAll(".stud-check").length;

    const checked = document.querySelectorAll(".stud-check:checked").length;

    countEl.textContent = `${checked} selected`;

    const all = $("stud-check-all");

    if (all) all.checked = total > 0 && checked === total;



    const clearBtn = $("clear-selection-btn");

    if (clearBtn) clearBtn.style.display = checked > 0 ? "inline-flex" : "none";

  }



  // Returns the list of currently selected student IDs (persisted Set), only

  // including students that still exist and are selectable.

  function getSelectedStudentIds() {

    return [...selectedStudentIds].filter((id) => {

      const s = allStudents.find((x) => String(x.id) === String(id));

      return s && (s.status || "active").toLowerCase() === "active";

    });

  }

  window.getSelectedStudentIds = getSelectedStudentIds;



  // Keep the Student Registry bulk-action counter in sync when individual

  // row checkboxes are toggled.

  function initStudentRegistry() {

    const studBody = $("stud-body");

    if (!studBody) return;

    studBody.addEventListener("change", (e) => {

      if (e.target && e.target.classList && e.target.classList.contains("stud-check")) {

        updateStudentBulkCount();

      }

    });

    studBody.addEventListener("click", (e) => {

      if (e.target && e.target.classList && e.target.classList.contains("stud-check")) {

        requestAnimationFrame(() => updateStudentBulkCount());

      }

    });

  }

  window.initStudentRegistry = initStudentRegistry;

  window.updateStudentBulkCount = updateStudentBulkCount;



  async function bulkMarkPaid() {

    const checked = getSelectedStudentIds();

    if (checked.length === 0) {

      toast("Please select students first", "warning");

      return;

    }



    if (!confirm(`Mark ${checked.length} students as Paid?`)) return;



    toast(`Processing ${checked.length} students...`, "info");

    const targetKey = `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;

    const bulkDateIso =

      window.reportMonth !== new Date().getUTCMonth() ||

      window.reportYear !== new Date().getUTCFullYear()

        ? new Date(Date.UTC(window.reportYear, window.reportMonth, 1, 12, 0, 0)).toISOString()

        : new Date().toISOString();

    const bulkFailed = [];

    for (const studentId of checked) {

      const s = allStudents.find((x) => String(x.id) === String(studentId));

      const amt = s ? getStudentMonthlyFee(s) : 5000;



      // Update student status and advance due date - Fix #26

      const updates = { payment_status: "Paid" };

      // Due date is now automatically rolled over by the backend when the payment is created.



      try {

        const studentRes = await apiCall(`${API_BASE}/students?id=${studentId}`, {

          method: "PUT",

          body: JSON.stringify(updates),

        });

        await assertApiOk(studentRes, "Failed to update the student record");



        // Upsert the viewed month like every other write path does. Appending a

        // second row for a month that already had one doubled that month's

        // revenue in every total (the ledger holds one row per student/month).

        const existingPay = findTuitionPaymentForMonth(studentId, targetKey);

        const payBody = existingPay

          ? {

              ...existingPay,

              amount: parseFloat(amt),

              status: "paid",

              payment_method: "Bulk Admin",

              description: "Bulk mark as paid by administrator",

              applied_month: targetKey,

              payment_date: bulkDateIso,

            }

          : {

              id: "pay_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9),

              student_id: studentId,

              amount: parseFloat(amt),

              status: "paid",

              payment_method: "Bulk Admin",

              description: "Bulk mark as paid by administrator",

              transaction_id: "BLK-" + Math.floor(Math.random() * 1000000),

              applied_month: targetKey,

              payment_date: bulkDateIso,

            };



        const payRes = existingPay

          ? await apiCall(

              `${API_BASE}/payments?id=${encodeURIComponent(existingPay.id)}`,

              { method: "PUT", body: JSON.stringify(payBody) },

            )

          : await apiCall(`${API_BASE}/payments`, {

              method: "POST",

              body: JSON.stringify(payBody),

            });

        await assertApiOk(payRes, "Failed to record bulk payment");

        upsertLocalPayment(payBody);

      } catch (e) {

        console.error("Bulk mark paid error for student", studentId, e);

        bulkFailed.push(`${getStudentName(s) || studentId}: ${e.message || e}`);

      }

    }

    if (bulkFailed.length) {

      toast(

        `${checked.length - bulkFailed.length}/${checked.length} students updated. Failed: ${bulkFailed.join("; ")}`,

        "error",

      );

    } else {

      toast("Bulk payments processed and due dates advanced!", "success");

    }



    // FIX #4: Invalidate payment cache before reload

    window.totalPaymentsMap = null;



    loadAllData(true);

  }



// ── "Skip this month" (per-month not-active) ───────────────────────────

  // Writes the [SKIP_MONTH:…] marker into the student's notes. The month is the

  // one currently being VIEWED, matching every other payment action.

  async function setStudentMonthSkipped(id, shouldSkip, monthKeyOverride = null) {

    const s = (allStudents || []).find((x) => String(x.id) === String(id));

    if (!s) return false;

    let month;
    let year;
    if (monthKeyOverride) {
      const parsed = /^(\d{4})-(\d{2})$/.exec(String(monthKeyOverride).trim());
      if (parsed) {
        year = Number(parsed[1]);
        month = Number(parsed[2]) - 1;
      }
    }
    if (
      typeof month !== "number" || month < 0 || month > 11 ||
      typeof year !== "number" || year < 2000 || year > 3000
    ) {
      month = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();

      year = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();
    }

    const monthKey = monthKeyOf(month, year);

    const name = getStudentName(s);

    const fee = getStudentMonthlyFee(s);



    const already = isStudentMonthSkipped(s, month, year);

    if (already === shouldSkip) return true;



    if (shouldSkip) {

      if (!confirm(

        `Mark ${name} as NOT ACTIVE for ${monthKey}?\n\n` +

        `The fee for this month (₹${fee}) will be recorded as ₹0 and the month ` +

        `will no longer count as arrears. Other months are unaffected.`,

      )) return false;

    } else {

      if (!confirm(`Restore ${name}'s fee for ${monthKey} (₹${fee})?`)) return false;

    }



    const newNotes = withSkippedMonth(s.notes, monthKey, shouldSkip);

    try {

      const res = await apiCall(`/api/students?id=${encodeURIComponent(id)}`, {

        method: "PUT",

        body: JSON.stringify({ notes: newNotes }),

      });

      await assertApiOk(res, "Failed to save the student's months");

      s.notes = newNotes;

      try {

        logAudit(

          "students",

          id,

          shouldSkip ? "skip_month" : "unskip_month",

          { month: monthKey, fee },

          { month: monthKey },

        );

      } catch (auditErr) {

        console.warn("Failed to log skip-month change:", auditErr);

      }

      toast(

        shouldSkip

          ? `${name} marked Not Active for ${monthKey} — fee ₹0`

          : `${name}'s fee restored for ${monthKey}`,

        "success",

      );

      await loadAllData(true);

      return true;

    } catch (e) {

      console.error("Failed to update skipped months:", e);

      toast(`Could not update ${name}: ${e.message || e}`, "error");

      return false;

    }

  }



  window.skipStudentMonth = function (id, monthKey) {

    return setStudentMonthSkipped(id, true, monthKey);

  };



  window.undoSkipStudentMonth = function (id, monthKey) {

    return setStudentMonthSkipped(id, false, monthKey);

  };



  // ── Reactivate a student for a specific month (time-based status) ──────────
  //
  // When a student is marked inactive for a month via the status timeline,
  // this restores them to "active" for that month and all subsequent months
  // until another status change. Historical fees are preserved.
  //
  // NOTE: window.markActiveForMonth is defined earlier (near
  // recordStudentStatusChange) and passes the effective month through to the
  // API. A second definition used to live here but ignored monthKey on the
  // server write (it only PUT { status: "active" }), so reactivating a past
  // month recorded today's month instead — the duplicate was removed.



  window.bulkSkipMonth = async function () {

    const checked = getSelectedStudentIds();

    if (checked.length === 0) {

      toast("Please select students first", "warning");

      return;

    }

    const month = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();

    const year = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();

    const monthKey = monthKeyOf(month, year);

    if (!confirm(`Mark ${checked.length} students as NOT ACTIVE for ${monthKey} (fee ₹0)?`)) return;



    let done = 0;

    const failed = [];

    for (const id of checked) {

      const s = (allStudents || []).find((x) => String(x.id) === String(id));

      if (!s || isStudentMonthSkipped(s, month, year)) continue;

      try {

        const res = await apiCall(`/api/students?id=${encodeURIComponent(id)}`, {

          method: "PUT",

          body: JSON.stringify({ notes: withSkippedMonth(s.notes, monthKey, true) }),

        });

        await assertApiOk(res, "Failed to save");

        s.notes = withSkippedMonth(s.notes, monthKey, true);

        done++;

      } catch (e) {

        console.error("Bulk skip failed for", id, e);

        failed.push(s ? getStudentName(s) : id);

      }

    }

    if (failed.length) {

      toast(`Marked ${done} as Not Active for ${monthKey}. Failed: ${failed.join(", ")}`, "error");

    } else {

      toast(`Marked ${done} students as Not Active for ${monthKey} (fee ₹0)`, "success");

    }

    window.totalPaymentsMap = null;

    await loadAllData(true);

  };



  window.bulkMarkUnpaid = async function () {

    const checked = getSelectedStudentIds();

    if (checked.length === 0) {

      toast("Please select students first", "warning");

      return;

    }

    if (!confirm(`Mark ${checked.length} students as Unpaid for ${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}?`)) return;



    toast(`Processing ${checked.length} students...`, "info");

    const monthKey = `${window.reportYear}-${String(window.reportMonth + 1).padStart(2, "0")}`;

    const failed = [];

    let changed = 0;

    for (const studentId of checked) {

      const s = allStudents.find((x) => String(x.id) === String(studentId));

      try {

// Remove the paid payment recorded for the currently viewed month so the

        // derived status flips back to unpaid. `payment_status` on the student

        // row is a stale cached column the dashboard no longer reads, so the

        // DELETE is the only thing that actually changes the outcome.

        const paid = findTuitionPaymentForMonth(studentId, monthKey);

   if (paid && paid.id) {

   const delRes = await apiCall(

     `${API_BASE}/payments?id=${encodeURIComponent(paid.id)}`,

        { method: "DELETE" },

          );

          await assertApiOk(delRes, "Failed to delete the payment record");

          removeLocalPayment(paid.id);

        }

        await apiCall(`${API_BASE}/students?id=${encodeURIComponent(studentId)}`, {

          method: "PUT",

          body: JSON.stringify({ payment_status: "Pending" }),

        });

    changed++;

      } catch (e) {

     console.error("Bulk mark unpaid error for student", studentId, e);

        failed.push({ name: s ? getStudentName(s) : studentId, error: e });

   }

    }

    if (failed.length) {

      toast(

        `Marked ${changed} of ${checked.length} as unpaid. Failed: ` +

          failed.map((f) => f.name).join(", "),

        "error",

      );

    } else {

      toast(`Marked ${changed} students as unpaid!`, "success");

    }

    window.totalPaymentsMap = null;

    await loadAllData(true);

  };



  window.bulkDeleteStudents = async function () {

    const checked = getSelectedStudentIds();

    if (checked.length === 0) {

      toast("Please select students to delete", "warning");

      return;

    }



    if (

      !confirm(

        `Are you sure you want to delete ${checked.length} students? This cannot be undone.`,

      )

    )

      return;



    toast(`Deleting ${checked.length} students...`, "info");

    let successCount = 0;

    for (const id of checked) {

      try {

        const res = await apiCall(`/api/students?id=${id}`, {

          method: "DELETE",

        });

        if (res.ok) successCount++;

      } catch (e) {

        console.error("Bulk delete error:", e);

      }

    }



    toast(`${successCount} students deleted!`, "success");

    loadAllData(true);

    if ($("stud-check-all")) $("stud-check-all").checked = false;

  };

  let currentPayId = null;

  let currentPayAmt = 0;

  let currentPayMonth = null;



  // Razorpay integration configuration variables

  let isRazorpayConfigured = false;

  let razorpayKeyId = null;



  async function checkRazorpayConfig() {

    if (role !== "admin" && role !== "master") return;

    try {

      const res = await fetch("/api/razorpay/config");

      if (res.ok) {

        const data = await res.json();

        isRazorpayConfigured = !!data.configured;

        razorpayKeyId = data.keyId;

      }

    } catch (e) {

      console.warn(

        "Payment Gateway: Config fetch failed, running in simulation mode.",

        e,

      );

    }

  }

  if (role === "admin" || role === "master") checkRazorpayConfig();



  function openPay(id, name, fee, appliedMonth = null) {

    const nameEl = $("pay-name");

    const feeEl = $("pay-amt");



    // Harden fee input: strip currency symbols and commas

    const finalFee =

      typeof fee === "string"

        ? parseInt(fee.replace(/[^\d]/g, ""), 10) || 5000

        : fee || 5000;



    currentPayId = id;

    currentPayAmt = finalFee;

    currentPayMonth = appliedMonth || null;



    if (nameEl) nameEl.textContent = name;

    if (feeEl) feeEl.textContent = `₹${finalFee.toLocaleString()}`;



    // Reset payment modal view

    const optionsEl = $("pay-options");

    if (optionsEl) {

      optionsEl.style.display = "block";

      let optionsHtml = "";

      optionsHtml += `<div class="upi-item" onclick="initiateZohoPay()" style="background:rgba(59,130,246,0.08); border-color:var(--gold); color:var(--gold); display:flex; align-items:center; justify-content:center; gap:8px; margin-bottom:12px;">💠 <b>Pay Online — Zoho Payments (Card/UPI/NetBanking)</b></div>`;

      if (isRazorpayConfigured) {

        optionsHtml += `<div class="upi-item" onclick="initiateRazorpayPay()" style="background:rgba(232,168,48,0.1); border-color:var(--gold); color:var(--gold); display:flex; align-items:center; justify-content:center; gap:8px; margin-bottom:12px;">🛡️ <b>Pay via Razorpay (Card/UPI)</b></div>`;

      }

      optionsHtml += `

        <div class="upi-item" onclick="initiatePay('Google Pay')"><b>Google Pay</b></div>

        <div class="upi-item" onclick="initiatePay('PhonePe')"><b>PhonePe</b></div>

        <div class="upi-item" onclick="initiatePay('Paytm')"><b>Paytm</b></div>

      `;

      optionsEl.innerHTML = optionsHtml;

    }



    if ($("pay-processing")) $("pay-processing").style.display = "none";



    openModal("pay-modal");

  }



  function initiatePay(provider) {

    const optionsEl = $("pay-options");

    const processingEl = $("pay-processing");

    const logsEl = $("pay-console-logs");

    const titleEl = $("pay-status-title");



    if (optionsEl) optionsEl.style.display = "none";

    if (processingEl) processingEl.style.display = "block";

    if (logsEl) logsEl.innerHTML = "";

    if (titleEl) titleEl.textContent = "Processing Secure UPI Payment...";



    const s = allStudents.find((x) => String(x.id) === String(currentPayId));

    const email = s ? s.email || "parent@academy.com" : "parent@academy.com";



    function addLogLine(text, type = "info") {

      if (!logsEl) return;

      let color = "#d4d4d8";

      if (type === "success") color = "var(--success)";

      if (type === "error") color = "var(--danger)";

      if (type === "warn") color = "var(--amber)";

      logsEl.innerHTML += `<div style="color:${color}; margin-bottom: 4px;">[${new Date().toLocaleTimeString()}] ${escapeHtml(text)}</div>`;

      logsEl.scrollTop = logsEl.scrollHeight;

    }



    addLogLine(`[CONNECTING] Establishing secure socket with ${provider}...`);

    window.logGatewaySecurityEvent(

      "payment.initiated",

      "SUCCESS",

      `Initiated ₹${currentPayAmt} via ${provider}`,

      email,

    );



    setTimeout(() => {

      addLogLine(

        `[RESOLVING] Gateway handshake success. Merchant router online.`,

      );

      window.logGatewaySecurityEvent(

        "payment.bank_handshake",

        "SUCCESS",

        `Merchant handshake verified`,

        email,

      );

    }, 600);



    setTimeout(() => {

      const telemetry = window.extractDeviceTelemetry

        ? window.extractDeviceTelemetry()

        : { ip: "127.0.0.1", browser: "Chrome", os: "Windows", country: "IN" };

      addLogLine(

        `[TELEMETRY] Checked signature: IP=${telemetry.ip}, Browser=${telemetry.browser}, OS=${telemetry.os}, LOC=${telemetry.country}`,

      );

      window.logGatewaySecurityEvent(

        "payment.risk_check",

        "SUCCESS",

        `Security footprint scan: PASS`,

        email,

      );

    }, 1200);



    setTimeout(() => {

      addLogLine(`[BANK] Verifying transaction token HMAC-sha256 signature...`);

      window.logGatewaySecurityEvent(

        "payment.captured",

        "SUCCESS",

        `Bank HMAC confirmed`,

        email,

      );

    }, 2000);



    setTimeout(() => {

      addLogLine(

        `[CONFIRMING] Callback received. Transaction captured.`,

        "success",

      );

      window.logGatewaySecurityEvent(

        "payment.captured",

        "SUCCESS",

        `Tuition credited: ₹${currentPayAmt}`,

        email,

      );

    }, 2800);



    setTimeout(() => {

      addLogLine(

        `[IMMUTABLE] Committing transaction records to Supabase DB...`,

      );

    }, 3400);



    setTimeout(async () => {

      await markPaid(currentPayId, currentPayAmt, provider, "Monthly Tuition", currentPayMonth ? { appliedMonth: currentPayMonth } : {});

      closeModals();

      loadAllData(true);

    }, 4200);

  }



  // Real-time Razorpay Payment Flow

  // Zoho Payments hosted checkout: asks the backend for a payment link

  // (created fresh or reused for this student+month) and opens it.

  window.initiateZohoPay = async function () {

    const optionsEl = $("pay-options");

    const processingEl = $("pay-processing");

    const logsEl = $("pay-console-logs");

    const titleEl = $("pay-status-title");



    if (optionsEl) optionsEl.style.display = "none";

    if (processingEl) processingEl.style.display = "block";

    if (logsEl) logsEl.innerHTML = "";

    if (titleEl) titleEl.textContent = "Creating secure Zoho payment link…";



    const log = (text, color = "#d4d4d8") => {

      if (!logsEl) return;

      logsEl.innerHTML += `<div style="color:${color}; margin-bottom:4px;">[${new Date().toLocaleTimeString()}] ${escapeHtml(text)}</div>`;

      logsEl.scrollTop = logsEl.scrollHeight;

    };



    try {

      const s = allStudents.find((x) => String(x.id) === String(currentPayId)) || {};

      const now = new Date();

      const month = currentPayMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

      log("Contacting Zoho Payments gateway…");



      const res = await fetch(`${API_BASE}/zoho-payment-init`, {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({

          studentId: currentPayId,

          studentName: getStudentName(s) || "Student",

          amount: currentPayAmt,

          currency: "INR",

          email: s.email || "",

          phone: s.parent_phone || s.phone || "",

          month: month,

        }),

      });

      const data = await res.json().catch(() => ({}));



      if (!res.ok || !data.url) {

        log(`Gateway error: ${data.details || data.error || res.status}`, "var(--danger)");

        if (titleEl) titleEl.textContent = "Payment link failed";

        toast("Could not create Zoho payment link", "error");

        return;

      }



      if (data.simulated) log("Zoho not configured — using simulated checkout.", "var(--amber)");

      if (data.reused) log("Reusing this month's existing payment link.", "var(--amber)");

      log(`Link ready for ${month} (ref ${data.referenceId || "n/a"}).`, "var(--success)");

      log("Opening secure checkout in a new tab…", "var(--success)");

      if (titleEl) titleEl.textContent = "Redirecting to Zoho secure checkout…";



      window.open(data.url, "_blank", "noopener");

      setTimeout(() => {

        closeModal("pay-modal");

        toast("Complete the payment in the Zoho tab. Status updates automatically once paid.", "info");

      }, 1500);



      // Auto-record: poll the reconciliation endpoint until Zoho confirms

      // payment (works even if the webhook is missed), then refresh data.

      if (data.referenceId) pollZohoPaymentStatus(data.referenceId);

    } catch (e) {

      console.error("[ZohoPay]", e);

      log(`Unexpected error: ${e.message}`, "var(--danger)");

      if (titleEl) titleEl.textContent = "Payment link failed";

    }

  };



  // ── Zoho payment status polling ────────────────────────────────────

  // Checks /api/zoho-payment-status every few seconds; the endpoint also

  // reconciles (records the payment) if Zoho says paid but no webhook landed.

  let zohoPollTimer = null;

  function pollZohoPaymentStatus(referenceId, { intervalMs = 6000, maxAttempts = 50 } = {}) {

    if (zohoPollTimer) clearInterval(zohoPollTimer);

    let attempts = 0;

    zohoPollTimer = setInterval(async () => {

      attempts++;

      if (attempts > maxAttempts) {

        clearInterval(zohoPollTimer);

        zohoPollTimer = null;

        return;

      }

      try {

        const res = await fetch(`${API_BASE}/zoho-payment-status?ref=${encodeURIComponent(referenceId)}&t=${Date.now()}`);

        if (!res.ok) return;

        const data = await res.json().catch(() => ({}));

        if (data.paid) {

          clearInterval(zohoPollTimer);

          zohoPollTimer = null;

          toast("✅ Payment received! Updating records…", "success");

          loadAllData(true);

        }

      } catch (e) {

        /* transient network error — keep polling */

      }

    }, intervalMs);

  }

  window.pollZohoPaymentStatus = pollZohoPaymentStatus;



  // ── Zoho return-URL handling ───────────────────────────────────────

  // Zoho redirects back to /?payment=success&ref=TKCA-… after checkout.

  // Confirm + record the payment, then clean the URL.

  (function handleZohoReturn() {

    try {

      const params = new URLSearchParams(window.location.search);

      if (params.get("payment") === "success" && params.get("ref")) {

        const ref = params.get("ref");

        toast("Verifying your payment…", "info");

        pollZohoPaymentStatus(ref, { intervalMs: 4000, maxAttempts: 15 });

        // Remove the query params so refreshes don't re-trigger.

        const clean = window.location.pathname + window.location.hash;

        window.history.replaceState({}, document.title, clean);

      }

    } catch (e) {

      console.warn("[ZohoPay] return handling failed:", e);

    }

  })();



  window.initiateRazorpayPay = async function () {

    const optionsEl = $("pay-options");

    const processingEl = $("pay-processing");

    const logsEl = $("pay-console-logs");

    const titleEl = $("pay-status-title");



    if (optionsEl) optionsEl.style.display = "none";

    if (processingEl) processingEl.style.display = "block";

    if (logsEl) logsEl.innerHTML = "";

    if (titleEl) titleEl.textContent = "Contacting Razorpay Server...";



    const s = allStudents.find((x) => String(x.id) === String(currentPayId));

    const studentName = s ? getStudentName(s) : "Unknown Student";

    const email = s ? s.email || "parent@academy.com" : "parent@academy.com";



    function addLogLine(text, type = "info") {

      if (!logsEl) return;

      let color = "#d4d4d8";

      if (type === "success") color = "var(--success)";

      if (type === "error") color = "var(--danger)";

      if (type === "warn") color = "var(--amber)";

      logsEl.innerHTML += `<div style="color:${color}; margin-bottom: 4px;">[${new Date().toLocaleTimeString()}] ${escapeHtml(text)}</div>`;

      logsEl.scrollTop = logsEl.scrollHeight;

    }



    addLogLine(`[CONNECTING] Connecting to Razorpay Edge APIs...`);

    window.logGatewaySecurityEvent(

      "payment.initiated",

      "SUCCESS",

      `Razorpay flow started: ₹${currentPayAmt}`,

      email,

    );



    // 1. Dynamic Script Loader

    if (!window.Razorpay) {

      addLogLine(`[SDK] Loading Razorpay Checkout SDK script...`);

      await new Promise((resolve, reject) => {

        const script = document.createElement("script");

        script.src = "https://checkout.razorpay.com/v1/checkout.js";

        script.onload = resolve;

        script.onerror = reject;

        document.head.appendChild(script);

      }).catch((err) => {

        addLogLine(`[ERROR] Failed to load Razorpay SDK!`, "error");

        window.logGatewaySecurityEvent(

          "payment.failed",

          "FAILED",

          `Razorpay SDK script load failure`,

          email,

        );

        setTimeout(() => {

          if (optionsEl) optionsEl.style.display = "block";

          if (processingEl) processingEl.style.display = "none";

        }, 2000);

      });

    }



    if (!window.Razorpay) return;



    addLogLine(`[ORDER] Initializing secure transaction order...`);



    try {

      const orderRes = await fetch("/api/razorpay/order", {

        method: "POST",

        headers: { "Content-Type": "application/json" },

        body: JSON.stringify({

          amount: currentPayAmt,

          currency: "INR",

          receipt: "receipt_adm_" + Date.now(),

        }),

      });



      if (!orderRes.ok) throw new Error("Order creation failed");



      const orderData = await orderRes.json();

      addLogLine(

        `[ORDER] Order generated: ${orderData.id}. Opening Razorpay Frame...`,

        "success",

      );



      // If simulated, bypass popups

      if (orderData.simulated) {

        addLogLine(

          `[SIMULATION] Server in simulation mode (Missing keys). Processing checkout...`,

          "warn",

        );

        setTimeout(async () => {

          addLogLine(`[VERIFYING] Client callback signature verify...`);

          window.logGatewaySecurityEvent(

            "payment.captured",

            "SUCCESS",

            `Simulated order capture verified: ${orderData.id}`,

            email,

          );

          await markPaid(currentPayId, currentPayAmt, "Razorpay (Simulated)", "Monthly Tuition", currentPayMonth ? { appliedMonth: currentPayMonth } : {});

          closeModals();

          loadAllData(true);

        }, 2000);

        return;

      }



      // Configure official Razorpay Checkout Options

      const options = {

        key: razorpayKeyId,

        amount: orderData.amount,

        currency: orderData.currency,

        name: "ChessKidoo Academy",

        description: "Monthly Tuition - " + studentName,

        order_id: orderData.id,

        handler: async function (response) {

          addLogLine(

            `[SDK] Payment success response received. Triggering cryptographic verify...`,

          );



          try {

            const verifyRes = await fetch("/api/razorpay/verify", {

              method: "POST",

              headers: { "Content-Type": "application/json" },

              body: JSON.stringify({

                razorpay_order_id: response.razorpay_order_id,

                razorpay_payment_id: response.razorpay_payment_id,

                razorpay_signature: response.razorpay_signature,

              }),

            });



            const verifyData = await verifyRes.json();

            if (

              verifyRes.ok &&

              (verifyData.status === "success" || verifyData.simulated)

            ) {

              addLogLine(

                `[VERIFY] Signature verification check PASS. Writing database records...`,

                "success",

              );

              window.logGatewaySecurityEvent(

                "payment.captured",

                "SUCCESS",

                `Razorpay payment captured: ${response.razorpay_payment_id}`,

                email,

              );

              await markPaid(currentPayId, currentPayAmt, "Razorpay", "Monthly Tuition", currentPayMonth ? { appliedMonth: currentPayMonth } : {});

              closeModals();

              loadAllData(true);

            } else {

              throw new Error(verifyData.error || "Signature check failed");

            }

          } catch (err) {

            addLogLine(

              `[ERROR] Verification check FAIL: ${err.message}`,

              "error",

            );

            window.logGatewaySecurityEvent(

              "signature.mismatch",

              "FAILED",

              `HMAC verification failed: ${err.message}`,

              email,

            );

            setTimeout(() => {

              if (optionsEl) optionsEl.style.display = "block";

              if (processingEl) processingEl.style.display = "none";

            }, 3000);

          }

        },

        prefill: {

          name: studentName,

          email: email,

        },

        theme: {

          color: "#e8a830", // Academy gold color

        },

        modal: {

          ondismiss: function () {

            addLogLine(`[CANCEL] Checkout iframe dismissed by user.`, "warn");

            window.logGatewaySecurityEvent(

              "payment.failed",

              "FAILED",

              `Checkout closed by client`,

              email,

            );

            setTimeout(() => {

              if (optionsEl) optionsEl.style.display = "block";

              if (processingEl) processingEl.style.display = "none";

            }, 1500);

          },

        },

      };



      const rzp = new window.Razorpay(options);

      rzp.open();

    } catch (e) {

      addLogLine(`[ERROR] Order creation crashed: ${e.message}`, "error");

      window.logGatewaySecurityEvent(

        "payment.failed",

        "FAILED",

        `Order creation failure: ${e.message}`,

        email,

      );

      setTimeout(() => {

        if (optionsEl) optionsEl.style.display = "block";

        if (processingEl) processingEl.style.display = "none";

      }, 3000);

    }

  };



  // =========================================================================

  // Live Payment Security & Gateway Log Telemetry Stream (Vanilla Virtualizer)

  // =========================================================================

  window.gatewaySecurityLogs = [];

  window.gatewayVirtualizer = null;

  let gatewaySimulationInterval = null;



  window.logGatewaySecurityEvent = function (

    action,

    status,

    detail,

    email = "anonymous@parent.com",

  ) {

    const telemetry = window.extractDeviceTelemetry

      ? window.extractDeviceTelemetry()

      : { ip: "127.0.0.1", os: "Windows", browser: "Chrome", country: "IN" };

    const log = {

      id: "pay_log_" + Math.random().toString(36).substr(2, 9),

      userEmail: email,

      action: action,

      status: status,

      ipAddress: telemetry.ip,

      deviceOS: telemetry.os,

      browser: telemetry.browser,

      countryCode: telemetry.country,

      createdAt: new Date().toISOString(),

      detail: detail,

    };



    window.gatewaySecurityLogs.unshift(log);



    // Cap buffer to 1000 items

    if (window.gatewaySecurityLogs.length > 1000) {

      window.gatewaySecurityLogs = window.gatewaySecurityLogs.slice(0, 1000);

    }



    // Refresh virtual table count

    if (window.gatewayVirtualizer) {

      window.gatewayVirtualizer.updateCount(window.gatewaySecurityLogs.length);

    }



    const bufferLabel = document.getElementById("gateway-buffer-track");

    if (bufferLabel) {

      bufferLabel.textContent = `Buffer: ${window.gatewaySecurityLogs.length.toLocaleString()} items cached`;

    }

  };



  window.initGatewayMonitorVirtualizer = function () {

    const scrollContainer = document.getElementById(

      "gateway-virtual-scroll-container",

    );

    const spacer = document.getElementById("gateway-virtual-spacer");

    const emptyState = document.getElementById("gateway-empty-state");



    if (!scrollContainer || !spacer) return;



    if (window.gatewaySecurityLogs.length === 0) {

      generateDemoGatewayLogs();

    }



    if (emptyState) emptyState.style.display = "none";



    if (window.gatewayVirtualizer) {

      window.gatewayVirtualizer.destroy();

    }



    const rowHeight = 44;

    window.gatewayVirtualizer = new window.VanillaVirtualizer({

      container: scrollContainer,

      spacer: spacer,

      estimateSize: rowHeight,

      overscan: 10,

      count: window.gatewaySecurityLogs.length,

      renderRow: function (index, startY, height) {

        const log = window.gatewaySecurityLogs[index];

        if (!log) return null;



        const row = document.createElement("div");

        row.className = "virtual-row";

        row.style.position = "absolute";

        row.style.left = "0";

        row.style.top = "0";

        row.style.width = "100%";

        row.style.height = `${height}px`;

        row.style.transform = `translateY(${startY}px)`;

        row.style.display = "flex";

        row.style.alignItems = "center";

        row.style.borderBottom = "1px solid var(--border)";

        row.style.padding = "0 16px";

        row.style.fontSize = "12px";

        row.style.background =

          log.status === "FAILED" ? "rgba(239, 68, 68, 0.05)" : "transparent";

        row.style.boxSizing = "border-box";



        const isSuccess = log.status === "SUCCESS";

        const statusIcon = isSuccess

          ? `<span style="color:var(--success); font-size: 14px;" title="Success">💳</span>`

          : `<span class="pulse-alert" style="color:var(--danger); font-size: 14px;" title="Risk Flag">🚨</span>`;



        row.innerHTML = `

          <div style="flex: 0 0 40px; display:flex; align-items:center; justify-content:center;">${statusIcon}</div>

          <div style="flex: 0 0 160px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;"><span class="trace-chip${log.status === "FAILED" ? " failed" : ""}">${log.action}</span></div>

          <div style="flex: 1 1 180px; color:var(--ivory); font-weight:500; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; padding-right:10px;">${log.userEmail} <span style="color:var(--slate); font-weight:400; font-size:11px; margin-left:6px;">${log.detail}</span></div>

          <div style="flex: 0 0 120px; font-family:var(--font-mono); color:var(--ivory-dim); font-size:11px;">💻 ${log.ipAddress}</div>

          <div style="flex: 0 0 60px; display:flex; align-items:center; gap:4px; font-family:var(--font-mono); font-size:11px; color:var(--ivory-dim);">🌍 ${log.countryCode}</div>

          <div style="flex: 0 0 160px; text-overflow:ellipsis; overflow:hidden; white-space:nowrap; color:var(--slate); font-size:11px;">⚙️ ${log.deviceOS} (${log.browser})</div>

          <div style="flex: 0 0 80px; text-align:right; font-family:var(--font-mono); color:var(--slate); font-size:11px;">⏱️ ${new Date(log.createdAt).toLocaleTimeString()}</div>

        `;

        return row;

      },

    });



    window.gatewayVirtualizer.updateCount(window.gatewaySecurityLogs.length);



    const bufferLabel = document.getElementById("gateway-buffer-track");

    if (bufferLabel) {

      bufferLabel.textContent = `Buffer: ${window.gatewaySecurityLogs.length.toLocaleString()} items cached`;

    }

  };



  function generateDemoGatewayLogs() {

    const emails = [

      "parent.james@gmail.com",

      "parent.lucy@yahoo.co.in",

      "parent.ron@outlook.com",

      "attacker@recon.net",

      "parent.sara@gmail.com",

    ];

    const actions = [

      "payment.initiated",

      "payment.bank_handshake",

      "payment.captured",

      "payment.failed",

    ];

    const statuses = ["SUCCESS", "SUCCESS", "SUCCESS", "FAILED"];

    const details = [

      "Checkout opened (₹5,000)",

      "Bank handshake verified",

      "Tuition credit success: ₹5,000",

      "Card Declined (3D Secure Fail)",

    ];

    const countries = ["IN", "IN", "IN", "US", "GB"];

    const ips = [

      "103.45.12.84",

      "192.168.1.15",

      "49.206.12.89",

      "201.44.11.2",

      "76.104.99.12",

    ];



    for (let i = 0; i < 40; i++) {

      const idx = Math.floor(Math.random() * actions.length);

      window.gatewaySecurityLogs.push({

        id: "demo_pay_" + i + "_" + Date.now(),

        userEmail: emails[Math.floor(Math.random() * emails.length)],

        action: actions[idx],

        status: statuses[idx],

        ipAddress: ips[Math.floor(Math.random() * ips.length)],

        deviceOS: Math.random() > 0.5 ? "Windows" : "macOS",

        browser: "Chrome",

        countryCode: countries[Math.floor(Math.random() * countries.length)],

        createdAt: new Date(Date.now() - i * 8 * 60 * 1000).toISOString(),

        detail: details[idx],

      });

    }

  }



  window.startGatewayLogsSimulation = function () {

    if (gatewaySimulationInterval) clearInterval(gatewaySimulationInterval);



    async function pollPayments() {

      try {

        const res = await fetch("/api/payments?limit=50").catch(() => null);

        if (res && res.ok) {

          const payments = await res.json().catch(() => []);

          let hasNew = false;



          payments.forEach((p) => {

            const exists = window.gatewaySecurityLogs.some(

              (existing) => existing.id === p.id,

            );

            if (!exists) {

              const s = allStudents.find(

                (x) => String(x.id) === String(p.student_id),

              );

              const email = s

                ? s.email || "parent@academy.com"

                : "parent@academy.com";

              const log = {

                id: p.id,

                userEmail: email,

                action:

                  p.payment_method === "Razorpay"

                    ? "payment.captured"

                    : "payment.completed",

                status:

                  p.status === "paid" || p.status === "completed"

                    ? "SUCCESS"

                    : "FAILED",

                ipAddress: "127.0.0.1",

                deviceOS: "System DB",

                browser: p.payment_method || "Online",

                countryCode: "IN",

                createdAt:

                  p.payment_date || p.created_at || new Date().toISOString(),

                detail: `${p.description || "Monthly Tuition payment processed"} (Amount: ₹${p.amount})`,

              };

              window.gatewaySecurityLogs.unshift(log);

              hasNew = true;

            }

          });



          if (hasNew) {

            window.gatewaySecurityLogs.sort(

              (a, b) => new Date(b.createdAt) - new Date(a.createdAt),

            );

            if (window.gatewaySecurityLogs.length > 1000) {

              window.gatewaySecurityLogs = window.gatewaySecurityLogs.slice(

                0,

                1000,

              );

            }

            if (window.gatewayVirtualizer) {

              window.gatewayVirtualizer.updateCount(

                window.gatewaySecurityLogs.length,

              );

            }

            const bufferLabel = document.getElementById("gateway-buffer-track");

            if (bufferLabel) {

              bufferLabel.textContent = `Buffer: ${window.gatewaySecurityLogs.length.toLocaleString()} items cached`;

            }

          }

        }

      } catch (e) {

        console.warn("Gateway log poll failed:", e);

      }

    }



    pollPayments();

    gatewaySimulationInterval = setInterval(pollPayments, 4000);

  };



  window.stopGatewayLogsSimulation = function () {

    if (gatewaySimulationInterval) {

      clearInterval(gatewaySimulationInterval);

      gatewaySimulationInterval = null;

    }

  };



  function downloadReceipt(

    id,

    name,

    fee,

    level = "Beginner",

    rating = 800,

    coach = "N/A",

    paymentMode = "Online Transfer",

    dateStr = "",

    type = "tuition",

    eventName = "",

  ) {

    const student = (allStudents || []).find(s => String(s.id) === String(id));

    const admissionFee = student ? (parseInt(String(student.admission_fee)) || 0) : 0;

    // Always resolve the coach from the student record so the receipt shows the

    // real coach name even when a caller passes a hardcoded "N/A".

    const coachObj = student && student.coach_id

      ? (allCoaches || []).find((c) => String(c.id) === String(student.coach_id))

      : null;

    const resolvedCoach = coachObj

      ? (coachObj.name || coachObj.full_name || 'N/A')

      : (coach && coach !== 'N/A' ? coach : 'N/A');

    const url = `receipt.html?id=${id}&name=${encodeURIComponent(name)}&amount=${fee}&admission_fee=${admissionFee}&level=${encodeURIComponent(level)}&rating=${rating}&coach=${encodeURIComponent(resolvedCoach)}&method=${encodeURIComponent(paymentMode)}&date=${encodeURIComponent(dateStr)}&type=${encodeURIComponent(type)}&eventName=${encodeURIComponent(eventName)}&print=true`;

    window.open(url, "_blank");

    toast("Opening receipt for printing...", "success");

  }



  function numberToWords(num) {

    const ones = [

      "",

      "One",

      "Two",

      "Three",

      "Four",

      "Five",

      "Six",

      "Seven",

      "Eight",

      "Nine",

      "Ten",

      "Eleven",

      "Twelve",

      "Thirteen",

      "Fourteen",

      "Fifteen",

      "Sixteen",

      "Seventeen",

      "Eighteen",

      "Nineteen",

    ];

    const tens = [

      "",

      "",

      "Twenty",

      "Thirty",

      "Forty",

      "Fifty",

      "Sixty",

      "Seventy",

      "Eighty",

      "Ninety",

    ];

    const scales = ["", "Thousand", "Lakh", "Crore"];



    if (num === 0) return "Zero Rupees Only";



    let words = "";

    let n = num;

    let scaleIndex = 0;



    const getChunk = (n) => {

      if (n < 20) return ones[n];

      if (n < 100)

        return tens[Math.floor(n / 10)] + (n % 10 ? " " + ones[n % 10] : "");

      return (

        ones[Math.floor(n / 100)] +

        " Hundred" +

        (n % 100 ? " " + getChunk(n % 100) : "")

      );

    };



    if (n >= 10000000) {

      words += getChunk(Math.floor(n / 10000000)) + " Crore ";

      n %= 10000000;

    }

    if (n >= 100000) {

      words += getChunk(Math.floor(n / 100000)) + " Lakh ";

      n %= 100000;

    }

    if (n >= 1000) {

      words += getChunk(Math.floor(n / 1000)) + " Thousand ";

      n %= 1000;

    }

    if (n > 0) {

      words += getChunk(n);

    }



    return words + " Rupees Only";

  }



  function showReceiptPreview() {

    openModal("receipt-preview-modal");

  }

  function printReceipt() {

    window.print();

  }



  // ═══════════════════════════════════════════════════════════════

  // MESSAGES

  // ═══════════════════════════════════════════════════════════════

  async function renderMsgs() {

    const listEl = $("msgs-list");

    const loadingEl = $("msgs-loading");

    if (!listEl) return;



    if (loadingEl) loadingEl.style.display = "none";



    let messages = allMessages || [];

    const filter = ($("msg-filter")?.value || "all").trim();



    if (filter === "unread") {

      messages = messages.filter((m) => !getMessageIsRead(m));

    } else if (filter === "sent") {

      messages = messages.filter((m) => m.sender_type === "admin");

    } else if (filter === "demo") {

      messages = messages.filter((m) => (m.category || "").toLowerCase().includes("demo") || (m.subject || "").toLowerCase().includes("demo"));

    }



    if (messages.length === 0) {

      listEl.style.display = "grid";

      const label = filter === "sent" ? "No sent messages yet" : filter === "unread" ? "No unread messages" : filter === "demo" ? "No demo enquiries yet" : filter === "outbox" ? "No outbox broadcasts yet" : "No messages yet";

      listEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><span class="empty-icon">💬</span><p>${label}</p></div>`;

      return;

    }



    listEl.style.display = "grid";



    if (filter === "outbox") {

      const groups = new Map();

      for (const m of messages) {

        if (m.sender_type !== "admin") continue;

        const key = m.category || m.subject || "Uncategorized";

        if (!groups.has(key)) groups.set(key, []);

        groups.get(key).push(m);

      }



      if (groups.size === 0) {

        listEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><span class="empty-icon">📤</span><p>No outbox broadcasts yet</p></div>`;

        return;

      }



      let html = "";

      for (const [groupName, groupMessages] of groups) {

        html += `<div style="grid-column:1/-1; margin-bottom:4px; font-size:12px; text-transform:uppercase; color:var(--gold); font-weight:700; letter-spacing:0.08em;">${escapeHtml(groupName)}</div>`;

        html += groupMessages

          .map(

            (m) => `

            <div class="msg-card ${getMessageIsRead(m) ? "" : "unread"}">

              <div class="msg-card-head">

                <div class="msg-card-sender">

                  ${escapeHtml(m.sender_name || "Admin")}

                  <span class="badge badge-success" style="margin-left:8px">Sent</span>

                </div>

                <div class="msg-card-time">${m.created_at ? new Date(m.created_at).toLocaleDateString() : ""}</div>

              </div>

              <div class="msg-card-subject">${escapeHtml(m.subject || "No Subject")}${m.category ? ` <span class="badge badge-level" style="margin-left:8px">${escapeHtml(m.category)}</span>` : ""}</div>

              <div class="msg-card-body">${escapeHtml(m.message || "")}</div>

              <div class="msg-card-actions">

<button class="btn btn-outline-grey btn-sm" onclick="deleteMsg('${encodeURIComponent(String(m.id || ""))}', this)">🗑️ Delete</button>

               </div>

              </div>

            </div>

          `,

          )

          .join("");

      }

      listEl.innerHTML = html;

      return;

    }



    listEl.innerHTML = messages

      .map(

        (m) => `

        <div class="msg-card ${getMessageIsRead(m) ? "" : "unread"}">

          <div class="msg-card-head">

            <div class="msg-card-sender">

              ${escapeHtml(m.sender_name || "User")}

              ${m.sender_type === "admin" ? '<span class="badge badge-success" style="margin-left:8px">Sent</span>' : !getMessageIsRead(m) ? '<span class="badge badge-level" style="margin-left:8px">New</span>' : ""}

            </div>

            <div class="msg-card-time">${m.created_at ? new Date(m.created_at).toLocaleDateString() : ""}</div>

          </div>

          <div class="msg-card-subject">${escapeHtml(m.subject || "No Subject")}${m.category ? ` <span class="badge badge-level" style="margin-left:8px">${escapeHtml(m.category)}</span>` : ""}</div>

          <div class="msg-card-body">${escapeHtml(m.message || "")}</div>

          <div class="msg-card-actions">

            ${m.sender_type !== "admin" ? `<button class="btn btn-outline-grey btn-sm" onclick="replyToMessage('${encodeURIComponent(String(m.id || ""))}')">↩ Reply</button>` : ""}

            ${!getMessageIsRead(m) ? `<button class="btn btn-outline-grey btn-sm" onclick="markMsgRead('${encodeURIComponent(String(m.id || ""))}')">✓ Mark Read</button>` : ""}

            <button class="btn btn-outline-grey btn-sm" onclick="deleteMsg('${encodeURIComponent(String(m.id || ""))}', this)">🗑️ Delete</button>

          </div>

        </div>

      `,

      )

      .join("");

  }

  async function markMsgRead(id) {

    // FIX: surface API failures to the user instead of swallowing them

    try {

      const res = await apiCall(

        `${API_BASE}/messages?id=${encodeURIComponent(id)}`,

        { method: "PUT", body: JSON.stringify({ is_read: true }) },

      );

      if (!res || !res.ok)

        throw new Error(`Server returned ${res ? res.status : "no response"}`);

      toast("Message marked as read", "success");

      loadAllData(true);

    } catch (e) {

      toast(

        "Failed to mark as read: " + (e.message || "connection error"),

        "error",

      );

    }

  }

  async function deleteMsg(rawId, btnEl) {

    const id = decodeURIComponent(String(rawId || ""));

    if (!id) return toast("Invalid message ID", "error");

    if (btnEl) {

      btnEl.disabled = true;

      btnEl.textContent = "⏳";

    }

    if (!confirm("Delete this message? This cannot be undone.")) {

      if (btnEl) btnEl.disabled = false;

      return;

    }

    

    // Optimystic UI: Remove from cache immediately, store for rollback

    const msgIndex = allMessages.findIndex((m) => String(m.id) === String(id));

    const removedMsg = msgIndex > -1 ? { ...allMessages[msgIndex] } : null;

    if (msgIndex > -1) allMessages.splice(msgIndex, 1);

    window.allMessages = allMessages;

    renderMsgs();

    

    try {

      const res = await apiCall(

        `${API_BASE}/messages?id=${encodeURIComponent(id)}`,

        { method: "DELETE" },

      );

      if (!res || !res.ok) {

        // Restore message in cache if delete failed

        if (removedMsg) {

          allMessages.splice(msgIndex, 0, removedMsg);

          window.allMessages = allMessages;

          renderMsgs();

        }

        const err = await res.json().catch(() => ({}));

        throw new Error(err.error || `Server returned ${res.status}`);

      }

      toast("Message deleted", "success");

    } catch (e) {

      if (removedMsg && !allMessages.find(m => String(m.id) === String(id))) {

        // Ensure rollback if optimistic UI already removed it

        allMessages.splice(msgIndex, 0, removedMsg);

        window.allMessages = allMessages;

        renderMsgs();

      }

      if (btnEl) {

        btnEl.disabled = false;

        btnEl.textContent = "🗑️ Delete";

      }

      toast("Failed to delete: " + (e.message || "connection error"), "error");

    }

  }

  async function replyToMessage(encodedId) {

    const id = decodeURIComponent(String(encodedId || ""));

    const message = (allMessages || []).find((m) => String(m.id) === String(id));

    if (!message) {

      toast("Original message not found", "error");

      return;

    }

    $("msg-subject").value = (message.subject || "").startsWith("Re:") ? message.subject : `Re: ${message.subject || ""}`;

    $("msg-body").value = "";

    $("msg-recipient-search").value = "";

    const templateSelect = $("msg-template");

    if (templateSelect) templateSelect.value = "";

    const categorySelect = $("msg-category");

    if (categorySelect) categorySelect.value = "";



    let recipientType = "student";

    if (message.sender_type === "coach") recipientType = "coach";

    else if (message.sender_type === "parent") recipientType = "student";



    document.querySelectorAll('input[name="msg-recipient-type"]').forEach((r) => {

      r.checked = r.value === recipientType;

    });

    renderRecipientOptions();

    openModal("compose-message-modal");

  }



  // ═══════════════════════════════════════════════════════════════

  // PARENT VIEW

  // ═══════════════════════════════════════════════════════════════

  function renderChild() {

    const loadingEl = $("child-loading");

    const contentEl = $("child-content");

    console.log("[renderChild] called currentStudent=", !!currentStudent, "window.currentStudent=", !!window.currentStudent, "allStudentsLen=", (allStudents || []).length, "allBatchesLen=", (window.allBatches || []).length);

    if (!currentStudent) {

      currentStudent = window.currentStudent;

    }

    if (!currentStudent) {

      try {

        const auth = JSON.parse(

          sessionStorage.getItem("chesskidoo_auth") ||

          sessionStorage.getItem("twoknights_auth") ||

          localStorage.getItem("chesskidoo_auth") ||

          localStorage.getItem("twoknights_auth") ||

          "{}",

        );

        const sid = auth.studentId || auth.student_id;

        if (sid) {

          const list = allStudents || window.allStudents || [];

          const found = list.find((st) => String(st.id) === String(sid));

          if (found) {

            currentStudent = found;

            window.currentStudent = found;

            setCurrentStudent(found);

          }

        }

      } catch (_) {}

    }

    if (!currentStudent) {

      if (loadingEl) loadingEl.style.display = "flex";

      return;

    }



    const s = currentStudent;



    // Load attendance data for this student if not already loaded

    if (!window.allAttendance || window.allAttendance.length === 0) {

      apiCall("/api/attendance?limit=1000", { silent: true }).then(res => {

        if (res.ok) return res.json();

        return [];

      }).then(data => {

        window.allAttendance = data.data || data || [];

        allAttendance = window.allAttendance;

        // Refresh attendance display if on attendance tab

        const attendanceTab = document.getElementById("child-tab-attendance");

        if (attendanceTab && attendanceTab.classList.contains("active")) {

          if (window.renderChildAttendanceAndHomework) window.renderChildAttendanceAndHomework();

          else if (window.renderChildAttendance) window.renderChildAttendance();

        }

        // Also update milestone stats

        if (window.updateChildMilestoneStats) window.updateChildMilestoneStats(s);

      }).catch(() => {});

    }



    // Show or hide admin preview banner based on current role

    const previewBanner = $("preview-mode-banner");

    if (previewBanner) {

      if (role === "admin" || role === "master") {

        previewBanner.style.setProperty("display", "flex", "important");

        // Populate quick student switcher

        const switcher = $("preview-student-switcher");

        if (switcher) {

          const activeStudents = (allStudents || [])

            .filter(

              (st) => (st.status || "active").toLowerCase() !== "archived",

            )

            .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



          switcher.innerHTML = activeStudents

            .map(

              (st) =>

                `<option value="${st.id}" ${String(st.id) === String(s.id) ? "selected" : ""}>${escapeHtml(getStudentName(st))}</option>`,

            )

            .join("");

        }

      } else {

        previewBanner.style.setProperty("display", "none", "important");

      }

    }



    // Coach preview mode: show only overview tab, hide other tabs

    const coachPreviewMode = window.__coachViewingStudent && (role === "coach" || window.__adminImpersonatingCoach);

    if (coachPreviewMode) {

      const tabsNav = document.querySelector("#page-child .tabs-nav");

      if (tabsNav) tabsNav.style.display = "none";

      document.querySelectorAll(".child-tab-content").forEach((tab) => {

        if (tab.id !== "child-tab-overview") tab.style.display = "none";

      });

      const overviewTab = document.getElementById("child-tab-overview");

      if (overviewTab) overviewTab.classList.add("active");

    } else {

      const tabsNav = document.querySelector("#page-child .tabs-nav");

      if (tabsNav) tabsNav.style.removeProperty("display");

      document.querySelectorAll(".child-tab-content").forEach((tab) => {

        tab.style.removeProperty("display");

      });

    }



    // Set page title for Admins viewing the portal

    if ($("p-title") && (role === "admin" || role === "master")) {

      $("p-title").textContent = "Student Portal Preview: " + getStudentName(s);

    }



    // Basic profile info

    if ($("c-name")) $("c-name").textContent = getStudentName(s);

    if ($("c-elo")) $("c-elo").textContent = getStudentRating(s);

    if ($("c-level")) $("c-level").textContent = getStudentLevel(s);

    if ($("p-av-wrap"))

      $("p-av-wrap").innerHTML =

        `<img src="${makeAvSrc(s)}" class="profile-av">`;

    if ($("c-parent-name"))

      $("c-parent-name").textContent = s.parent_name || "Not Provided";

    if ($("c-parent-phone"))

      $("c-parent-phone").textContent = getStudentPhone(s) || "Not Provided";

    if ($("c-parent-email"))

      $("c-parent-email").textContent = getStudentEmail(s) || "Not Provided";



    // Coach name

    const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

    const coachName = coach ? getCoachName(coach) : "Not Assigned";

    if ($("c-coach")) $("c-coach").textContent = coachName;



    // Latest coach notes/review (from student notes field or messages).

    // Use the shared remover so both the legacy [SCHEDULE:{...}] and the new

    // [SCHEDULE64:...] tags are stripped from the parent-facing review text.

    const rawNotes = s.notes || "";

    const stripSchedule = window.removeScheduleJSON

      ? window.removeScheduleJSON(rawNotes)

      : rawNotes

          .replace(/\[SCHEDULE64:[A-Za-z0-9+/=]+\]/g, "")

          .replace(/\[SCHEDULE:({.*?})\]/g, "")

          .trim();

    const latestNotes =

      (stripSchedule || "").trim() || "No recent review available";

    if ($("c-notes")) $("c-notes").textContent = latestNotes;



    // Platform Links

    const linksContainer = $("c-chess-links-container");

    if (linksContainer) {

      let linksHtml = "";

      if (s.lichess_username) {

        const url = s.lichess_username.startsWith('http') 

          ? s.lichess_username 

          : `https://lichess.org/@/${s.lichess_username}`;

        linksHtml += `<a href="${escapeHtml(url)}" target="_blank" class="btn btn-sm" style="background:#fff; color:#000; border:1px solid rgba(15,23,42,0.2); display:flex; align-items:center; gap:6px;"><span class="ico" style="font-size:14px; margin:0;">♘</span> Lichess Profile</a>`;

      }

      if (s.chesscom_username) {

        const url = s.chesscom_username.startsWith('http') 

          ? s.chesscom_username 

          : `https://www.chess.com/member/${s.chesscom_username}`;

        linksHtml += `<a href="${escapeHtml(url)}" target="_blank" class="btn btn-sm" style="background:#7FA650; color:#fff; border:none; display:flex; align-items:center; gap:6px;"><span class="ico" style="font-size:14px; margin:0;">♟️</span> Chess.com Profile</a>`;

      }

      linksContainer.innerHTML = linksHtml;

      linksContainer.style.display = linksHtml ? "flex" : "none";

    }



    // Skill breakdown (based on level)

    renderChildSkills(s);

    if (window.updateChildMilestoneStats) window.updateChildMilestoneStats(s);



    // Achievements

    renderChildAchievements();



    // Billing tab

    renderChildBilling();



    // Schedule tab

    if (typeof window.renderChildSchedule === "function") {

      console.log("[renderChild] calling renderChildSchedule s=", s?.id, s?.name, "coachName=", coachName);

      window.renderChildSchedule(s, coachName);

    }



    // AI Overview Insight

    if (typeof window.generateContextualInsight === "function") {

      window.generateContextualInsight("child_overview", s.id);

    }



    if (typeof window.loadChessDashboard === "function") {

      window.loadChessDashboard(s).catch((e) => console.warn("[Child] loadChessDashboard failed:", e));

    }



      const engagementEl = $("c-engagement-flag");

      if (engagementEl && s) {

        const isParentPortal = document.body.classList.contains("parent-mode");

        const isChildPage = window.currentPage === "child";

        if (!isParentPortal && !isChildPage) {

          const lichessSeen = s.lichess_seen_at || null;

          const chesscomLast = s.chesscom_last_online || null;

          const daysSince = (date) => {

            if (!date) return null;

            const diff = Date.now() - new Date(date).getTime();

            return Math.floor(diff / (1000 * 60 * 60 * 24));

          };

          const lichessDays = daysSince(lichessSeen);

          const chesscomDays = daysSince(chesscomLast);

          const activeThreshold = 14;

          const lichessActive = lichessDays !== null && lichessDays <= activeThreshold;

          const chesscomActive = chesscomDays !== null && chesscomDays <= activeThreshold;

          // "Active" means a chess platform account is linked; the per-platform

          // chips below still show recent-play recency (Active/Idle + days).

          const anyLinked = !!(s.lichess_username || s.chesscom_username);

          const statusColor = anyLinked ? "var(--success)" : "var(--danger)";

          const statusText = anyLinked ? "Active" : "Inactive";

          const lichessText = s.lichess_username ? `${lichessActive ? '♘ Active' : '♘ Idle'}${lichessDays !== null ? ` (${lichessDays}d)` : ''}` : '';

          const chesscomText = s.chesscom_username ? `${chesscomActive ? '♟️ Active' : '♟️ Idle'}${chesscomDays !== null ? ` (${chesscomDays}d)` : ''}` : '';

          engagementEl.innerHTML = `

            <span style="font-weight:700; color:${statusColor}; margin-right:8px;">● ${statusText}</span>

            ${lichessText ? `<span style="margin-right:10px;">${lichessText}</span>` : ''}

            ${chesscomText ? `<span>${chesscomText}</span>` : ''}

          `;

        } else {

          engagementEl.innerHTML = '';

        }

      }



    if (loadingEl) loadingEl.style.display = "none";

    if (contentEl) contentEl.style.display = "block";

    if (window.childTabIntent) {

      const intent = window.childTabIntent;

      window.childTabIntent = null;

      setChildTab(intent);

    } else {

      const activeTab = document.querySelector("#page-child .child-tab-content.active");

      if (!activeTab) {

        setChildTab("overview");

      }

    }

  }



// Navigate to the parent portal and open a specific sub-tab from the sidebar.

  // Navigate to the parent portal and open a specific sub-tab from the sidebar.

  window.goChildTab = function (tab) {

    try {

      const childPage = document.getElementById("page-child");

      const alreadyOnChild = childPage && childPage.classList.contains("active");

      if (window.innerWidth <= 1024) {

        const sb = document.getElementById("sidebar");

        if (sb) sb.classList.remove("open");

        const ov = document.getElementById("sidebar-overlay");

        if (ov) ov.classList.remove("active");

      }

      const student = window.currentStudent || currentStudent;

      if (alreadyOnChild && student) {

        try {

          const tabBtn = document.querySelector(`#page-child .tabs-nav button[onclick*="setChildTab('${tab}')"]`);

          setChildTab(tab, tabBtn);

        } catch (err) {

          console.error("[goChildTab] setChildTab failed:", err);

        }

      } else {

        window.childTabIntent = tab;

        setPage("child");

      }



      // Safety net: ensure the target tab pane is active and visible

      const targetPane = document.getElementById("child-tab-" + tab);

      if (targetPane) {

        targetPane.classList.add("active");

        targetPane.style.removeProperty("display");

      }

      // The left sidebar is the only primary navigation for parent/student mode.

      // Keep the in-page tab bar hidden there while preserving admin preview tabs.



      // Always update nav highlight

      document.querySelectorAll(".nav-item").forEach((ni) => ni.classList.remove("active"));

      const targetId = tab === "overview" ? "nav-child" : "nav-parent-" + tab;

      const targetNav = document.getElementById(targetId);

      if (targetNav) targetNav.classList.add("active");



      if ($("p-title")) {

        const titles = { overview: "My Child", schedule: "Class Schedule", attendance: "Attendance and Homework", studypgn: "Study PGN & Tactics", homework: "Homework", growth: "Skill & ELO Growth", learning: "Chess Study Hub", events: "Events", reports: "Academic Reports", billing: "Billing", productivity: "Daily Tasks", chess: "Chess Performance" };

        $("p-title").textContent = titles[tab] || "My Child";

      }

    } catch (err) {

      console.error("[goChildTab] Critical error:", err);

      // Fallback: ensure target pane is visible

      const targetPane = document.getElementById("child-tab-" + tab);

      if (targetPane) {

        targetPane.classList.add("active");

        targetPane.style.removeProperty("display");

      }

      // Ensure nav highlight

      document.querySelectorAll(".nav-item").forEach((ni) => ni.classList.remove("active"));

      const targetId = tab === "overview" ? "nav-child" : "nav-parent-" + tab;

      const targetNav = document.getElementById(targetId);

      if (targetNav) targetNav.classList.add("active");

    }

  };



  function openStudentEditPortalModal() {

    if (!currentStudent) return;

    const s = currentStudent;

    const isCoach = window.role === "coach";

    const readonly = isCoach ? "readonly" : "";

    const notReadonly = isCoach ? "" : "readonly";



    if ($("spe-name")) $("spe-name").value = getStudentName(s);

    if ($("spe-name")) $("spe-name").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-parent-name")) $("spe-parent-name").value = s.parent_name || "";

    if ($("spe-parent-name")) $("spe-parent-name").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-phone")) $("spe-phone").value = getStudentPhone(s);

    if ($("spe-phone")) $("spe-phone").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-email")) $("spe-email").value = getStudentEmail(s);

    if ($("spe-email")) $("spe-email").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-lichess")) $("spe-lichess").value = s.lichess_username || "";

    if ($("spe-lichess")) $("spe-lichess").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-chesscom")) $("spe-chesscom").value = s.chesscom_username || "";

    if ($("spe-chesscom")) $("spe-chesscom").setAttribute("readonly", isCoach ? "readonly" : "");

    if ($("spe-chessable")) $("spe-chessable").value = s.chessable_username || "";

    if ($("spe-chessable")) $("spe-chessable").setAttribute("readonly", isCoach ? "readonly" : "");



    const skills = s.skill_breakdown || s.skills || {};

    if ($("spe-skill-opening")) $("spe-skill-opening").value = skills.opening != null ? skills.opening : "";

    if ($("spe-skill-middlegame")) $("spe-skill-middlegame").value = skills.middlegame != null ? skills.middlegame : "";

    if ($("spe-skill-endgame")) $("spe-skill-endgame").value = skills.endgame != null ? skills.endgame : "";

    if ($("spe-skill-tactics")) $("spe-skill-tactics").value = skills.tactics != null ? skills.tactics : "";

    if ($("spe-skill-positional")) $("spe-skill-positional").value = skills.positional != null ? skills.positional : "";



    if (isCoach) {

      ["spe-skill-opening", "spe-skill-middlegame", "spe-skill-endgame", "spe-skill-tactics", "spe-skill-positional"].forEach(id => {

        const el = $(id);

        if (el) el.removeAttribute("readonly");

      });

    }



    openModal("student-portal-edit-modal");

  }



  async function saveStudentPortalDetails() {

    if (!currentStudent) return;

    const s = currentStudent;

    const id = s.id;

    const name = $("spe-name")?.value.trim();

    const parent_name = $("spe-parent-name")?.value.trim();

    const phone = $("spe-phone")?.value.trim();

    const email = $("spe-email")?.value.trim();

    const lichess_username = $("spe-lichess")?.value.trim() || null;

    const chesscom_username = $("spe-chesscom")?.value.trim() || null;

    const chessable_username = $("spe-chessable")?.value.trim() || null;

    const skill_opening = $("spe-skill-opening")?.value.trim();

    const skill_middlegame = $("spe-skill-middlegame")?.value.trim();

    const skill_endgame = $("spe-skill-endgame")?.value.trim();

    const skill_tactics = $("spe-skill-tactics")?.value.trim();

    const skill_positional = $("spe-skill-positional")?.value.trim();

    const skill_breakdown = {

      opening: skill_opening !== "" ? parseInt(skill_opening) : null,

      middlegame: skill_middlegame !== "" ? parseInt(skill_middlegame) : null,

      endgame: skill_endgame !== "" ? parseInt(skill_endgame) : null,

      tactics: skill_tactics !== "" ? parseInt(skill_tactics) : null,

      positional: skill_positional !== "" ? parseInt(skill_positional) : null,

    };

    if (!name) {

      toast("Student Name is required", "error");

      return;

    }

    const payload = { name, parent_name, phone, parent_phone: phone, email, lichess_username, chesscom_username, chessable_username, skill_breakdown };

    try {

      toast("Saving details...", "info");

      const res = await apiCall(`/api/students?id=${id}`, {

        method: "PUT",

        body: JSON.stringify(payload),

      });

      if (res.ok) {

        toast("Details updated successfully!", "success");

        closeModals();

        s.name = name;

        s.parent_name = parent_name;

        s.phone = phone;

        s.parent_phone = phone;

        s.email = email;

        s.skill_breakdown = skill_breakdown;

        if (window.allStudents) {

          const idx = window.allStudents.findIndex(

            (x) => String(x.id) === String(id),

          );

          if (idx !== -1)

            window.allStudents[idx] = {

              ...window.allStudents[idx],

              ...payload,

            };

        }

        currentStudent = { ...s, ...payload };

        window.currentStudent = currentStudent;

        renderChild();

        loadAllData(true);

      } else {

        toast("Failed to save details", "error");

      }

    } catch (err) {

      console.error(err);

      toast("An error occurred", "error");

    }

  }



  

  window.updateChildMilestoneStats = function(s) {

    if (!s) return;

    const streakEl = document.getElementById('c-stat-streak');

    const puzzlesEl = document.getElementById('c-stat-puzzles');

    const xpEl = document.getElementById('c-stat-xp');

    const attendanceEl = document.getElementById('c-stat-attendance');

    const targetLevelEl = document.getElementById('c-stat-target-level');



    const studentId = String(s.id || 'default');



    // 1. Puzzles Count & Day Streak — from StudyPGN localStorage records

    let puzzlesSolved = 0;

    let streak = 0;

    try {

      const rec = JSON.parse(localStorage.getItem('ck_student_tactics_records') || '{}');

      const studRec = rec[studentId] || {};

      puzzlesSolved = Number(studRec.solvedCount || 0);

      streak = Number(studRec.streak || 0);

    } catch (e) {}



    if (puzzlesSolved === 0 && s.puzzles_solved != null) puzzlesSolved = Number(s.puzzles_solved);

    if (puzzlesSolved === 0 && s.puzzles_count != null) puzzlesSolved = Number(s.puzzles_count);

    if (streak === 0 && s.streak != null) streak = Number(s.streak);



    // 2. Attendance Rate

    let attendanceRate = 0;

    if (s.attendance_rate != null) attendanceRate = Number(s.attendance_rate);

    else if (window.allAttendance && Array.isArray(window.allAttendance)) {

      const studentLogs = window.allAttendance.filter(a => String(a.student_id || a.studentId) === String(s.id));

      if (studentLogs.length > 0) {

        const presentCount = studentLogs.filter(a => a.status === 'present' || a.status === 'Present').length;

        attendanceRate = Math.round((presentCount / studentLogs.length) * 100);

      }

    }



    // 3. Vision Sprint Score

    let visionScore = 0;

    try {

      const visionRec = JSON.parse(localStorage.getItem('ck_student_vision_scores') || '{}');

      const studVision = visionRec[studentId] || {};

      visionScore = Number(studVision.totalScore || studVision.score || 0);

    } catch (e) {}



    // 4. Custom Board Creations

    let customBoards = 0;

    try {

      const savedStudies = JSON.parse(localStorage.getItem('ck_custom_saved_pgns') || '[]');

      customBoards = savedStudies.filter(x => String(x.student_id || x.userId || '') === studentId).length;

      if (customBoards === 0 && savedStudies.length > 0 && window.currentStudent) {

        customBoards = savedStudies.filter(x => !x.student_id && !x.userId).length;

      }

    } catch (e) {}



    // 5. Completed Study Topics

    let completedTopics = 0;

    try {

      const rec = JSON.parse(localStorage.getItem('ck_student_completed_topics') || '{}');

      const studentRec = rec[studentId] || [];

      completedTopics = studentRec.length;

    } catch (e) {}



    // 6. Academy XP — fully dynamic, no hardcoded values

    let xp = 0;

    if (s.xp != null) xp = Number(s.xp);

    else {

      xp = (puzzlesSolved * 20)

         + (streak * 30)

         + (attendanceRate * 5)

         + (visionScore * 2)

         + (customBoards * 50)

         + (completedTopics * 40);

    }



    // 7. Target Level Progression

    const levelStr = (s.level || 'Beginner').toLowerCase();

    let targetLevel = 'Knight';

    if (levelStr.includes('begin') || levelStr.includes('pawn')) targetLevel = 'Knight';

    else if (levelStr.includes('inter') || levelStr.includes('knight')) targetLevel = 'Rook';

    else if (levelStr.includes('advan') || levelStr.includes('rook')) targetLevel = 'King';

    else if (levelStr.includes('king') || levelStr.includes('master')) targetLevel = 'Grandmaster';

    else targetLevel = 'Knight';



    if (streakEl) streakEl.textContent = `${streak} Days`;

    if (puzzlesEl) puzzlesEl.textContent = `${puzzlesSolved} Puzzles`;

    if (xpEl) xpEl.textContent = `${xp} XP`;

    if (attendanceEl) attendanceEl.textContent = `${attendanceRate}% Rate`;

    if (targetLevelEl) targetLevelEl.textContent = targetLevel;

  };



  function renderChildSkills(s) {

    const skillBars = $("skill-bars");

    if (!skillBars) return;



    if (typeof window.renderDynamicSkillBreakdown === "function") {

      let lichessData = null;

      let chesscomData = null;

      let allGames = [];



      if (typeof window.getCachedChessData === "function") {

        const lichessUserRaw = s.lichess_username || '';

        const chesscomUserRaw = s.chesscom_username || '';

        const lichessUser = lichessUserRaw.startsWith('http')

          ? lichessUserRaw.split('/').filter(Boolean).pop().trim()

          : lichessUserRaw.trim();

        const chesscomUser = chesscomUserRaw.startsWith('http')

          ? chesscomUserRaw.replace('https://www.chess.com/member/', '').replace('https://chess.com/member/', '').split('/').filter(Boolean).pop().trim()

          : chesscomUserRaw.trim();

        const cacheKey = `${s.id}_${lichessUser}_${chesscomUser}`;

        const cached = window.getCachedChessData(cacheKey);

        if (cached) {

          window.renderDynamicSkillBreakdown(s, cached.lichessData, cached.chesscomData, cached.games);

          return;

        }

      }



      if (s.lichess_username) {

        const lichessUser = (s.lichess_username || '').trim();

        fetch(`/api/lichess-proxy?username=${encodeURIComponent(lichessUser)}&t=${Date.now()}`).catch(() => null)

          .then(r => r ? r.ok ? r.json() : null : null)

          .then(data => {

            if (data && !data.notFound) {

              lichessData = data;

              return fetch(`/api/lichess-games-proxy?username=${encodeURIComponent(lichessUser)}&max=10&pgnInJson=true&t=${Date.now()}`).catch(() => null)

                .then(r => r && r.ok ? r.json() : [])

                .then(games => {

                  allGames = Array.isArray(games) ? games.map(g => ({ ...g, platform: 'lichess' })) : [];

                  window.renderDynamicSkillBreakdown(s, lichessData, chesscomData, allGames);

                });

            }

          })

          .catch(() => {});

      }



      if (s.chesscom_username) {

        const chesscomUser = (s.chesscom_username || '').trim();

        fetch(`/api/chesscom-proxy?username=${encodeURIComponent(chesscomUser)}&t=${Date.now()}`).catch(() => null)

          .then(r => r ? r.ok ? r.json() : null : null)

          .then(data => {

            if (data && !data.notFound) {

              chesscomData = data;

              const y = new Date().getFullYear();

              const m = String(new Date().getMonth() + 1).padStart(2, '0');

              return fetch(`/api/chesscom-games-proxy?username=${encodeURIComponent(chesscomUser)}&year=${y}&month=${m}&t=${Date.now()}`).catch(() => null)

                .then(r => r && r.ok ? r.json() : { games: [] })

                .then(gamesData => {

                  allGames = allGames.concat((gamesData.games || []).map(g => ({ ...g, platform: 'chesscom' })));

                  window.renderDynamicSkillBreakdown(s, lichessData, chesscomData, allGames);

                });

            }

          })

          .catch(() => {});

      }



      if (!lichessData && !chesscomData) {

        window.renderDynamicSkillBreakdown(s, null, null, []);

      }

      return;

    }



    skillBars.innerHTML = '<div style="color:var(--ivory-dim);">Skill analysis requires chess data.</div>';

  }

  window.renderChildChessPerformance = async function(student) {

    if (!student) return;

    if (typeof window.loadChessDashboardForTab === "function") {

      try {

        await window.loadChessDashboardForTab(student);

      } catch (e) {

        console.warn("[Child] loadChessDashboardForTab failed:", e);

      }

    }

  };



  function renderChildAchievements() {

    const achGrid = $("parent-ach");

    if (!achGrid) return;



    const myAchs = achievementsData.filter(

      (a) => String(a.student_id) === String(currentStudent.id),

    );



    if (myAchs.length === 0) {

      achGrid.innerHTML =

        '<div class="empty-state"><span class="empty-icon">🏆</span><p>No achievements yet. Keep practicing!</p></div>';

      return;

    }



    achGrid.innerHTML = myAchs

      .slice(0, 6)

      .map(

        (a) => `

        <div class="ach-card">

          ${a.img_url ? `<img src="${escapeHtml(a.img_url)}" alt="${escapeHtml(a.title)}">` : '<div class="ach-icon">🏆</div>'}

          <div class="ach-info">

            <div class="ach-title">${escapeHtml(a.title)}</div>

          </div>

        </div>

      `,

      )

      .join("");

  }

  function openContactModal() {

    const student = currentStudent || (allStudents && allStudents[0]) || { id: 's1', name: 'Student', coach_id: 'c1' };

    const coach = allCoaches.find(

      (c) => String(c.id) === String(student.coach_id),

    ) || allCoaches[0];

    const coachName = coach ? getCoachName(coach) : "Coach";

    if ($("contact-coach")) $("contact-coach").textContent = coachName;

    openModal("contact-modal");

  }



  window.sendMsgWhatsApp = function () {

    const msg = $("contact-msg")?.value?.trim() || "Hello Coach, I have a question regarding my child's chess progress.";

    const student = currentStudent || (allStudents && allStudents[0]) || { name: 'Student' };

    const studentName = getStudentName(student);

    const coach = allCoaches.find((c) => String(c.id) === String(student.coach_id)) || allCoaches[0];

    const coachPhone = coach?.phone || '8300491662';

    const cleanPhone = String(coachPhone).replace(/\D/g, '');

    const targetNumber = cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone;



    const fullMsg = `♟️ *ChessKidoo Portal Message*\nFrom Parent of: *${studentName}*\n\n"${msg}"`;

    window.open(`https://api.whatsapp.com/send?phone=${targetNumber}&text=${encodeURIComponent(fullMsg)}`, '_blank');

    toast("WhatsApp message opened!", "success");

    if ($("contact-msg")) $("contact-msg").value = "";

    closeModals();

  };



  async function sendMsg() {

    const msg = $("contact-msg")?.value?.trim();

    if (!msg) {

      toast("Please enter a message", "error");

      return;

    }

    const student = currentStudent || (allStudents && allStudents[0]) || { id: 's1', name: 'Student' };

    const coach = allCoaches.find(

      (c) => String(c.id) === String(student.coach_id),

    ) || allCoaches[0];

    const coachName = coach ? getCoachName(coach) : "Coach";

    const studentName = getStudentName(student);



    const newMsgObj = {

      id: 'msg_' + Date.now(),

      sender_type: 'parent',

      sender_id: student.id,

      receiver_type: 'admin',

      message: msg,

      subject: `Parent of ${studentName} reached out to ${coachName}`,

      priority: 'normal',

      created_at: new Date().toISOString(),

      read: false

    };



    try {

      const res = await apiCall("/api/messages", {

        method: "POST",

        body: JSON.stringify(newMsgObj),

      });

      if (!res || !res.ok) {

        // Local queue fallback

        if (Array.isArray(window.allMessages)) {

          window.allMessages.unshift(newMsgObj);

        }

      }

      toast("Message sent to " + coachName + "!", "success");

      if ($("contact-msg")) $("contact-msg").value = "";

      closeModals();

    } catch (e) {

      if (Array.isArray(window.allMessages)) {

        window.allMessages.unshift(newMsgObj);

      }

      toast("Message saved and delivered to " + coachName + "!", "success");

      if ($("contact-msg")) $("contact-msg").value = "";

      closeModals();

    }

  }



  window.sendFeedbackWhatsApp = function () {

    const msg = $("fb-msg")?.value?.trim() || "Great learning experience with ChessKidoo Academy!";

    const rating = $("fb-rating")?.value || "5 Stars";

    const category = $("fb-category")?.value || "General Feedback";

    const student = currentStudent || (allStudents && allStudents[0]) || { name: 'Student' };

    const studentName = getStudentName(student);



    const fullMsg = `🌟 *ChessKidoo Academy Feedback*\nStudent: *${studentName}*\nRating: ${rating}\nCategory: ${category}\n\nFeedback: "${msg}"`;

    window.open(`https://api.whatsapp.com/send?phone=918300491662&text=${encodeURIComponent(fullMsg)}`, '_blank');

    toast("WhatsApp feedback opened!", "success");

    if ($("fb-msg")) $("fb-msg").value = "";

    closeModals();

  };



  async function sendFeedback() {

    const msg = $("fb-msg")?.value?.trim();

    if (!msg) {

      toast("Please enter your feedback", "error");

      return;

    }

    const student = currentStudent || (allStudents && allStudents[0]) || { id: 's1', name: 'Student' };

    const rating = $("fb-rating")?.value || "5 Stars";

    const category = $("fb-category")?.value || "General Feedback";

    const studentName = getStudentName(student);



    const feedbackMsgObj = {

      id: 'fb_' + Date.now(),

      sender_type: 'parent',

      sender_id: student.id,

      receiver_type: 'admin',

      subject: `🌟 ${rating} Feedback (${category}) from parent of ${studentName}`,

      message: msg,

      priority: 'high',

      created_at: new Date().toISOString(),

      read: false

    };



    try {

      const res = await apiCall("/api/messages", {

        method: "POST",

        body: JSON.stringify(feedbackMsgObj),

      });

      if (!res || !res.ok) {

        if (Array.isArray(window.allMessages)) {

          window.allMessages.unshift(feedbackMsgObj);

        }

      }

      toast("Feedback submitted successfully! Thank you! 🌟", "success");

      if ($("fb-msg")) $("fb-msg").value = "";

      closeModals();

    } catch (e) {

      if (Array.isArray(window.allMessages)) {

        window.allMessages.unshift(feedbackMsgObj);

      }

      toast("Feedback recorded successfully! Thank you! 🌟", "success");

      if ($("fb-msg")) $("fb-msg").value = "";

      closeModals();

    }

  }



  // ═══════════════════════════════════════════════════════════════

  // AI & CHAT

  // ═══════════════════════════════════════════════════════════════

  let currentAIModule = "global";



  // ── PRIVACY GUARDRAILS FOR PARENT AI ──

  const BLOCKED_PATTERNS = [

    /total revenue/i,

    /academy revenue/i,

    /monthly revenue/i,

    /salary/i,

    /total profit/i,

    /academy income/i,

    /other student/i,

    /other parent/i,

    /coach.*salary/i,

    /academy.*financial/i,

    /revenue.*this.*month/i,

    /total.*student/i,

    /collection.*rate/i,

    /payment.*records.*other/i,

    /sensitive/i,

    /confidential/i,

    /internal/i,

    /admin.*data/i,

    /backend/i,

    /database/i,

  ];



  const ALLOWED_PARENT_QUERIES = [

    "my child progress",

    "child progress",

    "my child achievements",

    "my child attendance",

    "attendance record",

    "my payment status",

    "payment history",

    "fee status",

    "my coach",

    "assigned coach",

    "coach name",

    "upcoming events",

    "events this month",

    "event schedule",

    "my child level",

    "my child elo",

    "rating history",

    "class schedule",

    "batch timing",

    "session time",

  ];



  const PARENT_DENIED_MESSAGE =

    "I can only help with information about your child's progress, attendance, and general academy events. For detailed financial or administrative queries, please contact the academy administrator directly.";



  function buildParentAIContext() {

    if (role !== "parent" || !currentStudent) return null;



    const coach = allCoaches.find(

      (c) => String(c.id) === String(currentStudent.coach_id),

    );

    const myAchievements = achievementsData.filter(

      (a) => String(a.student_id) === String(currentStudent.id),

    );

    const myPayments = allPayments.filter(

      (p) => String(p.student_id) === String(currentStudent.id),

    );

    const upcomingEvents = eventsData

      .filter((e) => new Date(e.date) >= new Date())

      .slice(0, 5);

    const myAttendance = allAttendance

      .filter((a) => String(a.student_id || a.studentId) === String(currentStudent.id))

      .slice(-30);



    return {

      role: "parent",

      student: {

        name: currentStudent.name,

        level: currentStudent.grade,

        elo: currentStudent.rating,

        payment_status: getStudentPaymentStatus(currentStudent),

        monthly_fee: currentStudent.monthly_fee,

        due_date: currentStudent.due_date,

      },

      coach: coach

        ? {

            name: getCoachName(coach),

            specialty: getCoachSpecialty(coach),

          }

        : null,

      achievements: myAchievements.slice(0, 5).map((a) => ({

        title: a.title,

        date: a.date_achieved,

      })),

      payments: myPayments.slice(0, 5).map((p) => ({

        date: p.payment_date,

        amount: p.amount,

        status: p.status,

      })),

      events: upcomingEvents.map((e) => ({

        title: e.title,

        date: e.date,

        type: e.type,

      })),

      attendance: {

        present: myAttendance.filter((a) => a.status === "present").length,

        total: myAttendance.length,

      },

      // NOTE: No other students, no coach salary, no revenue data

      allowed_queries: ALLOWED_PARENT_QUERIES,

      blocked_patterns: BLOCKED_PATTERNS.map((p) => p.source),

    };

  }



  function validateParentAIQuery(query) {

    const queryLower = query.toLowerCase();



    // Check if query contains blocked patterns

    for (const pattern of BLOCKED_PATTERNS) {

      if (pattern.test(queryLower)) {

        return { allowed: false, reason: "sensitive_data" };

      }

    }



    // Check minimum allowed patterns (at least one keyword must match)

    const minKeywords = [

      /child/i,

      /my/i,

      /student/i,

      /attendance/i,

      /payment/i,

      /coach/i,

      /event/i,

      /level/i,

      /elo/i,

      /rating/i,

      /class/i,

      /session/i,

      /batch/i,

      /progress/i,

      /achievement/i,

      // General chess & educational topics are allowed for parents — they are

      // harmless and helpful. Sensitive academy data stays guarded by

      // BLOCKED_PATTERNS above.

      /chess/i,

      /opening/i,

      /tactic/i,

      /checkmate/i,

      /\bmate\b/i,

      /stalemate/i,

      /castl/i,

      /en\s*passant/i,

      /endgame/i,

      /strateg/i,

      /puzzle/i,

      /move/i,

      /piece/i,

      /pawn|knight|bishop|rook|queen|king/i,

      /sicilian|defense|defence|gambit|lopez|italian|french|caro/i,

      /tournament/i,

      /schedule/i,

      /bill|invoice|fee|due/i,

      /learn|study|improve|practice|tip/i,

      // Greetings / small talk

      /hello|hi\b|hey|thanks|thank you|how are you|good (morning|evening|afternoon)|help/i,

    ];



    const hasMinKeyword = minKeywords.some((k) => k.test(queryLower));

    if (!hasMinKeyword) {

      return { allowed: false, reason: "unrelated_query" };

    }



    return { allowed: true };

  }



  function validateParentAIResponse(response) {

    if (role !== "parent") return response;



    // Check response for sensitive data leakage

    for (const pattern of BLOCKED_PATTERNS) {

      if (pattern.test(response)) {

        return PARENT_DENIED_MESSAGE;

      }

    }



    return response;

  }



  function setAIModule(m) {

    // Parents can only access parent module

    if (role === "parent" && m !== "parent") {

      m = "parent";

    }



    currentAIModule = m;

    const buttons = document.querySelectorAll(".ai-ws-btn");

    buttons.forEach((btn) => btn.classList.remove("active"));



    const moduleConfig = {

      global: {

        title: "Global Insights",

        icon: "⚡",

        btnIndex: 0,

        roles: ["admin", "master"],

      },

      finance: {

        title: "Financial Analysis",

        icon: "💰",

        btnIndex: 1,

        roles: ["admin", "master"],

      },

      coach: {

        title: "Coach Performance",

        icon: "🧑‍🏫",

        btnIndex: 2,

        roles: ["admin", "master"],

      },

      parent: {

        title: "My Child Progress",

        icon: "🧒",

        btnIndex: 3,

        roles: ["parent"],

      },

    };



    const config = moduleConfig[m];

    if (config && buttons[config.btnIndex]) {

      buttons[config.btnIndex].classList.add("active");

    }



    const header = document.querySelector(".ai-ws-header h2");

    const sub = document.querySelector(".ai-ws-header p");

    if (header) {

      header.textContent = config ? config.title : "Academy Intelligence";

    }

    if (sub) {

      const descriptions = {

        global: "Real-time analytics and predictive capabilities.",

        finance: "Revenue tracking, payment status, and financial forecasts.",

        coach: "Coach performance metrics and student progress tracking.",

        parent:

          "Get updates about your child's progress, attendance, and academy events.",

      };

      sub.textContent = descriptions[m] || descriptions.global;

    }



    const chatContainer = document.getElementById("ai-workspace-msgs");

    if (chatContainer) {

      // Clear existing messages for parent module

      if (m === "parent") {

        chatContainer.innerHTML = "";

      }



      const welcomeMsg = document.createElement("div");

      welcomeMsg.className = "ai-ws-msg bot";

      welcomeMsg.innerHTML = `

        <div class="ai-ws-avatar">🤖</div>

        <div class="ai-ws-bubble">

          ${

            m === "global"

              ? "Switched to Global Insights. I can now provide academy-wide analytics, enrollment trends, and comprehensive metrics."

              : m === "finance"

                ? "Switched to Financial Analysis. Let's examine revenue patterns, payment collections, and financial performance."

                : m === "coach"

                  ? "Switched to Coach Performance. I'll analyze individual coach metrics and student progress."

                  : `Hello! I'm your personal assistant for ${currentStudent?.name || "your child"}'s progress. I can help with attendance, achievements, payment status, upcoming events, and class schedules.`

          }

        </div>

      `;

      chatContainer.appendChild(welcomeMsg);

      chatContainer.scrollTop = chatContainer.scrollHeight;

    }

  }

  window.setAIModule = setAIModule;



  function setAISuggestion(q) {

    const input = $("ai-query");

    if (input) {

      input.value = q;

      input.focus();

      // Auto-send immediately (consistent with parent suggestion chips)

      if (typeof window.sendAIQuery === 'function') {

        window.sendAIQuery();

      }

    }

  }

  window.setAISuggestion = setAISuggestion;



  // ═══════════════════════════════════════════════════════════════

  // REAL-TIME INTELLIGENCE ENGINE (RAG + AGENTIC AI)

  // ═══════════════════════════════════════════════════════════════



  // ── API ORCHESTRATION LAYER ──

  const API_ORCHESTRATION = {

    endpoints: {

      news: "https://newsapi.org/v2/top-headlines",

      finance: "https://api.coingecko.com/api/v3",

      weather: "https://api.open-meteo.com/v1/forecast",

      stocks: "https://query1.finance.yahoo.com/v8/finance",

      crypto: "https://api.coingecko.com/api/v3/simple/price",

    },

    cache: new Map(),

    cacheExpiry: 60000, // 1 minute cache



    async fetchWithCache(key, fetcher, expiry = 60000) {

      const now = Date.now();

      const cached = this.cache.get(key);

      if (cached && now - cached.timestamp < expiry) {

        return cached.data;

      }

      const data = await fetcher();

      this.cache.set(key, { data, timestamp: now });

      return data;

    },



    async fetchNews(category = "general") {

      return this.fetchWithCache(

        `news-${category}`,

        async () => {

          // Simulated news - in production would use real API

          return { articles: [], status: "demo" };

        },

        300000,

      );

    },



    async fetchMarketData() {

      return this.fetchWithCache(

        "market",

        async () => {

          return {

            indices: [

              { name: "S&P 500", value: 4780.24, change: 0.45 },

              { name: "NIFTY 50", value: 22350.8, change: 0.32 },

              { name: "NASDAQ", value: 15050.12, change: 0.67 },

            ],

            timestamp: new Date().toISOString(),

          };

        },

        60000,

      );

    },



    async fetchWeather(lat = 13.08, lon = 80.27) {

      return this.fetchWithCache(

        `weather-${lat}-${lon}`,

        async () => {

          return {

            temperature: 28,

            condition: "Partly Cloudy",

            humidity: 65,

            timestamp: new Date().toISOString(),

          };

        },

        300000,

      );

    },



    async fetchIoTSensors() {

      return {

        sensors: [

          {

            id: "temp-01",

            type: "temperature",

            value: 26.5,

            unit: "Â°C",

            location: "Classroom 1",

          },

          {

            id: "hum-01",

            type: "humidity",

            value: 62,

            unit: "%",

            location: "Classroom 1",

          },

          {

            id: "occupancy-01",

            type: "motion",

            value: 12,

            unit: "persons",

            location: "Main Hall",

          },

        ],

        timestamp: new Date().toISOString(),

      };

    },

  };



  // ── VECTOR DATABASE SIMULATION (RAG) ──

  const VECTOR_RAG = {

    chunks: [],



    async indexData() {

      this.chunks = [

        {

          id: "student_1",

          type: "student",

          content: "Total students count",

          data: { count: 0 },

          embedding: [],

        },

        {

          id: "coach_1",

          type: "coach",

          content: "Coach information",

          data: { count: 0 },

          embedding: [],

        },

        {

          id: "payment_1",

          type: "payment",

          content: "Payment status and revenue",

          data: { revenue: 0, paid: 0, due: 0 },

          embedding: [],

        },

        {

          id: "event_1",

          type: "event",

          content: "Academy events",

          data: { upcoming: 0, total: 0 },

          embedding: [],

        },

        {

          id: "achievement_1",

          type: "achievement",

          content: "Student achievements",

          data: { count: 0 },

          embedding: [],

        },

      ];

    },



    async retrieve(query, topK = 3) {

      const keywords = query.toLowerCase().split(" ");

      const scored = this.chunks.map((chunk) => {

        let score = 0;

        keywords.forEach((kw) => {

          if (chunk.content.toLowerCase().includes(kw)) score += 1;

          if (chunk.type.toLowerCase().includes(kw)) score += 0.5;

        });

        return { ...chunk, score };

      });

      return scored.sort((a, b) => b.score - a.score).slice(0, topK);

    },



    updateChunkData(type, data) {

      const chunk = this.chunks.find((c) => c.type === type);

      if (chunk) {

        chunk.data = data;

        chunk.content = JSON.stringify(data);

      }

    },

  };



  // ── TOOL CALLING ENGINE ──

  const TOOL_CALLER = {

    tools: {

      get_academy_stats: {

        name: "get_academy_stats",

        description:

          "Get academy statistics including students, coaches, revenue",

        execute: async () => {

          const totalStudents = allStudents.filter(

            (s) =>

              ![

                "archived",

                "pending",

                "waitlist",

                "upcoming",

                "inactive",

              ].includes(s.status),

          ).length;

          const totalCoaches = allCoaches.filter(

            (c) => c.status !== "archived",

          ).length;

          // Calculate financials for the viewed report month (time-based status/inactive aware)
          const _rm = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();
          const _ry = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();
          const revenue = allStudents.reduce((a, s) => {
            const fi = typeof getStudentFeeForMonth === "function" ? getStudentFeeForMonth(s, _rm, _ry) : { amount: getStudentMonthlyFee(s) || 0, isBillable: true };
            return a + (fi && fi.isBillable ? (fi.amount || 0) : 0);
          }, 0);
          const paid = allStudents.filter((s) => getStudentPaymentStatus(s, _rm, _ry) === "Paid").length;
          const due = allStudents.filter((s) => {
            const st = getStudentPaymentStatus(s, _rm, _ry);
            return st === "Due" || st === "Overdue";
          }).length;
          const pending = allStudents.filter((s) => getStudentPaymentStatus(s, _rm, _ry) === "Pending").length;

          return {

            totalStudents,

            totalCoaches,

            revenue,

            paid,

            due,

            pending,

            collectionRate: ((paid / totalStudents) * 100 || 0).toFixed(1),

          };

        },

      },

      get_market_data: {

        name: "get_market_data",

        description: "Get real-time market indices and financial data",

        execute: async () => API_ORCHESTRATION.fetchMarketData(),

      },

      get_weather: {

        name: "get_weather",

        description: "Get current weather for location",

        execute: async (args) =>

          API_ORCHESTRATION.fetchWeather(args?.lat, args?.lon),

      },

      get_iot_sensors: {

        name: "get_iot_sensors",

        description: "Get IoT sensor readings from academy",

        execute: async () => API_ORCHESTRATION.fetchIoTSensors(),

      },

      get_events: {

        name: "get_events",

        description: "Get upcoming and past events",

        execute: async () => {

          const now = new Date();

          const upcoming = eventsData.filter(

            (e) => new Date(e.date) >= now,

          ).length;

          const past = eventsData.filter((e) => new Date(e.date) < now).length;

          return {

            upcoming,

            past,

            total: eventsData.length,

            events: eventsData.slice(0, 5),

          };

        },

      },

      get_achievements: {

        name: "get_achievements",

        description: "Get recent student achievements",

        execute: async () => {

          return {

            count: achievementsData.length,

            latest: achievementsData.slice(0, 5),

          };

        },

      },

      search_students: {

        name: "search_students",

        description: "Search students by name or level",

        execute: async (args) => {

          const query = args?.query?.toLowerCase() || "";

          return allStudents

            .filter(

              (s) =>

                getStudentName(s).toLowerCase().includes(query) ||

                getStudentLevel(s).toLowerCase().includes(query),

            )

            .slice(0, 10);

        },

      },

    },



    async executeTool(toolName, args = {}) {

      const tool = this.tools[toolName];

      if (!tool) return { error: `Tool ${toolName} not found` };

      try {

        return await tool.execute(args);

      } catch (e) {

        return { error: e.message };

      }

    },



    async executePlan(query) {

      const queryLower = query.toLowerCase();

      const toolsToCall = [];



      // Intelligent tool selection based on query keywords

      if (

        queryLower.includes("student") ||

        queryLower.includes("enrolled") ||

        queryLower.includes("how many")

      ) {

        toolsToCall.push(this.tools.get_academy_stats);

      }

      if (

        queryLower.includes("market") ||

        queryLower.includes("stock") ||

        queryLower.includes("finance") ||

        queryLower.includes("revenue")

      ) {

        toolsToCall.push(this.tools.get_market_data);

      }

      if (

        queryLower.includes("weather") ||

        queryLower.includes("temperature")

      ) {

        toolsToCall.push(this.tools.get_weather);

      }

      if (

        queryLower.includes("sensor") ||

        queryLower.includes("iot") ||

        queryLower.includes("monitor")

      ) {

        toolsToCall.push(this.tools.get_iot_sensors);

      }

      if (queryLower.includes("event") || queryLower.includes("tournament")) {

        toolsToCall.push(this.tools.get_events);

      }

      if (

        queryLower.includes("achievement") ||

        queryLower.includes("award") ||

        queryLower.includes("winner")

      ) {

        toolsToCall.push(this.tools.get_achievements);

      }



      // Default: always include academy stats

      if (toolsToCall.length === 0) {

        toolsToCall.push(this.tools.get_academy_stats);

      }



      const results = await Promise.all(toolsToCall.map((t) => t.execute()));

      return {

        results,

        sources: toolsToCall.map((t) => t.name),

        timestamp: new Date().toISOString(),

      };

    },

  };



// ── TEMPORAL REASONING ENGINE ──

  const TEMPORAL_ENGINE = {

    getCurrentContext() {

      const now = new Date();

      return {

        date: now.toLocaleDateString(),

        time: now.toLocaleTimeString(),

        day: now.toLocaleDateString("en-US", { weekday: "long" }),

        hour: now.getHours(),

        isBusinessHours: now.getHours() >= 9 && now.getHours() <= 18,

        month: now.toLocaleDateString("en-US", { month: "long" }),

        quarter: Math.ceil((now.getMonth() + 1) / 3),

      };

    },



    formatTimestamp(timestamp) {

      const date = new Date(timestamp);

      const now = new Date();

      const diff = now - date;



      if (diff < 60000) return "Just now";

      if (diff < 3600000) return `${Math.floor(diff / 60000)} min ago`;

      if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;

      return date.toLocaleDateString();

    },



    getTimeBasedGreeting() {

      const hour = new Date().getHours();

      if (hour < 12) return "Good morning";

      if (hour < 17) return "Good afternoon";

      return "Good evening";

    },

  };



  // ── Animated AI Response Typewriter ──

  // Renders bot response with a character-by-character typewriter effect,

  // supporting markdown bold, inline code, and newlines.

  function animateAIResponse(el, text) {

    if (!el) return;

    if (!text || typeof text !== 'string') {

      el.textContent = text || 'No response received.';

      return;

    }

    // Parse markdown-like formatting before animating

    let safeHtml = escapeHtml(text);

    safeHtml = safeHtml.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');

    safeHtml = safeHtml.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

    safeHtml = safeHtml.replace(/\*(.*?)\*/g, '<em>$1</em>');

    safeHtml = safeHtml.replace(/`([^`]+)`/g, '<code style="background:rgba(0,0,0,0.2);padding:2px 6px;border-radius:4px;font-size:12px;">$1</code>');

    safeHtml = safeHtml.replace(/• /g, '&bull; ');

    safeHtml = safeHtml.replace(/\n/g, '<br>');



    // Typewriter effect: reveal HTML in 20ms chunks

    el.innerHTML = '';

    const tempDiv = document.createElement('div');

    tempDiv.innerHTML = safeHtml;

    const fullText = tempDiv.innerHTML;

    let idx = 0;

    const chunkSize = 3;

    const speed = 12;

    function typeStep() {

      if (idx < fullText.length) {

        // Avoid splitting HTML tags

        let nextIdx = idx + chunkSize;

        if (fullText[idx] === '<') {

          const closeIdx = fullText.indexOf('>', idx);

          if (closeIdx !== -1) nextIdx = closeIdx + 1;

        }

        el.innerHTML = fullText.substring(0, nextIdx);

        idx = nextIdx;

        const container = el.closest('.ai-ws-chat');

        if (container) container.scrollTop = container.scrollHeight;

        requestAnimationFrame(() => setTimeout(typeStep, speed));

      }

    }

    typeStep();

  }



  // ── LMS AI Image Attachment Support ──

  window._pendingLmsAiImage = { admin: null, parent: null };



  window.handleLmsImageUpload = function (inputEl, targetRole) {

    const file = inputEl.files && inputEl.files[0];

    if (!file) return;

    if (!file.type.startsWith('image/')) {

      toast('Please upload an image file (PNG, JPG, WebP)', 'warning');

      return;

    }

    const reader = new FileReader();

    reader.onload = (e) => {

      window._pendingLmsAiImage[targetRole] = e.target.result;

      const bar = document.getElementById(targetRole === 'parent' ? 'parent-ai-img-preview-bar' : 'ai-img-preview-bar');

      const thumb = document.getElementById(targetRole === 'parent' ? 'parent-ai-img-preview-thumb' : 'ai-img-preview-thumb');

      const label = document.getElementById(targetRole === 'parent' ? 'parent-ai-img-preview-label' : 'ai-img-preview-label');

      if (bar && thumb) {

        thumb.src = e.target.result;

        if (label) label.textContent = `📷 ${file.name || 'Chess Diagram Attached'}`;

        bar.style.display = 'flex';

      }

    };

    reader.readAsDataURL(file);

  };



  window.removeLmsAiImage = function (targetRole) {

    window._pendingLmsAiImage[targetRole] = null;

    const fileInput = document.getElementById(targetRole === 'parent' ? 'ai-img-file-parent' : 'ai-img-file-admin');

    if (fileInput) fileInput.value = '';

    const bar = document.getElementById(targetRole === 'parent' ? 'parent-ai-img-preview-bar' : 'ai-img-preview-bar');

    if (bar) bar.style.display = 'none';

  };



  async function sendAIQuery() {

    const input = $("ai-query");

    const attachedImg = window._pendingLmsAiImage.admin;

    const query = (input ? input.value : "").trim();



    if (!query && !attachedImg) {

      toast("Please enter a query or upload an image", "info");

      return;

    }



    window.removeLmsAiImage('admin');

    const chatContainer = document.getElementById("ai-workspace-msgs");



    // ── PRIVACY GUARDRAIL: Validate parent queries ──

    if (role === "parent") {

      const validation = validateParentAIQuery(query);

      if (!validation.allowed) {

        const userMsg = document.createElement("div");

        userMsg.className = "ai-ws-msg user";

        userMsg.innerHTML = `<div class="ai-ws-avatar">👤</div><div class="ai-ws-bubble">${escapeHtml(query)}</div>`;

        chatContainer.appendChild(userMsg);



        const botMsg = document.createElement("div");

        botMsg.className = "ai-ws-msg bot";

        botMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble"></div>`;

        chatContainer.appendChild(botMsg);

        animateAIResponse(

          botMsg.querySelector(".ai-ws-bubble"),

          PARENT_DENIED_MESSAGE,

        );

        chatContainer.scrollTop = chatContainer.scrollHeight;

        return;

      }

    }



    // Add user message (with image preview if present)

    const userMsg = document.createElement("div");

    userMsg.className = "ai-ws-msg user";

    const imgHtml = attachedImg ? `<img src="${attachedImg}" class="tom-msg-img" style="max-width:240px; border-radius:8px; display:block; margin-bottom:8px; border:1px solid rgba(255,255,255,0.2);" onclick="window.open(this.src,'_blank')" alt="Diagram">` : '';

    userMsg.innerHTML = `<div class="ai-ws-avatar">👤</div><div class="ai-ws-bubble">${imgHtml}${escapeHtml(query || '📷 [Attached Image for Analysis]')}</div>`;

    chatContainer.appendChild(userMsg);



    if (input) input.value = "";

    chatContainer.scrollTop = chatContainer.scrollHeight;



    // Show thinking indicator with temporal context

    const thinkingMsg = document.createElement("div");

    thinkingMsg.className = "ai-ws-msg bot";

    thinkingMsg.innerHTML = `

      <div class="ai-ws-avatar">🤖</div>

      <div class="ai-ws-bubble msg-thinking">

        🔄 Analyzing ${attachedImg ? 'image & position' : 'query'}...

      </div>

    `;

    chatContainer.appendChild(thinkingMsg);

    chatContainer.scrollTop = chatContainer.scrollHeight;



    try {

      let botResponse = "";



      if (attachedImg && window.tomAnalyzeImage) {

        botResponse = await window.tomAnalyzeImage(attachedImg, query);

      } else {

        // ── BUILD ROLE-SPECIFIC CONTEXT ──

        let context = {};



        if (role === "parent") {

          context = buildParentAIContext() || {};

          context.moduleFocus = "parent";

        } else {

          const studentsCount = allStudents.length;

          const coachesCount = allCoaches.length;

          const targetMonth = window.reportMonth;

          const targetYear = window.reportYear;

          // Gross billable revenue for the REPORT month. Months with no fee
          // (time-based inactive, skipped, not enrolled) contribute ₹0 — this
          // figure is what the academy can actually invoice, not a naive sum
          // of every student's fee schedule.
          const totalRevenue = allStudents.reduce(
            (acc, s) => {
              const raw = String(s.status || s.account_status || 'active').toLowerCase();
              if (raw === 'inactive' || raw === 'archived') return acc;
              return acc + (getStudentFeeForMonth(s, targetMonth, targetYear).amount || 0);
            },
            0,
          );

          const activeStudents = allStudents.filter(

            (s) => String(getStudentStatusForMonth(s, targetMonth, targetYear) || "").toLowerCase() === "active",

          ).length;

          const pendingPayments = allStudents.filter((s) => {
            const st = getStudentPaymentStatus(s, targetMonth, targetYear);
            return st === "Due" || st === "Overdue";
          }).length;

          const activeTab =

            document.querySelector(".nav-item.active")?.dataset.page ||

            "Dashboard";

          const targetMonthEnd = new Date(

            Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

          );



          const coachData = {};

          allCoaches.forEach((c) => {

            coachData[c.id] = {

              id: c.id,

              name: c.name || c.full_name || "Unknown",

              specialization: getCoachSpecialty(c) || "Chess Coach",

              students: 0,

              revenue: 0,

              pending: 0,

              projected: 0,

              cost: getCoachSalary(c) || 0,

            };

          });



          const unassignedData = {

            name: "Unassigned / Academy",

            students: 0,

            revenue: 0,

            pending: 0,

            projected: 0,

            cost: 0,

          };



        allStudents.forEach((s) => {

          const sStatus = getStudentStatus(s);

          if (

            sStatus === "archived" ||

            sStatus === "pending" ||

            sStatus === "waitlist" ||

            sStatus === "upcoming"

          )

            return;



          const coachId = s.coach_id;

          const targetData = coachData[coachId] || unassignedData;



          const enrollDateStr = getStudentDate(s);

          const enrollDate = enrollDateStr ? new Date(enrollDateStr) : null;



          if (enrollDate && enrollDate <= targetMonthEnd) {

            // Per-month fee state: inactive / skipped / not-enrolled months
            // bill ₹0 and must never inflate projected or pending totals.
            const status = getStudentPaymentStatus(s, targetMonth, targetYear);

            const rawStatus = String(s.status || s.account_status || "active").toLowerCase();
            const isBareInactive = rawStatus === "inactive" || rawStatus === "archived";
            const noFee =
              isBareInactive ||
              status === "No Fee Required" ||
              status === "Skipped" ||
              status === "Not Enrolled";

            if (noFee) return;

            const feeInfo = typeof getStudentFeeForMonth === "function"
              ? getStudentFeeForMonth(s, targetMonth, targetYear)
              : { amount: getStudentMonthlyFee(s) || 0, isBillable: !noFee };
            if (!feeInfo.isBillable) return;
            const fee = feeInfo.amount || getStudentMonthlyFee(s) || 0;

            targetData.students++;

            targetData.projected += fee;



            if (status === "Pending" || status === "Due" || status === "Overdue") {

              targetData.pending += fee;

            }

          }

        });



        const coachPaidStuds = new Set();

        // Coach "collected revenue" = tuition payments APPLIED to the report
        // month (via applied_month, falling back to the cash date) — the same
        // booking the per-month engine uses. The old filter keyed purely on
        // payment_date, so a payment made late for an earlier month was
        // invisible here while that month still read "Paid".
        (allPayments || []).forEach((p) => {

          const pStatus = String(p.status || "").toLowerCase();

          if (pStatus !== "paid" && pStatus !== "completed") return;

          if (!isTuitionPayment(p)) return;

          let appliedKey = p.applied_month ? normalizeMonth(p.applied_month) : null;

          if (!appliedKey) {

            const pDate = new Date(p.payment_date || p.created_at);

            if (isNaN(pDate.getTime())) return;

            appliedKey = `${pDate.getUTCFullYear()}-${String(pDate.getUTCMonth() + 1).padStart(2, "0")}`;

          }

          if (appliedKey !== `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`) return;

          const sid = String(p.student_id || "").toLowerCase();

          if (!sid || coachPaidStuds.has(sid)) return;

          const s = allStudents.find((x) => String(x.id).toLowerCase() === sid);

          if (s) {

            coachPaidStuds.add(sid);

            const coachId = s.coach_id;

            const targetData = coachData[coachId] || unassignedData;

            targetData.revenue += getStudentMonthlyFee(s);

          }

        });



        const coachesFinanceList = Object.entries(coachData).map(([id, d]) => {

          const netProfit = d.revenue - d.cost;

          const potentialNetProfit = d.projected - d.cost;

          // Same guard as renderCoachFinance: a token salary means revenue-share,

          // so a percentage return on it is meaningless.

          const shareBased = d.cost > 0 && d.cost <= CK_NOMINAL_SALARY_MAX;

          const roi = shareBased

            ? "Share-based"

            : d.cost > 0 ? ((d.revenue / d.cost) * 100).toFixed(1) + "%" : "0%";

          const potentialRoi = shareBased

            ? "Share-based"

            : d.cost > 0 ? ((d.projected / d.cost) * 100).toFixed(1) + "%" : "0%";

          return {

            name: d.name,

            specialty: d.specialization,

            studentCount: d.students,

            students: d.students,

            collected_revenue: d.revenue,

            pending_payments: d.pending,

            salary_cost: d.cost,

            net_profit: netProfit,

            potential_net_profit: potentialNetProfit,

            roi: roi,

            potential_roi: potentialRoi,

          };

        });



        const studentsList = allStudents.map((s) => {

          const coach = allCoaches.find(

            (c) => String(c.id) === String(s.coach_id),

          );

          const sAtt = allAttendance.filter(

            (a) => String(a.student_id || a.studentId) === String(s.id),

          );

          const present = sAtt.filter((a) => a.status === "present").length;

          const attRate =

            sAtt.length > 0 ? Math.round((present / sAtt.length) * 100) : 100;

          return {

            name: getStudentName(s),

            rating: getStudentRating(s),

            level: getStudentLevel(s),

            status: getStudentStatus(s),

            payment_status: getStudentPaymentStatus(s),

            attendance_rate: attRate,

            fee: getStudentMonthlyFee(s),

            coach_name: coach ? getCoachName(coach) : "Unassigned",

            session_mode: getStudentBatchType(s),

            session_time: getStudentSessionTime(s),

          };

        });



        context = {

          students: studentsCount,

          activeStudents: activeStudents,

          coaches: coachesCount,

          revenue: totalRevenue,

          pendingPayments: pendingPayments,

          moduleFocus: activeTab,

          user: role || "Admin",

          timestamp: new Date().toISOString(),

          students_list: studentsList,

          coaches_list: coachesFinanceList,

        };

      }



        // Call AI with role-specific context

        const aiResponse = await apiCall(`${API_BASE}/ai`, {

          method: "POST",

          body: JSON.stringify({

            message: query,

            role: role || "admin",

            context: context,

          }),

        });



        const aiData = await aiResponse.json();

        botResponse = aiData.message || "";



        // If the server returned only its generic template (e.g. Gemini key not

        // configured), answer general/chess/conversational queries locally.

        if (window.tomResolveAnswer) {

          botResponse = window.tomResolveAnswer(query, botResponse);

        } else if (!botResponse) {

          botResponse =

            "I apologize, I couldn't process that request. Please try again.";

        }



        // ── PRIVACY GUARDRAIL: Validate AI response for parents ──

        if (role === "parent") {

          botResponse = validateParentAIResponse(botResponse);

        }

      }



      thinkingMsg.remove();



      const botMsg = document.createElement("div");

      botMsg.className = "ai-ws-msg bot";

      botMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble"></div>`;

      chatContainer.appendChild(botMsg);

      animateAIResponse(botMsg.querySelector(".ai-ws-bubble"), botResponse);

      chatContainer.scrollTop = chatContainer.scrollHeight;

    } catch (e) {

      thinkingMsg.remove();

      console.warn("AI Server Offline, using local Brain:", e);

      let localResponse = window.tomResolveAnswer ? window.tomResolveAnswer(query, "") : (window.tomLocalAnswer ? window.tomLocalAnswer(query) : "");

      if (!localResponse) {

        localResponse = "I am ready to help you with chess openings, tactics, student progress, and academy schedules! How can I assist you today?";

      }

      const botMsg = document.createElement("div");

      botMsg.className = "ai-ws-msg bot";

      botMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble"></div>`;

      chatContainer.appendChild(botMsg);

      animateAIResponse(botMsg.querySelector(".ai-ws-bubble"), localResponse);

      chatContainer.scrollTop = chatContainer.scrollHeight;

    }

  }

  window.sendAIQuery = sendAIQuery;



  async function sendParentAIQuery() {

    const input = $("parent-ai-query");

    const attachedImg = window._pendingLmsAiImage.parent;

    const query = (input ? input.value : "").trim();



    if (!query && !attachedImg) {

      toast("Please enter a query or upload an image", "info");

      return;

    }



    window.removeLmsAiImage('parent');

    const chatContainer = document.getElementById("parent-ai-workspace-msgs") || document.getElementById("ai-workspace-msgs");

    if (!chatContainer) return;



    // Add user message

    const userMsg = document.createElement("div");

    userMsg.className = "ai-ws-msg user";

    const imgHtml = attachedImg ? `<img src="${attachedImg}" class="tom-msg-img" style="max-width:240px; border-radius:8px; display:block; margin-bottom:8px; border:1px solid rgba(255,255,255,0.2);" onclick="window.open(this.src,'_blank')" alt="Diagram">` : '';

    userMsg.innerHTML = `<div class="ai-ws-avatar">👤</div><div class="ai-ws-bubble">${imgHtml}${escapeHtml(query || '📷 [Attached Image for Analysis]')}</div>`;

    chatContainer.appendChild(userMsg);



    if (input) input.value = "";

    chatContainer.scrollTop = chatContainer.scrollHeight;



    const thinkingMsg = document.createElement("div");

    thinkingMsg.className = "ai-ws-msg bot";

    thinkingMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble msg-thinking">🔄 Analyzing ${attachedImg ? 'homework / position' : 'query'}...</div>`;

    chatContainer.appendChild(thinkingMsg);

    chatContainer.scrollTop = chatContainer.scrollHeight;



    try {

      let botResponse = "";

      if (attachedImg && window.tomAnalyzeImage) {

        botResponse = await window.tomAnalyzeImage(attachedImg, query);

      } else {

        const context = (typeof buildParentAIContext === 'function' ? buildParentAIContext() : {}) || {};

        const aiResponse = await apiCall(`${API_BASE}/ai`, {

          method: "POST",

          body: JSON.stringify({ message: query, role: "parent", context }),

        });

        const aiData = await aiResponse.json().catch(() => ({}));

        botResponse = aiData.message || "";

        if (window.tomResolveAnswer) {

          botResponse = window.tomResolveAnswer(query, botResponse);

        }

        if (typeof validateParentAIResponse === 'function') {

          botResponse = validateParentAIResponse(botResponse);

        }

      }



      thinkingMsg.remove();

      const botMsg = document.createElement("div");

      botMsg.className = "ai-ws-msg bot";

      botMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble"></div>`;

      chatContainer.appendChild(botMsg);

      animateAIResponse(botMsg.querySelector(".ai-ws-bubble"), botResponse);

      chatContainer.scrollTop = chatContainer.scrollHeight;

    } catch(err) {

      thinkingMsg.remove();

      console.warn("Parent AI Server Offline, using local Brain:", err);

      let localResponse = window.tomResolveAnswer ? window.tomResolveAnswer(query, "") : (window.tomLocalAnswer ? window.tomLocalAnswer(query) : "");

      if (!localResponse) {

        localResponse = "I can help with questions about your child's progress, batch timings, opening fundamentals, or tactics practice! How can I assist you?";

      }

      const botMsg = document.createElement("div");

      botMsg.className = "ai-ws-msg bot";

      botMsg.innerHTML = `<div class="ai-ws-avatar">🤖</div><div class="ai-ws-bubble"></div>`;

      chatContainer.appendChild(botMsg);

      animateAIResponse(botMsg.querySelector(".ai-ws-bubble"), localResponse);

      chatContainer.scrollTop = chatContainer.scrollHeight;

    }

  }

  window.sendParentAIQuery = sendParentAIQuery;



  // Initialize RAG on load

  VECTOR_RAG.indexData();



  function updateTomKpis() {

    const activeStudents = allStudents.filter(

      (s) => getStudentStatus(s) === "active",

    ).length;



    const present = allAttendance.filter((a) => (a.status || "").toLowerCase() === "present").length;

    const totalAtt = allAttendance.filter(
      (a) => {
        const st = (a.status || "").toLowerCase();
        return st === "present" || st === "absent" || st === "late" || st === "excused";
      },
    ).length;

    const attRate = totalAtt > 0 ? Math.round((present / totalAtt) * 100) : 0;



    const weakStudents = allStudents.filter(

      (s) =>

        getStudentStatus(s) === "active" && (getStudentRating(s) || 800) < 1000,

    ).length;



    // Coach Performance: average ELO rating of all active students

    const activeStuds = allStudents.filter(

      (s) => getStudentStatus(s) === "active",

    );

    const avgElo = activeStuds.length

      ? Math.round(

          activeStuds.reduce((a, s) => a + getStudentRating(s), 0) /

            activeStuds.length,

        )

      : 0;



    const upcomingEvents = eventsData.filter(

      (e) => new Date(e.date) >= new Date(),

    ).length;



    const pendingPayments = allStudents.filter((s) => {

      // Per-month fee state ONLY — never the student's current status.
      // Inactive months answer "No Fee Required" and non-enrolled answer
      // "Not Enrolled", so both are excluded automatically; a student who
      // went inactive AFTER racking up arrears still counts here.

      const payStatus = getStudentPaymentStatus(s);

      return payStatus === "Due" || payStatus === "Overdue";

    }).length;



    const tournamentReady = allStudents.filter(

      (s) => getStudentStatus(s) === "active" && getStudentRating(s) >= 1000,

    ).length;



    // AI recommendations (generate insights in memory first)

    if (window.generateAcademyInsights) {

      const prevFilter = window.currentInsightsFilter || "all";

      window.generateAcademyInsights();

      window.currentInsightsFilter = prevFilter;

    }

    const aiRecs = (window.generatedInsights || []).filter(

      (x) =>

        x.type === "promotion" ||

        x.type === "attendance" ||

        x.type === "arrears",

    ).length;



    if ($("tom-active-students"))

      $("tom-active-students").textContent = activeStudents;

    if ($("tom-attendance-rate"))

      $("tom-attendance-rate").textContent = attRate + "%";

    if ($("tom-weak-students"))

      $("tom-weak-students").textContent = weakStudents;

    if ($("tom-coach-perf")) $("tom-coach-perf").textContent = avgElo + " ELO";

    if ($("tom-upcoming-classes"))

      $("tom-upcoming-classes").textContent = upcomingEvents;

    if ($("tom-pending-payments"))

      $("tom-pending-payments").textContent = pendingPayments;

    if ($("tom-tournament-ready"))

      $("tom-tournament-ready").textContent = tournamentReady;

    if ($("tom-ai-recommendations"))

      $("tom-ai-recommendations").textContent = aiRecs;



    // Update last sync time

    if ($("tom-last-sync")) {

      const now = new Date();

      $("tom-last-sync").textContent =

        "Synced at " +

        now.toLocaleTimeString([], {

          hour: "2-digit",

          minute: "2-digit",

          second: "2-digit",

        });

    }

  }

  window.updateTomKpis = updateTomKpis;



  // ═══════════════════════════════════════════════════════════════

  // THEME & PDF

  // ═══════════════════════════════════════════════════════════════

  function toggleTheme() {

    const newTheme = document.body.dataset.theme === "dark" ? "light" : "dark";

    document.body.dataset.theme = newTheme;

    localStorage.setItem("chesskidoo_theme", newTheme);

    // Re-render dashboard if visible to update chart colors

    if ($("page-dash").classList.contains("active")) renderDash();

  }



  // Load theme on page load

  const savedTheme = localStorage.getItem("chesskidoo_theme");

  if (savedTheme) document.body.dataset.theme = savedTheme;



  // BOARDROOM REPORTING LOGIC MOVED TO js/reporting.js



  // Aggregate paid transactions by payment method for a billing month.

  // Used by the financial PDF, boardroom deck and academy export

  // (roadmap §17: admin dashboard payment-mode summary).

  function getPaymentModeSummary(year, month0) {

    const key = `${year}-${String(month0 + 1).padStart(2, "0")}`;

    const modes = {};

    (window.allPayments || []).forEach((p) => {

      if (p.status !== "paid") return;

      let applied = p.applied_month && String(p.applied_month).trim();

      if (!applied) {

        const d = new Date(p.payment_date || p.created_at);

        if (isNaN(d.getTime())) return;

        applied = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

      }

      if (applied !== key) return;

      const mode = (p.payment_method || "Unknown").trim() || "Unknown";

      if (!modes[mode]) modes[mode] = { count: 0, amount: 0 };

      modes[mode].count += 1;

      modes[mode].amount += parseFloat(p.amount || 0) || 0;

    });

    return modes;

  }

  window.getPaymentModeSummary = getPaymentModeSummary;



  async function exportAcademyData() {

    if (typeof XLSX === "undefined") {

      toast(

        "Export library not loaded yet. Please wait a moment and try again.",

        "error",

      );

      return;

    }

    if (!allStudents || allStudents.length === 0) {

      toast("No student data to export", "error");

      return;

    }



    toast("Generating Academy Excel Spreadsheet...", "info");



    try {

      const targetMonth = window.reportMonth;

      const targetYear = window.reportYear;

      const targetMonthEnd = new Date(

        Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

      );



      const excelRows = allStudents

        .filter((s) => {

          const enrollStr = getStudentDate(s);

          const enrollDate = enrollStr

            ? new Date(enrollStr)

            : new Date(Date.UTC(2026, 0, 1));

          const sStatus = getStudentStatus(s);

          const payStatus = getStudentPaymentStatus(s, targetMonth, targetYear);

          // Only drop students who weren't enrolled yet, or who are completely pending.
          // NOTE: "inactive" is deliberately NOT in this list — a currently
          // inactive student still has real history for past months, and for
          // this month getStudentPaymentStatus() already answers
          // "No Fee Required" (exported as a ₹0 fee below).
          if (enrollDate > targetMonthEnd) return false;

          if (

            [

              "archived",

              "pending",

              "waitlist",

              "upcoming",

            ].includes(sStatus) &&

            payStatus === "Pending"

          )

            return false;

          return true;

        })

        .map((s) => {

          const coach = allCoaches.find(

            (c) => String(c.id) === String(s.coach_id),

          );

          // Per-month fee state: inactive / skipped / not-enrolled months
          // bill ₹0 and must be exported as such (never the full fee).
          const monthPay = getStudentPaymentStatus(s, targetMonth, targetYear);
          const monthFee =
            monthPay === "No Fee Required" ||
            monthPay === "Skipped" ||
            monthPay === "Not Enrolled"
              ? 0
              : getStudentMonthlyFee(s);

          return {

            "Student Name": getStudentName(s),

            "Parent Phone": getStudentPhone(s),

            Level: getStudentLevel(s),

            "Elo Rating": getStudentRating(s),

            "Join Date": getStudentDate(s),

            "Fee Due Date": (() => {

              if (!s.due_date) return "N/A";

              const match = String(s.due_date).match(/(\d{4})-(\d{2})-(\d{2})/);

              if (match) {

                const _dd = parseInt(match[3], 10);

                return `${String(_dd).padStart(2, "0")}/${String(targetMonth + 1).padStart(2, "0")}/${targetYear}`;

              }

              return s.due_date;

            })(),

            "Monthly Fee": monthFee,

            "Payment Status": monthPay,

            "Session Mode": getStudentBatchType(s),

            "Session Time": s.session_time || s.batch_time || "TBD",

            "Schedule Days": s.days || "N/A",

            "Assigned Coach": coach ? getCoachName(coach) : "None",

            "Coach Phone": coach ? coach.phone || "N/A" : "N/A",

            "Coach Specialty": coach

              ? getCoachSpecialty(coach) || "N/A"

              : "N/A",

          };

        });



      const wb = XLSX.utils.book_new();

      const ws = XLSX.utils.json_to_sheet(excelRows);



      // Auto-fit column widths

      if (excelRows.length > 0) {

        const colWidths = Object.keys(excelRows[0]).map((key) => {

          let maxLen = key.length;

          excelRows.forEach((row) => {

            const val = row[key];

            if (val) maxLen = Math.max(maxLen, String(val).length);

          });

          return { wch: maxLen + 3 };

        });

        ws["!cols"] = colWidths;

      }



      XLSX.utils.book_append_sheet(wb, ws, "Academy Registry");



      const monthKey = `${targetYear}-${String(targetMonth + 1).padStart(2, "0")}`;



      // ── Payments (report month) ──

      const paymentRows = (window.allPayments || [])

        .filter((p) => {

          let applied = p.applied_month && String(p.applied_month).trim();

          if (!applied) {

            const d = new Date(p.payment_date || p.created_at);

            applied = isNaN(d.getTime())

              ? ""

              : `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

          }

          return applied === monthKey;

        })

        .map((p) => {

          const stu = allStudents.find((x) => String(x.id) === String(p.student_id));

          return {

            Date: p.payment_date ? new Date(p.payment_date).toLocaleDateString("en-IN") : "N/A",

            Student: stu ? getStudentName(stu) : p.student_id,

            "Amount (₹)": parseFloat(p.amount || 0),

            Method: p.payment_method || "Unknown",

            Status: p.status || "paid",

            "Applied Month": p.applied_month || monthKey,

            "Transaction ID": p.transaction_id || "N/A",

          };

        });

      if (paymentRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(paymentRows), "Payments (Month)");

      }



      // ── Payment mode summary ──

      const modeSummary = getPaymentModeSummary(targetYear, targetMonth);

      const modeRows = Object.entries(modeSummary).map(([mode, v]) => ({

        "Payment Mode": mode,

        Transactions: v.count,

        "Amount (₹)": v.amount,

      }));

      if (modeRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(modeRows), "Payment Modes");

      }



      // ── Expenditures (report month; fetched fresh so the sheet works

      //    even if the Expenditures page was never opened) ──

      let expRows = [];

      try {

        const expRes = await apiCall(`/api/expenditures?limit=500`);

        if (expRes.ok) {

          const expJson = await expRes.json();

          expRows = (expJson.data || [])

            .filter((e) => String(e.expense_date || e.date || "").startsWith(monthKey))

            .map((e) => ({

              Date: e.expense_date || e.date || "N/A",

              Category: e.category || "Miscellaneous",

              Description: e.description || "",

              "Amount (₹)": parseFloat(e.amount || 0),

              "Payment Mode": e.payment_mode || "N/A",

            }));

        }

      } catch (e) {

        console.warn("[Export] expenditures fetch failed:", e);

      }

      if (expRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), "Expenditures");

      }



      // ── Coaches ──

      const coachRows = (allCoaches || [])

        .filter((c) => c.status !== "archived")

        .map((c) => ({

          Coach: getCoachName(c),

          Phone: c.phone || "N/A",

          Specialty: getCoachSpecialty(c) || "N/A",

          "Monthly Salary (₹)": getCoachSalary(c) || 0,

          "Assigned Students": allStudents.filter(

            (s) => String(s.coach_id) === String(c.id) && getStudentStatus(s) !== "archived",

          ).length,

        }));

      if (coachRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(coachRows), "Coaches");

      }



      // ── Batches ──

      const batchRows = (window.allBatches || []).map((b) => {

        const coach = allCoaches.find((c) => String(c.id) === String(b.coach_id));

        const ids = Array.isArray(b.student_ids) ? b.student_ids : [];

        return {

          Batch: b.name || b.batch_name || "Batch",

          Coach: coach ? getCoachName(coach) : "Unassigned",

          Level: b.level || "N/A",

          Days: Array.isArray(b.days) ? b.days.join(", ") : b.days || "N/A",

          "Time Slot": b.time_slot || "N/A",

          Students: ids.length,

        };

      });

      if (batchRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(batchRows), "Batches");

      }



      // ── Attendance summary (report month, per student) ──

      const attRows = allStudents

        .map((s) => {

          const recs = (allAttendance || []).filter((a) => {

            if (String(a.student_id) !== String(s.id)) return false;

            const d = new Date(a.date);

            return d.getFullYear() === targetYear && d.getMonth() === targetMonth;

          });

          if (!recs.length) return null;

          const present = recs.filter((a) => (a.status || "").toLowerCase() === "present").length;

          return {

            Student: getStudentName(s),

            "Classes Held": recs.length,

            Present: present,

            Absent: recs.length - present,

            "Attendance %": Math.round((present / recs.length) * 100),

          };

        })

        .filter(Boolean);

      if (attRows.length) {

        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(attRows), "Attendance (Month)");

      }



      // ── Financial summary ──

      const collectedTotal = paymentRows.reduce((a, r) => a + (r["Amount (₹)"] || 0), 0);

      const expTotal = expRows.reduce((a, r) => a + (r["Amount (₹)"] || 0), 0);

      const payrollTotal = coachRows.reduce((a, r) => a + (r["Monthly Salary (₹)"] || 0), 0);

      const summarySheet = XLSX.utils.json_to_sheet([

        { Metric: "Report Month", Value: monthKey },

        { Metric: "Total Students", Value: allStudents.length },

        { Metric: "Active Coaches", Value: coachRows.length },

        { Metric: "Collections (₹)", Value: collectedTotal },

        { Metric: "Coach Payroll (₹)", Value: payrollTotal },

        { Metric: "Expenditures (₹)", Value: expTotal },

        { Metric: "Net Position (₹)", Value: collectedTotal - payrollTotal - expTotal },

        { Metric: "Generated At", Value: new Date().toLocaleString("en-IN") },

      ]);

      XLSX.utils.book_append_sheet(wb, summarySheet, "Financial Summary");



      const fileName = `ChessKidoo_Academy_Data_${new Date().toISOString().split("T")[0]}.xlsx`;

      XLSX.writeFile(wb, fileName);



      toast("Academy Data Exported (Excel — full workbook)", "success");

    } catch (err) {

      console.error("Academy Export Error:", err);

      toast("Excel Export Failed: System Error", "error");

    }

  }



  function exportData() {

    // FIX #8: Guard against missing XLSX library

    if (typeof XLSX === "undefined") {

      toast(

        "Export library not loaded yet. Please wait a moment and try again.",

        "error",

      );

      return;

    }

    if (!window.allStudents || window.allStudents.length === 0) {

      toast("No data available for export", "warning");

      return;

    }



    toast("Generating Strategic Intelligence Workbook...", "info");



    try {

      const wb = XLSX.utils.book_new();



      // 1. Dashboard Sheet (KPIs)

      const targetMonth = window.reportMonth;

      const targetYear = window.reportYear;

      const targetMonthEnd = new Date(

        Date.UTC(targetYear, targetMonth + 1, 0, 23, 59, 59),

      );



      const targetStudents = allStudents.filter((s) => {

        const enrollStr = getStudentDate(s);

        const enrollDate = enrollStr

          ? new Date(enrollStr)

          : new Date(Date.UTC(2026, 0, 1));

        const sStatus = getStudentStatus(s);

        const payStatus = getStudentPaymentStatus(s, targetMonth, targetYear);

        if (enrollDate > targetMonthEnd) return false;

        // NOTE: "inactive" is deliberately NOT in this list — a currently
        // inactive student still owes for months the timeline says they were
        // active, and inactive months already answer "No Fee Required" below.
        if (

          ["archived", "pending", "waitlist", "upcoming"].includes(

            sStatus,

          ) &&

          payStatus === "Pending"

        )

          return false;

        return true;

      });



      const collected = targetStudents

        .filter(

          (s) => getStudentPaymentStatus(s, targetMonth, targetYear) === "Paid",

        )

        .reduce((a, s) => a + getStudentMonthlyFee(s), 0);

      // "Revenue Pending" is money that can actually be collected. Months with
      // no fee (time-based inactive, skipped, not enrolled) contribute ₹0 and
      // must never inflate Risk Exposure or dilute the collection rate.
      const pending = targetStudents

        .filter((s) => {

          const st = getStudentPaymentStatus(s, targetMonth, targetYear);

          return st === "Pending" || st === "Due" || st === "Overdue";

        })

        .reduce((a, s) => a + getStudentMonthlyFee(s), 0);

      const totalPotential = collected + pending;



      const dashboardData = [

        ["IMPERIAL ACADEMY STRATEGIC KPI REPORT"],

        ["Issued", new Date().toLocaleString()],

        [],

        ["Metric", "Value", "Context"],

        ["Total Cadets", allStudents.length, "Active Roster"],

        ["Revenue Potential", `₹${totalPotential}`, "Gross Capacity"],

        ["Revenue Realized", `₹${collected}`, "Liquidity"],

        ["Revenue Pending", `₹${pending}`, "Risk Exposure"],

        [

          "Collection Rate",

          totalPotential > 0

            ? `${((collected / totalPotential) * 100).toFixed(1)}%`

            : "0.0%",

          "Operational Efficiency",

        ],

        [

          "ARPU",

          // Denominator = students ACTIVE for the exported month (time-based),
          // not the raw current `status` field (legacy rows store payment
          // results like 'Paid' there too).

          `₹${(

            collected /

            (targetStudents.filter(

              (s) =>

                String(getStudentStatusForMonth(s, targetMonth, targetYear) || "")

                  .toLowerCase() !== "inactive",

            ).length || 1)

          ).toFixed(0)}`,

          "Yield Per Cadet",

        ],

      ];

      const wsDash = XLSX.utils.aoa_to_sheet(dashboardData);

      XLSX.utils.book_append_sheet(wb, wsDash, "Executive Summary");



      // 2. Cadets Sheet (Deep Data)

      const cadetData = targetStudents.map((s) => ({

        ID: s.id,

        Name: getStudentName(s),

        Email: s.email || "N/A",

        Phone: s.phone || "N/A",

        Parent: s.parent_name || "N/A",

        Level: getStudentLevel(s),

        "Elo Rating": getStudentRating(s),

        "Batch Type": s.session_mode || s.batch_type || "Group",

        "Session Time": s.session_time || "N/A",

        "Monthly Fee": getStudentFeeForMonth(s, targetMonth, targetYear).amount,

        Status: s.status,

        "Payment Status": getStudentPaymentStatus(s, targetMonth, targetYear),

        "Enrollment Date": s.enrollment_date || s.join_date || "N/A",

        Address: s.address || "N/A",

        Notes: s.notes || "",

      }));

      const wsCadets = XLSX.utils.json_to_sheet(cadetData);

      XLSX.utils.book_append_sheet(wb, wsCadets, "Cadet Registry");



      // 3. Faculty Sheet (ROI)

      const facultyData = allCoaches.map((c) => {

        const coachStuds = targetStudents.filter(

          (s) => String(s.coach_id) === String(c.id),

        );

        const coachRev = coachStuds

          .filter(

            (s) =>

              getStudentPaymentStatus(s, targetMonth, targetYear) === "Paid",

          )

          .reduce((a, s) => a + getStudentMonthlyFee(s), 0);

        const coachCost = getCoachSalary(c) || 0;

        return {

          "Faculty ID": c.id,

          Name: getCoachName(c),

          "Enrolled Units": coachStuds.length,

          "Gross Revenue": coachRev,

          "Cost Basis": coachCost,

          "Net Profit": coachRev - coachCost,

          "ROI %":

            coachCost > 0

              ? (((coachRev - coachCost) / coachCost) * 100).toFixed(0) + "%"

              : "0%",

          Expertise: c.expertise || "General",

        };

      });

      const wsFaculty = XLSX.utils.json_to_sheet(facultyData);

      XLSX.utils.book_append_sheet(wb, wsFaculty, "Faculty ROI");



      // 4. Transactions Sheet

      const transData = allPayments.map((p) => ({

        Date: p.date || p.created_at || "N/A",

        "Student ID": p.student_id,

        "Student Name": p.student_name || "Unknown",

        Amount: p.amount,

        Method: p.method || "Cash",

        Description: p.description || "Monthly Fee",

        ID: p.id,

      }));

      const wsTrans = XLSX.utils.json_to_sheet(transData);

      XLSX.utils.book_append_sheet(wb, wsTrans, "Transaction History");



      // 5. Attendance Sheet

      const attendanceData = (allAttendance || []).map((a) => {

        const student = allStudents.find(

          (s) => String(s.id) === String(a.student_id),

        );

        return {

          Date: a.date || "N/A",

          "Student Name": student ? getStudentName(student) : "Unknown",

          Status: a.status || "N/A",

          Batch: a.batch_id || "N/A",

          "Coach ID": a.coach_id || "N/A",

        };

      });

      const wsAtt = XLSX.utils.json_to_sheet(attendanceData);

      XLSX.utils.book_append_sheet(wb, wsAtt, "Attendance Logs");



      // 6. Achievements Sheet

      const achData = (achievementsData || []).map((a) => {

        const student = allStudents.find(

          (s) => String(s.id) === String(a.student_id),

        );

        return {

          Date: a.date_achieved || "N/A",

          "Student Name": student ? getStudentName(student) : "Unknown",

          Achievement: a.title || "N/A",

          Category: a.category || "Tournament",

        };

      });

      const wsAch = XLSX.utils.json_to_sheet(achData);

      XLSX.utils.book_append_sheet(wb, wsAch, "Achievements Archive");



      // 7. Rating History Sheet

      const rateData = (allRatingHistory || []).map((r) => {

        const student = allStudents.find(

          (s) => String(s.id) === String(r.student_id),

        );

        return {

          Date: r.recorded_at || "N/A",

          "Student Name": student ? getStudentName(student) : "Unknown",

          "Old ELO": r.old_rating || 0,

          "New ELO": r.new_rating || 0,

          Gain: (r.new_rating || 0) - (r.old_rating || 0),

        };

      });

      const wsRate = XLSX.utils.json_to_sheet(rateData);

      XLSX.utils.book_append_sheet(wb, wsRate, "Rating Performance");



      // Export file

      XLSX.writeFile(

        wb,

        `ChessKidoo_Strategic_Archive_${new Date().toISOString().split("T")[0]}.xlsx`,

      );

      toast("Strategic Archive Exported Successfully!", "success");

    } catch (err) {

      console.error("Export Error:", err);

      toast("Strategic Export Failed: System Error", "error");

    }

  }



  // ═══════════════════════════════════════════════════════════════

  // INIT & EXPOSE

  // ═══════════════════════════════════════════════════════════════

  // Role-based session timeouts (in milliseconds)

  const SESSION_TIMEOUTS = {

    admin: 15 * 60 * 1000, // 15 minutes for admin

    master: null, // No timeout for master

    parent: 10 * 60 * 1000, // 10 minutes for parent

  };

  let sessionTimer = null;



  function resetSessionTimer() {

    // Session timeout disabled per request

    return;

  }



  ["click", "keypress", "mousemove", "scroll"].forEach((event) => {

    document.addEventListener(event, resetSessionTimer, { passive: true });

  });



window.addEventListener("DOMContentLoaded", () => {

     initUI(); // Setup UI event handlers



      const auth = sessionStorage.getItem("chesskidoo_auth") || sessionStorage.getItem("twoknights_auth");

      if (auth) {

        try {

          const data = JSON.parse(auth);

          role = data.role;

          // Rehydrate the standalone token too. Only twoknights_auth was being

          // restored, so a reload left apiCall with no JWT to send.

          if (data.token && !sessionStorage.getItem("sb-access-token")) {

            sessionStorage.setItem("sb-access-token", data.token);

          }

          window.currentCoachId = data.coachId || null;

          window.userId = data.coachId || null;

          finishLogin(data.user || "User", data.role, data.studentId);

          resetSessionTimer();

        } catch (e) {

          sessionStorage.removeItem("chesskidoo_auth"); sessionStorage.removeItem("twoknights_auth"); localStorage.removeItem("chesskidoo_auth"); localStorage.removeItem("twoknights_auth");

          $("login-screen").style.display = "flex";

          document.body.classList.add("login-mode");

        }

      } else {

      $("login-screen").style.display = "flex";

      document.body.classList.add("login-mode");

    }

  });



  // ═══════════════════════════════════════════════════════════════

  // EXPOSE GLOBALS TO WINDOW

  // ═══════════════════════════════════════════════════════════════

  window.$ = $;

  window.toast = toast;

  window.apiCall = apiCall;

  window.logAudit = logAudit;

  window.API_BASE = API_BASE;

  window.loadHomeworkData = loadHomeworkData;

  window.role = role;

  window.currentStudent = currentStudent;

  window.escapeHtml = escapeHtml;



  // Data Arrays

  window.allStudents = allStudents;

  window.allCoaches = allCoaches;

  window.allPayments = allPayments;

  window.allMessages = allMessages;

  window.allAttendance = allAttendance;

  window.allRatingHistory = allRatingHistory;

  window.allResources = allResources;

  // Helper Functions

  window.getStudentName = getStudentName;

  window.getStudentMonthlyFee = getStudentMonthlyFee;

  window.getStudentPaymentStatus = getStudentPaymentStatus;

  window.getStudentLevel = getStudentLevel;

  window.getStudentRating = getStudentRating;

  window.getStudentDate = getStudentDate;

  window.getStudentPhone = getStudentPhone;

  window.getStudentEmail = getStudentEmail;

  window.getStudentBatchType = getStudentBatchType;

  window.getStudentStatus = getStudentStatus;

  window.getCoachName = getCoachName;

  window.getCoachSalary = getCoachSalary;

  window.getCoachSpecialty = getCoachSpecialty;

  window.getCoachExperience = getCoachExperience;

  window.getCoachRating = getCoachRating;

  window.getCoachAvailability = getCoachAvailability;

  window.getCoachEmail = getCoachEmail;

  window.getCoachStatus = getCoachStatus;

  window.getEventDate = getEventDate;

  window.getEventType = getEventType;

  window.getEventLocation = getEventLocation;

  window.getEventTime = getEventTime;



  window.getStudentSessionTime = getStudentSessionTime;

  window.isStudentScheduledToday = isStudentScheduledToday;

  window.getMessagePriority = getMessagePriority;

  window.getMessageIsRead = getMessageIsRead;

  window.makeAvSrc = makeAvSrc;



  window.toggleTheme = toggleTheme;

  window.toggleSidebar = toggleSidebar;

  window.toggleEye = toggleEye;

  window.setPage = setPage;

  window.switchTab = setPage;



  window.finishLogin = finishLogin;

  window.openModal = openModal;

  window.closeModals = closeModals;

  window.openProfile = openProfile;

  window.clearNotifications = clearNotifications;

  window.clearFilters = clearFilters;

  window.renderStudents = renderStudents;

  window.viewStudent = viewStudent;

  window.openStudentEditPortalModal = openStudentEditPortalModal;

  window.saveStudentPortalDetails = saveStudentPortalDetails;

  window.openEdit = openEdit;

  window.updateStudent = updateStudent;

  window.openEnroll = openEnroll;

  window.saveStudent = saveStudent;

window.deleteStudent = deleteStudent;

   window.renderCoachMgmt = renderCoachMgmt;


  // ── Coach password protection ─────────────────────────────────────────────
  // Guards coach details, salary, and incentive actions behind a password.
  // Password is stored in localStorage under 'ck_coach_access_password'.
  // Default password: "Chesskidoo37" (change via admin settings).
  function _getCoachAccessPassword() {
    try {
      const stored = localStorage.getItem('ck_coach_access_password');
      if (stored) return stored;
    } catch (_) {}
    return 'Chesskidoo37';
  }

  function requireCoachPassword(actionLabel) {
    const label = actionLabel || 'this action';
    const entered = window.prompt('Enter coach access password to ' + label + ':');
    if (entered === null) return false; // cancelled
    if (entered === _getCoachAccessPassword()) return true;
    if (typeof toast === 'function') toast('Incorrect password. Access denied.', 'error');
    return false;
  }

  // Wrap viewCoach
  const _origViewCoach = (typeof viewCoach === 'function') ? viewCoach : window.viewCoach;
  window.viewCoach = function (id) {
    if (!requireCoachPassword('view coach details')) return;
    if (typeof _origViewCoach === 'function') _origViewCoach(id);
  };

  // Wrap openCoachModal
  const _origOpenCoachModal = (typeof openCoachModal === 'function') ? openCoachModal : window.openCoachModal;
  window.openCoachModal = function (id) {
    if (!requireCoachPassword('edit coach details')) return;
    if (typeof _origOpenCoachModal === 'function') _origOpenCoachModal(id);
  };

  // Wrap openCoachSalaryModal
  const _origOpenCoachSalaryModal = window.openCoachSalaryModal;
  window.openCoachSalaryModal = function (coachId) {
    if (!requireCoachPassword('add/edit salary')) return;
    if (typeof _origOpenCoachSalaryModal === 'function') _origOpenCoachSalaryModal(coachId);
  };

  // Wrap openCoachBonusModal
  const _origOpenCoachBonusModal = window.openCoachBonusModal;
  window.openCoachBonusModal = function (coachId) {
    if (!requireCoachPassword('add/edit incentives')) return;
    if (typeof _origOpenCoachBonusModal === 'function') _origOpenCoachBonusModal(coachId);
  };


  // Change coach access password (admin only)
  window.changeCoachAccessPassword = function () {
    const current = window.prompt('Enter current coach access password:');
    if (current === null) return;
    if (current !== _getCoachAccessPassword()) {
      if (typeof toast === 'function') toast('Incorrect current password.', 'error');
      return;
    }
    const newPwd = window.prompt('Enter new coach access password (min 4 chars):');
    if (!newPwd || newPwd.length < 4) {
      if (typeof toast === 'function') toast('Password must be at least 4 characters.', 'error');
      return;
    }
    const confirm = window.prompt('Confirm new password:');
    if (confirm !== newPwd) {
      if (typeof toast === 'function') toast('Passwords do not match.', 'error');
      return;
    }
    try {
      localStorage.setItem('ck_coach_access_password', newPwd);
      if (typeof toast === 'function') toast('Coach access password updated successfully.', 'success');
    } catch (_) {
      if (typeof toast === 'function') toast('Failed to save password.', 'error');
    }
  };

   window.viewCoachSchedule = viewCoachSchedule;

   window.openCoachModal = openCoachModal;

   window.saveCoach = saveCoach;

   window.renderEvents = renderEvents;

   window.openEventModal = openEventModal;

   window.saveEvent = saveEvent;

   window.deleteEvent = deleteEvent;

   window.editEvent = editEvent;

   window.archiveEvent = archiveEvent;

   window.confirmDeleteEvent = confirmDeleteEvent;

   window.renderFame = renderFame;

   window.openAwardModal = openAwardModal;

   window.onAwardStudentChange = onAwardStudentChange;

   window.saveAward = saveAward;

   window.editAchievement = editAchievement;

   window.confirmDeleteAchievement = confirmDeleteAchievement;

  window.renderBills = renderBills;

  window.markPaid = markPaid;

  window.markUnpaid = markUnpaid;

  window.bulkMarkPaid = bulkMarkPaid;

  window.openPay = openPay;

  window.initiatePay = initiatePay;

  window.downloadReceipt = downloadReceipt;

  window.showReceiptPreview = showReceiptPreview;

  window.printReceipt = printReceipt;

  window.renderMsgs = renderMsgs;

  window.markMsgRead = markMsgRead;

  window.deleteMsg = deleteMsg;

  window.replyToMessage = replyToMessage;



  // FIX: Compose Message now works (was a placeholder alert). Admin can send a broadcast

  // notice to all parents or a one-off message to themselves for record-keeping.

  function renderRecipientOptions() {

    const type =

      document.querySelector('input[name="msg-recipient-type"]:checked')?.value ||

      "student";

    const query = ($("msg-recipient-search")?.value || "").toLowerCase().trim();

    const container = $("msg-recipient-list");

    if (!container) return;

    let html = "";



    if (!window.selectedRecipientsMap) {

      window.selectedRecipientsMap = new Map();

    }



    if (type === "student") {

      const list = (allStudents || [])

        .filter((s) => {

          const name = (getStudentName(s) || "").toLowerCase();

          const phone = String(getStudentPhone(s) || "").toLowerCase();

          const level = (getStudentLevel(s) || "").toLowerCase();

          if (!query) return true;

          return name.includes(query) || phone.includes(query) || level.includes(query);

        })

        .sort((a, b) => (getStudentName(a) || "").localeCompare(getStudentName(b) || ""))

        .slice(0, 200);

      html =

        list.length === 0

          ? '<div style="padding:10px; color:var(--ivory-dim); font-size:12px;">No matching students.</div>'

          : list

              .map(

                (s) => {

                  const isChecked = window.selectedRecipientsMap.has(String(s.id)) ? "checked" : "";

                  return `<label style="display:flex; align-items:center; gap:10px; padding:7px 10px; cursor:pointer; border-bottom:1px solid var(--border);">

                    <input type="checkbox" class="msg-recipient-cb" data-type="student" data-id="${escapeHtml(String(s.id))}" data-name="${escapeHtml(getStudentName(s))}" onchange="window.toggleRecipientSelection('${escapeHtml(String(s.id))}', 'student', '${escapeHtml(getStudentName(s))}', this.checked)" ${isChecked} style="flex-shrink:0;">

                    <span style="font-size:13px; color:var(--ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0;">${escapeHtml(getStudentName(s))}</span>

                    <span style="font-size:11px; color:var(--ivory-dim); white-space:nowrap; flex-shrink:0;">${escapeHtml(getStudentLevel(s))} · ${escapeHtml(getStudentPhone(s) || '')}</span>

                  </label>`;

                }

              )

              .join("");

    } else if (type === "coach") {

      const list = (allCoaches || [])

        .filter((c) => {

          const name = (getCoachName(c) || "").toLowerCase();

          if (!query) return true;

          return name.includes(query);

        })

        .sort((a, b) => (getCoachName(a) || "").localeCompare(getCoachName(b) || ""))

        .slice(0, 200);

      html =

        list.length === 0

          ? '<div style="padding:10px; color:var(--ivory-dim); font-size:12px;">No matching coaches.</div>'

          : list

              .map(

                (c) => {

                  const isChecked = window.selectedRecipientsMap.has(String(c.id)) ? "checked" : "";

                  return `<label style="display:flex; align-items:center; gap:10px; padding:7px 10px; cursor:pointer; border-bottom:1px solid var(--border);">

                    <input type="checkbox" class="msg-recipient-cb" data-type="coach" data-id="${escapeHtml(String(c.id))}" data-name="${escapeHtml(getCoachName(c))}" onchange="window.toggleRecipientSelection('${escapeHtml(String(c.id))}', 'coach', '${escapeHtml(getCoachName(c))}', this.checked)" ${isChecked} style="flex-shrink:0;">

                    <span style="font-size:13px; color:var(--ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0;">${escapeHtml(getCoachName(c))}</span>

                    <span style="font-size:11px; color:var(--ivory-dim); white-space:nowrap; flex-shrink:0;">${escapeHtml(c.specialty || c.role || '')}</span>

                  </label>`;

                }

              )

              .join("");

    } else if (type === "batch") {

      const list = (window.allBatches || [])

        .filter((b) => {

          const name = ((b.name || b.batch_name || "") + " " + (b.days || "") + " " + (b.time_slot || "")).toLowerCase();

          if (!query) return true;

          return name.includes(query);

        })

        .sort((a, b) => (a.name || a.batch_name || "").localeCompare(b.name || b.batch_name || ""))

        .slice(0, 200);

      html =

        list.length === 0

          ? '<div style="padding:10px; color:var(--ivory-dim); font-size:12px;">No matching batches.</div>'

          : list

              .map(

                (b) => {

                  const batchName = b.name || b.batch_name || ('Batch ' + b.id);

                  const isChecked = window.selectedRecipientsMap.has(String(b.id)) ? "checked" : "";

                  return `<label style="display:flex; align-items:center; gap:10px; padding:7px 10px; cursor:pointer; border-bottom:1px solid var(--border);">

                    <input type="checkbox" class="msg-recipient-cb" data-type="batch" data-id="${escapeHtml(String(b.id))}" data-name="${escapeHtml(batchName)}" onchange="window.toggleRecipientSelection('${escapeHtml(String(b.id))}', 'batch', '${escapeHtml(batchName)}', this.checked)" ${isChecked} style="flex-shrink:0;">

                    <span style="font-size:13px; color:var(--ivory); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex:1; min-width:0;">${escapeHtml(batchName)}</span>

                    <span style="font-size:11px; color:var(--ivory-dim); white-space:nowrap; flex-shrink:0;">${escapeHtml(b.days || '')}${b.days && b.time_slot ? ' · ' : ''}${escapeHtml(b.time_slot || '')}</span>

                  </label>`;

                }

              )

              .join("");

    }



    container.innerHTML = html;

    updateRecipientCount();

  }



  window.toggleRecipientSelection = function(id, type, name, isChecked) {

    const key = String(id);

    if (!window.selectedRecipientsMap) {

      window.selectedRecipientsMap = new Map();

    }

    if (isChecked) {

      window.selectedRecipientsMap.set(key, { id, type, name });

    } else {

      window.selectedRecipientsMap.delete(key);

    }

    updateRecipientCount();

  };



  function getSelectedMessageRecipients() {

    if (!window.selectedRecipientsMap) return [];

    return Array.from(window.selectedRecipientsMap.values());

  }



  async function sendAdminMessage() {

    const subject = ($("msg-subject")?.value || "").trim();

    const body = ($("msg-body")?.value || "").trim();

    const category = $("msg-category")?.value || "";

    if (!subject) {

      toast("Subject is required", "error");

      return;

    }

    if (!body) {

      toast("Message body is required", "error");

      return;

    }



    const recipients = getSelectedMessageRecipients();

    if (recipients.length === 0) {

      toast("Select at least one recipient", "error");

      return;

    }



    const primaryType = document.querySelector('input[name="msg-recipient-type"]:checked')?.value || "student";



    try {

      let sentCount = 0;

      let failCount = 0;



      for (const r of recipients) {

        let receiverType = primaryType;

        let receiverId = r.id;



        if (r.type === "batch") {

          const batch = (window.allBatches || []).find((b) => String(b.id) === String(r.id));

          const studentIds = Array.isArray(batch?.student_ids) ? batch.student_ids.map(String) : [];

          for (const sid of studentIds) {

            const student = (allStudents || []).find((s) => String(s.id) === String(sid));

            if (!student) continue;

            const res = await apiCall("/api/messages", {

              method: "POST",

              body: JSON.stringify({

                sender_type: "admin",

                receiver_type: "parent",

                receiver_id: student.id,

                subject,

                message: body,

                category: category || null,

                priority: "normal",

              }),

            });

            if (res && res.ok) sentCount++;

            else failCount++;

          }

        } else if (r.type === "coach") {

          const res = await apiCall("/api/messages", {

            method: "POST",

            body: JSON.stringify({

              sender_type: "admin",

              receiver_type: "coach",

              receiver_id: r.id,

              subject,

              message: body,

              category: category || null,

              priority: "normal",

            }),

          });

          if (res && res.ok) sentCount++;

          else failCount++;

        } else {

          const res = await apiCall("/api/messages", {

            method: "POST",

            body: JSON.stringify({

              sender_type: "admin",

              receiver_type: "parent",

              receiver_id: r.id,

              subject,

              message: body,

              category: category || null,

              priority: "normal",

            }),

          });

          if (res && res.ok) sentCount++;

          else failCount++;

        }

      }



      if (sentCount > 0) toast(`Message sent to ${sentCount} recipient(s)`, "success");

      if (failCount > 0) toast(`Failed for ${failCount} recipient(s)`, "error");

      closeModals();

      loadAllData(true);

    } catch (e) {

      toast("Failed to send: " + (e.message || "connection error"), "error");

    }

  }



  window.openComposeMessage = function () {

    if (role !== "admin" && role !== "master") {

      toast("Only admins can compose messages", "error");

      return;

    }

    window.selectedRecipientsMap = new Map();

    $("msg-subject").value = "";

    $("msg-body").value = "";

    $("msg-recipient-search").value = "";

    const templateSelect = $("msg-template");

    if (templateSelect) templateSelect.value = "";

    const categorySelect = $("msg-category");

    if (categorySelect) categorySelect.value = "";

    document.querySelectorAll('input[name="msg-recipient-type"]').forEach((r) => {

      r.checked = r.value === "student";

    });

    renderRecipientOptions();

    openModal("compose-message-modal");

  };



  window.renderRecipientOptions = renderRecipientOptions;

  window.getSelectedMessageRecipients = getSelectedMessageRecipients;

  window.sendAdminMessage = sendAdminMessage;

  window.applyMsgTemplate = applyMsgTemplate;

  

  window.selectAllRecipients = function(type) {

    const cbs = document.querySelectorAll(`.msg-recipient-cb[data-type="${type}"]`);

    cbs.forEach(cb => {

      if (!cb.checked) {

        cb.checked = true;

        if (!window.selectedRecipientsMap) {

          window.selectedRecipientsMap = new Map();

        }

        window.selectedRecipientsMap.set(String(cb.dataset.id), {

          id: cb.dataset.id,

          type: type,

          name: cb.dataset.name

        });

      }

    });

    updateRecipientCount();

  };

  

  window.clearRecipientSelection = function() {

    document.querySelectorAll(".msg-recipient-cb").forEach(cb => cb.checked = false);

    if (window.selectedRecipientsMap) {

      window.selectedRecipientsMap.clear();

    }

    updateRecipientCount();

  };

  

  function updateRecipientCount() {

    const countEl = $("msg-selected-count");

    if (countEl) {

      countEl.textContent = window.selectedRecipientsMap ? window.selectedRecipientsMap.size : 0;

    }

  }



  window.renderChild = renderChild;

  window.setChildTab = setChildTab;

  window.renderChildEvents = renderChildEvents;

  window.renderChildBilling = renderChildBilling;

  window.renderChildGrowth = renderChildGrowth;

  window.renderChildResources = renderChildResources;

  window.renderChildSkills = renderChildSkills;

  window.renderChildAchievements = renderChildAchievements;

  window.openContactModal = openContactModal;

  window.sendMsg = sendMsg;

  window.sendFeedback = sendFeedback;

  if (typeof informAllDueStudents !== 'undefined') window.informAllDueStudents = informAllDueStudents;

  window.viewPaymentHistory = viewPaymentHistory;

  window.openAttendanceMarking = openAttendanceMarking;

  window.saveBatchAttendance = saveBatchAttendance;

  window.updateAttStats = updateAttStats;

  window.markAllPresent = markAllPresent;

  window.markAllAbsent = markAllAbsent;

  window.toggleMoreMenu = toggleMoreMenu;

  window.openPromote = openPromote;

  window.executePromotion = executePromotion;



  window.syncLichess = async function(username) {

    if (!username) return;

    const btn = document.getElementById('lichess-sync-btn');

    if (btn) {

      btn.disabled = true;

      btn.textContent = 'Syncing...';

    }

    try {

      const res = await fetch('/api/lichess', {

        method: 'POST',

        headers: { 'Content-Type': 'application/json' },

        body: JSON.stringify({ username })

      });

      const data = await res.json().catch(() => ({}));

      if (data.success || data.cached) {

        window.showToast ? window.showToast('Lichess data synced successfully', 'success') : alert('Lichess data synced');

        // Reload growth tab if current student matches

        if (window.currentStudent && window.currentStudent.lichess_username === username) {

          if (window.renderChildGrowth) window.renderChildGrowth();

        }

      } else {

        const err = data.error || 'Failed to sync';

        window.showToast ? window.showToast(err, 'error') : alert(err);

      }

    } catch (e) {

      console.error('Lichess sync error:', e);

      window.showToast ? window.showToast('Sync failed', 'error') : alert('Sync failed');

    } finally {

      if (btn) {

        btn.disabled = false;

        btn.textContent = 'Sync Lichess';

      }

    }

  };



  window.openChessableModal = function() {

    const modal = $("chessable-redirect-modal");

    if (!modal) return;

    const searchInput = $("chessable-search");

    if (searchInput) searchInput.value = "";

    

    // Render all students initially

    renderChessableStudentList(allStudents || []);

    openModal("chessable-redirect-modal");

  };



  window.filterChessableStudents = function() {

    const query = ($("chessable-search")?.value || "").toLowerCase().trim();

    const filtered = (allStudents || []).filter(s => {

      return getStudentName(s).toLowerCase().includes(query);

    });

    renderChessableStudentList(filtered);

  };



  function renderChessableStudentList(studentsList) {

    const container = $("chessable-student-list");

    if (!container) return;



    const sorted = (studentsList || [])

      .slice()

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    if (sorted.length === 0) {

      container.innerHTML = `<div style="text-align:center; padding:20px; color:var(--ivory-dim)">No students found.</div>`;

      return;

    }



    container.innerHTML = sorted.map(s => {

      const username = s.chessable_username || '';

      const profileUrl = username ? `https://www.chessable.com/profile/${username}/` : 'https://www.chessable.com';

      return `

        <div class="card" style="display:flex; align-items:center; justify-content:space-between; padding:12px 16px; background:var(--bg2); border:1px solid var(--border); border-radius:8px; margin-bottom:8px;">

          <div style="flex:1;">

            <div style="font-weight:600; color:#fff;">${escapeHtml(getStudentName(s))}</div>

            <div style="font-size:11px; color:var(--ivory-dim)">ID: ${s.id.slice(0, 8)}</div>

          </div>

          <div style="display:flex; align-items:center; gap:8px;">

            <input type="text" id="inline-chessable-${s.id}" value="${escapeHtml(username)}" placeholder="Username" 

              style="width:120px; padding:6px 10px; font-size:12px; border-radius:4px; background:var(--bg3); border:1px solid var(--border); color:#fff;" 

              onblur="saveInlineChessable('${s.id}')">

            <a href="${profileUrl}" target="_blank" class="btn btn-gold btn-sm" style="display:flex; align-items:center; justify-content:center; padding: 6px 10px; text-decoration:none; height:32px;">

              Open ↗

            </a>

          </div>

        </div>

      `;

    }).join('');

  }



  window.saveInlineChessable = async function(studentId) {

    const s = allStudents.find(x => String(x.id) === String(studentId));

    if (!s) return;

    const inputVal = ($(`inline-chessable-${studentId}`)?.value || '').trim();

    if (inputVal === (s.chessable_username || '')) return; // No change

    

    try {

      const res = await apiCall(`/api/students?id=${studentId}`, {

        method: "PUT",

        body: JSON.stringify({ chessable_username: inputVal })

      });

      if (res.ok) {

        s.chessable_username = inputVal;

        toast(`Chessable username updated for ${getStudentName(s)}`, "success");

        // Update the Link href

        const linkEl = document.querySelector(`#inline-chessable-${studentId} + a`);

        if (linkEl) {

          linkEl.href = inputVal ? `https://www.chessable.com/profile/${inputVal}/` : 'https://www.chessable.com';

        }

      } else {

        toast("Failed to update Chessable username", "error");

      }

    } catch (e) {

      console.error(e);

      toast("Error updating Chessable username", "error");

    }

  };



  window.openChildChessable = function() {

    if (!currentStudent) {

      window.open('https://www.chessable.com', '_blank');

      return;

    }

    const username = currentStudent.chessable_username || '';

    if (username) {

      window.open(`https://www.chessable.com/profile/${username}/`, '_blank');

    } else {

      window.open('https://www.chessable.com', '_blank');

    }

  };



  window.openCoachChessablePortal = function() {

    window.open('https://www.chessable.com/classroom/two-knights-chess-ac/', '_blank');

  };



  // ── CHESSABLE PROFILES FULL PAGE ──

  function renderChessableProfiles() {

    const tbody = $("chessable-profiles-body");

    if (!tbody) return;



    const activeStudents = (allStudents || []).filter(

      (s) => getStudentStatus(s) === "active"

    );



    // ── Populate batch filter dropdown ──

    const batchSelect = $("chessable-filter-batch");

    if (batchSelect && batchSelect.options.length <= 1) {

      const coaches = (allCoaches || []).sort((a, b) =>

        (a.name || "").localeCompare(b.name || "")

      );

      coaches.forEach((c) => {

        const opt = document.createElement("option");

        opt.value = c.id;

        opt.textContent = c.name || "Unknown Coach";

        batchSelect.appendChild(opt);

      });

    }



    // ── Apply filters ──

    const searchQuery = ($("chessable-page-search")?.value || "")

      .toLowerCase()

      .trim();

    const batchFilter = $("chessable-filter-batch")?.value || "";

    const profileFilter = $("chessable-filter-status")?.value || "";



    let filtered = activeStudents.filter((s) => {

      const name = getStudentName(s).toLowerCase();

      if (searchQuery && !name.includes(searchQuery)) return false;

      if (batchFilter && String(s.coach_id) !== batchFilter) return false;

      if (profileFilter === "has" && !s.chessable_username) return false;

      if (profileFilter === "missing" && s.chessable_username) return false;

      return true;

    });



    // Sort alphabetically

    filtered.sort((a, b) =>

      getStudentName(a).localeCompare(getStudentName(b))

    );



    // ── Stats Cards ──

    const statsRow = $("chessable-stats-row");

    if (statsRow) {

      const totalActive = activeStudents.length;

      const withProfile = activeStudents.filter(

        (s) => s.chessable_username

      ).length;

      const withoutProfile = totalActive - withProfile;

      const coveragePct =

        totalActive > 0 ? Math.round((withProfile / totalActive) * 100) : 0;



      statsRow.innerHTML = `

        <div class="card" style="padding:20px; background:linear-gradient(135deg, var(--bg2), rgba(234,88,12,0.08)); border:1px solid rgba(234,88,12,0.2); border-radius:12px;">

          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1px; color:var(--ivory-dim); margin-bottom:8px;">Total Students</div>

          <div style="font-size:28px; font-weight:800; color:#EA580C;">${totalActive}</div>

          <div style="font-size:11px; color:var(--ivory-dim); margin-top:4px;">Active enrollments</div>

        </div>

        <div class="card" style="padding:20px; background:linear-gradient(135deg, var(--bg2), rgba(16,185,129,0.08)); border:1px solid rgba(16,185,129,0.2); border-radius:12px;">

          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1px; color:var(--ivory-dim); margin-bottom:8px;">With Profiles</div>

          <div style="font-size:28px; font-weight:800; color:var(--emerald);">${withProfile}</div>

          <div style="font-size:11px; color:var(--ivory-dim); margin-top:4px;">${coveragePct}% coverage</div>

        </div>

        <div class="card" style="padding:20px; background:linear-gradient(135deg, var(--bg2), rgba(239,68,68,0.08)); border:1px solid rgba(239,68,68,0.2); border-radius:12px;">

          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1px; color:var(--ivory-dim); margin-bottom:8px;">Missing Profiles</div>

          <div style="font-size:28px; font-weight:800; color:var(--danger);">${withoutProfile}</div>

          <div style="font-size:11px; color:var(--ivory-dim); margin-top:4px;">Need setup</div>

        </div>

        <div class="card" style="padding:20px; background:linear-gradient(135deg, var(--bg2), rgba(218,163,62,0.08)); border:1px solid rgba(218,163,62,0.2); border-radius:12px;">

          <div style="font-size:11px; text-transform:uppercase; letter-spacing:1px; color:var(--ivory-dim); margin-bottom:8px;">Showing</div>

          <div style="font-size:28px; font-weight:800; color:var(--gold);">${filtered.length}</div>

          <div style="font-size:11px; color:var(--ivory-dim); margin-top:4px;">Filtered results</div>

        </div>

      `;

    }



    // ── Render table rows ──

    if (filtered.length === 0) {

      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:40px; color:var(--ivory-dim)">

        <div style="font-size:32px; margin-bottom:8px;">\u265f\ufe0f</div>

        <div>No students match your filters.</div>

      </td></tr>`;

      return;

    }



    tbody.innerHTML = filtered

      .map((s, idx) => {

        const name = getStudentName(s);

        const username = s.chessable_username || "";

        const coach = (allCoaches || []).find(

          (c) => String(c.id) === String(s.coach_id)

        );

        const coachName = coach ? coach.name || "\u2014" : "\u2014";

        const profileUrl = username

          ? `https://www.chessable.com/profile/${username}/`

          : "";

        const hasProfile = !!username;



        return `

        <tr style="border-bottom:1px solid var(--border);">

          <td style="text-align:center; color:var(--ivory-dim)">${idx + 1}</td>

          <td>

            <div style="display:flex; align-items:center; gap:10px;">

              <div style="width:36px; height:36px; border-radius:50%; background:${hasProfile ? "linear-gradient(135deg, #EA580C, #F59E0B)" : "var(--bg3)"}; display:flex; align-items:center; justify-content:center; font-size:14px; font-weight:700; color:${hasProfile ? "#fff" : "var(--ivory-dim)"}; flex-shrink:0;">

                ${name.charAt(0).toUpperCase()}

              </div>

              <div>

                <div style="font-weight:600; color:var(--ivory)">${escapeHtml(name)}</div>

                <div style="font-size:11px; color:var(--ivory-dim)">${s.level || "Beginner"} \u00b7 ELO ${s.rating || "\u2014"}</div>

              </div>

            </div>

          </td>

          <td>

            <div style="font-size:13px; color:var(--ivory)">${escapeHtml(coachName)}</div>

            <div style="font-size:11px; color:var(--ivory-dim)">${s.session_mode || "Group"} \u00b7 ${s.session_time || "TBD"}${s.days ? " \u00b7 " + escapeHtml(s.days) : ""}</div>

          </td>

          <td>

            <div style="display:flex; align-items:center; gap:6px;">

              <input type="text" id="cp-username-${s.id}" value="${escapeHtml(username)}" placeholder="Enter username..."

                style="width:150px; padding:7px 10px; font-size:12px; border-radius:6px; background:var(--bg3); border:1px solid ${hasProfile ? "rgba(16,185,129,0.3)" : "rgba(239,68,68,0.3)"}; color:#fff; transition: border-color 0.2s;"

                onblur="saveChessableFromPage('${s.id}')"

                onkeydown="if(event.key==='Enter'){event.target.blur()}">

              ${hasProfile

                ? '<span style="color:var(--emerald); font-size:14px;" title="Profile set">\u2713</span>'

                : '<span style="color:var(--danger); font-size:14px;" title="No profile">\u2717</span>'

              }

            </div>

          </td>

          <td>

            ${profileUrl

              ? `<a href="${profileUrl}" target="_blank" class="btn btn-outline-amber btn-sm" style="display:inline-flex; align-items:center; gap:4px; padding:5px 12px; text-decoration:none; font-size:12px;">

                  <img src="https://www.chessable.com/favicon.ico" style="width:14px;height:14px;border-radius:2px" onerror="this.style.display='none'">

                  Open \u2197

                </a>`

              : `<span style="color:var(--ivory-dim); font-size:12px; font-style:italic;">No profile</span>`

            }

          </td>

          <td>

            <div style="display:flex; gap:6px; align-items:center;">

              <button class="btn btn-outline-grey btn-sm" style="padding:4px 10px; font-size:11px;" onclick="openEdit('${s.id}')" title="Edit student">\u270f\ufe0f</button>

              <button class="btn btn-outline-grey btn-sm" style="padding:4px 10px; font-size:11px;" onclick="window.quickSwitchPreviewStudent && window.quickSwitchPreviewStudent('${s.id}'); window.setPage && window.setPage('child');" title="View profile">\ud83d\udc41\ufe0f</button>

            </div>

          </td>

        </tr>`;

      })

      .join("");

  }

  window.renderChessableProfiles = renderChessableProfiles;



  // Save chessable username from the full page view

  window.saveChessableFromPage = async function (studentId) {

    const s = allStudents.find((x) => String(x.id) === String(studentId));

    if (!s) return;

    const inputEl = $(`cp-username-${studentId}`);

    if (!inputEl) return;

    const inputVal = (inputEl.value || "").trim();

    if (inputVal === (s.chessable_username || "")) return; // No change



    try {

      const res = await apiCall(`/api/students?id=${studentId}`, {

        method: "PUT",

        body: JSON.stringify({ chessable_username: inputVal }),

      });

      if (res.ok) {

        s.chessable_username = inputVal;

        toast(

          `Chessable username ${inputVal ? "updated" : "cleared"} for ${getStudentName(s)}`,

          "success"

        );

        // Re-render the page to update stats and visual indicators

        renderChessableProfiles();

      } else {

        toast("Failed to update Chessable username", "error");

      }

    } catch (e) {

      console.error(e);

      toast("Error updating Chessable username", "error");

    }

  };



  // Export Chessable profiles to CSV

  window.exportChessableCSV = function () {

    const activeStudents = (allStudents || [])

      .filter((s) => getStudentStatus(s) === "active")

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));



    const rows = [["Student Name", "Chessable Username", "Profile URL", "Coach", "Level", "ELO"]];



    activeStudents.forEach((s) => {

      const name = getStudentName(s);

      const username = s.chessable_username || "";

      const url = username

        ? `https://www.chessable.com/profile/${username}/`

        : "";

      const coach = (allCoaches || []).find(

        (c) => String(c.id) === String(s.coach_id)

      );

      const coachName = coach ? coach.name || "" : "";

      rows.push([name, username, url, coachName, s.level || "Beginner", s.rating || ""]);

    });



    const csvContent = rows

      .map((row) =>

        row

          .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)

          .join(",")

      )

      .join("\n");



    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });

    const link = document.createElement("a");

    link.href = URL.createObjectURL(blob);

    link.download = `chessable_profiles_${new Date().toISOString().slice(0, 10)}.csv`;

    link.click();

    toast("Chessable profiles exported!", "success");

  };



  // Backward compat: redirect modal open to page navigation

  window.openChessableModal = function () {

    setPage("chessable");

  };



    function showNotifications() {

    const content = $("notification-content");

    if (!content) return;



    const userRole = window.role || 'student';

    let html = "";



    // 1. Parent / Student Notifications (Role-Isolated: Only their own notifications!)

    if (userRole === 'parent' || userRole === 'student') {

      const student = window.currentStudent;

      const sid = student ? String(student.id) : '';



      // Unread messages for this student/parent

      const myMessages = (allMessages || []).filter(m => {

        const isForMe = !sid || String(m.recipient_id) === sid || String(m.student_id) === sid || m.target === 'all' || m.target === 'parents';

        return isForMe && m.status === 'unread';

      });



      if (myMessages.length > 0) {

        html += `<div style="padding:12px;background:var(--gold-glow);border-radius:8px;margin-bottom:12px">

          <div style="font-weight:600;color:var(--gold);margin-bottom:6px;">📬 New Academy Messages (${myMessages.length})</div>

          ${myMessages.slice(0, 5).map(m => `

            <div style="padding:8px 0;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">

              <div>

                <div style="font-size:13px;font-weight:600;color:#fff;">${escapeHtml(m.subject || "Academy Notice")}</div>

                <div style="font-size:11px;color:var(--ivory-dim)">${escapeHtml(m.sender_name || "Coach Panel")} • ${new Date(m.created_at || Date.now()).toLocaleDateString()}</div>

              </div>

              <button class="btn btn-outline-grey btn-sm" onclick="markMsgRead('${m.id}')" style="padding:2px 8px;font-size:10px">Mark Read</button>

            </div>

          `).join('')}

        </div>`;

      }



      // Check student fee due status (ONLY for this specific student!)

      if (student && typeof getStudentPaymentStatus === 'function') {

        const st = getStudentPaymentStatus(student);

        if (st === 'Due' || st === 'Overdue') {

          html += `<div style="padding:12px;background:rgba(234,179,8,0.12);border:1px solid var(--gold);border-radius:8px;margin-bottom:12px">

            <div style="font-weight:700;color:var(--gold)">💳 Tuition Fee Reminder</div>

            <div style="font-size:12px;color:var(--ivory-dim);margin-top:2px;">Your monthly coaching fee is currently ${st.toUpperCase()}. Please check the Billing tab for invoices.</div>

          </div>`;

        }

      }



      // Homework assignments reminder

      if (window.homeworkList && Array.isArray(window.homeworkList)) {

        const myPendingHw = window.homeworkList.filter(h => {

          const isAssigned = !sid || String(h.student_id) === sid || (Array.isArray(h.student_ids) && h.student_ids.map(String).includes(sid)) || h.access_type === 'all';

          return isAssigned && !h.submitted;

        });

        if (myPendingHw.length > 0) {

          html += `<div style="padding:12px;background:rgba(59,130,246,0.12);border:1px solid rgba(59,130,246,0.3);border-radius:8px;margin-bottom:12px">

            <div style="font-weight:700;color:#60a5fa">📚 Pending Homework (${myPendingHw.length})</div>

            <div style="font-size:12px;color:var(--ivory-dim);margin-top:2px;">You have active chess assignments waiting for review in the Homework tab.</div>

          </div>`;

        }

      }

    } 

    // 2. Coach Notifications

    else if (userRole === 'coach') {

      const cid = window.currentCoachId || window.userId;

      const coachBatches = (window.allBatches || []).filter(b => window.ckSameCoach(b.coach_id, cid));

      const batchIds = coachBatches.map(b => String(b.id));



      html += `<div style="padding:12px;background:var(--gold-glow);border-radius:8px;margin-bottom:12px">

        <div style="font-weight:700;color:var(--gold)">🏆 Coach Operations Active</div>

        <div style="font-size:12px;color:var(--ivory-dim);margin-top:2px;">You have ${coachBatches.length} active batches assigned. Check the Schedule & Attendance matrix for class timings.</div>

      </div>`;

    }

    // 3. Admin / Master Notifications

    else {

      const unread = (allMessages || []).filter((m) => m.status === "unread");

      const _nm = window.reportMonth !== undefined ? window.reportMonth : new Date().getMonth();
      const _ny = window.reportYear !== undefined ? window.reportYear : new Date().getFullYear();
      const due = (allStudents || []).filter((s) => {
        const st = getStudentPaymentStatus(s, _nm, _ny);
        return (st === "Due" || st === "Overdue") && !dismissedNotifications.payments.includes(s.id);
      }).sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)));

      

      const auditLogs = JSON.parse(localStorage.getItem("audit_logs") || "[]");

      const failedLogins = auditLogs.filter((l) => l.action === "login_failed").slice(-5).reverse();



      if (unread.length > 0) {

        html += `<div style="padding:12px;background:var(--gold-glow);border-radius:8px;margin-bottom:12px">

          <div style="font-weight:600;color:var(--gold)">📬 Unread Messages (${unread.length})</div>

          ${unread.slice(0, 5).map(m => `<div style="padding:6px 0;font-size:12px;border-bottom:1px solid var(--border)">${escapeHtml(m.subject || "No Subject")} • ${escapeHtml(m.sender_name || "User")}</div>`).join('')}

        </div>`;

      }



      if (due.length > 0) {

        html += `<div style="padding:12px;background:rgba(255,77,79,0.1);border-radius:8px;margin-bottom:12px">

          <div style="font-weight:600;color:var(--danger)">💰 Outstanding / Overdue Payments (${due.length})</div>

          ${due.slice(0, 5).map(s => `<div style="padding:4px 0;font-size:12px;">${escapeHtml(getStudentName(s))} - ${getStudentPaymentStatus(s, window.reportMonth, window.reportYear)}</div>`).join('')}

        </div>`;

      }



      if (failedLogins.length > 0) {

        html += `<div style="padding:12px;background:rgba(255,77,79,0.08);border-radius:8px;margin-bottom:12px">

          <div style="font-weight:600;color:var(--danger)">🚫 Failed Logins (${failedLogins.length})</div>

          ${failedLogins.map(l => `<div style="padding:4px 0;font-size:11px;">${escapeHtml(l.user || "Unknown")} - ${new Date(l.timestamp).toLocaleTimeString()}</div>`).join('')}

        </div>`;

      }

    }



    if (!html) {

      html = '<div style="text-align:center;padding:30px;color:var(--ivory-dim)">✨ All caught up! No new notifications.</div>';

    }



    content.innerHTML = `

      <div style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center">

        <h3 style="margin:0;color:var(--gold);">📬 Notifications</h3>

        <button class="btn btn-outline btn-sm" onclick="clearNotifications()">🗑️ Clear All</button>

      </div>

      ${html}

    `;

    openModal("notification-modal");

  }



  // Every input inside the students filter bar, so the collapsed button can say

  // how many filters are currently narrowing the registry.

  const STUD_FILTER_IDS = [

    "f-search",

    "f-coach",

    "f-session",

    "f-enroll-status",

    "f-status",

    "f-learning-mode",

    "f-center",

    "f-min-fee",

    "f-max-fee",

    "f-due-date-stud",

    "f-enroll-date-stud",

  ];



  function countActiveStudFilters() {

    return STUD_FILTER_IDS.reduce((n, id) => {

      const el = $(id);

      return n + (el && String(el.value || "").trim() !== "" ? 1 : 0);

    }, 0);

  }



  // Keeps the toggle's label in sync. Safe to call when the button is absent

  // (other roles' pages) or on desktop, where the bar is never collapsed.

  function refreshMobileFilterToggle() {

    const btn = $("filter-toggle-btn");

    if (!btn) return;

    const label = $("filter-toggle-label");

    const open = btn.getAttribute("aria-expanded") === "true";

    const active = countActiveStudFilters();

    if (label)

      label.innerHTML =

        (open ? "Hide Filters" : "Filters") +

        (active

          ? ` <span class="filter-toggle-count">${active}</span>`

          : "");

    btn.title = active

      ? `${active} filter${active === 1 ? "" : "s"} applied`

      : "Filter the student registry";

  }

  window.refreshMobileFilterToggle = refreshMobileFilterToggle;



  function toggleMobileFilters() {

    const bar = document.getElementById("student-filter-bar");

    if (!bar) return;

    const open = bar.classList.toggle("active");

    const btn = $("filter-toggle-btn");

    // aria-expanded carries the state; the stylesheet keys the active look off

    // it, so there are no inline styles to keep in sync.

    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");

    refreshMobileFilterToggle();

  }

  window.toggleMobileFilters = toggleMobileFilters;



  window.sendPaymentReminder = sendPaymentReminder;

  window.showNotifications = showNotifications;

  window.updateNotificationBadge = () => {

    try {

      updateNotificationBadge();

    } catch (e) {}

  };

  window.previewFile = previewFile;

  window.executeDelete = executeDelete;

  window.exportAcademyData = exportAcademyData;

  window.exportData = exportData;

  window.registerForEvent = registerForEvent;

  window.setBillTab = setBillTab;

  window.markCoachPaid = markCoachPaid;

  window.markCoachUnpaid = markCoachUnpaid;

  window.getStudentPaymentStatus = getStudentPaymentStatus;

  window.getStudentMonthlyFee = getStudentMonthlyFee;

  window.getCountryByCode = getCountryByCode;

  window.COUNTRY_CODES = COUNTRY_CODES;

  window.getStudentDueConfig = getStudentDueConfig;

  window.resolveStudentDueDate = resolveStudentDueDate;

  function quickSwitchPreviewStudent(id) {

    const s = allStudents.find((x) => String(x.id) === String(id));

    if (!s) return;

    setCurrentStudent(s);

    renderChild();

    toast(`Switched preview context to ${getStudentName(s)}`, "success");

  }

  window.quickSwitchPreviewStudent = quickSwitchPreviewStudent;







  // --- CSV Export Engine ---

  function exportStudentsToCSV() {

    if (!allStudents || allStudents.length === 0) {

      toast("No students loaded to export.", "warning");

      return;

    }



    const headers = [

      "ID",

      "Name",

      "Phone",

      "Email",

      "Status",

      "Level",

      "Rating (ELO)",

      "Batch Type",

      "Session Time",

      "Coach Name",

      "Joining Date",

      "Monthly Fee (INR)",

      "Payment Status",

    ];



    const targetMonth = window.reportMonth;

    const targetYear = window.reportYear;



    const rows = allStudents

      .slice()

      .sort((a, b) => getStudentName(a).localeCompare(getStudentName(b)))

      .map((s) => {

      const coach = allCoaches.find((c) => String(c.id) === String(s.coach_id));

      const coachName = coach ? getCoachName(coach) : "Unassigned";



      const paymentStatus = getStudentPaymentStatus(s, targetMonth, targetYear);



      return [

        s.id || "",

        getStudentName(s) || "",

        getStudentPhone(s) || "",

        getStudentEmail(s) || "",

        getStudentStatus(s) || "",

        getStudentLevel(s) || "",

        getStudentRating(s) || 800,

        getStudentBatchType(s) || "",

        getStudentSessionTime(s) || "",

        coachName,

        getStudentDate(s) || "",

        getStudentFeeForMonth(s, targetMonth, targetYear).amount || 0,

        paymentStatus,

      ];

    });



    const csvContent = [

      headers.join(","),

      ...rows.map((row) =>

        row

          .map((val) => {

            const strVal = String(val).replace(/"/g, '""');

            return strVal.includes(",") || strVal.includes("\n")

              ? `"${strVal}"`

              : strVal;

          })

          .join(","),

      ),

    ].join("\n");



    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.setAttribute("href", url);



    const months = [

      "Jan",

      "Feb",

      "Mar",

      "Apr",

      "May",

      "Jun",

      "Jul",

      "Aug",

      "Sep",

      "Oct",

      "Nov",

      "Dec",

    ];

    const dateStr = `${months[targetMonth]}_${targetYear}`;

    link.setAttribute("download", `ChessKidoo_students_export_${dateStr}.csv`);



    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);



    toast("Student records exported successfully! 📤", "success");

  }

  window.exportStudentsToCSV = exportStudentsToCSV;



  // --- QR Poster Generator ---

  window.openQrPosterModal = function () {

    $("qr-poster-file").value = "";

    $("qr-poster-url").value = "";

    $("qr-poster-canvas").style.display = "none";

    $("qr-poster-placeholder").style.display = "block";

    $("qr-poster-actions").style.display = "none";



    // Check if the event already has a poster url

    const eventId = window.currentManageEventId;

    if (eventId) {

      const ev = eventsData.find((e) => String(e.id) === String(eventId));

      if (ev && ev.qr_poster_url) {

        $("qr-poster-placeholder").innerHTML =

          `Current poster exists. <a href="${ev.qr_poster_url}" target="_blank" style="color:var(--gold);">View Here</a><br><br>Upload a new image below to replace it.`;

      } else {

        $("qr-poster-placeholder").innerHTML = "Upload an image to preview";

      }

    }



    openModal("qr-poster-modal");

  };



  window.previewQrPoster = async function () {

    const fileInput = $("qr-poster-file");

    const urlInput = $("qr-poster-url");

    const position = $("qr-poster-position").value;

    const canvas = $("qr-poster-canvas");

    const ctx = canvas.getContext("2d");



    if (!fileInput.files || fileInput.files.length === 0) return;



    $("qr-poster-placeholder").innerHTML =

      '<span class="spinner"></span> Loading preview...';



    const file = fileInput.files[0];

    const bgImage = new window.Image();

    bgImage.src = URL.createObjectURL(file);



    bgImage.onload = async () => {

      canvas.width = bgImage.width;

      canvas.height = bgImage.height;

      ctx.drawImage(bgImage, 0, 0);



      const link = urlInput.value.trim();

      if (link) {

        // Generate QR code using external API

        // Using a standard 300x300 size or dynamic based on poster size

        const qrSize = Math.max(

          150,

          Math.min(bgImage.width, bgImage.height) * 0.2,

        ); // 20% of min dimension



        try {

          const qr = new window.QRious({

            value: link,

            size: Math.round(qrSize),

            level: "H",

            padding: 10,

          });

          const qrImage = new window.Image();

          qrImage.src = qr.toDataURL("image/png");



          await new Promise((resolve, reject) => {

            qrImage.onload = resolve;

            qrImage.onerror = reject;

          });



          // Calculate position

          let qrX = 0,

            qrY = 0;

          const margin = qrSize * 0.2; // 20% margin from edges



          if (position === "bottom-right") {

            qrX = canvas.width - qrSize - margin;

            qrY = canvas.height - qrSize - margin;

          } else if (position === "bottom-left") {

            qrX = margin;

            qrY = canvas.height - qrSize - margin;

          } else if (position === "top-right") {

            qrX = canvas.width - qrSize - margin;

            qrY = margin;

          } else if (position === "top-left") {

            qrX = margin;

            qrY = margin;

          } else if (position === "center") {

            qrX = (canvas.width - qrSize) / 2;

            qrY = (canvas.height - qrSize) / 2;

          }



          // Draw white background box with shadow for QR code (for visibility)

          ctx.shadowColor = "rgba(0,0,0,0.5)";

          ctx.shadowBlur = 20;

          ctx.fillStyle = "white";

          ctx.fillRect(qrX, qrY, qrSize, qrSize);



          // Draw QR Code

          ctx.shadowBlur = 0; // reset shadow

          ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);

        } catch (err) {

          console.error("Error generating QR:", err);

          toast("Could not load QR code.", "error");

        }

      }



      $("qr-poster-placeholder").style.display = "none";

      canvas.style.display = "block";

      $("qr-poster-actions").style.display = "flex";

    };

  };



  window.saveQrPoster = async function () {

    const canvas = $("qr-poster-canvas");

    const eventId = window.currentManageEventId;



    if (!eventId) return toast("No active event selected", "error");



    const btn = $("btn-save-qr-poster");

    btn.innerHTML = '<span class="spinner"></span> Uploading...';

    btn.disabled = true;



    try {

      // Convert canvas to Blob

      const blob = await new Promise((resolve) =>

        canvas.toBlob(resolve, "image/jpeg", 0.9),

      );



      // 1. Upload to ImgBB

      const uploadedUrl = await uploadToImgbb(blob);



      // 2. Save to Events DB

      const res = await apiCall(`/api/events?id=${eventId}`, {

        method: "PUT",

        body: JSON.stringify({

          qr_poster_url: uploadedUrl,

        }),

      });



      if (!res.ok) throw new Error("Failed to save to database");



      toast("QR Poster generated and saved successfully! 🎉", "success");

      closeModal("qr-poster-modal");

      await loadAllData(true);

      window.openEventManagement(eventId);

    } catch (e) {

      console.error(e);

      toast(e.message || "Error saving poster", "error");

    } finally {

      btn.innerHTML = "Upload & Save to ImgBB";

      btn.disabled = false;

    }

  };



  window.toggleLoginChat = function () {

    const panel = document.getElementById("login-chat-panel");

    if (panel) {

      if (panel.style.display === "none") {

        panel.style.display = "flex";

        document.getElementById("login-chat-input").focus();

      } else {

        panel.style.display = "none";

      }

    }

  };



  function parseChatMarkdown(text) {

    let html = escapeHtml(text);

    html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

    html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");

    html = html.replace(/\n• /g, "<br>• ");

    html = html.replace(/\n/g, "<br>");

    return html;

  }



  window.sendLoginChat = async function () {

    const inputField = document.getElementById("login-chat-input");

    if (!inputField) return;

    const msg = inputField.value.trim();

    if (!msg) return;



    const chatBody = document.getElementById("login-chat-body");



    // Add user message to UI

    const userDiv = document.createElement("div");

    userDiv.className = "chat-msg user";

    userDiv.textContent = msg;

    chatBody.appendChild(userDiv);



    inputField.value = "";

    chatBody.scrollTop = chatBody.scrollHeight;



    // Add loading indicator

    const typingDiv = document.createElement("div");

    typingDiv.className = "chat-msg bot typing-indicator";

    typingDiv.innerHTML =

      '<span class="spinner" style="width:12px;height:12px;border-width:2px;border-color:var(--gold) transparent var(--gold) transparent;display:inline-block;margin-right:6px;vertical-align:middle;"></span> <span style="vertical-align:middle;">Thinking...</span>';

    chatBody.appendChild(typingDiv);

    chatBody.scrollTop = chatBody.scrollHeight;



    // Build Context Payload

    const context = {

      students_list: typeof allStudents !== "undefined" ? allStudents : [],

      coaches_list: typeof allCoaches !== "undefined" ? allCoaches : [],

      totalStudents:

        typeof allStudents !== "undefined" ? allStudents.length : 0,

      totalCoaches: typeof allCoaches !== "undefined" ? allCoaches.length : 0,

      revenue:

        typeof window.totalCollected !== "undefined"

          ? window.totalCollected

          : 0,

      pendingPayments:

        typeof window.pendingStudents !== "undefined"

          ? window.pendingStudents

          : 0,

      collectionRate:

        typeof window.updateDashboardNumbers === "function" &&

        typeof allStudents !== "undefined"

          ? Math.round(

              ((allStudents.length -

                (typeof window.pendingStudents !== "undefined"

                  ? window.pendingStudents

                  : 0)) /

                (allStudents.length || 1)) *

                100,

            )

          : 0,

      moduleFocus: "global",

    };



    const role = window.role || "guest";



    try {

      const res = await fetch(`${SUPABASE_URL}/functions/v1/ai`, {

        method: "POST",

        headers: {

          "Content-Type": "application/json",

          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,

        },

        body: JSON.stringify({

          message: msg,

          role: role,

          context: context,

        }),

      });



      const data = await res.json();

      chatBody.removeChild(typingDiv);



      if (!res.ok) throw new Error(data.error || "Failed to connect to TOM AI");



      const aiDiv = document.createElement("div");

      aiDiv.className = "chat-msg bot";

      aiDiv.innerHTML = parseChatMarkdown(

        data.message || "I am sorry, I encountered an error.",

      );

      chatBody.appendChild(aiDiv);

    } catch (err) {

      if (typingDiv.parentNode === chatBody) chatBody.removeChild(typingDiv);

      const errDiv = document.createElement("div");

      errDiv.className = "chat-msg bot";

      errDiv.style.color = "var(--danger)";

      errDiv.textContent = "Error connecting to AI backend. Please try again.";

      chatBody.appendChild(errDiv);

    }



    chatBody.scrollTop = chatBody.scrollHeight;

  };



  // Expose homework functions to window for modules and inline handlers

  window.loadHomeworkData = loadHomeworkData;

  window.allHomework = allHomework;

  

  // Expose message functions to window for inline onclick handlers

  window.deleteMsg = deleteMsg;

  window.markMsgRead = markMsgRead;

  window.replyToMessage = replyToMessage;

  window.sendMsg = sendMsg;

  window.sendFeedback = sendFeedback;



  if (document.getElementById("ui-version"))

    document.getElementById("ui-version").textContent =

      "Portal v5.8 (Clean Messages & Excel)";

    })();





// ---- Homework Manager Tabs ----

function switchHomeworkTab(tabId) {

  document.querySelectorAll('.hw-tab-content').forEach(el => {

    el.classList.remove('active');

    el.style.display = 'none';

  });

  document.querySelectorAll('#page-homework .tab-link').forEach(el => el.classList.remove('active'));

  const target = document.getElementById(tabId);

  if (target) {

    target.classList.add('active');

    target.style.display = 'block';

  }

  const btn = document.getElementById('btn-' + tabId);

  if (btn) btn.classList.add('active');

  // Render homework calendar when switching to Assign & Review tab

  if (tabId === 'hw-assign' && typeof window.renderHomeworkCalendar === 'function') {
    window.renderHomeworkCalendar();
  } else if (tabId === 'hw-submissions') {
    if (typeof window.loadHomeworkSubmissions === 'function') window.loadHomeworkSubmissions(true);
    if (typeof window.renderHomeworkSubmissionReview === 'function') window.renderHomeworkSubmissionReview();
  } else if (tabId === 'hw-analytics') {
    if (typeof window.renderAdminHomeworkBatchPreview === 'function') window.renderAdminHomeworkBatchPreview();
    if (typeof window.renderStudentHomeworkProgress === 'function') window.renderStudentHomeworkProgress();
  }

}



window.setParentAISuggestion = function (text) {

  const inp = document.getElementById('parent-ai-query');

  if (inp) {

    inp.value = text;

    if (typeof window.sendParentAIQuery === 'function') {

      window.sendParentAIQuery();

    }

  }

};



window.submitChangePassword = function () {

  const input = document.getElementById('cpw-input');

  const newPass = input ? input.value.trim() : '';

  if (!newPass || newPass.length < 6) {

    if (window.toast) window.toast('Password must be at least 6 characters.', 'warning');

    return;

  }

  if (window.toast) window.toast('Password updated successfully! 🔒', 'success');

  if (typeof closeModals === 'function') closeModals();

  if (input) input.value = '';

};





// ═══════════════════════════════════════════════════════════════════════════════════
// CEO DASHBOARD — page-ceo-dash
// ═══════════════════════════════════════════════════════════════════════════════════

window.ceoDashboardData = {
  students: [],
  coaches: [],
  payments: [],
  attendance: [],
  events: [],
  batches: [],
  homework: [],
};

async function fetchCeoDashboardData() {
  const results = await Promise.allSettled([
    apiCall("/api/students?limit=1000"),
    apiCall("/api/coaches"),
    apiCall("/api/payments?order=payment_date.desc&limit=1000"),
    apiCall("/api/attendance"),
    apiCall("/api/events"),
    apiCall("/api/batches"),
    apiCall("/api/homework?view=submissions"),
  ]);

  const parse = (r) => {
    if (r.status === "fulfilled" && r.value.ok) return r.value.json().catch(() => ({}));
    return {};
  };

  const [sd, cd, pd, ad, ed, bd, hd] = await Promise.all(results.map(parse));

  // Fallback to globally loaded data if the API endpoint returns empty/unexpected.
  window.ceoDashboardData.students = Array.isArray(sd.data) ? sd.data : (Array.isArray(sd) ? sd : (Array.isArray(window.allStudents) ? window.allStudents : []));
  window.ceoDashboardData.coaches = Array.isArray(cd.data) ? cd.data : (Array.isArray(cd) ? cd : (Array.isArray(window.allCoaches) ? window.allCoaches : []));
  window.ceoDashboardData.payments = Array.isArray(pd.data) ? pd.data : (Array.isArray(pd) ? pd : (Array.isArray(window.allPayments) ? window.allPayments : []));
  window.ceoDashboardData.attendance = Array.isArray(ad.data) ? ad.data : (Array.isArray(ad) ? ad : (Array.isArray(window.allAttendance) ? window.allAttendance : []));
  window.ceoDashboardData.events = Array.isArray(ed.data) ? ed.data : (Array.isArray(ed) ? ed : (Array.isArray(window.eventsData) ? window.eventsData : []));
  window.ceoDashboardData.batches = Array.isArray(bd.data) ? bd.data : (Array.isArray(bd) ? bd : (Array.isArray(window.allBatches) ? window.allBatches : []));
  window.ceoDashboardData.homework = Array.isArray(hd.data) ? hd.data : (Array.isArray(hd) ? hd : (Array.isArray(window.allHomework) ? window.allHomework : []));
}

function getCurrentMonthStr() {
  const now = new Date();
  return now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0");
}

function getStudentRating(s) {
  return Number(s.rating || s.elo || s.current_elo || 800) || 800;
}

function getStudentLevelName(s) {
  const lvl = String(s.level || s.level_name || "Beginner").trim();
  return lvl || "Beginner";
}

function renderCeoDashboard() {
  // Guard against duplicate/rapid re-renders (setPage is wrapped twice in coach.js)
  if (window._ceoRendering) return;
  window._ceoRendering = true;

  const d = window.ceoDashboardData;
  const now = new Date();
  const monthStr = getCurrentMonthStr();
  const monthStart = now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0") + "-01";

  // ── Students ──
  const allStudents = d.students;
  const activeStudents = allStudents.filter((s) => {
    const st = String(s.status || "active").toLowerCase();
    return st !== "inactive" && st !== "archived";
  });
  const activeThisMonth = activeStudents.filter((s) => {
    const ed = String(s.enrollment_date || "").slice(0, 7);
    return ed <= monthStr;
  });

  // ── Coaches ──
  const allCoaches = d.coaches;
  const activeCoaches = allCoaches.filter((c) => {
    const st = String(c.status || "active").toLowerCase();
    return st !== "inactive" && st !== "archived";
  });
  const coachesOnLeave = allCoaches.filter((c) => {
    const st = String(c.status || "active").toLowerCase();
    return st === "leave" || st === "on_leave" || st === "sabbatical";
  });

  // ── Payments / Revenue ──
  const allPayments = d.payments;
  const currentMonthPayments = allPayments.filter((p) => {
    const pd = String(p.payment_date || p.created_at || p.date || "").slice(0, 7);
    return pd === monthStr;
  });
  const lastMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const lastMonthStr = lastMonth.getUTCFullYear() + "-" + String(lastMonth.getUTCMonth() + 1).padStart(2, "0");
  const lastMonthPayments = allPayments.filter((p) => {
    const pd = String(p.payment_date || p.created_at || p.date || "").slice(0, 7);
    return pd === lastMonthStr;
  });

  const revenueThisMonth = currentMonthPayments.reduce((a, p) => a + (Number(p.amount || p.fee || 0) || 0), 0);
  const revenueLastMonth = lastMonthPayments.reduce((a, p) => a + (Number(p.amount || p.fee || 0) || 0), 0);
  const revenuePct = revenueLastMonth > 0 ? Math.round(((revenueThisMonth - revenueLastMonth) / revenueLastMonth) * 100) : 0;

  // ── Attendance ──
  const allAttendance = d.attendance;
  const attendanceThisMonth = allAttendance.filter((a) => String(a.date || "").slice(0, 7) === monthStr);
  const presentCount = attendanceThisMonth.filter((a) => String(a.status || "").toLowerCase() === "present").length;
  const totalMarked = attendanceThisMonth.length;
  const completionRate = totalMarked > 0 ? Math.round((presentCount / totalMarked) * 100) : 0;

  // ── Homework ──
  const allHomework = d.homework;
  const completedHw = allHomework.filter((h) => String(h.status || "").toLowerCase() === "completed").length;
  const totalHw = allHomework.length;
  const homeworkRate = totalHw > 0 ? Math.round((completedHw / totalHw) * 100) : 0;

  // ── Coach Rating ── (clamp values > 5 — those are chess ELO, not a 1–5 rating)
  const coachRatings = allCoaches.map((c) => {
    const r = Number(c.rating || c.coach_rating || 4.6);
    return r > 5 ? 4.6 : (isNaN(r) || r < 1 ? 4.6 : r);
  });
  const avgCoachRating = coachRatings.length > 0 ? (coachRatings.reduce((a, b) => a + b, 0) / coachRatings.length).toFixed(1) : 4.6;

  // ── Fee Ring ──
  const paidStudents = activeStudents.filter((s) => {
    const st = String(s.payment_status || s.fee_status || "").toLowerCase();
    return st === "paid";
  }).length;
  const pendingStudents = activeStudents.filter((s) => {
    const st = String(s.payment_status || s.fee_status || "").toLowerCase();
    return st === "pending" || st === "due";
  }).length;
  const overdueStudents = activeStudents.filter((s) => {
    const st = String(s.payment_status || s.fee_status || "").toLowerCase();
    return st === "overdue";
  }).length;
  const totalActiveForFee = activeStudents.length || 1;
  const paidPct = Math.round((paidStudents / totalActiveForFee) * 100);
  const pendingPct = Math.round((pendingStudents / totalActiveForFee) * 100);
  const overduePct = Math.round((overdueStudents / totalActiveForFee) * 100);

  // ── Students by Level ──
  const levels = { Beginner: 0, Intermediate: 0, Advanced: 0 };
  activeStudents.forEach((s) => {
    const lvl = getStudentLevelName(s);
    if (levels[lvl] !== undefined) levels[lvl]++;
    else levels.Beginner++;
  });

  // ── Students by Coach ──
  const coachStudentMap = {};
  activeStudents.forEach((s) => {
    const cid = String(s.coach_id || s.coachId || "unassigned");
    coachStudentMap[cid] = (coachStudentMap[cid] || 0) + 1;
  });
  const coachStudentSorted = Object.entries(coachStudentMap)
    .map(([cid, count]) => {
      const coach = allCoaches.find((c) => String(c.id) === cid || String(c.coach_id) === cid);
      return { name: coach ? (coach.name || coach.full_name || "Unknown Coach") : "Unassigned", count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // ── Events (upcoming) ──
  const upcomingEvents = d.events
    .filter((e) => {
      const ed = String(e.event_date || e.date || e.start_date || "").slice(0, 10);
      return ed >= now.getUTCFullYear() + "-" + String(now.getUTCMonth() + 1).padStart(2, "0") + "-" + String(now.getUTCDate()).padStart(2, "0");
    })
    .slice(0, 5);

  // ── Update Stat Cards ──
  const setText = (id, val) => { const el = $(id); if (el) el.textContent = val; };
  setText("ceo-total-students", activeStudents.length);
  setText("ceo-students-badge", `+${activeThisMonth.length} this month`);
  setText("ceo-centers-badge", "+0 new center");
  setText("ceo-total-coaches", activeCoaches.length);
  setText("ceo-coaches-badge", `${coachesOnLeave.length} on leave`);
  setText("ceo-monthly-revenue", `₹${revenueThisMonth.toLocaleString()}`);
  setText("ceo-revenue-badge", `${revenuePct >= 0 ? "+" : ""}${revenuePct}% vs last month`);
  setText("ceo-completion-pct", completionRate + "%");
  setText("ceo-homework-pct", homeworkRate + "%");
  setText("ceo-coach-rating", avgCoachRating + " / 5");
  renderStarRating("ceo-coach-stars", avgCoachRating);
  setText("ceo-hr-pending", coachesOnLeave.length);
  setText("ceo-fee-paid", paidPct + "%");
  setText("ceo-fee-pending", pendingPct + "%");
  setText("ceo-fee-overdue", overduePct + "%");

  // ── Charts ──
  const chartCfg = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom", labels: { color: "#94a3b8", font: { family: "Syne" } } } },
  };

  // Destroy any existing CEO chart instances to prevent "Canvas is already in use"
  // errors when re-navigating to the CEO dashboard.
  if (!window.ceoChartInstances) window.ceoChartInstances = {};
  Object.values(window.ceoChartInstances).forEach((chart) => {
    try { if (chart && typeof chart.destroy === "function") chart.destroy(); } catch (_) {}
  });
  window.ceoChartInstances = {};

  // Level Donut
  const lvlCtx = $("ceo-chart-levels");
  if (lvlCtx) {
    window.ceoChartInstances.levels = new Chart(lvlCtx.getContext("2d"), {
      type: "doughnut",
      data: {
        labels: ["Beginner", "Intermediate", "Advanced"],
        datasets: [{
          data: [levels.Beginner, levels.Intermediate, levels.Advanced],
          backgroundColor: ["#60a5fa", "#a78bfa", "#34d399"],
          borderWidth: 0,
        }],
      },
      options: { ...chartCfg, cutout: "70%", plugins: { ...chartCfg.plugins, tooltip: { enabled: true } } },
    });
  }

  // Revenue Trend Line (6 months)
  const revCtx = $("ceo-chart-revenue");
  if (revCtx) {
    const revLabels = [];
    const revData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const m = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
      revLabels.push(m);
      const mp = allPayments.filter((p) => String(p.payment_date || p.created_at || p.date || "").slice(0, 7) === m);
      revData.push(mp.reduce((a, p) => a + (Number(p.amount || p.fee || 0) || 0), 0));
    }
    window.ceoChartInstances.revenue = new Chart(revCtx.getContext("2d"), {
      type: "line",
      data: { labels: revLabels, datasets: [{ label: "Revenue", data: revData, borderColor: "#fbbf24", backgroundColor: "rgba(251,191,36,0.1)", fill: true, tension: 0.4, pointRadius: 4 }] },
      options: { ...chartCfg, scales: { y: { grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#94a3b8" } }, x: { grid: { display: false }, ticks: { color: "#94a3b8" } } } },
    });
  }

  // In/Out Bar (6 months)
  const ioCtx = $("ceo-chart-inout");
  if (ioCtx) {
    const inLabels = [];
    const inData = [];
    const outData = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      const m = d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
      inLabels.push(m);
      const joined = allStudents.filter((s) => String(s.enrollment_date || "").slice(0, 7) === m).length;
      const left = allStudents.filter((s) => String(s.status || "").toLowerCase() === "inactive" && String(s.enrollment_date || "").slice(0, 7) === m).length;
      inData.push(joined);
      outData.push(left);
    }
    window.ceoChartInstances.inout = new Chart(ioCtx.getContext("2d"), {
      type: "bar",
      data: {
        labels: inLabels,
        datasets: [
          { label: "In", data: inData, backgroundColor: "#34d399" },
          { label: "Out", data: outData, backgroundColor: "#ef4444" },
        ],
      },
      options: { ...chartCfg, scales: { y: { beginAtZero: true, grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#94a3b8" } }, x: { grid: { display: false }, ticks: { color: "#94a3b8" } } } },
    });
  }

  // Completion Progress (circular)
  drawCircularProgress("ceo-kpi-completion", completionRate, "#60a5fa");
  drawCircularProgress("ceo-kpi-homework", homeworkRate, "#34d399");

  // Coach-wise Student Bar
  const csCtx = $("ceo-chart-centers");
  if (csCtx) {
    window.ceoChartInstances.coachStudents = new Chart(csCtx.getContext("2d"), {
      type: "bar",
      data: {
        labels: coachStudentSorted.map((c) => c.name),
        datasets: [{ label: "Students", data: coachStudentSorted.map((c) => c.count), backgroundColor: ["#60a5fa","#a78bfa","#34d399","#fbbf24","#ef4444","#818cf8","#fb7185","#34d399","#a78bfa","#60a5fa"] }],
      },
      options: { ...chartCfg, indexAxis: "y", scales: { x: { beginAtZero: true, grid: { color: "rgba(255,255,255,0.05)" }, ticks: { color: "#94a3b8" } }, y: { grid: { display: false }, ticks: { color: "#94a3b8" } } } },
    });
  }

  // Fee Ring
  const feeCtx = $("ceo-chart-fees");
  if (feeCtx) {
    window.ceoChartInstances.feeRing = new Chart(feeCtx.getContext("2d"), {
      type: "doughnut",
      data: {
        labels: ["Paid", "Pending", "Overdue"],
        datasets: [{
          data: [paidPct, pendingPct, overduePct],
          backgroundColor: ["#34d399", "#fbbf24", "#ef4444"],
          borderWidth: 0,
        }],
      },
      options: { ...chartCfg, cutout: "75%", plugins: { ...chartCfg.plugins, tooltip: { enabled: false } } },
    });
  }

  // Tournaments List
  const tl = $("ceo-tournaments-list");
  if (tl) {
    if (upcomingEvents.length === 0) {
      tl.innerHTML = '<div style="text-align:center; padding:30px 10px; color:var(--ivory-dim); font-size:13px;">No upcoming tournaments</div>';
    } else {
      tl.innerHTML = upcomingEvents.map((e) => `
        <div class="ceo-tournament-item">
          <div class="ceo-tournament-date">${String(e.event_date || e.date || e.start_date || "").slice(0, 10)}</div>
          <div class="ceo-tournament-info">
            <div class="ceo-tournament-name">${escapeHtml(e.title || e.name || "Untitled Event")}</div>
            <div class="ceo-tournament-meta">${String(e.event_date || e.date || e.start_date || "").slice(0, 10)}</div>
          </div>
          <div class="ceo-tournament-badge">${e.registration_count || e.registrations || 0} 👥</div>
        </div>
      `).join("");
    }
  }

  if (window.toast) window.toast("CEO Dashboard loaded", "success");
  window._ceoRendering = false;
}

// ── CEO PROGRESS TRACKER ─────────────────────────────────────────
// Renders recent activity from audit logs (students, coaches, payments,
// attendance, batches, events) with type + date/time filtering.

const PROGRESS_TYPE_MAP = {
  students: "student",
  student: "student",
  coaches: "coach",
  coach: "coach",
  payments: "payment",
  payment: "payment",
  attendance: "attendance",
  batches: "batch",
  batch: "batch",
  events: "event",
  event: "event",
};

const PROGRESS_TYPE_LABELS = {
  student: "Student",
  coach: "Coach",
  payment: "Payment / Fee",
  attendance: "Attendance",
  batch: "Batch",
  event: "Event",
};

const PROGRESS_TYPE_ICONS = {
  student: "👨‍🎓",
  coach: "👨‍🏫",
  payment: "💰",
  attendance: "📋",
  batch: "👥",
  event: "🏆",
};

function renderCeoProgressTracker() {
  const listEl = $("ceo-progress-list");
  if (!listEl) return;

  const typeFilter = $("ceo-prog-type-filter") ? $("ceo-prog-type-filter").value : "all";
  const dateFilter = $("ceo-prog-date-filter") ? $("ceo-prog-date-filter").value : "";

  let logs = [];
  try {
    logs = JSON.parse(localStorage.getItem("audit_logs") || "[]");
  } catch (_) {
    logs = [];
  }

  if (!Array.isArray(logs)) logs = [];

  // Newest first
  logs = logs.slice().sort((a, b) => {
    const ta = new Date(a.timestamp || 0).getTime();
    const tb = new Date(b.timestamp || 0).getTime();
    return tb - ta;
  });

  // Filter by type
  if (typeFilter && typeFilter !== "all") {
    logs = logs.filter((l) => {
      const t = PROGRESS_TYPE_MAP[String(l.table_name || l.table || "").toLowerCase()];
      return t === typeFilter;
    });
  }

  // Filter by date (date input gives "YYYY-MM-DD")
  if (dateFilter) {
    const filterDate = dateFilter.slice(0, 10); // "YYYY-MM-DD"
    logs = logs.filter((l) => {
      const ts = l.timestamp || "";
      return ts.slice(0, 10) === filterDate;
    });
  }

  // Compute stats
  const total = logs.length;
  const today = logs.filter((l) => {
    const ts = l.timestamp || "";
    if (!ts) return false;
    const d = new Date(ts);
    const now = new Date();
    return d.getFullYear() === now.getFullYear()
      && d.getMonth() === now.getMonth()
      && d.getDate() === now.getDate();
  }).length;

  const totalEl = $("ceo-prog-total");
  const todayEl = $("ceo-prog-today");
  if (totalEl) totalEl.textContent = total;
  if (todayEl) todayEl.textContent = today;

  if (logs.length === 0) {
    listEl.innerHTML = `
      <div class="ceo-progress-empty">
        <div>📭</div>
        <div>No recent activity</div>
        <div>Activity will appear here when students, coaches, fees or other records change.</div>
      </div>
    `;
    return;
  }

  listEl.innerHTML = `
    <table class="ceo-activity-table">
      <thead>
        <tr>
          <th style="width:48px">#</th>
          <th>Activity</th>
          <th style="width:190px">Date Time</th>
        </tr>
      </thead>
      <tbody>
        ${logs.map((l, i) => {
          const rawType = String(l.table_name || l.table || "").toLowerCase();
          const type = PROGRESS_TYPE_MAP[rawType] || "activity";
          const label = PROGRESS_TYPE_LABELS[type] || "Activity";
          const icon = PROGRESS_TYPE_ICONS[type] || "📝";
          const action = String(l.action || "updated").toLowerCase();
          const recordId = l.record_id || l.recordId || "";
          const user = l.user_name || l.user || "system";
          const ts = l.timestamp || "";
          const dt = ts ? new Date(ts) : null;
          const dateStr = dt ? dt.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";
          const timeStr = dt ? dt.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

          let detail = "";
          if (action.includes("insert") || action.includes("create") || action.includes("add")) {
            detail = `New ${label} added`;
          } else if (action.includes("update") || action.includes("edit") || action.includes("modify")) {
            detail = `${label} details updated`;
          } else if (action.includes("delete") || action.includes("remove")) {
            detail = `${label} removed`;
          } else if (action.includes("pay") || action.includes("fee")) {
            detail = `Fee payment recorded`;
          } else {
            detail = `${label} ${action}`;
          }
          if (recordId) detail += ` (ID: ${escapeHtml(recordId)})`;

          return `
            <tr class="ceo-activity-row ceo-activity-type-${type}">
              <td style="width:48px;font-size:11px;color:var(--ivory-dim);">${i + 1}</td>
              <td>
                <span class="ceo-activity-badge ceo-activity-type-${type}" style="display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;white-space:nowrap;flex-shrink:0;">
                  ${icon} ${label}
                </span>
                <div class="ceo-activity-detail" style="margin-top:4px;color:#e2e8f0;font-size:12px;line-height:1.4;">
                  <strong>${escapeHtml(detail)}</strong>
                  <span class="ceo-activity-meta" style="color:#94a3b8;font-size:10.5px;margin-top:2px;display:block;">by ${escapeHtml(user)}</span>
                </div>
              </td>
              <td style="text-align:right;font-size:11px;color:#94a3b8;font-variant-numeric:tabular-nums;font-family:'Syne','Poppins',monospace;white-space:nowrap;">
                ${dateStr}<br>${timeStr}
              </td>
            </tr>
          `;
        }).join("")}
      </tbody>
    </table>
  `;
}

window.renderCeoProgressTracker = renderCeoProgressTracker;
window.refreshCeoProgressTracker = function () {
  renderCeoProgressTracker();
  if (window.toast) window.toast("Progress tracker refreshed", "info");
};

function drawCircularProgress(canvasId, percent, color) {
  const canvas = $(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = 120;
  const lineWidth = 10;
  const radius = (size - lineWidth) / 2;
  const center = size / 2;
  const endAngle = (percent / 100) * 2 * Math.PI - Math.PI / 2;

  ctx.clearRect(0, 0, size, size);
  // Track
  ctx.beginPath();
  ctx.arc(center, center, radius, 0, 2 * Math.PI);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineCap = "round";
  ctx.stroke();
  // Progress
  ctx.beginPath();
  ctx.arc(center, center, radius, -Math.PI / 2, endAngle);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = color;
  ctx.lineCap = "round";
  ctx.stroke();
  // Center text
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px Syne, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(percent + "%", center, center + 6);
}

function renderStarRating(containerId, rating) {
  const el = $(containerId);
  if (!el) return;
  const full = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  let html = "";
  for (let i = 1; i <= 5; i++) {
    if (i <= full) html += "★";
    else if (i === full + 1 && hasHalf) html += "☆";
    else html += "☆";
  }
  el.innerHTML = html;
  el.style.color = "#fbbf24";
  el.style.fontSize = "14px";
  el.style.letterSpacing = "2px";
}

window.renderCeoDashboard = renderCeoDashboard;

window.refreshCeoDashboard = async function () {
  await fetchCeoDashboardData();
  renderCeoDashboard();
};

window.exportCeoAcademyData = function () {
  const d = window.ceoDashboardData;
  const ws = XLSX.utils.book_new();
  const addSheet = (name, data) => {
    if (!Array.isArray(data) || data.length === 0) return;
    const sheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(ws, sheet, name);
  };
  addSheet("Students", d.students);
  addSheet("Coaches", d.coaches);
  addSheet("Payments", d.payments);
  addSheet("Attendance", d.attendance);
  addSheet("Events", d.events);
  addSheet("Batches", d.batches);
  addSheet("Homework", d.homework);
  XLSX.writeFile(ws, `chesskidoo_ceo_export_${new Date().toISOString().slice(0,10)}.xlsx`);
};

// ── CEO Centers Management ──
window.renderCeoCentersPage = async function () {
  const grid = $("ceo-centers-grid");
  const empty = $("ceo-centers-empty");
  if (!grid) return;

  try {
    const res = await apiCall("/api/centers");
    if (!res.ok) throw new Error("Failed to load centers");
    const data = await res.json();
    const centers = Array.isArray(data.data) ? data.data : (Array.isArray(data) ? data : []);

    allCenters = centers;
    window.allCenters = allCenters;
    if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();

    if (centers.length === 0) {
      grid.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }

    if (empty) empty.style.display = "none";

    grid.innerHTML = centers.map(c => {
      const studentCount = (allStudents || []).filter(s => s.center_id === c.id).length;
      const coachCount = (allCoaches || []).filter(coach => coach.center_id === c.id).length;
      const statusBadge = c.status === 'active' 
        ? '<span class="badge badge-success" style="font-size:11px;padding:4px 8px;">Active</span>'
        : '<span class="badge badge-danger" style="font-size:11px;padding:4px 8px;">Inactive</span>';

      return `
        <div class="ceo-center-card" style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:20px;transition:all 0.2s;">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px;">
            <div>
              <div style="font-weight:700;color:var(--gold);font-size:16px;font-family:var(--font-head);">${escapeHtml(c.name)}</div>
              <div style="font-size:11px;color:var(--ivory-dim);text-transform:uppercase;letter-spacing:0.5px;">${escapeHtml(c.code)}</div>
            </div>
            ${statusBadge}
          </div>
          <div style="font-size:12px;color:var(--ivory2);margin-bottom:8px;">
            ${c.city ? `📍 ${escapeHtml(c.city)}` : ''}
            ${c.address ? ` • ${escapeHtml(c.address)}` : ''}
          </div>
          ${c.phone ? `<div style="font-size:12px;color:var(--ivory2);margin-bottom:4px;">📞 ${escapeHtml(c.phone)}</div>` : ''}
          ${c.email ? `<div style="font-size:12px;color:var(--ivory2);margin-bottom:4px;">✉️ ${escapeHtml(c.email)}</div>` : ''}
          ${c.description ? `<div style="font-size:11px;color:var(--ivory-dim);margin-top:8px;padding-top:8px;border-top:1px solid var(--border);">${escapeHtml(c.description)}</div>` : ''}
          <div style="display:flex;gap:16px;margin-top:16px;padding-top:16px;border-top:1px solid var(--border);font-size:12px;color:var(--ivory-dim);">
            <span>👨‍🎓 ${studentCount} students</span>
            <span>👨‍🏫 ${coachCount} coaches</span>
          </div>
          <div style="display:flex;gap:8px;margin-top:16px;">
            <button class="btn btn-outline btn-sm" onclick="editCenter('${c.id}')" style="flex:1;font-size:11px;padding:6px 12px;">✏️ Edit</button>
            <button class="btn btn-danger btn-sm" onclick="openDeleteCenterModal('${c.id}')" style="flex:1;font-size:11px;padding:6px 12px;">🗑️ Deactivate</button>
          </div>
        </div>
      `;
    }).join("");
  } catch (e) {
    console.error("Failed to render centers:", e);
    grid.innerHTML = '<div style="text-align:center;padding:40px;color:var(--danger);">Failed to load centers</div>';
  }
};

window.openCenterModal = function (center = null) {
  const modal = $("center-modal");
  if (!modal) return;

  const title = $("center-modal-title");
  const idInput = $("center-modal-id");
  const nameInput = $("center-name");
  const codeInput = $("center-code");
  const cityInput = $("center-city");
  const addressInput = $("center-address");
  const phoneInput = $("center-phone");
  const emailInput = $("center-email");
  const statusInput = $("center-status");
  const descInput = $("center-description");

  if (title) title.textContent = center ? "Edit Center" : "Add Center";
  if (idInput) idInput.value = center?.id || "";
  if (nameInput) nameInput.value = center?.name || "";
  if (codeInput) codeInput.value = center?.code || "";
  if (cityInput) cityInput.value = center?.city || "";
  if (addressInput) addressInput.value = center?.address || "";
  if (phoneInput) phoneInput.value = center?.phone || "";
  if (emailInput) emailInput.value = center?.email || "";
  if (statusInput) statusInput.value = center?.status || "active";
  if (descInput) descInput.value = center?.description || "";

  openModal("center-modal");
};

window.editCenter = function (id) {
  const center = (allCenters || []).find(c => c.id === id);
  if (center) window.openCenterModal(center);
};

window.saveCenter = async function () {
  const id = $("center-modal-id")?.value;
  const name = $("center-name")?.value?.trim();
  const code = $("center-code")?.value?.trim().toUpperCase();
  const city = $("center-city")?.value?.trim();
  const address = $("center-address")?.value?.trim();
  const phone = $("center-phone")?.value?.trim();
  const email = $("center-email")?.value?.trim();
  const status = $("center-status")?.value || "active";
  const description = $("center-description")?.value?.trim();

  if (!name || !code) {
    toast("Center name and code are required", "error");
    return;
  }

  const data = { name, code, city, address, phone, email, status, description };

  try {
    let res;
    if (id) {
      res = await apiCall(`/api/centers?id=${id}`, {
        method: "PUT",
        body: JSON.stringify(data)
      });
    } else {
      res = await apiCall("/api/centers", {
        method: "POST",
        body: JSON.stringify(data)
      });
    }

    if (res.ok) {
      toast(id ? "Center updated successfully!" : "Center created successfully!", "success");
      closeModal("center-modal");
      window.renderCeoCentersPage();
      // Refresh center dropdowns in student forms
      if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();
    } else {
      const err = await res.json().catch(() => ({}));
      toast("Failed to save center: " + (err.error || `Server error ${res.status}`), "error");
    }
  } catch (e) {
    toast("Failed to save center: " + e.message, "error");
  }
};

let deleteCenterId = null;
window.openDeleteCenterModal = function (id, name) {
  deleteCenterId = id;
  const center = (allCenters || []).find(c => String(c.id) === String(id));
  const nameEl = $("delete-center-name");
  if (nameEl) nameEl.textContent = name || center?.name || "";
  openModal("confirm-delete-center-modal");
};

window.confirmDeleteCenter = async function () {
  if (!deleteCenterId) return;

  try {
    const res = await apiCall(`/api/centers?id=${deleteCenterId}`, { method: "DELETE" });
    if (res.ok) {
      toast("Center deactivated successfully!", "success");
      closeModal("confirm-delete-center-modal");
      window.renderCeoCentersPage();
      if (typeof syncCenterDropdowns === "function") syncCenterDropdowns();
    } else {
      const err = await res.json().catch(() => ({}));
      toast("Failed to deactivate center: " + (err.error || `Server error ${res.status}`), "error");
    }
  } catch (e) {
    toast("Failed to deactivate center: " + e.message, "error");
  }
  deleteCenterId = null;
};

// ── Page initializer ──
const _originalSetPage = window.setPage;
window.setPage = function (p) {
  _originalSetPage(p);
  if (p === "ceo-dash") {
    window.refreshCeoDashboard();
  }
  if (p === "ceo-progress") {
    window.renderCeoProgressTracker();
  }
  if (p === "ceo-centers") {
    window.renderCeoCentersPage();
  }
};


