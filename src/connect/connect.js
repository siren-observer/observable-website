// Sign in with the visitor's own identity provider and read the visitor's own data endpoint.
// The browser talks to both directly; this site's server sees only the one-time code, which needs the verifier kept here. The credential stays in
// memory, so a reload signs the page out. Only the data address is remembered.
import * as oauth from './oauth4webapi.js';
import { setSource } from '../siren-data.mjs';

const T = {
  title: ['看你自己的集群', 'See your own cluster'],
  intro: ['填入你部署的 Siren 数据端地址。它会告诉网页该用哪个身份服务登录，不需要 RE8CH 账号。', 'Enter the address of the Siren data endpoint you run. It names the identity provider to sign in with. No RE8CH account is needed.'],
  address: ['数据地址', 'Data address'], look: ['继续', 'Continue'], back: ['换一个地址', 'Use another address'],
  provider: ['用这个身份服务登录', 'Sign in with'], receiver: ['登录凭证会交给', 'Your sign-in will be sent to'],
  client: ['客户端 ID', 'Client ID'], callback: ['要在身份服务里登记的回调地址', 'Callback address to register with the provider'],
  check: ['请确认这两个地址都是你信任的，再登录。', 'Sign in only if you trust both addresses.'],
  go: ['登录', 'Sign in'], privacy: ['登录凭证只在这个页面的内存里，刷新就退出。网页只记住数据地址。', 'Your sign-in stays in this page’s memory and a reload signs you out. Only the data address is remembered.'],
  deploy: ['怎样部署数据端', 'How to run a data endpoint'],
  connecting: ['正在连接…', 'Connecting…'], finishing: ['正在完成登录…', 'Finishing sign-in…'],
  badAddress: ['请填写 https 开头的地址，不带路径。只有 localhost 可以用 http。', 'Enter an https address without a path. Only localhost may use http.'],
  noData: ['读不到这个数据端。请检查地址，并确认它允许本站跨域访问。', 'This data endpoint cannot be read. Check the address and that it allows this site (CORS).'],
  noProvider: ['读不到身份服务的配置。请检查它的地址，并确认它允许本站跨域访问。', 'The identity provider’s configuration cannot be read. Check its address and that it allows this site (CORS).'],
  unsupported: ['这个身份服务不支持授权码加 PKCE（S256）。', 'This provider does not support the authorization code flow with PKCE (S256).'],
  stale: ['这次登录已过期，请重新开始。', 'This sign-in has expired. Start again.'],
  denied: ['身份服务取消了登录。', 'The provider cancelled the sign-in.'],
  rejected: ['登录结果没有通过校验，没有发送给数据端。', 'The sign-in did not pass verification. Nothing was sent to the data endpoint.'],
  notListed: ['你已登录，但不在数据端的名单里。把这个 sub 加进 SIREN_ALLOWED_SUBJECTS：', 'You are signed in but not on the access list. Add this subject to SIREN_ALLOWED_SUBJECTS: '],
  refused: ['数据端没有接受这次登录。', 'The data endpoint did not accept this sign-in.'],
  expired: ['登录已到期。已读到的数据还在，要刷新请重新登录。', 'Your sign-in has expired. Loaded data stays; sign in again to refresh.'],
  again: ['重新登录', 'Sign in again'], failed: ['出错了，请重试。', 'Something went wrong. Try again.'],
};
const PENDING = 'siren.connect.pending', LAST = 'siren.connect.last';
const $ = (s) => document.querySelector(s);
const zh = { on: /^zh/i.test(navigator.language) };
const t = (key) => T[key][zh.on ? 0 : 1];
const here = new URL('./', location.href); here.search = here.hash = '';

class Refused extends Error { constructor(key, detail = '') { super(key); this.key = key; this.detail = detail; } }
const loopback = (u) => ['localhost', '127.0.0.1'].includes(u.hostname);
const safe = (u) => u.protocol === 'https:' || (u.protocol === 'http:' && loopback(u));
const options = (issuer) => ({ signal: () => AbortSignal.timeout(15000), [oauth.allowInsecureRequests]: loopback(new URL(issuer)) });
const quiet = () => ({ credentials: 'omit', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15000) });
const hash = oauth.calculatePKCECodeChallenge;      // base64url(SHA-256(text))

