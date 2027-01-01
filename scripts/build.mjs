import { plansFor, renderPlans } from '../src/plans.mjs';
import { cpSync, readdirSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { product as productConfig } from '../src/product.config.mjs';
import { createHash } from 'node:crypto';
import { correlate, applyEvidence } from '../src/signal-correlation.mjs';
import { organismCopyFor } from '../src/organism-copy.mjs';
import { homeCopy } from '../src/home-copy.mjs';
import { liveCopyFor } from '../src/terminal/live-copy.mjs';
import { alertNamesFor } from '../src/alert-names.mjs';

const root = process.cwd();
const sourceDir = join(root, 'src');
const isChina = process.argv.includes('--china') || process.env.BRAND_ASSETS_REGION === 'zh';
const outputDir = join(root, isChina ? 'dist-cn' : 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const sharedShellRelease = { navigator: '20261231-cf27760', footer: '20261225-0de5be3' };
const sharedShellAsset = (component, filename) => `${brandAssetsBaseUrl}/dist/${component}/${sharedShellRelease[component]}/${filename}`;
// The official site shares its navigator, footer and contact card with the other RE8CH products.
// Any other build uses the plain ones below and loads nothing from RE8CH to draw a page.
const sharedShell = process.env.SITE_SHELL === 're8ch';
// The account link is this site's own sign-in. Without these two attributes the shared navigator
// sends a first visit to auth.re8ch.com to look for a session. The China site has no sign-in service.
const ownAccount = isChina ? '' : ' site-account="/?view=over" sign-on="popup"';
const siteUrl = (process.env.SITE_URL || (isChina ? 'https://cn.observable.re8ch.com' : 'https://srn.observer')).replace(/\/+$/, '');
const rtlLocales = new Set(['ar', 'fa', 'ur', 'he']);
const assetVersion = '20270101-connect-1';
const indexNowKey = '4790e3784bdc45bf85e11ff304b3868f';
const analyticsConfig = {
  enabled: !isChina,
  pricingHandoff: !isChina && process.env.SIREN_PRICING_HANDOFF === "1",
  siteId: 'siren-observability-tools',
  brand: productConfig.name,
  ga4MeasurementId: process.env.ANALYTICS_GA4_MEASUREMENT_ID || '',
  cloudflareToken: process.env.ANALYTICS_CLOUDFLARE_WEB_ANALYTICS_TOKEN || '',
  posthogToken: process.env.ANALYTICS_POSTHOG_PROJECT_TOKEN || '',
  posthogHost: 'https://metrics.re8ch.com',
};

const languages = [
  ['en', 'English'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['es', 'Español'], ['ar', 'العربية'],
  ['hi', 'हिन्दी'], ['pt-BR', 'Português'], ['bn', 'বাংলা'], ['ru', 'Русский'], ['ja', '日本語'],
  ['fr', 'Français'], ['de', 'Deutsch'], ['ko', '한국어'], ['id', 'Indonesia'], ['tr', 'Türkçe'],
  ['vi', 'Tiếng Việt'], ['it', 'Italiano'], ['fa', 'فارسی'], ['ur', 'اردو'], ['th', 'ไทย'],
  ['pl', 'Polski'], ['nl', 'Nederlands'], ['sw', 'Kiswahili'], ['ms', 'Melayu'], ['fil', 'Filipino'],
  ['uk', 'Українська'], ['he', 'עברית'],
];

const product = {
  id: 'observable',
  name: productConfig.name,
  iconPath: '/brand-icon.png',
  pngPath: '/brand-icon.png',
  endpoint: '/api/public/observable.json',
  emailSubject: productConfig.name,
  accent: '#f81018',
};

function htmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function jsonAttr(value) {
  return htmlEscape(JSON.stringify(value));
}

function sharedAssetLoader() {
  return [
    `<script src="${brandAssetsBaseUrl}/UI/re8ch-product-system/v1/re8ch-product-system.js" defer></script>`,
    `<script src="${sharedShellAsset('navigator', 're8ch-navigator.js')}" defer></script>`,
    `<script src="${sharedShellAsset('footer', 're8ch-footer.js')}" defer></script>`,
  ].join('');
}

function faviconLinks() {
  return `<link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">`;
}

function shellHead() {
  if (!sharedShell) return `<link rel="stylesheet" href="/shell.css?v=${assetVersion}">`;
  return ['navigator', 'footer'].map((name) =>
    `<link rel="stylesheet" href="${sharedShellAsset(name, `re8ch-${name}.css`)}"><script defer src="${sharedShellAsset(name, `re8ch-${name}.js`)}"></script>`).join('');
}

function plainNavigator(locale, withLanguages) {
  const links = pageLinks(locale).map(({ label, href }) => `<a href="${href}">${htmlEscape(label)}</a>`).join('');
  const current = languages.find(([code]) => code === locale)[1];
  const choose = withLanguages ? `<details class="langs"><summary>${current}</summary><div>${languages.map(([code, label]) =>
    `<a href="/${code}/" lang="${code}"${code === locale ? ' aria-current="true"' : ''}>${label}</a>`).join('')}</div></details>` : '';
  return `<div class="site-nav"><a class="brand" href="/${locale}/"><img src="/brand-icon.png" alt="" width="24" height="24">${htmlEscape(product.name)}</a><nav>${links}</nav>${choose}</div>`;
}

const plainFooter = `<div class="site-foot"><a href="https://github.com/siren-observer" rel="noopener">${htmlEscape(product.name)} · GitHub</a></div>`;

function localeUrl(locale, path = '') {
  return `${siteUrl}/${locale}/${path}`.replace(/\/+$/, '/');
}

function alternateLinks(path = '') {
  return [
    `<link rel="alternate" hreflang="x-default" href="${localeUrl('en', path)}">`,
    ...languages.map(([code]) => `<link rel="alternate" hreflang="${code}" href="${localeUrl(code, path)}">`),
  ].join('\n    ');
}

function languageOptions(path = '') {
  return languages.map(([code, label]) => ({ label, value: code, href: `/${code}/${path}` }));
}

// Hero line for locales without a hand-written home: [short title, hero title, hero lead].
const localized = {
  es: ['Observabilidad del runtime', 'Métricas, logs y trazas en una sola línea de tiempo.', 'Siren correlaciona métricas, logs, trazas y alertas para que cada incidente apunte a su causa, sin exponer infraestructura privada.'],
  ar: ['قابلية المراقبة', 'المقاييس والسجلات والتتبعات على خط زمني واحد.', 'يربط Siren المقاييس والسجلات والتتبعات والتنبيهات حتى يقود كل حادث إلى سببه، دون كشف البنية التحتية الخاصة.'],
  hi: ['ऑब्ज़र्वेबिलिटी', 'मेट्रिक्स, लॉग और ट्रेस एक ही टाइमलाइन पर।', 'Siren मेट्रिक्स, लॉग, ट्रेस और अलर्ट को जोड़ता है ताकि हर घटना अपने कारण तक पहुँचे, निजी इंफ्रास्ट्रक्चर उजागर किए बिना।'],
  'pt-BR': ['Observabilidade do runtime', 'Métricas, logs e traces em uma única linha do tempo.', 'O Siren correlaciona métricas, logs, traces e alertas para que cada incidente aponte para a causa, sem expor infraestrutura privada.'],
  bn: ['অবজারভেবিলিটি', 'মেট্রিক, লগ ও ট্রেস এক টাইমলাইনে।', 'Siren মেট্রিক, লগ, ট্রেস ও অ্যালার্ট মিলিয়ে দেখায়, যাতে প্রতিটি ঘটনা তার কারণ দেখায়, ব্যক্তিগত অবকাঠামো প্রকাশ না করে।'],
  ru: ['Наблюдаемость runtime', 'Метрики, логи и трейсы на одной шкале времени.', 'Siren связывает метрики, логи, трейсы и алерты, чтобы каждый инцидент указывал на причину, не раскрывая приватную инфраструктуру.'],
  fr: ['Observabilité du runtime', 'Métriques, logs et traces sur une seule chronologie.', 'Siren corrèle métriques, logs, traces et alertes pour que chaque incident mène à sa cause, sans exposer l’infrastructure privée.'],
  de: ['Observability für die Runtime', 'Metriken, Logs und Traces auf einer Zeitachse.', 'Siren verknüpft Metriken, Logs, Traces und Alerts, damit jeder Vorfall zur Ursache führt, ohne private Infrastruktur offenzulegen.'],
  ko: ['런타임 관측성', '메트릭, 로그, 트레이스를 하나의 타임라인에서.', 'Siren은 메트릭, 로그, 트레이스, 알림을 연결해 장애가 원인을 가리키게 하며, 비공개 인프라는 노출하지 않습니다.'],
  id: ['Observabilitas runtime', 'Metrik, log, dan trace dalam satu linimasa.', 'Siren menghubungkan metrik, log, trace, dan peringatan agar setiap insiden menunjuk ke penyebabnya, tanpa membuka infrastruktur privat.'],
  tr: ['Runtime gözlemlenebilirliği', 'Metrikler, loglar ve izler tek zaman çizelgesinde.', 'Siren metrikleri, logları, izleri ve uyarıları ilişkilendirir; her olay nedenine işaret eder, özel altyapı açığa çıkmaz.'],
  vi: ['Khả năng quan sát runtime', 'Metric, log và trace trên cùng một dòng thời gian.', 'Siren liên kết metric, log, trace và cảnh báo để mỗi sự cố chỉ ra nguyên nhân, mà không lộ hạ tầng riêng.'],
  it: ['Osservabilità del runtime', 'Metriche, log e trace su un’unica timeline.', 'Siren correla metriche, log, trace e alert perché ogni incidente porti alla sua causa, senza esporre l’infrastruttura privata.'],
  fa: ['مشاهده‌پذیری', 'متریک‌ها، لاگ‌ها و تریس‌ها روی یک خط زمانی.', 'Siren متریک‌ها، لاگ‌ها، تریس‌ها و هشدارها را به هم پیوند می‌دهد تا هر رخداد به علتش برسد، بدون افشای زیرساخت خصوصی.'],
  ur: ['آبزرویبلٹی', 'میٹرکس، لاگز اور ٹریسز ایک ہی ٹائم لائن پر۔', 'Siren میٹرکس، لاگز، ٹریسز اور الرٹس کو جوڑتا ہے تاکہ ہر واقعہ اپنی وجہ تک پہنچے، نجی انفراسٹرکچر ظاہر کیے بغیر۔'],
  th: ['การสังเกตระบบ', 'เมตริก ล็อก และเทรซบนไทม์ไลน์เดียว', 'Siren เชื่อมเมตริก ล็อก เทรซ และการแจ้งเตือนเข้าด้วยกัน ให้ทุกเหตุการณ์ชี้ไปที่สาเหตุ โดยไม่เปิดเผยโครงสร้างพื้นฐานส่วนตัว'],
  pl: ['Obserwowalność runtime', 'Metryki, logi i ślady na jednej osi czasu.', 'Siren łączy metryki, logi, ślady i alerty, aby każdy incydent wskazywał przyczynę, bez ujawniania prywatnej infrastruktury.'],
  nl: ['Observability voor de runtime', 'Metrics, logs en traces op één tijdlijn.', 'Siren koppelt metrics, logs, traces en alerts zodat elk incident naar de oorzaak wijst, zonder private infrastructuur bloot te geven.'],
  sw: ['Uangalizi wa runtime', 'Vipimo, kumbukumbu na trace kwenye ratiba moja.', 'Siren huunganisha vipimo, kumbukumbu, trace na arifa ili kila tukio lionyeshe chanzo chake, bila kufichua miundombinu binafsi.'],
  ms: ['Kebolehcerapan runtime', 'Metrik, log dan jejak dalam satu garis masa.', 'Siren mengaitkan metrik, log, jejak dan amaran supaya setiap insiden menunjuk kepada puncanya, tanpa mendedahkan infrastruktur peribadi.'],
  fil: ['Observability ng runtime', 'Metrics, logs, at traces sa iisang timeline.', 'Pinag-uugnay ng Siren ang metrics, logs, traces, at alerts para tumuro ang bawat insidente sa sanhi nito, nang hindi inilalantad ang pribadong imprastraktura.'],
  uk: ['Спостережуваність runtime', 'Метрики, логи й трейси на одній шкалі часу.', 'Siren пов’язує метрики, логи, трейси й алерти, щоб кожен інцидент вказував на причину, не розкриваючи приватну інфраструктуру.'],
  he: ['נראות מערכת', 'מדדים, לוגים ו-traces על ציר זמן אחד.', 'Siren מקשר מדדים, לוגים, traces והתראות כך שכל תקלה מצביעה על הסיבה שלה, בלי לחשוף תשתית פרטית.'],
};

function brandName(value) {
  if (typeof value === 'string') return value.replace(/\bSiren\b/g, product.name);
  if (Array.isArray(value)) return value.map(brandName);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, brandName(v)]));
  return value;
}

