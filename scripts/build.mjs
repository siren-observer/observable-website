import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const sourceDir = join(root, 'src');
const isChina = process.argv.includes('--china') || process.env.BRAND_ASSETS_REGION === 'zh';
const outputDir = join(root, isChina ? 'dist-cn' : 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const siteUrl = (process.env.SITE_URL || (isChina ? 'https://cn.observable.re8ch.com' : 'https://observable.re8ch.com')).replace(/\/+$/, '');
const rtlLocales = new Set(['ar', 'fa', 'ur', 'he']);
const assetVersion = '20260615-i18n-seo-1';
const navigatorVersion = '20260616-navigator-ui-indexnow-3';
const footerVersion = '20260616-footer-backlinks-1';
const indexNowKey = '4790e3784bdc45bf85e11ff304b3868f';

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
  name: 'RE8CH Observable',
  iconPath: '/PRODUCTS/observable/SVG/icon.svg',
  pngPath: '/PRODUCTS/observable/PNG/icon.png',
  endpoint: '/api/public/observable.json',
  emailSubject: 'RE8CH Observable',
  accent: '#f81018',
};

const copy = {
  en: {
    title: 'RE8CH Observable | Observability signal layer',
    description: 'RE8CH Observable explains the request path across gateway, control plane, worker pool, and service runtime without exposing private infrastructure.',
    nav: ['Metrics', 'Workflow', 'Live Case'],
    eyebrow: 'RE8CH OBSERVABLE',
    heroTitle: 'Signals leave the runtime, then become explainable operations.',
    heroLead: 'A localized product surface for build, delivery, scheduling, and health signals across the RE8CH runtime layer.',
    primary: 'Watch traffic flow',
    secondary: 'Open Observable',
    metricsTitle: 'Operational signals',
    metricsLead: 'The public page keeps the numbers compact: readiness, node count, and running workloads.',
    workflowTitle: 'Live infrastructure flow',
    proofTitle: 'Proof without exposing the cluster.',
    proofLead: 'Names, IPs, users, and namespaces stay private. The page shows topology behavior and aggregate readiness only.',
    liveTitle: 'Live case',
    liveLead: 'Open the anonymous public snapshot behind this traffic simulation.',
    json: 'View JSON',
  },
  'zh-CN': {
    title: 'RE8CH Observable | 可观测信号层',
    description: 'RE8CH Observable 展示 Gateway、Control Plane、Worker Pool 与 Service 的请求路径，同时不暴露私有基础设施。',
    nav: ['指标', '工作流', '公开案例'],
    eyebrow: 'RE8CH 可观测',
    heroTitle: '流量进入可观测，然后找到合适的运行时。',
    heroLead: '面向 RE8CH 运行层的本地化产品页，解释构建、交付、调度和健康信号。',
    primary: '查看流量路径',
    secondary: '打开 Observable',
    metricsTitle: '运行信号',
    metricsLead: '公开页面只保留关键数字：就绪度、节点数和运行工作负载。',
    workflowTitle: '实时基础设施流',
    proofTitle: '证明能力，但不暴露可观测。',
    proofLead: '名称、IP、用户和 namespace 保持私有；页面只展示拓扑行为和聚合就绪度。',
    liveTitle: '公开案例',
    liveLead: '打开这次流量模拟背后的匿名公开快照。',
    json: '查看 JSON',
  },
  'zh-TW': {
    title: 'RE8CH Observable | 可觀測訊號層',
    description: 'RE8CH Observable 展示 Gateway、Control Plane、Worker Pool 與 Service 的請求路徑，同時不暴露私有基礎設施。',
    nav: ['指標', '工作流', '公開案例'],
    eyebrow: 'RE8CH 可觀測',
    heroTitle: '流量進入可觀測，然後找到合適的執行期。',
    heroLead: '面向 RE8CH 執行層的在地化產品頁，說明建置、交付、調度與健康訊號。',
    primary: '查看流量路徑',
    secondary: '開啟 Observable',
    metricsTitle: '執行訊號',
    metricsLead: '公開頁面只保留關鍵數字：就緒度、節點數與執行工作負載。',
    workflowTitle: '即時基礎設施流',
    proofTitle: '證明能力，但不暴露可觀測。',
    proofLead: '名稱、IP、使用者與 namespace 維持私有；頁面只展示拓撲行為與聚合就緒度。',
    liveTitle: '公開案例',
    liveLead: '開啟這次流量模擬背後的匿名公開快照。',
    json: '查看 JSON',
  },
};

