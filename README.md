# Siren Website

Standalone international product capability website for:

```text
https://observable.re8ch.com
https://cn.observable.re8ch.com
```

This site showcases RE8CH observability capability across logs, metrics,
traces, alerts, dashboards, and incident response. Long-lived brand assets
remain governed by `re8ch/brand-assets`.

## Local build

```bash
npm install
npm run build
python3 -m http.server 4182 --directory dist
```

## Deployment

```bash
npm run deploy:pages
npm run deploy:china
```

Required GitHub Actions secrets:

```text
CF_API_TOKEN
CF_ACCOUNT_ID
TENCENTCLOUD_SECRET_ID
TENCENTCLOUD_SECRET_KEY
```

## Brand assets

```text
https://brand-assets.re8ch.com/PRODUCTS/observable/SVG/icon.svg
https://brand-assets.re8ch.com/PRODUCTS/observable/PNG/icon.png
https://zh-brand-assets.re8ch.com/PRODUCTS/observable/SVG/icon.svg
```

## Product Site Design Compliance

- `npm run build` emits 27 localized pages under `/<locale>/`; `/en/` is
  `x-default`.
- Each page includes one canonical URL, 27 `hreflang` alternates plus
  `x-default`, and `rel="sitemap"`.
- `/sitemap.xml` is generated with XHTML alternates; `/robots.txt` points to the
  sitemap.
- IndexNow verification is published at
  `/4790e3784bdc45bf85e11ff304b3868f.txt`; run
  `npm run indexnow:submit` for global and `npm run indexnow:submit:china`
  for the China sitemap after deployment.
- `<re8ch-navigator>` and `<re8ch-footer>` receive the same locale and language
  options with `language-mode="available"`, so footer language follows the
  navigator.
- China builds publish to Tencent COS bucket `observablewebsite-1301339749` in
  `ap-guangzhou`, with EdgeOne expected at `https://cn.observable.re8ch.com`.
- Run `npm run verify:i18n` after build to verify generated SEO coverage.

Global builds read `GA4_MEASUREMENT_ID` and `POSTHOG_HOST` from organization
variables, plus `CLOUDFLARE_WEB_ANALYTICS_TOKEN` and `POSTHOG_PROJECT_TOKEN`
from organization secrets. GA4 and Cloudflare remain independent page-view
sources. PostHog loads only after explicit consent and disables autocapture,
replay, heatmaps, surveys, exceptions, and feature flags. China builds ignore
all third-party analytics values.

## Product Resource Isolation

`infra/product-resources.yaml` records Observable's independent Pigsty
database, Harbor project, Observable space, K3S namespace, and product-local
account store. Email and phone login stay on the shared RE8CH auth backend.
From the workspace root, verify all product declarations with:

```bash
node ops/product-platform/verify-product-tenants.mjs
```
