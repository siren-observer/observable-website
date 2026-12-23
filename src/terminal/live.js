"use strict";
// The live scene on every home page: polls the cluster aggregates and scrolls them like a broadcast.
// Its text comes from live-copy.mjs, embedded in the page by build.mjs.
// The picture runs DELAY seconds behind the clock, so each sample is already here when it reaches the right edge.
// When the live interface cannot be read it replays the public snapshot instead, and says so.
{
const $=i=>document.getElementById(i),L=JSON.parse($('live-copy').textContent),fill=(t,v)=>t.replace(/\{(\w+)\}/g,(_,k)=>v[k]??'');
const Z={...window.BASE,M:L.names,mn:m=>L.names[m]||m,un:m=>L.units[m]||''};
const DELAY=170,BACK=90*60,POLL=30000;let STEP=60;
const e=Z.esc; // the copy is plain text, so everything put into markup goes through this
const S={on:false,rep:null,data:{},alerts:{},ev:[],focus:'api_rps',win:900,last:{},pan:0,frozen:null,hover:null,y:{},timer:0,raf:0,got:0,err:'',shown:'',who:0,life:LEGEND.life(),poke:0,cut:0,words:0,picked:false,sharp:1.5,drawn:0,pace:0};
const now=()=>Date.now()/1000,calm=matchMedia('(prefers-reduced-motion: reduce)');
const head=()=>S.frozen??now()-DELAY,edge=()=>head()-S.pan;
// in a replay one minute on screen is one snapshot step, and the clock shows the snapshot's own time
const real=t=>S.rep?S.rep.start+(t-S.rep.base)/60*S.rep.step:t;
const clock=t=>new Date(real(t)*1000).toISOString().slice(11,S.rep?16:19);
const day=()=>new Date(S.rep.start*1000).toLocaleDateString(L.locale,{timeZone:'UTC',month:'long',day:'numeric'});

// ---- data
function takeMetrics(doc){let n=0;STEP=doc.window.stepSeconds;for(const s of doc.series){const k=s.metric;if(!Z.M[k])continue;const old=S.data[k]||[],v=s.values.filter(p=>Number.isFinite(p[1]));if(!v.length)continue;
  // later answers correct the newest points, because some targets report late
  S.data[k]=old.filter(p=>p[0]<v[0][0]).concat(v,old.filter(p=>p[0]>v.at(-1)[0])).filter(p=>p[0]>now()-BACK-600);n+=v.length}
 if(!n)throw Error('empty');S.got++;S.err=''}
function takeAlerts(doc){if(!doc)return;const{start,end,stepSeconds}=doc.window,g={};for(const s of doc.series){const{alertname:k,severity:sev}=s.labels;if(!k||k.endsWith('Watchdog')||sev==='info')continue;g[k]={sev,v:Object.fromEntries(s.values)}}
 for(const k of new Set([...Object.keys(S.alerts),...Object.keys(g)])){const a=S.alerts[k]||={sev:g[k].sev,v:{}};for(let t=start;t<=end;t+=stepSeconds)a.v[t]=g[k]?.v[t]??0;for(const t in a.v)if(t<now()-BACK-600)delete a.v[t]}
 const sum={};for(const a of Object.values(S.alerts))for(const t in a.v)sum[t]=(sum[t]||0)+a.v[t];S.data.alerts=Object.entries(sum).map(([t,v])=>[+t,v]).sort((a,b)=>a[0]-b[0])}
// alert count changes, and samples far outside the trailing hour
function scan(){const E=[];for(const[k,a]of Object.entries(S.alerts)){const ts=Object.keys(a.v).map(Number).sort((x,y)=>x-y);if(!ts.length)continue;let c=a.v[ts[0]];for(let i=1;i<ts.length-1;i++){const v=a.v[ts[i]];if(v!==c&&a.v[ts[i+1]]===v){E.push({t:ts[i],k:'alert',c:v>c?(a.sev==='critical'?'crit':'warn'):'ok',x:k.replace(/^Re8ch/,''),big:c===0||v===0,d:c===0?fill(L.start,{n:v>1?' × '+v:''}):v===0?L.recovered:c+' → '+v});c=v}}}
 for(const[k,a]of Object.entries(S.data)){let out=false;if(k==='alerts')continue;for(let i=20;i<a.length;i++){const b=a.slice(Math.max(0,i-60),i).map(p=>p[1]),m=Z.med(b),s=1.4826*Z.med(b.map(x=>Math.abs(x-m)));if(!(s>Math.abs(m)*.005))continue;const z=(a[i][1]-m)/s;if(!out&&Math.abs(z)>5){out=true;E.push({t:a[i][0],k,c:'move',big:true,x:Z.mn(k),d:fill(z>0?L.rose:L.fell,{v:Z.f(a[i][1])+' '+Z.un(k)})})}else if(Math.abs(z)<3)out=false}}
 S.ev=E.sort((a,b)=>b.t-a.t)}
const lastAt=(a,t)=>{let l=0,h=a.length-1,r=-1;while(l<=h){const m=l+h>>1;if(a[m][0]<=t){r=m;l=m+1}else h=m-1}return r};

let turn=0,snap;
async function read(){const[m,a]=await SOURCE.live();if(S.rep){S.rep=null;S.data={};S.alerts={};S.y={};S.pan=0;S.frozen=null;S.shown=''}takeMetrics(m);takeAlerts(a);scan();wins()}
async function connect(){const me=++turn;clearTimeout(S.timer);S.err='';if(!Object.keys(S.data).length)state(L.connecting);
 try{await read()}catch{if(me!==turn||!S.on)return;if(!S.got)await replay();else S.err=L.readFailed}
 if(me!==turn||!S.on)return;if(Object.keys(S.data).length)state('');S.timer=setTimeout(connect,S.rep?POLL*2:POLL)}
async function replay(){if(S.rep)return;try{snap||=await SOURCE.snapshot();rewind();wins()}catch{fail(L.nothing)}}
// place the snapshot so that a good part of it has already gone by, then let it run
function rewind(){STEP=60;S.rep={base:Math.floor((now()-DELAY-snap.points*36)/300)*300,start:Date.parse(snap.start)/1000,step:snap.stepSeconds};S.data={};S.alerts={};S.y={};S.shown='';for(const s of snap.series)if(Z.M[s.id])S.data[s.id]=s.values.map((v,i)=>[S.rep.base+i*60,v]).filter(p=>Number.isFinite(p[1]));if(!S.data[S.focus])S.focus='api_rps';scan()}
function state(t){const b=$('lvmsg');if(b){b.hidden=!t;b.textContent=t}}
function fail(t){state(t);const b=$('lvmsg');if(!b)return;b.append(document.createElement('br'));const x=document.createElement('button');x.dataset.lv='retry';x.textContent=L.retry;b.append(x)}

// ---- four buttons, one per kind of signal, one colour each
const G={flow:[L.groups.flow,'blue',['api_rps','net_rx','net_tx','logs']],err:[L.groups.err,'red',['alerts','restarts']],lat:[L.groups.lat,'yellow',['api_p99']],res:[L.groups.res,'green',['cpu','mem','disk_w']]};
const has=g=>G[g][2].filter(m=>S.data[m]),first=g=>S.data[S.last[g]]?S.last[g]:has(g)[0]||G[g][2][0];
const LINE={blue:'#3aa2ff',red:'#ff6a5e',yellow:'#ffd21f',green:'#2ed47c'};
const groupOf=k=>Object.keys(G).find(g=>G[g][2].includes(k)),hue=k=>G[groupOf(k)][1];
const COL={crit:'#ff5a4c',warn:'#ffb020',ok:'#2ed47c',move:'#fff3ec'},SHORT=x=>x.replace(/^Siren/,'');
function stat(k,t){const a=S.data[k],i=a?lastAt(a,t):-1;if(i<0)return null;const h=a.slice(Math.max(0,i-60),i+1).map(p=>p[1]),m=Z.med(h),s=1.4826*Z.med(h.map(x=>Math.abs(x-m))),v=a[i][1];return{v,m,d:m?(v-m)/Math.abs(m)*100:null,z:s>Math.abs(m)*.005?(v-m)/s:0,at:a[i][0]}}

// ---- the scene: the creature stands at "now" and the metric is the wire that ends in it
const KEEP='siren-scene',CAST=LEGEND.list,recall=()=>{try{const v=localStorage.getItem(KEEP);return Math.max(0,CAST.findIndex(m=>m.id===v))}catch{return 0}};
// U = pixels per scene unit, c = where the creature stands, E = the x of "now"
const place=(W,H)=>{const slim=W<700,top=slim?H*.4:0,U=(H-top)/1000,c=W-U*(slim?250:400);return{slim,top,U,c,E:c-U*(slim?200:330)}};
const mixUp=()=>S.jump||calm.matches?1:.15;
function scene(dt){const c=$('lvmain'),W=c.clientWidth,H=c.clientHeight,r=Math.min(devicePixelRatio||1,S.sharp);if(!W||!H)return;if(c.width!==Math.round(W*r)||c.height!==Math.round(H*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}
 const x=c.getContext('2d'),{slim,top,U,c:cx,E}=place(W,H),still=calm.matches,k=S.focus,a=S.data[k],hu=hue(k),T=slim?H*.44:Math.min(H*.6,Math.max(190,H*.34,S.words)),floor=top+U*745,t1=edge(),t0=t1-S.win,X=t=>(t-t0)/S.win*E,ink='#050106';let tip,Y,y,pts=[],pins=[],beat=0;
 if(a?.length){const i0=Math.max(0,lastAt(a,t0)),i1=lastAt(a,t1);if(i1>=0){const nx=a[i1+1],vis=a.slice(i0,i1+1),gap=nx&&nx[0]-a[i1][0]<=STEP*3;tip=gap?[t1,a[i1][1]+(nx[1]-a[i1][1])*(t1-a[i1][0])/(nx[0]-a[i1][0])]:a[i1];if(S.frozen==null&&!still)beat=Math.max(0,1-(t1-a[i1][0])/1.6);
  let lo=1/0,hi=-1/0;for(const p of[...vis,tip]){lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1])}if(lo>=0&&lo<hi*.6)lo=0;const pad=(hi-lo)*.1||Math.abs(hi)*.05||1;lo=lo===0?0:lo-pad;hi+=pad;y=S.y[k]||=[lo,hi];const u=mixUp();y[0]+=(lo-y[0])*u;y[1]+=(hi-y[1])*u;Y=v=>T+(y[1]-v)/(y[1]-y[0])*(floor-T);pts=[...vis,...(gap?[tip]:[])];
  for(const e of S.ev)if(e.big&&e.t>=t0&&e.t<=t1&&(e.k==='alert'||e.k===k)){const i=lastAt(a,e.t),p=a[i],q=a[i+1];if(!p)continue;const v=q?p[1]+(q[1]-p[1])*(e.t-p[0])/(q[0]-p[0]):p[1];pins.push({e,x:X(e.t),y:Y(v)})}}}
 // asleep, on its feet while something critical is firing, fully awake for a new severe change or when touched
 const alarm=S.fire.some(f=>f[1]==='critical'),news=S.ev.find(e=>e.big&&e.t<=t1&&e.c!=='ok'),fresh=news&&t1-news.t<75,goal=fresh||now()<S.poke?1:alarm?.58:0;if(still){S.life.up=goal;S.life.hit=null}else LEGEND.step(S.life,S.quick?1:goal,S.quick?dt*6:dt);
 const tx=tip?X(tip[0]):0,ty=tip?Y(tip[1]):0,aim=S.hover!=null?[S.hover*E,ty]:[tx,ty],dx=aim[0]-cx,dy=aim[1]-top-U*230,dl=Math.hypot(dx,dy)||1;if(still)S.look=[-1,0];else{S.look[0]+=(dx/dl-S.look[0])*.15;S.look[1]+=(dy/dl-S.look[1])*.15}
 const chart=plug=>{if(!tip)return;x.setTransform(r,0,0,r,0,0);const px=plug[0]/r,py=plug[1]/r;
  x.save();x.beginPath();x.rect(0,0,E+1,H);x.clip();x.lineJoin='round';x.lineCap='round';
  // the dark under the wire keeps it readable on every sky; each post stands on one real sample
  const runs=[];for(const p of pts){const l=runs.at(-1);if(l&&p[0]-l.at(-1)[0]<=STEP*3)l.push(p);else runs.push([p])}
  const f=x.createLinearGradient(E-Math.min(150,E*.3),0,E,0);f.addColorStop(0,'#050106c4');f.addColorStop(1,'#05010600');x.fillStyle=f;for(const l of runs){x.beginPath();x.moveTo(X(l[0][0]),H);for(const p of l)x.lineTo(X(p[0]),Y(p[1]));x.lineTo(X(l.at(-1)[0]),H);x.fill()}
  if(STEP/S.win*E>9){x.strokeStyle=LINE[hu];x.globalAlpha=.2;x.lineWidth=1;x.beginPath();for(const p of pts)if(p!==tip){const q=X(p[0]);x.moveTo(q,Y(p[1])+5);x.lineTo(q,H)}x.stroke();x.globalAlpha=1}
  for(const p of pins){x.strokeStyle=COL[p.e.c];x.lineWidth=1.5;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(p.x,p.y-30);x.stroke()}
  x.beginPath();for(const l of runs)l.forEach((p,i)=>x[i?'lineTo':'moveTo'](X(p[0]),Y(p[1])));x.strokeStyle=ink;x.lineWidth=9;x.stroke();x.strokeStyle=LINE[hu];x.lineWidth=3.5;x.stroke();
  for(const p of pins){x.save();x.translate(p.x,p.y-34);x.rotate(Math.PI/4);x.fillStyle=ink;x.fillRect(-8,-8,16,16);x.fillStyle=COL[p.e.c];x.fillRect(-5,-5,10,10);x.restore()}
  x.restore();
  // from "now" the wire hangs slack and runs into the creature; a new sample travels along it as a light
  const w=px-tx,sag=Math.max(ty,py)+U*46,B=[[tx,ty],[tx+w*.35,sag],[tx+w*.65,sag],[px,py]];x.lineCap='round';x.beginPath();x.moveTo(...B[0]);x.bezierCurveTo(...B[1],...B[2],...B[3]);x.strokeStyle=ink;x.lineWidth=9;x.stroke();x.strokeStyle=LINE[hu];x.lineWidth=3.5;x.stroke();
  if(beat>0){const q=1-beat,b=i=>(1-q)**3*B[0][i]+3*(1-q)**2*q*B[1][i]+3*(1-q)*q*q*B[2][i]+q**3*B[3][i],g=x.createRadialGradient(b(0),b(1),0,b(0),b(1),22);g.addColorStop(0,'#fff');g.addColorStop(.3,LINE[hu]);g.addColorStop(1,LINE[hu]+'00');x.fillStyle=g;x.fillRect(b(0)-22,b(1)-22,44,44)}
  x.fillStyle=ink;x.beginPath();x.arc(tx,ty,9,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(tx,ty,4.5,0,7);x.fill()};
 x.setTransform(1,0,0,1,0,0);const at=LEGEND.draw(x,CAST[S.who],{W:c.width,H:c.height,top:top*r,t:still?2.6:performance.now()/1000,up:S.life.up,hit:S.life.hit,beat:beat>0&&beat<.35?beat/.35:0,look:S.look,still,cx:cx/W,chart}).map(v=>v/r);S.eye=[at[0],at[1]+U*12,U*(CAST[S.who].id==='tower'?58:70)];x.setTransform(r,0,0,r,0,0);
 // reading aids sit in front of the film: three levels, a few clock marks, and the exact sample under the pointer
 x.font='13px Inter,"PingFang SC",system-ui,sans-serif';if(tip){x.textAlign='left';const box=document.querySelector('.lvtop'),under=S.words||(box?box.offsetTop+box.offsetHeight:0),raw=(y[1]-y[0])/3,m=10**Math.floor(Math.log10(raw)),st=[1,2,5,10].map(n=>n*m).find(n=>n>=raw);for(let v=Math.ceil(y[0]/st)*st;v<=y[1];v+=st){const q=Y(v);if(q>floor+1)continue;const l=Z.f(+v.toPrecision(6));x.strokeStyle='#fff3ec1c';x.lineWidth=1;x.beginPath();x.moveTo(0,q);x.lineTo(E,q);x.stroke();if(q-20<under)continue;x.lineWidth=4;x.strokeStyle='#050106cc';x.strokeText(l,14,q-6);x.fillStyle='#f3cfc4';x.fillText(l,14,q-6)}
  const span=[60,120,300,600,900,1200].find(n=>n/S.win*E>(slim?90:150))||1800;x.textAlign='center';x.lineWidth=4;x.strokeStyle='#050106cc';for(let t=Math.ceil(t0/span)*span;t<t1;t+=span){const q=X(t),l=clock(t).slice(0,5);if(q>30&&q<E-20){x.strokeText(l,q,H-14);x.fillStyle='#f3cfc4';x.fillText(l,q,H-14)}}}
 const say=$('lvsay');say.hidden=!fresh||slim;if(fresh&&!slim){say.textContent=SHORT(news.x)+' '+news.d;say.style.right=W-at[0]+U*190+'px';say.style.top=at[1]-22+'px'}
 if(S.hover!=null&&Y){const t=t0+S.hover*S.win,i=lastAt(a,t);if(i>=0){const j=a[i+1]&&a[i+1][0]-t<t-a[i][0]&&a[i+1][0]<=t1?i+1:i,q=X(a[j][0]),qy=Y(a[j][1]),pin=pins.find(p=>Math.abs(p.x-S.hover*E)<9);x.fillStyle=ink;x.beginPath();x.arc(q,qy,9,0,7);x.fill();x.fillStyle=LINE[hu];x.beginPath();x.arc(q,qy,5,0,7);x.fill();const l=[clock(a[j][0])+' UTC   '+Z.f(a[j][1])+' '+Z.un(k),...(pin?[SHORT(pin.e.x)+' '+pin.e.d]:[])];x.font='14px Inter,"PingFang SC",system-ui,sans-serif';const w=Math.max(...l.map(n=>x.measureText(n).width))+24,b=Math.min(Math.max(8,q-w/2),Math.max(8,E-w)),h=l.length*21+12,up=Math.max(T-70,qy-h-46);x.fillStyle=ink;x.fillRect(b,up,w,h);x.fillStyle=LINE[hu];x.fillRect(b,up+h-3,w,3);x.textAlign='left';l.forEach((n,i)=>{x.fillStyle=i?COL[pin.e.c]:'#fff3ec';x.fillText(n,b+12,up+22+i*21)})}}
 // changing scene is a cut to black that fades
 const cut=still?0:1-(performance.now()-S.cut)/600;if(cut>0){x.fillStyle=`rgba(5,1,6,${cut})`;x.fillRect(0,0,W,H)}}
function spark(c,k){const W=c.clientWidth,H=c.clientHeight,r=devicePixelRatio||1,a=S.data[k];if(!W||!a?.length)return;if(c.width!==Math.round(W*r)){c.width=Math.round(W*r);c.height=Math.round(H*r)}const x=c.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,W,H);const t1=edge(),t0=t1-S.win,v=a.slice(Math.max(0,lastAt(a,t0)),lastAt(a,t1)+1);if(v.length<2)return;const lo=Math.min(...v.map(p=>p[1])),hi=Math.max(...v.map(p=>p[1]));x.beginPath();v.forEach((p,i)=>x[i?'lineTo':'moveTo']((p[0]-t0)/S.win*W,hi>lo?H-5-(p[1]-lo)/(hi-lo)*(H-10):H/2));x.strokeStyle=getComputedStyle(c).color;x.lineWidth=3;x.lineJoin='round';x.stroke()}
let slow=0;
// 30 frames a second are enough for a film; a machine that cannot keep up gets fewer pixels
function frame(){if(!S.on)return;S.raf=calm.matches?setTimeout(frame,1000):requestAnimationFrame(frame);const n=performance.now(),dt=n-S.drawn;if(dt<30||S.rest||!$('lvmain'))return;S.drawn=n;if(dt<400){S.pace+=(dt-S.pace)*.05;if(S.pace>60&&S.sharp>1){S.sharp=1;S.pace=0}}
 if(S.rep&&S.frozen==null&&now()-DELAY>S.rep.base+(snap.points-1)*60)rewind();scene(Math.min(dt,100)/1000);S.jump=false;if(now()-slow>.25){slow=now();text()}}
