"use strict";
// The Siren mascot, redrawn as live vector art from the product icon (1254 x 1254 coordinates).
// Everything that moves is driven by data: horns shout on alerts, the waist line carries the current metric.
{
const INK='#050914',poly=(x,p,close=true)=>{p.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a,b));if(close)x.closePath()};
const shape=(x,p,c)=>{x.beginPath();poly(x,p);x.fillStyle=c;x.fill()};
const BODY=[[322,1184],[372,1137],[432,1124],[536,560],[572,425],[682,425],[714,560],[836,1124],[884,1140],[928,1184],[772,1184],[802,1136],[684,1026],[564,1026],[446,1122],[490,1184]];
const HOLES=[[[612,602],[632,640],[566,706],[584,656]],[[608,868],[652,916],[512,988]],[[690,800],[716,806],[688,880]]];
const HEAD=[[553,222],[586,180],[668,180],[704,222],[730,264],[730,352],[700,388],[690,430],[566,430],[553,362],[520,352],[520,262]];
const GLASS=[['red',[[606,434],[656,472],[546,680],[578,500]],[[606,434],[656,472],[596,560]]],['blue',[[660,497],[686,552],[714,745],[620,576]],[[660,497],[686,552],[620,576]]],['yellow',[[570,765],[606,792],[616,832],[484,985]],[[570,765],[606,792],[540,870]]],['green',[[728,822],[772,1003],[682,1003],[682,903]],[[728,822],[748,905],[682,1003],[682,903]]],['green',[[655,934],[655,1003],[522,1003]],[[655,934],[655,1003],[600,962]]]];
const HUE={red:['#d3161d','#ff3b30'],blue:['#0a63c4','#1590ff'],yellow:['#d9a400','#ffd21f'],green:['#0a8c46','#17c267']};
const BEAT=[[440,738],[552,738],[577,714],[592,760],[630,664],[662,790],[692,714],[710,738],[814,738]];
// o: x,y = where the feet stand; h = height; t = seconds; look = [-1..1,-1..1]; shout 0..1; lid 0..1; pulse = colour of the waist line
function monster(x,o){const s=o.h/1184,t=o.t||0,shout=o.shout||0,sway=o.still?0:Math.sin(t*.9)*.008;x.save();x.translate(o.x,o.y);x.scale(s,s);x.rotate(sway);x.translate(-627,-1184);x.lineJoin='round';x.lineCap='round';
 // light and sound behind the body
 const glow=(a,b,r,c)=>{const g=x.createRadialGradient(a,b,0,a,b,r);g.addColorStop(0,c);g.addColorStop(1,c.slice(0,7)+'00');x.fillStyle=g;x.beginPath();x.arc(a,b,r,0,7);x.fill()};
 const b=o.alarm?(o.still?.8:.55+.45*Math.sin(t*(shout?9:2.4))):.35;glow(627,96,120+70*b,o.alarm?'#ff3b30cc':'#ffd21f66');
 if(shout>.02&&!o.still){for(let i=0;i<4;i++){const p=(t*.7+i/4)%1;x.globalAlpha=(1-p)*shout;x.lineWidth=16*(1-p)+5;x.strokeStyle='#ff5a45';x.beginPath();x.ellipse(330-p*330,280,60+p*70,130+p*170,.1,Math.PI*.62,Math.PI*1.38);x.stroke();x.strokeStyle='#3aa2ff';x.beginPath();x.ellipse(930+p*330,325,60+p*70,130+p*170,.1,-Math.PI*.38,Math.PI*.38);x.stroke()}x.globalAlpha=1}
 const rim=()=>{x.strokeStyle='#ff8a5c';x.globalAlpha=.55;x.lineWidth=5;x.stroke();x.globalAlpha=1};
 x.strokeStyle=INK;x.lineWidth=15;for(const c of[[[448,360],[452,520],[560,430]],[[474,360],[470,560],[572,524]],[[690,450],[790,580],[812,380]],[[694,470],[742,690],[774,380]]]){x.beginPath();x.moveTo(...c[0]);x.quadraticCurveTo(...c[1],...c[2]);x.stroke()}
 x.beginPath();poly(x,BODY);rim();x.beginPath();poly(x,BODY);HOLES.forEach(h=>poly(x,h));x.fillStyle=INK;x.fill('evenodd');
 for(const[c,p,q]of GLASS){shape(x,p,HUE[c][0]);shape(x,q,HUE[c][1])}
 // horns
 const kick=o.still?0:shout*8*Math.sin(t*34);x.save();x.translate(-kick,0);x.beginPath();poly(x,[[540,250],[372,140],[322,424],[440,384],[540,346]]);rim();x.fillStyle=INK;x.fill();shape(x,[[394,170],[486,244],[530,284],[478,262],[416,214]],HUE.red[1]);shape(x,[[404,206],[416,300],[374,386],[396,290]],HUE.red[1]);
 x.beginPath();x.ellipse(343,281,64,148,.12,0,7);rim();x.fillStyle=INK;x.fill();x.beginPath();x.ellipse(338,281,48,126,.12,0,7);x.fillStyle=HUE.red[1];x.fill();x.beginPath();x.ellipse(350,284,34,96,.12,0,7);x.fillStyle=HUE.red[0];x.fill();x.beginPath();x.ellipse(366,288,20,38,.1,0,7);x.fillStyle='#4d0509';x.fill();x.restore();
 x.save();x.translate(kick,0);x.beginPath();poly(x,[[716,280],[902,178],[934,472],[800,400],[716,352]]);rim();x.fillStyle=INK;x.fill();shape(x,[[868,214],[786,288],[738,322],[790,302],[850,250]],HUE.blue[1]);shape(x,[[858,244],[846,330],[876,412],[866,330]],HUE.blue[1]);
 x.beginPath();x.ellipse(920,325,60,148,-.12,0,7);rim();x.fillStyle=INK;x.fill();x.beginPath();x.ellipse(926,325,46,126,-.12,0,7);x.fillStyle=HUE.blue[1];x.fill();x.beginPath();x.ellipse(914,327,33,96,-.12,0,7);x.fillStyle=HUE.blue[0];x.fill();x.beginPath();x.ellipse(890,330,18,38,-.1,0,7);x.fillStyle='#04244a';x.fill();x.restore();
 // head, beacon, eye
 x.beginPath();poly(x,HEAD);rim();x.fillStyle=INK;x.fill();x.strokeStyle='#34506e';x.lineWidth=9;x.beginPath();poly(x,[[544,272],[544,340]],false);x.moveTo(710,272);x.lineTo(710,340);x.moveTo(588,398);x.lineTo(588,416);x.moveTo(684,374);x.lineTo(684,398);x.lineTo(668,406);x.stroke();
 x.strokeStyle=INK;x.lineWidth=24;x.beginPath();x.moveTo(627,186);x.lineTo(627,118);x.stroke();x.beginPath();x.arc(627,96,20,0,7);x.fillStyle=o.alarm?'#ff6a5e':'#ffd21f';x.fill();x.lineWidth=11;x.stroke();
 const e=[627,306],L=o.look||[0,0],lid=o.lid??1,ex=L[0]*13,ey=L[1]*10;glow(e[0],e[1],150,'#ffb80066');x.strokeStyle='#ffd21f';x.lineWidth=13;for(let i=0;i<3;i++){const a=(o.still?0:t*.25)+i*2.0944;x.beginPath();x.arc(e[0],e[1],70,a,a+1.72);x.stroke()}
 x.save();x.beginPath();x.ellipse(e[0],e[1],52,52*Math.max(.06,lid),0,0,7);x.clip();x.fillStyle='#2a0705';x.fillRect(560,240,140,140);const g=x.createRadialGradient(e[0]+ex-12,e[1]+ey-14,3,e[0]+ex,e[1]+ey,48);g.addColorStop(0,'#fff3b0');g.addColorStop(.3,'#ffc21a');g.addColorStop(.72,'#ff7a12');g.addColorStop(1,'#b3200c');x.fillStyle=g;x.beginPath();x.arc(e[0]+ex,e[1]+ey,45,0,7);x.fill();x.fillStyle='#120206';x.beginPath();x.ellipse(e[0]+ex*1.5,e[1]+ey*1.4,7+shout*9,32,0,0,7);x.fill();x.fillStyle='#fff';x.beginPath();x.arc(e[0]+ex-17,e[1]+ey-19,8,0,7);x.fill();x.restore();
 // waist line: a bright bead runs along it, one beat per second
 x.beginPath();poly(x,BEAT,false);x.strokeStyle=INK;x.lineWidth=26;x.stroke();x.strokeStyle=o.pulse||'#ffd21f';x.lineWidth=11;x.stroke();for(const i of[0,8]){x.beginPath();x.arc(...BEAT[i],15,0,7);x.fillStyle=INK;x.fill();x.lineWidth=9;x.stroke()}
 if(!o.still){const u=(t%1.4)/1.4*8,i=Math.min(7,Math.floor(u)),f=u-i,p=[BEAT[i][0]+(BEAT[i+1][0]-BEAT[i][0])*f,BEAT[i][1]+(BEAT[i+1][1]-BEAT[i][1])*f];glow(...p,46,'#ffffffcc')}
 x.restore();
 // where the curve plugs in, in page pixels
 return{plug:[o.x+(BEAT[0][0]-627)*s,o.y+(BEAT[0][1]-1184)*s],horn:[o.x+(300-627)*s,o.y+(281-1184)*s],eye:[o.x,o.y+(306-1184)*s]}}
// a still head for the header
function badge(c){const r=devicePixelRatio||1;c.width=54*r;c.height=40*r;const x=c.getContext('2d');x.scale(r,r);monster(x,{x:27,y:85,h:88,t:0,still:true})}
window.MONSTER={draw:monster,badge,HUE};
}
