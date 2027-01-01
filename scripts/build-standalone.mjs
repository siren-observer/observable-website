// The part of the site anyone can host: sign in with your own provider, read your own endpoint.
// Takes files from dist and refuses to finish if any of them loads from another host.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const out = 'dist-standalone';
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'terminal'), { recursive: true });
for (const f of ['connect', 'theme.css', 'siren-data.mjs', 'siren-verify.js', 'lanes.mjs', 'lightweight-charts-5.3.js', 'lightweight-charts-license.txt', 'favicon.ico',
  ...['app.css', 'base.js', 'app.js', 'views.js', 'legend.js', 'data.mjs', 'qingke.woff2', 'qingke-OFL.txt'].map((n) => 'terminal/' + n)]) cpSync(join('dist', f), join(out, f), { recursive: true });
for (const f of ['LICENSE', 'NOTICE']) cpSync(f, join(out, f));
writeFileSync(join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><title>Siren</title><meta http-equiv="refresh" content="0;url=connect/"><a href="connect/">Siren</a>\n');
writeFileSync(join(out, '_headers'), "/*\n  X-Frame-Options: DENY\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n");
for (const f of readdirSync(out, { recursive: true }).filter((n) => /\.(html|css|m?js)$/.test(n))) {
  const text = readFileSync(join(out, f), 'utf8');
  if (/re8ch\.com|bzops\.net/.test(text)) throw new Error(f + ' names a RE8CH or BiziOps host');
  if (/<(?:script|img|iframe)[^>]*src="(?:https?:)?\/\/|<link[^>]*href="(?:https?:)?\/\/|(?:import|from)\s*\(?["']https?:|url\(["']?https?:/.test(text)) throw new Error(f + ' loads from another host');
}
console.log('built ' + out);