function text(){const box=document.querySelector('.intro');S.words=box&&getComputedStyle(box).position==='absolute'?box.offsetTop+box.offsetHeight+10:0;const t=edge(),live=S.frozen==null&&!S.pan,newest=Math.max(0,...Object.values(S.data).map(a=>a.at(-1)?.[0]||0)),late=!S.rep&&newest&&newest<now()-DELAY,k=S.focus,g=groupOf(k),s=stat(k,t),h=S.rep?S.rep.step/60:1;
 $('lvdot').className=live&&!late&&!S.rep&&newest?'live':'';$('lvdot').textContent=!newest?L.dot.wait:S.rep&&live?L.dot.replay:late&&live?L.dot.late:live?L.dot.live:S.frozen!=null?L.dot.paused:L.dot.back;$('lvgo').hidden=live;$('lvpause').textContent=S.frozen!=null?L.resume:L.pause;$('lvclock').textContent=(S.rep?new Date(real(t)*1000).toISOString().slice(5,10)+' ':'')+clock(t)+' UTC';
 $('lvinfo').textContent=S.rep?'':S.err||(newest?fill(L.info,{m:Math.round((now()-t)/60),t:clock(newest),n:S.got}):'');$('lvinfo').className=S.err?'warn':'mut';const note=S.rep?fill(L.replaying,{day:day(),m:S.rep.step/60}):S.err;$('lverr').hidden=!note;$('lverr').textContent=note;
 S.fire=Object.entries(S.alerts).map(([n,a])=>{const ts=Object.keys(a.v).map(Number).filter(q=>q<=t);return[n.replace(/^Re8ch/,''),a.sev,ts.length?a.v[Math.max(...ts)]:0]}).filter(q=>q[2]).sort((p,q)=>(q[1]==='critical')-(p[1]==='critical')||q[2]-p[2]);
 $('lv').dataset.hue=hue(k);$('lvname').textContent=Z.mn(k);$('lvval').textContent=s?Z.f(s.v):'—';$('lvunit').textContent=Z.un(k);
 $('lvline').textContent=!s?L.listening:Math.abs(s.z)>=3&&s.d!=null?fill(s.v>s.m?L.high:L.low,{h,d:Math.abs(s.d).toFixed(0)+'%'}):fill(L.normal,{h});
 const chips=has(g),ck=chips.join()+k+S.picked;if($('lvchips').dataset.k!==ck){$('lvchips').dataset.k=ck;$('lvchips').innerHTML=S.picked&&chips.length>1?chips.map(m=>`<button data-lf="${e(m)}" aria-pressed="${m===k}">${e(Z.mn(m))}</button>`).join(''):''}
 for(const b of document.querySelectorAll('#lvglass button')){const n=b.dataset.lg2,m=n===g?k:first(n),q=stat(m,t),odd=G[n][2].filter(z=>Math.abs(stat(z,t)?.z||0)>=3);b.setAttribute('aria-pressed',n===g);b.querySelector('b').textContent=q?Z.f(q.v):'—';b.querySelector('.u').textContent=Z.un(m);b.querySelector('.n').textContent=odd.length?odd.length===1?fill(L.odd,{x:Z.mn(odd[0])}):fill(L.oddMany,{n:odd.length}):Z.mn(m);b.classList.toggle('odd',!!odd.length);spark(b.querySelector('canvas'),m)}
 const E=S.ev.filter(e=>e.t<=t),crit=S.fire.filter(f=>f[1]==='critical').length;$('lvmore').textContent=fill(L.firing,{n:S.fire.length})+(crit?fill(L.critical,{n:crit}):'');if(S.rep)$('lvmore').textContent=L.how;
 const key=JSON.stringify([E.length,E[0],S.fire]);if(key===S.shown)return;S.shown=key;
 $('lvev').innerHTML=E.slice(0,40).map(v=>`<button class="evr" data-lt="${v.t}" data-lk="${e(v.k)}"><span class="mut">${clock(v.t).slice(0,5)}</span><span style="color:${COL[v.c]}">${e(v.k==='alert'?L.kindAlert:L.kindMetric)}</span><span>${e(SHORT(v.x)).replace(/([a-z])([A-Z])/g,'$1<wbr>$2')} ${e(v.d)}</span></button>`).join('')||'<p class="mut">'+e(L.noEvents)+'</p>';
 $('lvfire').innerHTML=S.fire.map(([n,v,c])=>`<tr><td class="l ${v==='critical'?'crit':'warn'}">${e(n)}</td><td>${c}</td></tr>`).join('')||`<tr><td class="l mut">${e(S.rep?L.noAlertsReplay:L.noAlerts)}</td></tr>`}

