/* ─────────────────────────────────────────────────────────────────
   E2E flow test — register → bill → collect → result entry → print
   Runs against the local dev API (http://localhost:3000) using the
   admin account. Safe to re-run; creates new patients each time.
   Usage: node scripts/test-e2e-flow.mjs [N]
   ───────────────────────────────────────────────────────────────── */
const API = process.env.LIS_API_URL || 'http://localhost:3000';
const N = Number(process.argv[2] || 1);

let cookie = '';
let csrfToken = '';

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let throttled429 = 0;

/** Request with 429-retry: the global throttler (30 req/2s + 100 req/min)
    rejects bursts; a client that backs off politely still completes. */
async function req(method, path, body, raw = false, attempt = 0) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      // CSRF double-submit: echo the csrf_token cookie as a header on mutations
      ...(csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method) ? { 'X-CSRF-Token': csrfToken } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 429 && attempt < 12) {
    throttled429++;
    // Backoff: 150ms, 300, 450, … capped at 1.5s
    await sleep(Math.min(150 * (attempt + 1), 1500) + Math.random() * 100);
    return req(method, path, body, raw, attempt + 1);
  }
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    cookie = setCookie.split(';')[0];
  }
  if (raw) return res;
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`${method} ${path} → ${res.status}: ${text.slice(0, 300)}`);
  }
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const FIRST = ['Ram', 'Sita', 'Hari', 'Gita', 'Bikash', 'Anita', 'Suman', 'Kiran', 'Nisha', 'Deepak'];
const LAST = ['Sharma', 'Thapa', 'Gurung', 'Magar', 'Tamang', 'Rai', 'Shrestha', 'Karki'];

async function login() {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'Admin@123' }),
  });
  if (!res.ok) throw new Error(`login failed: ${res.status}`);
  const sc = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get('set-cookie')];
  cookie = sc.map(c => c.split(';')[0]).join('; ');
  const body = await res.json();
  csrfToken = body.csrfToken || '';
  return body;
}

/** Full workflow for one patient. Returns a per-patient report. */
async function runPatient(i) {
  const t = {};
  let pdfError = '';
  const step = async (label, fn) => {
    const s = Date.now();
    const out = await fn();
    t[label] = Date.now() - s;
    return out;
  };

  const firstName = pick(FIRST);
  const lastName = pick(LAST);
  const mobile = `98${String(10000000 + Math.floor(Math.random() * 89999999)).slice(0, 8)}`;

  // 1. Register patient
  const patient = await step('register', () => req('POST', '/patients', {
    title: pick(['MR.', 'MRS.', 'MS.']),
    firstName,
    lastName,
    age: 20 + Math.floor(Math.random() * 50),
    ageUnit: 'YRS',
    sex: pick(['Male', 'Female']),
    mobile,
    address: 'E2E Test Street',
  }));

  // 2. Pick a test with parameters (need something to enter results against)
  const tests = await step('listTests', () => req('GET', '/tests/active'));
  const test = tests.find(x => x.name === 'Blood Sugar Fasting') || tests[0];

  // 3. Create bill (mirror the frontend payload: subTotal/totalAmount are required)
  const bill = await step('bill', () => req('POST', '/bills', {
    patientId: patient.id,
    subTotal: test.price,
    discount: 0,
    totalAmount: test.price,
    status: 'PAID',
    payments: [{ amount: test.price, paymentMode: 'Cash' }],
    items: [{ testId: test.id, price: test.price, discount: 0, netAmount: test.price }],
  }));

  // 4. Collect sample (use the returned item id) — the lab number is
  //    assigned here, then read back from the bill (collect response
  //    doesn't echo it).
  const itemId = bill.items[0].id;
  await step('collect', () => req('POST', `/bills/collect/${itemId}`, {
    collectedBy: 'E2E Collector',
  }));
  const billDetail = await step('billFetch', () => req('GET', `/bills/${bill.id}`));
  const labNo = billDetail.labNo || billDetail.items?.[0]?.labNo || '(none)';

  // 5. Result entry — need the test's parameters
  const full = await step('testParams', () => req('GET', `/tests/${test.id}/parameters`));
  const params = full.parameters || full || [];
  const results = params
    .filter(p => !p.isHeader)
    .map(p => ({
      parameterId: p.id,
      value: String(70 + Math.floor(Math.random() * 40)),
    }));

  // 6. Submit results — workflow requires pending → completed → verified
  await step('resultEntry', () => req('POST', `/results/${itemId}`, {
    status: 'completed',
    results,
  }));
  await step('verify', () => req('POST', `/results/${itemId}`, {
    status: 'verified',
    results,
  }));

  // 7. Register print (enforces min print status) then generate PDF
  const billItemIds = bill.items.map(x => x.id);
  await step('printValidate', () => req('POST', '/pdf-export/print', { billItemIds }));
  const pdfRes = await step('pdf', () => req('POST', '/pdf-export/report', {
    billItemIds,
    patientName: `${patient.firstName} ${patient.lastName}`,
    labNo,
    tests: [{
      name: test.name,
      department: test.department,
      results: params.map(p => ({
        isHeader: Boolean(p.isHeader),
        name: p.name,
        result: p.isHeader ? undefined : String(70 + Math.floor(Math.random() * 40)),
        unit: p.unit || '',
        normalRange: p.normalRange || '',
      })),
    }],
    printedBy: 'E2E Flow Test',
    printedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
  }, true));
  const pdfOk = pdfRes.ok;
  const pdfText = await pdfRes.text();
  const pdfBytes = pdfText.length;
  if (!pdfOk) pdfError = pdfText.slice(0, 300);

  return { patient: `${patient.firstName} ${patient.lastName}`, labNo, timings: t, pdfOk, pdfBytes, pdfError };
}