function parseAddress(text) {
  const raw = text.trim();
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { throw new Refused('badAddress'); }
  if (!safe(u) || u.username || u.password || u.search || u.hash || u.pathname !== '/') throw new Refused('badAddress');
  return u.origin;
}

async function describe(origin) {
  let doc;
  try {
    const res = await fetch(origin + '/.well-known/siren.json', quiet());
    if (!res.ok) throw Error();
    doc = await res.json();
    if (doc.version !== 1 || typeof doc.client_id !== 'string' || !doc.client_id || !safe(new URL(doc.issuer))) throw Error();
  } catch { throw new Refused('noData'); }
  const as = await discover(doc.issuer);
  // A provider that does not name itself in its answer (RFC 9207) gets a callback address of its
  // own, so its answer cannot be passed off as another provider's.
  const callback = new URL(here);
  if (!as.authorization_response_iss_parameter_supported) callback.searchParams.set('idp', (await hash(as.issuer)).slice(0, 16));
  return { origin, issuer: as.issuer, client: doc.client_id, callback: callback.href, as };
}

async function discover(issuer) {
  const url = new URL(issuer);
  let as;
  try {
    const res = await fetch(issuer.replace(/\/$/, '') + '/.well-known/openid-configuration', quiet());
    as = await oauth.processDiscoveryResponse(url, res);
    if (as.issuer !== issuer) throw Error();
  } catch { throw new Refused('noProvider'); }
  const ok = (v) => { try { const u = new URL(v); return u.protocol === 'https:' || (loopback(url) && safe(u)); } catch { return false; } };
  if (![as.authorization_endpoint, as.token_endpoint, as.jwks_uri].every(ok) || !as.code_challenge_methods_supported?.includes('S256') ||
      (as.response_types_supported && !as.response_types_supported.includes('code'))) throw new Refused('unsupported');
  return as;
}

async function signIn({ origin, issuer, client, callback, as }) {
  // The nonce comes back inside the signed token. Deriving it from the data address ties the
  // token to that endpoint: another endpoint that receives it cannot use it there.
  const binding = oauth.generateRandomNonce();
  const pending = { origin, issuer, client, callback, binding, state: oauth.generateRandomState(), verifier: oauth.generateRandomCodeVerifier() };
  const url = new URL(as.authorization_endpoint);
  for (const [k, v] of Object.entries({ client_id: client, redirect_uri: callback, response_type: 'code', scope: 'openid', state: pending.state,
    nonce: await hash(origin + '\n' + binding), code_challenge: await hash(pending.verifier), code_challenge_method: 'S256' })) url.searchParams.set(k, v);
  sessionStorage.setItem(PENDING, JSON.stringify(pending));
  try { localStorage.setItem(LAST, origin); } catch { /* not remembered */ }
  location.assign(url);
}

async function finish(params) {
  let p = null;
  try { p = JSON.parse(sessionStorage.getItem(PENDING)); } catch { /* treated as missing */ }
  sessionStorage.removeItem(PENDING);
  if (!p || p.state !== params.get('state')) throw new Refused('stale');
  if (new URL(p.callback).searchParams.get('idp') !== params.get('idp')) throw new Refused('rejected');
  const as = await discover(p.issuer), client = { client_id: p.client }, opts = options(p.issuer);
  try {
    const answer = oauth.validateAuthResponse(as, client, params, p.state);
    const res = await oauth.authorizationCodeGrantRequest(as, client, oauth.None(), answer, p.callback, p.verifier, opts);
    const tokens = await oauth.processAuthorizationCodeResponse(as, client, res, { expectedNonce: await hash(p.origin + '\n' + p.binding), requireIdToken: true });
    await oauth.validateApplicationLevelSignature(as, res, opts);
    return { origin: p.origin, binding: p.binding, token: tokens.id_token, exp: oauth.getValidatedIdTokenClaims(tokens).exp };
  } catch (e) {
    console.warn('Sign-in refused:', e.code || e.name);
    throw new Refused(e instanceof oauth.AuthorizationResponseError && e.error === 'access_denied' ? 'denied' : 'rejected');
  }
}

