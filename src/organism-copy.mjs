// Text of the second screen (the ball of yarn) and of the tiling on the last one. {braces} are filled in by build.mjs
// or in the page. Order and coincidence are all the readings show, so nothing here may name a cause.
const en = {
  alt: 'A ball of yarn made of live signals. Each eye watches a group of lines that rise and fall together.',
  live: 'Live, {n} lines', recorded: 'Recording of {date}. Live readings are out of reach', still: 'The picture needs JavaScript.',
  wait: 'Comparing every two lines…', apart: 'No two lines move together beyond chance. The eyes are shut.',
  together: '{n} groups of lines rise and fall together. An eye watches each.',
  burst: '{n} lines broke loose within minutes.', drop: 'A machine dropped out.', dropBurst: 'A machine dropped out and {n} lines broke loose.',
  alert: 'Siren raised an alert: {x}.', blind: 'No new readings for a few minutes. It sees nothing.',
  how: [
    'Every line is one real series from our own cluster, read once a minute: CPU, network policy work, container restarts, log lines. Its bends are its last 40 minutes. The lines lie where they leave the least empty space, so the ball keeps shifting.',
    'An eye opens where lines rise and fall together more than chance allows. We measure chance by comparing the same lines at different times. That is a coincidence in time, not a cause.',
    'Visitors see how far each line is from its own usual level, never its name or its readings. When live data is out of reach, a recorded day ({date}) plays and the screen says so.',
  ],
  tiles: {
    alt: 'A Penrose tiling. One tile is one running pod, one patch is one machine.',
    now: '{n} machines run {pods} pods. {on} of them take new ones', shut: ', {n} shut by Penrose', waiting: '. {n} pods still have no place', because: ', mostly because of {x}', comma: ' and ', stop: '.',
    why: { NodeAffinity: 'the wrong machine', TaintToleration: 'a shut machine', NodeUnschedulable: 'a shut machine', NodePorts: 'a taken port', InterPodAffinity: 'the wrong neighbours', NodeResourcesFit: 'too little room', PodTopologySpread: 'uneven spread', VolumeBinding: 'missing storage' },
    live: 'Live, {t} UTC', recorded: 'Recording of {date}, {t} UTC', still: 'The picture needs JavaScript.',
    key: ['takes new pods', 'shut by Penrose', 'out of service', 'no place yet'],
  },
};
const zhCN = {
  alt: '由实时信号缠成的毛线团，每只眼睛盯着一组一起起伏的线。',
  live: '直播，{n} 根线', recorded: '{date} 的录像，现在读不到实时数据', still: '画面需要 JavaScript。',
  wait: '正在比对每两根线…', apart: '没有哪两根线一起动到超出巧合，眼睛都闭着。',
  together: '{n} 组线一起起伏，每组有一只眼盯着。',
  burst: '{n} 根线在几分钟内一起乱动。', drop: '一台机器掉线了。', dropBurst: '一台机器掉线了，{n} 根线跟着乱动。',
  alert: 'Siren 报警：{x}。', blind: '几分钟没有新数据，它什么也看不见。',
  how: [
    '每根线都是我们自己集群里一条真实的指标，每分钟读一次：CPU、网络策略、容器重启、日志。线的弯折是它最近 40 分钟的起伏。线总是躺在最省空隙的位置，所以毛线团一直在变。',
    '几根线一起起伏，而且超出巧合，那里就睁开一只眼。巧合有多少，是拿同样的线错开时间比出来的。一起动不等于谁导致了谁。',
    '公开的只有每根线偏离自己平时多远，没有名字和数值。读不到实时数据时，会放一天的录像（{date}）并写明。',
  ],
  tiles: {
    alt: '彭罗斯拼砖。一块砖是一个在跑的程序，一片砖是一台机器。',
    now: '{n} 台机器跑着 {pods} 个程序，{on} 台在收新的', shut: '，{n} 台被 Penrose 关了门', waiting: '。还有 {n} 个没找到位置', because: '，多半因为{x}', comma: '、', stop: '。',
    why: { NodeAffinity: '机器对不上要求', TaintToleration: '机器不开门', NodeUnschedulable: '机器不开门', NodePorts: '端口被占', InterPodAffinity: '不能和邻居同住', NodeResourcesFit: '资源不够', PodTopologySpread: '分布不均', VolumeBinding: '存储没备好' },
    live: '直播，{t} UTC', recorded: '{date} 的录像，{t} UTC', still: '画面需要 JavaScript。',
    key: ['在收新程序', '被 Penrose 关门', '停用或掉线', '还没找到位置'],
  },
};
const zhTW = {
  alt: '由即時訊號纏成的毛線團，每隻眼睛盯著一組一起起伏的線。',
  live: '直播，{n} 根線', recorded: '{date} 的錄影，現在讀不到即時資料', still: '畫面需要 JavaScript。',
  wait: '正在比對每兩根線…', apart: '沒有哪兩根線一起動到超出巧合，眼睛都閉著。',
  together: '{n} 組線一起起伏，每組有一隻眼盯著。',
  burst: '{n} 根線在幾分鐘內一起亂動。', drop: '一台機器斷線了。', dropBurst: '一台機器斷線了，{n} 根線跟著亂動。',
  alert: 'Siren 報警：{x}。', blind: '幾分鐘沒有新資料，牠什麼也看不見。',
  how: [
    '每根線都是我們自己叢集裡一條真實的指標，每分鐘讀一次：CPU、網路策略、容器重啟、日誌。線的彎折是它最近 40 分鐘的起伏。線總是躺在最省空隙的位置，所以毛線團一直在變。',
    '幾根線一起起伏，而且超出巧合，那裡就睜開一隻眼。巧合有多少，是拿同樣的線錯開時間比出來的。一起動不等於誰導致了誰。',
    '公開的只有每根線偏離自己平時多遠，沒有名字和數值。讀不到即時資料時，會放一天的錄影（{date}）並寫明。',
  ],
  tiles: {
    alt: '彭羅斯拼磚。一塊磚是一個在跑的程式，一片磚是一台機器。',
    now: '{n} 台機器跑著 {pods} 個程式，{on} 台在收新的', shut: '，{n} 台被 Penrose 關了門', waiting: '。還有 {n} 個沒找到位置', because: '，多半因為{x}', comma: '、', stop: '。',
    why: { NodeAffinity: '機器對不上要求', TaintToleration: '機器不開門', NodeUnschedulable: '機器不開門', NodePorts: '連接埠被佔', InterPodAffinity: '不能和鄰居同住', NodeResourcesFit: '資源不夠', PodTopologySpread: '分佈不均', VolumeBinding: '儲存沒備好' },
    live: '直播，{t} UTC', recorded: '{date} 的錄影，{t} UTC', still: '畫面需要 JavaScript。',
    key: ['在收新程式', '被 Penrose 關門', '停用或斷線', '還沒找到位置'],
  },
};
const ja = {
  alt: 'ライブのシグナルでできた毛糸玉。どの目も、いっしょに上下する線の一組を見張っています。',
  live: 'ライブ、{n} 本', recorded: '{date} の録画。いまはライブデータを読めません', still: '画面には JavaScript が必要です。',
  wait: 'すべての線を 2 本ずつ比べています…', apart: '偶然を超えていっしょに動く線はなく、目は閉じています。',
  together: '{n} 組の線がいっしょに上下し、それぞれを目が見張っています。',
  burst: '数分のうちに {n} 本の線が乱れました。', drop: 'マシンが 1 台離脱しました。', dropBurst: 'マシンが 1 台離脱し、{n} 本の線が乱れました。',
  alert: 'Siren のアラート：{x}。', blind: '数分間データが届かず、何も見えません。',
  how: [
    '線は 1 本ずつ、自社クラスタの本物の系列です。CPU、ネットワークポリシー、コンテナ再起動、ログを 1 分ごとに読みます。曲がりは直近 40 分の動きです。線は隙間がいちばん小さくなる場所に並ぶので、玉は形を変え続けます。',
    '偶然を超えて線がいっしょに上下すると、そこに目が開きます。偶然の量は、同じ線を違う時刻どうしで比べて測ります。いっしょに動くことは原因を示しません。',
    '公開するのは、各線がふだんからどれだけ離れているかだけです。名前と計測値は出しません。ライブデータを読めないときは、ある 1 日（{date}）の録画を流し、そう表示します。',
  ],
  tiles: {
    alt: 'ペンローズ・タイル。タイル 1 枚が動いている Pod 1 つ、ひとまとまりがマシン 1 台です。',
    now: '{n} 台のマシンで {pods} 個の Pod が動作中。{on} 台が新しい Pod を受け入れています', shut: '。{n} 台は Penrose が閉鎖中', waiting: '。{n} 個はまだ場所がありません', because: '（主な理由：{x}）', comma: '、', stop: '。',
    why: { NodeAffinity: 'マシンの条件が合わない', TaintToleration: 'マシンが受け入れていない', NodeUnschedulable: 'マシンが受け入れていない', NodePorts: 'ポートが使用中', InterPodAffinity: '同居できない', NodeResourcesFit: '資源が足りない', PodTopologySpread: '配置が偏る', VolumeBinding: 'ストレージ待ち' },
    live: 'ライブ、{t} UTC', recorded: '{date} の録画、{t} UTC', still: '画面には JavaScript が必要です。',
    key: ['受け入れ中', 'Penrose が閉鎖', '停止または離脱', '場所待ち'],
  },
};

export const organismCopy = { en, 'zh-TW': zhTW, 'zh-CN': zhCN, ja };
export const organismCopyFor = (locale) => organismCopy[locale] || en;
