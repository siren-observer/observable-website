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
    // Preserve API endpoints, preflight and non-navigation requests on the alias.
    if (url.hostname === 'observable.re8ch.com' && ['GET','HEAD'].includes(request.method)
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
