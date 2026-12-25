import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), process.argv.includes('--china') ? 'dist-cn' : 'dist');
const languages = [
  'en', 'zh-CN', 'zh-TW', 'es', 'ar', 'hi', 'pt-BR', 'bn', 'ru', 'ja', 'fr', 'de', 'ko', 'id',
  'tr', 'vi', 'it', 'fa', 'ur', 'th', 'pl', 'nl', 'sw', 'ms', 'fil', 'uk', 'he',
];
const sections = (process.env.I18N_SECTIONS || '').split(',').map((item) => item.trim()).filter(Boolean);
const routeSections = ['', ...sections];
const indexNowKey = '4790e3784bdc45bf85e11ff304b3868f';

function assert(condition, message) {
  if (!condition) {
    console.error(message);
    process.exitCode = 1;
  }
}

function fileFor(locale, section) {
  return section ? join(dist, section, locale, 'index.html') : join(dist, locale, 'index.html');
}

for (const section of routeSections) {
  for (const locale of languages) {
    const file = fileFor(locale, section);
    assert(existsSync(file), `Missing ${section || 'home'} locale page: ${locale}`);
    if (!existsSync(file)) continue;
    const html = readFileSync(file, 'utf8');
    if (!section) {
      assert(html.includes(`class="cta" href="/${locale}/pricing/"`), `Missing plan entry in ${file}`);
      const pricing = readFileSync(join(dist, locale, 'pricing', 'index.html'), 'utf8');
      const links = [...pricing.matchAll(/href="(https:\/\/auth\.re8ch\.com[^"]*)"/g)].map(match => match[1]);
      assert(links.length === 2, `Expected two plan links for ${locale}`);
      for (const plan of ['siren-monthly-v1', 'siren-usage-v1']) {
        assert(links.includes(`https://auth.re8ch.com/?plan=${plan}`), `Incorrect ${plan} handoff for ${locale}`);
      }
      assert(!/uuid|<input/i.test(pricing), `Unexpected customer input for ${locale}`);
    }
    assert((html.match(/rel="canonical"/g) || []).length === 1, `Expected one canonical in ${file}`);
    assert((html.match(/rel="alternate"/g) || []).length === languages.length + 1, `Expected ${languages.length + 1} alternates in ${file}`);
    assert(html.includes('hreflang="x-default"'), `Missing x-default alternate in ${file}`);
  }
}

const sitemapPath = join(dist, 'sitemap.xml');
assert(existsSync(sitemapPath), 'Missing sitemap.xml');
if (existsSync(sitemapPath)) {
  const sitemap = readFileSync(sitemapPath, 'utf8');
  assert(sitemap.includes('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'), 'Missing sitemap namespace');
  assert(sitemap.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'), 'Missing xhtml namespace');
  assert((sitemap.match(/hreflang="x-default"/g) || []).length >= routeSections.length, 'Missing sitemap x-default alternates');
}

const robotsPath = join(dist, 'robots.txt');
assert(existsSync(robotsPath), 'Missing robots.txt');
if (existsSync(robotsPath)) {
  const robots = readFileSync(robotsPath, 'utf8');
  assert(/Sitemap:\s*https?:\/\/.+\/sitemap\.xml/.test(robots), 'robots.txt does not point to sitemap.xml');
}

const indexNowKeyPath = join(dist, `${indexNowKey}.txt`);
assert(existsSync(indexNowKeyPath), 'Missing IndexNow key file');
if (existsSync(indexNowKeyPath)) {
  assert(readFileSync(indexNowKeyPath, 'utf8').trim() === indexNowKey, 'IndexNow key file content mismatch');
}

if (process.exitCode) process.exit(process.exitCode);
console.log(`Verified ${languages.length} locales across ${routeSections.length} route section(s).`);