const WIN=[900,1800,3600];
function wins(){const b=$('lvwin');if(b)b.innerHTML=WIN.map(k=>`<button data-lw="${k}" aria-pressed="${k===S.win}">${e(S.rep?fill(L.hours,{n:k/60*S.rep.step/3600}):fill(L.minutes,{n:k/60}))}</button>`).join('')}
function cast(){const m=CAST[S.who];document.querySelectorAll('[data-ls]').forEach((b,i)=>b.setAttribute('aria-pressed',i===S.who));$('lvtale').textContent=L.cast[m.id][1];$('lvmain').setAttribute('aria-label',fill(L.aria,{name:L.cast[m.id][0]}))}
function open(){Object.assign(S,{on:true,shown:'',y:{},jump:true,look:[-1,0],fire:[],who:recall(),life:LEGEND.life(),poke:0,cut:performance.now()});$('v').innerHTML=`<div id="lv"><div class="lvstage"><canvas id="lvmain" role="img"></canvas>
 <div class="lvtop"><p id="lvname"></p><p class="lvnum"><b id="lvval">—</b> <span id="lvunit"></span></p><p id="lvline"></p><div id="lvchips"></div></div>
 <div id="lvsay" hidden></div><button id="lvmore" data-lv="drawer" aria-expanded="false" aria-controls="lvdrawer"></button>
 <aside id="lvdrawer" hidden><button data-lv="drawer" class="x">${e(L.close)}</button><h2>${e(L.firingHead)}</h2><table id="lvfire"></table><h2>${e(L.eventsHead)}</h2><div id="lvev"></div>
 <h2>${e(L.viewHead)}</h2><div class="seg" role="group" aria-label="${e(L.who)}">${CAST.map((m,i)=>`<button data-ls="${i}">${e(L.cast[m.id][0])}</button>`).join('')}</div><p id="lvtale" class="mut"></p><div class="seg" id="lvwin" role="group" aria-label="${e(L.range)}"></div>
 <h2>${e(L.how)}</h2>${L.read.map(p=>`<p class="mut">${e(p)}</p>`).join('')}<p id="lvinfo" class="mut"></p></aside>
 <div id="lvmsg" role="status" hidden></div></div>
 <div class="lvctl"><span id="lvdot">${e(L.dot.wait)}</span><span id="lvclock"></span><button data-lv="pause" id="lvpause">${e(L.pause)}</button><button data-lv="go" id="lvgo" hidden>${e(L.toLive)}</button><span id="lverr" class="warn" hidden></span></div>
 <div id="lvglass">${Object.entries(G).map(([g,[n,h]])=>`<button data-lg2="${e(g)}" data-hue="${e(h)}"><span class="g">${e(n)}</span><span class="w"><b>—</b> <span class="u"></span></span><span class="n"></span><canvas></canvas></button>`).join('')}</div></div>`;
 const m=$('lvmain');let d=null;const E=()=>place(m.clientWidth,m.clientHeight).E;m.onpointerdown=e=>{d={x:e.clientX,y:e.clientY,p:S.pan};m.setPointerCapture(e.pointerId)};m.onpointercancel=()=>d=null;m.onpointerup=e=>{if(d&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<6&&e.clientX-m.getBoundingClientRect().left>E())S.poke=now()+8;d=null};
 m.onpointermove=e=>{const b=m.getBoundingClientRect(),f=(e.clientX-b.left)/E();if(d){S.hover=null;S.pan=Math.max(0,Math.min(room(),d.p+(e.clientX-d.x)/E()*S.win));return}S.hover=f>=0&&f<=1?f:null};m.onpointerleave=()=>S.hover=null;
 cancelAnimationFrame(S.raf);clearTimeout(S.raf);wins();cast();frame();connect()}
