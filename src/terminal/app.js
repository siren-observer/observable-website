"use strict";
// Single-metric chart, event lanes, detail panel and tables. Shares its helpers with views.js and live.js.
{
const $=i=>document.getElementById(i), LWC=window.LightweightCharts;
// Values read back from the page (attributes, menus) are ids; markup characters never belong in them.
const plain=s=>String(s??'').replace(/[&<>"'`]/g,''),attrs=b=>Object.fromEntries(Object.entries(b.dataset).map(([k,v])=>[k,plain(v)]));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const M={api_rps:['控制面请求','次/秒'],api_p99:['控制面 p99 延迟','ms'],cpu:['容器 CPU','核'],mem:['工作集内存','GiB'],net_rx:['网络流入','MB/s'],net_tx:['网络流出','MB/s'],disk_w:['磁盘写入','MB/s'],logs:['日志写入','行/秒'],restarts:['容器重启','次/20 分钟'],netpol:['网络策略事件','次/秒'],alerts:['在响告警','条'],node_cpu:['节点 CPU 使用率','%'],ready:['节点就绪','（1 就绪，0 未就绪）'],pod_restarts:['Pod 重启','次/小时'],pressure:['Siren 压力','（1 为警告线）']};
const K={cluster:'全集群',node:'节点',namespace:'命名空间',workload:'工作负载',pod:'Pod',exporter:'采集端点'};
const T={alert:'告警',node:'就绪',shift:'变点'};
const SEV={critical:'严重',high:'高',warning:'警告',info:'提示'};
const LV=['L0 巧合候选','L1 稳健关联','L2 可复现关联'];
const WHY={low_n_eff:'有效样本太少',same_source:'同一份数据算出来的',not_significant:'校正后不显著',spike_driven:'只靠少数尖峰',shared_daily_cycle:'只是共享日周期',not_replicated:'前后两半没有各自复现',common_mode:'更像集群共同因素驱动',no_direction:'无法判定先后'};
const f=v=>v==null||!isFinite(v)?'—':Math.abs(v)>=1e4?Math.round(v).toLocaleString('en'):v===0?'0':Math.abs(v)<1e-5?v.toExponential(1):String(+v.toPrecision(Math.abs(v)<.01?2:3));
const p2=n=>String(n).padStart(2,'0');
const tm=(t,y)=>{const d=new Date(t*1000);return p2(d.getUTCMonth()+1)+'-'+p2(d.getUTCDate())+' '+p2(d.getUTCHours())+':'+p2(d.getUTCMinutes())+(y?' UTC':'')};
const dur=s=>s<3600?Math.round(s/60)+' 分钟':s<172800?(s/3600).toFixed(1)+' 小时':(s/86400).toFixed(1)+' 天';
const sgn=v=>v==null||!isFinite(v)?'—':(v>0?'▲ ':v<0?'▼ ':'')+(Math.abs(v)>=1000?'>999':Math.abs(v).toFixed(Math.abs(v)<10?1:0))+'%';
const med=a=>{a=a.filter(v=>v!=null).sort((x,y)=>x-y);const n=a.length;return n?(n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2):null};
const quant=(s,q)=>s.length?s[Math.min(s.length-1,Math.floor(q*s.length))]:null;
let D,O={},RL=[];
const S={o:'cluster',m:'api_p99',cmp:[],range:'7d',mode:'raw',band:true,prev:false,dev:false,tab:'screen',ev:null,kind:'namespace',sort:{screen:['cpu',-1],events:['t',-1],points:['t',-1],corr:['ar',-1],rules:['n',-1]},text:'',num:['','>',''],types:new Set(['alert','node','shift']),info:false,here:false,rule:'',fam:'signals',page:150};
const hist=[];
const nm=(o,s)=>{const x=O[o];return !x?'':x.kind==='cluster'?'全集群':(s?'':K[x.kind]+' ')+x.name};
const mn=m=>M[m]?.[0]||m, un=m=>M[m]?.[1]||'';
// ---- statistics
const DAY=()=>Math.round(86400/D.step), cache=new Map(), memo=(k,g)=>{if(!cache.has(k))cache.set(k,g());return cache.get(k)};
const roll=(k,a,w)=>memo('r'+k,()=>a.map((v,i)=>{if(i<w/2)return null;const b=a.slice(Math.max(0,i-w),i).filter(x=>x!=null);if(b.length<w/3)return null;const c=med(b),d=1.4826*med(b.map(x=>Math.abs(x-c)));return[c,d]}));
const zAt=(k,a,w,i)=>{const r=roll(k,a,w)[i];return r&&r[1]>Math.abs(r[0])*1e-3&&a[i]!=null?(a[i]-r[0])/r[1]:null};
const st=(o,m)=>memo('s'+o+m,()=>{const a=O[o].series[m],s=a.filter(v=>v!=null).sort((x,y)=>x-y);let i=a.length-1;while(i>0&&a[i]==null)i--;
 const last=a[i],prev=a[i-DAY()],z=zAt(o+m,a,DAY(),i);let zm=null,za=0;
 return{last,stale:i<a.length-3,li:i,d:prev?(last-prev)/Math.abs(prev)*100:null,z,min:s[0],max:s.at(-1),med:med(s),p95:quant(s,.95),p5:quant(s,.05),n:s.length,sum24:a.slice(-DAY()).reduce((x,y)=>x+(y||0),0)}});
// before/after change ranked against every other moment in the same series
const effect=(o,m,t)=>{const a=O[o].series[m],w=3,k=Math.round((t-D.t0)/D.step);const g=i=>{if(i<w||i+w>a.length)return null;const b=med(a.slice(i-w,i)),c=med(a.slice(i,i+w));return b==null||c==null?null:[b,c]};
 const e=g(k);if(!e)return null;let hit=1,n=1;for(let i=w;i<=a.length-w;i++){if(Math.abs(i-k)<w)continue;const x=g(i);if(!x)continue;n++;if(Math.abs(x[1]-x[0])>=Math.abs(e[1]-e[0]))hit++}return{m,b:e[0],a:e[1],p:hit/n,n}};
const bh=r=>{const s=r.slice().sort((x,y)=>x.p-y.p);let q=1;for(let i=s.length-1;i>=0;i--){q=Math.min(q,s[i].p*s.length/(i+1));s[i].q=q}return r};
// ---- grid used by the chart
const pairs=()=>[[S.o,S.m],...S.cmp];
const grid=()=>{const fine=(S.range==='6h'||S.range==='24h')&&pairs().every(([o,m])=>O[o].fine[m]);return fine?{fine,t0:D.f0,step:D.fstep,n:D.fn,w:Math.round(86400/D.fstep)}:{fine,t0:D.t0,step:D.step,n:D.n,w:DAY()}};
const vals=([o,m],g)=>g.fine?O[o].fine[m]:O[o].series[m];
const tEnd=()=>D.t0+(D.n-1)*D.step;
let chart,main,series=[],G,colors=['#3aa2ff','#ff6a5e','#2ed47c','#ffd21f'],hoverT=null;
const scale=(a,g)=>{if(S.mode==='raw')return a;if(S.mode==='pct'){const from=Math.max(0,g.n-span()/g.step-1|0),b=a.slice(from).find(v=>v);return a.map(v=>v==null||!b?null:(v/b-1)*100)}const c=med(a),d=1.4826*med(a.map(v=>v==null?null:Math.abs(v-c)))||1;return a.map(v=>v==null?null:(v-c)/d)};
const span=()=>({'6h':21600,'24h':86400,'3d':259200,'7d':604800})[S.range];
function draw(keep){
 const old=keep&&chart?chart.timeScale().getVisibleLogicalRange():null;
 chart?.remove();G=grid();
 chart=LWC.createChart($('plot'),{autoSize:true,layout:{background:{color:'#12060b'},textColor:'#d3aca6',fontSize:12,panes:{separatorColor:'#3d1a23'}},grid:{vertLines:{color:'#2a1118'},horzLines:{color:'#2a1118'}},crosshair:{mode:0},rightPriceScale:{borderColor:'#3d1a23',minimumWidth:72},timeScale:{timeVisible:true,borderColor:'#3d1a23',rightOffset:2,minBarSpacing:.3},localization:{locale:'zh-CN',priceFormatter:f,timeFormatter:t=>tm(t,1)}});
 const ready=S.m==='ready',add=(a,o,p=0)=>{const s=chart.addSeries(LWC.LineSeries,{lineWidth:2,priceLineVisible:false,lastValueVisible:false,priceFormat:{type:'custom',formatter:f,minMove:1e-9},...o},p);s.setData(a.map((v,i)=>v==null?{time:G.t0+i*G.step}:{time:G.t0+i*G.step,value:v}));return s};
 const a=vals([S.o,S.m],G),one=S.mode==='raw'&&!S.cmp.length;
 if(S.band&&one&&!ready){const r=roll(S.o+S.m+G.fine,a,G.w);for(const k of[-3,3])add(r.map(x=>x&&(k<0&&a.every(v=>v==null||v>=0)?Math.max(0,x[0]+k*x[1]):x[0]+k*x[1])),{color:'#9a6a6c',lineWidth:1,lineStyle:2,crosshairMarkerVisible:false})}
 if(S.prev&&one){const c=O[S.o].series[S.m],k=86400/D.step;add(Array.from({length:G.n},(_,i)=>{const j=(G.t0+i*G.step-D.t0)/D.step-k;return Number.isInteger(j)?c[j]??null:null}),{color:'#9887ef',lineWidth:1})}
 series=pairs().map((p,i)=>add(scale(vals(p,G),G),{color:colors[i],lineType:p[1]==='ready'?1:0,lastValueVisible:true}));main=series[0];
 if(S.dev){const z=a.map((_,i)=>zAt(S.o+S.m+G.fine,a,G.w,i)),h=chart.addSeries(LWC.HistogramSeries,{priceLineVisible:false,lastValueVisible:false,priceFormat:{type:'custom',formatter:f,minMove:.01}},1);
  h.setData(z.map((v,i)=>({time:G.t0+i*G.step,...(v==null?{}:{value:Math.max(-12,Math.min(12,v)),color:Math.abs(v)>3?'#ffb020':'#6b3a44'})})));chart.panes()[1]?.setHeight(74)}
 if(old&&old.to<=G.n+20)chart.timeScale().setVisibleLogicalRange(old);else chart.timeScale().setVisibleLogicalRange({from:G.n-1-span()/G.step,to:G.n+1});
 chart.timeScale().subscribeVisibleLogicalRangeChange(lanes);
 chart.subscribeCrosshairMove(e=>{hoverT=e.time??null;legend(e.time);lanes()});
 chart.subscribeClick(e=>{if(e.time){const n=near(e.time);if(n)pick(n.id,true)}});
 legend();requestAnimationFrame(lanes);
}
const idx=t=>Math.round((t-G.t0)/G.step);
function legend(t){
 const i=t==null?null:idx(t);$('leg').innerHTML=pairs().map((p,k)=>{const a=vals(p,G);let j=i;if(j==null){j=a.length-1;while(j>0&&a[j]==null)j--}
  const d=86400/G.step,b=a[j-d]??O[p[0]].series[p[1]][Math.round((G.t0+j*G.step-86400-D.t0)/D.step)],z=zAt(p.join('')+G.fine,a,G.w,j);
  return `<span><i style="background:${colors[k]}"></i>${k?esc(nm(p[0])+' '+mn(p[1]))+' ':''}<b>${f(a[j])}</b> ${esc(un(p[1]))} · 比前一天 ${b?sgn((a[j]-b)/Math.abs(b)*100):'—'} · 偏离 ${z==null?'—':z.toFixed(1).replace(/^-0\.0$/,'0.0')}${k?`<button data-rm="${k-1}" aria-label="移除对比">×</button>`:` · ${tm(G.t0+j*G.step,1)}`}</span>`}).join('')+(S.band&&S.mode==='raw'&&!S.cmp.length?'<span>虚线：前 24 小时中位数 ±3 倍稳健离散度</span>':'')+(S.prev&&S.mode==='raw'&&!S.cmp.length?'<span><i style="background:#9887ef"></i>前一天同一时刻</span>':'')}
// ---- event lanes share the chart's time scale
const evs=o=>memo('e'+o,()=>{const x=O[o];if(x.kind==='cluster')return D.events;return D.events.filter(e=>e.obj===o)});
const LN=['alert','node','shift'];let boxes=[];
const shown=()=>evs(S.o).filter(e=>(e.sev!=='info'||S.info));
function lanes(){
 const c=$('lanes'),w=c.clientWidth,h=c.clientHeight,r=devicePixelRatio||1;if(!w||!chart?.timeScale().getVisibleLogicalRange())return;c.width=w*r;c.height=h*r;const x=c.getContext('2d');x.scale(r,r);x.font='12px system-ui';
 const ts=chart.timeScale(),right=w-chart.priceScale('right').width(),X=t=>{const l=(t-G.t0)/G.step,k=Math.floor(l),c=ts.logicalToCoordinate(k);return c==null?null:c+(l-k)*(ts.logicalToCoordinate(k+1)-c)},H=h/LN.length;boxes=[];
 const ls=LN,al=shown().filter(e=>e.type==='alert'),dense=al.length>60;ls.forEach((l,i)=>{x.fillStyle=i%2?'#12060b':'#1a0a10';x.fillRect(0,i*H,w,H)});
 x.save();x.beginPath();x.rect(0,0,right,h);x.clip();
 if(dense){const r=ts.getVisibleLogicalRange(),a0=Math.max(0,Math.floor(r.from)),a1=Math.min(G.n-1,Math.ceil(r.to)),n=[];for(let i=a0;i<=a1;i++){const t=G.t0+i*G.step,l=al.filter(e=>e.t<=t&&(e.end??1e12)>t);n.push([i,l.length,l.filter(e=>e.sev==='critical').length])}const mx=Math.max(1,...n.map(v=>v[1])),bw=Math.max(1,X(G.t0+(a0+1)*G.step)-X(G.t0+a0*G.step));for(const[i,c,k]of n){const y=H-1,s=(H-3)/mx,a=X(G.t0+i*G.step);x.fillStyle='#b78a3a';x.fillRect(a,y-c*s,bw+.5,c*s);x.fillStyle='#ff5a4c';x.fillRect(a,y-k*s,bw+.5,k*s)}}
 for(const e of shown()){const i=ls.indexOf(e.type),a=X(e.t),b=e.type==='alert'?X(e.end??tEnd()):a;if(i<0||a==null||b<0||a>right)continue;
  const y=i*H+5,hh=H-10,ww=Math.max(e.type==='alert'?2:3,b-a);x.globalAlpha=S.ev===e.id?1:e.type==='alert'?.5:.8;if(dense&&e.type==='alert'&&S.ev!==e.id){boxes.push([a-4,0,8,H,e.id]);continue}x.fillStyle=S.ev===e.id?'#ffd21f':e.sev==='critical'?'#ff5a4c':e.sev==='high'||e.sev==='warning'?'#ffb020':'#c79a94';
  x.fillRect(a,y,ww,hh);boxes.push([a-3,i*H,Math.max(8,ww+6),H,e.id])}
 x.globalAlpha=1;if(hoverT!=null){x.fillStyle='#c79a94';x.fillRect(X(hoverT),0,1,h)}x.restore();
 ls.forEach((l,i)=>{const n=shown().filter(e=>e.type===l).length,s=T[l]+(l==='alert'&&dense?'并发数 · 共 ':' ')+n;x.fillStyle='#12060bd9';x.fillRect(4,i*H+2,x.measureText(s).width+10,H-4);x.fillStyle='#f3cfc4';x.fillText(s,9,i*H+H/2+4)});
}
const at=e=>{const r=$('lanes').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return boxes.filter(b=>x>=b[0]&&x<=b[0]+b[2]&&y>=b[1]&&y<b[1]+b[3]).sort((a,b)=>a[2]-b[2])[0]};
const near=t=>shown().filter(e=>Math.abs(e.t-t)<=G.step/2)[0];
// ---- navigation
function go(o,m,keep){if(!O[o])return;if(window.SV)SV.show('chart');if(o===S.o&&(!m||m===S.m)&&!S.cmp.length)return all();hist.push({o:S.o,m:S.m,cmp:S.cmp,mode:S.mode});if(hist.length>50)hist.shift();
 const ms=Object.keys(O[o].series);if(!ms.length)return toast(o);S.o=o;S.m=m&&O[o].series[m]?m:ms.includes(S.m)?S.m:ms[0];S.cmp=[];S.mode='raw';if(!keep)S.ev=null;all()}
function toast(o){S.ev=null;$('side').innerHTML=`<h2>${esc(nm(o))}</h2><p>这个对象在窗口内没有足够的指标样本，只有事件。</p>`+evList(evs(o).slice(-30).reverse())}
function compare(o,m){if(S.cmp.length>=3||(o===S.o&&m===S.m)||S.cmp.some(p=>p[0]===o&&p[1]===m))return;S.cmp=[...S.cmp,[o,m]];if(S.mode==='raw'&&S.cmp.some(p=>un(p[1])!==un(S.m)))S.mode='z';all()}
function pick(id,stay){if(window.SV)SV.show('chart');const e=D.events[id];const o=e.obj;
 if(!stay&&S.o!==o&&O[o]&&Object.keys(O[o].series).length){hist.push({o:S.o,m:S.m,cmp:S.cmp,mode:S.mode});S.o=o;S.cmp=[];S.mode='raw';S.m=e.type==='shift'?e.title:O[o].series[S.m]?S.m:Object.keys(O[o].series)[0]}
 else if(e.type==='shift'&&S.o===e.obj)S.m=e.title;
 S.ev=id;if(S.range==='6h'||S.range==='24h'&&e.t<D.f0)S.range='3d';all();const g=G,i=(e.t-g.t0)/g.step,hw=43200/g.step;chart.timeScale().setVisibleLogicalRange({from:Math.max(-1,i-hw),to:Math.min(g.n+1,i+hw)});for(const b of document.querySelectorAll('[data-range]'))b.setAttribute('aria-pressed',false);if(innerWidth<861)$('mid').scrollIntoView()}
// ---- panels
const title=e=>e.type==='node'?(e.title==='ready'?'节点恢复就绪':'节点失去就绪'):e.type==='shift'?mn(e.title)+' 台阶变化 '+f(e.before)+' → '+f(e.after):e.title+(e.n>1?' × '+e.n:'');
const sc=e=>e.sev==='critical'?'crit':e.sev==='warning'||e.sev==='high'?'warn':'';
const evList=l=>l.map(e=>`<button class="evr" data-ev="${e.id}"><span class="mut">${tm(e.t)}</span><span class="${sc(e)}">${T[e.type]}</span><span>${esc(title(e))}</span></button>`).join('')||'<p class="mut">窗口内没有事件。</p>';
const spark=(a)=>{const s=a.filter((_,i)=>i%2===0),v=s.filter(x=>x!=null);if(v.length<2)return'';const lo=Math.min(...v),hi=Math.max(...v)||1;let d='',up=1;s.forEach((x,i)=>{if(x==null){up=1;return}d+=(up?'M':'L')+(i/(s.length-1)*94+1).toFixed(1)+' '+(18-(hi>lo?(x-lo)/(hi-lo):.5)*16).toFixed(1);up=0});return`<svg class="sp" viewBox="0 0 96 20" preserveAspectRatio="none" aria-hidden="true"><path vector-effect="non-scaling-stroke" d="${d}"/></svg>`};
const evPair=p=>p.a[0]===S.o||p.b[0]===S.o;
function side(){
 const o=O[S.o],s=st(S.o,S.m);let h='';
 if(S.ev!=null){const e=D.events[S.ev],on=O[e.obj]&&Object.keys(O[e.obj].series).length?e.obj:'cluster',tgt=[on];
  const r=bh(tgt.flatMap(q=>Object.keys(O[q].series).filter(m=>m!=='ready').map(m=>{const x=effect(q,m,e.t);return x&&{...x,o:q}}).filter(Boolean)));
  const nb=D.events.filter(x=>x!==e&&Math.abs(x.t-e.t)<=3600&&x.sev!=='info').sort((a,b)=>Math.abs(a.t-e.t)-Math.abs(b.t-e.t));
  h+=`<div class="card"><span class="mut">${T[e.type]}${e.sev?' · '+SEV[e.sev]:''} · ${e.open0?'窗口开始前已在响':tm(e.t,1)}</span><h2>${esc(title(e))}</h2><p>${esc(nm(e.obj))}${e.type==='alert'?' · '+(e.end?'持续 '+dur(e.end-e.t):'仍在响，已 '+dur(tEnd()-e.t)+(e.open0?'以上':'')):''}</p>`;
  h+=e.open0?'<p class="mut">开始时间早于这份数据，无法做前后对比。</p>':r.length?`<h3>前后 3 小时对比</h3><table><tr><th class="l">指标</th><th>前</th><th>后</th><th>校正 q</th></tr>${r.map(x=>`<tr data-go="${x.o}|${x.m}" class=""><td class="l">${mn(x.m)}</td><td>${f(x.b)}</td><td>${f(x.a)}</td><td class="${x.q<.05?'warn':'mut'}">${x.q<.001?'<0.001':x.q.toFixed(x.q<.1?3:2)}</td></tr>`).join('')}</table><p class="mut">q 小，表示同一条序列里其他时刻很少出现这么大的变化。它说明时间上吻合，不说明是这个事件引起的。</p>`:'<p class="mut">离窗口边缘太近，或对象没有指标，无法对比。</p>';
  h+=`<h3>前后 1 小时内的其他事件（${nb.length}）</h3>${evList(nb.slice(0,8))}<p><button data-close>关闭事件</button></p></div>`}
 h+=`<h2>${esc(nm(S.o))}</h2>`;if(o.parent&&O[o.parent])h+=`<p>所属 <button data-go="${o.parent}|">${esc(nm(o.parent))}</button></p>`;
 h+=`<h3>全部指标</h3><table><tr><th class="l">指标</th><th>最新</th><th>比前一天</th><th>7 天区间</th></tr>${Object.keys(o.series).map(m=>{const x=st(S.o,m);return`<tr data-go="${S.o}|${m}" class="${m===S.m?'on':''}"><td class="l">${mn(m)}</td><td>${f(x.last)}</td><td>${sgn(x.d)}</td><td><span class="rg" title="${f(x.min)} – ${f(x.max)}"><i style="left:${x.max>x.min?(x.last-x.min)/(x.max-x.min)*61:30}px"></i></span></td></tr>`}).join('')}</table>`;
 h+=`<h3>${mn(S.m)} 的分布（${esc(un(S.m))}）</h3><table>${[['最小',s.min],['P5',s.p5],['中位数',s.med],['P95',s.p95],['最大',s.max]].reduce((a,x)=>[a[0]+`<th>${x[0]}</th>`,a[1]+`<td>${f(x[1])}</td>`],['','']).map(x=>`<tr>${x}</tr>`).join('')}</table><p class="mut">${s.n} / ${D.n} 个采样点有值${s.stale?'，最近已停止上报':''}。</p>`;
 const a=o.series[S.m],hr=Array.from({length:24},(_,k)=>med(a.filter((_,i)=>new Date((D.t0+i*D.step)*1000).getUTCHours()===k))),lo=Math.min(...hr.filter(v=>v!=null)),hi=Math.max(...hr.filter(v=>v!=null));
 h+=`<h3>一天中的规律（UTC，每小时中位数）</h3><div class="hours">${hr.map((v,k)=>`<i title="${p2(k)}:00 ${f(v)}" style="background:color-mix(in oklab,#241017,#6bb8ff ${v==null?0:hi>lo?Math.round((v-lo)/(hi-lo)*100):0}%)"></i>`).join('')}</div><p class="mut" style="display:flex;justify-content:space-between"><span>00</span><span>低 ${f(lo)}，高 ${f(hi)}</span><span>23</span></p>`;
 const rel=(D.fams||[]).flatMap(x=>x.pass).filter(evPair);if(rel.length)h+=`<h3>通过检验的关联（${rel.length}）</h3><table>${rel.sort((x,y)=>y.lv-x.lv||Math.abs(y.r)-Math.abs(x.r)).slice(0,8).map(p=>{const q=p.a[0]===S.o&&(S.o!=='cluster'||p.a[1]===S.m)?p.b:p.a;const own=q===p.b?p.a:p.b;return`<tr data-pair="${own}|${q}"><td class="l">${esc(S.o==='cluster'?mn(own[1])+' ~ '+mn(q[1]):nm(q[0])+' '+mn(q[1]))}</td><td>r ${p.r.toFixed(2)}</td><td>L${p.lv}</td></tr>`}).join('')}</table>`;
 const kids=RL.filter(x=>x.parent===S.o&&Object.keys(x.series).length);if(kids.length)h+=`<h3>下属对象（${kids.length}）</h3><table>${kids.map(x=>{const m=Object.keys(x.series)[0],y=st(x.id,m);return`<tr data-go="${x.id}|${m}"><td class="l">${esc(nm(x.id))}</td><td>${mn(m)}</td><td>${f(y.last)}</td></tr>`}).join('')}</table>`;
 const l=evs(S.o).filter(e=>e.sev!=='info');h+=`<h3>最近事件（${l.length}）</h3>${evList(l.slice(-14).reverse())}`;$('side').innerHTML=h;if(S.ev!=null)$('side').scrollTop=0}
function watch(){const row=(o,m,lab)=>{const s=st(o,m);return`<button class="wr" data-go="${o}|${m}" aria-pressed="${o===S.o&&m===S.m}"><span>${esc(lab)}</span><span>${f(s.last)}</span><span class="${Math.abs(s.z)>3?'warn':'mut'}">${sgn(s.d)}</span></button>`};
 const top=(k,m,n)=>RL.filter(o=>o.kind===k&&o.series[m]).sort((a,b)=>st(b.id,m).last-st(a.id,m).last).slice(0,n).map(o=>row(o.id,m,nm(o.id,1))).join('');
 const y=$('watch').scrollTop;$('watch').innerHTML=`<div class="wg">全集群</div>${Object.keys(O.cluster.series).map(m=>row('cluster',m,mn(m))).join('')}<div class="wg">节点 · CPU 使用率 %</div>${top('node','node_cpu',10)}<div class="wg">命名空间 · 容器 CPU 核</div>${top('namespace','cpu',15)}<div class="wg">Pod · 每小时重启</div>${top('pod','pod_restarts',8)}`;$('watch').scrollTop=y}
function head(){const s=st(S.o,S.m);$('head').innerHTML=`<h2>${esc(nm(S.o))} · ${mn(S.m)}</h2><span><b>${f(s.last)}</b> ${esc(un(S.m))}</span><span>比前一天 ${sgn(s.d)}</span><span class="${Math.abs(s.z)>3?'warn':'mut'}">偏离 ${s.z==null?'—':s.z.toFixed(1).replace(/^-0\.0$/,'0.0')}</span><span class="mut">${G?.fine?'20 分钟':'1 小时'}一个点</span>`;
 $('ranges').innerHTML=['6h','24h','3d','7d'].map(r=>`<button data-range="${r}" aria-pressed="${r===S.range}">${{'6h':'6 小时','24h':'24 小时','3d':'3 天','7d':'7 天'}[r]}</button>`).join(' ');
 const c=Object.keys(O[S.o].series).filter(m=>m!==S.m).map(m=>[S.o,m]),same=RL.filter(o=>o.id!==S.o&&o.kind===O[S.o].kind&&o.series[S.m]).sort((a,b)=>st(b.id,S.m).last-st(a.id,S.m).last).slice(0,40).map(o=>[o.id,S.m]),cl=S.o==='cluster'?[]:Object.keys(O.cluster.series).map(m=>['cluster',m]);
 const g=(l,a)=>a.length?`<optgroup label="${l}">${a.map(p=>`<option value="${p.join('|')}">${esc(nm(p[0])+' '+mn(p[1]))}</option>`).join('')}</optgroup>`:'';$('cmp').innerHTML='<option value="">＋ 叠加对比</option>'+g('同一对象',c)+g('同类对象',same)+g('全集群',cl);$('cmp').disabled=S.cmp.length>=3;$('mode').value=S.mode;
 for(const k of['band','prev','dev'])$('i-'+k).setAttribute('aria-pressed',S[k]);for(const k of['band','prev'])$('i-'+k).disabled=S.mode!=='raw'||S.cmp.length>0;$('back').disabled=!hist.length}
// ---- dock tables
const cnt=(o,t)=>memo('c'+t+o,()=>D.events.filter(e=>e.obj===o&&e.type===t).length);
const COL={namespace:['cpu'],node:['node_cpu'],workload:['cpu'],pod:['pod_restarts'],exporter:['pressure']};
const TABS={screen:'对象筛选',events:'事件流',points:'逐点数据',corr:'关联证据',rules:'告警规则',about:'说明'};
let rows=[],cols=[];
const sorted=(r,k)=>{const[c,d]=S.sort[k];return r.sort((a,b)=>{const x=a[c],y=b[c];if(x==null)return 1;if(y==null)return-1;return(typeof x==='string'?x.localeCompare(y):x-y)*d})};
const table=(cs,rs,k,attr)=>{cols=cs;rows=rs;const[sc0,d]=S.sort[k];return`<table><thead><tr>${cs.map(c=>`<th class="${c.l?'l':''}" ${c.k===sc0?`aria-sort="${d>0?'ascending':'descending'}"`:''}>${c.k?`<button data-sort="${c.k}">${c.t}${c.k===sc0?(d>0?' ↑':' ↓'):''}</button>`:c.t}</th>`).join('')}</tr></thead><tbody>${rs.slice(0,S.page).map(r=>`<tr ${attr(r)}>${cs.map(c=>`<td class="${(c.l?'l ':'')+(c.w?'w ':'')+(c.c?c.c(r):'')}">${c.h?c.h(r):f(r[c.k])}</td>`).join('')}</tr>`).join('')}</tbody></table>${rs.length>S.page?`<p style="padding:0 10px"><button data-more>再显示 150 行（共 ${rs.length}）</button></p>`:rs.length?'':'<p class="mut" style="padding:0 12px">没有符合条件的行，请放宽筛选。</p>'}`};
const chips=(l,on,a)=>l.map(([k,t])=>`<button data-${a}="${k}" aria-pressed="${on(k)}">${t}</button>`).join('');
function dock(){
 $('tabs').innerHTML=Object.entries(TABS).map(([k,t])=>`<button role="tab" data-tab="${k}" aria-selected="${k===S.tab}">${t}</button>`).join('')+`<button id="csv" class="gap">复制 CSV</button><button id="max" aria-pressed="${$('app').classList.contains('max')}">${$('app').classList.contains('max')?'还原':'放大表格'}</button>`;tools();body()}
function tools(){let h='';const box=`<input id="ft" type="search" placeholder="筛选文字" aria-label="筛选文字" value="${esc(S.text)}">`;
 if(S.tab==='screen')h=chips(['namespace','node','workload','pod','exporter'].map(k=>[k,K[k]+' '+RL.filter(o=>o.kind===k&&Object.keys(o.series).length).length]),k=>k===S.kind,'kind')+box+`<select id="nc" aria-label="条件指标"><option value="">条件：不限</option>${[...COL[S.kind].map(m=>[m,mn(m)]),['z','偏离'],['d','比前一天 %'],...(S.kind==='pod'?[['rs','24 小时重启']]:[])].map(([k,t])=>`<option value="${k}" ${k===S.num[0]?'selected':''}>${t}</option>`).join('')}</select><select id="no" aria-label="比较"><option ${S.num[1]==='>'?'selected':''}>&gt;</option><option ${S.num[1]==='<'?'selected':''}>&lt;</option></select><input id="nv" type="number" style="width:80px" aria-label="条件数值" value="${esc(S.num[2])}">`;
 if(S.tab==='events')h=chips(Object.entries(T),k=>S.types.has(k),'type')+box+`<button data-tog="here" aria-pressed="${S.here}">只看当前对象</button><button data-tog="info" aria-pressed="${S.info}">含提示级</button>${S.rule?`<button data-norule>规则：${esc(S.rule)} ×</button>`:''}`;
 
 if(S.tab==='rules')h=box;
 if(S.tab==='points')h=`<span class="mut">${esc(nm(S.o)+' '+mn(S.m))}，点任意一行可在图上定位</span>`;
 $('tools').innerHTML=h+'<span class="mut" id="cn"></span>';$('tools').hidden=!h}
function body(){
 const q=S.text.trim().toLowerCase();let h='',n='';
 if(S.tab==='screen'){const c=COL[S.kind],m0=c[0];let r=RL.filter(o=>o.kind===S.kind&&Object.keys(o.series).length).map(o=>{const m=o.series[m0]?m0:Object.keys(o.series)[0],s=st(o.id,m),x={id:o.id,m,d:s.d,z:s.z,name:nm(o.id,1),sh:cnt(o.id,'shift'),nd:cnt(o.id,'node'),p:o.parent};for(const k of c)if(o.series[k])x[k]=st(o.id,k).last;if(o.series.pod_restarts)x.rs=Math.round(st(o.id,'pod_restarts').sum24);if(o.series.ready){const a=o.series.ready.filter(v=>v!=null);x.up=a.reduce((p,v)=>p+v,0)/a.length*100}return x});
  r=r.filter(x=>(!q||(x.name+(x.p||'')).includes(q.replace('#','')))&&(!S.num[0]||S.num[2]===''||(x[S.num[0]]!=null&&(S.num[1]==='>'?x[S.num[0]]>+S.num[2]:x[S.num[0]]<+S.num[2]))));if(!c.includes(S.sort.screen[0])&&!['d','z','name','sh','rs','up','nd'].includes(S.sort.screen[0]))S.sort.screen=[m0,-1];
  h=table([{k:'name',t:K[S.kind],l:1,h:x=>x.name},...(r.some(x=>x.p)?[{t:'所属空间',l:1,h:x=>x.p?nm(x.p,1):'—'}]:[]),...c.map(k=>({k,t:mn(k)+' '+un(k)})),{k:'d',t:'比前一天',h:x=>sgn(x.d)},{k:'z',t:'偏离',h:x=>x.z==null?'—':x.z.toFixed(1).replace(/^-0\.0$/,'0.0'),c:x=>Math.abs(x.z)>3?'warn':''},...(S.kind==='pod'?[{k:'rs',t:'24 小时重启',c:x=>x.rs>20?'warn':''}]:[]),...(S.kind==='node'?[{k:'up',t:'7 天就绪率 %',c:x=>x.up<99?'warn':''},{k:'nd',t:'就绪翻转'}]:[]),...(['node','namespace'].includes(S.kind)?[{k:'sh',t:'变点'}]:[]),{t:'7 天走势',l:1,h:x=>spark(O[x.id].series[x.m])}],sorted(r,'screen'),'screen',x=>`data-go="${x.id}|${x.m}" class="${x.id===S.o?'on':''}"`);n=r.length+' 个对象'+(['workload','pod'].includes(S.kind)?'。每个时刻只收录用量或重启次数排在前 30 的，空白表示当时不在前 30':'')}
 if(S.tab==='events'){let r=D.events.filter(e=>S.types.has(e.type)&&(S.info||e.sev!=='info')&&(!S.rule||e.title===S.rule)).map(e=>({e,id:e.id,t:e.t,ty:T[e.type],ti:title(e),ob:nm(e.obj),sv:SEV[e.sev]||'',len:e.type==='alert'?(e.end||tEnd())-e.t:null}));if(S.here){const s=new Set(evs(S.o));r=r.filter(x=>s.has(x.e))}r=r.filter(x=>!q||(x.ti+x.ob+x.sv).toLowerCase().includes(q));
  h=table([{k:'t',t:'时间 UTC',l:1,h:x=>(x.e.open0?'≤ ':'')+tm(x.t)},{k:'ty',t:'类型',l:1,h:x=>x.ty},{k:'sv',t:'级别',l:1,h:x=>x.sv||'—',c:x=>sc(x.e)},{k:'ti',t:'内容',l:1,w:1,h:x=>esc(x.ti)},{k:'ob',t:'对象',l:1,h:x=>esc(x.ob)},{k:'len',t:'持续',h:x=>x.len==null?'—':dur(x.len)+(x.e.end?'':'，未结束')}],sorted(r,'events'),'events',x=>`data-ev="${x.id}" data-go class="${x.id===S.ev?'on':''}"`);n=r.length+' 个事件'}
 if(S.tab==='points'){const ps=pairs(),A=ps.map(p=>vals(p,G)),a=A[0],l=shown(),b={};for(const e of l){const i=idx(e.t);(b[i]||=[]).push(e)}
  const r=a.map((v,i)=>({i,t:G.t0+i*G.step,v,dv:v!=null&&a[i-1]!=null?v-a[i-1]:null,z:zAt(S.o+S.m+G.fine,a,G.w,i),c1:A[1]?.[i],c2:A[2]?.[i],c3:A[3]?.[i],n:b[i]?.length||0,es:b[i]}));
  h=table([{k:'t',t:'时间 UTC',l:1,h:x=>tm(x.t)},{k:'v',t:mn(S.m)+' '+un(S.m)},{k:'dv',t:'比上一点',h:x=>x.dv==null?'—':(x.dv>0?'+':'')+f(x.dv)},{k:'z',t:'偏离',h:x=>x.z==null?'—':x.z.toFixed(1).replace(/^-0\.0$/,'0.0'),c:x=>Math.abs(x.z)>3?'warn':''},...ps.slice(1).map((p,i)=>({k:'c'+(i+1),t:esc(nm(p[0],1)+' '+mn(p[1]))})),{k:'n',t:'事件数'},{t:'这一格的事件',l:1,w:1,h:x=>x.es?esc(x.es.slice(0,2).map(e=>T[e.type]+'：'+title(e)).join('；'))+(x.es.length>2?` 等 ${x.es.length} 个`:''):''}],sorted(r,'points'),'points',x=>`data-at="${x.i}" data-go`);n=r.length+' 个采样点'}
 if(S.tab==='corr'&&!D.fams)h='<p class="mut" style="padding:0 12px">正在检验…</p>';
 if(S.tab==='corr'&&D.fams){const F=D.fams.find(x=>x.id===S.fam);const r=F.pass.map(p=>({...p,ar:Math.abs(p.r),an:nm(p.a[0])+' '+mn(p.a[1]),bn:nm(p.b[0])+' '+mn(p.b[1])}));
  h=`<p style="padding:0 12px;margin:4px 0 8px">${F.series} 条序列两两检验 ${F.tested} 对，${r.length} 对通过。其余不展示：${Object.entries(F.why).sort((a,b)=>b[1]-a[1]).map(([k,v])=>WHY[k]+' '+v).join('，')}。</p>`+table([{k:'an',t:'序列 A',l:1,h:x=>esc(x.an)},{k:'bn',t:'序列 B',l:1,h:x=>esc(x.bn)},{k:'lv',t:'证据等级',l:1,h:x=>LV[x.lv]},{k:'ar',t:'相关 r',h:x=>x.r.toFixed(2)},{k:'lag',t:'B 滞后',h:x=>x.lag*D.step/3600+' 小时'},{k:'q',t:'校正 q',h:x=>x.q<.001?'<0.001':x.q.toFixed(3)},{k:'ne',t:'有效样本',h:x=>Math.round(x.ne)},{k:'rc',t:'去共同因素后 r',h:x=>x.rc==null?'—':x.rc.toFixed(2)},{t:'前半 / 后半 r',h:x=>x.h1.toFixed(2)+' / '+x.h2.toFixed(2)},{t:'为什么没到更高等级',l:1,h:x=>WHY[x.by]||''}],sorted(r,'corr'),'corr',x=>`data-go data-pair="${x.a}|${x.b}"`)}
 if(S.tab==='rules'){const g={};for(const e of D.events)if(e.type==='alert'){const x=g[e.title]||={n:0,s:0,now:0,pk:0,sev:e.sev};x.n++;x.pk=Math.max(x.pk,e.n);x.s+=(e.end||tEnd())-e.t;if(!e.end)x.now++}
  const r=[...new Set([...Object.keys(D.rules),...Object.keys(g)])].map(k=>({name:k,n:g[k]?.n||0,now:g[k]?.now||0,s:g[k]?.s||0,pk:g[k]?.pk||0,sev:D.rules[k]?.sev||g[k]?.sev||''})).filter(x=>!q||x.name.toLowerCase().includes(q));
  h=table([{k:'name',t:'规则',l:1,h:x=>esc(x.name)},{k:'sev',t:'级别',l:1,h:x=>SEV[x.sev]||esc(x.sev),c:x=>sc(x)},{k:'n',t:'7 天触发段数',h:x=>x.n},{k:'now',t:'现在在响',h:x=>x.now,c:x=>x.now?'warn':''},{k:'s',t:'累计时长',h:x=>x.s?dur(x.s):'—'},{k:'pk',t:'最多同时',h:x=>x.pk}],sorted(r,'rules'),'rules',x=>`data-go data-rule="${esc(x.name)}"`);n=r.length+' 条规则在这 7 天里响过'}
 if(S.tab==='about')h=`<div class="note"><h3>指标、告警和变化怎样连在一起</h3><p>行情网站把价格和新闻放在同一条时间轴上。这里的“新闻”是告警、节点就绪变化和统计变点。它们和曲线共用时间轴，点开任意一条，就能看到它前后各 3 小时的变化。</p><h3>同时发生不等于有因果</h3><p>前后对比会拿同一条序列里所有其他时刻作参照，并对多个指标一起做校正。关联表只列出通过检验的对，没通过的只给数量和原因，最高只到 L2，不判断方向。</p><h3>名称</h3><p>没有登录时，节点、命名空间、工作负载和 Pod 都显示为带密钥的哈希，每月更换一次。登录后显示真名。告警接口只给规则名和条数，不说明在哪个对象上，所以告警都挂在“全集群”上。</p><h3>数据</h3><p>7 天，1 小时一个点；最近 24 小时另有 20 分钟一个点。流量、延迟和 CPU 都是 20 分钟滚动平均。告警按整点取样，中断不到两个整点算同一段，所以起止时间的误差最多 1 小时。变点对 ${D.cpTested} 条完整序列一起校正，只保留持续存在、且幅度超过 15% 的。图表使用 <a href="https://www.tradingview.com/">TradingView Lightweight Charts™</a>，© TradingView, Inc.</p></div>`,cols=[],rows=[];
 $('body').innerHTML=h;if($('cn'))$('cn').textContent=n}
function all(keepRange){head();draw(keepRange===true);head();watch();side();if(['points','screen','events'].includes(S.tab)){tools();body()}}
// ---- events
document.addEventListener('click',e=>{const b=e.target.closest('[data-range],[data-tab],[data-kind],[data-type],[data-tog],[data-fam],[data-sort],[data-more],[data-rm],[data-close],[data-norule],[data-pair],[data-rule],[data-at],[data-ev],[data-go],[data-hit]');if(!e.target.closest('#find'))$('hits').hidden=true;if(!b||e.target.closest('details,a'))return;const d=attrs(b);
 if(d.range){S.range=d.range;head();draw();head();if(S.tab==='points')body()}
 else if(d.tab){S.tab=d.tab;S.text='';S.page=150;dock();$('body').scrollTop=0}
 else if(d.kind){S.kind=d.kind;S.num=['','>',''];S.sort.screen=[COL[d.kind][0],-1];tools();body()}
 else if(d.type){S.types.has(d.type)?S.types.delete(d.type):S.types.add(d.type);tools();body()}
 else if(d.tog){S[d.tog]=!S[d.tog];tools();body();lanes()}
 else if(d.fam){S.fam=d.fam;tools();body()}
 else if(d.sort){const s=S.sort[S.tab];S.sort[S.tab]=s[0]===d.sort?[d.sort,-s[1]]:[d.sort,-1];body()}
 else if('more'in d){S.page+=150;body()}
 else if(d.rm){S.cmp=S.cmp.filter((_,i)=>i!=d.rm);if(!S.cmp.length)S.mode='raw';all(true)}
 else if('close'in d){S.ev=null;side();lanes();body()}
 else if('norule'in d){S.rule='';tools();body()}
 else if(d.pair){const[a,c]=d.pair.split('|').map(x=>x.split(','));window.SV&&SV.show('chart');hist.push({o:S.o,m:S.m,cmp:S.cmp,mode:S.mode});S.o=a[0];S.m=a[1];S.cmp=[c];S.mode='z';S.ev=null;S.range='7d';all()}
 else if(d.rule){window.SV&&SV.show('chart');S.rule=d.rule;S.tab='events';S.text='';S.info=true;S.types.add('alert');dock();lanes()}
 else if(d.at){const i=+d.at;chart.timeScale().setVisibleLogicalRange({from:Math.max(-1,i-24),to:Math.min(G.n+1,i+24)});const v=scale(vals([S.o,S.m],G),G)[i];if(v!=null)chart.setCrosshairPosition(v,G.t0+i*G.step,main)}
 else if(d.ev)pick(+d.ev);
 else if(d.go){const[o,m]=d.go.split('|');$('hits').hidden=true;$('q').value='';go(o,m)}});
document.addEventListener('input',e=>{const i=e.target.id;if(i==='ft'){S.text=e.target.value;body()}if(i==='nc'||i==='no'||i==='nv'){S.num=[plain($('nc').value),$('no').value,plain($('nv').value)];body()}if(i==='q')hits()});
$('cmp').onchange=e=>{const[o,m]=plain(e.target.value).split('|');if(m)compare(o,m)};$('mode').onchange=e=>{S.mode=plain(e.target.value);head();draw(true)};
for(const k of['band','prev','dev'])$('i-'+k).onclick=()=>{S[k]=!S[k];head();draw(true)};
$('back').onclick=()=>{const h=hist.pop();if(h){Object.assign(S,h,{ev:null});all()}};
$('tabs').addEventListener('click',e=>{if(e.target.id==='max'){$('app').classList.toggle('max');dock();requestAnimationFrame(lanes)}if(e.target.id==='csv'){const c=cols.filter(x=>x.k),q=v=>'"'+String(v??'').replace(/"/g,'""')+'"',s=[c.map(x=>q(x.t)).join(','),...rows.map(r=>c.map(x=>q(x.k==='t'?new Date(r.t*1000).toISOString():r[x.k])).join(','))].join('\n');navigator.clipboard.writeText(s).then(()=>e.target.textContent='已复制 '+rows.length+' 行',()=>e.target.textContent='浏览器不允许复制')}});
$('lanes').onclick=e=>{const b=at(e);if(b)pick(b[4],true)};$('lanes').onmousemove=e=>{const b=at(e);$('lanes').title=b?tm(D.events[b[4]].t,1)+' '+title(D.events[b[4]]):''};
let hi=0;function hits(){const q=$('q').value.trim().toLowerCase().replace('#','');if(!q){$('hits').hidden=true;return}const r=[];for(const o of RL)for(const m in o.series)if((nm(o.id)+' '+mn(m)+' '+m).toLowerCase().replace('#','').includes(q))r.push(`<button data-go="${o.id}|${m}"><span>${esc(nm(o.id))} · ${mn(m)}</span><span class="mut">${f(st(o.id,m).last)} ${esc(un(m))}</span></button>`);
 for(const k in D.rules)if(k.toLowerCase().includes(q))r.unshift(`<button data-rule="${esc(k)}"><span>${esc(k)}</span><span class="mut">告警规则</span></button>`);$('hits').innerHTML=r.slice(0,40).join('')||'<p class="mut" style="padding:0 10px">没有匹配项</p>';$('hits').hidden=false;hi=0;$('hits').children[0]?.classList.add('on')}
$('q').onkeydown=e=>{const c=$('hits').children;if(e.key==='Escape'){$('hits').hidden=true}if(e.key==='Enter')c[hi]?.click();if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();c[hi]?.classList.remove('on');hi=Math.max(0,Math.min(c.length-1,hi+(e.key==='ArrowDown'?1:-1)));c[hi]?.classList.add('on');c[hi]?.scrollIntoView({block:'nearest'})}};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|SELECT/.test(document.activeElement.tagName)){e.preventDefault();$('q').focus()}});
const ro=new ResizeObserver(()=>lanes());ro.observe($('lanes'));
// The week of data is only read when a view needs it; the live view does not.
async function load(){const d=await SOURCE.load();cache.clear();for(const k in O)delete O[k];D=d;RL=d.objects;for(const o of RL)O[o.id]=o;
 if(!O[S.o]||!O[S.o].series[S.m]){S.o='cluster';S.m='api_p99'}S.ev=null;S.cmp=S.cmp.filter(p=>O[p[0]]?.series[p[1]]);hist.length=0;
 Object.assign(window.SIREN,{D,RL,D0:D.t0});dock();all();setTimeout(()=>{SOURCE.associate(d);if(D===d){side();if(S.tab==='corr')body()}},400)}
window.SIREN={plain,attrs,O,S,K,M,T,SEV,f,tm,dur,sgn,med,nm,mn,un,esc,st,title,sc,evs,evList,spark,side,go,all,lanes,colors,load};
// the page is as tall as the window below the shared site header
const bar=document.querySelector('re8ch-navigator');if(bar)new ResizeObserver(()=>document.documentElement.style.setProperty('--nav',bar.offsetHeight+'px')).observe(bar);
MONSTER.badge($('logo'));SV.boot();
}
