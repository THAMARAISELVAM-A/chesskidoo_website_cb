// supabase/functions/coaches/index.ts
// ChessKidoo Academy Coach Data Endpoint — Supabase Edge Function
// (replaces api/coaches.js, which was counted toward the Vercel Hobby 12-function limit)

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
let coachesCache: any[] = [];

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
    console.warn('[Coaches API] Supabase request note:', (e as Error).message);
    return null;
  }
}

async function handleRequest(request: Request): Promise<Response> {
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
      const c = coachesCache.find((x: any) => String(x.id) === String(id));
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

    const str = (v: unknown) => (v === undefined || v === null ? null : String(v).trim() || null);
    const bioText = body.bio !== undefined ? body.bio : body.additional_details;

    const coachRecord: Record<string, unknown> = {
      id: body.id || `coach_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      email: str(body.email),
      phone: str(body.phone),
      specialization: str(body.specialization),
      experience: body.experience !== undefined && body.experience !== '' ? Number(body.experience) : null,
      availability: str(body.availability),
      bio: str(bioText),
      address: str(body.address),
      photo_url: str(body.photo_url),
      salary: body.salary !== undefined ? Number(body.salary) : null,
      hourly_rate: body.hourly_rate !== undefined ? Number(body.hourly_rate) : null,
      payment_status: body.payment_status || 'Pending',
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
      const errBody = sbRes ? await sbRes.json().catch(() => ({})) : {};
      return jsonResponse({ error: errBody.error || `Supabase insert failed (status ${sbRes?.status})`, detail: errBody, success: false }, sbRes?.status || 500);
    } catch (e) {
      return jsonResponse({ error: (e as Error).message, success: false }, 500);
    }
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

    const str = (v: unknown) => String(v ?? '').trim() || null;
    const newName = body.name !== undefined ? body.name : body.full_name;
    const newBio = body.bio !== undefined ? body.bio : body.additional_details;
    const updates: Record<string, unknown> = {
      ...(newName !== undefined ? { name: String(newName).trim() } : {}),
      ...(body.email !== undefined ? { email: str(body.email) } : {}),
      ...(body.phone !== undefined ? { phone: str(body.phone) } : {}),
      ...(body.specialization !== undefined ? { specialization: str(body.specialization) } : {}),
      ...(body.experience !== undefined ? { experience: body.experience === '' || body.experience === null ? null : Number(body.experience) } : {}),
      ...(body.availability !== undefined ? { availability: str(body.availability) } : {}),
      ...(newBio !== undefined ? { bio: str(newBio) } : {}),
      ...(body.address !== undefined ? { address: str(body.address) } : {}),
      ...(body.photo_url !== undefined ? { photo_url: str(body.photo_url) } : {}),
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

    const idx = coachesCache.findIndex((a: any) => String(a.id) === String(id));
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
    coachesCache = coachesCache.filter((c: any) => String(c.id) !== String(id));
    return jsonResponse({ success: true });
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
}

Deno.serve(handleRequest);