// --- page
let found = null, busy = '', error = null;
function render() {
  document.documentElement.lang = zh.on ? 'zh-CN' : 'en';
  document.title = t('title') + ' | Siren';
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  $('[data-lang]').textContent = zh.on ? 'English' : '简体中文';
  $('[data-busy]').hidden = !busy; $('[data-busy]').textContent = busy && t(busy);
  $('[data-error]').hidden = !error; $('[data-error]').textContent = error ? t(error.key) + error.detail : '';
  $('[data-step=address]').hidden = !!found; $('[data-step=confirm]').hidden = !found;
  document.querySelectorAll('#own form button, [data-go]').forEach((b) => { b.disabled = !!busy; });
  if (!found) return;
  for (const [k, v] of [['issuer', found.issuer], ['origin', found.origin], ['client', found.client], ['callback', found.callback]]) $(`[data-${k}]`).textContent = v;
  $('[data-go]').textContent = t('go');
}
async function attempt(key, work) {
  if (busy) return;
  error = null; busy = key; render();
  try { await work(); } catch (e) {
    if (!(e instanceof Refused)) console.error(e);
    error = e instanceof Refused ? e : new Refused('failed');
  }
  busy = ''; render();
}

const load = (src, type) => new Promise((done, fail) => {
  const s = Object.assign(document.createElement('script'), { src, onload: done, onerror: fail });
  if (type) s.type = type;
  document.body.append(s);
});
async function open(session) {
  // One small read first: an account that is not on the list should see why, not an empty page.
  const headers = { Authorization: 'Bearer ' + session.token, 'Siren-Binding': session.binding };
  let res;
  try { res = await fetch(session.origin + '/v1/views/signals?range=1h', { ...quiet(), signal: AbortSignal.timeout(60000), headers }); } catch { throw new Refused('noData'); }
  if (res.status === 403) throw new Refused('notListed', String((await res.json().catch(() => ({}))).subject ?? '').slice(0, 255));
  if (res.status === 401) throw new Refused('refused');
  // Any other answer, such as no metrics yet, is for the data page to explain.
  const leave = () => location.replace(here);
  const ended = () => { const bar = $('#own-bar'); bar.hidden = false; bar.children[0].textContent = t('expired'); bar.children[1].textContent = t('again'); bar.children[1].onclick = leave; };
  setSource({ ...session, refused: (status) => { if (status === 401) ended(); } });
  setTimeout(ended, Math.max(0, Math.min(session.exp * 1000 - Date.now(), 2 ** 31 - 1)));
  window.OWN = { leave };
  $('#own').hidden = true; $('#term').hidden = false; document.documentElement.lang = 'zh-CN';
  const v = new URL(import.meta.url).search;
  await load('/lightweight-charts-5.3.js'); await load('/siren-verify.js'); await load('/terminal/data.mjs' + v, 'module');
  for (const f of ['base', 'legend', 'views', 'app']) await load(`/terminal/${f}.js${v}`);
}

const form = $('#own form');
form.onsubmit = (e) => { e.preventDefault(); attempt('connecting', async () => { found = await describe(parseAddress(form.elements.address.value)); }); };
$('[data-go]').onclick = () => attempt('connecting', () => signIn(found));
$('[data-back]').onclick = () => { found = null; error = null; render(); form.elements.address.focus(); };
$('[data-lang]').onclick = () => { zh.on = !zh.on; render(); };
window.addEventListener('pageshow', (e) => { if (e.persisted) { busy = ''; render(); } });
try { form.elements.address.value = localStorage.getItem(LAST) || ''; } catch { /* blocked */ }

// Another site's page must not frame the sign-in.
if (window.top === window.self) {
  const params = new URLSearchParams(location.search);
  if (location.search) history.replaceState(null, '', here);       // keep the code out of history
  $('#own').hidden = false; render();
  if (params.has('state') && (params.has('code') || params.has('error'))) await attempt('finishing', async () => open(await finish(params)));
}
