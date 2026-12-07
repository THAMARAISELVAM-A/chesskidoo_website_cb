// api/expenditures.js
// ChessKidoo Academy Expenditure Endpoint — Persistent Supabase DB backed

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
let expendituresCache = [];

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
    console.warn('[Expenditures API] Supabase request note:', e.message);
    return null;
  }
}

async function handleRequest(request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(request.url || '/', 'http://localhost');
  const id = url.searchParams.get('id');
  const mode = url.searchParams.get('mode');
  const month = url.searchParams.get('month');
  const limit = url.searchParams.get('limit');

  // --- GET summary ---
  if (request.method === 'GET' && mode === 'summary' && month) {
    const [y, m] = month.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    const dateFrom = `${month}-01`;
    const dateTo = `${month}-${String(lastDay).padStart(2, '0')}`;
    try {
      const sbRes = await sbFetch(`expenditures?select=*&date=gte.${encodeURIComponent(dateFrom)}&date=lte.${encodeURIComponent(dateTo)}&order=date.desc`);
      if (sbRes && sbRes.ok) {
        const list = await sbRes.json();
        if (Array.isArray(list)) {
          const total_expense = list.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
          const category_totals = {};
          list.forEach((e) => {
            const cat = e.category || 'Other';
            category_totals[cat] = (category_totals[cat] || 0) + (Number(e.amount) || 0);
          });
          const total_income = 0;
          const profit_or_loss = total_income - total_expense;
          return jsonResponse({ total_expense, total_income, profit_or_loss, category_totals });
        }
      }
    } catch (_) {}
    const filtered = expendituresCache.filter((e) => {
      const d = String(e.date || '').slice(0, 7);
      return d === month;
    });
    const total_expense = filtered.reduce((acc, e) => acc + (Number(e.amount) || 0), 0);
    const category_totals = {};
    filtered.forEach((e) => {
      const cat = e.category || 'Other';
      category_totals[cat] = (category_totals[cat] || 0) + (Number(e.amount) || 0);
    });
    const total_income = 0;
    const profit_or_loss = total_income - total_expense;
    return jsonResponse({ total_expense, total_income, profit_or_loss, category_totals });
  }

  // --- GET list / single ---
  if (request.method === 'GET') {
    if (id) {
      try {
        const sbRes = await sbFetch(`expenditures?id=eq.${encodeURIComponent(id)}&select=*`);
        if (sbRes && sbRes.ok) {
          const list = await sbRes.json();
          if (Array.isArray(list) && list.length > 0) return jsonResponse(list[0]);
        }
      } catch (_) {}
      const e = expendituresCache.find(x => String(x.id) === String(id));
      if (e) return jsonResponse(e);
      return jsonResponse({ error: 'Not found' }, 404);
    }

    let query = 'expenditures?select=*&order=date.desc';
    if (limit) query += `&limit=${limit}`;

    try {
      const sbRes = await sbFetch(query);
      if (sbRes && sbRes.ok) {
        const list = await sbRes.json();
        if (Array.isArray(list)) {
          expendituresCache = list;
          return jsonResponse({ data: list, total: list.length });
        }
      }
    } catch (_) {}
    const list = limit ? expendituresCache.slice(0, Number(limit)) : expendituresCache;
    return jsonResponse({ data: list, total: expendituresCache.length });
  }

  // --- POST ---
  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    const date = body.date || new Date().toISOString().slice(0, 10);
    const category = String(body.category || 'Other').trim();
    const description = String(body.description || '').trim();
    const amount = Number(body.amount || 0);
    const payment_mode = body.payment_mode || 'Online';
    const bill_url = body.bill_url || null;

    if (!description || description.length < 2) return jsonResponse({ error: 'Description is required (min 2 chars)' }, 400);
    if (isNaN(amount) || amount <= 0) return jsonResponse({ error: 'Enter a valid amount > 0' }, 400);

    const expenseRecord = {
      id: body.id || `exp_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      date,
      category,
      description,
      amount,
      payment_mode,
      bill_url,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    try {
      const sbRes = await sbFetch('expenditures', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(expenseRecord)
      });
      if (sbRes && sbRes.ok) {
        const inserted = await sbRes.json();
        const rec = Array.isArray(inserted) ? inserted[0] : inserted;
        expendituresCache.unshift(rec);
        return jsonResponse({ data: rec, success: true }, 201);
      }
    } catch (e) {
      console.warn('[Expenditures API] Supabase insert note:', e.message);
    }

    expendituresCache.unshift(expenseRecord);
    return jsonResponse({ data: expenseRecord, success: true }, 201);
  }

  // --- PUT / PATCH ---
  if (request.method === 'PUT' || request.method === 'PATCH') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    if (!id) return jsonResponse({ error: 'Expenditure ID is required' }, 400);

    const updates = {
      ...(body.date !== undefined ? { date: body.date } : {}),
      ...(body.category !== undefined ? { category: String(body.category).trim() } : {}),
      ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
      ...(body.amount !== undefined ? { amount: Number(body.amount) } : {}),
      ...(body.payment_mode !== undefined ? { payment_mode: body.payment_mode } : {}),
      ...(body.bill_url !== undefined ? { bill_url: body.bill_url || null } : {}),
      updated_at: new Date().toISOString()
    };

    try {
      const sbRes = await sbFetch(`expenditures?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(updates)
      });
      if (sbRes && sbRes.ok) {
        const updated = await sbRes.json();
        return jsonResponse({ data: Array.isArray(updated) ? updated[0] : updated, success: true });
      }
    } catch (_) {}

    const idx = expendituresCache.findIndex(a => String(a.id) === String(id));
    if (idx >= 0) {
      expendituresCache[idx] = { ...expendituresCache[idx], ...updates };
      return jsonResponse({ data: expendituresCache[idx], success: true });
    }
    return jsonResponse({ error: 'Expenditure not found' }, 404);
  }

  // --- DELETE ---
  if (request.method === 'DELETE') {
    if (!id) return jsonResponse({ error: 'Expenditure ID is required' }, 400);

    try {
      await sbFetch(`expenditures?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    } catch (_) {}
    expendituresCache = expendituresCache.filter(c => String(c.id) !== String(id));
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
