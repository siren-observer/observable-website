"use strict";
// Three original urban-legend creatures for Siren, drawn as found footage. Scene units: height 1000, ground at 905.
// Everything that moves is driven by the caller: `up` wakes the creature, `beat` marks a new sample, `chart` draws the real curve.
window.LEGEND=(()=>{
const TAU=Math.PI*2,mix=(a,b,k)=>a+(b-a)*k,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ease=k=>k*k*(3-2*k);
const rnd=s=>{let a=s;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const INK='#070205';let x,U,TOP=0;
// Motion. `up` runs evenly from 0 to 1; every part takes its own slice of it, so a creature wakes joint by joint.
const seg=(u,a,b)=>ease(cl((u-a)/(b-a))),snap=(u,a,b)=>{const k=cl((u-a)/(b-a));return k<=0?0:k>=1?1:1-Math.pow(1-k,3)*Math.cos(k*7.5)};
// while it hides, something is wrong for two seconds out of every nineteen
const odd=(o,at)=>{if(o.still||o.up>.5)return 0;const q=(o.t+at)%19;return ease(cl((q-14)/.25))*ease(cl((16.6-q)/.9))};
// the blow when it has fully woken: a short push of the camera and one ring that leaves the frame
const hitOf=o=>o.still||o.hit==null||o.hit>3?0:Math.exp(-o.hit*2.6);
const shock=(o,a,b,c)=>{if(o.still||o.hit==null||o.hit>1.8)return;const p=o.hit/1.8;x.globalAlpha=(1-p)**1.5*.6;x.beginPath();x.arc(a,b,90+ease(cl(p))*1700,0,TAU);x.lineWidth=26*(1-p)+2;x.strokeStyle=c;x.stroke();x.globalAlpha=1};
const rings=(o,a,b,k,c)=>{if(k<=0)return;for(let i=0;i<4;i++){const p=((o.still?.4:o.t*.5)+i/4)%1;x.globalAlpha=(1-p)*k*.38;x.beginPath();x.arc(a,b,95+p*540,0,TAU);x.lineWidth=2+7*(1-p);x.strokeStyle=c;x.stroke()}x.globalAlpha=1};
const poly=p=>{x.beginPath();p.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a,b))};
const bez=(p,q)=>{const n=p.length-1;let r=p.map(v=>v.slice());for(let k=n;k>0;k--)for(let i=0;i<k;i++)r[i]=[mix(r[i][0],r[i+1][0],q),mix(r[i][1],r[i+1][1],q)];return r[0]};
const run=(p,n=26)=>Array.from({length:n+1},(_,i)=>bez(p,i/n));
// a limb: tapered, with knuckles where the bone shows; the edge facing the light gets a thin rim
function limb(p,w0,w1,c=INK,rim,knots=[],n=26){const s=run(p,n),L=[],Rr=[];s.forEach(([a,b],i)=>{const q=i/n,[c1,d]=s[Math.min(n,i+1)],[e,f]=s[Math.max(0,i-1)],l=Math.hypot(c1-e,d-f)||1;let w=mix(w0,w1,q)/2;for(const k of knots)w*=1+.75*Math.exp(-(((q-k)/.035)**2));L.push([a-(d-f)/l*w,b+(c1-e)/l*w]);Rr.push([a+(d-f)/l*w,b-(c1-e)/l*w])});
 poly([...L,...Rr.reverse()]);x.closePath();x.fillStyle=c;x.fill();if(rim){poly(rim[1]>0?L:Rr);x.strokeStyle=rim[0];x.lineWidth=Math.abs(rim[1]);x.stroke()}return s}
const glow=(a,b,r,c,k=1)=>{const g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,`rgba(${c},${k})`);g.addColorStop(.35,`rgba(${c},${k*.38})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(a-r,b-r,r*2,r*2)};
// a siren mouth. ang = where it points, f = 0 side view .. 1 straight at you, gape 0..1
function maw(a,b,ang,len,r,f,gape,o={}){const ca=Math.cos(ang),sa=Math.sin(ang),l=len*(1-f*.72),mx=a+ca*l,my=b+sa*l,th=o.thin||.16;x.save();
 poly([[a-sa*r*th,b+ca*r*th],[mx-ca*l*.35-sa*r*.34,my-sa*l*.35+ca*r*.34],[mx-sa*r,my+ca*r],[mx+sa*r,my-ca*r],[mx-ca*l*.35+sa*r*.34,my-sa*l*.35-ca*r*.34],[a+sa*r*th,b-ca*r*th]]);x.closePath();x.fillStyle=o.c||INK;x.fill();
 x.translate(mx,my);x.rotate(ang);const rx=r*mix(.2,1,f);x.beginPath();x.ellipse(0,0,rx,r,0,0,TAU);x.fillStyle=o.lip||'#1b080b';x.fill();x.lineWidth=r*.055;x.strokeStyle=o.rim||'#6d1d1a';x.stroke();
 x.beginPath();x.ellipse(0,0,rx*.88,r*.88,0,0,TAU);x.clip();const g=x.createRadialGradient(0,0,0,0,0,r*.88);const h=gape;g.addColorStop(0,`rgba(${mix(12,255,h)|0},${mix(3,150,h*h)|0},${mix(5,92,h*h)|0},1)`);g.addColorStop(.1,`rgba(${mix(12,196,h)|0},${mix(3,34,h)|0},${mix(5,24,h)|0},1)`);g.addColorStop(.3,`rgba(${mix(10,74,h)|0},6,9,1)`);g.addColorStop(.62,`rgba(${mix(9,38,h)|0},3,6,1)`);g.addColorStop(1,'#0a0306');x.scale(Math.max(.2,rx/r),1);x.fillStyle=g;x.fillRect(-r,-r,2*r,2*r);
 // ribs of the horn, then two rows of teeth that belong to someone
 x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=r*.035;for(const k of[.36,.5,.64]){x.beginPath();x.arc(0,0,r*k,0,TAU);x.stroke()}
 const n=o.n||20;for(let row=0;row<2;row++)for(let i=0;i<n-row*5;i++){const m=n-row*5,q=i/m*TAU+row*.2,jag=.75+.5*Math.abs(Math.sin(i*12.9+row*7)),R0=r*(row?.62:.86),tl=r*(row?.12:.2)*jag*mix(.35,1,h),tw=R0*Math.PI/m*.82;x.save();x.rotate(q);x.translate(R0,0);x.beginPath();x.moveTo(0,-tw);x.quadraticCurveTo(-tl*.9,-tw*.8,-tl,0);x.quadraticCurveTo(-tl*.9,tw*.8,0,tw);x.closePath();const b=mix(.16,1,h)*(row?.6:1);x.fillStyle=`rgb(${215*b|0},${186*b|0},${150*b|0})`;x.fill();x.restore()}
 x.restore();return[mx,my]}
const cone=(a,b,ang,len,spread,c,k)=>{const g=x.createRadialGradient(a,b,0,a,b,len);g.addColorStop(0,`rgba(${c},${k})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.beginPath();x.moveTo(a,b);x.arc(a,b,len,ang-spread,ang+spread);x.closePath();x.fill()};

// ---- background pieces, drawn once per size
function trees(c,W,seed,base,h0,h1,col,gap){const r=rnd(seed);c.fillStyle=col;for(let a=-30;a<W+30;a+=gap*(.5+r())){const h=mix(h0,h1,r()**1.6),w=h*(.13+.07*r()),lean=(r()-.5)*h*.05;if(r()<.24){c.beginPath();c.moveTo(a-2.5,base);c.lineTo(a+lean,base-h);c.lineTo(a+2.5,base);c.fill();c.lineWidth=1.6;c.strokeStyle=col;for(let i=0;i<7;i++){const y=base-h*(.35+.09*i),s=i%2?1:-1;c.beginPath();c.moveTo(a+lean*.5,y);c.lineTo(a+s*h*.09*(1.2-i*.1),y-h*.06);c.stroke()}}else{c.beginPath();c.moveTo(a+lean,base-h);const n=9;for(let i=1;i<=n;i++){const y=base-h*(1-i/n*.92),k=w*i/n*(.75+.5*r());c.lineTo(a+k,y+h*.025);c.lineTo(a+k*.5,y)}c.lineTo(a+3,base);c.lineTo(a-3,base);for(let i=n;i>0;i--){const y=base-h*(1-i/n*.92),k=w*i/n*(.75+.5*r());c.lineTo(a-k*.5,y);c.lineTo(a-k,y+h*.025)}c.fill()}}c.fillRect(-40,base-3,W+80,1200)}
function grass(c,W,seed,base,h,col){const r=rnd(seed);c.fillStyle=col;c.beginPath();c.moveTo(-10,1100);for(let a=-10;a<W+10;a+=5){c.lineTo(a,base-r()*h*.25);c.lineTo(a+2+(r()-.5)*9,base-h*(.25+.75*r()**3))}c.lineTo(W+10,1100);c.fill()}
const cache={},plate=(k,W,f)=>{const id=k+Math.round(W)+'/'+U.toFixed(3);if(!cache[id]){for(const o in cache)if(o.startsWith(k))delete cache[o];const c=document.createElement('canvas');c.width=Math.ceil(W*U);c.height=Math.ceil(1000*U);const q=c.getContext('2d');q.scale(U,U);f(q);cache[id]=c}x.drawImage(cache[id],0,0,W,1000)};
let puff;function fog(W,t,y,h,c,k,sp,seed){if(!puff){puff=document.createElement('canvas');puff.width=puff.height=128;const q=puff.getContext('2d'),g=q.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=g;q.fillRect(0,0,128,128)}
 const id='p'+c;if(!cache[id]){const p=document.createElement('canvas');p.width=p.height=128;const q=p.getContext('2d');q.drawImage(puff,0,0);q.globalCompositeOperation='source-in';q.fillStyle=c;q.fillRect(0,0,128,128);cache[id]=p}
 const r=rnd(seed);for(let i=0;i<11;i++){const w=W*(.35+.5*r()),hh=h*(.6+.8*r()),a=((r()*1.6*W+t*sp*(.5+r()))%(W*1.8))-W*.4;x.globalAlpha=k*(.4+.6*r());x.drawImage(cache[id],a-w/2,y-hh/2+(r()-.5)*h*.5,w,hh)}x.globalAlpha=1}
const sky=(W,stops)=>{const g=x.createLinearGradient(0,0,0,905);stops.forEach(([a,c])=>g.addColorStop(a,c));x.fillStyle=g;x.fillRect(0,-TOP,W,1000+TOP)};
// the live curve, always arriving from the left
const curve=(o,end)=>{if(!o.chart)return;const p=x.getTransform().transformPoint({x:end[0],y:end[1]});x.save();x.setTransform(1,0,0,1,0,0);o.chart([p.x,p.y]);x.restore()};

// 1. the tower: from far away it is a warning mast. Nobody remembers who built it.
function tower(o){const{W,t,up}=o,u=snap(up,.12,.72),far=seg(up,.72,1),face0=seg(up,.6,.98),wr=odd(o,3),h0=hitOf(o),c=W*(o.cx||.66),rim='rgba(190,58,42,.75)';
 sky(W,[[0,'#0b0306'],[.45,'#2a0a0c'],[.8,'#7a231a'],[1,'#a8402a']]);glow(c-40,560,620,'214,74,44',.55);
 plate('tw1',W,q=>trees(q,W,11,880,40,130,'#3a0f10',26));fog(W,t,800,190,'#a8432f',.34,9,3);
 const st=o.still?t:Math.floor(t*mix(24,9,u))/mix(24,9,u),sw=o.still?0:Math.sin(st*.7)*mix(3,14,u)+Math.sin(o.t*40)*h0*7,hy=mix(200,232,u)+u*Math.sin(st*1.3)*8,hx=c+sw*2.2+(o.look[0]*26*u),bx=c+sw,by=mix(455,430,u);
 // two more, further off, that were not there before
 for(const[k,s,d]of[[-.40,.34,0],[.30,.26,1]]){const X=c+W*k,a=.55*far;if(a>.02){x.globalAlpha=a;const B=850,h=640*s;for(const g of[-1,1]){limb([[X+g*h*.16,B],[X+g*h*.22,B-h*.4],[X+g*8*s,B-h*.62]],7*s*2,5*s*2,'#2a0a0c')}limb([[X,B-h*.6],[X,B-h]],9*s*2,5*s*2,'#2a0a0c');x.fillStyle='#2a0a0c';for(let i=0;i<5;i++){x.beginPath();x.ellipse(X+Math.cos(i*1.25)*26*s*1.6,B-h+Math.sin(i*1.25)*26*s*1.6,17*s*1.6,13*s*1.6,i,0,TAU);x.fill()}x.globalAlpha=1;glow(X,B-h-20*s,46,'255,70,50',a*(.5+.5*Math.sin(t*2+d*2)))}}
 // legs of girder. They bend, which girders do not.
 const leg=(fx,kx,ky,tx,z,w)=>{const lift=o.still?0:Math.max(0,Math.sin(st*1.1+fx))*u*26,F=[c+fx,905-lift],K=[c+mix((fx+tx)/2,kx,u),mix(680,ky,u)],T=[bx+tx,by],col=z?'#1c080a':INK,s=run([F,K,K,T],22);const off=(i,d)=>{const[a,b]=s[i],[e,f]=s[Math.min(22,i+1)],[g,h]=s[Math.max(0,i-1)],l=Math.hypot(e-g,f-h)||1,k=w*mix(1,.5,i/22)*d;return[a-(f-h)/l*k,b+(e-g)/l*k]};
  for(const d of[-1,1]){poly(s.map((_,i)=>off(i,d)));x.lineWidth=z?6:9;x.strokeStyle=col;x.stroke()}x.lineWidth=z?3:4.5;for(let i=0;i<22;i+=2){poly([off(i,-1),off(i+2,1)]);x.stroke();poly([off(i,1),off(i+2,-1)]);x.stroke();poly([off(i,-1),off(i,1)]);x.stroke()}
  if(!z){poly(s.map((_,i)=>off(i,fx<0?1:-1)));x.lineWidth=1.8;x.strokeStyle=rim;x.stroke()}
  if(u>.05){x.globalAlpha=u;for(const d of[-1,-.3,.4,1])limb([[F[0],F[1]-14],[F[0]+d*34,F[1]-24],[F[0]+d*58,F[1]+6]],9,2,col);x.globalAlpha=1}};
 leg(-96,-190,640,-22,1,15);leg(104,196,650,24,1,15);leg(-196,-330,610,-42,0,22);leg(200,322,600,42,0,22);
 // spine of the mast
 const sp=run([[bx,by+16],[bx+sw*.4,330],[hx,hy+40]],18);for(const d of[-1,1]){poly(sp.map(([a,b],i)=>[a+d*mix(44,13,i/18),b]));x.lineWidth=8;x.strokeStyle=INK;x.stroke()}x.lineWidth=4;for(let i=0;i<18;i++){const w=mix(44,13,i/18),v=mix(44,13,(i+1)/18);poly([[sp[i][0]-w,sp[i][1]],[sp[i+1][0]+v,sp[i+1][1]]]);x.stroke();poly([[sp[i][0]+w,sp[i][1]],[sp[i+1][0]-v,sp[i+1][1]]]);x.stroke()}
 // loose cable, or hair
 const r=rnd(5);for(let i=0;i<15;i++){const q=r(),[a,b]=sp[Math.floor(q*17)],l=60+r()*190,d=(r()-.5)*90,w=o.still?0:Math.sin(st*1.1+i)*mix(6,20,u);limb([[a+(r()-.5)*40,b],[a+d*.5+w*.3,b+l*.6],[a+d+w,b+l]],4.5,1.2)}
 // the crown of sirens. At rest they look away. Then they do not.
 const H=[[-1.02,96,62,1],[2.75,104,58,1],[.02,92,50,1],[3.92,88,48,1],[5.15,84,46,1],[1.72,70,44,0],[-.2,0,82,2]];x.beginPath();x.arc(hx,hy,34,0,TAU);x.fillStyle=INK;x.fill();
 for(const[a,l,R0,z]of H){const j=o.still?0:Math.sin(st*(1.4+l*.01)+a*3)*mix(.04,.12,u),n=H.findIndex(v=>v[0]===a),e=seg(up,.3+n*.07,.52+n*.07),face=z===2?face0:e*.5,spin=n===1?wr*1.5:0;if(z===2){if(face>.02)maw(hx+o.look[0]*14,hy+12+o.look[1]*10,1.4,40,R0*mix(.2,1,face)*(1+h0*.22),1,face0,{n:24,rim:'#a3342a'});else{x.beginPath();x.arc(hx,hy,36,0,TAU);x.fillStyle=INK;x.fill()}}else maw(hx,hy,a+j+spin,l*mix(.92,1.9,e),R0*mix(.78,1.02,e)*(1+h0*.15),face,e,{rim:e>.3?'#97302a':'#5b1b18',n:15})}
 const bl=o.still?.6:Math.max(cl(Math.sin(t*2.2)*1.4),o.beat||0);limb([[hx,hy-30],[hx,hy-mix(112,168,u)]],8,4);glow(hx,hy-mix(116,172,u),mix(70,130,u),'255,60,44',.35+.6*bl);x.beginPath();x.arc(hx,hy-mix(116,172,u),7,0,TAU);x.fillStyle=`rgb(255,${90+90*bl|0},${70+70*bl|0})`;x.fill();
 rings(o,hx,hy+12,face0,'#ff5a45');shock(o,hx,hy+12,'#ff7a60');
 curve(o,[bx-46,by+4]);
 fog(W,t,868,150,'#7c2a20',.46,15,8);plate('tw2',W,q=>{trees(q,W,29,935,50,190,'#0c0406',44)});fog(W,t,960,90,'#3a1212',.4,22,4);return[hx,hy]}

// 2. the stag: it grazes at the edge of the field until the test tone sounds
function stag(o){const{W,t,up}=o,wr=odd(o,9),u=cl(snap(up,.16,.7)+wr*.17,0,1.2),g0=seg(up,.66,.96),h0=hitOf(o),c=W*(o.cx||.66),rim=['rgba(214,196,150,.55)',2];
 sky(W,[[0,'#080807'],[.5,'#1d1a14'],[.85,'#5a4a30'],[1,'#7d6538']]);const mx=c-70;glow(mx,300,430,'222,196,132',.42);x.beginPath();x.arc(mx,300,118,0,TAU);x.fillStyle='rgba(228,208,154,.62)';x.fill();
 fog(W,t,330,240,'#6a5a3a',.32,5,31);plate('st1',W,q=>trees(q,W,41,840,60,210,'#26210f',24));fog(W,t,790,170,'#87713f',.36,10,33);
 const fps=mix(24,8,u),st=o.still?t:Math.floor(t*fps)/fps,br=o.still?0:Math.sin(st*1.2)*5,X=c+60;
 const hip=[X+165,470+br],sh=[X-95,430+br];
 // hind and far legs, with one joint more than there should be
 const leg=(p,f,k1,k2,z,w)=>{const g=o.still?0:u*Math.max(0,Math.sin(st*1.7+f))*18;limb([p,[p[0]+k1,p[1]+170],[p[0]+k1,p[1]+170],[p[0]+k2,700]],w,w*.42,z?'#15120a':INK,z?null:rim,[1]);limb([[p[0]+k2,700],[p[0]+k2-k1*.5,800],[f,903-g]],w*.42,w*.26,z?'#15120a':INK,z?null:rim,[.02]);limb([[f,903-g],[f-16,905-g],[f-34,909]],w*.3,3,z?'#15120a':INK);limb([[f,903-g],[f+10,905-g],[f+24,909]],w*.26,3,z?'#15120a':INK)};
 leg([hip[0]-16,hip[1]+10],X+148,54,18,1,44);leg([sh[0]+24,sh[1]+14],X-34,-36,34,1,40);leg(hip,X+232,70,40,0,54);leg(sh,X-138,-46,-6,0,48);
 // the barrel of the body; the hide does not reach all the way round
 x.beginPath();x.moveTo(sh[0]-46,sh[1]-34);x.bezierCurveTo(X-20,sh[1]-96,X+90,hip[1]-64,hip[0]+34,hip[1]-44);x.bezierCurveTo(hip[0]+66,hip[1]+30,hip[0]+20,hip[1]+66,hip[0]-46,hip[1]+38);x.bezierCurveTo(X+60,hip[1]+22,X+10,sh[1]+132,sh[0]+12,sh[1]+96);x.bezierCurveTo(sh[0]-56,sh[1]+70,sh[0]-74,sh[1]+10,sh[0]-46,sh[1]-34);x.fillStyle=INK;x.fill();x.lineWidth=2;x.strokeStyle=rim[0];x.beginPath();x.moveTo(sh[0]-46,sh[1]-34);x.bezierCurveTo(X-20,sh[1]-96,X+90,hip[1]-64,hip[0]+34,hip[1]-44);x.stroke();
 const rb=i=>cl(seg(up,.86-i*.07,1-i*.07)*(.8+.2*Math.sin(o.t*3-i*.7))+(o.beat||0)*.6);for(let i=0;i<8;i++){const a=X-62+i*22,b=sh[1]-14+i*4;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a+22,b+52,a-4,b+92-i*5);x.lineWidth=4.5;x.strokeStyle=`rgba(${mix(120,235,rb(i))|0},${mix(104,84,rb(i))|0},${mix(74,50,rb(i))|0},${.34+.42*rb(i)})`;x.stroke()}
 const r=rnd(9);for(let i=0;i<20;i++){const q=r(),a=mix(sh[0]-20,hip[0]+20,q),b=hip[1]+30+(1-q)*46,l=30+r()*120,w=o.still?0:Math.sin(st+i)*6;limb([[a,b-24],[a+w*.4,b+l*.5],[a+w,b+l]],7,1.4)}
 limb([[hip[0]+30,hip[1]-20],[hip[0]+70,hip[1]+40],[hip[0]+58,hip[1]+150]],12,2);
 // neck and the thing it calls a head
 const j=o.still?0:Math.sin(st*(u>.5?5:.8))*mix(5,7,u),hd=[mix(X-318,X-205,u)+o.look[0]*18*u+j+Math.sin(o.t*44)*h0*9,mix(800,212,u)],n1=[mix(X-250,X-120,u),mix(400,350,u)],n2=[mix(X-330,X-176,u)+j,mix(560,300,u)];
 const ns=limb([[sh[0]+4,sh[1]+4],n1,n2,hd],92,30,INK,rim,[.3,.42,.54,.66,.78,.9],34);
 // aerials for antlers
 for(const s of[-1,1]){const B=ns[30],up2=mix(.55,1,u),a0=mix(s>0?-.1:-.75,s*.62,u)-Math.PI/2,P=[B[0]+Math.cos(a0)*178*up2,B[1]+Math.sin(a0)*178*up2],S=limb([B,[mix(B[0],P[0],.5)+s*26,mix(B[1],P[1],.5)],P],8,3,INK,['rgba(214,196,150,.4)',1.2]);for(let i=5;i<26;i+=4){const l=mix(54,16,i/26),[a,b]=S[i];x.lineWidth=3.4;x.strokeStyle=INK;poly([[a-Math.sin(a0)*l,b+Math.cos(a0)*l],[a+Math.sin(a0)*l,b-Math.cos(a0)*l]]);x.stroke()}}
 const ang=mix(1.95,Math.PI-.28+o.look[1]*-.2,u);if(g0>0)cone(hd[0]-30,hd[1],Math.PI,W*.72,.3*g0+.02,'255,190,96',.3*g0+.2*h0);
 maw(hd[0],hd[1],ang,mix(110,150,u),mix(50,108,mix(cl(u),1,g0)*mix(.62,1,g0))*(1+h0*.2),mix(.12,.62,g0),g0,{rim:g0>.3?'#b7853f':'#4b4128',lip:'#1a140a',thin:.2,n:22});
 if(g0>0){for(let i=0;i<4;i++){const p=((o.still?.4:t*.7)+i/4)%1;x.globalAlpha=(1-p)*g0*.42;x.beginPath();x.ellipse(hd[0]-80-p*260,hd[1],60+p*90,130+p*260,0,Math.PI*.6,Math.PI*1.4);x.lineWidth=2+8*(1-p);x.strokeStyle='#ffc06a';x.stroke()}x.globalAlpha=1}shock(o,hd[0],hd[1],'#ffc98a');
 curve(o,ns[8]);
 fog(W,t,880,150,'#5e4d2b',.5,17,35);plate('st2',W,q=>grass(q,W,51,950,120,'#0a0906'));return hd}