const localized = {
  es: ['Capa de entrega runtime', 'El tráfico entra al clúster y encuentra el runtime correcto.', 'Superficie localizada para compilación, entrega, programación y salud del runtime RE8CH.'],
  ar: ['طبقة تسليم التشغيل', 'تدخل الحركة إلى العنقود ثم تجد بيئة التشغيل المناسبة.', 'سطح منتج محلي للبناء والتسليم والجدولة وإشارات الصحة في RE8CH.'],
  hi: ['रनटाइम डिलीवरी लेयर', 'ट्रैफिक क्लस्टर में आता है और सही runtime खोजता है.', 'RE8CH runtime layer के build, delivery, scheduling और health signals के लिए स्थानीयकृत product surface.'],
  'pt-BR': ['Camada de entrega runtime', 'O tráfego entra no cluster e encontra o runtime certo.', 'Superfície localizada para build, entrega, agendamento e sinais de saúde do runtime RE8CH.'],
  bn: ['রানটাইম ডেলিভারি স্তর', 'ট্রাফিক ক্লাস্টারে ঢুকে সঠিক runtime খুঁজে পায়।', 'RE8CH runtime স্তরের build, delivery, scheduling ও health signal-এর localized product surface।'],
  ru: ['Слой доставки runtime', 'Трафик входит в кластер и находит правильный runtime.', 'Локализованная продуктовая поверхность для сборки, доставки, планирования и health-сигналов RE8CH runtime.'],
  ja: ['ランタイム配信レイヤー', 'トラフィックはクラスターに入り、適切なランタイムへ届きます。', 'RE8CH ランタイム層のビルド、配信、スケジューリング、健全性シグナルを説明するローカライズされた製品面です。'],
  fr: ['Couche de livraison runtime', 'Le trafic entre dans le cluster puis trouve le bon runtime.', 'Surface produit localisée pour build, livraison, planification et signaux de santé du runtime RE8CH.'],
  de: ['Runtime-Auslieferungsschicht', 'Traffic gelangt in den Cluster und findet die passende Runtime.', 'Lokalisierte Produktfläche für Build, Delivery, Scheduling und Health-Signale der RE8CH Runtime.'],
  ko: ['런타임 전달 계층', '트래픽이 클러스터에 들어와 올바른 런타임을 찾습니다.', 'RE8CH 런타임 계층의 빌드, 전달, 스케줄링, 상태 신호를 설명하는 현지화 제품 화면입니다.'],
  id: ['Lapisan pengiriman runtime', 'Trafik masuk ke cluster lalu menemukan runtime yang tepat.', 'Permukaan produk lokal untuk build, delivery, scheduling, dan sinyal kesehatan runtime RE8CH.'],
  tr: ['Runtime teslim katmanı', 'Trafik kümeye girer ve doğru runtime yolunu bulur.', 'RE8CH runtime katmanında build, teslim, zamanlama ve sağlık sinyalleri için yerelleştirilmiş ürün yüzeyi.'],
  vi: ['Lớp phân phối runtime', 'Lưu lượng vào cluster rồi tìm đúng runtime.', 'Bề mặt sản phẩm bản địa hóa cho build, delivery, scheduling và tín hiệu sức khỏe runtime RE8CH.'],
  it: ['Livello di consegna runtime', 'Il traffico entra nel cluster e trova il runtime corretto.', 'Superficie prodotto localizzata per build, delivery, scheduling e segnali di salute del runtime RE8CH.'],
  fa: ['لایه تحویل runtime', 'ترافیک وارد کلاستر می‌شود و runtime درست را پیدا می‌کند.', 'سطح محصول بومی‌سازی‌شده برای build، delivery، scheduling و سیگنال‌های سلامت runtime در RE8CH.'],
  ur: ['رن ٹائم ڈلیوری لیئر', 'ٹریفک کلسٹر میں داخل ہو کر درست runtime تلاش کرتا ہے۔', 'RE8CH runtime layer کے build، delivery، scheduling اور health signals کے لیے مقامی product surface۔'],
  th: ['ชั้นส่งมอบ runtime', 'ทราฟฟิกเข้าสู่คลัสเตอร์แล้วพบ runtime ที่ถูกต้อง', 'หน้าผลิตภัณฑ์ที่แปลสำหรับ build, delivery, scheduling และสัญญาณสุขภาพของ runtime RE8CH'],
  pl: ['Warstwa dostarczania runtime', 'Ruch wchodzi do klastra i znajduje właściwy runtime.', 'Zlokalizowana powierzchnia produktu dla build, delivery, scheduling i sygnałów zdrowia runtime RE8CH.'],
  nl: ['Runtime-leveringslaag', 'Verkeer komt het cluster binnen en vindt de juiste runtime.', 'Gelokaliseerd productoppervlak voor build, delivery, scheduling en gezondheidssignalen van RE8CH runtime.'],
  sw: ['Tabaka la uwasilishaji runtime', 'Trafiki huingia kwenye cluster na kupata runtime sahihi.', 'Uso wa bidhaa uliotafsiriwa kwa build, delivery, scheduling na ishara za afya za runtime ya RE8CH.'],
  ms: ['Lapisan penghantaran runtime', 'Trafik masuk ke cluster dan menemui runtime yang betul.', 'Permukaan produk setempat untuk build, delivery, scheduling dan isyarat kesihatan runtime RE8CH.'],
  fil: ['Observability signal layer', 'Papasok ang traffic sa cluster at hahanapin ang tamang runtime.', 'Localized product surface para sa build, delivery, scheduling, at health signals ng RE8CH runtime.'],
  uk: ['Шар доставки runtime', 'Трафік входить у кластер і знаходить правильний runtime.', 'Локалізована продуктова поверхня для build, delivery, scheduling і health-сигналів runtime RE8CH.'],
  he: ['שכבת מסירת runtime', 'התעבורה נכנסת לקלאסטר ומוצאת את ה-runtime הנכון.', 'משטח מוצר מקומי ל-build, delivery, scheduling ואותות בריאות של runtime RE8CH.'],
};