function homeFor(locale) {
  if (homeCopy[locale]) return brandName(homeCopy[locale]);
  const [shortTitle, heroTitle, heroLead] = localized[locale];
  return brandName({ ...homeCopy.en, title: `Siren | ${shortTitle}`, description: heroLead, h1: [heroTitle] });
}

// The China site is static files only: it plays the snapshot at home and links to the main site for the rest.
const dataHref = `${isChina ? 'https://srn.observer' : ''}/?view=over`;
function pageLinks(locale) {
  const n = homeFor(locale).nav;
  return [
    { label: n.live, href: `/${locale}/` },
    { label: n.moments, href: `/${locale}/#moments` },
    { label: n.data, href: dataHref },
    { label: plansFor(locale).title, href: `/${locale}/pricing/` },
  ];
}

const snapshotBytes = readFileSync(join(sourceDir, 'data', 'signal-snapshot.json'));
const signalSnapshot = JSON.parse(snapshotBytes.toString('utf8'));
const signalEvidence = JSON.parse(readFileSync(join(sourceDir, 'data', 'signal-evidence.json'), 'utf8'));
// Every correlation on the page is graded by siren_verify; refuse to build on
// evidence computed for a different snapshot.
if (signalEvidence.snapshotSha256 !== createHash('sha256').update(snapshotBytes).digest('hex')) {
  throw new Error('src/data/signal-evidence.json was computed for another snapshot: run scripts/signal_evidence.py');
}
const rawOrganism = correlate(signalSnapshot);
const organism = applyEvidence(rawOrganism, signalEvidence);
// the recorded day of the second screen, played when the live view cannot be read
const recordedDay = new Date(JSON.parse(readFileSync(join(sourceDir, 'data', 'day-strands.json'), 'utf8')).window.start * 1000).toISOString().slice(0, 10);