// 3. the seventh lamp: there are six street lamps on this road
function lamp(o){const{W,t,up}=o,wr=odd(o,14),u=snap(up,.34,.8),arm=snap(up,.42,.9),h0=hitOf(o),c=W*(o.cx||.66),rim=['rgba(255,176,92,.6)',2.2],vx=c-W*.30,hz=640;
 sky(W,[[0,'#05060a'],[.6,'#10131c'],[1,'#2a2024']]);plate('lp1',W,q=>{trees(q,W,71,hz+26,60,190,'#0b0d13',22)});
 const g=x.createLinearGradient(0,hz,0,1000);g.addColorStop(0,'#17151a');g.addColorStop(1,'#08070a');x.fillStyle=g;x.fillRect(0,hz+18,W,400);
 poly([[vx-4,hz+18],[vx+8,hz+18],[c+W*.05,1000],[c-W*.62,1000]]);x.closePath();x.fillStyle='#1c191d';x.fill();for(let i=0;i<9;i++){const a=(i/9)**2.2,b=((i+.45)/9)**2.2,X=k=>mix(vx+1,c-W*.27,k),Y=k=>mix(hz+20,1000,k);poly([[X(a)-a*7,Y(a)],[X(a)+a*7+1,Y(a)],[X(b)+b*7+1,Y(b)],[X(b)-b*7,Y(b)]]);x.fillStyle='rgba(214,170,96,.3)';x.fill()}
 fog(W,t,hz+20,150,'#3a3038',.45,7,73);
 // the six real ones go dark as it wakes, nearest last
 const post=(X,base,h,on,side=1)=>{x.lineCap='round';x.lineWidth=Math.max(1.6,h*.018);x.strokeStyle='#050507';x.beginPath();x.moveTo(X,base);x.lineTo(X,base-h*.86);x.quadraticCurveTo(X,base-h,X-side*h*.17,base-h);x.stroke();const L=[X-side*h*.18,base-h*.985];if(on>.02){glow(L[0],L[1],h*.42,'255,170,84',.75*on);cone(L[0],L[1],Math.PI/2,h*1.05,.42,'255,170,84',.24*on);x.beginPath();x.ellipse(L[0],L[1]+2,h*.045,h*.018,0,0,TAU);x.fillStyle=`rgba(255,226,170,${on})`;x.fill();x.save();x.translate(L[0],base+h*.02);x.scale(1,.2);glow(0,0,h*.4,'255,160,80',.4*on);x.restore()}};
 [[.03,1],[.065,-1],[.12,1],[.2,-1],[.31,1],[.46,-1]].forEach(([k,s],i)=>{const e=k**.9,X=mix(vx,s>0?c-W*.02:c-W*.62,e)+s*6;post(X,mix(hz+18,965,e),mix(40,560,e),seg(1-up,.62+i*.045,.72+i*.045),s)});
 // the seventh. Standing with its arms folded, it is almost the right shape.
 const fps=mix(24,8,u),st=o.still?t:Math.floor(t*fps)/fps,B=905,tw=o.still?0:Math.sin(st*(u>.5?9:.6))*mix(1.5,5,u),X=c+90,hp=[X+mix(0,16,u),mix(560,520,u)],nk=[X+mix(2,-44,u)+tw,mix(210,196,u)],hd=[X+mix(-104,-190,u)+tw*1.6+o.look[0]*20*u+Math.sin(o.t*42)*h0*8,mix(142,250,u)+o.look[1]*12*u];
 const dip=o.still?0:Math.max(wr*.75,seg(up,.2,.27)*(1-seg(up,.34,.44))*.9),lit=(1-dip)*(1+.5*(o.beat||0)),red=seg(up,.36,.5),col=`255,${mix(170,66,red)|0},${mix(84,44,red)|0}`;
 cone(hd[0],hd[1]+8,Math.PI/2+u*.16,mix(800,900,u),mix(.36,.5,u),col,mix(.26,.32,u)*lit);x.save();x.translate(hd[0],B+6);x.scale(1,.17);glow(0,0,330,col,.5*cl(lit));x.restore();
 if(u>.02){glow(X-10,470,430,'196,62,46',.42*u);fog(W,t,520,420,'#6b2620',.2*u,6,79)}
 // legs pressed together, then not
 for(const s of[1,-1]){const f=[X+s*mix(5,86,u),B],k=[X+s*mix(7,92,u)-u*40,mix(735,700,u)];limb([[hp[0]+s*7,hp[1]],[mix(hp[0]+s*7,k[0],.9),mix(hp[1],k[1],.55)],k],mix(17,24,u),mix(13,13,u),s>0?'#0a070a':INK,s<0?rim:null,[u>.2?1:-1]);limb([k,[mix(k[0],f[0],.4)+s*4,mix(k[1],f[1],.5)],f],13,mix(13,8,u),s>0?'#0a070a':INK,s<0?rim:null);limb([[f[0]+3,f[1]-4],[f[0]-14*u,f[1]-6],[f[0]-mix(9,54,u),f[1]+5]],12,4)}
 // spine
 const spn=limb([hp,[hp[0]+mix(0,58,u),mix(420,400,u)],[nk[0]+mix(0,70,u),mix(300,250,u)],nk],mix(17,40,u),mix(14,20,u),INK,rim,u>.15?[.12,.22,.32,.42,.52,.62,.72,.82]:[],36);if(u>.1)for(let i=5;i<26;i++){const[a,b]=spn[i],l=mix(4,40,Math.sin((i-5)/21*Math.PI))*u;x.beginPath();x.moveTo(a,b);x.quadraticCurveTo(a-l*1.3,b+4,a-l*1.5,b+18);x.lineWidth=3.4;x.strokeStyle=INK;x.stroke()}
 limb([nk,[mix(nk[0],hd[0],.2),mix(hd[1]-12,nk[1]-46,u)],[mix(nk[0],hd[0],.7),hd[1]-mix(4,40,u)],hd],mix(14,20,u),mix(11,13,u),INK,rim,u>.2?[.25,.45,.65]:[]);
 // arms were part of the pole
 for(const s of[1,-1]){const S=[nk[0]+mix(0,s*30+14,arm),nk[1]+mix(30,34,arm)],w=o.still?0:Math.sin(st*1.7+s)*8*arm,E=[mix(X,s<0?X-176:X+150,arm)+w,mix(440,s<0?430:470,arm)],Hd=[mix(X,s<0?X-250:X+186,arm)+w*2,mix(650,s<0?770:800,arm)],c1=s>0?'#0a070a':INK;limb([S,[mix(S[0],E[0],.7),mix(S[1],E[1],.35)],E],mix(9,17,arm),mix(9,11,arm),c1,s<0?rim:null,[arm>.2?1:-1]);limb([E,[mix(E[0],Hd[0],.2)-s*6,mix(E[1],Hd[1],.5)],Hd],mix(9,11,arm),mix(7,8,arm),c1,s<0?rim:null);
  if(arm>.05)for(let i=0;i<5;i++){const q=(i-2)*.26+(o.still?0:Math.sin(st*2+i)*.05),l=mix(10,i?118:74,arm),K=[Hd[0]+Math.sin(q-.12*s*-1)*l*.5,Hd[1]+Math.cos(q)*l*.5];limb([Hd,K,[K[0]+Math.sin(q*1.5)*l*.42,K[1]+Math.cos(q*.6)*l*.58]],8,1.6,c1,null,[.5])}}
 // the lamp head turns round
 const f=seg(up,.62,.96);glow(hd[0],hd[1]+6,mix(200,310,cl(u))*(1+h0*.4),col,.62*cl(lit));if(f<.03){poly([[hd[0]+34,hd[1]-10],[hd[0]-52,hd[1]-6],[hd[0]-60,hd[1]+8],[hd[0]+36,hd[1]+8]]);x.closePath();x.fillStyle=INK;x.fill();x.beginPath();x.ellipse(hd[0]-10,hd[1]+9,44,8,0,0,TAU);x.fillStyle=`rgba(255,230,180,${.12+.88*cl(lit)})`;x.fill()}else maw(hd[0]+14*(1-f),hd[1],Math.PI/2+.5*(1-f),58,mix(48,92,f)*(1+h0*.2),mix(.16,.94,f),mix(.6,1,f),{rim:'#c2412e',lip:'#170709',n:26});
 rings(o,hd[0],hd[1],f,'#ff5a40');shock(o,hd[0],hd[1],'#ff7a5a');
 curve(o,[X+mix(-6,12,u),mix(600,530,u)]);
 fog(W,t,935,120,'#2b2228',.5,16,75);return hd}

