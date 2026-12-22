import assert from 'node:assert/strict';

const instance = 'https://siren.service.re8ch.com';

// The step under test, named in the log when it fails.
let step = 'start';

async function check(url, status, expectedType) {
  step = new URL(url).host + new URL(url).pathname + new URL(url).search;
  const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status);
  if (expectedType) assert.ok(response.headers.get('content-type')?.startsWith(expectedType));
  return response;
}

async function verify(surface) {
  if (surface === 'website') {
    for (const locale of ['en', 'zh-CN']) {
      const page = await check(`https://srn.observer/${locale}/`, 200, 'text/html');
      const html = await page.text();
      assert.ok(html.includes('/?view=live'));
    }
    const live = await check('https://srn.observer/?view=live', 200, 'text/html');
    assert.ok((await live.text()).includes('/terminal/app.js'));
    // The anonymous live view must be hashed: no IPv4 address anywhere.
    for (const host of ['srn.observer', 'observable.re8ch.com']) {
      const view = await check(`https://${host}/api/siren/views/triage?range=24h`, 200, 'application/json');
      assert.equal(view.headers.get('x-siren-mode'), 'public');
      const body = await view.json();
      assert.equal(body.evidenceClass, 'live-anonymized');
      assert.ok(!/(?:[0-9]{1,3}\.){3}[0-9]{1,3}/.test(JSON.stringify(body)));
    }
    return;
  }
  assert.equal(surface, 'triage');
  const page = await check(instance + '/siren', 200, 'text/html');
  assert.ok((await page.text()).includes('siren-verify.js'));
  await check(instance + '/api/get_panel?id=targets', 401);
  const live = await check(instance + '/v1/views/signals?range=6h', 200, 'application/json');
  assert.equal((await live.json()).evidenceClass, 'live-anonymized');
  const login = await check(instance + '/login?next=/siren', 302);
  const location = new URL(login.headers.get('location'));
  assert.equal(location.origin + location.pathname, 'https://db-rw.re8ch.com/auth/v1/oauth/authorize');
  assert.equal(location.searchParams.get('redirect_uri'), instance + '/callback');
  assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
  assert.ok(location.searchParams.get('code_challenge'));
}

const surface = process.argv[2];
try {
  await verify(surface);
  console.log('Public contract passed');
} catch (error) {
  // Never emit response bodies, cookies or OAuth state in public Actions logs.
  console.error(`Public contract failed at ${step} (${error.name})`);
  process.exitCode = 1;
}
