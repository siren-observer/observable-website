"use strict";
// Views around the single-metric chart: overview, heat map, screener, multi-chart, calendar, definitions.
{
const $=i=>document.getElementById(i);let Z;            // Z = everything app.js shares
const NAV={over:'大盘',chart:'单指标',heat:'热力图',screen:'筛选器',multi:'多图同屏',cal:'事件日历',def:'定义'},MAIN=2;
// ---- metric definitions: category, direction, can it be summed, how it is computed
const DEF={
api_rps:['流量','中性','可相加','API server 每秒请求数'],api_p99:['延迟','高为坏','不可相加','请求时延直方图的 99 分位，不含长连接 WATCH'],
cpu:['资源','中性','可相加','容器级 CPU 用量；不含 Pod 汇总行，避免重复计数'],mem:['资源','中性','可相加','容器工作集内存，即不能随时回收的部分'],
net_rx:['流量','中性','可相加','Pod 主网卡每秒流入'],net_tx:['流量','中性','可相加','Pod 主网卡每秒流出'],disk_w:['资源','中性','可相加','容器每秒写入文件系统的字节数'],
logs:['流量','中性','可相加','日志库每秒写入行数'],restarts:['可用性','高为坏','可相加','20 分钟内全集群容器重启次数'],netpol:['流量','中性','可相加','网络策略日志里的事件数'],
alerts:['可用性','高为坏','可相加','正在响的告警条数，不含提示级和心跳'],ready:['可用性','低为坏','不可相加','节点就绪条件，1 为就绪'],node_cpu:['饱和度','高为坏','不可相加','节点非空闲 CPU 占比'],
pod_restarts:['可用性','高为坏','可相加','这个 Pod 一小时内的重启次数'],pressure:['饱和度','高为坏','不可相加','Siren 综合多项偏离算出的压力，超过 1 告警，超过 2 严重']};
const BASE={namespace:['cpu'],node:['node_cpu'],workload:['cpu'],pod:['pod_restarts'],exporter:['pressure']};
const X={kind:'namespace',m:'cpu',view:'heat',size:'m',color:'c24',group:'state',zoom:null,off:new Set(),fs:[],preset:'',cols:'概览',sort:['m',-1],i:0,play:null,q:''};
let DAY=24;
// ---- fields: every value a filter, column, tile size or tile colour can use
const at=(a,i)=>{for(let k=i;k>i-3&&k>=0;k--)if(a[k]!=null)return a[k];return null};
const ser=o=>o.series[X.m]||null, tOf=i=>Z.D0+i*Z.D.step;
const chg=n=>(o,i)=>{const a=ser(o);if(!a)return null;const v=at(a,i),p=at(a,i-n);return v==null||!p?null:(v-p)/Math.abs(p)*100};
const win=(a,i,n)=>a.slice(Math.max(0,i-n),i).filter(v=>v!=null);
const z=(a,i)=>{const b=win(a,i,DAY),v=at(a,i);if(v==null||b.length<12)return null;const c=Z.med(b),d=1.4826*Z.med(b.map(x=>Math.abs(x-c)));return d>Math.abs(c)*1e-3?(v-c)/d:null};
let EV={};const evOf=(o,t)=>EV[o.id+t]||[];
const count=(o,t,i,n)=>{const b=tOf(i),a=b-n*Z.D.step;return evOf(o,t).filter(e=>e.t>a&&e.t<=b).length};
const sum24=(o,i)=>o.series.pod_restarts?Math.round(win(o.series.pod_restarts,i+1,DAY).reduce((a,b)=>a+b,0)):null;
const up=(o,i)=>{if(!o.series.ready)return null;const w=o.series.ready.slice(0,i+1).filter(v=>v!=null);return w.length?w.reduce((a,b)=>a+b,0)/w.length*100:null};
const CHECKS=[['指标偏离','任一指标超出前 24 小时中位数 3 倍稳健离散度',(o,i)=>Object.keys(o.series).some(m=>m!=='ready'&&Math.abs(z(o.series[m],i))>3)],
['反复重启','24 小时重启超过 20 次',(o,i)=>o.series.pod_restarts?sum24(o,i)>20:null],
['就绪不稳','窗口内就绪率低于 99%',(o,i)=>o.series.ready?up(o,i)<99:null],
['占用过高','节点 CPU 超过 85%，或 Siren 压力超过 1',(o,i)=>{const s=o.series;return s.node_cpu?at(s.node_cpu,i)>85:s.pressure?at(s.pressure,i)>1:null}],
['停止上报','主要指标最近 3 小时没有数据；工作负载和 Pod 只收录前 30 名，不做这项检查',(o,i)=>['workload','pod'].includes(o.kind)?null:at(Object.values(o.series)[0],i)==null]];
const memo=new Map(),checks=(o,i)=>{const k=o.id+i;if(!memo.has(k)){if(memo.size>4000)memo.clear();memo.set(k,CHECKS.map(c=>c[2](o,i)))}return memo.get(k)};
const bad=(o,i)=>checks(o,i).filter(v=>v===true).length;
const state=(o,i)=>Math.min(2,bad(o,i)), ST=['正常','留意','多项异常'];
const F={m:{t:'当前值',s:'seq',g:(o,i)=>{const a=ser(o);return a?at(a,i):null}},
c1:{t:'1 小时变化',u:'%',s:'div',g:chg(1),d:'与 1 小时前相比'},c6:{t:'6 小时变化',u:'%',s:'div',g:chg(6),d:'与 6 小时前相比'},c24:{t:'24 小时变化',u:'%',s:'div',g:chg(24),d:'与前一天同一时刻相比'},c3d:{t:'3 天变化',u:'%',s:'div',g:chg(72),d:'与 3 天前同一时刻相比'},
z:{t:'偏离度',s:'z',g:(o,i)=>{const a=ser(o);return a?z(a,i):null},d:'（当前值 − 前 24 小时中位数）÷ 稳健离散度。绝对值超过 3 才算异常'},
rel:{t:'相对平时',u:'倍',s:'seq',g:(o,i)=>{const a=ser(o);if(!a)return null;const v=at(a,i),b=[];for(let k=i-DAY;k>=0;k-=DAY)if(a[k]!=null)b.push(a[k]);const c=b.length>1?Z.med(b):null;return v==null||!c?null:v/c},d:'当前值 ÷ 前几天同一时刻的中位数，去掉一天内的规律'},
pos:{t:'区间位置',u:'%',s:'seq',g:(o,i)=>{const a=ser(o);if(!a)return null;const w=a.slice(0,i+1).filter(v=>v!=null),v=at(a,i),l=Math.min(...w),h=Math.max(...w);return v==null||h<=l?null:(v-l)/(h-l)*100},d:'当前值处在窗口最低到最高之间的位置'},
vol:{t:'波动率',u:'%',s:'seq',g:(o,i)=>{const a=ser(o);if(!a)return null;const w=win(a,i+1,DAY);if(w.length<12)return null;const c=Z.med(w);return c?1.4826*Z.med(w.map(x=>Math.abs(x-c)))/Math.abs(c)*100:null},d:'最近 24 小时稳健离散度 ÷ 中位数'},
bad:{t:'异常项数',s:'seq',g:bad,d:'下面 5 项检查里没有通过的项数'},
rs:{t:'24 小时重启',s:'seq',k:['pod'],g:sum24,d:'最近 24 小时容器重启次数合计'},sh:{t:'变点数',s:'seq',k:['node','namespace'],g:(o,i)=>count(o,'shift',i,1e4),d:'窗口内通过检验的持续性台阶变化'},
up:{t:'就绪率',u:'%',s:'seq',k:['node'],g:up,d:'窗口内处于就绪的时间占比'},nd:{t:'就绪翻转',s:'seq',k:['node'],g:(o,i)=>count(o,'node',i,1e4),d:'就绪状态变化次数'},
gone:{t:'停止上报',s:'seq',k:['namespace','node','exporter'],g:(o,i)=>checks(o,i)[4]?1:0,d:'1 表示主要指标最近 3 小时没有数据'}};
const ok=k=>!F[k].k||F[k].k.includes(X.kind), flds=()=>Object.keys(F).filter(ok);
const ft=k=>k==='m'?Z.mn(X.m):F[k]?F[k].t:Z.mn(k), fu=k=>k==='m'?Z.un(X.m):F[k]?.u||'';
const get=(o,k,i=X.i)=>F[k]?F[k].g(o,i):o.series[k]?at(o.series[k],i):null;
const z1=v=>v.toFixed(1).replace(/^-0\.0$/,'0.0');
const fmt=(k,v)=>v==null?'—':(F[k]?.s==='div'?Z.sgn(v):k==='z'?z1(v):Z.f(v)+(F[k]?.u||''));
const PRE=[['突然偏离','namespace','cpu',[['z','abs',3]],'z'],['反复重启','pod','pod_restarts',[['rs','>',20]],'rs'],['不稳定节点','node','node_cpu',[['up','<',99]],'up'],['高耗工作负载','workload','cpu',[['m','top',10]],'m'],['24 小时涨得最多','namespace','cpu',[['c24','top',10]],'c24'],['繁忙的节点','node','node_cpu',[['m','>',70]],'m'],['压力最高的端点','exporter','pressure',[['m','top',5]],'m'],['已停止上报','namespace','cpu',[['gone','>',0]],'m']];
const OPS={'>':'大于','<':'小于','in':'介于','abs':'绝对值大于','top':'最高的 N 个'};
const pool=k=>Z.RL.filter(o=>o.kind===k&&Object.keys(o.series).length);
function run(){let r=pool(X.kind);const q=X.q.replace('#','').trim();if(q)r=r.filter(o=>(o.name+(o.parent||'')).includes(q));
 for(const[k,op,a,b]of X.fs){if(a===''||a==null)continue;const g=o=>get(o,k);if(op==='top')r=r.filter(o=>g(o)!=null).sort((x,y)=>g(y)-g(x)).slice(0,+a);else r=r.filter(o=>{const v=g(o);return v!=null&&(op==='>'?v>+a:op==='<'?v<+a:op==='abs'?Math.abs(v)>+a:v>=+a&&v<=(b===''||b==null?1e99:+b))})}return r}
const tally=p=>{const s={...X};Object.assign(X,{kind:p[1],m:p[2],fs:p[3],q:''});const n=run().length;Object.assign(X,s);return n};
// ---- colour
const DIV=['#0b6fd0','#164f8c','#1d3553','#3b2a30','#6e232b','#a01c25','#d81f2a'],SEQ=['#263244','#24466d','#225a96','#2169b8','#2b7cd8'];
let bins;
function scale(k,rows){const s=F[k]?.s||'seq';if(s!=='seq'){const b=s==='z'?[-5,-3,-1,1,3,5]:[-50,-20,-5,5,20,50];return{b,c:DIV,l:['≤ '+b[0],...b.slice(1,3).map((v,i)=>b[i]+' ~ '+v),b[2]+' ~ '+b[3],...b.slice(4).map((v,i)=>b[i+3]+' ~ '+v),'≥ '+b[5]]}}
 const v=[...new Set(rows.map(o=>get(o,k)).filter(x=>x!=null))].sort((a,b)=>a-b),pct=['node_cpu'].includes(k==='m'?X.m:k)||k==='pos';let b=pct?[20,40,60,80]:v.length<6?v.slice(1):[.2,.4,.6,.8].map(q=>v[Math.floor(q*(v.length-1))]);b=[...new Set(b)].slice(0,4);
 return{b,c:SEQ.slice(0,b.length+1),l:['< '+Z.f(b[0]),...b.slice(1).map((x,i)=>Z.f(b[i])+' ~ '+Z.f(x)),'≥ '+Z.f(b.at(-1))]}}
const bin=(sc,v)=>v==null?-1:sc.b.filter(x=>v>=x).length;
// ---- squarified treemap
function squar(items,x,y,w,h){const out=[],S=items.reduce((a,b)=>a+b.v,0);if(!S||w<=0||h<=0)return out;let l=items.slice().sort((a,b)=>b.v-a.v).map(i=>({...i,a:i.v/S*w*h}));
 while(l.length){const s=Math.min(w,h);let row=[],best=1e9,sum=0;while(l.length){const n=l[0],t=sum+n.a,mx=Math.max(...row.map(r=>r.a),n.a),mn=Math.min(...row.map(r=>r.a),n.a),q=Math.max(s*s*mx/(t*t),t*t/(s*s*mn));if(q>best)break;best=q;row.push(l.shift());sum=t}
  const d=sum/s;let p=0;for(const r of row){const e=r.a/d;out.push(w>=h?{...r,x,y:y+p,w:d,h:e}:{...r,x:x+p,y,w:e,h:d});p+=e}if(w>=h){x+=d;w-=d}else{y+=d;h-=d}}return out}
const gk=o=>X.group==='state'?state(o,X.i):X.group==='parent'?o.parent:0, gt=k=>X.group==='state'?ST[k]:X.group==='parent'?(k==='undefined'?'未知空间':Z.nm(k)):'';
function tree(box,rows,small){const W=box.clientWidth,H=box.clientHeight,sc=bins=scale(X.color,rows);let miss=0;
 let it=rows.map(o=>({o,v:X.size==='mono'?1:Math.max(0,get(o,X.size)||0)})).filter(i=>i.v>0||(miss++,0)).filter(i=>small||!X.off.has(bin(sc,get(i.o,X.color))));
 const G={};for(const i of it)(G[small?0:gk(i.o)]||=[]).push(i);let ks=Object.keys(G);if(X.zoom!=null&&!small){if(G[X.zoom])ks=[X.zoom];else X.zoom=null}
 const grouped=!small&&X.group!=='none';let h='';
 for(const g of squar(ks.map(k=>({k,v:G[k].reduce((a,b)=>a+b.v,0)})),0,0,W,H)){const top=grouped&&g.h>34&&g.w>40?20:0;if(top)h+=`<button class="g" data-zoom="${g.k}" style="left:${g.x}px;top:${g.y}px;width:${g.w-2}px;height:19px">${Z.esc(gt(g.k))} · ${G[g.k].length}${X.zoom!=null?' · 返回全部':' ›'}</button>`;
  for(const t of squar(G[g.k],g.x,g.y+top,g.w-(grouped?2:0),g.h-top-(grouped?2:0))){const v=get(t.o,X.color),b=bin(sc,v),big=t.w>72&&t.h>42;h+=`<button class="t ${t.o.id===Z.S.o?'on':''}" data-sel="${t.o.id}" aria-label="${Z.nm(t.o.id)} ${ft(X.color)} ${fmt(X.color,v)}" style="left:${t.x}px;top:${t.y}px;width:${Math.max(1,t.w-1)}px;height:${Math.max(1,t.h-1)}px;background:${b<0?'#241017':sc.c[b]};font-size:${Math.max(12,Math.min(24,Math.sqrt(t.w*t.h)/8))}px">${big?`<b>${Z.nm(t.o.id,1)}</b>${fmt(X.color,v)}`:''}</button>`}}
 box.innerHTML=h||'<p class="mut">没有可以显示的对象，请放宽条件或换一个面积指标。</p>';return miss}
// ---- tooltip shared by tiles and matrix
const tip=document.createElement('div');tip.id='tip';tip.hidden=true;document.body.append(tip);
function showTip(e,o,i){tip.innerHTML=`<b>${Z.nm(o.id)}</b> <span class="mut">${ST[state(o,i)]} · ${Z.tm(tOf(i),1)}</span>${[...new Set(['m',X.size==='mono'?'m':X.size,X.color,'c24','z','bad'])].map(k=>`<div class="mh"><span class="mut">${ft(k)}</span><span>${fmt(k,get(o,k,i))} ${k==='m'||!F[k]?Z.esc(k==='m'?fu(k):Z.un(k)):''}</span></div>`).join('')}`;tip.hidden=false;const w=tip.offsetWidth,h=tip.offsetHeight;tip.style.left=Math.min(innerWidth-w-8,e.clientX+14)+'px';tip.style.top=(e.clientY+h+20>innerHeight?e.clientY-h-10:e.clientY+16)+'px'}
// ---- explore: one filtered set, four ways to look at it
const opt=(l,v)=>l.map(([k,t])=>`<option value="${k}" ${k===v?'selected':''}>${t}</option>`).join('');
const VM={table:'表格',mini:'小图',heat:'热力图',matrix:'时间矩阵'};
const COLS={概览:['m','c24','z','bad','rs','up'],变化:['m','c1','c6','c24','c3d'],波动:['m','z','vol','rel','pos'],可靠性:['bad','rs','up','nd','sh','gone']};
let R=[];
function explore(){const V=$('v'),fo=[...flds().map(k=>[k,ft(k)]),...BASE[X.kind].filter(m=>m!==X.m).map(m=>[m,Z.mn(m)])];
 V.innerHTML=`<div class="bar">${Object.entries(Z.K).filter(k=>k[0]!=='cluster').map(([k,t])=>`<button data-xk="${k}" aria-pressed="${k===X.kind}">${t} ${pool(k).length}</button>`).join('')}<label>指标<select id="xm">${opt(BASE[X.kind].map(m=>[m,Z.mn(m)]),X.m)}</select></label><span class="sep"></span>${Object.entries(VM).map(([k,t])=>`<button data-xv="${k}" aria-pressed="${k===X.view}">${t}</button>`).join('')}</div>
 <div class="bar"><span class="mut">常用</span>${PRE.map((p,i)=>i>3&&!X.more&&X.preset!==p[0]?'':`<button data-pre="${i}" aria-pressed="${X.preset===p[0]}">${p[0]} ${tally(p)}</button>`).join('')}<button data-pmore aria-expanded="${!!X.more}">${X.more?'收起':'更多'}</button>${saved().map((s,i)=>`<button data-sv="${i}" aria-pressed="${X.preset==='*'+s.n}">${Z.esc(s.n)}</button>`).join('')}</div>
 <div class="bar">${X.fs.map((x,i)=>`<span class="flt"><select data-ff="${i}" aria-label="字段">${opt(fo,x[0])}</select><select data-fo="${i}" aria-label="条件">${opt(Object.entries(OPS),x[1])}</select><input type="number" data-fa="${i}" value="${Z.esc(x[2])}" aria-label="数值">${x[1]==='in'?`<input type="number" data-fb="${i}" value="${Z.esc(x[3])}" aria-label="上限">`:''}<button data-fx="${i}" aria-label="移除条件">×</button></span>`).join('')}<button data-add>＋ 加条件</button><input id="xq" type="search" placeholder="对象编号" aria-label="对象编号" style="width:120px" value="${Z.esc(X.q)}">${X.fs.length||X.q?`<button data-clr>清空</button><input id="xn" placeholder="给这组条件起名" aria-label="名称" style="width:130px"><button data-save>保存</button>`:''}<span class="mut" id="xc"></span></div>
 <div class="bar" id="xb"></div><div id="xz" style="flex:1;display:flex;flex-direction:column"></div>
 <div class="bar"><button data-play aria-pressed="${!!X.play}">${X.play?'暂停':'▶ 回放'}</button><input type="range" id="xt" min="${DAY}" max="${Z.D.n-1}" value="${X.i}" style="flex:1;padding:0" aria-label="时间"><span id="xl" style="min-width:122px"></span><button data-now>回到最新</button></div>`;paint()}
function paint(){R=run();$('xc').textContent=R.length+' / '+pool(X.kind).length+' 个对象符合';$('xl').textContent=Z.tm(tOf(X.i),1);const b=$('xb'),z0=$('xz');
 const sizeO=[['mono','一样大'],['m',Z.mn(X.m)],...BASE[X.kind].filter(m=>m!==X.m).map(m=>[m,Z.mn(m)]),...['rs'].filter(ok).map(k=>[k,F[k].t])],colO=flds().map(k=>[k,ft(k)]);
 if(X.size!=='mono'&&!sizeO.some(s=>s[0]===X.size))X.size='m';if(!colO.some(s=>s[0]===X.color))X.color='c24';
 if(X.view==='heat'){const sc=scale(X.color,R);b.innerHTML=`<label>面积<select id="xs">${opt(sizeO,X.size)}</select></label><label>颜色<select id="xo">${opt(colO,X.color)}</select></label><label>分组<select id="xg">${opt([['state','按状态'],...(R.some(o=>o.parent)?[['parent','按所属空间']]:[]),['none','不分组']],X.group)}</select></label><span class="lgd" aria-label="图例，点一下可隐藏该档">${sc.l.map((l,i)=>`<button data-lg="${i}" class="${X.off.has(i)?'off':''}" style="background:${sc.c[i]}">${l}${i===sc.l.length-1?(fu(X.color)||''):''}</button>`).join('')}</span><span class="mut" id="xi"></span>`;
  if(!$('tm'))z0.innerHTML='<div id="tm"></div>';const miss=R.filter(o=>X.size!=='mono'&&!(get(o,X.size)>0)).length;$('xi').textContent=miss?miss+' 个对象没有面积数值，未画出':'';tree($('tm'),R)}
 if(X.view==='table'){const cs=COLS[X.cols].filter(ok);b.innerHTML='<span class="mut">列</span>'+Object.keys(COLS).map(k=>`<button data-cs="${k}" aria-pressed="${k===X.cols}">${k}</button>`).join('')+'<button data-csv>复制 CSV</button>';const[k,d]=X.sort,g=o=>k==='id'?o.id:k==='st'?state(o,X.i):get(o,k);R.sort((x,y)=>{const a=g(x),c=g(y);return a==null?1:c==null?-1:(a>c?1:a<c?-1:0)*d});X.cs=cs;
  const th=(k,t,l)=>`<th class="${l?'l':''}"><button data-xsrt="${k}">${t}${X.sort[0]===k?(d>0?' ↑':' ↓'):''}</button></th>`;
  z0.innerHTML=`<div class="scroll"><table><thead><tr>${th('id',Z.K[X.kind],1)}${th('st','状态',1)}${cs.map(k=>th(k,ft(k)+' '+(k==='m'?fu(k):F[k]?'':Z.un(k)))).join('')}<th class="l">7 天走势</th></tr></thead><tbody>${R.map(o=>`<tr data-go data-sel="${o.id}" class="${o.id===Z.S.o?'on':''}"><td class="l">${Z.nm(o.id,1)}</td><td class="l ${['mut','','warn','crit'][state(o,X.i)]}">${ST[state(o,X.i)]}</td>${cs.map(k=>{const v=get(o,k);return`<td class="${k==='z'&&Math.abs(v)>3||['bad','rs'].includes(k)&&v>(k==='rs'?20:0)?'warn':''}">${fmt(k,v)}</td>`}).join('')}<td class="l">${ser(o)?Z.spark(ser(o)):''}</td></tr>`).join('')}</tbody></table></div>`}
 if(X.view==='mini'){b.innerHTML='<span class="mut">鼠标移动时，所有小图同步显示同一时刻的数值。底部橙色短线是节点未就绪。</span>';const lst=R.filter(ser).sort((x,y)=>(get(y,X.sort[0]==='id'||X.sort[0]==='st'?'m':X.sort[0])??-1e99)-(get(x,X.sort[0]==='id'||X.sort[0]==='st'?'m':X.sort[0])??-1e99));
  z0.innerHTML=`<div class="minis">${lst.map(o=>mini(o)).join('')}</div>`}
 if(X.view==='matrix'){b.innerHTML=`<label>颜色<select id="xo">${opt(['z','c24','m'].map(k=>[k,ft(k)]),['z','c24','m'].includes(X.color)?X.color:(X.color='z'))}</select></label><span class="lgd">${scale(X.color,R).l.map((l,i)=>`<button disabled style="background:${scale(X.color,R).c[i]}">${l}</button>`).join('')}</span><span class="mut">一行一个对象，一列 1 小时。竖着看是同时发生的变化，横着看是持续多久。</span>`;z0.innerHTML='<canvas id="mx"></canvas>';matrix()}}
function mini(o){const a=ser(o),v=a.filter(x=>x!=null),lo=Math.min(...v),hi=Math.max(...v);let d='',u=1;a.forEach((x,i)=>{if(x==null){u=1;return}d+=(u?'M':'L')+(i/(Z.D.n-1)*300).toFixed(1)+' '+(66-(hi>lo?(x-lo)/(hi-lo):.5)*60).toFixed(1);u=0});
 const w=300/(Z.D.n-1),ev=(o.series.ready||[]).map((r,i)=>r===0?`<rect x="${(i*w).toFixed(1)}" y="72" width="${(w+.2).toFixed(2)}" height="3" fill="#ffb020"/>`:'').join('');
 return`<button data-sel="${o.id}" data-mini class="${o.id===Z.S.o?'on':''}"><span class="mh"><b>${Z.nm(o.id,1)}</b><span class="mv">${Z.f(at(a,X.i))} ${Z.esc(Z.un(X.m))}</span></span><span class="mh mut"><span>${Z.sgn(get(o,'c24'))}</span><span>偏离 ${fmt('z',get(o,'z'))}</span></span><svg viewBox="0 0 300 78" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="#3aa2ff" stroke-width="1.6" vector-effect="non-scaling-stroke"/>${ev}<line class="cx" y2="78" stroke="#d3aca6" vector-effect="non-scaling-stroke" x1="-9" x2="-9"/></svg></button>`}
let MX;function matrix(){const c=$('mx'),rows=R.filter(ser).sort((x,y)=>(get(y,'m')||0)-(get(x,'m')||0)),W=c.clientWidth,rh=15,L=rows.some(o=>!o.name.startsWith('#'))?190:82,H=rows.length*rh+22,r=devicePixelRatio||1;c.style.height=H+'px';c.width=W*r;c.height=H*r;const x=c.getContext('2d');x.scale(r,r);x.font='12px system-ui';const i0=DAY,n=Z.D.n-i0,cw=(W-L-10)/n,sc=scale(X.color,rows);
 rows.forEach((o,j)=>{x.fillStyle=o.id===Z.S.o?'#ffd21f':'#d3aca6';x.fillText(o.name.slice(0,26),8,j*rh+11);for(let k=0;k<n;k++){const b=bin(sc,get(o,X.color,i0+k));x.fillStyle=b<0?'#1a0a10':sc.c[b];x.fillRect(L+k*cw,j*rh,cw+.4,rh-1)}});
 x.fillStyle='#d3aca6';for(let k=0;k<n;k++){const t=tOf(i0+k),d=new Date(t*1000);if(d.getUTCHours()===0&&k<n-6)x.fillText((d.getUTCMonth()+1)+'-'+d.getUTCDate(),L+k*cw,H-6)}
 const k=(X.i-i0);x.fillStyle='#ffd21f';x.fillRect(L+k*cw,0,1.5,H-20);MX={rows,rh,L,cw,i0,n}}
const mxAt=e=>{const b=$('mx').getBoundingClientRect(),k=Math.floor((e.clientX-b.left-MX.L)/MX.cw),o=MX.rows[Math.floor((e.clientY-b.top)/MX.rh)];return o&&k>=0&&k<MX.n?[o,MX.i0+k]:null};
const saved=()=>{try{return JSON.parse(localStorage.getItem('siren.screens')||'[]')}catch{return[]}};
function sel(id){const o=Z.O[id];Z.S.o=id;Z.S.ev=null;Z.S.cmp=[];Z.S.mode='raw';Z.S.m=o.series[X.m]?X.m:Object.keys(o.series)[0];Z.side();badge(o);document.querySelectorAll('#v [data-sel]').forEach(b=>b.classList.toggle('on',b.dataset.sel===id));if(innerWidth<861)$('side').scrollIntoView()}
function badge(o){if(o.kind==='cluster')return;const c=checks(o,X.i);$('side').insertAdjacentHTML('afterbegin',`<div class="card"><div class="mh"><h2>${ST[state(o,X.i)]}</h2><button data-go="${o.id}|${Z.S.m}">打开图表 →</button></div><p class="mut">${c.filter(v=>v===true).length} / ${c.filter(v=>v!==null).length} 项检查异常 · ${Z.tm(tOf(X.i),1)}</p>${CHECKS.map((k,i)=>c[i]===null?'':`<div class="mh"><span>${k[0]}</span><span class="${c[i]?'warn':'mut'}">${c[i]?'异常':'通过'}</span></div>`).join('')}</div>`)}
// ---- overview
function over(){const S0={...X};Object.assign(X,{kind:'namespace',m:'cpu',size:'m',color:'c24',i:Z.D.n-1,off:new Set()});const all=pool('namespace'),ns=all.concat(pool('node')),i=X.i,by=(k,l,n=4)=>l.filter(o=>get(o,k)!=null).sort((a,b)=>Math.abs(get(b,k))-Math.abs(get(a,k))).slice(0,n);
 const cnt=[0,0,0];ns.forEach(o=>cnt[state(o,i)]++);const act=Z.D.events.filter(e=>e.type==='alert'&&!e.end&&e.sev!=='info'),crit=act.filter(e=>e.sev==='critical').length;
 const lead=(t,k,l,p,h)=>`<section style="grid-column:span 3"><h2>${t}<button data-pre="${p}">全部 ›</button></h2><table><tr><th class="l">${Z.K[X.kind]}</th><th>${h}</th><th>${ft(k)}</th></tr>${l.map(o=>`<tr data-go="${o.id}|${X.m}"><td class="l">${Z.nm(o.id,1)}</td><td>${Z.f(get(o,'m'))}</td><td>${fmt(k,get(o,k))}</td></tr>`).join('')}</table></section>`;
 const C=Z.O.cluster.series,last=Z.D.events.filter(e=>e.sev!=='info').slice(-5).reverse();
 const now=Z.D.now,top=lead('偏离最大','z',by('z',all.filter(o=>get(o,'m')>.05)),0,'CPU 核')+lead('24 小时变化最大','c24',by('c24',all.filter(o=>get(o,'m')>.05)),4,'CPU 核');Object.assign(X,{kind:'pod',m:'pod_restarts'});const again=lead('重启最多','rs',by('rs',pool('pod')),1,'最近 1 小时');Object.assign(X,{kind:'namespace',m:'cpu'});
 $('v').innerHTML=`<div class="big">${crit} 种严重告警在响，${ns.length} 个命名空间和节点里有 ${cnt[1]+cnt[2]} 个有异常${now?`。过去 24 小时容器重启 ${Z.f(now.restarts)} 次，${now.targets} 个采集目标里有 ${now.down} 个离线`:''}。</div><div class="sig">${(X.all?Object.keys(C):['cpu','mem','api_rps','api_p99','restarts','alerts']).map(m=>{const s=Z.st('cluster',m);return`<button data-go="cluster|${m}"><span class="mut">${Z.mn(m)}</span><b>${Z.f(s.last)} <small class="mut" style="font-size:13px;font-weight:400">${Z.esc(Z.un(m))}</small></b><span class="${Math.abs(s.z)>3?'warn':'mut'}">${Z.sgn(s.d)} · 偏离 ${s.z==null?'—':z1(s.z)}</span>${Z.spark(C[m])}</button>`}).join('')}</div><div class="bar"><button data-smore>${X.all?'只看 6 个重点指标':'看全部 '+Object.keys(C).length+' 个指标'}</button></div>
 <div class="ov"><section style="grid-column:span 8"><h2>命名空间：面积是 CPU，颜色是 24 小时变化<button data-nav="heat">打开热力图 ›</button></h2><div id="om" style="position:relative;height:300px"></div></section>
 <section style="grid-column:span 4"><h2>最新事件<button data-nav="cal">事件日历 ›</button></h2>${Z.evList(last)}</section>
 ${top}${again}
 <section style="grid-column:span 3"><h2>在响规则<button data-tabgo="rules">全部 ›</button></h2><table><tr><th class="l">规则</th><th>在响</th></tr>${Object.entries(act.reduce((a,e)=>(a[e.title]=(a[e.title]||0)+(e.n||1),a),{})).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,n])=>`<tr data-go data-rule="${k}"><td class="l" style="white-space:normal;overflow-wrap:anywhere">${k.replace(/^Re8ch/,'')}</td><td>${n}</td></tr>`).join('')}</table></section></div>`;
 $('om').id='tm';$('tm').style.cssText='height:300px;margin:0;min-height:0';tree($('tm'),all,true);const i0=X.i;Object.assign(X,S0);X.oi=i0}
// ---- multi chart
const ML={golden:'四类信号',object:'一个对象的全部指标',peers:'同一指标的前 9 个对象'};const Q={t:'golden',o:null,c:[]};
function multi(){for(const c of Q.c)c.ch.remove();Q.c=[];const o=Q.o&&Z.O[Q.o]?Q.o:Z.S.o,k=Z.O[o].kind,pm=k==='cluster'?'cpu':Z.S.m,pk=k==='cluster'?'namespace':k;
 const P=Q.t==='golden'?['api_rps','api_p99','alerts','restarts','cpu','mem'].map(m=>['cluster',m]):Q.t==='object'?Object.keys(Z.O[o].series).slice(0,12).map(m=>[o,m]):pool(pk).filter(x=>x.series[pm]).sort((a,b)=>Z.st(b.id,pm).last-Z.st(a.id,pm).last).slice(0,9).map(x=>[x.id,pm]);
 const cols=P.length<2?1:P.length<5?2:3;$('v').innerHTML=`<div class="bar">${Object.entries(ML).map(([k,t])=>`<button data-ml="${k}" aria-pressed="${k===Q.t}">${t}</button>`).join('')}<span class="mut">${Q.t==='golden'?'流量、延迟、可用性与资源':Z.nm(o)+(Q.t==='peers'&&k==='cluster'?'，按命名空间':'')} · 缩放、平移和十字线在所有图上同步</span></div><div class="mult" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${P.map((p,i)=>`<div><div class="bar"><button data-go="${p.join('|')}" style="border:0;background:none;padding:0">${Z.nm(p[0])} · ${Z.mn(p[1])}</button><span class="mut gap" id="ml${i}"></span></div><div class="pl" id="mp${i}"></div></div>`).join('')}</div>`;
 const L=window.LightweightCharts;let busy=false;P.forEach((p,i)=>{const a=Z.O[p[0]].series[p[1]],ch=L.createChart($('mp'+i),{autoSize:true,layout:{background:{color:'#12060b'},textColor:'#d3aca6',fontSize:12,attributionLogo:i===0},grid:{vertLines:{color:'#2a1118'},horzLines:{color:'#2a1118'}},crosshair:{mode:0},rightPriceScale:{borderColor:'#3d1a23',minimumWidth:62},timeScale:{timeVisible:true,borderColor:'#3d1a23',minBarSpacing:.3},localization:{locale:'zh-CN',timeFormatter:t=>Z.tm(t,1)}});
  const s=ch.addSeries(L.LineSeries,{color:'#3aa2ff',lineWidth:2,lineType:p[1]==='ready'?1:0,priceLineVisible:false,priceFormat:{type:'custom',formatter:Z.f,minMove:1e-9}});s.setData(a.map((v,j)=>v==null?{time:tOf(j)}:{time:tOf(j),value:v}));const lab=j=>$('ml'+i).textContent=Z.f(at(a,j))+' '+Z.un(p[1]);lab(Z.D.n-1);Q.c.push({ch,s,a,lab});ch.timeScale().setVisibleLogicalRange({from:0,to:Z.D.n+1})});
 for(const c of Q.c){c.ch.timeScale().subscribeVisibleLogicalRangeChange(r=>{if(busy||!r)return;busy=true;for(const d of Q.c)if(d!==c)d.ch.timeScale().setVisibleLogicalRange(r);busy=false});c.ch.subscribeCrosshairMove(e=>{if(busy)return;busy=true;const j=e.time?(e.time-Z.D0)/Z.D.step:Z.D.n-1;for(const d of Q.c){d.lab(j);if(d!==c){const v=at(d.a,j);if(e.time&&v!=null)d.ch.setCrosshairPosition(v,e.time,d.s);else d.ch.clearCrosshairPosition()}}busy=false})}}
// ---- calendar
const Y={t:'alert',h:null};
function cal(){const E=Z.D.events.filter(e=>e.type===Y.t&&e.sev!=='info'&&!e.open0),N={},h0=Math.floor(Z.D0/86400),days=[];for(let d=h0;d<=Math.floor(tOf(Z.D.n-1)/86400);d++)days.push(d);for(const e of E){const k=Math.floor(e.t/3600);(N[k]||=[]).push(e)}const mx=Math.max(1,...Object.values(N).map(l=>l.length));
 const lst=Y.h?N[Y.h]||[]:[];$('v').innerHTML=`<div class="bar">${Object.entries(Z.T).map(([k,t])=>`<button data-ct="${k}" aria-pressed="${k===Y.t}">${t} ${Z.D.events.filter(e=>e.type===k&&e.sev!=='info'&&!e.open0).length}</button>`).join('')}<span class="mut">每格是 1 小时内新开始的事件数，不含提示级。点一格看明细。</span></div><div class="scroll" style="flex:none;padding:0 12px"><table class="cal"><tr><th>UTC</th>${Array.from({length:24},(_,h)=>`<th>${h}</th>`).join('')}<th>合计</th></tr>${days.map(d=>{let s=0;const c=Array.from({length:24},(_,h)=>{const k=d*24+h,out=k*3600<Z.D0-3599||k*3600>tOf(Z.D.n-1),n=(N[k]||[]).length;s+=n;return out?'<td></td>':`<td><button data-ch="${k}" aria-pressed="${Y.h===k}" aria-label="${Z.tm(k*3600)} ${n} 个" style="background:color-mix(in oklab,#241017,#2b7cd8 ${Math.round(Math.sqrt(n/mx)*100)}%);color:#fff">${n||''}</button></td>`}).join('');return`<tr><th>${Z.tm(d*86400).slice(0,5)}</th>${c}<td>${s}</td></tr>`}).join('')}</table></div><div style="padding:8px 14px 30px;max-width:900px"><h3>${Y.h?Z.tm(Y.h*3600,1)+' 起 1 小时：'+lst.length+' 个'+' '+Z.T[Y.t]:'还没有选时间格'}</h3>${Y.h?Z.evList(lst):`<p class="mut">最集中的时段：${Object.entries(N).sort((a,b)=>b[1].length-a[1].length).slice(0,3).map(([k,l])=>Z.tm(k*3600)+'（'+l.length+' 个）').join('，')||'无'}。</p>`}</div>`}
// ---- definitions
function def(){const kinds=m=>Object.keys(Z.K).filter(k=>pool(k).some(o=>o.series[m])).map(k=>Z.K[k]).join('、'),tb=(h,r)=>`<div class="scroll"><table><thead><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr></thead><tbody>${r.map(l=>`<tr>${l.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 $('v').innerHTML=`<div class="defs"><h2>指标</h2><p class="mut">类别决定它回答什么问题；方向决定升高算好事还是坏事；能否相加决定它能不能做热力图面积。</p>${tb(['指标','类别','方向','能否相加','单位','适用对象','含义'],Object.entries(DEF).map(([m,d])=>[Z.mn(m),d[0],d[1],d[2],Z.esc(Z.un(m)),kinds(m),d[3]]))}
 <h2>派生字段</h2><p class="mut">筛选条件、表格列和热力图颜色共用这一套字段。</p>${tb(['字段','适用对象','算法'],Object.values(F).filter(x=>x.d).map(x=>[x.t,x.k?x.k.map(k=>Z.K[k]).join('、'):'全部',x.d]))}
 <h2>状态</h2><p class="mut">按下面 5 项检查的异常数：0 项正常，1 项留意，2 项以上为多项异常。不适用的检查不计入。</p>${tb(['检查','判定'],CHECKS.map(c=>[c[0],c[1]]))}
 <h2>对象与事件</h2>${tb(['类型','定义'],[['全集群','所有对象的合计或整体分位数'],['节点','一台机器'],['命名空间','一组工作负载的归属单位'],['工作负载','同一个部署的全部 Pod；每个时刻只收录 CPU 前 30 的'],['Pod','每个时刻只收录一小时重启次数前 30 的'],['采集端点','Siren 计算压力的节点端点'],['告警','同一规则连续在响的一段，按整点取样；中断不到两个整点算同一段'],['就绪','节点就绪状态翻转'],['变点','通过显著性、持续性和前后复现检验的台阶变化']])}
</div>`}
// ---- routing: old links keep working
const LEGACY={corr:'multi',relay:'cal',desk:'chart'};
const route=()=>{const v=new URLSearchParams(location.search).get('view');return Object.keys(NAV).find(k=>k===v)||(Object.hasOwn(LEGACY,v)?LEGACY[v]:'over')};
let cur='',reading=null;
function frame(v,push){cur=v;if(v!=='multi'&&Q.c.length){for(const c of Q.c)c.ch.remove();Q.c=[]}if(!['heat','screen'].includes(v))stop();tip.hidden=true;const tab=([k,t])=>`<button data-nav="${k}" aria-selected="${k===v}">${t}</button>`,all=Object.entries(NAV),rest=all.slice(MAIN);$('views').innerHTML=all.slice(0,MAIN).map(tab).join('')+`<details><summary class="${rest.some(([k])=>k===v)?'on':''}">${rest.find(([k])=>k===v)?.[1]||'更多'}</summary><div>${rest.map(tab).join('')}${window.OWN?'':`<a href="${$('home').dataset.boards}">我的看板</a>`}</div></details>`;
 if(push&&route()!==v){const u=new URL(location.href);u.search='?view='+v;u.hash='';history.pushState(null,'',u)}}
const layout=v=>{document.body.dataset.view=$('app').dataset.view=v==='heat'||v==='screen'?'explore':v};
// every view needs the week of data first
async function wait(v,push,fresh){frame(v,push);layout('def');$('asof').textContent='';$('v').innerHTML='<div class="wait" role="status"><canvas></canvas><p>正在读取最近 7 天的数据，大约需要 10 到 30 秒…</p></div>';LEGEND.badge($('v').querySelector('canvas'));
 try{if(fresh||!reading)reading=Z.load();await reading;ready()}catch(e){reading=null;if(cur===v&&!Z.D)$('v').innerHTML='<div class="wait" role="alert"><canvas></canvas><p>实时接口现在读不到，所以这个视图没有数据可画。</p><p><button data-reload>重试</button> '+(window.OWN?'<button data-logout>退出</button>':'<a href="/zh-CN/">回到直播</a>')+'</p></div>',LEGEND.badge($('v').querySelector('canvas'));return}
 if(cur===v)show(v,false)}
function ready(){memo.clear();EV={};for(const e of Z.D.events)(EV[e.obj+e.type]||=[]).push(e);DAY=Math.round(86400/Z.D.step);X.i=Z.D.n-1;const mine=Z.D.mode==='private';
 Z.snap=`${mine?'已登录，显示真名':'匿名，名称是每月更换的哈希'} · 截至 ${Z.tm(Z.D0+(Z.D.n-1)*Z.D.step,1)}${Z.D.failed.length?' · '+Z.D.failed.length+' 项没有读到':''} <button data-reload>刷新</button> ${mine?'<button data-logout>退出</button>':`<a href="/auth/login?view=${cur}">登录看真名</a> <a href="/connect/">看我自己的集群</a>`}`}
function show(v,push=true){if(!Z.D)return wait(v,push);const was=cur,seen=$('app').dataset.view;frame(v,push);layout(v);$('asof').innerHTML=Z.snap||'';
 if(v==='chart'){$('v').innerHTML='';if(seen!=='chart')Z.all();return}$('v').scrollTop=0;
 if(v==='heat'||v==='screen'){if(v==='heat')X.view='heat';else if(X.view==='heat'&&was!=='heat'||was==='heat')X.view='table';explore();const o=Z.O[Z.S.o];if(o.kind!==X.kind){const r=R.slice().sort((a,b)=>(get(b,'m')||0)-(get(a,'m')||0))[0];if(r)sel(r.id)}else sel(o.id)}
 if(v==='over')over();if(v==='multi')multi();if(v==='cal')cal();if(v==='def')def()}
function stop(){clearInterval(X.play);X.play=null}
function preset(p){Object.assign(X,{kind:p[1],m:p[2],fs:p[3].map(x=>x.slice()),preset:p[0],q:'',zoom:null,off:new Set(),sort:[p[4],F[p[4]].k&&p[4]==='up'?1:-1],i:Z.D.n-1,group:'state'})}
document.addEventListener('click',e=>{if(!Z)return;const b=e.target.closest('[data-nav],[data-xk],[data-xv],[data-pre],[data-sv],[data-add],[data-fx],[data-clr],[data-save],[data-play],[data-now],[data-lg],[data-zoom],[data-cs],[data-csv],[data-xsrt],[data-sel],[data-ml],[data-ct],[data-ch],[data-tabgo],[data-pmore],[data-smore],[data-reload],[data-logout]');if(!b)return;const d=Z.attrs(b);
 if(d.nav)show(d.nav);else if('reload'in d){Z.D=null;wait(cur,false,true)}else if('logout'in d)window.OWN?window.OWN.leave():fetch('/auth/logout',{method:'POST'}).then(()=>location.reload());
 else if('pmore'in d){X.more=!X.more;explore()}else if('smore'in d){X.all=!X.all;over()}else if(d.tabgo){show('chart');document.querySelector(`[data-tab=${d.tabgo}]`).click()}
 else if(d.pre){preset(PRE[d.pre]);if(cur==='over')show('screen');else explore()}
 else if(d.sv){const s=saved()[d.sv];Object.assign(X,s.x,{preset:'*'+s.n,off:new Set(),zoom:null});explore()}
 else if(d.xk){Object.assign(X,{kind:d.xk,m:BASE[d.xk][0],size:'m',fs:[],preset:'',zoom:null,off:new Set(),sort:['m',-1],group:'state'});explore()}
 else if(d.xv){X.view=d.xv;explore()}else if('add'in d){X.fs.push(['z','abs','']);X.preset='';explore()}else if(d.fx){X.fs.splice(d.fx,1);X.preset='';explore()}else if('clr'in d){X.fs=[];X.q='';X.preset='';explore()}
 else if('save'in d){const n=Z.plain($('xn').value).trim();if(!n){$('xn').focus();return}const s=saved().filter(x=>x.n!==n);s.push({n,x:{kind:X.kind,m:X.m,fs:X.fs,q:X.q,sort:X.sort}});try{localStorage.setItem('siren.screens',JSON.stringify(s))}catch{}X.preset='*'+n;explore()}
 else if('play'in d){if(X.play)stop();else{if(X.i>=Z.D.n-1)X.i=DAY;X.play=setInterval(()=>{X.i=Math.min(Z.D.n-1,X.i+1);$('xt').value=X.i;paint();if(X.i>=Z.D.n-1){stop();explore()}},350)}const p=document.querySelector('[data-play]');p.textContent=X.play?'暂停':'▶ 回放';p.setAttribute('aria-pressed',!!X.play)}
 else if('now'in d){stop();X.i=Z.D.n-1;explore()}
 else if(d.lg){const i=+d.lg;X.off.has(i)?X.off.delete(i):X.off.add(i);paint()}else if(d.zoom!=null){X.zoom=X.zoom==null?d.zoom:null;paint()}
 else if(d.cs){X.cols=d.cs;paint()}else if(d.xsrt){X.sort=X.sort[0]===d.xsrt?[d.xsrt,-X.sort[1]]:[d.xsrt,-1];paint()}
 else if('csv'in d){const s=[[Z.K[X.kind],'状态',...X.cs.map(ft)].join(','),...R.map(o=>[Z.nm(o.id,1),ST[state(o,X.i)],...X.cs.map(k=>get(o,k)??'')].join(','))].join('\n');navigator.clipboard.writeText(s).then(()=>b.textContent='已复制 '+R.length+' 行',()=>b.textContent='浏览器不允许复制')}
 else if(d.sel){if(cur==='over')Z.go(d.sel,'cpu');else sel(d.sel)}
 else if(d.ml){Q.t=d.ml;multi()}else if(d.ct){Y.t=d.ct;Y.h=null;cal()}else if(d.ch){Y.h=+d.ch;cal()}},true);
document.addEventListener('dblclick',e=>{const b=e.target.closest('#v [data-sel]');if(b)Z.go(Z.plain(b.dataset.sel),Z.S.m)});
document.addEventListener('change',e=>{if(!Z)return;const t={id:e.target.id,value:Z.plain(e.target.value)},d=Z.attrs(e.target);if(t.id==='xm'){X.m=t.value;X.preset='';explore()}else if(t.id==='xs'){X.size=t.value;paint()}else if(t.id==='xo'){X.color=t.value;X.off.clear();paint()}else if(t.id==='xg'){X.group=t.value;X.zoom=null;paint()}else if(d.ff){X.fs[d.ff][0]=t.value;X.preset='';explore()}else if(d.fo){X.fs[d.fo][1]=Object.keys(OPS).find(k=>k===e.target.value);X.preset='';explore()}});
document.addEventListener('input',e=>{if(!Z)return;const t={id:e.target.id,value:Z.plain(e.target.value)},d=Z.attrs(e.target);if(d.fa){X.fs[d.fa][2]=t.value;paint()}else if(d.fb){X.fs[d.fb][3]=t.value;paint()}else if(t.id==='xq'){X.q=t.value;paint()}else if(t.id==='xt'){X.i=+t.value;paint()}});
document.addEventListener('mousemove',e=>{if(!Z||e.target.closest===undefined)return;const t=e.target.closest('#tm [data-sel]'),m=e.target.closest('.minis svg');if(t)return showTip(e,Z.O[Z.plain(t.dataset.sel)],cur==='over'?Z.D.n-1:X.i);if(e.target.id==='mx'){const h=mxAt(e);if(h)return showTip(e,...h)}tip.hidden=true;
 if(m){const b=m.getBoundingClientRect(),i=Math.max(0,Math.min(Z.D.n-1,Math.round((e.clientX-b.left)/b.width*(Z.D.n-1))));$('xl').textContent=Z.tm(tOf(i),1);for(const q of document.querySelectorAll('.minis>button')){q.querySelector('.cx').setAttribute('x1',i/(Z.D.n-1)*300);q.querySelector('.cx').setAttribute('x2',i/(Z.D.n-1)*300);q.querySelector('.mv').textContent=Z.f(at(Z.O[q.dataset.sel].series[X.m],i))+' '+Z.un(X.m)}}});
document.addEventListener('click',e=>{if(e.target.id==='mx'){const h=mxAt(e);if(h){X.i=h[1];$('xt').value=X.i;sel(h[0].id);paint()}}});
addEventListener('popstate',()=>{const v=route();if(v!==cur)show(v,false)});
let rt;addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(()=>{if(!Z.D)return;if(cur==='over')over();if(cur==='heat'||cur==='screen')paint()},120)});
window.SV={show:v=>{if(cur!==v)show(v)},boot(){Z=window.SIREN;show(route(),false)}};
}
