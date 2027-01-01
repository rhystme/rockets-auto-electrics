/**
 * Rockets Auto Electrics — minimal backend
 * Routes:
 *   POST /submit      → save questionnaire answers to D1
 *   GET  /admin       → list all submissions (basic auth)
 *   GET  /admin/:id   → view a single submission in full (basic auth)
 *   everything else   → served from static assets
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === '/submit' && request.method === 'POST') {
      return handleSubmit(request, env);
    }

    if (url.pathname === '/admin' || url.pathname === '/admin/') {
      return handleAdminList(request, env);
    }

    const adminDetailMatch = url.pathname.match(/^\/admin\/(\d+)$/);
    if (adminDetailMatch) {
      return handleAdminDetail(request, env, parseInt(adminDetailMatch[1], 10));
    }

    // Fall through to static files (index.html, questionnaire.html, assets, etc.)
    return env.ASSETS.fetch(request);
  }
};

// ---------------------------------------------------------------------------
// POST /submit — save questionnaire answer
// ---------------------------------------------------------------------------

async function handleSubmit(request, env) {
  try {
    const formData = await request.formData();

    // Flatten form data into a plain object, collecting repeated fields as arrays
    const data = {};
    for (const key of new Set([...formData.keys()])) {
      const values = formData.getAll(key);
      data[key] = values.length === 1 ? values[0] : values;
    }

    const filledBy   = String(data.filled_by || '').slice(0, 200);
    const email      = String(data.email || '').slice(0, 200);
    const phone      = String(data.phone || '').slice(0, 50);
    const ip         = request.headers.get('cf-connecting-ip') || '';
    const userAgent  = request.headers.get('user-agent') || '';

    await env.DB.prepare(
      `INSERT INTO submissions (filled_by, email, phone, ip, user_agent, data)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(filledBy, email, phone, ip, userAgent, JSON.stringify(data)).run();

    return jsonResponse({ ok: true });
  } catch (err) {
    console.error('submit error', err);
    return jsonResponse({ ok: false, error: err.message }, 500);
  }
}

// ---------------------------------------------------------------------------
// GET /admin — list submissions
// ---------------------------------------------------------------------------

async function handleAdminList(request, env) {
  const authErr = requireAuth(request, env);
  if (authErr) return authErr;

  const { results } = await env.DB.prepare(
    `SELECT id, created_at, filled_by, email, phone
     FROM submissions ORDER BY created_at DESC LIMIT 200`
  ).all();

  const rows = (results || []).map(r => `
    <tr>
      <td class="num">#${r.id}</td>
      <td>${escapeHtml(r.created_at)}</td>
      <td>${escapeHtml(r.filled_by || '—')}</td>
      <td>${escapeHtml(r.email || '—')}</td>
      <td>${escapeHtml(r.phone || '—')}</td>
      <td><a href="/admin/${r.id}">View →</a></td>
    </tr>
  `).join('');

  const body = `<!DOCTYPE html>
<html lang="en-AU">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Rockets — Submissions</title>
  <meta name="robots" content="noindex, nofollow" />
  <style>${ADMIN_CSS}</style>
</head>
<body>
  <header class="admin-header">
    <div>
      <h1>Rockets — Questionnaire submissions</h1>
      <p class="muted">${(results || []).length} submission${(results || []).length === 1 ? '' : 's'}</p>
    </div>
    <a href="/" class="btn-ghost">← Back to site</a>
  </header>
  <main>
    ${(results || []).length === 0
      ? `<div class="empty"><p>No submissions yet.</p><p class="muted">When Rod or Shay fill in the questionnaire, they'll show up here.</p></div>`
      : `<table>
           <thead><tr><th>ID</th><th>When</th><th>Filled by</th><th>Email</th><th>Phone</th><th></th></tr></thead>
           <tbody>${rows}</tbody>
         </table>`}
  </main>
</body>
</html>`;

  return htmlResponse(body);
}

// ---------------------------------------------------------------------------
// GET /admin/:id — detail view
// ---------------------------------------------------------------------------

async function handleAdminDetail(request, env, id) {
  const authErr = requireAuth(request, env);
  if (authErr) return authErr;

  const row = await env.DB.prepare(
    `SELECT id, created_at, filled_by, email, phone, ip, user_agent, data
     FROM submissions WHERE id = ?`
  ).bind(id).first();

  if (!row) {
    return htmlResponse('<h1>Not found</h1><p><a href="/admin">← back</a></p>', 404);
  }

  let data;
  try { data = JSON.parse(row.data); } catch { data = { _raw: row.data }; }

  const fields = Object.entries(data).map(([k, v]) => `
    <div class="field">
      <div class="k">${escapeHtml(k)}</div>
      <div class="v">${renderValue(v)}</div>
    </div>
  `).join('');

  const body = `<!DOCTYPE html>
<html lang="en-AU">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Submission #${id} — Rockets</title>
  <meta name="robots" content="noindex, nofollow" />
  <style>${ADMIN_CSS}</style>
</head>
<body>
  <header class="admin-header">
    <div>
      <h1>Submission #${id}</h1>
      <p class="muted">${escapeHtml(row.created_at)} · ${escapeHtml(row.filled_by || 'Not named')}</p>
    </div>
    <a href="/admin" class="btn-ghost">← All submissions</a>
  </header>
  <main>
    <div class="fields">${fields}</div>
    <details class="meta">
      <summary>Technical metadata</summary>
      <div class="field"><div class="k">IP</div><div class="v">${escapeHtml(row.ip || '')}</div></div>
      <div class="field"><div class="k">User agent</div><div class="v">${escapeHtml(row.user_agent || '')}</div></div>
    </details>
  </main>
</body>
</html>`;

  return htmlResponse(body);
}

// ---------------------------------------------------------------------------
// HTTP Basic Auth gate for /admin/*
// ---------------------------------------------------------------------------

function requireAuth(request, env) {
  const password = env.ADMIN_PASSWORD;
  if (!password) {
    return htmlResponse('<h1>Admin password not set</h1><p>Set the <code>ADMIN_PASSWORD</code> secret on the Worker.</p>', 500);
  }

  const header = request.headers.get('Authorization') || '';
  if (!header.startsWith('Basic ')) {
    return unauthorizedResponse();
  }

  try {
    const decoded = atob(header.slice(6));
    const [, supplied] = decoded.split(':');
    if (supplied !== password) return unauthorizedResponse();
  } catch {
    return unauthorizedResponse();
  }
  return null;
}

function unauthorizedResponse() {
  return new Response('Authentication required', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Rockets Admin", charset="UTF-8"',
      'Content-Type': 'text/plain'
    }
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function jsonResponse(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

function htmlResponse(body, status = 200) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderValue(v) {
  if (Array.isArray(v)) {
    if (v.length === 0) return '<em class="muted">(none)</em>';
    return '<ul>' + v.map(x => `<li>${escapeHtml(x)}</li>`).join('') + '</ul>';
  }
  if (v === null || v === undefined || v === '') {
    return '<em class="muted">(blank)</em>';
  }
  const text = String(v);
  if (text.includes('\n')) {
    return `<pre>${escapeHtml(text)}</pre>`;
  }
  return escapeHtml(text);
}

const ADMIN_CSS = `
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0F2235; background: #F8FAFC; margin: 0; padding: 2rem; line-height: 1.5; }
  .admin-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; margin-bottom: 2rem; max-width: 1100px; margin-left: auto; margin-right: auto; }
  .admin-header h1 { margin: 0 0 0.25rem; font-size: 1.5rem; }
  .muted { color: #64748b; font-size: 0.9rem; margin: 0; }
  main { max-width: 1100px; margin: 0 auto; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
  th, td { padding: 0.75rem 1rem; text-align: left; border-bottom: 1px solid #e2e8f0; }
  th { background: #f1f5f9; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; color: #475569; }
  tr:last-child td { border-bottom: none; }
  .num { color: #94a3b8; font-variant-numeric: tabular-nums; }
  a { color: #1FA8E0; text-decoration: none; font-weight: 600; }
  a:hover { text-decoration: underline; }
  .btn-ghost { display: inline-block; padding: 0.5rem 1rem; border: 1px solid #cbd5e1; border-radius: 6px; color: #0F2235; background: #fff; font-weight: 500; }
  .btn-ghost:hover { background: #f1f5f9; text-decoration: none; }
  .empty { background: #fff; padding: 3rem; text-align: center; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
  .fields { background: #fff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); overflow: hidden; }
  .field { display: grid; grid-template-columns: 220px 1fr; gap: 1rem; padding: 0.875rem 1.25rem; border-bottom: 1px solid #e2e8f0; }
  .field:last-child { border-bottom: none; }
  .field .k { font-weight: 600; color: #475569; word-break: break-word; }
  .field .v { color: #0F2235; word-break: break-word; }
  .field ul { margin: 0; padding-left: 1.2rem; }
  .field pre { background: #f1f5f9; padding: 0.75rem; border-radius: 4px; overflow-x: auto; margin: 0; font-family: 'SF Mono', Menlo, monospace; font-size: 0.9rem; white-space: pre-wrap; }
  details.meta { margin-top: 2rem; background: #fff; border-radius: 8px; padding: 1rem 1.25rem; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
  details.meta summary { cursor: pointer; font-weight: 600; color: #475569; }
  details.meta .field { padding: 0.5rem 0; }
  @media (max-width: 640px) {
    body { padding: 1rem; }
    .field { grid-template-columns: 1fr; gap: 0.25rem; }
    th, td { padding: 0.5rem; font-size: 0.85rem; }
    .admin-header { flex-direction: column; align-items: stretch; }
  }
`;
