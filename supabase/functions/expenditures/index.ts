// supabase/functions/expenditures/index.ts
// ChessKidoo Academy Expenditure Endpoint — Supabase Edge Function
// (replaces api/expenditures.js, which was counted toward the Vercel Hobby 12-function limit)

const supabaseUrl = Deno.env.get('SUPABASE_URL') || Deno.env.get('VITE_SUPABASE_URL') || "https://vseombfkrvpffnpgbsnk.supabase.co";
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY') || Deno.env.get('VITE_SUPABASE_ANON_KEY') || "";

const corsHeaders = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, PATCH',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-portal-role, x-portal-token, x-portal-student-id'
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

// In-memory fallback cache
let expendituresCache: any[] = [];

async function sbFetch(path: string, options: RequestInit = {}): Promise<Response | null> {
  if (!supabaseKey) return null;
  const headers: Record<string, string> = {
    apikey: supabaseKey,
    Authorization: `Bearer ${supabaseKey}`,
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {})
  };
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, { ...options, headers });
    return res;
  } catch (e) {
    console.warn('[Expenditures API] Supabase request note:', (e as Error).message);
    return null;
  }
}

async function handleRequest(request: Request): Promise<Response> {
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
          const total_expense = list.reduce((acc: number, e: any) => acc + (Number(e.amount) || 0), 0);
          const category_totals: Record<string, number> = {};
          list.forEach((e: any) => {
            const cat = e.category || 'Other';
            category_totals[cat] = (category_totals[cat] || 0) + (Number(e.amount) || 0);
          });
          const total_income = 0;
          const profit_or_loss = total_income - total_expense;
          return jsonResponse({ total_expense, total_income, profit_or_loss, category_totals });
        }
      }
    } catch (_) {}
    const filtered = expendituresCache.filter((e: any) => {
      const d = String(e.date || '').slice(0, 7);
      return d === month;
    });
    const total_expense = filtered.reduce((acc: number, e: any) => acc + (Number(e.amount) || 0), 0);
    const category_totals: Record<string, number> = {};
    filtered.forEach((e: any) => {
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
      const e = expendituresCache.find((x: any) => String(x.id) === String(id));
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
      id: body.id || `exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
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
      console.warn('[Expenditures API] Supabase insert note:', (e as Error).message);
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

    const updates: Record<string, unknown> = {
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

    const idx = expendituresCache.findIndex((a: any) => String(a.id) === String(id));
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
    expendituresCache = expendituresCache.filter((c: any) => String(c.id) !== String(id));
    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

Deno.serve(handleRequest);