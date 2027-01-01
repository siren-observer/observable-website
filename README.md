# Siren Website

Standalone international product capability website for:

```text
https://srn.observer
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

## Pages

`/<locale>/` is one page of three full screens that only show; there is nothing to set.
`src/home.js` plays the cut between them; without scripts they stack.

| Screen | What it draws | Source | View |
| --- | --- | --- | --- |
| tower | every alert rule that fired in the last 6 hours, one wire each | `src/terminal/live.js`, `src/lanes.mjs` | `alerts` |
| yarn ball | every line is one live series; eyes open where lines move together | `src/nerve.js`, `src/moments.mjs` | `strands`, `alerts` |
| stag | scheduling as a Penrose tiling: a tile is a running pod, a patch is a machine | `src/tiles.js`, `src/tiling.mjs` | `scheduling` |

When a view cannot be read, the screen plays a recording from `src/data/` and says so
with its date. Text is in `src/home-copy.mjs`, `src/organism-copy.mjs`,
`src/terminal/live-copy.mjs` and `src/alert-names.mjs`. `/?view=live` moves to
this page in the reader's language.

`/?view=over` (source in `src/terminal/`) holds all the data: overview, single
metric, heat map, screener, multi chart, alert calendar and definitions. Older
`view=` links open the closest of these.

Both read `/api/siren/views/*` only: hashed names without a session, real names
with one. `src/theme.css` carries the shared colours and lettering.

`/?view=boards` (`src/boards.*`) shows the visitor's own Grafana boards through
the signed-in bridge window.

`src/terminal/qingke.woff2` is a subset of ZCOOL QingKe HuangYou under the SIL
Open Font License (`qingke-OFL.txt`).

```bash
for t in terminal live live-bridge stream native-view lanes tiling moments; do node scripts/test-$t.mjs; done
npm run verify:i18n
```

## Your own identity provider, your own data

`/connect/` (`src/connect/`) is a static page. A visitor enters the address of a data
endpoint they run; the endpoint names its OpenID Connect provider; the browser signs in
there (code flow, PKCE, public client) and reads the endpoint directly. This site's server
sees neither the account nor the data, only the one-time code in the callback address, which
is useless without the PKCE verifier kept in the tab. The ID token stays in page memory, and its nonce is
derived from the data address, so another endpoint cannot replay it.

The endpoint is `operations/self-hosted/` in
[observability-gitops](https://github.com/siren-observer/observability-gitops/tree/main/operations/self-hosted).

To host the page yourself, without any RE8CH or BiziOps host:

```bash
npm ci && npm run build:standalone   # static files in dist-standalone/
```

Serve it at the root of a domain and add that domain to `SIREN_ALLOWED_SITES`.
`tests/connect/test.mjs` runs the page in Chromium against a real OpenID provider,
the real endpoint and hostile variants of both.

## License

Apache-2.0, see `LICENSE`. `NOTICE` lists third-party files and the names and artwork
that the license does not cover.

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
- `npm run build` uses the plain navigator and footer in `src/shell.css` and loads
  nothing from RE8CH to draw a page. `SITE_SHELL=re8ch`, set for the official
  deployments, uses the shared ones instead.
- `<re8ch-navigator>` and `<re8ch-footer>` receive the same locale and language
  options with `language-mode="available"`, so footer language follows the
  navigator.
- China builds publish to Tencent COS bucket `observablewebsite-1301339749` in
  `ap-guangzhou`, with EdgeOne expected at `https://cn.observable.re8ch.com`.
- Run `npm run verify:i18n` after build to verify generated SEO coverage.


## Product Resource Isolation

`infra/product-resources.yaml` records Observable's independent Pigsty
database, Harbor project, Observable space, K3S namespace, and product-local
account store. Email and phone login stay on the shared RE8CH auth backend.

Sign-in on srn.observer starts at the BiziOps identity provider picker
(`https://bzops.net/login/?client=siren-web`). The picker returns to
`/auth/start?source=<id>`; `sources` in `src/_worker.js` lists the accepted
providers. This site keeps its own PKCE state, callback and session.
Opening a page never contacts `auth.re8ch.com`: the shared navigator gets
`site-account` and `sign-on="popup"`, so its account link is this site's own sign-in.
From the workspace root, verify all product declarations with:

```bash
node ops/product-platform/verify-product-tenants.mjs
```

## Measurement

Global pages use Cloudflare Web Analytics by default. GPC and DNT disable
this site's analytics scripts. Optional Google Analytics and PostHog events
require a page-local action. No choice or session ID is persisted. Count
page views and contact clicks, not returning visitors or confirmed inquiries.
China builds exclude these scripts. Run `node scripts/check-analytics.cjs`.
