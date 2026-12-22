import { cpSync, readdirSync, copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { product as productConfig } from '../src/product.config.mjs';
import { createHash } from 'node:crypto';
import { correlate, orderByEvidence, applyEvidence } from '../src/signal-correlation.mjs';
import { organismCopyFor } from '../src/organism-copy.mjs';
import { homeCopy } from '../src/home-copy.mjs';

const root = process.cwd();
const sourceDir = join(root, 'src');
const isChina = process.argv.includes('--china') || process.env.BRAND_ASSETS_REGION === 'zh';
const outputDir = join(root, isChina ? 'dist-cn' : 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const sharedShellRelease = '20261219-ea8c88d';
const sharedShellAsset = (component, filename) => `${brandAssetsBaseUrl}/dist/${component}/${sharedShellRelease}/${filename}`;
const siteUrl = (process.env.SITE_URL || (isChina ? 'https://cn.observable.re8ch.com' : 'https://srn.observer')).replace(/\/+$/, '');
const rtlLocales = new Set(['ar', 'fa', 'ur', 'he']);
const assetVersion = '20261205-organism-1';
const indexNowKey = '4790e3784bdc45bf85e11ff304b3868f';
const analyticsConfig = {
  enabled: !isChina,
  siteId: 'siren-observability-tools',
  brand: productConfig.name,
  ga4MeasurementId: process.env.ANALYTICS_GA4_MEASUREMENT_ID || '',
  cloudflareToken: process.env.ANALYTICS_CLOUDFLARE_WEB_ANALYTICS_TOKEN || '',
  posthogToken: process.env.ANALYTICS_POSTHOG_PROJECT_TOKEN || '',
  posthogHost: process.env.ANALYTICS_POSTHOG_HOST || '',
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
    `<script src="/siren-account.js?v=119" defer></script>`,
    `<script src="${sharedShellAsset('footer', 're8ch-footer.js')}" defer></script>`,
  ].join('');
}

function faviconLinks() {
  return `<link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" href="/favicon-32x32.png" type="image/png" sizes="32x32">
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" sizes="180x180">`;
}

function localeUrl(locale, path = '') {
  return `${siteUrl}/${locale}/${path}`.replace(/\/+$/, '/');
}

function accountPath(locale) {
  return `/${locale}/account/`;
}

function accountUrl(locale) {
  return `${siteUrl}${accountPath(locale)}`;
}

function authStartUrl() {
  return 'https://srn.observer/auth/login';
}

function accountAuthScript() {
  return `(async()=>{const status=document.querySelector('[data-auth-status]'),login=document.querySelector('[data-auth-login]'),logout=document.querySelector('[data-auth-logout]');status.textContent='Sign in to Siren with RE8CH';login.classList.remove('hidden');logout.classList.add('hidden');if(location.origin!=='https://srn.observer')return;const r=await fetch('/auth/session');if(!r.ok)return;const u=await r.json();status.textContent='Siren · '+u.name;for(const [k,v] of Object.entries({subject:u.id.slice(0,12),email:u.email,name:u.name,provider:'RE8CH User Hub'}))document.querySelector('[data-auth-'+k+']').textContent=v;login.textContent='Open Siren';login.href='/?view=charts';logout.classList.remove('hidden');logout.onclick=async e=>{e.preventDefault();await fetch('/auth/logout',{method:'POST'});location.reload()}})()`;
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
  return brandName({ ...homeCopy.en, title: `Siren | ${shortTitle}`, description: heroLead, h1: [heroTitle], lead: heroLead, leadStrong: '' });
}

function pageLinks(locale) {
  const n = homeFor(locale).nav;
  return [
    { label: n.overview, href: `/${locale}/` },
    { label: n.organism, href: `/${locale}/#organism` },
    { label: locale.startsWith('zh') ? '相关性' : 'Correlation', href: `/${locale}/#correlation` },
    { label: n.moments, href: `/${locale}/#moments` },
    { label: n.triage || 'Triage', href: `/${locale}/#siren-triage` },
    { label: n.privacy, href: `/${locale}/#privacy` },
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
const rawNerves = rawOrganism.pairs.filter((p) => Math.abs(p.r) >= 0.4).length;
const organism = applyEvidence(rawOrganism, signalEvidence);
// The triage chapter is filled in the browser from the live triage view
// (src/siren-home.mjs); the build ships only the labels.
const sirenFull = 'https://srn.observer/?view=relay';
const sirenTriageCopy = {
  en: { title: 'Siren triage, live', lede: 'Every finding is graded by the same evidence levels before anyone is paged. Figures are live from our production cluster. Signed out, node, namespace and workload names are replaced by hashes that rotate monthly.', restarts: 'container restarts in 24 h', looping: 'workloads restarting more than 20 times', targets: 'scrape targets down', alwaysOn: 'alert rules firing now', nodes: 'nodes with under 80% Ready time over 7 days', full: 'Open live triage' },
  'zh-CN': { title: 'Siren 值班分诊，实时', lede: '每条结论在叫人之前都按同一套证据等级分级。数字直接取自我们的生产集群，实时更新；未登录时，节点、命名空间和工作负载名称换成按月轮换的哈希。', restarts: '24 小时容器重启', looping: '个工作负载重启超过 20 次', targets: '采集目标掉线', alwaysOn: '条告警规则此刻在响', nodes: '个节点 7 天 Ready 时间低于 80%', full: '打开实时分诊' },
};
const organismDashboards = JSON.parse(readFileSync(join(sourceDir, 'data', 'organism-dashboards.json'), 'utf8')).dashboards;
const corrOrder = orderByEvidence(organism.pairs, organism.series.length);
const organismOrder = ['heart', 'skin', 'ear'];
const hourWord = { en: 'h', 'zh-CN': ' 小时', 'zh-TW': ' 小時', ja: ' 時間' };

function organismGap(locale) {
  const ts = organism.events.map((e) => e.t);
  if (ts.length < 2) return '';
  const gaps = ts.slice(1).map((v, i) => ((v - ts[i]) * signalSnapshot.stepSeconds) / 3600);
  const same = gaps.every((g) => g === gaps[0]);
  const word = hourWord[locale] || hourWord.en;
  return `${same ? '' : '~'}${Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)}${word}`;
}

function organismFill(template, values) {
  return template.replace(/\{(\w+)\}/g, (_, key) => (values[key] ?? `{${key}}`));
}

// 2D fallback and alternate view: the same strips laid flat, one per row, with
// the stitched moments drawn as vertical seams. Rendered at build time.
function organismSvg(o) {
  const rows = organismOrder.flatMap((organ) => organism.series.map((s, k) => ({ s, k })).filter(({ s }) => s.organ === organ));
  const W = 1100; const L = 210; const RH = 44; const TOP = 26;
  const H = TOP + rows.length * RH + 24;
  const x = (ti) => L + (ti / (signalSnapshot.points - 1)) * (W - L - 10);
  const parts = [`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${htmlEscape(o.mode2d)}">`];
  for (let h = 0; h <= 24; h += 6) {
    const ti = Math.min(signalSnapshot.points - 1, Math.round((h * 3600) / signalSnapshot.stepSeconds));
    parts.push(`<line class="o-grid" x1="${x(ti).toFixed(1)}" x2="${x(ti).toFixed(1)}" y1="${TOP - 8}" y2="${H - 18}"/>`);
    parts.push(`<text class="o-axis" x="${x(ti).toFixed(1)}" y="${H - 4}" text-anchor="middle">${htmlEscape(h === 24 ? o.now : organismFill(o.hoursAgo, { h: 24 - h }))}</text>`);
  }
  organism.events.forEach((e) => {
    const ys = e.hits.map((hit) => rows.findIndex((r) => r.k === hit.k));
    const y1 = TOP + Math.min(...ys) * RH + 4;
    const y2 = TOP + Math.max(...ys) * RH + RH - 4;
    parts.push(`<line class="o-seam" x1="${x(e.t).toFixed(1)}" x2="${x(e.t).toFixed(1)}" y1="${y1}" y2="${y2}"/>`);
  });
  rows.forEach(({ s, k }, row) => {
    const mid = TOP + row * RH + RH / 2;
    const y = (z) => mid - Math.tanh(z / 5) * (RH * 0.46);
    const d = s.z.map((z, ti) => `${ti ? 'L' : 'M'}${x(ti).toFixed(1)} ${y(z).toFixed(1)}`).join('');
    parts.push(`<g class="o-row o-${s.organ}"><text class="o-label" x="0" y="${mid + 4}">${htmlEscape(o.labels[s.id])}</text><line class="o-base" x1="${L}" x2="${W - 10}" y1="${mid}" y2="${mid}"/><path d="${d}"/>`);
    organism.events.forEach((e) => {
      const hit = e.hits.find((h) => h.k === k);
      if (hit) parts.push(`<circle class="o-knot" cx="${x(e.t).toFixed(1)}" cy="${y(s.z[e.t]).toFixed(1)}" r="3.2"/>`);
    });
    parts.push('</g>');
  });
  parts.push('</svg>');
  return parts.join('');
}

// Correlation matrix, rows and columns in correlation order so blocks of
// signals that move together read as squares on the diagonal.
function organismMatrix(o) {
  const n = corrOrder.length;
  const C = 30; const L = 190; const T = 12;
  const cells = [];
  corrOrder.forEach((a, i) => {
    cells.push(`<text class="o-label" x="${L - 8}" y="${T + i * C + C / 2 + 4}" text-anchor="end">${htmlEscape(o.labels[organism.series[a].id])}</text>`);
    corrOrder.forEach((b, j) => {
      const pr = a === b ? null : organism.pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
      const v = a === b ? 1 : pr && pr.level >= 1 ? pr.r : 0;
      const fillc = v >= 0 ? `rgba(255,${Math.round(214 - 120 * v)},${Math.round(140 - 80 * v)},${(Math.abs(v) * 0.9).toFixed(2)})` : `rgba(125,211,252,${(Math.abs(v) * 0.9).toFixed(2)})`;
      cells.push(`<rect x="${L + j * C}" y="${T + i * C}" width="${C - 2}" height="${C - 2}" rx="3" fill="${fillc}"><title>${htmlEscape(`${o.labels[organism.series[a].id]} ↔ ${o.labels[organism.series[b].id]}${pr ? `: r ${pr.r.toFixed(2)} · ${o.levels[pr.level]}${pr.blockedBy ? ` · ${o.notHigher}: ${o.blockers[pr.blockedBy] || pr.blockedBy}` : ''}` : ''}`)}</title></rect>`);
      if (pr && pr.level >= 1) cells.push(`<text class="o-cell" x="${L + j * C + (C - 2) / 2}" y="${T + i * C + C / 2 + 3}" text-anchor="middle">L${pr.level}</text>`);
    });
  });
  return `<svg class="o-matrix" viewBox="0 0 ${L + n * C + 10} ${T + n * C + 10}" role="img" aria-label="${htmlEscape(o.inside)}">${cells.join('')}</svg>`;
}

function renderOrganism(locale) {
  const o = organismFill(JSON.stringify(organismCopyFor(locale)), { name: JSON.stringify(product.name).slice(1, -1) });
  const t = JSON.parse(o);
  const gap = organismGap(locale);
  const top = organism.pairs[0];
  const label = (k) => t.labels[organism.series[k].id];
  const date = signalSnapshot.start.slice(0, 10);
  const summary = organism.events.length ? organismFill(t.summary, { events: organism.events.length, gap, null: organism.moments.nullMean.toFixed(1), p: organism.moments.p }) : t.summaryNone;
  const strongest = top && top.level >= 1 ? organismFill(t.strongest, { a: label(top.a), b: label(top.b), r: `${top.r > 0 ? '+' : ''}${top.r.toFixed(2)}`, level: t.levels[top.level] }) : '';
  const verified = organism.pairs.filter((p) => p.level >= 1).length;
  const evidenceLine = organismFill(t.evidence, { n: verified, m: organism.pairs.length, raw: rawNerves });
  const clientData = {
    name: product.name,
    start: signalSnapshot.start,
    stepSeconds: signalSnapshot.stepSeconds,
    points: signalSnapshot.points,
    series: organism.series.map(({ id, organ, unit, query, values, median, z, beat }) => ({ id, organ, unit, query, values, median, z, beat })),
    pairs: organism.pairs.filter((p) => p.level >= 1),
    events: organism.events,
    dashboards: organismDashboards,
    corrOrder,
    t,
  };
  const organChips = organismOrder.map((organ) => {
    const ks = organism.series.map((s, k) => ({ s, k })).filter(({ s }) => s.organ === organ);
    return `<div class="o-chip-group o-${organ}"><span class="o-chip-head"><i class="sw"></i>${htmlEscape(t.organs[organ][0])}</span>${ks.map(({ s, k }) => `<button type="button" class="o-chip" data-organism-focus="strip:${k}" aria-pressed="false">${htmlEscape(t.labels[s.id])}</button>`).join('')}</div>`;
  }).join('');
  const dashChips = organismDashboards.map((d, i) => `<button type="button" class="o-chip" data-organism-focus="dash:${i}" aria-pressed="false"><i class="sw eye"></i>${htmlEscape(t.dashboards[d.id] || d.id)}<span>${d.signals.length}</span></button>`).join('');
  const momentChips = organism.events.map((e, i) => {
    const d = new Date(e.at);
    const hhmm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
    return `<button type="button" class="o-chip o-moment" data-organism-focus="event:${i}" aria-pressed="false"><i class="sw stitch"></i>${hhmm}<span>${e.hits.length}</span></button>`;
  }).join('');
  return `<section class="organism" id="organism" data-organism data-mode="2d" aria-label="${htmlEscape(t.nav)}">
          <div class="wrap">
            <div class="organism-tools"><p class="organism-attention" data-organism-attention aria-live="polite"></p><span class="o-tool-buttons"><button class="o-mode" type="button" data-organism-layout data-label-organ="${htmlEscape(t.layoutOrgan)}" data-label-corr="${htmlEscape(t.layoutCorr)}" aria-pressed="false" hidden>${htmlEscape(t.layoutCorr)}</button><button class="o-mode" type="button" data-organism-mode data-label2d="${htmlEscape(t.mode2d)}" data-label3d="${htmlEscape(t.mode3d)}" hidden>${htmlEscape(t.mode2d)}</button></span></div>
            <div class="organism-stage" data-organism-stage>
              <canvas tabindex="0" role="img" aria-label="${htmlEscape(`${summary} ${strongest}`)}"></canvas>
              <div class="organism-zoom">
                <button type="button" data-organism-action="zoom-in" aria-label="${htmlEscape(t.zoomIn)}">+</button>
                <button type="button" data-organism-action="zoom-out" aria-label="${htmlEscape(t.zoomOut)}">−</button>
                <button type="button" data-organism-action="reset" aria-label="${htmlEscape(t.reset)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/></svg></button>
              </div>
            </div>
            <figure class="organism-2d">${organismSvg(t)}${organismMatrix(t)}</figure>
            <div class="organism-panel" data-organism-panel>
              <div class="o-intro"><p class="big">${htmlEscape(summary)}</p><p>${htmlEscape(strongest)}</p><p class="o-evidence">${htmlEscape(evidenceLine)}</p></div>
              <p class="o-hint">${htmlEscape(t.hint)}</p>
            </div>
            <div class="organism-chips">
              ${organChips}
              <div class="o-chip-group o-moments"><span class="o-chip-head">${htmlEscape(t.eyesHead)}</span>${dashChips}</div>
              <div class="o-chip-group o-moments"><span class="o-chip-head">${htmlEscape(t.chips)}</span>${momentChips}</div>
            </div>
            <ul class="organism-legend">
              <li><i class="sw stitch"></i>${htmlEscape(t.legendStitch)}</li>
              <li><i class="sw nerve"></i>${htmlEscape(t.legendNerve)}</li>
            </ul>
            <p class="organism-source">${htmlEscape(organismFill(t.source, { date }))} <a href="/api/public/organism.json">organism.json</a></p>
          </div>
          <script type="application/json" data-organism-data>${JSON.stringify(clientData).replaceAll('<', '\\u003c')}</script>
        </section>`;
}

function renderPage(locale) {
  const t = homeFor(locale);
  const o = organismCopyFor(locale);
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const lines = (parts) => parts.map(htmlEscape).join('<br>');
  const fill = organismFill;
  const top = organism.pairs[0];
  const r = top && top.level >= 1 ? `${top.r > 0 ? '+' : ''}${top.r.toFixed(2)} · L${top.level}` : '';
  const label = (k) => o.labels[organism.series[k].id];
  const contact = `mailto:contact@re8ch.com?subject=${encodeURIComponent(product.emailSubject)}`;
  const moments = organism.events.length >= 2 ? `
        <section class="chapter" id="moments">
          <h2>${lines(t.momentsTitle.map((line) => fill(line, { n: organism.events.length, gap: organismGap(locale) })))}</h2>
          <p class="lede">${htmlEscape(t.momentsLead)}</p>
          ${r ? `<p class="figure big"><span>r = ${r}</span></p><p class="note">${htmlEscape(fill(t.strongestNote, { a: label(top.a), b: label(top.b) }))}</p>` : ''}
        </section>` : '';
  const eyes = organismDashboards.map((d) => `<div><strong>${htmlEscape(o.dashboards[d.id] || d.id)}</strong><p>${htmlEscape(fill(t.watches, { n: d.signals.length }))} · ${htmlEscape(d.signals.map((id) => o.labels[id]).join(', '))}</p></div>`).join('');
  const st = sirenTriageCopy[locale] || sirenTriageCopy.en;
  const triage = `
        <section class="chapter" id="siren-triage" data-siren-triage>
          <h2>${htmlEscape(st.title)}</h2>
          <p class="lede">${htmlEscape(st.lede)}</p>
          <p class="note" data-siren-mode aria-live="polite"></p>
          <div class="figure trio">
            <div><strong data-siren-fact="restarts">—</strong><p>${htmlEscape(st.restarts)}</p></div>
            <div><strong data-siren-fact="looping">—</strong><p>${htmlEscape(st.looping)}</p></div>
            <div><strong data-siren-fact="targets">—</strong><p>${htmlEscape(st.targets)}</p></div>
            <div><strong data-siren-fact="firing">—</strong><p>${htmlEscape(st.alwaysOn)}</p></div>
            <div><strong data-siren-fact="nodes">—</strong><p>${htmlEscape(st.nodes)}</p></div>
          </div>
          <ol class="siren-top" data-siren-top></ol>
          <p class="note"><a href="${htmlEscape(sirenFull)}">${htmlEscape(st.full)} →</a></p>
        </section>`;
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
    <link rel="stylesheet" href="/health.css?v=109">
    <link rel="stylesheet" href="/stage.css?v=${assetVersion}">
    <link rel="stylesheet" href="/organism.css?v=${assetVersion}">
    <link rel="stylesheet" href="${sharedShellAsset('navigator', 're8ch-navigator.css')}">
    <link rel="stylesheet" href="${sharedShellAsset('footer', 're8ch-footer.css')}">
    ${sharedAssetLoader()}
  <script defer src="https://brand-assets.re8ch.com/dist/contact/v1/card.js"></script>
</head>
  <body class="stage" data-product="${product.id}">
    <re8ch-navigator theme="dark" product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(pageLinks(locale))}' language-options='${jsonAttr(languageOptions())}' language-mode="available" extra-actions='${jsonAttr([{ label: 'Sign in', href: authStartUrl(locale) }])}'></re8ch-navigator>
    <main>
      <a style="display:block;padding:14px 5%;color:#8bd8ff;background:#101823" href="https://srn.observer/?view=charts">Siren Live ↗ · ${locale.startsWith('zh')?'实时看板 · 热力图 · 相关性 · 怪兽 · 传达':'Charts · Heatmap · Correlation · Organism · Relay'}</a>
      <a style="margin:8px 5%;color:#8bd8ff" href="https://srn.observer/?view=desk">${locale.startsWith('zh')?'研究台 · 指标比较与事件回放':'Research desk · Compare signals and replay incidents'} ↗</a>
      <a data-siren-account style="display:inline-block;margin:8px 5%;color:#8bd8ff" href="https://srn.observer/auth/login">Sign in to Siren</a>
      <section id="health" aria-label="Siren">
        <noscript><a href="#siren-triage">Siren · ${htmlEscape(st.title)}</a></noscript>
      </section>
      <script defer src="/lightweight-charts-5.3.js"></script>
      <script defer src="/workspace.js?v=123"></script>
      <script defer src="/health.js?v=123"></script>
      <script type="module" src="/siren-home.mjs?v=123"></script>
      <header class="hero">
        <div class="hero-copy">
          <p class="eyebrow">${htmlEscape(product.name)}</p>
          <h1>${lines(t.h1)}</h1>
          <p class="lede">${htmlEscape(t.lead)}${t.leadStrong ? ` <b>${htmlEscape(t.leadStrong)}</b>` : ''}</p>
          <div class="ctas"><a class="pill" href="https://re8ch.com/inquire?site=srn.observer&amp;page=/${locale}/">${htmlEscape(t.contact)}</a><a class="more" href="#moments">${htmlEscape(t.more)}</a></div>
          ${feedback(locale, contact)}
        </div>
        ${renderOrganism(locale)}
      </header>
      <section class="chapter" id="correlation">
        <h2>${locale.startsWith('zh') ? '信号相关性' : 'Signal correlation'}</h2>
        <p class="note">${htmlEscape(signalSnapshot.start.slice(0, 10))} UTC · ${locale.startsWith('zh') ? '公开快照 · 标准化趋势。相关性不代表因果关系。' : 'Public snapshot · Standardized trends. Correlation does not establish causation.'}</p>
        <select id="signal-pair" aria-label="${locale.startsWith('zh') ? '选择信号对' : 'Signal pair'}" style="color:inherit;background:transparent;border:1px solid currentColor;border-radius:8px;padding:12px;max-width:100%;font:inherit"></select>
        <p id="pair-summary" aria-live="polite"></p>
        <svg viewBox="0 0 840 254" width="100%" role="img" aria-labelledby="pair-summary" id="pair-chart"></svg>
        <div class="ctas">
          <a class="pill" href="https://grafana.service.re8ch.com/grafana/dashboards">${locale.startsWith('zh') ? '用 BiziOps 查看已授权看板' : 'View my dashboards with BiziOps'} →</a>
          <a class="more" href="https://siren.service.re8ch.com/openapi.json">OpenAPI 3.1</a>
        </div>
      </section>
      ${moments}${triage}
      <section class="chapter">
        <h2>${htmlEscape(t.eyesTitle)}</h2>
        <p class="lede">${htmlEscape(t.eyesLead)}</p>
        <div class="figure trio">${eyes}</div>
      </section>
      <section class="chapter paper" id="privacy">
        <h2>${htmlEscape(t.privacyTitle)}</h2>
        <p class="lede">${htmlEscape(t.privacyLead)} <b>${htmlEscape(t.privacyStrong)}</b></p>
        <div class="figure trio">${t.privacy.map(([h, p]) => `<div><strong>${htmlEscape(h)}</strong><p>${htmlEscape(p)}</p></div>`).join('')}</div>
      </section>
      <section class="end">
        <h2>${lines(t.finalTitle)}</h2>
        <div class="ctas"><a class="pill" href="https://re8ch.com/inquire?site=srn.observer&amp;page=/${locale}/">${htmlEscape(t.contact)}</a><a class="more" href="https://github.com/siren-observer/observability-gitops" rel="noopener">${htmlEscape(t.details)}</a></div>
      </section>
    </main>
    <re8ch-footer active-product="${product.id}" locale="${locale}" language-options='${jsonAttr(languageOptions())}' language-mode="available" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>
    <script src="/client.js?v=${assetVersion}" defer></script>
    <script type="module" src="/siren-explorer.mjs?v=${assetVersion}"></script>
    <script src="/organism-3d.js?v=${assetVersion}" defer></script>
  </body>
</html>`;
}

function renderAccountPage(locale) {
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const links = [...pageLinks(locale), { label: 'Account', href: accountPath(locale) }];
  return `<!doctype html>
<html lang="${htmlEscape(locale)}" dir="${dir}" data-product="${product.id}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Account | ${product.name}</title>
    <meta name="description" content="Shared RE8CH login and service link status for ${product.name}.">
    <meta name="theme-color" content="#f7f9fc">
    <link rel="canonical" href="${accountUrl(locale)}">
    <link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">
    ${alternateLinks('account/')}
    ${faviconLinks()}
    <link rel="stylesheet" href="${sharedShellAsset('navigator', 're8ch-navigator.css')}">
    <link rel="stylesheet" href="${sharedShellAsset('footer', 're8ch-footer.css')}">
    ${sharedAssetLoader()}
    <style>:root{color-scheme:light;--ink:#06101f;--muted:#56647a;--line:#dce4ef;--soft:#f6f8fb;--paper:#fff;--accent:#d50c14}*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:0}.shell{min-height:100svh}.account{margin:0 auto;max-width:1040px;padding:clamp(84px,10vw,126px) clamp(18px,5vw,56px) 48px}.eyebrow{color:var(--accent);font-size:13px;font-weight:950;text-transform:uppercase}h1{font-size:clamp(42px,7vw,78px);line-height:.95;margin:16px 0}.lead{color:#26354a;font-size:clamp(19px,2.5vw,26px);font-weight:800;line-height:1.25;max-width:760px}.grid{display:grid;gap:16px;grid-template-columns:minmax(0,1.05fr) minmax(280px,.95fr);margin-top:30px}.card{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:22px}.card h2{font-size:22px;margin:0 0 14px}.kv{display:grid;gap:10px}.kv div{border-top:1px solid var(--line);display:grid;gap:4px;padding-top:10px}.kv span{color:var(--muted);font-size:12px;font-weight:900;text-transform:uppercase}.kv strong{font-size:16px;overflow-wrap:anywhere}.button{align-items:center;border:1px solid var(--line);border-radius:8px;color:var(--ink);display:inline-flex;font-weight:900;justify-content:center;min-height:44px;padding:0 16px;text-decoration:none}.primary{background:var(--ink);border-color:var(--ink);color:#fff}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.hidden{display:none}.status{background:#edf9f2;border:1px solid #bfe8cd;border-radius:8px;color:#14532d;font-weight:900;margin-top:16px;padding:12px 14px}@media(max-width:820px){.grid{grid-template-columns:1fr}}</style>
  </head>
  <body>
    <div class="shell">
      <re8ch-navigator product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(links)}' language-options='${jsonAttr(languageOptions('account/'))}' language-mode="available" extra-actions='${jsonAttr([{ label: 'Sign in', href: authStartUrl(locale) }])}'></re8ch-navigator>
      <main class="account">
        <p class="eyebrow">RE8CH Account</p>
        <h1>${product.name} account</h1>
        <p class="lead">Use one RE8CH login across product sites. ${product.name} uses this identity for observability access and support-scoped permissions.</p>
        <div class="grid">
          <section class="card">
            <h2>Identity</h2>
            <div class="kv">
              <div><span>Status</span><strong data-auth-status>Checking session</strong></div>
              <div><span>Email</span><strong data-auth-email>--</strong></div>
              <div><span>Name</span><strong data-auth-name>--</strong></div>
              <div><span>Provider</span><strong data-auth-provider>--</strong></div>
              <div><span>Subject</span><strong data-auth-subject>--</strong></div>
            </div>
            <div class="actions">
              <a class="button primary" data-auth-login href="${authStartUrl(locale)}">Sign in with RE8CH</a>
              <button class="button hidden" data-auth-logout type="button">Sign out</button>
            </div>
          </section>
          <aside class="card">
            <h2>Service Link</h2>
            <div class="kv">
              <div><span>Service</span><strong>${product.id}</strong></div>
              <div><span>Data Plane</span><strong>Public observable snapshots stay anonymous</strong></div>
              <div><span>Access Scope</span><strong>Operational identity, support, and future service requests</strong></div>
            </div>
            <p class="status">This account is shared at the identity layer. Product data remains service-local.</p>
          </aside>
        </div>
      </main>
      <re8ch-footer active-product="${product.id}" locale="${locale}" language-options='${jsonAttr(languageOptions('account/'))}' language-mode="available" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>
    </div>
    <script>${accountAuthScript()}</script>
  </body>
</html>`;
}

function renderIndex() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0; url=/en/"><title>${product.name}</title><link rel="canonical" href="${localeUrl('en')}"><link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">${alternateLinks()}${faviconLinks()}</head><body><p><a href="/en/">${product.name}</a></p></body></html>`;
}

function renderSitemap() {
  const urls = [];
  for (const path of ['', 'account/']) {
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
for (const file of ['siren-account.js', 'siren-data.mjs', 'siren-home.mjs','live.html','live.css','live.mjs','desk.mjs','siren-verify.js','monster.mjs','signal-correlation.mjs','native-view.html', 'native-view.js', 'stage.css', 'health.css', 'health.js', 'workspace.js', 'siren-explorer.mjs', 'organism.css', 'organism-3d.js', 'client.js', '_worker.js', '_headers', 'brand-icon.png', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  const source = join(sourceDir, file);
  if (existsSync(source)) copyFileSync(source, join(outputDir, file));
}
const chartPackage = join(root, 'node_modules/lightweight-charts');
copyFileSync(join(chartPackage,'dist/lightweight-charts.standalone.production.js'),join(outputDir,'lightweight-charts-5.3.js'));
copyFileSync(join(chartPackage,'LICENSE'),join(outputDir,'lightweight-charts-license.txt'));
const analyticsSource = isChina
  ? ''
  : readFileSync(join(sourceDir, 'analytics.js'), 'utf8')
    .replace('__RE8CH_ANALYTICS_CONFIG__', JSON.stringify(analyticsConfig));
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
  const accountDir = join(localeDir, 'account');
  mkdirSync(accountDir, { recursive: true });
  writeFileSync(join(accountDir, 'index.html'), renderAccountPage(locale));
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
  return `<details style="margin:1rem auto;text-align:center;font-size:1rem;line-height:1.5">
    <summary style="cursor:pointer;padding:.6rem;color:var(--accent)">${title}</summary>
    <div style="display:flex;flex-wrap:wrap;gap:.75rem 1.25rem;justify-content:center">
      <a class="more" href="${community}/discussions">${ask} · GitHub ↗</a>
      <a class="more" href="${community}/issues/new/choose">${bug} · GitHub ↗</a>
      <a class="more" href="${mail}">${email} · <bdi>contact@re8ch.com</bdi></a>
    </div>
  </details>`;
}

// Siren's hero is its own organism (real signals, eyes = dashboards); the shared
// decorative exhibit stage is not injected here.
