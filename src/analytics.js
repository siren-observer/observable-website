(() => {
  const config = __RE8CH_ANALYTICS_CONFIG__;
  if (!config.enabled) return;

  const properties = {
    site_id: config.siteId,
    brand: config.brand,
    $current_url: window.location.origin + window.location.pathname,
    $host: window.location.host,
    $pathname: window.location.pathname,
  };

  if (config.ga4MeasurementId) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', config.ga4MeasurementId, {
      anonymize_ip: true,
      page_title: document.title,
      site_id: config.siteId,
      brand: config.brand,
    });
    document.addEventListener('click', (event) => {
      const link = event.target.closest?.('a[href]');
      if (event.defaultPrevented || link?.protocol !== 'mailto:') return;
      window.gtag('event', 'contact_intent', {
        site_id: config.siteId,
        page_locale: document.documentElement.lang,
      });
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(config.ga4MeasurementId)}`;
    document.head.append(script);
  }

  if (config.cloudflareToken) {
    const script = document.createElement('script');
    script.defer = true;
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js';
    script.dataset.cfBeacon = JSON.stringify({ token: config.cloudflareToken, spa: false });
    document.head.append(script);
  }

  if (config.posthogToken && config.posthogHost) {
    const consentKey = `re8ch.analytics.${config.siteId}.consent`;
    let choice = window.localStorage.getItem(consentKey);
    if (!choice) {
      choice = window.confirm(`Allow anonymous ${config.brand} page-view analytics in PostHog? No session replay, heatmaps, forms, or automatic interaction capture.`) ? 'granted' : 'denied';
      window.localStorage.setItem(consentKey, choice);
    }
    if (choice !== 'granted') return;
    const sessionKey = `re8ch.analytics.${config.siteId}.session`;
    let distinctId = window.sessionStorage.getItem(sessionKey);
    if (!distinctId) {
      distinctId = crypto.randomUUID();
      window.sessionStorage.setItem(sessionKey, distinctId);
    }
    fetch(`${config.posthogHost.replace(/\/$/, '')}/capture/`, {
      method: 'POST',
      mode: 'cors',
      keepalive: true,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        api_key: config.posthogToken,
        event: '$pageview',
        properties: { ...properties, distinct_id: distinctId, $session_id: distinctId },
      }),
    }).catch(() => {});
  }
})();
