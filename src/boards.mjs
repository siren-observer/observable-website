// The visitor's own Grafana boards, read through the signed-in bridge window.
import {stream} from './stream.mjs';
const $=id=>document.getElementById(id);
const add=(parent,tag,text='',cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=text;parent.append(el);return el;
};
const fmt=n=>Number.isFinite(n)?Number(n.toPrecision(4)).toLocaleString('en',{maximumSignificantDigits:4}):'—';
const params=()=>new URLSearchParams(location.search);
let user=null,charts=[],samples=[],pins=[],request=0;
const status=text=>$('status').textContent=text;
const origin='https://grafana.service.re8ch.com';
let popup=null,org=null,uid='',waiting=false,timeout;
const key=()=>['srn',user?.id,org,uid].join(':');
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
  charts.forEach(c=>c.remove());charts=[];
  $('view').replaceChildren();$('view').className='';
}
function pin(parent,s){
  const b=add(parent,'button',pins.includes(s.id)?'★':'☆','pin');
  b.title='置顶或取消置顶';b.onclick=()=>{
    pins=pins.includes(s.id)?pins.filter(x=>x!==s.id):[s.id,...pins].slice(0,50);
    try{localStorage.setItem(key(),JSON.stringify(pins));}catch{}
    draw();
  };
}
function plot(parent,s){
  const host=add(parent,'div','','plot'),lib=window.LightweightCharts;
  const chart=lib.createChart(host,{autoSize:true,layout:{background:{color:'#12060b'},textColor:'#d3aca6'},
    grid:{vertLines:{color:'#2a1118'},horzLines:{color:'#2a1118'}},timeScale:{timeVisible:true,secondsVisible:true,rightOffset:4}});
  charts.push(chart);
  const line=chart.addSeries(lib.LineSeries,{color:'#3aa2ff',lineWidth:2,priceLineVisible:false,
    priceFormat:{type:'custom',formatter:fmt,minMove:0.000001}});
  feeds.push(stream(chart,line,parent,s,fmt,following,()=>follow(false)));
}
function draw(){
  const root=$('view');
  $('options').hidden=!uid;
  if(!samples.length){destroy();return;}
  const q=$('filter').value.trim().toLowerCase();
  const all=samples.filter(s=>s.label.toLowerCase().includes(q)).sort((a,b)=>(pins.indexOf(a.id)+1||1e5)-(pins.indexOf(b.id)+1||1e5));
  const rows=all.slice(0,Number($('limit').value));
  $('count').textContent=rows.length+' / '+all.length+' · ★ 优先显示 · 时间轴 UTC';
  const key=JSON.stringify([uid,$('hours').value,rows.map(r=>[r.id,r.label,pins.includes(r.id)])]);
  if(gridKey===key&&feeds.length===rows.length&&rows.length){
    feeds.forEach((feed,i)=>feed.update(rows[i]));
    return;
  }
  destroy();
  if(!rows.length)return add(root,'p','没有符合筛选的指标。');
  root.className='grid';gridKey=key;
  for(const s of rows){
    const box=add(root,'article'),bar=add(box,'div','','bar');pin(bar,s);
    add(bar,'strong',s.title,'title').title=s.label;
    add(bar,'span',fmt(s.values.at(-1)[1])+' '+(s.unit||''),'num');
    add(box,'div',s.labels,'labels').title=s.labels;plot(box,s);
  }
}
function load(){if(popup)readBoard();}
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
  if(changed)stop();
  user=next;
  $('logout').hidden=!user;
  return changed;
}
function purge(){
  clearTimeout(timeout);waiting=false;request++;samples=[];destroy();
  $('options').hidden=$('native').hidden=true;$('refresh').disabled=true;
}
function stop(){
  purge();popup?.close();popup=null;org=null;uid='';pins=[];
  $('board').replaceChildren();$('board').hidden=true;
  $('disconnect').hidden=true;
  $('connect').textContent='连接 Grafana';
}

async function checkedSession(){
  const u=await session();
  if(!u?.id||!u.email||(user&&user.id!==u.id))throw Error('session');
  return u;
}
function signedOut(){
  stop();user=null;$('logout').hidden=true;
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
    $('connect').textContent='重新连接';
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
  $('refresh').disabled=false;
  const latest=Math.max(...samples.map(s=>s.values.at(-1)[0]));
  status('Grafana · 组织 '+org+' · '+$('board').length+' 份授权看板 · '+d.panels.length+' 个面板 · '+new Set(samples.map(s=>s.panel)).size+' 个面板有数值 · '+(samples.length?'最新样本 '+new Date(latest*1000).toLocaleTimeString():'没有样本')+' · 30 秒刷新'+(d.failed.length?' · 部分查询失败':''));
  draw();
});
function connect(){
  stop();attemptedSSO=false;$('disconnect').hidden=false;
  const target=new URL('/auth/login?view=boards',location.href);
  target.searchParams.set('continue','bridge');
  popup=window.open(target.href,'_blank','popup,width=650,height=720');
  if(!popup){stop();status('浏览器阻止了登录窗口，请允许本站弹窗后重新连接。');return;}
  status('请在授权窗口完成 RE8CH 登录。连接后可最小化该窗口。');
}
$('connect').onclick=connect;
$('board').onchange=selectBoard;
$('disconnect').onclick=()=>{stop();status('已断开。');};
window.addEventListener('pagehide',stop);
$('logout').onclick=async()=>{
  stop();
  const r=await fetch('/auth/logout',{method:'POST'});
  if(r.ok){await identify();status('已退出登录。');}else status('未能退出，请重试。');
};
$('hours').onchange=load;
$('refresh').onclick=load;
$('filter').oninput=draw;
$('limit').onchange=draw;
document.addEventListener('visibilitychange',async()=>{if(!document.hidden&&(!popup||uid))await identify();});
setInterval(()=>{if(!document.hidden && uid)load();},30000);
draw();
await identify();
