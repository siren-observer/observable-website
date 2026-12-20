// Pipe a tenant snapshot to stdin and redirect stdout outside the public build.
import { readFileSync } from 'node:fs';
const data = JSON.parse(readFileSync(0,'utf8'));
if (!data.rows?.length || !data.rows.every(r => Number.isFinite(r.value) && Number.isFinite(Date.parse(r.utc)))) {
  throw new Error('Expected timestamped monitoring rows with numeric values');
}
if (data.history && !data.history.every(r => Number.isFinite(Date.parse(r.utc)) &&
    ['down','targets','ready_nodes','nodes','restarts_1h','failed_deployments'].every(k=>Number.isFinite(r[k])))) {
  throw new Error('Expected aligned numeric history');
}
const asset = path => readFileSync(new URL('../src/'+path,import.meta.url),'utf8');
console.log(`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Siren · 集群健康概览</title>
<style>body{background:#060b0e;margin:0;color-scheme:dark}${asset('health.css')}</style>
<main id="health"></main>
<script id="health-data" type="application/json">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
<script>${asset('health.js')}</script><script>${asset('private-timeline.js')}</script></html>`);
