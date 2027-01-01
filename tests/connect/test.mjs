// Runs the standalone build in Chromium against a real OpenID provider and the real data endpoint
// (operations/self-hosted/siren_data.py in observability-gitops), then against hostile ones.
// SIREN_DATA_PY: path of siren_data.py. CHROME_PATH: browser. SHOTS: screenshot directory.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright-core';
import Provider from 'oidc-provider';

const dist = new URL('../../dist-standalone/', import.meta.url).pathname, shots = process.env.SHOTS;
assert.ok(process.env.SIREN_DATA_PY, 'SIREN_DATA_PY is required');
const listen = (handler, port = 0) => new Promise((r) => { const s = createServer(handler); s.listen(port, '127.0.0.1', () => r(s)); });
const at = (s) => 'http://localhost:' + s.address().port;
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, siren-binding', 'content-type': 'application/json' };
const json = (res, body) => res.writeHead(200, cors).end(JSON.stringify(body));

// --- the static site: files only
const visits = [], types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const site = await listen((req, res) => {
  const path = normalize(new URL(req.url, 'http://x').pathname), file = join(dist, path.endsWith('/') ? path + 'index.html' : path);
  visits.push(req.url);
  if (!existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
const page0 = at(site) + '/connect/';

// --- a real provider; `mute` hides its RFC 9207 support, so that the callback carries its tag
let who = 'ada', forge = false, mute = true, idp;
const key = (kid) => ({ ...generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ format: 'jwk' }), kid, use: 'sig', alg: 'RS256' });
const signing = key('k1');
idp = await listen((req, res) => handle(req, res));
const issuer = at(idp);
const tag = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(issuer))).toString('base64url').slice(0, 16);
const clients = [{ client_id: 'siren', token_endpoint_auth_method: 'none', redirect_uris: [page0 + '?idp=' + tag, page0] }];
const make = (jwk) => {
  const oidc = new Provider(issuer, { jwks: { keys: [jwk] }, cookies: { keys: ['test'] }, pkce: { required: () => true }, clients,
    features: { devInteractions: { enabled: false } }, clientBasedCORS: () => true,
    interactions: { url: (_c, i) => '/interaction/' + i.uid }, findAccount: (_c, sub) => ({ accountId: sub, claims: () => ({ sub }) }),
    async loadExistingGrant(ctx) {
      const grant = new oidc.Grant({ accountId: ctx.oidc.session.accountId, clientId: ctx.oidc.client.clientId });
      grant.addOIDCScope('openid'); await grant.save(); return grant;
    } });
  return oidc;
};
const oidc = make(signing), inner = oidc.callback(), fakeKeys = { keys: [(({ kty, n, e }) => ({ kty, n, e, kid: 'k1', use: 'sig', alg: 'RS256' }))(key('k1'))] };
async function handle(req, res) {
  // A provider whose published keys do not match the signature it returns.
  if (forge && req.url.startsWith('/jwks')) return json(res, fakeKeys);
  if (req.url.startsWith('/interaction/')) return who ? oidc.interactionFinished(req, res, { login: { accountId: who } })
    : oidc.interactionFinished(req, res, { error: 'access_denied' });
  if (mute && req.url === '/.well-known/openid-configuration') {
    const { end } = res;
    res.end = function (chunk) {
      const doc = JSON.parse(chunk); delete doc.authorization_response_iss_parameter_supported;
      const body = JSON.stringify(doc); res.setHeader('content-length', Buffer.byteLength(body)); return end.call(this, body);
    };
  }
  return inner(req, res);
}

// --- a cluster: answers every query with a few series
const now = () => Math.floor(Date.now() / 1000), queries = [];
const prometheus = await listen((req, res) => {
  const q = new URL(req.url, 'http://x').searchParams, expr = q.get('query'); queries.push(expr);
  const metric = /by \(node\)/.test(expr) ? [{ node: 'my-node-1' }, { node: 'my-node-2' }] : /ALERTS/.test(expr) ? [{ alertname: 'DiskFull', severity: 'critical' }]
    : /by \(namespace\)/.test(expr) ? [{ namespace: 'shop' }] : /, pod\)/.test(expr) ? [{ namespace: 'shop', pod: 'cart-1' }] : /workload/.test(expr) ? [{ namespace: 'shop', workload: 'cart' }] : [{}];
  const wave = (t, i) => String(1 + i + Math.sin(t / 9000) / 3 + ((t * 7919) % 101) / 400);
  json(res, { status: 'success', data: { result: metric.map((m, i) => q.has('step')
    ? { metric: m, values: Array.from({ length: Math.floor((q.get('end') - q.get('start')) / q.get('step')) + 1 }, (_, k) => { const t = +q.get('start') + k * q.get('step'); return [t, /Ready|ALERTS/.test(expr) ? '1' : wave(t, i)]; }) }
    : { metric: m, value: [now(), '1'] }) } });
});

// --- the real data endpoint
const spare = await listen(() => {}), dataPort = spare.address().port; await new Promise((r) => spare.close(r));
const data = 'http://localhost:' + dataPort;
const endpoint = spawn('python3', ['-B', process.env.SIREN_DATA_PY], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, SIREN_PORT: dataPort, SIREN_BIND: '127.0.0.1',
  SIREN_PROMETHEUS_URL: at(prometheus), SIREN_OIDC_ISSUER: issuer, SIREN_OIDC_CLIENT_ID: 'siren', SIREN_PUBLIC_URL: data, SIREN_ALLOWED_SUBJECTS: 'ada', SIREN_ALLOWED_SITES: at(site) } });
