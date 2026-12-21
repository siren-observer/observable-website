(async () => {
  const root = document.querySelector('#health');
  if (!root) return;
  const zh = document.documentElement.lang.startsWith('zh');
  const t = (cn, en) => zh ? cn : en;
  // The private offline renderer (scripts/private-health.mjs) embeds rows; the
  // site itself reads the live triage view.
  const embedded = document.querySelector('#health-data');
  const data = embedded ? JSON.parse(embedded.textContent) : {};
  const rows = data.rows;
  let live = null, lf = {}, lib = null;
  if (!rows) {
    try {
      lib = await import('/siren-data.mjs');
      live = await lib.fetchView('triage', '24h');
      lf = lib.facts(live);
    } catch { live = null; }
  }
  const sum = id => lib ? lib.total(lf[id]) : NaN;
  const fmtN = v => Number.isFinite(v) ? Math.round(v).toLocaleString() : '—';
  const pct = (a, b) => b > 0 ? Math.round(a * 100 / b) + '%' : '—';
  const val = id => rows?.find(r => r.indicator === id)?.value ?? '—';
  const time = utc => new Date(utc).toISOString().slice(0,16).replace('T',' ');
  const el = (parent, tag, text = '', cls = '') => {
    const element = document.createElement(tag);
    element.textContent = text;
    element.className = cls;
    parent.append(element);
    return element;
  };
  const top = el(root,'div','','row');
  el(top,'span','SIREN  /  OBSERVER','brand');
  el(top,'time',rows ? data.tenant+' · '+time(rows[0].utc)+' – '+time(rows.at(-1).utc).slice(11)+' UTC · '+t('私有快照','Private snapshot')
    : live ? lib.modeLine(live) : t('实时数据暂不可用','Live data unavailable'));
  el(root,'h2',t('集群健康概览','Cluster health'));
  const cards = el(root,'div','','cards');
  const panes = el(root,'div','','panes');
  const plot = el(panes,'article');
  const detail = el(panes,'aside');
  detail.setAttribute('aria-live','polite');
  const queries = [
    'count by (job) (up == 0)',
    'max by (node) (kube_node_status_condition{condition="Ready",status!="true"} == 1)',
    'topk(10, sum by (exported_namespace, exported_container) (increase(kube_pod_container_status_restarts_total[1h])))',
    'topk(10, sum by (exported_namespace, deployment) (kube_deployment_status_replicas_unavailable) > 0)',
    'count by (alertname) (ALERTS{alertstate="firing"})'
  ];
  const hints = [
    t('先分清节点失联与采集器故障。按任务查看失败目标，确认恢复后再判断业务是否正常。','Group failed scrapes by job. Check node reachability before trusting workload metrics.'),
    t('区分 Unknown 和 NotReady，先查节点心跳，再查同一节点上的采集失败。','Separate Unknown from NotReady. Compare node heartbeats with missing scrapes.'),
    t('按原始命名空间和容器聚合。检查上次退出原因，并与最近一次发布对照。','Group by workload labels. Compare exit reasons with the latest release.'),
    t('检查期望副本、就绪探针和调度事件。这里统计副本数，不是应用数。','Check desired replicas, readiness probes and scheduling events. Counts are replicas.'),
    t('先核实告警链路是否有数据，再检查持续触发的规则。缺少样本不能视为零告警。','Verify alert delivery before investigating persistent rules. Missing samples do not imply zero alerts.')
  ];
  const metrics = rows ? [
    [t('采集失败','Failed scrapes'),val('down')+' / '+val('targets'),t('按任务 · 目标数','Targets by job'),'down_jobs'],
    [t('就绪节点','Ready nodes'),val('ready_nodes')+' / '+val('nodes'),t('近 1h · Unknown 分钟采样数','Unknown · 1m samples in 1h'),'unknown_minutes'],
    [t('容器重启','Restarts'),val('restarts_1h'),t('近 1h · 重启次数','Restarts in 1h'),'restarts_fixed'],
    [t('不可用副本','Unavailable replicas'),val('failed_deployments'),t('按部署 · 副本数','Replicas by deployment'),'unavailable_fixed']
  ] : [
    [t('采集失败占比','Failed scrapes'),pct(sum('targets_total')-sum('targets_up'),sum('targets_total')),t('失败目标','Down')+' '+fmtN(sum('targets_total')-sum('targets_up'))+' / '+fmtN(sum('targets_total'))],
    [t('低就绪节点','Low availability'),fmtN((lf.node_ready_7d||[]).filter(r=>r.value<0.8).length),t('7 天就绪率低于 80%','Below 80% ready over 7d')],
    [t('容器重启','Restarts'),fmtN(sum('restarts_total_24h')),t('24 小时累计','24h total')],
    [t('在响告警规则','Firing alert rules'),fmtN((lf.alerts_firing||[]).length),t('此刻在响','Firing now')]
  ];
  function ranking(metric, i) {
    const list = rows.filter(r => r.indicator === metric[3]).sort((a,b)=>b.value-a.value);
    el(plot,'h3',metric[2]);
    el(plot,'p',[
      t('近 30 分钟未见成功样本的序列','Series without successful samples in 30m')+' · '+val('down_30m'),
      t('采样时未就绪','Not ready at capture')+' · '+(rows.filter(r=>r.indicator==='not_ready').map(r=>r.node).join(', ') || '—'),
      t('重启最多的容器 · 仅列前几项','Most restarts · Top entries only'),
      t('不可用副本最多的部署 · 仅列前几项','Most unavailable replicas · Top entries only')
    ][i]);
    if (!list.length) el(plot,'p',t('暂无明细','No breakdown available'));
    for (const r of list) {
      const line = el(plot,'div','','rank');
      el(line,'span',r.job || r.node || [r.exported_namespace,r.exported_container || r.deployment].join(' / '));
      el(line,'b',r.value);
      const max = i === 1 ? 60 : list[0].value;
      el(el(plot,'div','','track'),'i').style.width = Math.min(100,r.value*100/(max||1))+'%';
    }
    el(plot,'small',t('各项独立采样，明细与总数可能存在时间差。','Queries were sampled separately. Totals may differ.'));
  }
  function show(i) {
    Array.from(cards.children).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    if (rows) { plot.replaceChildren(); ranking(metrics[i],i); }

    detail.replaceChildren();
    const k = !rows && i===3 ? 4 : i;
    el(detail,'h3',metrics[i][0]+' · '+t('排查','Investigate'));
    el(detail,'p',hints[k]);
    el(detail,'small',t('实时查询 · 需授权','Live query · Sign-in required'));
    el(detail,'code',queries[k]);
    const link = el(detail,'a',t('打开实时查询 ↗','Open live query ↗'),'primary');
    const datasource = {type:'prometheus',uid:'ds-prometheus'};
    const pane = {datasource:datasource.uid,queries:[{refId:'A',datasource,expr:queries[k],range:true}],range:{from:'now-1h',to:'now'}};
    link.href='https://grafana.service.re8ch.com/grafana/explore?schemaVersion=1&panes='+encodeURIComponent(JSON.stringify({a:pane}));
    link.target='_blank'; link.rel='noopener noreferrer';
  }
  metrics.forEach(([title,value,caption],i)=>{
    const b=el(cards,'button',title);
    el(b,'strong',value); el(b,'small',caption);
    b.onclick=()=>show(i);
  });
  if (!rows) {
    root.classList.add('workspace');
    plot.remove();
    panes.before(detail);
    panes.remove();
    const origin = 'https://grafana.service.re8ch.com';
    const nav = el(root,'nav','','native');
    cards.before(nav);
    const head = el(nav,'div','','row');
    el(head,'h3',t('原生 Grafana 看板','Native Grafana dashboards'));
    const browse = el(head,'a',t('用 BiziOps 打开 Grafana ↗','Open Grafana with BiziOps ↗'));
    browse.href = origin + '/grafana/dashboards';
    browse.rel = 'noopener noreferrer';
    browse.target = '_blank';
    const replay=el(root,'small',t('实时回放 · 最近 24 小时','Live replay · Last 24 hours'));
    cards.before(replay);
    if (window.LightweightCharts && lib) {
      try { mountWorkspace(root, cards, el, t, lib.toSamples(await lib.fetchView('signals', '24h')).map(s => ({...s, title: lib.metricName(s.metric)}))); } catch {}
    }
  }
  show(0);
  const bottom=el(root,'div','','row');
  if (rows) {
    el(bottom,'small','CPU '+Number(val('cpu')).toFixed(1)+' cores  ·  RAM '+Number(val('mem')).toFixed(1)+' GiB  ·  Ops Lens '+val('ops_lens'));
  } else {
    el(bottom,'small',t('选择上方指标查看排查方法','Select a metric to investigate'));
    el(bottom,'a',t('对比信号相关性 →','Compare signals →')).href='#correlation';
  }
})();
