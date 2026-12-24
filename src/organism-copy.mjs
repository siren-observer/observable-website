// Words for the moments screen (src/nerve.js) and the signal names shared with the live scene.
// {name} is the product name; build.mjs fills it and the numbers. Locales without an entry use English.

const en = {
  labels: { api_rps: 'Control-plane requests', api_p99: 'Control-plane p99 latency', cpu: 'Container CPU', disk_w: 'Disk writes', logs: 'Log lines ingested', restarts: 'Container restarts', mem: 'Working-set memory', net_rx: 'Network in', net_tx: 'Network out', netpol: 'Network-policy events', },
  names: { cpu: 'CPU', netpol: 'Network policy', restarts: 'Restarts', logs: 'Logs' }, comma: ', ',
  machine: 'A machine', gone: 'Machine gone', late: 'within {m} min', awake: 'AWAKE',
  quiet: 'Everything twitches a little. Nothing worth waking for.',
  alone: '{who} drifted off alone. Not enough to wake it.',
  drop: 'One machine dropped out of the cluster.',
  spread: 'The shake has reached: {who}.',
  alert: 'Awake. {n} lines from {k} signals jumped within minutes of each other.',
  blind: 'Monitoring was down for a few minutes. It could not see.',
  chips: 'Jump to a drop', times: 'Machine drops in the last day (UTC)', none: 'No machine dropped out in the last day',
  timesRecorded: 'Same machine, four times (UTC)', now: 'Now',
  live: 'Live from our own cluster: {n} lines.',
  recorded: 'A recording of {date}. Live readings are not available right now.',
  alt: 'A tangled organism. When a machine drops out, the shake runs to {who} within {m} minutes, and on to the eye, which wakes.',
  how: [
    'Every line in the tangle is one series measured in our own cluster, read live, one point a minute: CPU of one namespace, one work queue of the network policy engine, container restarts in one namespace, log lines from one collector. The bends in a line are its last 40 minutes.',
    'We publish only how far each line is from its own usual level. Names and measured values never leave the cluster, for any visitor.',
    'A line jumps when it leaves its usual level by {spike} robust deviations. The eye wakes when at least {crowd} lines from at least {kinds} of the {all} signals start to jump within {window} minutes, with or without a machine gone. We set that bar on six real drops and have not yet tested it on new ones.',
    'Rates use a two-minute window, so the order the shake arrives in is good to a minute or two, no finer. A machine that is always off or keeps flapping does not count as a drop. The data shows what came first, not what caused it.',
    'If live readings cannot be reached, one recorded day plays instead ({date}) and the screen says so. In that day all {alerts} drops woke the eye and nothing else did.',
    'The lines, the times and the jumps are data. Where things sit and how a line winds is drawing.',
  ],
};

const zhTW = {
  labels: { api_rps: '控制面請求', api_p99: '控制面 p99 延遲', cpu: '容器 CPU', disk_w: '磁碟寫入', logs: '日誌寫入量', restarts: '容器重啟', mem: '工作集記憶體', net_rx: '網路流入', net_tx: '網路流出', netpol: '網路策略事件', },
  names: { cpu: 'CPU', netpol: '網路策略', restarts: '容器重啟', logs: '日誌' }, comma: '、',
  machine: '一台機器', gone: '機器斷線', late: '{m} 分鐘內', awake: '警覺',
  quiet: '到處都在亂動，沒有一件值得醒。',
  alone: '{who}自己偏了一下，還不夠叫醒牠。',
  drop: '一台機器斷線了。',
  spread: '抖動傳到了：{who}。',
  alert: '警覺！{k} 類訊號的 {n} 根線在幾分鐘內一起亂動。',
  blind: '監控斷了幾分鐘，牠什麼也看不見。',
  chips: '跳到某次斷線', times: '最近一天的機器斷線（UTC）', none: '最近一天沒有機器斷線',
  timesRecorded: '同一台機器，斷了四次（UTC）', now: '現在',
  live: '我們自己叢集的即時資料，共 {n} 根線。',
  recorded: '這是 {date} 的錄影，現在讀不到即時資料。',
  alt: '一團糾纏的有機體。一台機器斷線後，抖動在 {m} 分鐘內傳到{who}，再傳到眼睛，眼睛隨即警覺。',
  how: [
    '這團線裡的每一根，都是我們自己叢集裡一條真實的指標，即時讀取，每分鐘一個點：一個命名空間的 CPU、網路策略引擎的一條工作佇列、一個命名空間的容器重啟、一個日誌採集器的行數。線的彎折就是它最近 40 分鐘的起伏。',
    '我們只公開每根線偏離自己平時水平多遠。不管誰來看，名字和數值都不會離開叢集。',
    '一根線偏離平時 {spike} 倍穩健偏差，就算亂動。{window} 分鐘內有至少 {crowd} 根線、來自 {all} 類訊號中的至少 {kinds} 類開始亂動，眼睛才會警覺，不管有沒有機器斷線。這個門檻是照六次真實斷線定的，還沒有用新的斷線驗證過。',
    '速率以兩分鐘窗口計算，抖動誰先到誰後到只精確到一兩分鐘。一直不在線或時斷時續的機器不算斷線。資料只說明誰先誰後，說明不了原因。',
    '讀不到即時資料時，會改放一天的錄影（{date}），畫面上會寫明。那一天的 {alerts} 次斷線都叫醒了牠，別的都沒有。',
    '線、時間和亂動都來自資料。位置和線怎麼繞只是畫法。',
  ],
};

