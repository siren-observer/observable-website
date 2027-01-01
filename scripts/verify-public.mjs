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
      assert.ok(html.includes('/terminal/live.js'));
      // Opening the page must not send the visitor to auth.re8ch.com.
      assert.match(html, /<re8ch-navigator [^>]*site-account="[^"]+" sign-on="popup"/);
    }
    const old = await check('https://srn.observer/?view=live', 302);
    assert.match(old.headers.get('location'), /^\/[a-zA-Z-]+\/$/);
    const data = await check('https://srn.observer/?view=over', 200, 'text/html');
    assert.ok((await data.text()).includes('/terminal/app.js'));
    // Sign-in goes to bzops.net, from this site's own links and from the shared navigator.
    const session = await (await check('https://srn.observer/auth/session', 200, 'application/json')).json();
    for (const path of ['login?view=over', `start?source=${session.defaultSource}`]) {
      const authorize = new URL((await check(`https://srn.observer/auth/${path}`, 303)).headers.get('location'));
      assert.equal(authorize.origin + authorize.pathname, 'https://bzops.net/oauth/authorize');
      assert.equal(authorize.searchParams.get('code_challenge_method'), 'S256');
      // bzops.net knows this site and its callback: it asks the visitor to choose, and does not pick for them.
      const asked = await check(authorize, 303);
      const page = await fetch(new URL(asked.headers.get('location'), authorize), {
        headers: { Cookie: asked.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ') }, signal: AbortSignal.timeout(15000) });
      assert.equal(page.status, 200);
      const html = await page.text();
      assert.ok(html.includes('value="auto"') && !/ checked/.test(html));
    }
    // The anonymous live view must be hashed: no IPv4 address anywhere.
    for (const host of ['srn.observer', 'observable.re8ch.com']) {
      const view = await check(`https://${host}/api/siren/views/triage?range=24h`, 200, 'application/json');
      assert.equal(view.headers.get('x-siren-mode'), 'public');
      const body = await view.json();
      assert.equal(body.evidenceClass, 'live-anonymized');
      assert.ok(!/(?:[0-9]{1,3}\.){3}[0-9]{1,3}/.test(JSON.stringify(body)));
    }
    // The two reads behind the live page. Without fresh samples it silently replays the public snapshot.
    for (const name of ['signals', 'alerts']) {
      const view = await (await check(`https://srn.observer/api/siren/views/${name}?range=1h`, 200, 'application/json')).json();
      assert.equal(view.evidenceClass, 'live-anonymized');
      assert.equal(view.window.stepSeconds, 60);
      const times = view.series.flatMap((s) => s.values.filter((p) => Number.isFinite(p[1])).map((p) => p[0]));
      const age = Math.round(Date.now() / 1000 - Math.max(...times));
      console.log(`${name}: ${view.series.length} series, newest sample ${age} s old`);
      assert.ok(age >= -60 && age < 600);
      if (name === 'alerts') {
        const fresh = s => s.values.some(([t,v]) => v > 0 && Math.abs(Date.now()/1000 - t) < 600);
        assert.ok(view.series.some(s => s.labels.alertname.endsWith('Watchdog') && fresh(s)));
        assert.ok(!view.series.some(s => s.labels.alertname === 'SirenDeliveryUnavailable' && s.values.some(([t,v]) => t === view.window.end && v > 0)));
      }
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
