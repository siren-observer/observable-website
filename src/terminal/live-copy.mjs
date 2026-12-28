// Text of the first screen. build.mjs embeds one language per page, with the alert names of alert-names.mjs.
// Locales without an entry use English.
const en = {
  tiers: ['Notification rules', 'Immediate response', 'Sustained impact', 'Investigate later', 'Node history', 'Related signals are grouped. Only P0 and P1 enter the notification queue. Counts show active rules, not delivered messages.', 'Close'],
  notes: 'Recorded only · {n}', policy: 'A worker going offline is logged. If it takes a service down, Siren alerts you.',
  connecting: 'Connecting to the live alerts…', nothing: 'Neither the live alerts nor the recording could be read.',
  live: 'Live', late: 'Waiting for new readings', recorded: 'Recording of {day}. Live readings are out of reach',
  firing: '{n} alerts firing', critical: ', {n} critical', silent: 'Nothing is firing.',
  runs: 'Firing since {a}', ran: 'Fired {a} to {b}', quiet: 'Quiet', level: { critical: 'Critical', warning: 'Warning', info: 'Record only' },
  aria: 'All {n} alert rules that fired in the last {h} hours, one line each. A line stands up while its rule fires. They run into the tower keeper.',
};
const zhCN = {
  tiers: ['通知规则', '立即介入', '持续影响服务', '留待排查', '节点记录', '关联信号合并处理。只有 P0 和 P1 进入通知队列。下方统计正在触发的规则，不代表消息已送达。', '关闭'],
  notes: '仅记录 {n} 种', policy: '普通节点离线只记录，导致服务中断才告警。',
  connecting: '正在连接实时告警…', nothing: '实时告警和录像都没有读到。',
  live: '直播', late: '在等新数据', recorded: '{day} 的录像，现在读不到实时数据',
  firing: '{n} 种告警在响', critical: '，{n} 种严重', silent: '没有告警在响。',
  runs: '{a} 起一直在响', ran: '{a} 到 {b} 响过', quiet: '安静', level: { critical: '严重', warning: '普通', info: '仅记录' },
  aria: '最近 {h} 小时响过的全部 {n} 种告警，每种一根线，响的时候线会立起来。所有线都接进守塔人。',
};
const zhTW = {
  tiers: ['通知規則', '立即介入', '持續影響服務', '待排查', '節點紀錄', '相關訊號合併處理。只有 P0 和 P1 進入通知佇列。數字為觸發中的規則數，不代表訊息已送達。', '關閉'],
  notes: '僅記錄 {n} 種', policy: '一般節點離線只記錄，導致服務中斷才告警。',
  connecting: '正在連接即時告警…', nothing: '即時告警和錄影都沒有讀到。',
  live: '直播', late: '在等新資料', recorded: '{day} 的錄影，現在讀不到即時資料',
  firing: '{n} 種告警在響', critical: '，{n} 種嚴重', silent: '沒有告警在響。',
  runs: '{a} 起一直在響', ran: '{a} 到 {b} 響過', quiet: '安靜', level: { critical: '嚴重', warning: '普通', info: '僅記錄' },
  aria: '最近 {h} 小時響過的全部 {n} 種告警，每種一根線，響的時候線會立起來。所有線都接進守塔人。',
};
const ja = {
  tiers: ['通知ルール', '即時対応', '継続的な影響', '後で確認', 'ノードの記録', '関連するシグナルをまとめ、P0 と P1 のみ通知対象にします。件数は発動中のルール数です。', '閉じる'],
  notes: '記録のみ {n} 件', policy: '通常のワーカーノードの停止は記録のみ。サービスが止まると通知します。',
  connecting: 'ライブのアラートに接続中…', nothing: 'ライブのアラートも録画も読めませんでした。',
  live: 'ライブ', late: '新しいデータを待っています', recorded: '{day} の録画。いまはライブデータを読めません',
  firing: '{n} 種類のアラートが発報中', critical: '、うち重大 {n}', silent: '発報中のアラートはありません。',
  runs: '{a} から発報中', ran: '{a} から {b} まで発報', quiet: '静か', level: { critical: '重大', warning: '警告', info: '記録のみ' },
  aria: '直近 {h} 時間に発報した全 {n} 種類のアラート。1 種類が 1 本の線で、発報中は線が立ち上がり、すべて塔守につながります。',
};
export const liveCopy = { en, 'zh-CN': zhCN, 'zh-TW': zhTW, ja };
export const liveCopyFor = (locale) => liveCopy[locale] || en;
