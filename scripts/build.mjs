import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { product as productConfig } from '../src/product.config.mjs';
import { correlate, orderByCorrelation } from '../src/signal-correlation.mjs';
import { organismCopyFor } from '../src/organism-copy.mjs';

const root = process.cwd();
const sourceDir = join(root, 'src');
const isChina = process.argv.includes('--china') || process.env.BRAND_ASSETS_REGION === 'zh';
const outputDir = join(root, isChina ? 'dist-cn' : 'dist');
const brandAssetsBaseUrl = (process.env.BRAND_ASSETS_BASE_URL || 'https://brand-assets.re8ch.com').replace(/\/+$/, '');
const sharedShellRelease = '20261204-c4a4ebd';
const sharedShellAsset = (component, filename) => `${brandAssetsBaseUrl}/dist/${component}/${sharedShellRelease}/${filename}`;
const siteUrl = (process.env.SITE_URL || (isChina ? 'https://cn.observable.re8ch.com' : 'https://observable.re8ch.com')).replace(/\/+$/, '');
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
  return 'https://auth.re8ch.com/#home';
}

function accountAuthScript() {
  return `(function(){var status=document.querySelector('[data-auth-status]');var login=document.querySelector('[data-auth-login]');var logout=document.querySelector('[data-auth-logout]');if(status)status.textContent='Account and sign-in are managed by pg-identity in RE8CH User Hub';if(login){login.href='https://auth.re8ch.com/#home';login.classList.remove('hidden')}if(logout)logout.classList.add('hidden')})();`;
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

const copy = {
  en: {
    title: 'Siren | Metrics, logs, and traces on one timeline',
    description: 'Siren (Observability Tools) correlates metrics, logs, traces, and alerts so an incident points to its cause, without exposing private infrastructure.',
    json: 'View JSON',
  },
  'zh-CN': {
    title: 'Siren | 指标、日志、链路对齐到同一条时间线',
    description: 'Siren（Observability Tools）把指标、日志、链路和告警关联起来，让每次故障直接指向原因，同时不暴露私有基础设施。',
    json: '查看 JSON',
  },
  'zh-TW': {
    title: 'Siren | 指標、日誌、鏈路對齊到同一條時間線',
    description: 'Siren（Observability Tools）把指標、日誌、鏈路與告警關聯起來，讓每次故障直接指向原因，同時不暴露私有基礎設施。',
    json: '查看 JSON',
  },
  ja: {
    title: 'Siren | メトリクス・ログ・トレースをひとつのタイムラインに',
    description: 'Siren（Observability Tools）はメトリクス、ログ、トレース、アラートを相関させ、障害の原因まで導きます。プライベートなインフラは公開しません。',
    json: 'JSON を見る',
  },
};

// Hero line per locale: [short title, hero title, hero lead]. Locales without a
// dedicated `ui` block fall back to English UI copy with these lines on top.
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

for (const [locale, [shortTitle, heroTitle, heroLead]] of Object.entries(localized)) {
  copy[locale] = {
    ...copy.en,
    title: `Siren | ${shortTitle}`,
    description: heroLead,
    heroTitle,
    heroLead,
  };
}

const ui = {
  en: {
    kinds: { metric: 'Metric', alert: 'Alert', trace: 'Trace', log: 'Log', fix: 'Fix', ok: 'Resolved' },
    eyebrow: 'Siren · Observability Tools',
    heroTitle: 'Every incident,<br>on one timeline.',
    heroLead: 'Siren lines up metrics, logs, traces, and alerts on the same clock. When latency jumps, you see which span slowed down and which log line explains it.',
    navConsole: 'Timeline', navSignals: 'Signals', navReplay: 'Replay', navPrivacy: 'Privacy',
    ctaReplay: 'Replay an incident', ctaJson: 'Snapshot JSON',
    statSlo: 'SLO uptime', statAlerts: 'Firing alerts', statEvents: 'Events · 24h', statScore: 'Response',
    consoleService: 'checkout-api', consoleWindow: 'last 30 min',
    legendLatency: 'p95 latency', legendErrors: 'Error rate', alertMark: 'Alert fired',
    tracesLabel: 'Trace at cursor', logsLabel: 'Logs at cursor',
    consoleHint: 'Hover or drag across the chart',
    consoleNote: 'Illustrative incident · real service names stay private',
    pulseDetected: 'Pulse detected',
    correlationLabel: 'Representative correlation',
    symptomLabel: 'Symptom', symptomText: 'checkout p95 rises',
    causeLabel: 'Root cause', causeText: 'database pool exhausted',
    actionLabel: 'Next action', actionText: 'raise pool capacity and cap retries',
    signalsTitle: 'Four signals, one clock',
    signalsLead: 'Each signal is useful on its own. Siren makes them line up, so you stop switching tabs to answer one question.',
    sigMetrics: 'Metrics', sigMetricsText: 'Latency, traffic, errors, and saturation as time series, with SLOs computed on top.',
    sigLogs: 'Logs', sigLogsText: 'Structured logs indexed by service and trace ID, so a spike links straight to the lines behind it.',
    sigTraces: 'Traces', sigTracesText: 'Request spans across gateway, services, and data stores show where the time actually went.',
    sigAlerts: 'Alerts', sigAlertsText: 'Rules watch SLOs and route to the owning team with the related metrics, traces, and logs attached.',
    replayTitle: 'Replay an incident',
    replayLead: 'Pick a scenario and step through it, from the first symptom to the fix.',
    replayPlay: 'Play', replayPause: 'Pause', replayRestart: 'Restart',
    kpiDetect: 'Time to detect', kpiResolve: 'Time to resolve', kpiSignals: 'Signals used',
    privacyTitle: 'Proof without exposing the cluster',
    privacyLead: 'This page reads an anonymous public snapshot. Aggregates leave the cluster; identifying details do not.',
    publicTitle: 'Published', privateTitle: 'Stays private',
    public1: 'Aggregate SLO uptime and response score',
    public2: 'Alert and ops-event counts per window',
    public3: 'Hash-masked service and trace IDs',
    private1: 'Hostnames, IPs, and namespaces',
    private2: 'User identities and request payloads',
    private3: 'Raw log lines and internal dashboards',
    trendTitle: 'Alert trend', trendEmpty: 'Live snapshot unavailable',
    liveTitle: 'Check the raw data',
    liveLead: 'Every live number on this page comes from an anonymous public snapshot that refreshes every minute.',
    stateLive: 'Live public snapshot', stateStale: 'Snapshot stale', stateDown: 'Live snapshot unavailable',
  },
  'zh-CN': {
    kinds: { metric: '指标', alert: '告警', trace: '链路', log: '日志', fix: '修复', ok: '恢复' },
    eyebrow: 'Siren · RE8CH 可观测',
    heroTitle: '每次故障，<br>同一条时间线。',
    heroLead: 'Siren 把指标、日志、链路和告警对齐到同一个时钟。延迟一抬头，就能看到是哪一段 span 变慢、哪一行日志给出了原因。',
    navConsole: '时间线', navSignals: '信号', navReplay: '回放', navPrivacy: '隐私',
    ctaReplay: '回放一次故障', ctaJson: '快照 JSON',
    statSlo: 'SLO 可用性', statAlerts: '触发中告警', statEvents: '24h 事件', statScore: '响应评分',
    consoleService: 'checkout-api', consoleWindow: '最近 30 分钟',
    legendLatency: 'p95 延迟', legendErrors: '错误率', alertMark: '告警触发',
    tracesLabel: '光标处的链路', logsLabel: '光标处的日志',
    consoleHint: '在图表上悬停或拖动',
    consoleNote: '示意故障 · 真实服务名不公开',
    pulseDetected: '检测到脉冲',
    correlationLabel: '代表性关联结果',
    symptomLabel: '现象', symptomText: 'checkout p95 上升',
    causeLabel: '根因', causeText: '数据库连接池耗尽',
    actionLabel: '下一步', actionText: '提高连接池容量并限制重试',
    signalsTitle: '四种信号，一个时钟',
    signalsLead: '每种信号单独都有用。Siren 让它们对齐，回答一个问题不必再来回切换页面。',
    sigMetrics: '指标', sigMetricsText: '延迟、流量、错误和饱和度以时间序列保存，并在其上计算 SLO。',
    sigLogs: '日志', sigLogsText: '结构化日志按服务和 Trace ID 建索引，峰值可以直接跳到背后的那几行。',
    sigTraces: '链路', sigTracesText: '跨网关、服务和数据存储的请求 span，告诉你时间到底花在了哪里。',
    sigAlerts: '告警', sigAlertsText: '规则盯住 SLO，把相关的指标、链路和日志一起带上，路由给负责的团队。',
    replayTitle: '回放一次故障',
    replayLead: '选一个场景，一步步看信号如何对齐：从第一个症状到修复。',
    replayPlay: '播放', replayPause: '暂停', replayRestart: '重新播放',
    kpiDetect: '发现用时', kpiResolve: '恢复用时', kpiSignals: '用到的信号',
    privacyTitle: '证明能力，但不暴露集群',
    privacyLead: '本页读取的是匿名公开快照：聚合数据可以离开集群，可识别的细节不会。',
    publicTitle: '公开的', privateTitle: '保持私有的',
    public1: '聚合后的 SLO 可用性与响应评分',
    public2: '每个时间窗的告警数与运维事件数',
    public3: '哈希脱敏后的服务 ID 与 Trace ID',
    private1: '主机名、IP 与 namespace',
    private2: '用户身份与请求内容',
    private3: '原始日志与内部看板',
    trendTitle: '告警趋势', trendEmpty: '实时快照暂不可用',
    liveTitle: '核对原始数据',
    liveLead: '页面上所有实时数字都来自每分钟刷新的匿名公开快照。',
    stateLive: '实时公开快照', stateStale: '快照已过期', stateDown: '实时快照暂不可用',
  },
  'zh-TW': {
    kinds: { metric: '指標', alert: '告警', trace: '鏈路', log: '日誌', fix: '修復', ok: '恢復' },
    eyebrow: 'Siren · RE8CH 可觀測',
    heroTitle: '每次故障，<br>同一條時間線。',
    heroLead: 'Siren 把指標、日誌、鏈路與告警對齊到同一個時鐘。延遲一抬頭，就能看到是哪一段 span 變慢、哪一行日誌給出了原因。',
    navConsole: '時間線', navSignals: '訊號', navReplay: '回放', navPrivacy: '隱私',
    ctaReplay: '回放一次故障', ctaJson: '快照 JSON',
    statSlo: 'SLO 可用性', statAlerts: '觸發中告警', statEvents: '24h 事件', statScore: '回應評分',
    consoleService: 'checkout-api', consoleWindow: '最近 30 分鐘',
    legendLatency: 'p95 延遲', legendErrors: '錯誤率', alertMark: '告警觸發',
    tracesLabel: '游標處的鏈路', logsLabel: '游標處的日誌',
    consoleHint: '在圖表上懸停或拖曳',
    consoleNote: '示意故障 · 真實服務名不公開',
    pulseDetected: '偵測到脈衝',
    correlationLabel: '代表性關聯結果',
    symptomLabel: '現象', symptomText: 'checkout p95 上升',
    causeLabel: '根因', causeText: '資料庫連線池耗盡',
    actionLabel: '下一步', actionText: '提高連線池容量並限制重試',
    signalsTitle: '四種訊號，一個時鐘',
    signalsLead: '每種訊號單獨都有用。Siren 讓它們對齊，回答一個問題不必再來回切換頁面。',
    sigMetrics: '指標', sigMetricsText: '延遲、流量、錯誤與飽和度以時間序列保存，並在其上計算 SLO。',
    sigLogs: '日誌', sigLogsText: '結構化日誌依服務與 Trace ID 建立索引，峰值可以直接跳到背後的那幾行。',
    sigTraces: '鏈路', sigTracesText: '跨閘道、服務與資料儲存的請求 span，告訴你時間到底花在哪裡。',
    sigAlerts: '告警', sigAlertsText: '規則盯住 SLO，把相關的指標、鏈路與日誌一起帶上，路由給負責的團隊。',
    replayTitle: '回放一次故障',
    replayLead: '選一個情境，一步步看訊號如何對齊：從第一個症狀到修復。',
    replayPlay: '播放', replayPause: '暫停', replayRestart: '重新播放',
    kpiDetect: '發現用時', kpiResolve: '恢復用時', kpiSignals: '用到的訊號',
    privacyTitle: '證明能力，但不暴露叢集',
    privacyLead: '本頁讀取的是匿名公開快照：聚合資料可以離開叢集，可識別的細節不會。',
    publicTitle: '公開的', privateTitle: '維持私有的',
    public1: '聚合後的 SLO 可用性與回應評分',
    public2: '每個時間窗的告警數與維運事件數',
    public3: '雜湊脫敏後的服務 ID 與 Trace ID',
    private1: '主機名稱、IP 與 namespace',
    private2: '使用者身分與請求內容',
    private3: '原始日誌與內部看板',
    trendTitle: '告警趨勢', trendEmpty: '即時快照暫不可用',
    liveTitle: '核對原始資料',
    liveLead: '頁面上所有即時數字都來自每分鐘刷新的匿名公開快照。',
    stateLive: '即時公開快照', stateStale: '快照已過期', stateDown: '即時快照暫不可用',
  },
  ja: {
    kinds: { metric: 'メトリクス', alert: 'アラート', trace: 'トレース', log: 'ログ', fix: '対処', ok: '復旧' },
    eyebrow: 'Siren · Observability Tools',
    heroTitle: 'すべての障害を、<br>ひとつのタイムラインで。',
    heroLead: 'Siren はメトリクス、ログ、トレース、アラートを同じ時計にそろえます。レイテンシが跳ねた瞬間に、どの span が遅れ、どのログ行が理由を語っているかが見えます。',
    navConsole: 'タイムライン', navSignals: 'シグナル', navReplay: 'リプレイ', navPrivacy: 'プライバシー',
    ctaReplay: '障害をリプレイ', ctaJson: 'スナップショット JSON',
    statSlo: 'SLO 稼働率', statAlerts: '発火中アラート', statEvents: '24 時間イベント', statScore: '対応スコア',
    consoleService: 'checkout-api', consoleWindow: '直近 30 分',
    legendLatency: 'p95 レイテンシ', legendErrors: 'エラー率', alertMark: 'アラート発火',
    tracesLabel: 'カーソル位置のトレース', logsLabel: 'カーソル位置のログ',
    consoleHint: 'グラフ上をホバーまたはドラッグ',
    consoleNote: '説明用の障害 · 実際のサービス名は非公開',
    pulseDetected: 'パルスを検知',
    correlationLabel: '代表的な相関結果',
    symptomLabel: '症状', symptomText: 'checkout p95 が上昇',
    causeLabel: '根本原因', causeText: 'DB コネクションプール枯渇',
    actionLabel: '次の対処', actionText: 'プール容量を増やし再試行を制限',
    signalsTitle: '四つのシグナル、ひとつの時計',
    signalsLead: 'どのシグナルも単体で役に立ちます。Siren はそれらをそろえ、ひとつの問いのためにタブを行き来しなくて済むようにします。',
    sigMetrics: 'メトリクス', sigMetricsText: 'レイテンシ、トラフィック、エラー、飽和度を時系列で保持し、その上で SLO を計算します。',
    sigLogs: 'ログ', sigLogsText: '構造化ログをサービスとトレース ID で索引化。スパイクから背後のログ行へ直接たどれます。',
    sigTraces: 'トレース', sigTracesText: 'ゲートウェイ、サービス、データストアをまたぐ span が、時間の行き先を示します。',
    sigAlerts: 'アラート', sigAlertsText: 'ルールが SLO を監視し、関連するメトリクス・トレース・ログを添えて担当チームへ通知します。',
    replayTitle: '障害をリプレイ',
    replayLead: 'シナリオを選び、最初の兆候から修正までを順にたどります。',
    replayPlay: '再生', replayPause: '一時停止', replayRestart: '最初から',
    kpiDetect: '検知まで', kpiResolve: '復旧まで', kpiSignals: '使ったシグナル',
    privacyTitle: 'クラスターを見せずに、能力を示す',
    privacyLead: 'このページは匿名の公開スナップショットを読みます。集計値は外に出ますが、識別につながる情報は出ません。',
    publicTitle: '公開するもの', privateTitle: '非公開のもの',
    public1: '集計した SLO 稼働率と対応スコア',
    public2: '時間枠ごとのアラート数と運用イベント数',
    public3: 'ハッシュ化したサービス ID とトレース ID',
    private1: 'ホスト名、IP、namespace',
    private2: 'ユーザー情報とリクエスト内容',
    private3: '生のログ行と社内ダッシュボード',
    trendTitle: 'アラートの推移', trendEmpty: 'ライブスナップショット取得不可',
    liveTitle: '元データを確認',
    liveLead: 'このページのライブ数値はすべて、毎分更新される匿名公開スナップショットに基づきます。',
    stateLive: 'ライブ公開スナップショット', stateStale: 'スナップショットが古い', stateDown: 'ライブスナップショット取得不可',
  },
};

// Incident replay scenarios. Step kinds: metric, alert, trace, log, fix, ok.
const scenarios = {
  en: [
    { id: 'db', label: 'Database pool exhausted', detect: '0:40', resolve: '5:00', signals: '4', steps: [
      ['0:00', 'metric', 'p95 latency on checkout-api climbs from 120 ms to 640 ms.'],
      ['0:40', 'alert', 'SLO burn alert fires for checkout and pages the on-call owner.'],
      ['0:55', 'trace', '82% of slow requests wait in db.query on pool.acquire.'],
      ['1:10', 'log', 'payment-svc: connection pool exhausted (max=50, waiting=212).'],
      ['3:30', 'fix', 'Pool raised to 120 and the retry budget capped at 2.'],
      ['5:00', 'ok', 'p95 back to 130 ms. The alert resolves on its own.'],
    ] },
    { id: 'cache', label: 'Cache stampede', detect: '0:45', resolve: '4:10', signals: '4', steps: [
      ['0:00', 'metric', 'Cache hit ratio on catalog drops from 96% to 41%.'],
      ['0:20', 'metric', 'Origin queries on catalog-db jump six-fold.'],
      ['0:45', 'alert', 'Error rate on catalog-api crosses 2% and the alert fires.'],
      ['1:00', 'trace', 'Hundreds of concurrent cache.miss spans hit db.select for one key.'],
      ['1:20', 'log', 'cache: hot key expired catalog:home:v3 (ttl=300s).'],
      ['2:40', 'fix', 'Request coalescing on, TTLs jittered by ±20%.'],
      ['4:10', 'ok', 'Hit ratio back above 95%, origin load normal.'],
    ] },
    { id: 'tls', label: 'Certificate about to expire', detect: '−72 h', resolve: '−70 h', signals: '3', steps: [
      ['−72 h', 'alert', 'Certificate on the edge gateway expires in 72 hours.'],
      ['−72 h', 'log', 'cert-renewer: DNS-01 challenge timed out (attempt 3/3).'],
      ['−71 h', 'metric', 'TLS handshake errors still at 0. No user impact yet.'],
      ['−70 h', 'fix', 'Renewal re-run with rotated DNS credentials.'],
      ['−70 h', 'ok', 'New certificate valid for 90 days. Caught before anyone noticed.'],
    ] },
  ],
  'zh-CN': [
    { id: 'db', label: '数据库连接池耗尽', detect: '0:40', resolve: '5:00', signals: '4', steps: [
      ['0:00', 'metric', 'checkout-api 的 p95 延迟从 120 ms 升到 640 ms。'],
      ['0:40', 'alert', 'checkout 的 SLO 消耗告警触发，呼叫值班负责人。'],
      ['0:55', 'trace', '82% 的慢请求卡在 db.query 的 pool.acquire 上。'],
      ['1:10', 'log', 'payment-svc：connection pool exhausted (max=50, waiting=212)。'],
      ['3:30', 'fix', '连接池上调到 120，重试预算限制为 2 次。'],
      ['5:00', 'ok', 'p95 回到 130 ms，告警自动恢复。'],
    ] },
    { id: 'cache', label: '缓存击穿', detect: '0:45', resolve: '4:10', signals: '4', steps: [
      ['0:00', 'metric', 'catalog 的缓存命中率从 96% 跌到 41%。'],
      ['0:20', 'metric', 'catalog-db 的回源查询涨到原来的 6 倍。'],
      ['0:45', 'alert', 'catalog-api 错误率超过 2%，告警触发。'],
      ['1:00', 'trace', '数百个并发 cache.miss span 同时为同一个 key 调用 db.select。'],
      ['1:20', 'log', 'cache：hot key expired catalog:home:v3 (ttl=300s)。'],
      ['2:40', 'fix', '开启请求合并，TTL 加入 ±20% 抖动。'],
      ['4:10', 'ok', '命中率回到 95% 以上，回源负载恢复正常。'],
    ] },
    { id: 'tls', label: '证书即将过期', detect: '−72 h', resolve: '−70 h', signals: '3', steps: [
      ['−72 h', 'alert', '边缘网关的证书将在 72 小时后过期。'],
      ['−72 h', 'log', 'cert-renewer：DNS-01 challenge timed out (attempt 3/3)。'],
      ['−71 h', 'metric', 'TLS 握手错误仍为 0，用户尚未受影响。'],
      ['−70 h', 'fix', '轮换 DNS 凭据后重新执行续期。'],
      ['−70 h', 'ok', '新证书有效期 90 天，在任何人察觉之前就处理掉了。'],
    ] },
  ],
  'zh-TW': [
    { id: 'db', label: '資料庫連線池耗盡', detect: '0:40', resolve: '5:00', signals: '4', steps: [
      ['0:00', 'metric', 'checkout-api 的 p95 延遲從 120 ms 升到 640 ms。'],
      ['0:40', 'alert', 'checkout 的 SLO 消耗告警觸發，呼叫值班負責人。'],
      ['0:55', 'trace', '82% 的慢請求卡在 db.query 的 pool.acquire 上。'],
      ['1:10', 'log', 'payment-svc：connection pool exhausted (max=50, waiting=212)。'],
      ['3:30', 'fix', '連線池上調到 120，重試預算限制為 2 次。'],
      ['5:00', 'ok', 'p95 回到 130 ms，告警自動恢復。'],
    ] },
    { id: 'cache', label: '快取擊穿', detect: '0:45', resolve: '4:10', signals: '4', steps: [
      ['0:00', 'metric', 'catalog 的快取命中率從 96% 跌到 41%。'],
      ['0:20', 'metric', 'catalog-db 的回源查詢漲到原本的 6 倍。'],
      ['0:45', 'alert', 'catalog-api 錯誤率超過 2%，告警觸發。'],
      ['1:00', 'trace', '數百個並行 cache.miss span 同時為同一個 key 呼叫 db.select。'],
      ['1:20', 'log', 'cache：hot key expired catalog:home:v3 (ttl=300s)。'],
      ['2:40', 'fix', '開啟請求合併，TTL 加入 ±20% 抖動。'],
      ['4:10', 'ok', '命中率回到 95% 以上，回源負載恢復正常。'],
    ] },
    { id: 'tls', label: '憑證即將到期', detect: '−72 h', resolve: '−70 h', signals: '3', steps: [
      ['−72 h', 'alert', '邊緣閘道的憑證將在 72 小時後到期。'],
      ['−72 h', 'log', 'cert-renewer：DNS-01 challenge timed out (attempt 3/3)。'],
      ['−71 h', 'metric', 'TLS 交握錯誤仍為 0，使用者尚未受影響。'],
      ['−70 h', 'fix', '輪換 DNS 憑據後重新執行續期。'],
      ['−70 h', 'ok', '新憑證有效期 90 天，在任何人察覺之前就處理掉了。'],
    ] },
  ],
  ja: [
    { id: 'db', label: 'DB コネクションプール枯渇', detect: '0:40', resolve: '5:00', signals: '4', steps: [
      ['0:00', 'metric', 'checkout-api の p95 レイテンシが 120 ms から 640 ms に上昇。'],
      ['0:40', 'alert', 'checkout の SLO バーンアラートが発火し、オンコール担当を呼び出し。'],
      ['0:55', 'trace', '遅いリクエストの 82% が db.query の pool.acquire で待機。'],
      ['1:10', 'log', 'payment-svc: connection pool exhausted (max=50, waiting=212)。'],
      ['3:30', 'fix', 'プールを 120 に拡張し、リトライ上限を 2 回に制限。'],
      ['5:00', 'ok', 'p95 は 130 ms に戻り、アラートは自動で解消。'],
    ] },
    { id: 'cache', label: 'キャッシュスタンピード', detect: '0:45', resolve: '4:10', signals: '4', steps: [
      ['0:00', 'metric', 'catalog のキャッシュヒット率が 96% から 41% に低下。'],
      ['0:20', 'metric', 'catalog-db へのオリジンクエリが 6 倍に。'],
      ['0:45', 'alert', 'catalog-api のエラー率が 2% を超えアラート発火。'],
      ['1:00', 'trace', '同じキーに対する数百の cache.miss span が同時に db.select を実行。'],
      ['1:20', 'log', 'cache: hot key expired catalog:home:v3 (ttl=300s)。'],
      ['2:40', 'fix', 'リクエスト集約を有効化し、TTL に ±20% のゆらぎを追加。'],
      ['4:10', 'ok', 'ヒット率は 95% 以上に回復し、オリジン負荷も平常に。'],
    ] },
    { id: 'tls', label: '証明書の期限切れ間近', detect: '−72 h', resolve: '−70 h', signals: '3', steps: [
      ['−72 h', 'alert', 'エッジゲートウェイの証明書が 72 時間後に失効。'],
      ['−72 h', 'log', 'cert-renewer: DNS-01 challenge timed out (attempt 3/3)。'],
      ['−71 h', 'metric', 'TLS ハンドシェイクエラーはまだ 0。ユーザー影響なし。'],
      ['−70 h', 'fix', 'DNS 認証情報をローテーションして更新を再実行。'],
      ['−70 h', 'ok', '新しい証明書は 90 日有効。誰も気づく前に対処完了。'],
    ] },
  ],
};

// Copy above is written with the default codename. Swap it for the configured
// product name everywhere in one pass, so renaming never means hunting strings.
function brandName(value) {
  if (typeof value === 'string') return value.replace(/\bSiren\b/g, product.name);
  if (Array.isArray(value)) return value.map(brandName);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, brandName(v)]));
  return value;
}
for (const table of [copy, ui, scenarios]) {
  for (const key of Object.keys(table)) table[key] = brandName(table[key]);
}

