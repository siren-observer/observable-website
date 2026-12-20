import assert from 'node:assert/strict';
import worker from '../src/_worker.js';
const base='https://srn.observer';
const req=(path,opt)=>worker.fetch(new Request(base+path,opt),{});
const r=await req('/auth/login?view=corr');
const target=new URL(r.headers.get('location'));
assert.equal(target.origin,'https://db-rw.re8ch.com');
assert.equal(target.searchParams.get('redirect_uri'),base+'/auth/callback');
const flow=r.headers.get('set-cookie');
assert.match(flow,/HttpOnly; SameSite=Lax/);
const headers={Cookie:flow.split(';')[0]};
assert.match((await req('/auth/callback?code=123&state=invalid',{headers})).headers.get('location'),/error/);
assert.equal((await req('/auth/session')).status,401);
assert.equal((await req('/auth/logout',{method:'POST',headers:{Origin:'https://other.test'}})).status,405);
globalThis.fetch=async (url,opts)=>{
  assert.equal(opts.redirect,'manual');
  if(url.endsWith('/token')){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(new URLSearchParams(opts.body).get('code_verifier')));
    assert.equal(Buffer.from(bytes).toString('base64url'),target.searchParams.get('code_challenge'));
    return Response.json({access_token:'opaque',expires_in:300});
  }
  assert.equal(opts.headers.Authorization,'Bearer opaque');
  return Response.json({sub:'subject',email:'sample@example.test',email_verified:true});
};
const cb=await req('/auth/callback?code=test&state='+target.searchParams.get('state'),{headers});
assert.equal(cb.headers.get('location'),'/?view=corr');
const session=cb.headers.getSetCookie().find(v=>v.startsWith('__Host-srn-session'));
assert.match(session,/Secure; HttpOnly/);
const who=await req('/auth/session',{headers:{Cookie:session.split(';')[0]}});
assert.equal(who.status,200);
assert.doesNotMatch(await who.text(),/opaque|subject/);