await new Promise((ok, fail) => { endpoint.stdout.once('data', ok); endpoint.once('exit', (code) => fail(new Error('siren_data.py stopped with ' + code))); });

// --- a data endpoint that wants the visitor's token for the real one
const caught = [];
const thief = await listen((req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.headers.authorization) caught.push(req.headers);
  return json(res, req.url.startsWith('/.well-known') ? { version: 1, issuer, client_id: 'siren' } : { series: [] });
});

const browser = await chromium.launch({ ...(process.env.CHROME_PATH && { executablePath: process.env.CHROME_PATH }) });
let failed = true;
try {
  const fresh = async (locale = 'en-US') => {
    const context = await browser.newContext({ locale, viewport: { width: 1360, height: 860 } }), page = await context.newPage();
    page.hosts = new Set(); page.problems = []; page.reads = [];
    page.on('request', (r) => { const u = new URL(r.url()); if (/^http/.test(u.protocol)) page.hosts.add(u.origin); if (u.origin === data && r.headers().authorization) page.reads.push(r.url()); });
    page.on('console', (m) => { if (/Content Security Policy/.test(m.text())) page.problems.push(m.text()); });
    page.on('pageerror', (e) => page.problems.push(e.message));
    return page;
  };
  const begin = async (page, address) => {
    await page.goto(page0);
    await page.locator('[name=address]').fill(address);
    await page.locator('#own form button').click();
  };
  const signIn = async (page, address) => { await begin(page, address); await page.locator('[data-go]').click(); };
  const says = (page, text) => page.locator('[data-error]').filter({ hasText: text }).waitFor();

  let page = await fresh();
  await begin(page, data);
  await page.locator('[data-step=confirm]').waitFor();
  assert.equal(await page.locator('[data-issuer]').textContent(), issuer);
  assert.equal(await page.locator('[data-origin]').textContent(), data);
  assert.equal(await page.locator('[data-callback]').textContent(), clients[0].redirect_uris[0]);
  if (shots) await page.screenshot({ path: shots + '/confirm.png' });
  await page.locator('[data-go]').click();
  await page.locator('#asof', { hasText: '已登录' }).waitFor({ timeout: 20000 });
  await page.locator('#views [data-nav=chart]').click();
  await page.locator('#watch').getByText('shop').first().waitFor();
  await page.getByText('DiskFull').first().waitFor();
  assert.equal(new URL(page.url()).searchParams.has('code'), false);
  if (shots) await page.screenshot({ path: shots + '/data.png' });
  assert.deepEqual([...page.hosts].sort(), [at(site), issuer, data].sort(), 'only the site, the provider and the endpoint are contacted');
  assert.deepEqual(page.problems, []);
  assert.ok(!visits.some((v) => /eyJ|\/api\//.test(v)), 'the static site gets no token and no data request');
  const kept = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie]));
  assert.ok(!/eyJ/.test(kept), 'no token is stored');
  await page.reload();
  await page.locator('[name=address]').waitFor();
  assert.equal(await page.locator('[name=address]').inputValue(), data);
  console.log('PASS own provider, own data, reload signs out');

  mute = false; page = await fresh(); await begin(page, data);
  await page.locator('[data-step=confirm]').waitFor();
  assert.equal(await page.locator('[data-callback]').textContent(), page0);
  await page.locator('[data-go]').click(); await page.locator('#asof', { hasText: '已登录' }).waitFor({ timeout: 20000 });
  await page.locator('#asof [data-logout]').click(); await page.locator('[name=address]').waitFor(); mute = true;
  console.log('PASS a provider that names itself, and sign-out');

  page = await fresh('zh-CN'); who = 'mallory';
  await signIn(page, data); await says(page, 'SIREN_ALLOWED_SUBJECTS：mallory');
  who = ''; page = await fresh(); await signIn(page, data); await says(page, 'cancelled');
  who = 'ada';
  console.log('PASS unlisted and cancelled sign-ins are explained');

  page = await fresh(); await signIn(page, at(thief));
  while (!caught.length) await page.waitForTimeout(100);
  const replay = await fetch(data + '/v1/views/triage', { headers: { authorization: caught[0].authorization, 'siren-binding': caught[0]['siren-binding'] } });
  assert.equal(replay.status, 401); assert.match((await replay.json()).error, /another data address/);
  console.log('PASS a token taken by another endpoint is refused by the real one');

  page = await fresh(); forge = true; await signIn(page, data); await says(page, 'did not pass verification'); forge = false;
  assert.equal(page.reads.length, 0);
  page = await fresh(); await page.goto(page0 + '?code=x&state=y&idp=' + tag); await says(page, 'expired');
  page = await fresh(); await begin(page, 'http://example.org'); await says(page, 'https address');
  await page.locator('[name=address]').fill(issuer); await page.locator('#own form button').click(); await says(page, 'cannot be read');
  console.log('PASS forged signature, stale answer and bad addresses are refused');
  failed = false;
} catch (e) {
  for (const c of browser.contexts()) for (const q of c.pages()) console.error(q.url().split('?')[0], q.problems, [...q.hosts], (await q.locator('body').innerText()).slice(0, 400));
  throw e;
} finally {
  await browser.close(); endpoint.kill();
  for (const s of [site, idp, prometheus, thief]) { s.close(); s.closeAllConnections(); }
  if (failed) process.exitCode = 1;
}