for (const [locale, [shortTitle, heroTitle, heroLead]] of Object.entries(localized)) {
  copy[locale] = {
    ...copy.en,
    title: `RE8CH Observable | ${shortTitle}`,
    description: heroLead,
    heroTitle,
    heroLead,
  };
}

function htmlEscape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function jsonAttr(value) {
  return htmlEscape(JSON.stringify(value));
}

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

function renderPage(locale) {
  const t = copy[locale];
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const links = [
    { label: t.nav[0], href: `/${locale}/#metrics` },
    { label: t.nav[1], href: `/${locale}/#workflow` },
    { label: t.nav[2], href: `/${locale}/#live` },
  ];
  return `<!doctype html>
<html lang="${htmlEscape(locale)}" dir="${dir}" data-product="${product.id}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${htmlEscape(t.title)}</title>
    <meta name="description" content="${htmlEscape(t.description)}">
    <meta name="theme-color" content="#06101c">
    <meta property="og:url" content="${localeUrl(locale)}">
    <meta property="og:site_name" content="${product.name}">
    <link rel="canonical" href="${localeUrl(locale)}">
    <link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">
    ${alternateLinks()}
    <link rel="icon" href="${brandAssetsBaseUrl}${product.iconPath}?v=20260615-logo-fragments-2" type="image/svg+xml">
    <link rel="apple-touch-icon" href="${brandAssetsBaseUrl}${product.pngPath}?v=20260615-logo-fragments-2">
    <link rel="stylesheet" href="/styles.css?v=${assetVersion}">
    <link rel="stylesheet" href="${brandAssetsBaseUrl}/dist/re8ch-navigator.css?v=${navigatorVersion}">
    <link rel="stylesheet" href="${brandAssetsBaseUrl}/dist/re8ch-footer.css?v=${footerVersion}">
    <script>document.documentElement.dataset.theme = localStorage.getItem('re8ch-product-theme') === 'light' || localStorage.getItem('re8ch-product-theme') === 'dark' ? localStorage.getItem('re8ch-product-theme') : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');</script>
    <script type="module" src="${brandAssetsBaseUrl}/UI/re8ch-product-system/v1/re8ch-product-system.js?v=20260615-footer-system"></script>
    <script type="module" src="${brandAssetsBaseUrl}/dist/re8ch-navigator.js?v=${navigatorVersion}"></script>
    <script type="module" src="${brandAssetsBaseUrl}/dist/re8ch-footer.js?v=${footerVersion}"></script>
  </head>
  <body data-product="${product.id}">
    <div class="shell">
      <re8ch-navigator product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(links)}' language-options='${jsonAttr(languageOptions())}' language-mode="available" extra-actions='${jsonAttr([{ label: 'Contact RE8CH', href: `mailto:contact@re8ch.com?subject=${encodeURIComponent(product.emailSubject)}` }])}'></re8ch-navigator>
      <main data-live-root data-endpoint="${product.endpoint}">
        <re8ch-product-hero product="${product.id}" active-layer="${product.id}" simulation="observable-signal" eyebrow="${htmlEscape(t.eyebrow)}" title="${htmlEscape(t.heroTitle)}" subtitle="User Request → Gateway → Cloud Function → Control Plane → Worker Pool → Service" lead="${htmlEscape(t.heroLead)}" primary-label="${htmlEscape(t.primary)}" primary-href="#workflow" secondary-label="${htmlEscape(t.secondary)}" secondary-href="https://observable.re8ch.com/${locale}/"></re8ch-product-hero>
        <section class="section white" id="metrics"><div class="wrap"><div class="section-head"><h2>${htmlEscape(t.metricsTitle)}</h2><p>${htmlEscape(t.metricsLead)}</p></div><div class="metrics-row"><article class="metric-card"><small>Signal quality</small><strong data-live-percent="quality.signalQuality">--</strong><span>Workload readiness</span></article><article class="metric-card"><small>Streams</small><strong data-live-value="summary.streams">--</strong><span>Control, worker, edge</span></article><article class="metric-card"><small>Alerts</small><strong data-live-value="summary.alerts">--</strong><span>Running objects</span></article></div></div></section>
        <section class="section" id="workflow"><div class="wrap"><article class="workflow-card"><header><h3>${htmlEscape(t.workflowTitle)}</h3><span class="status-pill"><i></i><span data-live-state>Loading snapshot</span></span></header><div class="workflow-visual"><div class="simulation-card" data-simulation="cluster"><canvas class="simulation-canvas" aria-hidden="true"></canvas><div class="simulation-fallback" aria-hidden="true"><div class="fallback-step"><i></i>Gateway</div><div class="fallback-step"><i></i>Control plane</div><div class="fallback-step"><i></i>Worker pool</div></div></div></div></article></div></section>
        <section class="section white"><div class="wrap proof-grid"><article class="proof-card"><h3>${htmlEscape(t.proofTitle)}</h3><p data-proof-note>${htmlEscape(t.proofLead)}</p></article><aside class="proof-card mini-proof"><div class="ring" data-compliance-ring><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="44"></circle><circle class="value" cx="60" cy="60" r="44"></circle></svg><strong>--</strong></div></aside></div></section>
        <section class="section" id="live"><div class="wrap"><article class="live-cta"><div><h2>${htmlEscape(t.liveTitle)}</h2><p>${htmlEscape(t.liveLead)}</p></div><a class="button primary" href="${product.endpoint}">${htmlEscape(t.json)}</a></article></div></section>
      </main>
      <re8ch-footer active-product="${product.id}" locale="${locale}" language-options='${jsonAttr(languageOptions())}' language-mode="available" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>
    </div>
    <script src="/client.js?v=${assetVersion}" defer></script>
    <script src="/live-data.js?v=${assetVersion}" defer></script>
    <script src="/simulation.js?v=${assetVersion}" defer></script>
  </body>
</html>`;
}