// ---- camera: grain, scan lines, vignette. No flashing.
let noise;function film(W,o){if(!noise){noise=document.createElement('canvas');noise.width=noise.height=256;const q=noise.getContext('2d'),d=q.createImageData(256,256),r=rnd(3);for(let i=0;i<d.data.length;i+=4){const v=r()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}q.putImageData(d,0,0)}
 const k=o.still?0:Math.floor(o.t*12),ox=(k*97)%256,oy=(k*61)%256;x.save();x.globalCompositeOperation='overlay';x.globalAlpha=.2;for(let a=-ox*2;a<W;a+=512)for(let b=-oy*2-(TOP?512:0);b<1000;b+=512)x.drawImage(noise,a,b,512,512);x.restore();
 if(o.bare)return;
 const id='film'+Math.round(W)+'/'+U.toFixed(3)+'/'+Math.round(TOP);if(!cache[id]){for(const v in cache)if(v.startsWith('film'))delete cache[v];const c=document.createElement('canvas');c.width=Math.ceil(W*U);c.height=Math.ceil((1000+TOP)*U);const q=c.getContext('2d');q.scale(U,U);q.translate(0,TOP);q.fillStyle='rgba(0,0,0,.13)';for(let y=-TOP;y<1000;y+=5)q.fillRect(0,y,W,1.6);const g=q.createRadialGradient(W*.55,480,300,W*.55,500,Math.max(W,1000)*.78);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.6)');q.fillStyle=g;q.fillRect(0,-TOP,W,1000+TOP);cache[id]=c}
 x.drawImage(cache[id],0,-TOP,W,1000+TOP)}
