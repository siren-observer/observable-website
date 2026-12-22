"use strict";
// Live view: polls the cluster aggregates and scrolls them like a broadcast.
// The picture runs DELAY seconds behind the clock, so each sample is already here when it reaches the right edge.
// When the live interface cannot be read it replays the public snapshot instead, and says so.
{
const $=i=>document.getElementById(i);let Z;
const DELAY=170,BACK=90*60,POLL=30000;let STEP=60;
const S={on:false,rep:null,data:{},alerts:{},ev:[],focus:'api_rps',win:900,last:{},shout:0,pan:0,frozen:null,hover:null,y:{},timer:0,raf:0,got:0,err:'',shown:''};
const now=()=>Date.now()/1000,calm=matchMedia('(prefers-reduced-motion: reduce)');
const head=()=>S.frozen??now()-DELAY,edge=()=>head()-S.pan;
// in a replay one minute on screen is one snapshot step, and the clock shows the snapshot's own time
const real=t=>S.rep?S.rep.start+(t-S.rep.base)/60*S.rep.step:t;
const clock=t=>new Date(real(t)*1000).toISOString().slice(11,S.rep?16:19);
const day=()=>{const d=new Date(S.rep.start*1000);return d.getUTCMonth()+1+' 月 '+d.getUTCDate()+' 日'};

// ---- data
function takeMetrics(doc){let n=0;STEP=doc.window.stepSeconds;for(const s of doc.series){const k=s.metric;if(!Z.M[k])continue;const old=S.data[k]||[],v=s.values.filter(p=>Number.isFinite(p[1]));if(!v.length)continue;
  // later answers correct the newest points, because some targets report late
  S.data[k]=old.filter(p=>p[0]<v[0][0]).concat(v,old.filter(p=>p[0]>v.at(-1)[0])).filter(p=>p[0]>now()-BACK-600);n+=v.length}
 if(!n)throw Error('empty');S.got++;S.err=''}
function takeAlerts(doc){if(!doc)return;const{start,end,stepSeconds}=doc.window,g={};for(const s of doc.series){const{alertname:k,severity:sev}=s.labels;if(!k||k.endsWith('Watchdog')||sev==='info')continue;g[k]={sev,v:Object.fromEntries(s.values)}}
 for(const k of new Set([...Object.keys(S.alerts),...Object.keys(g)])){const a=S.alerts[k]||={sev:g[k].sev,v:{}};for(let t=start;t<=end;t+=stepSeconds)a.v[t]=g[k]?.v[t]??0;for(const t in a.v)if(t<now()-BACK-600)delete a.v[t]}
 const sum={};for(const a of Object.values(S.alerts))for(const t in a.v)sum[t]=(sum[t]||0)+a.v[t];S.data.alerts=Object.entries(sum).map(([t,v])=>[+t,v]).sort((a,b)=>a[0]-b[0])}
// alert count changes, and samples far outside the trailing hour
function scan(){const E=[];for(const[k,a]of Object.entries(S.alerts)){const ts=Object.keys(a.v).map(Number).sort((x,y)=>x-y);if(!ts.length)continue;let c=a.v[ts[0]];for(let i=1;i<ts.length-1;i++){const v=a.v[ts[i]];if(v!==c&&a.v[ts[i+1]]===v){E.push({t:ts[i],k:'alert',c:v>c?(a.sev==='critical'?'crit':'warn'):'ok',x:k.replace(/^Re8ch/,''),big:c===0||v===0,d:c===0?'开始告警'+(v>1?' × '+v:''):v===0?'已恢复':c+' → '+v});c=v}}}
 for(const[k,a]of Object.entries(S.data)){let out=false;if(k==='alerts')continue;for(let i=20;i<a.length;i++){const b=a.slice(Math.max(0,i-60),i).map(p=>p[1]),m=Z.med(b),s=1.4826*Z.med(b.map(x=>Math.abs(x-m)));if(!(s>Math.abs(m)*.005))continue;const z=(a[i][1]-m)/s;if(!out&&Math.abs(z)>5){out=true;E.push({t:a[i][0],k,c:'move',big:true,x:Z.mn(k),d:(z>0?'突然升高':'突然下降')+'到 '+Z.f(a[i][1])+' '+Z.un(k)})}else if(Math.abs(z)<3)out=false}}
 S.ev=E.sort((a,b)=>b.t-a.t)}
const lastAt=(a,t)=>{let l=0,h=a.length-1,r=-1;while(l<=h){const m=l+h>>1;if(a[m][0]<=t){r=m;l=m+1}else h=m-1}return r};

let turn=0,snap;
async function read(){const[m,a]=await SOURCE.live();if(S.rep){S.rep=null;S.data={};S.alerts={};S.y={};S.pan=0;S.frozen=null;S.shown=''}takeMetrics(m);takeAlerts(a);scan();wins()}
async function connect(){const me=++turn;clearTimeout(S.timer);S.err='';if(!Object.keys(S.data).length)state('正在连接线上指标…');
 try{await read()}catch{if(me!==turn||!S.on)return;if(!S.got)await replay();else S.err='刚才一次读取没有成功，30 秒后再试。'}
 if(me!==turn||!S.on)return;if(Object.keys(S.data).length)state('');S.timer=setTimeout(connect,S.rep?POLL*2:POLL)}
async function replay(){if(S.rep)return;try{snap||=await SOURCE.snapshot();rewind();wins()}catch{fail('实时接口和公开快照都没有读到。')}}
// place the snapshot so that a good part of it has already gone by, then let it run
function rewind(){STEP=60;S.rep={base:Math.floor((now()-DELAY-snap.points*36)/300)*300,start:Date.parse(snap.start)/1000,step:snap.stepSeconds};S.data={};S.alerts={};S.y={};S.shown='';for(const s of snap.series)if(Z.M[s.id])S.data[s.id]=s.values.map((v,i)=>[S.rep.base+i*60,v]).filter(p=>Number.isFinite(p[1]));if(!S.data[S.focus])S.focus='api_rps';scan()}
function state(t){const b=$('lvmsg');if(b){b.hidden=!t;b.textContent=t}}
function fail(t){state(t);const b=$('lvmsg');if(!b)return;b.append(document.createElement('br'));const x=document.createElement('button');x.dataset.lv='retry';x.textContent='重试';b.append(x)}

// ---- four panes of glass, one per kind of signal, in the mascot's own colours
const G={flow:['流量','blue',['api_rps','net_rx','net_tx','logs']],err:['异常','red',['alerts','restarts']],lat:['延迟','yellow',['api_p99']],res:['资源','green',['cpu','mem','disk_w']]};
const has=g=>G[g][2].filter(m=>S.data[m]),first=g=>S.data[S.last[g]]?S.last[g]:has(g)[0]||G[g][2][0];
const LINE={blue:'#3aa2ff',red:'#ff6a5e',yellow:'#ffd21f',green:'#2ed47c'},TINT={blue:['#0b2c55','#0e3b73','#0a2344'],red:['#5a1016','#74161c','#470c12'],yellow:['#5b4304','#745705','#463403'],green:['#07432a','#0a5636','#063420']};
const groupOf=k=>Object.keys(G).find(g=>G[g][2].includes(k)),hue=k=>G[groupOf(k)][1];
const COL={crit:'#ff5a4c',warn:'#ffb020',ok:'#2ed47c',move:'#fff3ec'},SHORT=x=>x.replace(/^Siren/,'');
function stat(k,t){const a=S.data[k],i=a?lastAt(a,t):-1;if(i<0)return null;const h=a.slice(Math.max(0,i-60),i+1).map(p=>p[1]),m=Z.med(h),s=1.4826*Z.med(h.map(x=>Math.abs(x-m))),v=a[i][1];return{v,m,d:m?(v-m)/Math.abs(m)*100:null,z:s>Math.abs(m)*.005?(v-m)/s:0,at:a[i][0]}}

// ---- the scene: the monster stands at "now", the metric is the ground it broadcasts from
let sky;function backdrop(W,H,mx,my,mh){const key=[W,H,mx,mh].map(Math.round).join();if(sky?.key===key)return sky.c;const c=document.createElement('canvas'),r=devicePixelRatio||1;c.width=W*r;c.height=H*r;const x=c.getContext('2d');x.scale(r,r);let g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#050106');g.addColorStop(.45,'#1a0509');g.addColorStop(1,'#4a0b14');x.fillStyle=g;x.fillRect(0,0,W,H);
 const cy=my-mh*.62,R=mh*.5;g=x.createRadialGradient(mx,cy,R*.6,mx,cy,R*2.4);g.addColorStop(0,'#c2202699');g.addColorStop(1,'#c2202600');x.fillStyle=g;x.fillRect(0,0,W,H);
 g=x.createLinearGradient(0,cy-R,0,cy+R);g.addColorStop(0,'#e2352f');g.addColorStop(1,'#7d1119');x.fillStyle=g;x.beginPath();x.arc(mx,cy,R,0,7);x.fill();
 sky={key,c};return c}
const mixUp=()=>S.jump||calm.matches?1:.08;
function scene(){const c=$('lvmain'),W=c.clientWidth,H=c.clientHeight,r=devicePixelRatio||1;if(!W||!H)return;if(c.width!==Math.round(W*r)||c.height!==Math.round(H*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}
 const x=c.getContext('2d'),slim=W<700,mh=Math.min(H*(slim?.5:.86),slim?215:720),R=slim?mh*.56:mh*.5,mx=W-mh*(slim?.3:.37),my=H-(slim?16:26);x.setTransform(r,0,0,r,0,0);x.drawImage(backdrop(W,H,mx,my,mh),0,0,W,H);
 const k=S.focus,a=S.data[k],hu=hue(k),T=slim?H*.42:Math.max(190,H*.34),B=slim?56:64,E=W-R,t1=edge(),t0=t1-S.win,X=t=>(t-t0)/S.win*E,time=now();let tip,Y,pins=[];
 if(a?.length){const i0=Math.max(0,lastAt(a,t0)),i1=lastAt(a,t1);if(i1>=0){const nx=a[i1+1],vis=a.slice(i0,i1+1),gap=nx&&nx[0]-a[i1][0]<=STEP*3;tip=gap?[t1,a[i1][1]+(nx[1]-a[i1][1])*(t1-a[i1][0])/(nx[0]-a[i1][0])]:a[i1];
  let lo=1/0,hi=-1/0;for(const p of[...vis,tip]){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}if(lo>=0&&lo<hi*.6)lo=0;const pad=(hi-lo)*.1||Math.abs(hi)*.05||1;lo=lo===0?0:lo-pad;hi+=pad;const y=S.y[k]||=[lo,hi],u=mixUp();y[0]+=(lo-y[0])*u;y[1]+=(hi-y[1])*u;Y=v=>T+(y[1]-v)/(y[1]-y[0])*(H-T-B-24);
  const pts=[...vis,...(gap?[tip]:[])],wide=STEP/S.win*E>13,lead='#050914';
  x.save();x.beginPath();x.rect(0,0,E+1,H);x.clip();
  // each pane is the ground between two real samples
  for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i];if(q[0]-p[0]>STEP*3)continue;const n=Math.round(p[0]/STEP),x0=X(p[0]),x1=X(q[0]),y0=Y(p[1]),y1=Y(q[1]),C=TINT[hu];x.fillStyle=C[n%3];x.beginPath();x.moveTo(x0,y0);x.lineTo(x1+.6,y1);x.lineTo(x1+.6,H);x.lineTo(x0,H);x.fill();if(wide){x.fillStyle=C[(n+1)%3];x.beginPath();if(n%2){x.moveTo(x0,y0);x.lineTo(x1,y1);x.lineTo(x1,H)}else{x.moveTo(x0,y0);x.lineTo(x1,y1);x.lineTo(x0,H)}x.fill();x.strokeStyle=lead;x.lineWidth=2.5;x.beginPath();x.moveTo(x1,y1);x.lineTo(x1,H);if(n%2){x.moveTo(x0,y0);x.lineTo(x1,H)}else{x.moveTo(x1,y1);x.lineTo(x0,H)}x.stroke()}}
  const f=x.createLinearGradient(0,T,0,H);f.addColorStop(0,'#05091400');f.addColorStop(1,'#050914f2');x.fillStyle=f;x.fillRect(0,T,E,H-T);
  // event pins stand on the curve; words appear on hover
  for(const e of S.ev)if(e.big&&e.t>=t0&&e.t<=t1&&(e.k==='alert'||e.k===k)){const i=lastAt(a,e.t),p=a[i],q=a[i+1];if(!p)continue;const v=q?p[1]+(q[1]-p[1])*(e.t-p[0])/(q[0]-p[0]):p[1];pins.push({e,x:X(e.t),y:Y(v)})}
  for(const p of pins){x.strokeStyle=COL[p.e.c];x.lineWidth=1.5;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(p.x,p.y-30);x.stroke()}
  const path=()=>{x.beginPath();let prev;for(const p of pts){x[!prev||p[0]-prev[0]>STEP*3?'moveTo':'lineTo'](X(p[0]),Y(p[1]));prev=p}};x.lineJoin='round';x.lineCap='round';path();x.strokeStyle=lead;x.lineWidth=11;x.stroke();path();x.strokeStyle=LINE[hu];x.lineWidth=4;x.stroke();
  for(const p of pins){x.save();x.translate(p.x,p.y-34);x.rotate(Math.PI/4);x.fillStyle=lead;x.fillRect(-8,-8,16,16);x.fillStyle=COL[p.e.c];x.fillRect(-5,-5,10,10);x.restore()}
  x.restore();
  // three levels and a few clock marks are enough to read values; hover gives the exact sample
  x.font='13px Inter,"PingFang SC",system-ui,sans-serif';x.textAlign='left';const box=document.querySelector('.lvtop'),under=box?box.offsetTop+box.offsetHeight:0,raw=(y[1]-y[0])/3,m=10**Math.floor(Math.log10(raw)),st=[1,2,5,10].map(n=>n*m).find(n=>n>=raw);for(let v=Math.ceil(y[0]/st)*st;v<=y[1];v+=st){const q=Y(v);if(q>H-B)continue;const l=Z.f(+v.toPrecision(6));x.strokeStyle='#fff3ec1c';x.lineWidth=1;x.beginPath();x.moveTo(0,q);x.lineTo(E,q);x.stroke();if(q-20<under)continue;x.lineWidth=4;x.strokeStyle='#050914cc';x.strokeText(l,14,q-6);x.fillStyle='#f3cfc4';x.fillText(l,14,q-6)}
  const span=[60,120,300,600,900,1200].find(n=>n/S.win*E>(slim?90:150))||1800;x.textAlign='center';x.fillStyle='#f3cfc4';for(let t=Math.ceil(t0/span)*span;t<t1;t+=span){const q=X(t);if(q>30&&q<E-20)x.fillText(clock(t).slice(0,5),q,H-14)}}}
 // the hill it stands on
 x.fillStyle='#050914';x.beginPath();x.moveTo(E-2,H);x.lineTo(E-2,my-mh*.1);x.lineTo(E+(W-E)*.18,my-mh*.045);x.lineTo(E+(W-E)*.5,my-mh*.02);x.lineTo(E+(W-E)*.86,my-mh*.035);x.lineTo(W,my-mh*.08);x.lineTo(W,H);x.fill();
 // the monster
 const alarm=S.fire.some(f=>f[1]==='critical'),news=S.ev.find(e=>e.big&&e.t<=t1&&e.c!=='ok'),fresh=news&&t1-news.t<75;S.shout+=((fresh?1:0)-S.shout)*(calm.matches?1:.05);
 const tx=tip?X(tip[0]):0,ty=tip?Y(tip[1]):0,blink=time%6.2,lid=blink<.16?Math.abs(blink-.08)/.08:1,eye=[mx,my-mh*.74],aim=S.hover!=null?[S.hover*E,ty]:[tx,ty],dx=aim[0]-eye[0],dy=aim[1]-eye[1],dl=Math.hypot(dx,dy)||1;S.look[0]+=(dx/dl-S.look[0])*.08;S.look[1]+=(dy/dl-S.look[1])*.08;
 // the cable from the curve to its waist is drawn first, so that the body covers its end
 const mo={x:mx,y:my,h:mh,t:time,look:S.look,lid,shout:S.shout,alarm,pulse:LINE[hu],still:calm.matches},plug=[mx-187*mh/1184,my-446*mh/1184];
 if(tip){const sag=Math.max(ty,plug[1])+34;x.beginPath();x.moveTo(tx,ty);x.bezierCurveTo(tx+(plug[0]-tx)*.35,sag,tx+(plug[0]-tx)*.6,sag,...plug);x.strokeStyle='#050914';x.lineWidth=11;x.stroke();x.strokeStyle=LINE[hu];x.lineWidth=4;x.stroke()}
 const at=MONSTER.draw(x,mo);
 if(tip){x.fillStyle='#050914';x.beginPath();x.arc(tx,ty,10,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(tx,ty,5,0,7);x.fill()}
 const say=$('lvsay');say.hidden=!fresh||slim;if(fresh&&!slim){say.textContent=SHORT(news.x)+' '+news.d;say.style.right=W-at.horn[0]+30+'px';say.style.top=at.horn[1]-22+'px'}
 if(S.hover!=null&&Y&&a?.length){const t=t0+S.hover*S.win,i=lastAt(a,t);if(i>=0){const j=a[i+1]&&a[i+1][0]-t<t-a[i][0]&&a[i+1][0]<=t1?i+1:i,q=X(a[j][0]),qy=Y(a[j][1]),pin=pins.find(p=>Math.abs(p.x-S.hover*E)<9);x.fillStyle='#050914';x.beginPath();x.arc(q,qy,9,0,7);x.fill();x.fillStyle=LINE[hu];x.beginPath();x.arc(q,qy,5,0,7);x.fill();const l=[clock(a[j][0])+' UTC   '+Z.f(a[j][1])+' '+Z.un(k),...(pin?[SHORT(pin.e.x)+' '+pin.e.d]:[])];x.font='14px Inter,"PingFang SC",system-ui,sans-serif';const w=Math.max(...l.map(n=>x.measureText(n).width))+24,b=Math.min(Math.max(8,q-w/2),Math.max(8,E-w)),h=l.length*21+12,top=Math.max(T-70,qy-h-46);x.fillStyle='#050914';x.fillRect(b,top,w,h);x.fillStyle=LINE[hu];x.fillRect(b,top+h-3,w,3);x.textAlign='left';l.forEach((n,i)=>{x.fillStyle=i?COL[pin.e.c]:'#fff3ec';x.fillText(n,b+12,top+22+i*21)})}}}
function spark(c,k){const W=c.clientWidth,H=c.clientHeight,r=devicePixelRatio||1,a=S.data[k];if(!W||!a?.length)return;if(c.width!==Math.round(W*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);const t1=edge(),t0=t1-S.win,v=a.slice(Math.max(0,lastAt(a,t0)),lastAt(a,t1)+1);if(v.length<2)return;const lo=Math.min(...v.map(p=>p[1])),hi=Math.max(...v.map(p=>p[1]));x.beginPath();v.forEach((p,i)=>x[i?'lineTo':'moveTo']((p[0]-t0)/S.win*W,hi>lo?H-5-(p[1]-lo)/(hi-lo)*(H-10):H/2));x.strokeStyle=getComputedStyle(c).color;x.lineWidth=3;x.lineJoin='round';x.stroke()}
let slow=0;
function frame(){if(!S.on)return;if(S.rep&&S.frozen==null&&now()-DELAY>S.rep.base+(snap.points-1)*60)rewind();S.raf=calm.matches?setTimeout(frame,1000):requestAnimationFrame(frame);if(!$('lvmain'))return;scene();S.jump=false;if(now()-slow>.25){slow=now();text()}}
function text(){const t=edge(),live=S.frozen==null&&!S.pan,newest=Math.max(0,...Object.values(S.data).map(a=>a.at(-1)?.[0]||0)),late=!S.rep&&newest&&newest<now()-DELAY,k=S.focus,g=groupOf(k),s=stat(k,t),span='过去 '+(S.rep?S.rep.step/60:1)+' 小时';
 $('lvdot').className=live&&!late&&!S.rep&&newest?'live':'';$('lvdot').textContent=!newest?'连接中':S.rep&&live?'历史回放':late&&live?'等待新样本':live?'直播中':S.frozen!=null?'已暂停':'回看中';$('lvgo').hidden=live;$('lvpause').textContent=S.frozen!=null?'继续':'暂停';$('lvclock').textContent=(S.rep?new Date(real(t)*1000).toISOString().slice(5,10)+' ':'')+clock(t)+' UTC';
 $('lvinfo').textContent=S.rep?'':S.err||(newest?`画面比现场晚约 ${Math.round((now()-t)/60)} 分钟，最新样本 ${clock(newest)} UTC，已收到 ${S.got} 次更新。`:'');$('lvinfo').className=S.err?'warn':'mut';const note=S.rep?`实时接口暂时读不到，正在回放 ${day()}起一天的公开快照，1 分钟播 ${S.rep.step/60} 分钟`:S.err;$('lverr').hidden=!note;$('lverr').textContent=note;
 S.fire=Object.entries(S.alerts).map(([n,a])=>{const ts=Object.keys(a.v).map(Number).filter(q=>q<=t);return[n.replace(/^Re8ch/,''),a.sev,ts.length?a.v[Math.max(...ts)]:0]}).filter(q=>q[2]).sort((p,q)=>(q[1]==='critical')-(p[1]==='critical')||q[2]-p[2]);
 $('lv').dataset.hue=hue(k);$('lvname').textContent=Z.mn(k);$('lvval').textContent=s?Z.f(s.v):'—';$('lvunit').textContent=Z.un(k);
 $('lvline').textContent=!s?'正在听第一声…':Math.abs(s.z)>=3?`比${span}的中位数${s.v>s.m?'高':'低'}${s.d==null?'':' '+Math.abs(s.d).toFixed(0)+'%'}，已经超出平时的波动。`:`在${span}的正常波动里。`;
 const chips=has(g),ck=chips.join()+k;if($('lvchips').dataset.k!==ck){$('lvchips').dataset.k=ck;$('lvchips').innerHTML=chips.length>1?chips.map(m=>`<button data-lf="${m}" aria-pressed="${m===k}">${Z.mn(m)}</button>`).join(''):''}
 for(const b of document.querySelectorAll('#lvglass button')){const n=b.dataset.lg2,m=n===g?k:first(n),q=stat(m,t),odd=G[n][2].filter(z=>Math.abs(stat(z,t)?.z||0)>=3);b.setAttribute('aria-pressed',n===g);b.querySelector('b').textContent=q?Z.f(q.v):'—';b.querySelector('.u').textContent=Z.un(m);b.querySelector('.n').textContent=odd.length?(odd.length===1?Z.mn(odd[0]):odd.length+' 项')+'波动异常':Z.mn(m);b.classList.toggle('odd',!!odd.length);spark(b.querySelector('canvas'),m)}
 const E=S.ev.filter(e=>e.t<=t),crit=S.fire.filter(f=>f[1]==='critical').length;$('lvmore').textContent=`${S.fire.length} 种告警在响`+(crit?`，${crit} 种严重`:'');if(S.rep)$('lvmore').textContent='这个画面怎么读';
 const key=JSON.stringify([E.length,E[0],S.fire]);if(key===S.shown)return;S.shown=key;const e=Z.esc;
 $('lvev').innerHTML=E.slice(0,40).map(v=>`<button class="evr" data-lt="${v.t}" data-lk="${v.k}"><span class="mut">${clock(v.t).slice(0,5)}</span><span style="color:${COL[v.c]}">${v.k==='alert'?'告警':'指标'}</span><span>${e(SHORT(v.x)).replace(/([a-z])([A-Z])/g,'$1<wbr>$2')} ${e(v.d)}</span></button>`).join('')||'<p class="mut">这段时间没有告警变化或指标突变。</p>';
 $('lvfire').innerHTML=S.fire.map(([n,v,c])=>`<tr><td class="l ${v==='critical'?'crit':'warn'}">${e(n)}</td><td>${c}</td></tr>`).join('')||`<tr><td class="l mut">${S.rep?'公开快照里不含告警':'没有在响的告警'}</td></tr>`}

const WIN=[900,1800,3600];
function wins(){const b=$('lvwin');if(b)b.innerHTML=WIN.map(k=>`<button data-lw="${k}" aria-pressed="${k===S.win}">${S.rep?k/60*S.rep.step/3600+' 小时':k/60+' 分钟'}</button>`).join('')}
function open(){Z=window.SIREN;Object.assign(S,{on:true,shown:'',y:{},jump:true,look:[-1,0],fire:[]});$('v').innerHTML=`<div id="lv"><div class="lvstage"><canvas id="lvmain" aria-label="当前指标的实时曲线。小怪兽站在最右边，代表现在。可拖动回看"></canvas>
 <div class="lvtop"><p id="lvname"></p><p class="lvnum"><b id="lvval">—</b> <span id="lvunit"></span></p><p id="lvline"></p><div id="lvchips"></div></div>
 <div id="lvsay" hidden></div><button id="lvmore" data-lv="drawer" aria-expanded="false" aria-controls="lvdrawer"></button>
 <aside id="lvdrawer" hidden><button data-lv="drawer" class="x">收起</button><h2>在响的告警</h2><table id="lvfire"></table><h2>刚才发生了什么</h2><div id="lvev"></div><h2>这个画面怎么读</h2><p class="mut">小怪兽站在“现在”，它腰上的线就是你正在看的指标。地面每一块玻璃是两个真实样本之间的一段，直播时是 1 分钟，菱形是告警开始、恢复或指标突变。有新的严重变化时，它会朝过去喊话。流量、延迟和 CPU 是 20 分钟滚动平均，每分钟更新一次，所以短尖峰会被抹平。</p><p id="lvinfo" class="mut"></p></aside>
 <div id="lvmsg" role="status" hidden></div></div>
 <div class="lvctl"><span id="lvdot">连接中</span><span id="lvclock"></span><button data-lv="pause" id="lvpause">暂停</button><button data-lv="go" id="lvgo" hidden>回到直播</button><span class="seg" id="lvwin"></span><span id="lverr" class="warn" hidden></span></div>
 <div id="lvglass">${Object.entries(G).map(([g,[n,h]])=>`<button data-lg2="${g}" data-hue="${h}"><span class="g">${n}</span><span class="w"><b>—</b> <span class="u"></span></span><span class="n"></span><canvas></canvas></button>`).join('')}</div></div>`;
 const m=$('lvmain');let d=null;const E=()=>{const W=m.clientWidth,H=m.clientHeight;return W<700?W-Math.min(H*.5,215)*.56:W-Math.min(H*.86,720)*.5};m.onpointerdown=e=>{d={x:e.clientX,p:S.pan};m.setPointerCapture(e.pointerId)};m.onpointerup=m.onpointercancel=()=>d=null;
 m.onpointermove=e=>{const b=m.getBoundingClientRect(),f=(e.clientX-b.left)/E();if(d){S.hover=null;S.pan=Math.max(0,Math.min(room(),d.p+(e.clientX-d.x)/E()*S.win));return}S.hover=f>=0&&f<=1?f:null};m.onpointerleave=()=>S.hover=null;
 cancelAnimationFrame(S.raf);clearTimeout(S.raf);wins();frame();connect()}
function close(){if(!S.on)return;S.on=false;cancelAnimationFrame(S.raf);clearTimeout(S.raf);clearTimeout(S.timer);turn++}
// how far back the picture can go with the samples it has
const room=()=>Math.max(0,head()-(S.data[S.focus]?.[0]?.[0]??head())-S.win);
const pick=k=>{S.focus=k;S.last[groupOf(k)]=k;S.jump=true;text()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-lv],[data-lw],[data-lf],[data-lt],[data-lg2]');if(!b||!S.on)return;const d=b.dataset;
 if(d.lf)pick(d.lf);else if(d.lg2)pick(first(d.lg2));else if(d.lw){S.win=+d.lw;S.pan=Math.min(S.pan,room());S.jump=true;document.querySelectorAll('[data-lw]').forEach(x=>x.setAttribute('aria-pressed',x===b))}
 else if(d.lt){if(Z.M[d.lk])pick(d.lk);S.pan=Math.max(0,Math.min(room(),head()-(+d.lt+S.win*.3)));S.jump=true}
 else if(d.lv==='drawer'){const o=$('lvdrawer').hidden;$('lvdrawer').hidden=!o;$('lvmore').setAttribute('aria-expanded',o)}
 else if(d.lv==='pause')S.frozen=S.frozen==null?head():null;else if(d.lv==='go'){S.frozen=null;S.pan=0;S.jump=true}else if(d.lv==='retry')connect()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.on)connect()});
window.LIVE={open,close,S};
}
