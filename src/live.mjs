import {desk,disposeDesk,resetDesk} from './desk.mjs';
import {mountMonster} from './monster.mjs';
import {correlate,robustZ} from './signal-correlation.mjs';
import {fetchView,toSamples,facts,modeLine} from './siren-data.mjs';
// Every view reads /api/siren/views/<source>. Signed in: real names. Anonymous:
// the same live data with hashed names. No Grafana popup, no second login.
const $=id=>document.getElementById(id);
const add=(parent,tag,text='',cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
};
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(4)).toLocaleString('en',{maximumSignificantDigits:4}):'—';
const links=[...document.querySelectorAll('nav a')];
const params=()=>new URLSearchParams(location.search);
const view=()=>params().get('view')||'charts';
const sources=['signals','nodes','workloads'];
const source=()=>sources.includes(params().get('source'))?params().get('source'):'signals';
let user=null,eye,charts=[],samples=[],alerts=null,pins=[],doc=null,request=0;
const status=text=>$('status').textContent=text;
const key=()=>['srn',user?.id||'anon',source()].join(':');
function destroy(){
  disposeDesk();
  eye?.destroy();eye=null;charts.forEach(c=>c.remove());charts=[];
  $('view').replaceChildren();$('view').className='';
}
function nav(){
  $('login').href='/auth/login?view='+view();
  $('source').value=source();
  for(const a of links){
    const u=new URL(a.href);
    a.toggleAttribute('aria-current',u.searchParams.get('view')===view());
  }
}
function go(next){history.pushState(null,'',next);nav();draw();}
for(const a of links) a.onclick=e=>{
  if(e.ctrlKey||e.metaKey||e.shiftKey)return;
  e.preventDefault();
  const next=new URL(a.href);next.searchParams.set('source',source());go(next);
};
window.onpopstate=()=>{nav();load();};
function pin(parent,s){
  const b=add(parent,'button',pins.includes(s.id)?'★':'☆','pin');
  b.title='置顶或取消置顶';b.onclick=()=>{
    pins=pins.includes(s.id)?pins.filter(x=>x!==s.id):[s.id,...pins].slice(0,50);
    try{localStorage.setItem(key(),JSON.stringify(pins));}catch{}
    draw();
  };
}
function plot(parent,items){
  const host=add(parent,'div','','plot'),lib=window.LightweightCharts;
  const chart=lib.createChart(host,{autoSize:true,layout:{background:{color:'#121923'},textColor:'#96a8be'},
    grid:{vertLines:{color:'#202b39'},horzLines:{color:'#202b39'}},timeScale:{timeVisible:true,secondsVisible:false}});
  charts.push(chart);
  items.forEach((s,i)=>{
    const line=chart.addSeries(lib.LineSeries,{color:i?'#f8ac62':'#65dfca',lineWidth:2,priceLineVisible:false,
      priceFormat:{type:'custom',formatter:fmt,minMove:0.000001}});
    line.setData(s.values.map(([time,value])=>({time,value})));
  });
  chart.timeScale().fitContent();
}
function relay(root){
  add(root,'h2','当前告警');
  add(root,'p','读取 Siren 告警存储里此刻在响的规则。这里不发送通知，也不代表收件人已收到。','muted');
  if(!alerts?.length)return add(root,'p',alerts?'当前没有活动告警':'告警状态暂不可用。');
  for(const a of alerts){
    const row=add(root,'div','','row');add(row,'strong',a.name,'title');add(row,'span',a.state);add(row,'time',new Date(a.since).toLocaleString());
  }
}
function corr(root,rows){
  const valid=rows.filter(s=>s.values.length>=12 && new Set(s.values.map(x=>x[1])).size>1);
  const maps=valid.map(s=>new Map(s.values));
  const times=valid[0]?.values.map(x=>x[0]).filter(t=>maps.every(m=>m.has(t)))||[];
  const step=times.at(-1)-times.at(-2);
  let i=times.length-1;
  while(i>0&&times[i]-times[i-1]===step)i--;
  const ts=times.slice(i);
  if(valid.length<2||ts.length<12)return add(root,'p','至少需要两条有变化的指标，并有 12 个连续、对齐的采样点。请调整筛选或时间范围。');
  const result=correlate({series:valid.map((s,k)=>({...s,values:ts.map(t=>maps[k].get(t))})),points:ts.length,stepSeconds:step,start:new Date(ts[0]*1000).toISOString()});
  add(root,'p','共同样本 '+ts.length+' · 去周期后稳健标准化 · Pearson r · 取 ±2 步内绝对值最大的相关系数。正滞后表示右侧指标较晚。相关不代表因果。','muted');
  const grid=add(root,'div','','grid');
  for(const p of result.pairs.slice(0,6)){
    const box=add(grid,'article');
    add(box,'strong','r '+p.r+'  /  '+(p.lag*step)+' s','num');
    for(const k of [p.a,p.b])add(box,'div',valid[k].label,'labels').title=valid[k].label;
    plot(box,[p.a,p.b].map(k=>({values:ts.map((t,n)=>[t,result.series[k].z[n]])})));
  }
}
function draw(){
  const root=$('view'),mode=view();
  if(!samples.length&&!doc&&mode!=='desk'){destroy();return;}
  const q=$('filter').value.trim().toLowerCase();
  const all=samples.filter(s=>s.label.toLowerCase().includes(q)).sort((a,b)=>(pins.indexOf(a.id)+1||1e5)-(pins.indexOf(b.id)+1||1e5));
  const rows=all.slice(0,Number($('limit').value));
  $('options').hidden=mode==='relay';
  $('count').textContent=rows.length+' / '+all.length+' · ★ 优先显示 · 时间轴 UTC';
  if(mode==='monster'&&eye){eye.update(rows);return;}
  destroy();
  if(mode==='desk'){
    $('count').textContent=all.length+' 条信号 · UTC';
    return desk(root,all,{add,fmt,pin,user,charts});
  }
  if(mode==='relay')return relay(root);
  if(!rows.length)return add(root,'p','没有可用数值。可调整筛选或换一个数据源。');
  if(mode==='monster'){eye=mountMonster(root,{locale:'zh-CN'});eye.update(rows);return;}
  if(mode==='corr')return corr(root,rows);
  if(mode==='heat')add(root,'p','最近 48 个采样 · 按各指标自身的中位数和 MAD 标准化，蓝色偏低，橙色偏高。','muted');
  else root.className='grid';
  for(const s of rows){
    const box=add(root,mode==='heat'?'div':'article','',mode==='heat'?'row':'');
    const bar=mode==='heat'?box:add(box,'div','','bar');pin(bar,s);
    add(bar,'strong',s.title,'title').title=s.label;
    add(bar,'span',fmt(s.values.at(-1)[1])+' '+s.unit,'num');
    if(mode==='heat'){
      const strip=add(box,'div','','strip');
      const vs=s.values.slice(-48);
      robustZ(vs.map(x=>x[1])).forEach((z,i)=>{
        const cell=add(strip,'i');cell.style.background='hsl('+(z<0?205:26)+' 77% '+(17+Math.min(4,Math.abs(z))*11)+'%)';
        cell.title=s.label+' · '+new Date(vs[i][0]*1000).toISOString()+' · '+fmt(vs[i][1]);
      });
    }else{add(box,'div',s.labels,'labels').title=s.labels;plot(box,[s]);}
  }
}
async function load(){
  const id=++request;
  status('正在读取实时数据…');
  try{
    const [main,triage]=await Promise.all([fetchView(source(),$('hours').value,{}),fetchView('triage','24h').catch(()=>null)]);
    if(id!==request)return;
    doc=main;
    samples=toSamples(main,'zh-CN');
    const fired=triage?facts(triage,'zh-CN').alerts_firing||[]:null;
    alerts=fired&&fired.map(a=>({name:a.labels.alertname+' × '+a.value,state:a.labels.severity||'firing',since:triage.generatedAt}));
    try{pins=JSON.parse(localStorage.getItem(key())||'[]');if(!Array.isArray(pins))pins=[];}catch{pins=[];}
    const latest=samples.length?Math.max(...samples.map(s=>s.values.at(-1)[0])):0;
    status(modeLine(main,'zh-CN')+' · '+samples.length+' 条序列'+(latest?' · 最新样本 '+new Date(latest*1000).toLocaleTimeString():'')+(view()==='desk'?' · 手动刷新':' · 30 秒刷新')+(main.failed?.length?' · 部分查询失败':''));
    $('refresh').disabled=false;
    draw();
  }catch{
    if(id===request&&view()==='desk')draw();
    if(id===request){
      $('refresh').disabled=false;
      status(view()==='desk'?'实时接口暂不可用。可重试、连接 Grafana 或载入本地事件。':'实时数据暂不可用，稍后自动重试。');
    }
  }
}
async function session(){
  try{
    const r=await fetch('/auth/session',{cache:'no-store'});
    const u=r.ok?await r.json():null;
    return u?.id?u:null;
  }catch{return null;}
}
async function identify(){
  const next=await session();
  const changed=(next?.id||null)!==(user?.id||null);
  if(changed){request++;destroy();samples=[];doc=null;pins=[];resetDesk();}
  user=next;
  $('identity').textContent=user?user.name+' · 已登录，显示真实名称':'未登录 · 名称已哈希';
  $('login').hidden=!!user;$('logout').hidden=!user;
  return changed;
}
$('logout').onclick=async()=>{
  const r=await fetch('/auth/logout',{method:'POST'});
  if(r.ok){await identify();load();}else status('未能退出，请重试。');
};
$('source').onchange=()=>{const u=new URL(location.href);u.searchParams.set('source',$('source').value);history.pushState(null,'',u);load();};
$('hours').onchange=load;
$('refresh').onclick=load;
$('filter').oninput=draw;
$('limit').onchange=draw;
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&await identify())load();});
setInterval(()=>{if(!document.hidden && view()!=='desk')load();},30000);
nav();
await identify();
load();
