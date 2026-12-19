import assert from 'node:assert/strict';

const instance = 'https://ops-lens.tools.re8ch.com';

async function check(url, status, expectedType) {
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
      assert.ok(html.includes('siren-triage') && html.includes(instance + '/siren'));
    }
    return;
  }
  assert.equal(surface, 'triage');
  const page = await check(instance + '/siren', 200, 'text/html');
  assert.ok((await page.text()).includes('siren-verify.js'));
  await check(instance + '/api/get_panel?id=targets', 401);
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
} catch {
  // Never emit response bodies, cookies or OAuth state in public Actions logs.
  console.error('Public contract failed');
  process.exitCode = 1;
}
