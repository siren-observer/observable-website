const site='https://srn.observer';
// The alias answers the same data; its pages and sign-in move to the main site.
const alias='https://observable.re8ch.com';
// BiziOps asks which identity provider to use, then sends the browser to
// /auth/start?source=<id>. This site keeps its own PKCE state, callback and session.
const picker='https://bzops.net/login/';
const pickerClient='siren-web';
// Providers registered for this site. The session cookie does not name its provider,
// and ops-lens accepts RE8CH tokens only: a second entry has to settle both first.
const sources={re8ch:{issuer:'https://db-rw.re8ch.com/auth/v1',client:'c48dfaa0-de0e-45c2-b213-1d60776874ef'}};
// Not a provider itself: it opens the picker, so no provider is chosen for the visitor.
const defaultSource='biziops';
const {issuer}=sources.re8ch;
const callback=site+'/auth/callback';
const bridge='https://grafana.service.re8ch.com/grafana/public/siren/index.html?view=live-v1';
const destination=(view,board,mode)=>mode==='bridge'?bridge:'/?view='+view+(board?'&board='+encodeURIComponent(board):'');
// The second line is the previous pages; the data page maps them to a view.
// The live scene is the home page now, in the reader's language.
const home=request=>{const l=request.headers.get('Accept-Language')||'';return /^zh-(tw|hk|mo|hant)/i.test(l)?'/zh-TW/':/^zh/i.test(l)?'/zh-CN/':/^ja/i.test(l)?'/ja/':'/en/';};
const homeViews=['live','charts','monster'];
const views=['live','over','heat','screen','chart','multi','cal','def','boards',
  'desk','charts','corr','monster','relay'];
