/*
  Simple staging smoke script to verify key endpoints respond with x-trace-id
  Usage:
    STAGING_BASE_URL=http://localhost:3000 node scripts/smoke_staging.js
*/

const BASE = process.env.STAGING_BASE_URL || 'http://localhost:3000';

async function fetchJson(path, opts = {}) {
  const url = BASE + path;
  const method = opts.method || 'GET';
  const headers = { Accept: 'application/json', ...(opts.headers || {}) };
  const body = opts.body ? JSON.stringify(opts.body) : undefined;
  if (body && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const res = await fetch(url, { method, headers, body });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  const traceId = res.headers.get('x-trace-id');
  return { status: res.status, headers: Object.fromEntries(res.headers.entries()), body: json, traceId };
}

async function run() {
  const results = [];
  const print = (name, r, ok) => {
    const mark = ok ? '✓' : '✗';
    const tid = r.traceId ? r.traceId.slice(0, 8) : 'n/a';
    console.log(`${mark} ${name} status=${r.status} traceId=${tid}`);
    results.push({ name, status: r.status, traceId: r.traceId, ok });
  };

  // 1) health
  const r1 = await fetchJson('/health');
  print('GET /health', r1, r1.status === 200 && !!r1.traceId && r1.body && r1.body.status === 'ok');

  // 2) meta/status
  const r2 = await fetchJson('/api/meta/status');
  print('GET /api/meta/status', r2, r2.status === 200 && !!r2.traceId);

  // 3) auth/login expected success with seeded operator
  const r3 = await fetchJson('/api/auth/login', {
    method: 'POST',
    body: { username: 'operator', password: 'op123456' },
  });
  print('POST /api/auth/login (operator)', r3, r3.status === 200 && !!r3.traceId && !!r3.body.accessToken);

  // 4) auth/login negative path
  const r4 = await fetchJson('/api/auth/login', {
    method: 'POST',
    body: { username: 'operator', password: 'wrongpass' },
  });
  print('POST /api/auth/login (wrong pwd)', r4, r4.status === 401 && !!r4.traceId);

  // 5) auth/me with token (from r3)
  let ok5 = false;
  if (r3.body && r3.body.accessToken) {
    const r5 = await fetchJson('/api/auth/me', { headers: { Authorization: `Bearer ${r3.body.accessToken}` } });
    ok5 = r5.status === 200 && !!r5.traceId && Array.isArray(r5.body.roles);
    print('GET /api/auth/me', r5, ok5);
  } else {
    console.log('! skipped /api/auth/me due to missing token');
  }

  const allOk = results.every(r => r.ok);
  console.log(`\nSummary: ${allOk ? 'ALL OK' : 'SOME FAILED'} (${results.filter(r=>r.ok).length}/${results.length})`);
  if (!allOk) process.exit(1);
}

run().catch(err => {
  console.error('Smoke failed:', err);
  process.exit(1);
});