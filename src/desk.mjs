// Browser L0–L2 implementation from siren-observer/observability-gitops d89b121.
import './siren-verify.js';
import {robustZ} from './signal-correlation.mjs';

const origin='https://grafana.service.re8ch.com';
let selection, comparison, detach, popup;
export function disposeDesk(){detach?.();detach=null;}
export function resetDesk(){selection=comparison=null;popup?.close();popup=null;}

export function aligned(a,b){
  const right=new Map(b);
  const pairs=a.filter(([t])=>right.has(t)).map(([t,x])=>[t,x,right.get(t)]);
  if(pairs.length<2)return pairs;
  const steps=pairs.slice(1).map(([t],i)=>t-pairs[i][0]).sort((x,y)=>x-y);
  const step=steps[Math.floor(steps.length/2)];
  let start=0,best=[];
  for(let i=1;i<=pairs.length;i++){
    if(i===pairs.length||pairs[i][0]-pairs[i-1][0]!==step){
      if(i-start>=best.length)best=pairs.slice(start,i);
      start=i;
    }
  }
  return best;

}

export function desk(root,local,{add,fmt,pin,user,charts}){
  root.className='desk';
  const left=add(root,'aside'), main=add(root,'section'), right=add(root,'aside');
  const title=add(left,'h3','关注列表'), list=add(left,'div','','watch');
  const actions=add(main,'div','','row'), headline=add(main,'h2'), quote=add(main,'div','','quote');
  const plot=add(main,'div','','canvas'), note=add(main,'p','','muted');
  const library=add(main,'section','','library');
  const button=(box,label,run)=>{const el=add(box,'button',label);el.onclick=run;return el;};
  const select=(box,label)=>{const el=add(box,'select');el.setAttribute('aria-label',label);return el;};
  const compare=select(actions,'对照信号'), average=select(actions,'移动均线');
  for(const n of [0,5,20,60])average.add(new Option(n?'MA '+n:'均线关闭',n));
  let rows=local,chart;
  button(actions,'适应窗口',()=>chart?.timeScale().fitContent());
  function show(){
    const s=rows.find(x=>x.id===selection)||rows[0];
    if(!s)return;
    selection=s.id;
    compare.replaceChildren(new Option('对照信号',''));
    for(const r of rows)if(r!==s)compare.add(new Option(r.label,r.id));
    const other=rows.find(x=>x.id===comparison&&x!==s);
    compare.value=other?.id||'';
    list.replaceChildren();
    title.textContent='信号列表 · '+rows.length;
    for(const r of rows){
      const row=add(list,'div','','ticker');
      if(rows===local)pin(row,r);
      const b=button(row,r.label,()=>{selection=r.id;show();});
      b.title=r.labels||r.label;b.setAttribute('aria-pressed',String(s===r));
      add(row,'span',fmt(r.values.at(-1)[1]));
    }
    if(chart){charts.splice(charts.indexOf(chart),1);chart.remove();}
    const lib=window.LightweightCharts;
    chart=lib.createChart(plot,{autoSize:true,layout:{background:{color:'#101722'},textColor:'#a9b8ce'},
      grid:{vertLines:{color:'#1a2636'},horzLines:{color:'#1a2636'}},timeScale:{timeVisible:true}});
    charts.push(chart);
    const line=(pairs,color,width=2)=>{
      const series=chart.addSeries(lib.LineSeries,{color,lineWidth:width,priceLineVisible:false,
        priceFormat:{type:'custom',formatter:fmt,minMove:1e-8}});
      series.setData(pairs.map(([time,value])=>({time,value})));
      return series;
    };
    const normalize=v=>{const z=robustZ(v.map(x=>x[1]));return v.map(([t],i)=>[t,z[i]]);};
    const data=other?normalize(s.values):s.values;
    const base=line(data,'#49dac1');
    const second=other&&line(normalize(other.values),'#ffb469');
    const n=Number(average.value);
    if(n&&data.length>=n)line(data.slice(n-1).map(([t],i)=>[t,data.slice(i,i+n).reduce((a,b)=>a+b[1],0)/n]),'#96a2ff',1);
    headline.textContent=s.label;
    const latest=()=>quote.textContent='最新原值  '+fmt(s.values.at(-1)[1])+'   ·   '+new Date(s.values.at(-1)[0]*1000).toISOString();
    latest();
    chart.subscribeCrosshairMove(e=>{
      if(!e.time)return latest();
      quote.textContent=new Date(e.time*1000).toISOString()+'   '+fmt(e.seriesData.get(base)?.value)+(second?' / '+fmt(e.seriesData.get(second)?.value):'');
    });
    note.textContent=(other?'青色主信号 · 橙色 '+other.label+' · 各自稳健 Z 分数':'原始数值 · '+(s.labels||s.label))+' · 手动刷新保留研究窗口';
    chart.timeScale().fitContent();
    right.replaceChildren();
    add(right,'h3','证据分析');
    const vals=s.values.map(x=>x[1]).sort((a,b)=>a-b);
    for(const [k,v] of [['样本量',vals.length],['中位数',vals[Math.ceil(vals.length/2)-1]],['P95',vals[Math.ceil(vals.length*.95)-1]],['最大值',vals.at(-1)]]){
      const row=add(right,'div','','stat');add(row,'span',k);add(row,'b',fmt(v));
    }
    const pairs=aligned(s.values,other?.values||s.values);
    add(right,'p','最长连续共同窗口 '+pairs.length+' 点 · 主信号排除 '+(s.values.length-pairs.length)+' 点','muted');
    if(pairs.length>=48){
      const xs=pairs.map(x=>x[1]);
      const cp=window.sirenVerify.changeBatch([{name:s.label,t:pairs.map(x=>x[0]),x:xs}])[0];
      if(cp){
        add(right,'h4','候选变化点');
        add(right,'p',new Date(cp.at*1000).toISOString()+' · Δ '+fmt(cp.change)+' · q '+fmt(cp.q));
        add(right,'p',cp.label+' · '+(cp.blocked_reason||'待验证'));
      }
      if(other && new Set(xs).size>1 && new Set(pairs.map(x=>x[2])).size>1){
        const ys=pairs.map(x=>x[2]);
        const ev=window.sirenVerify.verifyBatch([xs,ys],[s.label,other.label])[0];
        add(right,'h4',ev.label);
        add(right,'p','r '+ev.r+' · q '+ev.q+' · 滞后 '+ev.lag+' 步 · 有效样本 '+ev.n_eff);
        add(right,'p',ev.blocked_reason||'缺少方向与干预证据');
      }
    }else add(right,'p','连续共同样本不足 48 个，暂不评级。');
    add(right,'p','仅评估当前窗口。关联不能证明因果。','muted');
    add(right,'h4','竞争性假设');
    for(const prompt of ['支持证据与时间','替代解释与反证','下一步验证']){
      const box=add(right,'textarea');box.placeholder=prompt;box.setAttribute('aria-label',prompt);
      box.value=notes.get(s.id+prompt)||'';box.oninput=()=>notes.set(s.id+prompt,box.value);
    }
    add(right,'small','笔记仅在本次研究视图保留，刷新即清空。');
  }
  const notes=new Map();
  compare.onchange=()=>{comparison=compare.value;show();};
  average.onchange=show;
  if(rows.length)show();else note.textContent='没有可显示的信号，请调整筛选或连接 Grafana。';
  add(library,'h3','本地事件回放');
  const file=add(library,'input');file.type='file';file.accept='.json';file.setAttribute('aria-label','载入 Siren 序列');
  const info=add(library,'p','读取本地 Siren JSON，不上传。切换视图可返回在线信号。');
  file.onchange=async()=>{
    const f=file.files[0];if(!f)return;
    try{
      if(f.size>4e6)throw Error();
      const data=JSON.parse(await f.text()).series;
      if(!Array.isArray(data)||!data.length||data.length>100)throw Error();
      const replay=data.map(({metric,values},i)=>{
        if(typeof metric!=='string'||!Array.isArray(values)||!values.length||values.length>10000||
          !values.every(([t,v],j)=>Number.isSafeInteger(t)&&t>0&&t<1e10&&Number.isFinite(v)&&(!j||t>values[j-1][0])))throw Error();
        return {id:'local'+i,label:metric,values};
      });
      if(!file.isConnected)return;
      rows=replay;selection=comparison=null;notes.clear();show();
      info.textContent='正在回放 '+f.name+' · 本地数据';
      document.getElementById('status').textContent='本地历史回放 · 不随在线时间范围更新';
    }catch{info.textContent='无法读取。请检查 series、metric 及升序的 [秒时间戳, 数值]。';}
  };
  add(library,'h3','Grafana 数据目录');
  if(!user){add(library,'p','登录后可连接同一账号的 Grafana 会话。');return;}
  const state=add(library,'p','仅在当前会话读取。切换组织后请重新连接。');
  const controls=add(library,'div','','row');
  const detail=add(library,'div','','row');
  let org,seq=0,timer,source;

  function send(args){
    clearTimeout(timer);
    const request=++seq;
    source=args.discovery;
    state.textContent='正在读取 Grafana…';
    popup.postMessage({type:'siren.live.v1',email:user.email,request,org,hours:6,...args},origin);
    timer=setTimeout(()=>{state.textContent='请求超时，请检查授权窗口并重新连接。';},30000);
  }
  button(library,'连接 Grafana',()=>{
    popup=window.open(origin+'/grafana/public/siren/index.html','sirenDiscovery');
    state.textContent=popup?'在新窗口确认 Grafana 登录。':'请允许本站打开 Grafana 窗口。';
  });
  const listener=e=>{
    if(!popup||e.origin!==origin||e.source!==popup)return;
    const d=e.data;
    if(d==='siren.ready.v1'){org=null;send({});return;}
    if(d?.type==='siren.live.error'){clearTimeout(timer);state.textContent='请检查账号、组织和数据源权限。';return;}
    if(d?.type!=='siren.live.v1'||d.request!==seq||(org&&org!==d.org))return;
    clearTimeout(timer);
    if(d.boards){
      org=d.org;controls.replaceChildren();
      const boards=select(controls,'仪表盘');
      for(const b of d.boards)boards.add(new Option(b.title,b.uid));
      button(controls,'读取面板',()=>send({uid:boards.value}));
      const ds=select(controls,'指标库');
      for(const id of ['ds-prometheus','re8ch-analytics','re8ch-costs'])ds.add(new Option(id,id));
      button(controls,'发现指标',()=>send({discovery:ds.value}));
      state.textContent=d.boards.length+' 张授权仪表盘 · 查询最近 6 小时';
      return;
    }
    if(d.metrics&&!d.series){
      detail.replaceChildren();
      const search=add(detail,'input');search.placeholder='搜索原始指标';
      const metrics=select(detail,'指标名称');
      const populate=()=>metrics.replaceChildren(...d.metrics.filter(x=>x.includes(search.value)).slice(0,200).map(x=>new Option(x,x)));
      search.oninput=populate;populate();
      const dsName=source;
      const aggregate=select(detail,'聚合');
      for(const fn of ['count','avg','max','min'])aggregate.add(new Option(fn,fn));
      button(detail,'绘制指标',()=>{if(metrics.value)send({discovery:dsName,aggregate:aggregate.value,metric:metrics.value,uid:'metric'});});
      state.textContent=d.metrics.length+' 个指标 · 最多显示前 200 个匹配项';return;
    }
    if(!d.series)return;
    if(!d.metrics){
      detail.replaceChildren();
      if(d.nextOffset)button(detail,'下一批查询',()=>send({uid:d.uid,offset:d.nextOffset}));
      const link=add(detail,'a','在 Grafana 调整变量 ↗');
      link.href=origin+'/grafana/d/'+encodeURIComponent(d.uid);link.target='_blank';link.rel='noopener';
    }
    state.textContent=d.series.length+' 条序列 · 失败 '+d.failed.length+' · 跳过 '+(d.skipped?.map(x=>x.reason).join(', ')||'无')+' · 空结果 '+(d.empty?.length??'未知');
    if(!d.series.length)return;
    document.getElementById('status').textContent='Grafana · 最近 6 小时 · 手动刷新';
    info.textContent='可载入本地 Siren JSON。';
    rows=d.series.map((s,i)=>({...s,id:d.uid+':'+i,label:s.title+' · '+s.labels}));
    selection=comparison=null;show();
  };
  window.addEventListener('message',listener);
  detach=()=>{clearTimeout(timer);window.removeEventListener('message',listener);};
}
