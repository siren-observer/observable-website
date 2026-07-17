import { copyFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const sourceDir = join(root, 'src');
const isChina = process.argv.includes('--china') || process.env.BRAND_ASSETS_REGION === 'zh';
const outputDir = join(root, isChina ? 'dist-cn' : 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const brandAssetsDistBaseUrl = `${brandAssetsBaseUrl}${isChina ? '/dist' : '/dist/current'}`;
const siteUrl = (process.env.SITE_URL || (isChina ? 'https://cn.observable.re8ch.com' : 'https://observable.re8ch.com')).replace(/\/+$/, '');
const rtlLocales = new Set(['ar', 'fa', 'ur', 'he']);
const assetVersion = '20260615-i18n-seo-1';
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

function sharedAssetLoader() {
  return [
    `<script src="${brandAssetsBaseUrl}/UI/re8ch-product-system/v1/re8ch-product-system.js" defer></script>`,
    `<script src="${brandAssetsDistBaseUrl}/re8ch-navigator.js" defer></script>`,
    `<script src="${brandAssetsDistBaseUrl}/re8ch-footer.js" defer></script>`,
  ].join('');
}

function faviconLinks() {
  return `<link rel="icon" href="/favicon.ico" sizes="any">
    <link rel="icon" href="/favicon.svg" type="image/svg+xml">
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

function authStartUrl(locale) {
  return `https://api.re8ch.com/auth/start?service=${product.id}&return_to=${encodeURIComponent(accountUrl(locale))}`;
}

function accountAuthScript() {
  return `(function(){var authBase='https://api.re8ch.com/auth';var cacheKey='re8ch.auth.identity.v1';var status=document.querySelector('[data-auth-status]');var email=document.querySelector('[data-auth-email]');var name=document.querySelector('[data-auth-name]');var provider=document.querySelector('[data-auth-provider]');var subject=document.querySelector('[data-auth-subject]');var login=document.querySelector('[data-auth-login]');var logout=document.querySelector('[data-auth-logout]');function text(node,value){if(node)node.textContent=value||'--'}function authChanged(id){try{window.dispatchEvent(new CustomEvent('re8ch-auth-change',{detail:{identity:id||null}}))}catch(error){}}function decodeIdentity(value){try{var padded=value.replace(/-/g,'+').replace(/_/g,'/');while(padded.length%4)padded+='=';return JSON.parse(decodeURIComponent(escape(atob(padded))))}catch(error){return null}}function readReturnIdentity(){try{var url=new URL(location.href);var encoded=url.searchParams.get('re8ch_identity');if(!encoded)return null;url.searchParams.delete('re8ch_identity');history.replaceState(null,'',url.pathname+url.search+url.hash);var id=decodeIdentity(encoded);if(!id||!id.subject)return null;writeCache(id);return id}catch(error){return null}}function readCache(){try{var raw=localStorage.getItem(cacheKey);if(!raw)return null;var cached=JSON.parse(raw);var id=cached&&cached.identity;if(!id||!id.subject)return null;var expiresAt=Date.parse(id.expiresAt||cached.expiresAt||'');var cachedAt=Date.parse(cached.cachedAt||'')||Number(cached.cachedAt)||Date.now();var fallback=cachedAt+15*60*1000;var deadline=(isFinite(expiresAt)?expiresAt:fallback)-30000;if(Date.now()>deadline){localStorage.removeItem(cacheKey);authChanged(null);return null}return id}catch(error){return null}}function writeCache(id){try{if(!id||!id.subject){localStorage.removeItem(cacheKey);authChanged(null);return}localStorage.setItem(cacheKey,JSON.stringify({identity:id,cachedAt:new Date().toISOString(),expiresAt:id.expiresAt||''}));authChanged(id)}catch(error){}}function signedOut(){text(status,'Not signed in');text(email,'--');text(name,'--');text(provider,'--');text(subject,'--');login.classList.remove('hidden');logout.classList.add('hidden')}function signedIn(id){text(status,'Signed in');text(email,id.email||id.phone);text(name,id.name||id.preferredUsername);text(provider,id.provider);text(subject,id.subject);login.classList.add('hidden');logout.classList.remove('hidden')}var returned=readReturnIdentity();var cached=returned||readCache();if(cached)signedIn(cached);fetch(authBase+'/me',{credentials:'include',cache:'no-store'}).then(function(r){return r.json()}).then(function(data){var id=data&&data.identity;if(!id){if(!cached){writeCache(null);signedOut()}return}writeCache(id);signedIn(id)}).catch(function(){if(!cached)signedOut()});logout.addEventListener('click',function(){writeCache(null);fetch(authBase+'/logout',{method:'POST',credentials:'include'}).finally(function(){location.reload()})})})();`;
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
    { label: 'Account', href: accountPath(locale) },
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
    ${faviconLinks()}
    <link rel="stylesheet" href="/styles.css?v=${assetVersion}">
    <link rel="stylesheet" href="${brandAssetsDistBaseUrl}/re8ch-navigator.css">
    <link rel="stylesheet" href="${brandAssetsDistBaseUrl}/re8ch-footer.css">
    <script>document.documentElement.dataset.theme = localStorage.getItem('re8ch-product-theme') === 'light' || localStorage.getItem('re8ch-product-theme') === 'dark' ? localStorage.getItem('re8ch-product-theme') : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');</script>
    ${sharedAssetLoader()}
  </head>
  <body data-product="${product.id}">
    <div class="shell">
      <re8ch-navigator product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(links)}' language-options='${jsonAttr(languageOptions())}' language-mode="available" extra-actions='${jsonAttr([{ label: 'Sign in', href: authStartUrl(locale) }])}'></re8ch-navigator>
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

function renderAccountPage(locale) {
  const t = copy[locale];
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const links = [
    { label: t.nav[0], href: `/${locale}/#metrics` },
    { label: t.nav[1], href: `/${locale}/#workflow` },
    { label: t.nav[2], href: `/${locale}/#live` },
    { label: 'Account', href: accountPath(locale) },
  ];
  return `<!doctype html>
<html lang="${htmlEscape(locale)}" dir="${dir}" data-product="${product.id}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Account | ${product.name}</title>
    <meta name="description" content="Shared RE8CH login and service link status for ${product.name}.">
    <meta name="theme-color" content="#06101c">
    <link rel="canonical" href="${accountUrl(locale)}">
    <link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">
    ${alternateLinks('account/')}
    ${faviconLinks()}
    <link rel="stylesheet" href="${brandAssetsDistBaseUrl}/re8ch-navigator.css">
    <link rel="stylesheet" href="${brandAssetsDistBaseUrl}/re8ch-footer.css">
    ${sharedAssetLoader()}
    <style>:root{color-scheme:light;--ink:#06101f;--muted:#56647a;--line:#dce4ef;--soft:#f6f8fb;--paper:#fff;--accent:${product.accent}}*{box-sizing:border-box}body{margin:0;background:var(--soft);color:var(--ink);font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;letter-spacing:0}.shell{min-height:100svh}.account{margin:0 auto;max-width:1040px;padding:clamp(84px,10vw,126px) clamp(18px,5vw,56px) 48px}.eyebrow{color:var(--accent);font-size:13px;font-weight:950;text-transform:uppercase}h1{font-size:clamp(42px,7vw,78px);line-height:.95;margin:16px 0}.lead{color:#26354a;font-size:clamp(19px,2.5vw,26px);font-weight:800;line-height:1.25;max-width:760px}.grid{display:grid;gap:16px;grid-template-columns:minmax(0,1.05fr) minmax(280px,.95fr);margin-top:30px}.card{background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:22px}.card h2{font-size:22px;margin:0 0 14px}.kv{display:grid;gap:10px}.kv div{border-top:1px solid var(--line);display:grid;gap:4px;padding-top:10px}.kv span{color:var(--muted);font-size:12px;font-weight:900;text-transform:uppercase}.kv strong{font-size:16px;overflow-wrap:anywhere}.button{align-items:center;border:1px solid var(--line);border-radius:8px;color:var(--ink);display:inline-flex;font-weight:900;justify-content:center;min-height:44px;padding:0 16px;text-decoration:none}.primary{background:var(--ink);border-color:var(--ink);color:#fff}.actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:18px}.hidden{display:none}.status{background:#edf9f2;border:1px solid #bfe8cd;border-radius:8px;color:#14532d;font-weight:900;margin-top:16px;padding:12px 14px}@media(max-width:820px){.grid{grid-template-columns:1fr}}</style>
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
for (const file of ['styles.css', 'client.js', 'live-data.js', 'simulation.js', '_worker.js', '_headers', 'favicon.ico', 'favicon.svg', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  const source = join(sourceDir, file);
  if (existsSync(source)) copyFileSync(source, join(outputDir, file));
}
writeFileSync(join(outputDir, 'index.html'), renderIndex());
writeFileSync(join(outputDir, '_redirects'), `/ /en/ 302\n`);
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