const t0 = Date.now();
await login();

// Fetch shared data once (tests catalog) — outside the per-patient timer
const tests = await req('GET', '/tests/active');
console.log(`Catalog: ${tests.length} active tests`);

let results;
if (N === 1) {
  results = [await runPatient(1)];
} else {
  // N patients in parallel — the point is to stress concurrent register/bill/
  // collect/result/print. Any counter races or deadlocks surface here.
  results = await Promise.all(
    Array.from({ length: N }, (_, i) =>
      runPatient(i + 1).catch(e => ({ patient: `#${i + 1}`, labNo: '?', pdfOk: false, pdfBytes: 0, pdfError: String(e.message || e).slice(0, 300), timings: {} })),
    ),
  );
}

const total = Date.now() - t0;
console.log('\n══════ E2E FLOW RESULTS ══════');
for (const r of results) {
  console.log(`${String(r.labNo).padEnd(10)} ${r.patient.padEnd(24)} PDF:${r.pdfOk ? 'OK' : 'FAIL'}(${r.pdfBytes}B)  ` +
    Object.entries(r.timings).map(([k, v]) => `${k}:${v}ms`).join('  '));
  if (r.pdfError) console.log(`   ↳ PDF error: ${r.pdfError}`);
}
console.log(`\n${results.length} patient(s) ${N > 1 ? 'IN PARALLEL' : ''}, total ${total}ms (${(total / N).toFixed(0)}ms/patient)`);
console.log(`429 throttled requests retried: ${throttled429}${throttled429 > 0 ? '  ⚠ rate limiter still biting' : '  (none — throttle not hit)'}`);
const pdfFails = results.filter(r => !r.pdfOk).length;
const labNos = results.map(r => r.labNo).filter(l => l && l !== '(none)');
const uniqueLabNos = new Set(labNos);
if (N > 1) {
  console.log(`lab numbers: ${labNos.length} assigned, ${uniqueLabNos.size} unique${labNos.length !== uniqueLabNos.size ? '  ⚠ DUPLICATE LAB NOS!' : ''}`);
}
process.exit(pdfFails > 0 ? 1 : 0);