const embed = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');

// The second screen: a picture, one sentence about it, and how to read it.
function renderOrganism(locale) {
  const { alt, how, still, tiles, ...t } = brandName(organismCopyFor(locale));
  const home = homeFor(locale);
  return `<section class="organism" id="organism" data-organism aria-labelledby="moments">
        <div class="say"><h2 id="moments" dir="auto">${home.momentsTitle.map(htmlEscape).join('<br>')}</h2></div>
        <div class="organism-stage"><canvas role="img" aria-label="${htmlEscape(alt)}"></canvas></div>
        <div class="o-now" dir="auto"><p class="status" data-organism-source></p><b data-organism-clock></b><p data-organism-say>${htmlEscape(still)}</p></div>
        <details class="o-how"><summary>${htmlEscape(home.how)}</summary>${how.map((p) => `<p dir="auto">${htmlEscape(p.replace('{date}', recordedDay))}</p>`).join('')}</details>
        <script type="application/json" data-organism-data>${embed({ recording: `/day-strands.json?v=${assetVersion}`, rules: alertNamesFor(locale), t })}</script>
      </section>`;
}

// The tiling on the last screen, next to the invitation.
function renderTiles(locale) {
  const { alt, key, still, ...t } = brandName(organismCopyFor(locale)).tiles;
  return `<div class="tiles" data-tiles><canvas data-tiles-canvas role="img" aria-label="${htmlEscape(alt)}"></canvas>
          <div class="t-now" dir="auto"><p class="status" data-tiles-source></p><p data-tiles-say>${htmlEscape(still)}</p><ul>${key.map((k, i) => `<li data-k="${i}">${htmlEscape(k)}</li>`).join('')}</ul></div>
          <script type="application/json" data-tiles-data>${embed({ recording: `/hours-scheduling.json?v=${assetVersion}`, t })}</script>
        </div>`;
}

