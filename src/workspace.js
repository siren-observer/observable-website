// samples: live cluster signals from siren-data.mjs toSamples(signals view).
function mountWorkspace(root, cards, el, t, samples) {
  const lib = window.LightweightCharts;
  const cluster = samples.filter(s => s.values.length > 1);
  if (!cluster.length) return;
  const times = cluster[0].values.map(v => v[0]);
  const at = cluster.map(s => new Map(s.values));
  const data = {
    start: new Date(times[0] * 1000).toISOString(),
    stepSeconds: times.length > 1 ? times[1] - times[0] : 1200,
    points: times.length,
    t: {labels: Object.fromEntries(cluster.map(s => [s.metric, s.title]))},
    // Gaps carry the previous sample forward so every panel shares one index.
    series: cluster.map((s, k) => {
      let prev = s.values[0][1];
      return {id: s.metric, unit: s.unit, values: times.map(x => (prev = at[k].has(x) ? at[k].get(x) : prev))};
    }),
  };
  const start = Date.parse(data.start) / 1000;
  const step = data.stepSeconds;
  const last = data.points - 1;
  const clock = i => new Date((start+i*step)*1000).toISOString().slice(5,16).replace('T',' ');
  const palette = ['#73bf69','#ffb357','#73a7ff','#ff7389','#b892ff','#5fd2cd'];
  const defaults = ['api_rps','api_p99','cpu','restarts','mem','net_rx'];
  const ids = [...defaults];
  let count = 4, focus = -1, syncing = false;
  const key = 'siren.panels.v1';
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if ([2,4,6].includes(saved?.count)) count = saved.count;
    defaults.forEach((_,i)=>{
      if (data.series.some(s=>s.id===saved?.ids?.[i])) ids[i]=saved.ids[i];
    });
  } catch {}
  const board = el(root,'div','','board');
  cards.before(board);
  cards.before(root.querySelector(".brand").parentElement.querySelector("time"));
  const bar = el(board,'div','','row toolbar');
  const stamp = el(bar,'time');
  const buttons = el(bar,'div','','tools');
  const deck = el(board,'div','','deck');
  const footer = el(board,'div','','row');
  el(footer,'small',t('实时回放 · 20 分钟采样 · 拖动平移，滚轮缩放','Live replay · 20 min samples · Drag to pan, scroll to zoom'));
  el(footer,'a','TradingView Lightweight Charts™ © TradingView, Inc.').href='https://www.tradingview.com/';
  const panels = [];
  let range = {from:0,to:last};
  const controls = [];
  function action(parent,label,fn) {
    const button = el(parent,'button',label);
    button.onclick=fn;
    return button;
  }
  function sync(fn) {
    if (syncing) return;
    syncing=true;
    try { fn(); } finally { syncing=false; }
  }
  function updateRange(next, source) {
    if (!next || syncing) return;
    sync(()=>{
      range=next;
      for (const p of panels) if(p!==source && !p.node.hidden) p.chart.timeScale().setVisibleLogicalRange(next);
      stamp.textContent=data.start.slice(0,4)+' · '+clock(Math.max(0,Math.ceil(next.from-0.0001)))+' → '+clock(Math.min(last,Math.floor(next.to+0.0001)))+' UTC';
      for (const [b,h] of controls) b.setAttribute('aria-pressed',Math.abs(next.to-next.from-(h*3600/step))<0.05);
    });
  }
  for (const h of [6,12,24]) controls.push([action(buttons,h+'h',()=>updateRange({from:last-h*3600/step,to:last})),h]);
  const layouts = [2,4,6].map(n=>action(buttons,n+t(' 图',' charts'),()=>{
    count=n; focus=-1; render();
  }));
  action(buttons,t('重置','Reset'),()=>{ids.splice(0,6,...defaults);count=4;focus=-1;range={from:0,to:last};render();});
  function save() {
    try { localStorage.setItem(key,JSON.stringify({count,ids})); } catch {}
  }
  function render() {
    save();
    const desired=range;
    while (panels.length) panels.pop().chart.remove();
    deck.replaceChildren();
    deck.dataset.size=focus<0?count:1;
    layouts.forEach((b,i)=>b.setAttribute('aria-pressed',focus<0 && count===(i+1)*2));
    for (let i=0;i<count;i++) {
      if (focus>=0 && focus!==i) continue;
      const node=el(deck,'section');
      const head=el(node,'div','','row');
      const select=el(head,'select');
      select.setAttribute('aria-label',t('面板指标 ','Panel metric ')+(i+1));
      for (const s of data.series) {
        const opt=el(select,'option',data.t.labels[s.id]||s.id);
        opt.value=s.id;
      }
      select.value=ids[i];
      select.onchange=()=>{ids[i]=select.value;render();deck.querySelectorAll('select')[focus<0?i:0].focus();};
      const value=el(head,'b');
      value.style.color=palette[i];
      action(head,focus<0?'⤢':'⤡',()=>{focus=focus<0?i:-1;render();}).setAttribute('aria-label',focus<0?t('放大','Expand'):t('还原','Restore'));
      const area=el(node,'div','','canvas');
      const chart=lib.createChart(area,{
        autoSize:true,layout:{background:{color:'#15171b'},textColor:'#9da6b5',fontSize:11,attributionLogo:false},
        grid:{vertLines:{color:'#21252b'},horzLines:{color:'#272b31'}},
        rightPriceScale:{borderVisible:false,minimumWidth:58},timeScale:{timeVisible:true,secondsVisible:false,borderVisible:false,fixLeftEdge:true,fixRightEdge:true},
        crosshair:{mode:lib.CrosshairMode.Normal,horzLine:{visible:false,labelVisible:false}},
        handleScroll:{vertTouchDrag:false},localization:{timeFormatter:ts=>clock((ts-start)/step)}
      });
      const s=data.series.find(s=>s.id===ids[i]);
      const series=chart.addSeries(lib.AreaSeries,{lineColor:palette[i],topColor:palette[i]+'48',bottomColor:palette[i]+'02',lineWidth:2,priceLineVisible:false,lastValueVisible:false});
      series.setData(s.values.map((value,j)=>({time:start+j*step,value})));
      const read=j=>{value.textContent=Number(s.values[j].toFixed(2))+' '+s.unit;};
      read(last);
      const panel={node,chart,series,s,read};
      panels.push(panel);
      chart.timeScale().subscribeVisibleLogicalRangeChange(r=>updateRange(r,panel));
      chart.subscribeCrosshairMove(e=>sync(()=>{
        const j=e.time==null?last:(e.time-start)/step;
        if (!Number.isInteger(j)||j<0||j>last) return;
        for (const p of panels) {
          p.read(j);
          if (p===panel) continue;
          if (e.time==null) p.chart.clearCrosshairPosition();
          else p.chart.setCrosshairPosition(p.s.values[j],e.time,p.series);
        }
      }));
    }
    updateRange(desired);
  }
  render();
}
