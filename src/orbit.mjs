import {signal} from './monster.mjs';

// Time runs from the core to the rim. A common camera projects the
// raised traces and the rotating wireframe pupil into the same space.
export function orbit(root){
  const panel=document.createElement('section');
  panel.className='orbit';
  panel.innerHTML='<div class="bar"><strong>MONSTER / 3D</strong><select aria-label="聚焦信号"></select><button>暂停旋转</button><button>复位</button></div><canvas aria-label="三维信号轨迹"></canvas><output></output><p>从中心到外圈 · 最近 90 个样本，按各自范围映射高度。拖动旋转，滚轮缩放，点击末端选中。</p>';
  root.append(panel);
  const canvas=panel.querySelector('canvas'),ctx=canvas.getContext('2d');
  const select=panel.querySelector('select'),[toggle,reset]=panel.querySelectorAll('button');
  let rows=[],angle=0,tilt=.58,zoom=1,drag,targets=[],frame,last=0;
  let spinning=!matchMedia('(prefers-reduced-motion: reduce)').matches;
  function spin(on){
    spinning=on;
    toggle.textContent=on?'暂停旋转':'自动旋转';
    wake();
  }
  function focus(){
    const s=rows[select.selectedIndex];
    panel.querySelector('output').textContent=s?
      s.input.label+' · '+Number(s.value.toPrecision(5))+' '+s.input.unit+' · '+new Date(s.at).toISOString():'暂无有效样本';
    wake();
  }
  function paint(now){
    frame=0;
    if(spinning)angle+=Math.min(now-last,50)*.00018;
    last=now;
    const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(devicePixelRatio,2);
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    ctx.setTransform(d,0,0,d,w*d/2,h*d/2);
    ctx.clearRect(-w/2,-h/2,w,h);
    const tau=2*Math.PI;
    function project(a,r,y){
      const z=r*Math.sin(angle+a),depth=z*Math.cos(tilt)+y*Math.sin(tilt);
      const k=Math.min(w*.42,h*.52)*zoom/(1-depth*.23);
      return [r*Math.cos(angle+a)*k,(z*Math.sin(tilt)-y*Math.cos(tilt))*k,depth];
    }
    function path(points,color,width=1){
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    const loop=fn=>Array.from({length:97},(_,i)=>fn(i*tau/96));
    for(let i=1;i<=6;i++)path(loop(a=>project(a,i/6,0)),'#22374e');
    for(let i=0;i<16;i++)path(loop(a=>project(i*tau/16,.19*Math.cos(a),.19*Math.sin(a))),'#43dbcf55');
    targets=rows.map((s,i)=>{
      const a=i*tau/rows.length,active=i===select.selectedIndex;
      const points=s.points.map(([,v],j)=>project(a,1-.77*(s.points.length-1-j)/Math.max(1,s.points.length-1),
        s.high===s.low?0:((v-s.low)/(s.high-s.low)-.5)*.46));
      const [x,y,z]=points.at(-1);
      return {x,y,z,i,points,color:active?'#ffbb72':'#5ddccb',active};
    }).sort((a,b)=>a.z-b.z);
    for(const {points,color,x,y,z,i,active} of targets){
      path(points,color,active?2.6:1.4);
      ctx.beginPath();ctx.arc(x,y,(active?7:4)+z,0,tau);
      ctx.fillStyle=color;ctx.fill();ctx.fillText(String(i+1),x+10,y);
    }
    if(spinning)wake();
  }
  function wake(){if(!frame)frame=requestAnimationFrame(paint);}
  toggle.onclick=()=>spin(!spinning);
  reset.onclick=()=>{angle=0;tilt=.58;zoom=1;wake();};
  select.onchange=focus;
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,angle,tilt};spin(false);
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    angle=drag.angle+(e.clientX-drag.x)*.01;
    tilt=Math.max(.05,Math.min(1.55,drag.tilt+(e.clientY-drag.y)*.01));wake();
  };
  canvas.onpointercancel=()=>{drag=null;};
  canvas.onpointerup=e=>{
    if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5){
      const hit=targets.findLast(p=>Math.hypot(e.offsetX-canvas.clientWidth/2-p.x,e.offsetY-canvas.clientHeight/2-p.y)<18);
      if(hit){select.selectedIndex=hit.i;focus();}
    }
    drag=null;
  };
  canvas.onwheel=e=>{e.preventDefault();zoom=Math.min(3,Math.max(.5,zoom*Math.exp(-e.deltaY*.001)));wake();};
  const observer=new ResizeObserver(wake);
  observer.observe(canvas);spin(spinning);
  return {
    update(data){
      const id=rows[select.selectedIndex]?.input.id;
      rows=data.map(s=>signal(s)).filter(Boolean);
      select.replaceChildren(...rows.map((s,i)=>new Option((i+1)+' · '+s.input.title,s.input.id)));
      select.selectedIndex=Math.max(0,rows.findIndex(s=>s.input.id===id));focus();
    },
    destroy(){observer.disconnect();cancelAnimationFrame(frame);panel.remove();}
  };
}
