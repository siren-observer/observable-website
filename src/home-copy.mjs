// Home page copy. "Siren" is swapped for the configured product name in build.mjs.
// en, zh-TW, zh-CN and ja are written by hand; other locales use their own hero
// line from build.mjs and English for the rest. The live scene has its own text
// in terminal/live-copy.mjs.

const en = {
  title: 'Siren | It watches your cluster and screams when something breaks',
  description: 'Siren puts metrics, logs and alerts into one living picture, so you see trouble and what moved with it. Watch our own example cluster live.',
  nav: { live: 'Live', moments: 'Moments', data: 'All data' },
  h1: ['It watches your cluster.', 'It screams when it breaks.'],
  contact: 'Talk to us',
  noscript: 'The live picture needs JavaScript.',
  momentsTitle: ['A restless mess.', 'Until one thing falls.'],
  how: 'How to read it',
  finalTitle: ['Put it on', 'your cluster.'],
  privacy: 'This is our own cluster. Visitors see totals and alert rule names, never the real names of what runs on it.',
  data: 'See all the data',
  details: 'Source on GitHub',
};

const zhTW = {
  title: 'Siren | 牠盯著叢集，出事就喊',
  description: 'Siren 把指標、日誌和告警放進同一個活的畫面，讓你看見哪裡出事、還有誰跟著一起動。現在就能看我們自己的示例叢集直播。',
  nav: { live: '直播', moments: '時刻', data: '全部資料' },
  h1: ['牠盯著叢集，', '出事就喊。'],
  contact: '聯絡我們',
  noscript: '直播畫面需要 JavaScript。',
  momentsTitle: ['平時一團亂，', '出事牠就醒。'],
  how: '怎麼看',
  finalTitle: ['把牠放進', '你的叢集。'],
  privacy: '正在播的是我們自己的叢集。沒登入只看得到合計和告警規則名，看不到真名。',
  data: '看全部資料',
  details: 'GitHub 原始碼',
};

const zhCN = {
  title: 'Siren | 它盯着集群，出事就喊',
  description: 'Siren 把指标、日志和告警放进同一个活的画面，让你看见哪里出事、还有谁跟着一起动。现在就能看我们自己的示例集群直播。',
  nav: { live: '直播', moments: '时刻', data: '全部数据' },
  h1: ['它盯着集群，', '出事就喊。'],
  contact: '联系我们',
  noscript: '直播画面需要 JavaScript。',
  momentsTitle: ['平时一团乱，', '出事它就醒。'],
  how: '怎么看',
  finalTitle: ['把它放进', '你的集群。'],
  privacy: '正在播的是我们自己的集群。没登录只看得到合计和告警规则名，看不到真名。',
  data: '看全部数据',
  details: 'GitHub 源码',
};

const ja = {
  title: 'Siren | クラスタを見張り、異変があれば叫ぶ',
  description: 'Siren はメトリクス、ログ、アラートをひとつの生きた画面にまとめ、異変と、いっしょに動いたものを見せます。自社のサンプルクラスタをライブでご覧ください。',
  nav: { live: 'ライブ', moments: '瞬間', data: '全データ' },
  h1: ['クラスタを見張り、', '異変があれば叫ぶ。'],
  contact: '相談する',
  noscript: 'ライブ画面には JavaScript が必要です。',
  momentsTitle: ['いつもは混沌。', '異変で目を覚ます。'],
  how: '見方',
  finalTitle: ['あなたの', 'クラスタにも。'],
  privacy: '映っているのは自社のクラスタです。サインインしていない人に見えるのは合計値とアラートのルール名だけで、実名は出ません。',
  data: '全データを見る',
  details: 'GitHub のソース',
};

export const homeCopy = { en, 'zh-TW': zhTW, 'zh-CN': zhCN, ja };
