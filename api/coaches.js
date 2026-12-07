// api/coaches.js
// ChessKidoo Academy Coach Data Endpoint — Persistent Supabase DB backed

const corsHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-portal-student-id'
};

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "https://vseombfkrvpffnpgbsnk.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

// In-memory fallback cache
let coachesCache = [];

async function sbFetch(path, options = {}) {
  if (!supabaseKey) return null;
  const headers = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...options, headers });
    return res;
  } catch (e) {
    console.warn('[Coaches API] Supabase request note:', e.message);
    return null;
  }
}

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(request.url || '/', 'http://localhost');
  const id = url.searchParams.get('id');

  // --- GET ---
  if (request.method === 'GET') {
    if (id) {
      try {
        const sbRes = await sbFetch(`coaches?id=eq.${encodeURIComponent(id)}&select=*`);
        if (sbRes && sbRes.ok) {
          const list = await sbRes.json();
          if (Array.isArray(list) && list.length > 0) return jsonResponse(list[0]);
        }
      } catch (_) {}
      const c = coachesCache.find(x => String(x.id) === String(id));
      if (c) return jsonResponse(c);
      return jsonResponse({ error: 'Not found' }, 404);
    }

    try {
      const sbRes = await sbFetch('coaches?select=*&order=created_at.desc');
      if (sbRes && sbRes.ok) {
        const list = await sbRes.json();
        if (Array.isArray(list)) {
          coachesCache = list;
          return jsonResponse({ data: list, total: list.length });
        }
      }
    } catch (_) {}
    return jsonResponse({ data: coachesCache, total: coachesCache.length });
  }

  // --- POST ---
  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    const name = String(body.name || body.full_name || '').trim();
    if (!name) return jsonResponse({ error: 'Coach name is required' }, 400);

    const coachRecord = {
      id: body.id || `coach_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      name,
      full_name: body.full_name || name,
      email: body.email || null,
      phone: body.phone || null,
      salary: body.salary !== undefined ? Number(body.salary) : null,
      hourly_rate: body.hourly_rate !== undefined ? Number(body.hourly_rate) : null,
      payment_status: body.payment_status || 'Pending',
      coach_id: body.coach_id || null,
      status: body.status || 'active',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    try {
      const sbRes = await sbFetch('coaches', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(coachRecord)
      });
      if (sbRes && sbRes.ok) {
        const inserted = await sbRes.json();
        const rec = Array.isArray(inserted) ? inserted[0] : inserted;
        coachesCache.unshift(rec);
        return jsonResponse({ data: rec, success: true }, 201);
      }
    } catch (e) {
      console.warn('[Coaches API] Supabase insert note:', e.message);
    }

    coachesCache.unshift(coachRecord);
    return jsonResponse({ data: coachRecord, success: true }, 201);
  }

  // --- PUT / PATCH ---
  if (request.method === 'PUT' || request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    if (!id) return jsonResponse({ error: 'Coach ID is required' }, 400);

    const updates = {
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.full_name !== undefined ? { full_name: String(body.full_name).trim() } : {}),
      ...(body.email !== undefined ? { email: body.email || null } : {}),
      ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
      ...(body.salary !== undefined ? { salary: Number(body.salary) } : {}),
      ...(body.hourly_rate !== undefined ? { hourly_rate: Number(body.hourly_rate) } : {}),
      ...(body.payment_status !== undefined ? { payment_status: body.payment_status } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      updated_at: new Date().toISOString()
    };

    try {
      const sbRes = await sbFetch(`coaches?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(updates)
      });
      if (sbRes && sbRes.ok) {
        const updated = await sbRes.json();
        return jsonResponse({ data: Array.isArray(updated) ? updated[0] : updated, success: true });
      }
    } catch (_) {}

    const idx = coachesCache.findIndex(a => String(a.id) === String(id));
    if (idx >= 0) {
      coachesCache[idx] = { ...coachesCache[idx], ...updates };
      return jsonResponse({ data: coachesCache[idx], success: true });
    }
    return jsonResponse({ error: 'Coach not found' }, 404);
  }

  // --- DELETE ---
  if (request.method === 'DELETE') {
    if (!id) return jsonResponse({ error: 'Coach ID is required' }, 400);

    try {
      await sbFetch(`coaches?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (_) {}
    coachesCache = coachesCache.filter(c => String(c.id) !== String(id));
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
      if (Array.isArray(v)) v.forEach(val => headers.append(k, val));
      else if (v) headers.set(k, String(v));
    });

    const webReq = new Request(urlObj.toString(), {
      method,
      headers,
      body: (method !== 'GET' && method !== 'HEAD' && req.body) ? (typeof req.body === 'string' ? req.body : JSON.stringify(req.body)) : undefined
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
