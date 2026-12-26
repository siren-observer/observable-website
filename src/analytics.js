(() => {
  const config = __RE8CH_ANALYTICS_CONFIG__;
  if (!config.enabled) return;
  const test = (location.searchParams || new URLSearchParams(location.search)).has('re8ch_qa');
  if (test) {
    for (const link of document.querySelectorAll?.('a[href$="/pricing/"]') || []) {
      const url = new URL(link.href);
      if (url.origin !== location.origin) continue;
      url.searchParams.set('re8ch_qa', '1');
      link.href = url.href;
    }
  }
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  if (document.getElementById && !document.getElementById('re8ch-journey-script') &&
      ['pilrs.org','srn.observer','stsil.com','cluster.re8ch.com','observable.re8ch.com','image.re8ch.com'].includes(location.hostname) &&
      /^\/(?:[a-z]{2,3}(?:-[a-z]{2,4})?\/?)?$/i.test(location.pathname)) {
    const journey = document.createElement('script');
    journey.id = 're8ch-journey-script';
    journey.src = 'https://re8ch.com/cdn/analytics/journey-v1.js';
    journey.referrerPolicy = 'no-referrer';
    document.head.append(journey);
  }

  const pricing = /\/pricing\/$/.test(location.pathname);
  if (!test && !pricing && config.cloudflareToken) {
    const beacon = document.createElement('script');
    beacon.defer = true;
    beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    beacon.dataset.cfBeacon = JSON.stringify({ token: config.cloudflareToken, spa: false });
    document.head.append(beacon);
  }

  const posthog = config.posthogToken && config.posthogHost;
  if (!posthog && !config.ga4MeasurementId) return;

  function enable() {
    const page = location.origin + location.pathname;
    const fields = { site_id: config.siteId, page_locale: document.documentElement.lang };
    const pageId = crypto.randomUUID();
    const slot = 'siren.campaign.v1';
    function approved({source, medium, campaign, creative}) {
      if (['google','reddit','linkedin','chatgpt'].includes(source) && medium === 'cpc' &&
          campaign === 'siren_us_v1' && ['timeline_A','timeline_B'].includes(creative))
        return {source, medium, campaign, creative};
    }
    function campaignTags() {
      if (location.hostname !== 'srn.observer') return;
      const p = location.searchParams || new URLSearchParams(location.search);
      const keys = ['source','medium','campaign','content'].map(k => p.getAll('utm_' + k));
      const [[source],[medium],[campaign],[creative]] = keys;
      let tags = keys.every(k => k.length === 1) && approved({source,medium,campaign,creative});
      try {
        const prior = sessionStorage.getItem(slot);
        sessionStorage.removeItem(slot);
        if (pricing && !location.search && prior) {
          const saved = JSON.parse(prior);
          if (saved.expires > Date.now() && saved.expires <= Date.now() + 900000) tags = approved(saved);
        }
        if (!pricing && tags) sessionStorage.setItem(slot, JSON.stringify({...tags,expires:Date.now()+900000}));
      } catch { /* Optional session storage may be disabled. */ }
      return tags || {};
    }
    const tags = test ? {} : campaignTags() || {};
    Object.assign(fields, tags);
    if (!test && config.ga4MeasurementId) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('consent', 'default', {
        analytics_storage: 'denied', ad_storage: 'denied',
        ad_user_data: 'denied', ad_personalization: 'denied',
      });
      window.gtag('js', new Date());
      window.gtag('config', config.ga4MeasurementId, {
        ...fields, page_location: page, page_referrer: '',
        allow_google_signals: false, allow_ad_personalization_signals: false,
      });
      const tag = document.createElement('script');
      tag.async = true;
      tag.referrerPolicy = 'no-referrer';
      tag.src = location.hostname === 'srn.observer' && config.ga4MeasurementId === 'G-C567NVK2ZQ'
        ? '/ga4/'
        : 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(config.ga4MeasurementId);
      document.head.append(tag);
    }

    function capture(event, extra = {}) {
      if (!posthog) return;
      fetch('https://metrics.re8ch.com/capture/', {
        method: 'POST', credentials: 'omit', redirect:'error', referrerPolicy: 'no-referrer', keepalive: true,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          api_key: config.posthogToken, event,
          properties: {
            ...fields, ...extra, is_test: test, measurement_version: 'siren-page-v2',
            $session_id:pageId, distinct_id: pageId, $process_person_profile: false,
            $geoip_disable: true, $host: location.host, $pathname: location.pathname, $current_url: page,
          },
        }),
      }).catch(() => {});
    }
    // The shared journey widget may have measured this page under its own opt-in.
    if (posthog && !window.re8chPageMeasured) {
      window.re8chPageMeasured = true;
      capture('$pageview');
    }
    function signal(name, extra = {}) {
      if (!test && config.ga4MeasurementId) window.gtag('event', name, {...fields, ...extra});
      capture(name, extra);
    }
    if (pricing) signal('pricing_viewed');
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
      const target = event.target.closest?.('a[href]');
      if (target?.protocol === 'mailto:') return signal('contact_intent');
      if (!pricing || !target) return;
      const plan = ['siren-monthly-v1','siren-usage-v1'].find(p => target.href === 'https://auth.re8ch.com/?plan=' + p);
      if (!plan) return;
      signal('plan_selected', {plan});
      // The opaque, single-use receipt is never an identity or payment claim.
      if (test || !config.pricingHandoff || location.origin !== 'https://srn.observer' ||
          !event.isTrusted || event.button !== 0 || event.ctrlKey || event.shiftKey || event.altKey ||
          event.metaKey || !event.cancelable || (target.target && target.target !== '_self')) return;
      event.preventDefault();
      handoff(plan);
    });
    let pending = false;
    async function handoff(plan) {
      if (pending) return;
      pending = true;
      let url = 'https://auth.re8ch.com/?plan=' + plan;
      try {
        const result = await fetch('/api/siren/pricing-intent', {
          method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
          headers: {'Content-Type':'application/json'}, body: JSON.stringify({plan, ...tags}),
          signal: AbortSignal.timeout(900),
        });
        const receipt = result.ok && (await result.json()).receipt;
        if (/^[a-zA-Z0-9_-]{43}$/.test(receipt) && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1')
          url += '#siren-intent=' + receipt;
      } catch { /* Optional measurement must not block a purchase. */ }
      pending = false;
      location.assign(url);
    }
  }

  function addControl() {
    const button = document.createElement('button');
    button.type = 'button';
    button.lang = 'en';
    button.textContent = pricing
      ? 'Allow Google Analytics and PostHog for pricing and plan clicks, and confirm arrival at User Hub'
      : 'Allow Google Analytics and PostHog for this page and contacts; keep approved campaign tags in this tab for 15 minutes';
    button.addEventListener('click', () => {
      if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
      button.disabled = true;
      button.textContent = 'Optional analytics enabled for this page only';
      enable();
    }, { once: true });
    document.body.append(button);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addControl, { once: true });
  else addControl();
})();
