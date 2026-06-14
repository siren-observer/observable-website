# RE8CH Observable Website

Standalone international product capability website for:

```text
https://observable.re8ch.com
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
```

Required GitHub Actions secrets:

```text
CF_API_TOKEN
CF_ACCOUNT_ID
```

## Brand assets

```text
https://brand-assets.re8ch.com/PRODUCTS/observable/SVG/icon.svg
https://brand-assets.re8ch.com/PRODUCTS/observable/PNG/icon.png
```