// how far back the picture can go with the samples it has
const room=()=>Math.max(0,head()-(S.data[S.focus]?.[0]?.[0]??head())-S.win);
const pick=k=>{S.focus=k;S.last[groupOf(k)]=k;S.jump=true;text()};
document.addEventListener('click',e=>{const b=e.target.closest('[data-lv],[data-lw],[data-lf],[data-lt],[data-lg2],[data-ls]');if(!b||!S.on)return;const d=b.dataset;
 if(d.ls){S.who=CAST[d.ls]?+d.ls:0;S.cut=performance.now();S.life=LEGEND.life();try{localStorage.setItem(KEEP,CAST[S.who].id)}catch{}cast()}else if(d.lf)pick(d.lf);else if(d.lg2){S.picked=true;pick(first(d.lg2))}else if(d.lw){S.win=+d.lw;S.pan=Math.min(S.pan,room());S.jump=true;document.querySelectorAll('[data-lw]').forEach(x=>x.setAttribute('aria-pressed',x===b))}
 else if(d.lt){if(Z.M[d.lk])pick(d.lk);S.pan=Math.max(0,Math.min(room(),head()-(+d.lt+S.win*.3)));S.jump=true}
 else if(d.lv==='drawer'){const o=$('lvdrawer').hidden;$('lvdrawer').hidden=!o;$('lvmore').setAttribute('aria-expanded',o)}
 else if(d.lv==='pause')S.frozen=S.frozen==null?head():null;else if(d.lv==='go'){S.frozen=null;S.pan=0;S.jump=true}else if(d.lv==='retry')connect()});
// for home.js: where the mouth is, stop drawing while another screen shows, and wake up at once
window.LIVE={eye:()=>S.eye&&[...S.eye],rest:v=>{S.rest=v},wake:v=>{S.quick=v}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.on)connect()});
open();
}
