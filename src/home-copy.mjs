// Home page copy. "Siren" is swapped for the configured product name in build.mjs.
// en, zh-TW, zh-CN and ja are written by hand; other locales use their own hero
// line from build.mjs and English for the rest. The live scene has its own text
// in terminal/live-copy.mjs.

const en = {
  title: 'Siren | It watches your cluster and screams when something breaks',
  description: 'Siren puts metrics, logs and alerts into one living picture, so you see trouble and what moved with it. Watch our own example cluster live.',
  nav: { live: 'Live', moments: 'Moments', data: 'All data' },
  h1: ['It watches your cluster.', 'It screams when it breaks.'],
  lead: 'Metrics, logs and alerts in one picture. This is our own example cluster.',
  contact: 'Talk to us',
  noscript: 'The live picture needs JavaScript.',
  momentsTitle: ['A restless mess.', 'Until one thing falls.'],
  momentsLead: 'Signals twitch all day and it sleeps through them. Then one machine drops out, the shake runs down the nerves, and three signals breaking away together wake it.',
  how: 'How this was worked out',
  finalTitle: ['Put it on', 'your cluster.'],
  privacy: 'Visitors who have not signed in see totals, alert rule names and hashed names. The real names of nodes, namespaces and workloads stay hidden.',
  data: 'See all the data',
  details: 'Source on GitHub',
};

const zhTW = {
  title: 'Siren | 牠盯著叢集，出事就喊',
  description: 'Siren 把指標、日誌和告警放進同一個活的畫面，讓你看見哪裡出事、還有誰跟著一起動。現在就能看我們自己的示例叢集直播。',
  nav: { live: '直播', moments: '時刻', data: '全部資料' },
  h1: ['牠盯著叢集，', '出事就喊。'],
  lead: '指標、日誌和告警，合成同一個畫面。正在播的是我們自己的示例叢集。',
  contact: '聯絡我們',
  noscript: '直播畫面需要 JavaScript。',
  momentsTitle: ['平時一團亂，', '出事牠就醒。'],
  momentsLead: '訊號整天各動各的，牠照睡。直到一台機器斷線，抖動順著神經傳開，三個訊號接連亂動，牠就警覺。',
  how: '這是怎麼算出來的',
  finalTitle: ['把牠放進', '你的叢集。'],
  privacy: '沒有登入的人只看得到合計、告警規則名和雜湊代號，看不到節點、命名空間或工作負載的真名。',
  data: '看全部資料',
  details: 'GitHub 原始碼',
};

const zhCN = {
  title: 'Siren | 它盯着集群，出事就喊',
  description: 'Siren 把指标、日志和告警放进同一个活的画面，让你看见哪里出事、还有谁跟着一起动。现在就能看我们自己的示例集群直播。',
  nav: { live: '直播', moments: '时刻', data: '全部数据' },
  h1: ['它盯着集群，', '出事就喊。'],
  lead: '指标、日志和告警，合成同一个画面。正在播的是我们自己的示例集群。',
  contact: '联系我们',
  noscript: '直播画面需要 JavaScript。',
  momentsTitle: ['平时一团乱，', '出事它就醒。'],
  momentsLead: '信号整天各动各的，它照睡。直到一台机器掉线，抖动顺着神经传开，三个信号接连乱动，它就警觉。',
  how: '这是怎么算出来的',
  finalTitle: ['把它放进', '你的集群。'],
  privacy: '没有登录的人只能看到合计、告警规则名和哈希代号，看不到节点、命名空间或工作负载的真名。',
  data: '看全部数据',
  details: 'GitHub 源码',
};

const ja = {
  title: 'Siren | クラスタを見張り、異変があれば叫ぶ',
  description: 'Siren はメトリクス、ログ、アラートをひとつの生きた画面にまとめ、異変と、いっしょに動いたものを見せます。自社のサンプルクラスタをライブでご覧ください。',
  nav: { live: 'ライブ', moments: '瞬間', data: '全データ' },
  h1: ['クラスタを見張り、', '異変があれば叫ぶ。'],
  lead: 'メトリクス、ログ、アラートをひとつの画面に。映っているのは自社のサンプルクラスタです。',
  contact: '相談する',
  noscript: 'ライブ画面には JavaScript が必要です。',
  momentsTitle: ['いつもは混沌。', '異変で目を覚ます。'],
  momentsLead: 'シグナルは一日中ばらばらに動き、それでも眠ったまま。マシンが 1 台離脱すると震えが神経を走り、3 本が続けて乱れたとき目を覚まします。',
  how: 'どうやって求めたか',
  finalTitle: ['あなたの', 'クラスタにも。'],
  privacy: 'サインインしていない人に見えるのは合計値、アラートのルール名、ハッシュ名だけ。ノード、名前空間、ワークロードの実名は表示されません。',
  data: '全データを見る',
  details: 'GitHub のソース',
};

export const homeCopy = { en, 'zh-TW': zhTW, 'zh-CN': zhCN, ja };