const zhCN = {
  labels: { api_rps: '控制面请求', api_p99: '控制面 p99 延迟', cpu: '容器 CPU', disk_w: '磁盘写入', logs: '日志写入量', restarts: '容器重启', mem: '工作集内存', net_rx: '网络流入', net_tx: '网络流出', netpol: '网络策略事件', },
  names: { cpu: 'CPU', netpol: '网络策略', restarts: '容器重启', logs: '日志' }, comma: '、',
  machine: '一台机器', gone: '机器掉线', late: '{m} 分钟内', awake: '警觉',
  quiet: '到处都在乱动，没有一件值得醒。',
  alone: '{who}自己偏了一下，还不够叫醒它。',
  drop: '一台机器掉线了。',
  spread: '抖动传到了：{who}。',
  alert: '警觉！{k} 类信号的 {n} 根线在几分钟内一起乱动。',
  blind: '监控断了几分钟，它什么也看不见。',
  chips: '跳到某次掉线', times: '最近一天的机器掉线（UTC）', none: '最近一天没有机器掉线',
  timesRecorded: '同一台机器，掉了四次（UTC）', now: '现在',
  live: '我们自己集群的实时数据，共 {n} 根线。',
  recorded: '这是 {date} 的录像，现在读不到实时数据。',
  alt: '一团纠缠的有机体。一台机器掉线后，抖动在 {m} 分钟内传到{who}，再传到眼睛，眼睛随即警觉。',
  how: [
    '这团线里的每一根，都是我们自己集群里一条真实的指标，实时读取，每分钟一个点：一个命名空间的 CPU、网络策略引擎的一条工作队列、一个命名空间的容器重启、一个日志采集器的行数。线的弯折就是它最近 40 分钟的起伏。',
    '我们只公开每根线偏离自己平时水平多远。不管谁来看，名字和数值都不会离开集群。',
    '一根线偏离平时 {spike} 倍稳健偏差，就算乱动。{window} 分钟内有至少 {crowd} 根线、来自 {all} 类信号中的至少 {kinds} 类开始乱动，眼睛才会警觉，不管有没有机器掉线。这个门槛是照六次真实掉线定的，还没有用新的掉线验证过。',
    '速率按两分钟窗口计算，抖动谁先到谁后到只精确到一两分钟。一直不在线或时断时续的机器不算掉线。数据只说明谁先谁后，说明不了原因。',
    '读不到实时数据时，会改放一天的录像（{date}），画面上会写明。那一天的 {alerts} 次掉线都叫醒了它，别的都没有。',
    '线、时间和乱动都来自数据。位置和线怎么绕只是画法。',
  ],
};

const ja = {
  labels: { api_rps: 'コントロールプレーン要求', api_p99: 'コントロールプレーン p99', cpu: 'コンテナ CPU', disk_w: 'ディスク書き込み', logs: 'ログ取り込み', restarts: 'コンテナ再起動', mem: 'ワーキングセットメモリ', net_rx: 'ネットワーク受信', net_tx: 'ネットワーク送信', netpol: 'ネットワークポリシーイベント', },
  names: { cpu: 'CPU', netpol: 'ネットワークポリシー', restarts: '再起動', logs: 'ログ' }, comma: '、',
  machine: '1 台のマシン', gone: 'マシン離脱', late: '{m} 分以内', awake: '覚醒',
  quiet: 'どこも少しずつ動いている。起きるほどではない。',
  alone: '{who}だけが外れた。起こすには足りない。',
  drop: 'マシンが 1 台、クラスタから離脱。',
  spread: '震えが届いた先：{who}。',
  alert: '覚醒。{k} 種のシグナルの {n} 本が数分のうちに一斉に乱れた。',
  blind: '監視が数分止まり、何も見えなかった。',
  chips: '離脱の瞬間へ移動', times: 'この 1 日のマシン離脱（UTC）', none: 'この 1 日にマシンの離脱はなし',
  timesRecorded: '同じマシンが 4 回（UTC）', now: '現在',
  live: '自社クラスタのライブデータ、{n} 本。',
  recorded: '{date} の録画です。いまはライブデータを読めません。',
  alt: '絡み合った有機体。マシンが 1 台離脱すると、震えが{m} 分以内に{who}へ伝わり、目に届いて目が覚める。',
  how: [
    '絡まりの線は 1 本ずつ、自社クラスタで実際に計測している系列です。ライブで 1 分ごとに読みます。ネームスペースごとの CPU、ネットワークポリシーエンジンの作業キュー、ネームスペースごとのコンテナ再起動、ログ収集器ごとの行数です。線の曲がりは直近 40 分の動きです。',
    '公開するのは、各線がふだんの水準からどれだけ離れているかだけです。誰が見ても、名前と計測値がクラスタの外に出ることはありません。',
    'ふだんの水準から頑健偏差の {spike} 倍離れると「乱れ」と数えます。{window} 分以内に、{all} 種のうち {kinds} 種以上のシグナルから {crowd} 本以上が乱れ始めると、目が覚めます。マシンの離脱がなくても同じです。この基準は実際の離脱 6 回から決めたもので、新しい離脱ではまだ検証していません。',
    'レートは 2 分の窓で計算するため、届く順番の精度は 1〜2 分です。ずっとオフのマシンや不安定なマシンは離脱に数えません。データが示すのは順番で、原因ではありません。',
    'ライブデータを読めないときは、ある 1 日（{date}）の録画を流し、画面にそう表示します。その日は {alerts} 回の離脱すべてで目が覚め、ほかでは覚めませんでした。',
    '線、時刻、乱れはデータです。位置と線の巻き方は描き方です。',
  ],
};

export const organismCopy = { en, 'zh-TW': zhTW, 'zh-CN': zhCN, ja };
export const organismCopyFor = (locale) => organismCopy[locale] || en;