function renderIndex() {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="refresh" content="0; url=/en/"><title>${product.name}</title><link rel="canonical" href="${localeUrl('en')}"><link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">${alternateLinks()}<link rel="icon" href="${brandAssetsBaseUrl}${product.iconPath}?v=20260615-logo-fragments-2" type="image/svg+xml"></head><body><p><a href="/en/">${product.name}</a></p></body></html>`;
}

function renderSitemap() {
  const alternates = [
    ...languages.map(([code]) => `    <xhtml:link rel="alternate" hreflang="${code}" href="${localeUrl(code)}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${localeUrl('en')}"/>`,
  ].join('\n');
  const urls = languages.map(([code]) => `  <url>\n    <loc>${localeUrl(code)}</loc>\n${alternates}\n    <changefreq>weekly</changefreq>\n    <priority>${code === 'en' ? '0.9' : '0.8'}</priority>\n  </url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset\n  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n  xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>`;
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });
for (const file of ['styles.css', 'client.js', 'live-data.js', 'simulation.js', '_worker.js', '_headers']) {
  const source = join(sourceDir, file);
  if (existsSync(source)) copyFileSync(source, join(outputDir, file));
}
writeFileSync(join(outputDir, 'index.html'), renderIndex());
writeFileSync(join(outputDir, 'sitemap.xml'), renderSitemap());
writeFileSync(join(outputDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}/sitemap.xml\n`);
writeFileSync(join(outputDir, `${indexNowKey}.txt`), `${indexNowKey}\n`);
for (const [locale] of languages) {
  const localeDir = join(outputDir, locale);
  mkdirSync(localeDir, { recursive: true });
  writeFileSync(join(localeDir, 'index.html'), renderPage(locale));
}

console.log(`Built ${languages.length} localized ${product.name} pages into ${outputDir}`);
