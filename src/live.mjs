import {stream} from './stream.mjs';
import {orbit} from './orbit.mjs';
import {desk,disposeDesk,resetDesk} from './desk.mjs';
import {mountMonster} from './monster.mjs';
import {correlate,robustZ} from './signal-correlation.mjs';
import {fetchView,toSamples,facts,modeLine} from './siren-data.mjs';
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
const origin='https://grafana.service.re8ch.com';
let popup=null,org=null,uid='',waiting=false,timeout;
const key=()=>popup?['srn',user?.id,org,uid].join(':'):['srn',user?.id||'anon',source()].join(':');
let gridKey,feeds=[],following=true;
function follow(value){
  following=value;
  $('follow').textContent=value?'Ⅱ 暂停跟随':'▶ 回到最新';
  feeds.forEach(f=>f.follow(value));
}
$('follow').onclick=()=>follow(!following);
follow(true);
function destroy(){
  gridKey=null;feeds=[];
  disposeDesk();
  eye?.destroy();eye=null;charts.forEach(c=>c.remove());charts=[];
  $('view').replaceChildren();$('view').className='';
}
function nav(){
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
    grid:{vertLines:{color:'#202b39'},horzLines:{color:'#202b39'}},timeScale:{timeVisible:true,secondsVisible:true,rightOffset:4}});
  charts.push(chart);
  items.forEach((s,i)=>{
    const line=chart.addSeries(lib.LineSeries,{color:i?'#f8ac62':'#65dfca',lineWidth:2,priceLineVisible:false,
      priceFormat:{type:'custom',formatter:fmt,minMove:0.000001}});
    if(items.length===1&&view()==='charts'){
      feeds.push(stream(chart,line,parent,s,fmt,following,()=>follow(false)));
      return;
    }
    line.setData(s.values.map(([time,value])=>({time,value})));
  });
  if(view()!=='charts')chart.timeScale().fitContent();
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
  $('follow').hidden=mode!=='charts';
  const key=JSON.stringify([source(),uid,$('hours').value,rows.map(r=>[r.id,r.label,pins.includes(r.id)])]);
  if(mode==='charts'&&gridKey===key&&feeds.length===rows.length&&rows.length){
    feeds.forEach((feed,i)=>feed.update(rows[i]));
    return;
  }
  if(mode==='monster'&&eye){eye.update(rows);return;}
  destroy();
  if(mode==='desk'){
    $('count').textContent=all.length+' 条信号 · UTC';
    return desk(root,all,{add,fmt,pin,user,charts});
  }
  if(mode==='relay')return relay(root);
  if(!rows.length)return add(root,'p','没有可用数值。可调整筛选或换一个数据源。');
  if(mode==='monster'){const globe=orbit(root),iris=mountMonster(root,{locale:'zh-CN'});
    eye={update(data){globe.update(data);iris.update(data);},destroy(){globe.destroy();iris.destroy();}};
    eye.update(rows);return;}
  if(mode==='corr')return corr(root,rows);
  if(mode==='heat')add(root,'p','最近 48 个采样 · 按各指标自身的中位数和 MAD 标准化，蓝色偏低，橙色偏高。','muted');
  else {root.className='grid';gridKey=key;}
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
  if(popup)return readBoard();
  $('disconnect').hidden=true;$('native').hidden=false;
  $('native').href=origin+'/grafana/dashboards';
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
    if(id===request){samples=[];doc=null;alerts=null;draw();}
    if(id===request){
      $('refresh').disabled=false;
      status('Siren 实时接口不可用。点击「连接 UserHub 与 Grafana」直接读取当前组织的看板。');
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
  if(changed){stop();resetDesk();}
  user=next;
  $('logout').hidden=!user;
  return changed;
}
function purge(){
  clearTimeout(timeout);waiting=false;request++;doc=null;samples=[];alerts=null;destroy();
  $('options').hidden=$('native').hidden=true;$('refresh').disabled=true;
}
function stop(){
  purge();popup?.close();popup=null;org=null;uid='';pins=[];
  $('board').replaceChildren();$('board').hidden=true;$('source').hidden=false;
  $('disconnect').hidden=true;
  $('hours').querySelector('[value="7d"]').disabled=false;
  $('connect').textContent='连接 Grafana';
}