// The first screen reads its words from the page.
const liveCopy = (locale) => embed({ ...brandName(liveCopyFor(locale)), rules: alertNamesFor(locale), recording: `/hours-alerts.json?v=${assetVersion}` });

function renderPage(locale) {
  const t = homeFor(locale);
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const lines = (parts) => parts.map(htmlEscape).join('<br>');
  const contact = `mailto:contact@re8ch.com?subject=${encodeURIComponent(product.emailSubject)}`;
  const inquire = `https://re8ch.com/inquire?site=srn.observer&amp;page=/${locale}/`;
  return `<!doctype html>
<html lang="${htmlEscape(locale)}" dir="${dir}" data-product="${product.id}" data-theme="dark" data-theme-lock="dark">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${htmlEscape(t.title)}</title>
    <meta name="description" content="${htmlEscape(t.description)}">
    <meta name="theme-color" content="#000000">
    <meta property="og:type" content="website">
    <meta property="og:title" content="${htmlEscape(t.title)}">
    <meta property="og:description" content="${htmlEscape(t.description)}">
    <meta property="og:locale" content="${htmlEscape(locale.replace('-', '_'))}">
    <meta property="og:url" content="${localeUrl(locale)}">
    <meta property="og:site_name" content="${product.name}">
    <meta name="twitter:card" content="summary">
    <link rel="canonical" href="${localeUrl(locale)}">
    <link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">
    ${alternateLinks()}
    ${faviconLinks()}
    <link rel="stylesheet" href="/theme.css?v=${assetVersion}">
    <link rel="stylesheet" href="/home.css?v=${assetVersion}">
${sharedShell ? `    <link rel="stylesheet" href="${sharedShellAsset('navigator', 're8ch-navigator.css')}">
    <link rel="stylesheet" href="${sharedShellAsset('footer', 're8ch-footer.css')}">
    ${sharedAssetLoader()}
  <script defer src="https://brand-assets.re8ch.com/dist/contact/v1/card.js?v=journey-20261223"></script>
` : `    ${shellHead()}\n`}</head>
  <body class="stage" data-product="${product.id}">
    ${sharedShell ? `<re8ch-navigator theme="dark" product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(pageLinks(locale))}' language-options='${jsonAttr(languageOptions())}' language-mode="available" extra-actions='[]'${ownAccount}></re8ch-navigator>` : plainNavigator(locale, true)}
    <main>
      <header class="hero">
        <div class="intro"><h1>${lines(t.h1)}</h1><a class="cta" href="/${locale}/pricing/">${plansFor(locale).title}</a></div>
        <div id="v"><noscript>${htmlEscape(t.noscript)}</noscript></div>
      </header>
      ${renderOrganism(locale)}
      <section class="end">
        <canvas id="endscene" aria-hidden="true"></canvas>
        ${renderTiles(locale)}
        <div class="say"><h2 dir="auto">${lines(t.finalTitle)}</h2><p id="privacy" dir="auto">${htmlEscape(t.privacy)}</p>
        <a class="cta" href="${inquire}">${htmlEscape(t.contact)}</a>
        <p class="links"><a href="${dataHref}">${htmlEscape(t.data)}</a><a href="https://github.com/siren-observer/observability-gitops" rel="noopener">${htmlEscape(t.details)}</a></p>
        ${feedback(locale, contact)}</div>
      </section>
    </main>
    ${sharedShell ? `<re8ch-footer active-product="${product.id}" locale="${locale}" language-options='${jsonAttr(languageOptions())}' language-mode="available" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>` : plainFooter}
    <script src="/client.js?v=${assetVersion}-journey-v2" defer></script>
    <script type="application/json" id="live-copy">${liveCopy(locale)}</script>
    ${['terminal/legend.js', 'terminal/live.js', 'nerve.js', 'tiles.js', 'home.js'].map((f) => `<script ${['terminal/live.js', 'nerve.js', 'tiles.js'].includes(f) ? 'type="module"' : 'defer'} src="/${f}?v=${assetVersion}"></script>`).join('\n    ')}
  </body>