// Every Siren page reads /api/siren/views/<view>; the worker forwards to ops-lens
// with the visitor's session when there is one. Anonymous answers carry HMAC
// handles only and are cached at the edge for 30 seconds.
const sirenApi='https://siren.service.re8ch.com';
const sirenViews=['signals','triage','nodes','workloads','alerts','strands','scheduling'];
const sirenRanges=['1h','6h','24h','7d'];
async function sirenView(request,url){
  const view=url.pathname.slice('/api/siren/views/'.length);
  const range=url.searchParams.get('range')||'6h';
  if(request.method!=='GET'||!sirenViews.includes(view)||!sirenRanges.includes(range))
    return Response.json({error:'unknown view'},{status:400,headers:secure});
  const token=request.headers.get('Cookie')?.split(/;\s*/).find(v=>v.startsWith('__Host-srn-session='))?.split('=')[1];
  const target=sirenApi+'/v1/views/'+view+'?range='+range;
  let upstream;
  try{
    upstream=token
      ?await fetch(target,{headers:{Authorization:'Bearer '+token,Accept:'application/json'},redirect:'manual'})
      :await fetch(target,{headers:{Accept:'application/json'},redirect:'manual',cf:{cacheTtl:30,cacheEverything:true}});
  }catch{return Response.json({error:'view unavailable'},{status:503,headers:secure});}
  const mode=upstream.headers.get('X-Siren-Mode')||'public';
  if(!upstream.ok||!(upstream.headers.get('Content-Type')||'').startsWith('application/json'))
    return Response.json({error:'view unavailable'},{status:upstream.status===400?400:503,headers:secure});
  // A cached anonymous answer must never be mistaken for a signed-in one.
  const shared=mode==='public'&&!token;
  return new Response(upstream.body,{status:200,headers:{'Content-Type':'application/json; charset=utf-8','X-Siren-Mode':mode,
    'Cache-Control':shared?'public, max-age=30':'private, no-store','Vary':'Cookie','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const digest=text=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)).then(encode);
const random=()=>encode(crypto.getRandomValues(new Uint8Array(32)));
const cookie=(key,value,ttl)=>'__Host-srn-'+key+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+ttl;
const secure={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff'};
async function profile(token) {
  if (!token) return null;
  const res=await fetch(issuer+'/oauth/userinfo',{headers:{Authorization:'Bearer '+token,'Cache-Control':'no-store'},redirect:'manual'});
  if (!res.ok) return null;
  const u=await res.json();
  if (!u.sub || !u.email || u.email_verified===false) return null;
  return {id:await digest('siren:'+issuer+':'+u.sub),email:u.email,name:u.name||u.email};
}
async function auth(request,url) {
  const headers=new Headers(secure);
  const get=key=>request.headers.get('Cookie')?.split(/;\s*/).find(v=>v.startsWith('__Host-srn-'+key+'='))?.split('=')[1];
  const set=(key,value,ttl)=>headers.append('Set-Cookie',cookie(key,value,ttl));
  const go=to=>{headers.set('Location',to);return new Response(null,{status:303,headers});};
  if (url.pathname==='/auth/logout' && request.method==='POST' && request.headers.get('Origin')===site) {
    set('session','',0);set('flow','',0);set('dest','',0);return new Response(null,{status:204,headers});
  }
  if (request.method!=='GET') return new Response(null,{status:405,headers});
  const q=url.searchParams;
  // The shared navigator signs in with the default source that /auth/session names.
  if (url.pathname==='/auth/login' || (url.pathname==='/auth/start' && q.get('source')===defaultSource)) {
    const view=views.includes(q.get('view'))?q.get('view'):'live';
    const board=/^[-_a-zA-Z0-9]{1,80}$/.test(q.get('board')||'')?q.get('board'):'';
    const mode=q.get('continue')==='bridge'?'bridge':'site';
    if(await profile(get('session')))return go(destination(view,board,mode));
    // The picker carries no destination, so it waits here until the browser is back.
    set('dest',[view,board,mode].join('.'),600);
    const lang=/^zh/i.test(request.headers.get('Accept-Language')||'')?'zh-CN':'en';
    return go(picker+'?'+new URLSearchParams({client:pickerClient,lang}));
  }
  if (url.pathname==='/auth/start') {
    const id=q.get('source')||'';
    if(!Object.hasOwn(sources,id))return Response.json({error:'unknown_source'},{status:400,headers});
    const source=sources[id],verifier=random(),state=random();
    const kept=(get('dest')||'').split('.');
    const [view,board,mode]=views.includes(kept[0])?kept:['live','','site'];
    set('flow',[state,verifier,view,board,mode].join('.'),600);
    return go(source.issuer+'/oauth/authorize?'+new URLSearchParams({client_id:source.client,redirect_uri:callback,
      response_type:'code',scope:'openid profile email',state,code_challenge_method:'S256',code_challenge:await digest(verifier)}));
  }
  if (url.pathname==='/auth/callback') {
    const [state,verifier,view,board,mode]=(get('flow')||'').split('.');
    set('flow','',0);set('dest','',0);
    if (!state || !verifier || state!==q.get('state') || !views.includes(view) || !q.get('code'))
      return go('/?view=live&error=authorization');
    const token=await fetch(issuer+'/oauth/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'authorization_code',client_id:sources.re8ch.client,code_verifier:verifier,
        redirect_uri:callback,code:q.get('code')}).toString()});
    if (!token.ok) return go('/?view='+view+'&error=exchange');
    const {access_token,expires_in}=await token.json();
    if (!await profile(access_token)) return go('/?view='+view+'&error=profile');
    set('session',access_token,Math.min(3600,Number(expires_in)||900));
    return go(destination(view,board,mode));
  }
  if (url.pathname==='/auth/session') {
    const user=await profile(get('session'));
    return Response.json({...user,defaultSource,user:user&&{subject:user.id,name:user.name,email:user.email}},{headers});
  }
  return new Response(null,{status:404,headers});
}
const PRODUCT = 'observable';
const ENDPOINTS = new Map([
  ['/api/public/observable.json', 'observable.json'],
  ['/api/public/catalog.json', 'catalog.json'],
]);

const allowedOrigins = new Set([
  'https://re8ch.com',
  'https://www.re8ch.com',
  'https://stsil.com',
  'https://srn.observer',
  'https://image.re8ch.com',
  'https://image-website-16t.pages.dev',
  'https://cluster.re8ch.com',
  'https://cluster-website-6cl.pages.dev',
  'https://observable.re8ch.com',
  'https://observable-website.pages.dev',
  'https://anysiteonearth.re8ch.com',
  'https://ledger.re8ch.com',
  'https://anycam.re8ch.com',
  'https://phonaid.com',
]);

function corsHeaders(request) {
  const origin = request.headers.get('Origin');
  const headers = {
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
  if (origin && allowedOrigins.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function staleSnapshot(product, reason = 'latest public snapshot unavailable') {
  return {
    schemaVersion: '2026-06-public-product-data-v1',
    product,
    generatedAt: new Date().toISOString(),
    ttlSeconds: 60,
    stale: true,
    sourceWindow: 'unavailable',
    summary: {},
    quality: { status: 'unavailable', reason },
    anonymousItems: [],
  };
}

function jsonResponse(request, body, init = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'public, max-age=60, stale-while-revalidate=600',
      ...corsHeaders(request),
      ...(init.headers || {}),
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.origin === site && ["/api/siren/pricing-intent","/api/siren/pricing-arrival"].includes(url.pathname))
      return pricingIntent(request, env, url).catch(() => new Response(null, {status:503,headers:secure}));
    if (url.origin===site && url.pathname.startsWith('/auth/')) {
      try {return await auth(request,url);}
      catch {return new Response('Identity provider unavailable. Retry from srn.observer.',{status:503,headers:secure});}
    }
    if ([site,alias].includes(url.origin) && url.pathname.startsWith('/api/siren/views/')) return sirenView(request,url);
    if (url.origin===site && url.pathname==='/' && homeViews.includes(url.searchParams.get('view')) && !url.searchParams.has('board'))
      return new Response(null,{status:302,headers:{Location:home(request),Vary:'Accept-Language','Cache-Control':'no-store'}});
    if (url.origin===site && (url.pathname==='/live' || url.pathname==='/boards' || (url.pathname==='/' && views.includes(url.searchParams.get('view'))))) {
      // A link that names a Grafana board always means the board page.
      const boards=url.pathname==='/boards'||url.searchParams.get('view')==='boards'||url.searchParams.has('board');
      const asset=await env.ASSETS.fetch(new Request(site+(boards?'/boards':'/live')));
      return new Response(asset.body,{status:asset.status,headers:{...secure,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':"default-src 'none'; script-src 'self' https://brand-assets.re8ch.com; style-src 'self' https://brand-assets.re8ch.com 'unsafe-inline'; img-src 'self' https://brand-assets.re8ch.com data: blob:; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
    }
    // Preserve API endpoints, preflight and non-navigation requests on the alias.
    if (url.origin === alias && ['GET','HEAD'].includes(request.method)
        && !url.pathname.startsWith('/api/') && (request.headers.get('Accept') || '').includes('text/html')) {
      url.hostname = 'srn.observer';
      return Response.redirect(url.toString(), 308);
    }
    if (url.hostname === 'srn.observer' && ['GET','HEAD'].includes(request.method) &&
        /^\/grafana\/d\/[-_a-zA-Z0-9]{1,80}\/[-_a-zA-Z0-9]+\/?$/.test(url.pathname)) {
      const view = await env.ASSETS.fetch(new Request(new URL('/native-view',url),{method:request.method}));
      const headers = new Headers(view.headers);
      headers.set('Cache-Control','private, no-store');
      headers.set('Referrer-Policy','no-referrer');
      headers.set('X-Frame-Options','DENY');
      headers.set('Content-Security-Policy', "default-src 'none'; img-src blob:; style-src 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
      return new Response(view.body,{status:view.status,headers});
    }
    if (request.method === 'OPTIONS' && ENDPOINTS.has(url.pathname)) {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const key = ENDPOINTS.get(url.pathname);
    if (!key || request.method !== 'GET') {
      return env.ASSETS.fetch(request);
    }

    if (!env.PRODUCT_PUBLIC_DATA) {
      return jsonResponse(request, staleSnapshot(key === 'catalog.json' ? 'catalog' : PRODUCT, 'R2 binding unavailable'));
    }

    try {
      const object = await env.PRODUCT_PUBLIC_DATA.get(key);
      if (!object) {
        return jsonResponse(request, staleSnapshot(key === 'catalog.json' ? 'catalog' : PRODUCT, 'snapshot object unavailable'));
      }

      return new Response(object.body, {
        headers: {
          'content-type': object.httpMetadata?.contentType || 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=60, stale-while-revalidate=600',
          ...corsHeaders(request),
        },
      });
    } catch (error) {
      return jsonResponse(request, staleSnapshot(key === 'catalog.json' ? 'catalog' : PRODUCT, error?.message || 'snapshot read failed'));
    }
  },
};

// Optional, anonymous checkout arrival measurement. Only a digest is persisted.
// A receipt proves a single visit, never payment, identity, or entitlement.
async function pricingIntent(request, env, url) {
  const hub = 'https://auth.re8ch.com';
  const redeem = url.pathname === '/api/siren/pricing-arrival';
  const origin = redeem ? hub : site;
  const headers = {...secure, Vary:'Origin', 'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Headers':'Content-Type', 'Access-Control-Allow-Methods':'POST'};
  const empty = status => new Response(null,{status,headers});
  if (url.search || request.headers.get('Origin') !== origin ||
      request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') return empty(403);
  if (request.method === 'OPTIONS') return empty(204);
  if (request.method !== 'POST' || request.headers.get('content-type') !== 'application/json' ||
      !/^[1-9]\d{0,2}$/.test(request.headers.get('content-length') || '')) return empty(400);
  const db = env.SIREN_PRICING_INTENTS;
  if (!db) return empty(503);
  const body = await request.json().catch(()=>null);
  if (!body || !['siren-monthly-v1','siren-usage-v1'].includes(body.plan)) return empty(400);
  const now = Math.floor(Date.now()/1000);
  if (redeem) {
    if (Object.keys(body).length !== 2 || typeof body.receipt !== 'string' ||
        !/^[A-Za-z0-9_-]{43}$/.test(body.receipt)) return empty(400);
    const update = await db.prepare('UPDATE pricing_intents SET arrived=? WHERE token_hash=? AND plan=? AND expires>? AND arrived IS NULL')
      .bind(now, await digest(body.receipt), body.plan, now).run();
    return empty(update.meta.changes === 1 ? 204 : 409);
  }
  const tagged = Object.keys(body).length > 1;
  if (tagged && (Object.keys(body).length !== 5 || !['google','reddit','linkedin','chatgpt'].includes(body.source) ||
      body.medium !== 'cpc' || body.campaign !== 'siren_us_v1' || !['timeline_A','timeline_B'].includes(body.creative))) return empty(400);
  const receipt = random();
  await db.batch([
    db.prepare('DELETE FROM pricing_intents WHERE expires <= ?').bind(now-86400),
    db.prepare('INSERT INTO pricing_intents(token_hash,plan,source,campaign,creative,issued,expires) VALUES(?,?,?,?,?,?,?)')
      .bind(await digest(receipt),body.plan,body.source ?? null,body.campaign ?? null,body.creative ?? null,now,now+60),
  ]);
  return Response.json({receipt},{headers});
}