async function checkedSession(){
  const u=await session();
  if(!u?.id||!u.email||(user&&user.id!==u.id))throw Error('session');
  return u;
}
function signedOut(){
  stop();resetDesk();user=null;$('logout').hidden=true;
  status('请重新登录 UserHub。');
}
function signedIn(u){
  user=u;
  $('logout').hidden=false;
}
async function readBoard(){
  if(!user||waiting||!popup)return;
  if(popup.closed){stop();status('连接窗口已关闭，请重新连接。');return;}
  waiting=true;
  const id=++request;
  try {await checkedSession();}catch{return signedOut();}
  if(id!==request||!popup)return;
  status(uid?'正在读取当前组织的指标…':'正在发现授权看板…');
  popup.postMessage({type:'siren.live.v1',uid,org,email:user.email,request:id,hours:parseInt($('hours').value,10)},origin);
  timeout=setTimeout(()=>{waiting=false;request++;$('refresh').disabled=false;status('读取超时，页面上的数据可能已过期。请刷新或重新连接。');},40000);
}
function selectBoard(){
  purge();uid=$('board').value;
  try{pins=JSON.parse(localStorage.getItem(key())||'[]');if(!Array.isArray(pins))pins=[];}catch{pins=[];}
  $('filter').value='';
  const hours=parseInt($('hours').value,10);
  if(!/^[-_a-zA-Z0-9]{1,80}$/.test(uid)||![1,6,12,24].includes(hours)||!Number.isSafeInteger(org))return stop();
  const target=new URL('/grafana/d/'+encodeURIComponent(uid)+'/_',origin);
  target.search=new URLSearchParams({orgId:String(org),from:'now-'+hours+'h',to:'now'});
  $('native').href=target.href;
  $('native').hidden=false;
  load();
}
let attemptedSSO=false;
window.addEventListener('message',async e=>{
  if(!popup||e.source!==popup||e.origin!==origin)return;
  const d=e.data;
  if(d==='siren.ready.v1'){
    const source=popup;
    try{
      const u=await checkedSession();
      if(source!==popup)return;
      signedIn(u);
      waiting=false;clearTimeout(timeout);load();
    }catch{if(source===popup)signedOut();}
    return;
  }
  if(!user)return;
  if(d?.type==='siren.live.error'){
    if(d.reason==='access'&&!attemptedSSO&&!org){
      attemptedSSO=true;
      clearTimeout(timeout);waiting=false;
      status('正在通过 RE8CH User Hub 恢复 Grafana 会话…');
      const sso=new URL('/grafana/login/generic_oauth',origin);
      // Grafana adds its configured /grafana subpath after generic OAuth.
      sso.searchParams.set('redirectTo','/public/siren/index.html?view=live-v1');
      timeout=setTimeout(()=>status('登录尚未返回。请检查授权窗口，或点击连接 Grafana 重试。'),90000);
      popup.location.replace(sso.href);
      return;
    }
    stop();
    status(d.reason==='profile'?'两个登录账号或组织不匹配，请核对后重新连接。':'请在授权窗口中登录 RE8CH，或检查 Grafana 看板读取权限。');
    return;
  }
  if(!waiting||d?.type!=='siren.live.v1'||d.request!==request||!Number.isSafeInteger(d.org))return;
  clearTimeout(timeout);waiting=false;
  if(!uid&&Array.isArray(d.boards)){
    org=d.org;
    const boards=d.boards.filter(b=>/^[-_a-zA-Z0-9]+$/.test(b.uid));
    if(!boards.length)return status('当前组织没有授权看板。');
    const selector=$('board');selector.replaceChildren();selector.hidden=false;
    for(const b of boards)selector.add(new Option((b.folder||'Grafana')+' / '+b.title,b.uid));
    selector.value=(boards.find(b=>b.uid===params().get('board'))||boards.find(b=>b.uid==='re8ch-kubernetes')||boards[0]).uid;
    $('source').hidden=true;$('connect').textContent='重新连接';
    selectBoard();return;
  }
  if(d.uid!==uid||org!==d.org||!Array.isArray(d.series)){stop();status('组织或看板已变更，请重新连接。');return;}
  const groups=new Map();
  for(const s of d.series){
    if(!groups.has(s.refId))groups.set(s.refId,[]);
    const group=groups.get(s.refId);
    group.push({...s,panel:s.id,id:JSON.stringify([s.id,s.refId,s.labels]),label:s.title+' · '+s.labels,index:group.length});
  }
  samples=[...groups.values()].flat().sort((a,b)=>a.index-b.index);
  doc={mode:'private'};
  alerts=d.alerts;
  $('refresh').disabled=false;
  const latest=Math.max(...samples.map(s=>s.values.at(-1)[0]));
  status('Grafana · 组织 '+org+' · '+$('board').length+' 份授权看板 · '+d.panels.length+' 个面板 · '+new Set(samples.map(s=>s.panel)).size+' 个面板有数值 · '+(samples.length?'最新样本 '+new Date(latest*1000).toLocaleTimeString():'没有样本')+(view()==='desk'?' · 手动刷新':' · 30 秒刷新')+(d.failed.length?' · 部分查询失败':''));
  draw();
});
function connect(){
  stop();attemptedSSO=false;$('disconnect').hidden=false;
  if($('hours').value==='7d')$('hours').value='24h';
  $('hours').querySelector('[value="7d"]').disabled=true;
  const target=new URL('/auth/login?view='+view(),location.href);
  target.searchParams.set('continue','bridge');
  popup=window.open(target.href,'_blank','popup,width=650,height=720');
  if(!popup){stop();status('浏览器阻止了登录窗口，请允许本站弹窗后重新连接。');return;}
  status('请在授权窗口完成 RE8CH 登录。连接后可最小化该窗口。');
}
$('connect').onclick=connect;
$('board').onchange=selectBoard;
$('disconnect').onclick=()=>{stop();load();};
window.addEventListener('pagehide',()=>{stop();resetDesk();});
$('logout').onclick=async()=>{
  stop();resetDesk();
  const r=await fetch('/auth/logout',{method:'POST'});
  if(r.ok){await identify();load();}else status('未能退出，请重试。');
};
$('source').onchange=()=>{const u=new URL(location.href);u.searchParams.set('source',$('source').value);history.pushState(null,'',u);load();};
$('hours').onchange=load;
$('refresh').onclick=load;
$('filter').oninput=draw;
$('limit').onchange=draw;
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&(!popup||uid)&&await identify())load();});
setInterval(()=>{if(!document.hidden && view()!=='desk' && (!popup||uid))load();},30000);
nav();
await identify();
load();
