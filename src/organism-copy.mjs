// Words for the moments screen (src/nerve.js) and the signal names shared with the live scene.
// {name} is the product name; build.mjs fills it and the numbers. Locales without an entry use English.

const en = {
  labels: { api_rps: 'Control-plane requests', api_p99: 'Control-plane p99 latency', cpu: 'Container CPU', disk_w: 'Disk writes', logs: 'Log lines ingested', restarts: 'Container restarts', mem: 'Working-set memory', net_rx: 'Network in', net_tx: 'Network out', netpol: 'Network-policy events', },
  names: { cpu: 'CPU', netpol: 'Network policy', restarts: 'Restarts', logs: 'Logs' }, comma: ', ',
  machine: 'A machine', gone: 'Machine gone', late: 'within {m} min', awake: 'AWAKE',
  quiet: 'Everything twitches a little. Nothing worth waking for.',
  alone: '{who} burst with no machine down. Not enough to wake it.',
  drop: 'One machine dropped out of the cluster.',
  spread: 'The shake has reached: {who}.',
  alert: 'Awake. {n} signals broke away within minutes of each other.',
  blind: 'Monitoring was down for a few minutes. It could not see.',
  chips: 'Jump to a drop', times: 'Same machine, four times (UTC)',
  alt: 'A tangled organism. When a machine drops out, the shake runs to {who} within {m} minutes, and on to the eye, which wakes.',
  how: [
    'This replays one real day of our own cluster, {date}, one point a minute. The numbers are totals for the whole cluster, so no machine or workload is named.',
    'A signal counts as off when it is {spike} robust deviations from its median for the day. The eye wakes when {quorum} of the {all} signals are off within {window} minutes. In this day that happened {alerts} times, each time just after the same machine dropped out. {alone} other bursts did not wake it.',
    'How often a signal would be off in a stretch of the same length picked at random: {chance}. Logs burst most often on their own, so their link to the drops is the weakest.',
    'Rates use a two-minute window, so the order the shake arrives in is good to a minute or two, no finer. We left out the minutes when monitoring was down. The data does not say why the machine keeps dropping out.',
    'The nerves, the times and the bursts are data. Positions and the faint fibres are drawing.',
  ],
};

const zhTW = {
  labels: { api_rps: '控制面請求', api_p99: '控制面 p99 延遲', cpu: '容器 CPU', disk_w: '磁碟寫入', logs: '日誌寫入量', restarts: '容器重啟', mem: '工作集記憶體', net_rx: '網路流入', net_tx: '網路流出', netpol: '網路策略事件', },
  names: { cpu: 'CPU', netpol: '網路策略', restarts: '容器重啟', logs: '日誌' }, comma: '、',
  machine: '一台機器', gone: '機器斷線', late: '{m} 分鐘內', awake: '警覺',
  quiet: '到處都在亂動，沒有一件值得醒。',
  alone: '{who}突然亂動，但沒有機器斷線，還不夠叫醒牠。',
  drop: '一台機器斷線了。',
  spread: '抖動傳到了：{who}。',
  alert: '警覺！幾分鐘內有 {n} 個訊號接連亂動。',
  blind: '監控斷了幾分鐘，牠什麼也看不見。',
  chips: '跳到某次斷線', times: '同一台機器，斷了四次（UTC）',
  alt: '一團糾纏的有機體。一台機器斷線後，抖動在 {m} 分鐘內傳到{who}，再傳到眼睛，眼睛隨即警覺。',
  how: [
    '這裡重播的是我們自己叢集真實的一天（{date}），每分鐘一個點。全部是整個叢集的合計值，所以看不到機器和工作負載的名字。',
    '一個訊號偏離當天中位數 {spike} 倍穩健偏差，就算亂動。{all} 個訊號裡有 {quorum} 個在 {window} 分鐘內亂動，眼睛才會警覺。這一天裡警覺了 {alerts} 次，每次都緊跟在同一台機器斷線之後。另外 {alone} 次亂動沒有叫醒牠。',
    '隨便挑一段同樣長的時間，碰上亂動的機會是：{chance}。日誌平時自己亂動最多，所以它和斷線的關聯最弱。',
    '速率以兩分鐘窗口計算，抖動誰先到誰後到只精確到一兩分鐘。監控斷掉的那幾分鐘沒有算進來。這份資料說明不了這台機器為什麼總是斷線。',
    '神經、時間和亂動都來自資料。位置和黯淡的纖維只是畫法。',
  ],
};