function uiFor(locale) {
  if (ui[locale]) return ui[locale];
  const t = copy[locale];
  return { ...ui.en, heroTitle: htmlEscape(t.heroTitle), heroLead: t.heroLead };
}

function pageLinks(locale, u) {
  return [
    { label: u.navConsole, href: `/${locale}/#timeline` },
    { label: organismCopyFor(locale).nav, href: `/${locale}/#organism` },
    { label: u.navSignals, href: `/${locale}/#signals` },
    { label: u.navReplay, href: `/${locale}/#replay` },
    { label: u.navPrivacy, href: `/${locale}/#privacy` },
  ];
}

const signalIcons = {
  metrics: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l5-6 4 3 4-7 5 5"/></svg>',
  logs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 10h11M4 14h14M4 18h8"/></svg>',
  traces: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h10M7 10h9M10 14h10M7 18h5"/></svg>',
  alerts: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a6 6 0 0 0-6 6v4l-2 3h16l-2-3v-4a6 6 0 0 0-6-6zM10 20h4"/></svg>',
};

// ---------- signal organism (3D correlation section) ----------
const signalSnapshot = JSON.parse(readFileSync(join(sourceDir, 'data', 'signal-snapshot.json'), 'utf8'));
const organism = correlate(signalSnapshot);
const organismDashboards = JSON.parse(readFileSync(join(sourceDir, 'data', 'organism-dashboards.json'), 'utf8')).dashboards;
const corrOrder = orderByCorrelation(organism.pairs, organism.series.length);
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
  const r = (a, b) => (a === b ? 1 : (organism.pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)) || { r: 0 }).r);
  const cells = [];
  corrOrder.forEach((a, i) => {
    cells.push(`<text class="o-label" x="${L - 8}" y="${T + i * C + C / 2 + 4}" text-anchor="end">${htmlEscape(o.labels[organism.series[a].id])}</text>`);
    corrOrder.forEach((b, j) => {
      const v = r(a, b);
      const fillc = v >= 0 ? `rgba(255,${Math.round(214 - 120 * v)},${Math.round(140 - 80 * v)},${(Math.abs(v) * 0.9).toFixed(2)})` : `rgba(125,211,252,${(Math.abs(v) * 0.9).toFixed(2)})`;
      cells.push(`<rect x="${L + j * C}" y="${T + i * C}" width="${C - 2}" height="${C - 2}" rx="3" fill="${fillc}"><title>${htmlEscape(`${o.labels[organism.series[a].id]} ↔ ${o.labels[organism.series[b].id]}: r ${v.toFixed(2)}`)}</title></rect>`);
      if (i !== j && Math.abs(v) >= 0.4) cells.push(`<text class="o-cell" x="${L + j * C + (C - 2) / 2}" y="${T + i * C + C / 2 + 3}" text-anchor="middle">${v.toFixed(1).replace('0.', '.')}</text>`);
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
  const summary = organism.events.length ? organismFill(t.summary, { events: organism.events.length, gap }) : t.summaryNone;
  const strongest = top ? organismFill(t.strongest, { a: label(top.a), b: label(top.b), r: `${top.r > 0 ? '+' : ''}${top.r.toFixed(2)}` }) : '';
  const clientData = {
    name: product.name,
    start: signalSnapshot.start,
    stepSeconds: signalSnapshot.stepSeconds,
    points: signalSnapshot.points,
    series: organism.series.map(({ id, organ, unit, query, values, median, z, beat }) => ({ id, organ, unit, query, values, median, z, beat })),
    pairs: organism.pairs.filter((p) => Math.abs(p.r) >= 0.3),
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
  const finding = organism.events.length >= 2 ? `<article class="organism-finding"><h3>${htmlEscape(t.finding)}</h3><p>${htmlEscape(organismFill(t.findingText, { n: organism.events.length, gap }))}</p></article>` : '';
  return `<section class="organism" id="organism" data-organism data-mode="2d" aria-labelledby="organism-title">
          <div class="wrap">
            <header class="organism-head">
              <p class="organism-eyebrow">${htmlEscape(t.eyebrow)}</p>
              <h2 id="organism-title">${t.title}</h2>
              <p>${htmlEscape(t.lead)}</p>
            </header>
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
              <div class="o-intro"><p class="big">${htmlEscape(summary)}</p><p>${htmlEscape(strongest)}</p></div>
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
            <p class="organism-metaphor">${htmlEscape(t.metaphor)}</p>
            ${finding}
            <p class="organism-source">${htmlEscape(organismFill(t.source, { date }))} <a href="/api/public/organism.json">organism.json</a></p>
          </div>
          <script type="application/json" data-organism-data>${JSON.stringify(clientData).replaceAll('<', '\\u003c')}</script>
        </section>`;
}

function renderPage(locale) {
  const t = copy[locale];
  const u = uiFor(locale);
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const links = pageLinks(locale, u);
  const clientCopy = {
    legendLatency: u.legendLatency, legendErrors: u.legendErrors, alertMark: u.alertMark,
    replayPlay: u.replayPlay, replayPause: u.replayPause, replayRestart: u.replayRestart,
    stateLive: u.stateLive, stateStale: u.stateStale, stateDown: u.stateDown, trendEmpty: u.trendEmpty, kinds: u.kinds,
    scenarios: scenarios[locale] || scenarios.en,
  };
  const signal = (key, title, text) => `<li class="signal-card" data-signal="${key}"><span class="signal-icon">${signalIcons[key]}</span><h3>${htmlEscape(title)}</h3><p>${htmlEscape(text)}</p></li>`;
  return `<!doctype html>
<html lang="${htmlEscape(locale)}" dir="${dir}" data-product="${product.id}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${htmlEscape(t.title)}</title>
    <meta name="description" content="${htmlEscape(t.description)}">
    <meta name="theme-color" content="#f7f9fc">
    <meta property="og:url" content="${localeUrl(locale)}">
    <meta property="og:site_name" content="${product.name}">
    <link rel="canonical" href="${localeUrl(locale)}">
    <link rel="sitemap" type="application/xml" title="Sitemap" href="${siteUrl}/sitemap.xml">
    ${alternateLinks()}
    ${faviconLinks()}
    <link rel="stylesheet" href="/styles.css?v=${assetVersion}">
    <link rel="stylesheet" href="/organism.css?v=${assetVersion}">
    <link rel="stylesheet" href="${sharedShellAsset('navigator', 're8ch-navigator.css')}">
    <link rel="stylesheet" href="${sharedShellAsset('footer', 're8ch-footer.css')}">
    <script>document.documentElement.dataset.theme = localStorage.getItem('re8ch-product-theme') === 'light' || localStorage.getItem('re8ch-product-theme') === 'dark' ? localStorage.getItem('re8ch-product-theme') : (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');</script>
    ${sharedAssetLoader()}
  </head>
  <body data-product="${product.id}">
    <div class="shell">
      <re8ch-navigator product="${product.id}" locale="${locale}" home-href="/${locale}/" links='${jsonAttr(links)}' language-options='${jsonAttr(languageOptions())}' language-mode="available" extra-actions='${jsonAttr([{ label: 'Sign in', href: authStartUrl(locale) }])}'></re8ch-navigator>
      <main data-live-root data-endpoint="${product.endpoint}">
        <section class="hero" id="timeline">
          <div class="hero-grid">
            <div class="hero-copy">
              <p class="eyebrow"><img class="product-mark" src="/brand-icon.png" alt="">${htmlEscape(u.eyebrow)}</p>
              <h1>${u.heroTitle}</h1>
              <p class="lead">${htmlEscape(u.heroLead)}</p>
              <div class="hero-actions">
                <a class="button primary" href="#replay">${htmlEscape(u.ctaReplay)}</a>
                <a class="button" href="${product.endpoint}">${htmlEscape(u.ctaJson)}</a>
              </div>
              <dl class="stat-row">
                <div><dt>${htmlEscape(u.statSlo)}</dt><dd data-live-percent="quality.sloUptime">--</dd></div>
                <div><dt>${htmlEscape(u.statAlerts)}</dt><dd data-live-value="summary.alertsFiring">--</dd></div>
                <div><dt>${htmlEscape(u.statEvents)}</dt><dd data-live-value="summary.eventsLast24h">--</dd></div>
                <div><dt>${htmlEscape(u.statScore)}</dt><dd data-live-percent="quality.incidentResponseScore">--</dd></div>
              </dl>
              <p class="live-state"><i class="state-dot" aria-hidden="true"></i><span data-live-state>--</span></p>
            </div>
            <figure class="console" data-console>
              <header class="console-head">
                <span class="console-service"><strong>${htmlEscape(u.consoleService)}</strong><span>${htmlEscape(u.consoleWindow)}</span></span>
                <span class="console-legend"><span data-kind="latency"><i></i>${htmlEscape(u.legendLatency)}</span><span data-kind="errors"><i></i>${htmlEscape(u.legendErrors)}</span></span>
              </header>
              <div class="console-chart" data-console-chart tabindex="0" role="slider" aria-label="${htmlEscape(u.consoleHint)}" aria-valuemin="0" aria-valuemax="59" aria-valuenow="40"><span class="pulse-beacon" aria-hidden="true"></span><span class="pulse-label">${htmlEscape(u.pulseDetected)}</span></div>
              <div class="console-panes">
                <section class="pane"><h3>${htmlEscape(u.tracesLabel)} <small data-console-trace-id></small></h3><div class="waterfall" data-console-trace></div></section>
                <section class="pane"><h3>${htmlEscape(u.logsLabel)} <small data-console-time></small></h3><ol class="log-tail" data-console-logs></ol></section>
              </div>
              <div class="correlation-result" aria-label="${htmlEscape(u.correlationLabel)}">
                <small>${htmlEscape(u.correlationLabel)}</small>
                <ol>
                  <li><span>${htmlEscape(u.symptomLabel)}</span><strong>${htmlEscape(u.symptomText)}</strong></li>
                  <li><span>${htmlEscape(u.causeLabel)}</span><strong>${htmlEscape(u.causeText)}</strong></li>
                  <li><span>${htmlEscape(u.actionLabel)}</span><strong>${htmlEscape(u.actionText)}</strong></li>
                </ol>
              </div>
              <figcaption><span>${htmlEscape(u.consoleHint)}</span><span>${htmlEscape(u.consoleNote)}</span></figcaption>
            </figure>
          </div>
        </section>

        ${renderOrganism(locale)}

        <section class="section" id="signals">
          <div class="wrap">
            <header class="section-head"><h2>${htmlEscape(u.signalsTitle)}</h2><p>${htmlEscape(u.signalsLead)}</p></header>
            <ol class="signal-row">
              ${signal('metrics', u.sigMetrics, u.sigMetricsText)}
              ${signal('logs', u.sigLogs, u.sigLogsText)}
              ${signal('traces', u.sigTraces, u.sigTracesText)}
              ${signal('alerts', u.sigAlerts, u.sigAlertsText)}
            </ol>
          </div>
        </section>

        <section class="section" id="replay">
          <div class="wrap">
            <header class="section-head"><h2>${htmlEscape(u.replayTitle)}</h2><p>${htmlEscape(u.replayLead)}</p></header>
            <article class="panel replay" data-replay>
              <div class="replay-bar">
                <div class="scenario-switch" role="tablist" data-scenario-list></div>
                <button class="button" type="button" data-replay-toggle>${htmlEscape(u.replayPause)}</button>
              </div>
              <div class="replay-body">
                <ol class="incident-steps" data-replay-steps></ol>
                <dl class="replay-kpis">
                  <div><dt>${htmlEscape(u.kpiDetect)}</dt><dd data-kpi="detect">--</dd></div>
                  <div><dt>${htmlEscape(u.kpiResolve)}</dt><dd data-kpi="resolve">--</dd></div>
                  <div><dt>${htmlEscape(u.kpiSignals)}</dt><dd data-kpi="signals">--</dd></div>
                </dl>
              </div>
            </article>
          </div>
        </section>

        <section class="section" id="privacy">
          <div class="wrap privacy">
            <div class="privacy-copy">
              <header class="section-head"><h2>${htmlEscape(u.privacyTitle)}</h2><p>${htmlEscape(u.privacyLead)}</p></header>
              <div class="privacy-lists">
                <div class="panel"><h3><i class="tick ok" aria-hidden="true"></i>${htmlEscape(u.publicTitle)}</h3><ul><li>${htmlEscape(u.public1)}</li><li>${htmlEscape(u.public2)}</li><li>${htmlEscape(u.public3)}</li></ul></div>
                <div class="panel"><h3><i class="tick no" aria-hidden="true"></i>${htmlEscape(u.privateTitle)}</h3><ul><li>${htmlEscape(u.private1)}</li><li>${htmlEscape(u.private2)}</li><li>${htmlEscape(u.private3)}</li></ul></div>
              </div>
            </div>
            <aside class="panel trend-card">
              <div class="trend-head"><h3>${htmlEscape(u.trendTitle)}</h3><span data-live-updated></span></div>
              <div class="trend-chart" data-mini-trend></div>
              <p class="trend-note" data-proof-note></p>
            </aside>
          </div>
        </section>

        <section class="section" id="live">
          <div class="wrap">
            <article class="panel live-cta">
              <div><h2>${htmlEscape(u.liveTitle)}</h2><p>${htmlEscape(u.liveLead)}</p></div>
              <a class="button primary" href="${product.endpoint}">${htmlEscape(t.json)}</a>
            </article>
          </div>
        </section>
      </main>
      <re8ch-footer active-product="${product.id}" locale="${locale}" language-options='${jsonAttr(languageOptions())}' language-mode="available" brand-logo="${brandAssetsBaseUrl}/SVG/logo.svg"></re8ch-footer>
    </div>
    <script type="application/json" id="observable-copy">${JSON.stringify(clientCopy).replaceAll('<', '\\u003c')}</script>
    <script src="/client.js?v=${assetVersion}" defer></script>
    <script src="/live-data.js?v=${assetVersion}" defer></script>
    <script src="/simulation.js?v=${assetVersion}" defer></script>
    <script src="/organism-3d.js?v=${assetVersion}" defer></script>
  </body>
</html>`;
}

function renderAccountPage(locale) {
  const dir = rtlLocales.has(locale) ? 'rtl' : 'ltr';
  const links = [...pageLinks(locale, uiFor(locale)), { label: 'Account', href: accountPath(locale) }];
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
for (const file of ['organism.css', 'organism-3d.js', 'styles.css', 'client.js', 'live-data.js', 'simulation.js', '_worker.js', '_headers', 'brand-icon.png', 'favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  const source = join(sourceDir, file);
  if (existsSync(source)) copyFileSync(source, join(outputDir, file));
}
const analyticsSource = isChina
  ? ''
  : readFileSync(join(sourceDir, 'analytics.js'), 'utf8')
    .replace('__RE8CH_ANALYTICS_CONFIG__', JSON.stringify(analyticsConfig));
writeFileSync(join(outputDir, 'client.js'), `${readFileSync(join(sourceDir, 'client.js'), 'utf8')}\n${analyticsSource}\n`);
writeFileSync(join(outputDir, 'index.html'), renderIndex());
writeFileSync(join(outputDir, '_redirects'), `/ /en/ 302\n`);
writeFileSync(join(outputDir, '404.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex"><title>Not found · ${product.name}</title><h1>Not found</h1><p>The requested ${product.name} page does not exist.</p></html>\n`);
mkdirSync(join(outputDir, 'api', 'public'), { recursive: true });
writeFileSync(join(outputDir, 'api', 'public', 'organism.json'), `${JSON.stringify({ product: product.id, ...signalSnapshot, correlation: { pairs: organism.pairs, events: organism.events } }, null, 1)}\n`);
writeFileSync(join(outputDir, 'llms.txt'), `# ${product.name}\n\n> Observability tools from RE8CH that correlate metrics, logs, traces and alerts as one body instead of separate dashboards.\n\n- Website: ${siteUrl}/en/\n- Product status: Public product information; operational data remains access-controlled.\n- Correlation snapshot: ${siteUrl}/api/public/organism.json (24 h of real cluster-wide aggregates, no node, namespace or workload names).\n`);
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