</html>`;
}

function renderIndex() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0; url=/en/"><title>${product.name}</title><link rel="canonical" href="${localeUrl('en')}"><link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">${alternateLinks()}${faviconLinks()}</head><body><p><a href="/en/">${product.name}</a></p></body></html>`;
}

function renderSitemap() {
  const urls = [];
  for (const path of ['']) {
    const alternates = [
      ...languages.map(([code]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${localeUrl(code, path)}"/>`),
      `    <xhtml:link rel="alternate" hreflang="x-default" href="${localeUrl('en', path)}"/>`,
    ].join('\n');
    for (const [code] of languages) {
      urls.push(`  <url>\n    <loc>${localeUrl(code, path)}</loc>\n${alternates}\n    <changefreq>weekly</changefreq>\n    <priority>${path ? '0.6' : code === 'en' ? '0.9' : '0.8'}</priority>\n  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset\n  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n  xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>`;
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });
for (const file of ['stream.mjs', 'siren-data.mjs', 'siren-verify.js', 'boards.css', 'boards.mjs', 'native-view.html', 'native-view.js', 'theme.css', ...(sharedShell ? [] : ['shell.css']), 'plans.css', 'home.css', 'home.js', 'nerve.js', 'moments.mjs', 'lanes.mjs', 'tiles.js', 'tiling.mjs', 'client.js', '_worker.js', '_headers', 'brand-icon.png', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  const source = join(sourceDir, file);
  if (existsSync(source)) copyFileSync(source, join(outputDir, file));
}
for (const file of ['day-strands.json', 'hours-alerts.json', 'hours-scheduling.json']) copyFileSync(join(sourceDir, 'data', file), join(outputDir, file));
mkdirSync(join(outputDir, 'terminal'));
for (const file of ['app.css', 'base.js', 'app.js', 'views.js', 'live.js', 'legend.js', 'data.mjs', 'qingke.woff2', 'qingke-OFL.txt']) {
  copyFileSync(join(sourceDir, 'terminal', file), join(outputDir, 'terminal', file));
}
for (const [source, target] of [['terminal/index.html', 'live.html'], ['boards.html', 'boards.html']]) {
  writeFileSync(join(outputDir, target), readFileSync(join(sourceDir, source), 'utf8')
    .replaceAll('__V__', assetVersion)
    .replaceAll('__SITE__', isChina ? 'https://srn.observer' : '')
    .replace('<!--icons-->', faviconLinks())
    .replace('<!--shell-->', shellHead())
    .replace('<!--navigator-->', sharedShell ? `<re8ch-navigator product="${product.id}" theme="dark" locale="zh-CN" home-href="/zh-CN/" links='${jsonAttr(pageLinks('zh-CN'))}' extra-actions='[]'${ownAccount}></re8ch-navigator>` : plainNavigator('zh-CN', false))
    .replace('<!--footer-->', sharedShell ? `<re8ch-footer active-product="${product.id}" locale="zh-CN" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>` : plainFooter));
}
// The data page again, read from the visitor's own endpoint. No shared navigator or footer:
// this page holds a credential, so it runs only files from this repository and its packages.
mkdirSync(join(outputDir, 'connect'));
for (const file of ['connect.js', 'connect.css']) copyFileSync(join(sourceDir, 'connect', file), join(outputDir, 'connect', file));
const termBody = readFileSync(join(sourceDir, 'terminal/index.html'), 'utf8').match(/<div id="term">[\s\S]*?<\/main><\/div>/)[0]
  .replace('<div id="term">', '<div id="term" hidden>').replace(/href="\/zh-CN\/" data-boards="[^"]*"/, 'href="/"');
writeFileSync(join(outputDir, 'connect/index.html'), readFileSync(join(sourceDir, 'connect/index.html'), 'utf8')
  .replace('<!--terminal-->', () => termBody).replaceAll('__V__', assetVersion));
const oauthPackage = join(root, 'node_modules/oauth4webapi');
copyFileSync(join(oauthPackage, 'build/index.js'), join(outputDir, 'connect/oauth4webapi.js'));
copyFileSync(join(oauthPackage, 'LICENSE.md'), join(outputDir, 'connect/oauth4webapi-license.txt'));
const chartPackage = join(root, 'node_modules/lightweight-charts');
copyFileSync(join(chartPackage,'dist/lightweight-charts.standalone.production.js'),join(outputDir,'lightweight-charts-5.3.js'));
copyFileSync(join(chartPackage,'LICENSE'),join(outputDir,'lightweight-charts-license.txt'));
const analyticsSource = isChina
  ? ''
  : readFileSync(join(sourceDir, 'analytics.js'), 'utf8')
    .replace('__RE8CH_ANALYTICS_CONFIG__', JSON.stringify(analyticsConfig));
if (!isChina) writeFileSync(join(outputDir, 'pricing-analytics.js'), analyticsSource);
writeFileSync(join(outputDir, 'client.js'), `${readFileSync(join(sourceDir, 'client.js'), 'utf8')}\n${analyticsSource}\n`);
writeFileSync(join(outputDir, 'index.html'), renderIndex());
writeFileSync(join(outputDir, '_redirects'), `/ /en/ 302\n`);
writeFileSync(join(outputDir, '404.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found · ${product.name}</title><h1>Not found</h1><p>The requested ${product.name} page does not exist.</p></html>\n`);
mkdirSync(join(outputDir, 'api', 'public'), { recursive: true });
writeFileSync(join(outputDir, 'api', 'public', 'organism.json'), `${JSON.stringify({ product: product.id, ...signalSnapshot, correlation: { pairs: organism.pairs, events: organism.events, moments: organism.moments, evidence: { tool: signalEvidence.tool, params: signalEvidence.params, method: signalEvidence.method } } }, null, 1)}\n`);
const sourceRepo = 'https://github.com/siren-observer/observability-gitops';
writeFileSync(join(outputDir, 'llms.txt'), `# ${product.name}

Product inquiries and demos: https://re8ch.com/inquire?site=srn.observer&page=/llms.txt\n\n> Observability tools from RE8CH that correlate metrics, logs, traces and alerts as one body instead of separate dashboards.

- Website: ${siteUrl}/en/ (Simplified Chinese: ${siteUrl}/zh-CN/; all ${languages.length} languages in ${siteUrl}/sitemap.xml)
- Product status: Public product information; operational data remains access-controlled.
- Correlation snapshot: ${siteUrl}/api/public/organism.json (24 h of real cluster-wide aggregates, no node, namespace or workload names).

## Source and contracts

- [Organization](https://github.com/siren-observer): product overview and components
- [Product integration and releases](${sourceRepo}): README in English, README.zh-CN.md in Simplified Chinese
- [Product boundary](${sourceRepo}/blob/main/docs/siren-product-boundary.md): what Siren and its components own
- [Native data access](${sourceRepo}/blob/main/docs/native-data-access.md): component CLI, MCP and API interfaces
- [Customer evidence contract](${sourceRepo}/blob/main/customers/README.md): what the public status badges establish
`);
writeFileSync(join(outputDir, 'sitemap.xml'), renderSitemap());
writeFileSync(join(outputDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeFileSync(join(outputDir, `${indexNowKey}.txt`), `${indexNowKey}\n`);
for (const [locale] of languages) {
  const localeDir = join(outputDir, locale);
  mkdirSync(localeDir, { recursive: true });
  writeFileSync(join(localeDir, 'index.html'), renderPage(locale));
  const pricingDir = join(localeDir, 'pricing');
  mkdirSync(pricingDir, { recursive: true });
  writeFileSync(join(pricingDir, 'index.html'), renderPlans(locale, htmlEscape(product.name),
    htmlEscape(homeFor(locale).contact), `https://re8ch.com/inquire?site=srn.observer&amp;page=/${locale}/pricing/`, faviconLinks(), !isChina));
  const accountDir = join(localeDir, 'account');
  mkdirSync(accountDir, { recursive: true });
  writeFileSync(join(accountDir, 'index.html'), '<meta http-equiv="refresh" content="0;url=https://auth.re8ch.com/#home">');
}

console.log(`Built ${languages.length} localized ${product.name} pages into ${outputDir}`);

function feedback(locale, mail) {
  const labels = {
    "en": ["Questions & feedback", "Ask publicly", "Report a bug", "Private email"],
    "zh-CN": ["提问与反馈", "公开提问", "报告问题", "私下发邮件"],
    "zh-TW": ["提問與回饋", "公開提問", "回報問題", "私下寄信"],
    "es": ["Preguntas y comentarios", "Pregunta pública", "Informar de un error", "Correo privado"],
    "ar": ["الأسئلة والملاحظات", "سؤال عام", "الإبلاغ عن خطأ", "بريد خاص"],
    "hi": ["सवाल और सुझाव", "सार्वजनिक सवाल", "बग की रिपोर्ट करें", "निजी ईमेल"],
    "pt-BR": ["Dúvidas e sugestões", "Pergunta pública", "Relatar erro", "E-mail privado"],
    "bn": ["প্রশ্ন ও মতামত", "প্রকাশ্যে প্রশ্ন করুন", "ত্রুটি জানান", "ব্যক্তিগত ইমেল"],
    "ru": ["Вопросы и отзывы", "Задать вопрос публично", "Сообщить об ошибке", "Личное письмо"],
    "ja": ["質問・フィードバック", "公開で質問", "不具合を報告", "非公開メール"],
    "fr": ["Questions et avis", "Question publique", "Signaler un bug", "E-mail privé"],
    "de": ["Fragen und Feedback", "Öffentlich fragen", "Fehler melden", "Private E-Mail"],
    "ko": ["질문 및 피드백", "공개 질문", "버그 신고", "비공개 이메일"],
    "id": ["Pertanyaan dan masukan", "Tanya di publik", "Laporkan bug", "Email pribadi"],
    "tr": ["Sorular ve geri bildirim", "Herkese açık soru", "Hata bildir", "Özel e-posta"],
    "vi": ["Câu hỏi và góp ý", "Hỏi công khai", "Báo lỗi", "Email riêng"],
    "it": ["Domande e feedback", "Domanda pubblica", "Segnala un errore", "Email privata"],
    "fa": ["پرسش و بازخورد", "پرسش عمومی", "گزارش خطا", "ایمیل خصوصی"],
    "ur": ["سوالات اور رائے", "عوامی سوال", "خرابی کی اطلاع دیں", "نجی ای میل"],
    "th": ["คำถามและข้อเสนอแนะ", "ถามแบบสาธารณะ", "รายงานปัญหา", "อีเมลส่วนตัว"],
    "pl": ["Pytania i opinie", "Pytanie publiczne", "Zgłoś błąd", "Prywatny e-mail"],
    "nl": ["Vragen en feedback", "Openbare vraag", "Fout melden", "Privé-e-mail"],
    "sw": ["Maswali na maoni", "Uliza hadharani", "Ripoti hitilafu", "Barua pepe binafsi"],
    "ms": ["Soalan dan maklum balas", "Tanya secara terbuka", "Laporkan pepijat", "E-mel peribadi"],
    "fil": ["Mga tanong at puna", "Magtanong sa publiko", "Mag-ulat ng bug", "Pribadong email"],
    "uk": ["Запитання й відгуки", "Публічне запитання", "Повідомити про помилку", "Приватний лист"],
    "he": ["שאלות ומשוב", "שאלה פומבית", "דיווח על תקלה", "דוא״ל פרטי"],
  };
  const [title, ask, bug, email] = labels[locale] || labels.en;
  const community = 'https://github.com/siren-observer/observability-gitops';
  return `<details class="feedback">
    <summary>${title}</summary>
    <div class="links">
      <a href="${community}/discussions">${ask} · GitHub ↗</a>
      <a href="${community}/issues/new/choose">${bug} · GitHub ↗</a>
      <a href="${mail}">${email} · <bdi>contact@re8ch.com</bdi></a>
    </div>
  </details>`;
}

// Siren's hero is its own organism (real signals, eyes = dashboards); the shared
// decorative exhibit stage is not injected here.