const zhCN = {
  labels: { api_rps: '控制面请求', api_p99: '控制面 p99 延迟', cpu: '容器 CPU', disk_w: '磁盘写入', logs: '日志写入量', restarts: '容器重启', mem: '工作集内存', net_rx: '网络流入', net_tx: '网络流出', netpol: '网络策略事件', },
  names: { cpu: 'CPU', netpol: '网络策略', restarts: '容器重启', logs: '日志' }, comma: '、',
  machine: '一台机器', gone: '机器掉线', late: '{m} 分钟内', awake: '警觉',
  quiet: '到处都在乱动，没有一件值得醒。',
  alone: '{who}突然乱动，但没有机器掉线，还不够叫醒它。',
  drop: '一台机器掉线了。',
  spread: '抖动传到了：{who}。',
  alert: '警觉！几分钟内有 {n} 个信号接连乱动。',
  blind: '监控断了几分钟，它什么也看不见。',
  chips: '跳到某次掉线', times: '同一台机器，掉了四次（UTC）',
  alt: '一团纠缠的有机体。一台机器掉线后，抖动在 {m} 分钟内传到{who}，再传到眼睛，眼睛随即警觉。',
  how: [
    '这里重放的是我们自己集群真实的一天（{date}），每分钟一个点。全部是整个集群的合计值，所以看不到机器和工作负载的名字。',
    '一个信号偏离当天中位数 {spike} 倍稳健偏差，就算乱动。{all} 个信号里有 {quorum} 个在 {window} 分钟内乱动，眼睛才会警觉。这一天里警觉了 {alerts} 次，每次都紧跟在同一台机器掉线之后。另外 {alone} 次乱动没有叫醒它。',
    '随便挑一段同样长的时间，碰上乱动的机会是：{chance}。日志平时自己乱动最多，所以它和掉线的关联最弱。',
    '速率按两分钟窗口计算，抖动谁先到谁后到只精确到一两分钟。监控断掉的那几分钟没有算进来。这份数据说明不了这台机器为什么总掉线。',
    '神经、时间和乱动都来自数据。位置和暗淡的纤维只是画法。',
  ],
};

const ja = {
  labels: { api_rps: 'コントロールプレーン要求', api_p99: 'コントロールプレーン p99', cpu: 'コンテナ CPU', disk_w: 'ディスク書き込み', logs: 'ログ取り込み', restarts: 'コンテナ再起動', mem: 'ワーキングセットメモリ', net_rx: 'ネットワーク受信', net_tx: 'ネットワーク送信', netpol: 'ネットワークポリシーイベント', },
  names: { cpu: 'CPU', netpol: 'ネットワークポリシー', restarts: '再起動', logs: 'ログ' }, comma: '、',
  machine: '1 台のマシン', gone: 'マシン離脱', late: '{m} 分以内', awake: '覚醒',
  quiet: 'どこも少しずつ動いている。起きるほどではない。',
  alone: '{who}が急に動いたが、マシンは落ちていない。起こすには足りない。',
  drop: 'マシンが 1 台、クラスタから離脱。',
  spread: '震えが届いた先：{who}。',
  alert: '覚醒。数分のうちに {n} 本のシグナルが続けて乱れた。',
  blind: '監視が数分止まり、何も見えなかった。',
  chips: '離脱の瞬間へ移動', times: '同じマシンが 4 回（UTC）',
  alt: '絡み合った有機体。マシンが 1 台離脱すると、震えが{m} 分以内に{who}へ伝わり、目に届いて目が覚める。',
  how: [
    '自社クラスタの実際の 1 日（{date}）を 1 分刻みで再生しています。すべてクラスタ全体の合計値なので、マシンやワークロードの名前は出ません。',
    'その日の中央値からロバスト偏差で {spike} 倍離れると「乱れた」とみなします。{all} 本のうち {quorum} 本が {window} 分以内に乱れると目が覚めます。この日は {alerts} 回、いずれも同じマシンが離脱した直後でした。ほかの {alone} 回の乱れでは目を覚ましていません。',
    '同じ長さの時間を無作為に選んだとき、乱れに当たる確率：{chance}。ログは単独で乱れることが最も多く、離脱との結びつきは最も弱いシグナルです。',
    'レートは 2 分間の窓で計算しているため、順序の精度は 1〜2 分です。監視が止まっていた数分は除いています。マシンがなぜ離脱を繰り返すのかは、このデータでは分かりません。',
    '神経、時刻、乱れはデータです。位置と淡い繊維は描画上の表現です。',
  ],
};

export const organismCopy = { en, 'zh-TW': zhTW, 'zh-CN': zhCN, ja };
export const organismCopyFor = (locale) => organismCopy[locale] || en;