const list=[{id:'tower',name:'守塔人',tale:'镇外那座警报塔，地图上没有，也没人记得是谁建的。警报响的那晚，它的腿弯了。',fn:tower},{id:'lamp',name:'第七盏灯',tale:'这条路只有六盏路灯。如果你数到了第七盏，别从它下面走。',fn:lamp},{id:'stag',name:'空号鹿',tale:'它总在田边低头吃草。凌晨的测试音一响，它就抬起头，用喇叭喊你的名字。',fn:stag}];
// o: W,H canvas pixels; top = pixels of bare sky above the scene; t seconds; up 0..1; hit = seconds since it fully woke;
// beat 0..1 = a new sample just arrived; chart(plug) = draws the curve that ends at the creature, in canvas pixels. Returns the head in canvas pixels.
function draw(ctx,m,o){x=ctx;const top=o.top||0;U=(o.H-top)/1000;TOP=top/U;o={t:0,up:0,look:[0,0],...o,W:o.W/U};const h0=hitOf(o),z=1+.035*h0+.012*ease(o.up);x.save();x.translate(0,top);x.scale(U,U);x.save();
 x.translate(o.W*.6,500);x.scale(z,z);x.translate(-o.W*.6+Math.sin(o.t*57)*7*h0,-500+Math.sin(o.t*71)*5*h0);const h=m.fn(o);x.restore();film(o.W,o);x.restore();return[h[0]*U,h[1]*U+top]}
// one creature's waking and sleeping, kept by the caller
const life=()=>({up:0,hit:null});
function step(l,goal,dt){const was=l.up;l.up=goal>l.up?Math.min(goal,l.up+dt/2.4):Math.max(goal,l.up-dt/4.6);if(l.up===1&&was<1)l.hit=0;else if(l.hit!=null)l.hit+=dt;if(l.up<.9)l.hit=null;return l}
// the tower's face, cut out of its own scene; `near` is how much of the scene height the picture shows
function portrait(c,near=.32){const w=c.width,h=c.height,H=Math.round(h/near),s=document.createElement('canvas');s.width=H;s.height=H;const[a,b]=draw(s.getContext('2d'),list[0],{W:H,H,t:2.6,up:1,still:true,bare:true,cx:.5});c.getContext('2d').drawImage(s,a-w/2,b+H*.012-h/2,w,h,0,0,w,h)}
function badge(c){const r=devicePixelRatio||1;c.width=54*r;c.height=40*r;portrait(c)}
return{list,draw,life,step,portrait,badge}})();
