import assert from 'node:assert/strict';
import worker from '../src/_worker.js';
const base='https://srn.observer';
const req=(path,opt)=>worker.fetch(new Request(base+path,opt),{});
// Signing in starts at the BiziOps picker, which returns to /auth/start with a source.
const cookieOf=(res,key)=>res.headers.getSetCookie().find(v=>v.startsWith('__Host-srn-'+key+'=')).split(';')[0];
const chosen=async(path,opt={})=>{
  const asked=await req(path,opt);
  const to=new URL(asked.headers.get('location'));
  assert.equal(to.origin+to.pathname,'https://bzops.net/login/');
  assert.equal(to.searchParams.get('client'),'siren-web');
  return req('/auth/start?source=re8ch&return_to=/',{headers:{Cookie:cookieOf(asked,'dest')}});
};
const asked=await req('/auth/login?view=corr',{headers:{'Accept-Language':'zh-CN'}});
assert.equal(new URL(asked.headers.get('location')).searchParams.get('lang'),'zh-CN');
for(const bad of ['','?source=other','?source=__proto__','?source=constructor']){
  const refused=await req('/auth/start'+bad);
  assert.equal(refused.status,400);assert.equal(refused.headers.get('location'),null);
}
const r=await chosen('/auth/login?view=corr');
const target=new URL(r.headers.get('location'));
assert.equal(target.origin,'https://db-rw.re8ch.com');
assert.equal(target.searchParams.get('redirect_uri'),base+'/auth/callback');
const flow=r.headers.get('set-cookie');
assert.match(flow,/HttpOnly; SameSite=Lax/);
const headers={Cookie:flow.split(';')[0]};
assert.match((await req('/auth/callback?code=123&state=invalid',{headers})).headers.get('location'),/error/);
assert.deepEqual(await (await req('/auth/session')).json(),{defaultSource:'biziops',user:null});
// The navigator's own link opens the picker too, never a provider.
assert.equal(new URL((await req('/auth/start?source=biziops&return_to=/en/')).headers.get('location')).origin,'https://bzops.net');
assert.equal((await req('/auth/logout',{method:'POST',headers:{Origin:'https://other.test'}})).status,405);
globalThis.fetch=async (url,opts)=>{
  assert.equal(opts.redirect,'manual');
  if(url.endsWith('/token')){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(new URLSearchParams(opts.body).get('code_verifier')));
    assert.equal(Buffer.from(bytes).toString('base64url'),target.searchParams.get('code_challenge'));
    return Response.json({access_token:'opaque',expires_in:300});
  }
  assert.equal(opts.headers.Authorization,'Bearer opaque');
  return Response.json({sub:'upstream-id',email:'sample@example.test',email_verified:true});
};
const cb=await req('/auth/callback?code=test&state='+target.searchParams.get('state'),{headers});
assert.equal(cb.headers.get('location'),'/?view=corr');
const session=cb.headers.getSetCookie().find(v=>v.startsWith('__Host-srn-session'));
assert.match(session,/Secure; HttpOnly/);
const who=await req('/auth/session',{headers:{Cookie:session.split(';')[0]}});
assert.equal(who.status,200);
const shown=await who.text();
assert.doesNotMatch(shown,/opaque|upstream-id/);
assert.equal(JSON.parse(shown).user.subject,JSON.parse(shown).id);
assert.equal(JSON.parse(shown).user.name,'sample@example.test');
const existing={headers:{Cookie:session.split(';')[0]}};
const direct=await req('/auth/login?view=heat&board=abc&continue=https://other.test',existing);
assert.equal(direct.headers.get('location'),'/?view=heat&board=abc');
assert.equal(direct.headers.get('set-cookie'),null);
const bridge='https://grafana.service.re8ch.com/grafana/public/siren/index.html?view=live-v1';
assert.equal((await req('/auth/login?continue=bridge',existing)).headers.get('location'),bridge);
const start=await chosen('/auth/login?continue=bridge');
const state=new URL(start.headers.get('location')).searchParams.get('state');
const authFetch=globalThis.fetch;
globalThis.fetch=(url,opts)=>url.endsWith('/token')?Response.json({access_token:'opaque',expires_in:300}):authFetch(url,opts);
const bridged=await req('/auth/callback?code=test&state='+state,{headers:{Cookie:start.headers.get('set-cookie').split(';')[0]}});
assert.equal(bridged.headers.get('location'),bridge);
assert.ok(bridged.headers.getSetCookie().some(v=>v.startsWith('__Host-srn-session')));
// A tampered or missing destination falls back to the live view.
for(const Cookie of ['','__Host-srn-dest=//evil.test..site']){
  const plain=await req('/auth/start?source=re8ch',{headers:{Cookie}});
  assert.equal(cookieOf(plain,'flow').split('.')[2],'live');
}
// Siren views proxy: anonymous requests go without credentials and may be
// cached; signed-in requests carry the session and are never shared.
{
  const seen=[];
  globalThis.fetch=async (url,opts)=>{
    seen.push([url,opts]);
    const signed=!!opts.headers.Authorization;
    return new Response(JSON.stringify({evidenceClass:signed?'authenticated':'live-anonymized',series:[]}),
      {headers:{'Content-Type':'application/json','X-Siren-Mode':signed?'private':'public'}});
  };
  const anon=await req('/api/siren/views/triage?range=24h');
  assert.equal(anon.status,200);
  assert.equal(anon.headers.get('x-siren-mode'),'public');
  assert.match(anon.headers.get('cache-control'),/public/);
  assert.equal(seen[0][0],'https://siren.service.re8ch.com/v1/views/triage?range=24h');
  assert.equal(seen[0][1].headers.Authorization,undefined);
  const mine=await req('/api/siren/views/nodes?range=6h',{headers:{Cookie:'__Host-srn-session=opaque'}});
  assert.equal(mine.headers.get('x-siren-mode'),'private');
  assert.match(mine.headers.get('cache-control'),/private, no-store/);
  assert.equal(seen[1][1].headers.Authorization,'Bearer opaque');
  assert.equal(seen[1][1].cf,undefined);
  // The alias reads the same source, and never sends the browser's Origin on.
  const other='https://observable.re8ch.com';
  const same=await worker.fetch(new Request(other+'/api/siren/views/triage?range=24h',{headers:{Origin:other}}),{});
  assert.equal(same.status,200);
  assert.equal(seen[2][0],seen[0][0]);
  assert.deepEqual(Object.keys(seen[2][1].headers),['Accept']);
  for(const path of ['/','/?view=live','/auth/login?view=live']){
    const moved=await worker.fetch(new Request(other+path,{headers:{Accept:'text/html'}}),{});
    assert.equal(moved.status,308);
    assert.equal(moved.headers.get('location'),base+path);
  }
  assert.equal((await req('/api/siren/views/up?range=6h')).status,400);
  assert.equal((await req('/api/siren/views/triage?range=30d')).status,400);
  globalThis.fetch=async ()=>new Response('<html>',{status:502,headers:{'Content-Type':'text/html'}});
  assert.equal((await req('/api/siren/views/triage')).status,503);
}
// Old view links open the data page or the live home; Grafana boards have a page of their own.
{
  const env={ASSETS:{fetch:r=>new Response(new URL(r.url).pathname)}};
  const page=async path=>(await worker.fetch(new Request(base+path),env)).text();
  for(const v of ['over','heat','screen','chart','multi','cal','def','corr','relay','desk'])
    assert.equal(await page('/?view='+v),'/live',v);
  for(const v of ['live','charts','monster'])for(const [lang,to] of [['zh-CN,zh;q=0.9','/zh-CN/'],['zh-TW','/zh-TW/'],['ja','/ja/'],['de','/en/'],['','/en/']]){
    const moved=await worker.fetch(new Request(base+'/?view='+v,{headers:{'Accept-Language':lang}}),env);
    assert.equal(moved.status,302);assert.equal(moved.headers.get('location'),to);
  }
  assert.equal(await page('/?view=boards'),'/boards');
  assert.equal(await page('/?view=charts&board=abc'),'/boards');
  globalThis.fetch=authFetch;
  assert.equal((await req('/auth/login?view=unknown',existing)).headers.get('location'),'/?view=live');
}
console.log('worker tests passed');
