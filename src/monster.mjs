// The iris watches the selected metric. Each outer filament is a real sample.
const number = new Intl.NumberFormat(undefined,{maximumSignificantDigits:4});
const numeric = v => typeof v === 'number' || (typeof v === 'string' && v.trim());
export function signal(input, now = Date.now()) {
  const map = new Map();
  for (const pair of input?.values || []) {
    if (!Array.isArray(pair)) continue;
    const [stamp, raw] = pair;
    if (!numeric(stamp) || !numeric(raw)) continue;
    const ms = +stamp * (+stamp < 1e11 ? 1000 : 1);
    if (ms > 0 && ms <= now && Number.isFinite(+raw)) map.set(ms,+raw);
  }
  const points = [...map].sort((a,b)=>a[0]-b[0]).slice(-90);
  if (!points.length) return null;
  const [at,value] = points.at(-1);
  const sorted = points.slice(0,-1).map(p=>p[1]).sort((a,b)=>a-b);
  const median = sorted[Math.floor(sorted.length/2)] ?? value;
  const mad = sorted.map(x=>Math.abs(x-median)).sort((a,b)=>a-b)[Math.floor(sorted.length/2)];
  const z = sorted.length >= 8 && mad > 0 ? (value-median)/mad*0.67449 : null;
  const gaps = points.slice(1).map(([t],i)=>t-points[i][0]).sort((a,b)=>a-b);
  const ageLimit = Math.max(180000,(gaps[Math.floor(gaps.length/2)]||0)*3);
  const values = points.map(p=>p[1]);
  return {input,points,value,at,z,ageLimit,low:Math.min(...values),high:Math.max(...values)};
}

export function mountMonster(root,{locale='en',onSelect=()=>{}}={}) {
  const cn = /^zh/i.test(locale);
  const t = (en,zh)=>cn?zh:en;
  const el = (tag,parent,style='',text='')=>{
    const n=document.createElement(tag);
    n.style.cssText=style;
    n.textContent=text;
    parent.append(n);
    return n;
  };
  const box = el('section',root,'background:#080f1d;color:#eff9ff;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));align-items:center;border:1px solid #243044;border-radius:16px;padding:16px;gap:16px;font:14px/1.5 system-ui;min-width:0');
  const scene=el('div',box,'position:relative;text-align:center;min-width:0');
  const canvas=el('canvas',scene,'display:block;width:100%;max-width:560px;aspect-ratio:1;margin:auto');
  canvas.width=canvas.height=1080;
  canvas.setAttribute('aria-hidden','true');
  const badge=el('div',scene,'font:12px/1.5 monospace;color:#a4bad0;overflow-wrap:anywhere');
  const side=el('div',box,'min-width:0;padding:8px');
  const name=el('strong',side,'font-size:17px;overflow-wrap:anywhere');
  const value=el('div',side,'font:500 clamp(22px,4vw,40px)/1.5 monospace;overflow-wrap:anywhere');
  const summary=el('div',side,'color:#a4bad0;font-size:13px');
  const list=el('div',side,'display:grid;gap:5px;max-height:260px;overflow:auto;margin-top:14px');
  el('div',side,'color:#a4bad0;margin-top:14px;font-size:12px',t('Clockwise from the top · longer rays indicate higher values. Amber marks a robust |z| ≥ 3, not an alert.','从顶部顺时针读取，触须越长数值越高。琥珀色代表稳健 |z| ≥ 3，仅表示偏离基线。'));
  const ctx=canvas.getContext('2d');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let lastPaint=0, rows=[], selected, handle, stale, visible=true, closed=false;
  const label=s=>String(s.input.label || s.input.id || t('Metric','指标'));
  const formatted=s=>number.format(s.value)+' '+(s.input.unit||'');
  const current=()=>rows.find(s=>s.input.id===selected) || rows[0];
  function draw(time) {
    const s=current();
    const pulse = s && !stale && !motion.matches ? Math.sin(time/1300) : 0;
    const ink = stale || !s ? '#7c91ac' : Math.abs(s.z)>=3 ? '#ffb55b' : '#57ead7';
    const tau=Math.PI*2;
    ctx.setTransform(2,0,0,2,540,540);
    ctx.clearRect(-270,-270,540,540);
    function disc(r,fill,stroke) {
      ctx.beginPath();ctx.arc(0,0,r,0,tau);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
      if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
    }
    const glow=ctx.createRadialGradient(0,0,45,0,0,265);
    glow.addColorStop(0,ink+'55');glow.addColorStop(1,ink+'00');
    disc(266,glow);
    ctx.lineWidth=1;
    for(const r of [138,193,249])disc(r,null,'#27384c');
    for(let i=0;i<120;i++){
      ctx.rotate(tau/120);
      ctx.fillStyle=i%10?'#445368':'#93a5bd';
      ctx.fillRect(-.7,-249,1.4,i%10?4:10);
    }
    if(s){
      const {points,high,low,at}=s;
      const span=at-points[0][0];
      const scale=x=>high===low ? .5 : (x-low)/(high-low);
      for(const [stamp,x] of points){
        const p=span ? (stamp-points[0][0])/span : 1;
        const angle=(p-.5)*(tau-.19)+Math.PI;
        const r=148+scale(x)*83;
        ctx.save();ctx.rotate(angle);
        ctx.lineWidth=stamp===at?3:1.4;
        ctx.strokeStyle=stamp===at?'#fff':ink;
        ctx.globalAlpha=.32+.68*p;
        ctx.beginPath();ctx.moveTo(0,-83);
        ctx.bezierCurveTo(24,-112,-15+pulse*7,-r+14,0,-r);ctx.stroke();
        ctx.translate(0,-r);disc(stamp===at?5:2.4,ctx.strokeStyle);
        ctx.restore();
      }
    }
    for(let i=0;i<5;i++){
      ctx.save();ctx.rotate(i*tau/5+0.18*pulse);
      ctx.scale(1,0.72);disc(112+3*pulse,ink+'0f',ink+'85');ctx.restore();
    }
    const iris=ctx.createRadialGradient(0,0,17,0,0,73);
    iris.addColorStop(0,'#16223f');iris.addColorStop(.58,ink);iris.addColorStop(1,'#172842');
    disc(75,'#080f1d',ink);disc(70,iris);
    for(let i=0;i<90;i++){
      ctx.rotate(tau/90);ctx.fillStyle='#07102466';ctx.fillRect(-.55,32,1,30);
    }
    ctx.save();ctx.scale(1,s && !stale ? 1 : .18);disc(33+2*pulse,'#060b16',ink);
    ctx.translate(-11,-14);disc(7,'#ffffffed');ctx.restore();
  }
  function animate(ms=0){
    cancelAnimationFrame(handle);
    if(closed || !visible || document.hidden) return;
    const s=current();
    stale=!!s && Date.now()-s.at>s.ageLimit;
    if(ms && ms-lastPaint<41 && s && !stale && !motion.matches){handle=requestAnimationFrame(animate);return;}
    lastPaint=ms;
    if(!ms || stale) badge.textContent=s ? (stale?t('STALE','数据已过期'):t('LATEST','最新'))+' · '+new Date(s.at).toLocaleString(locale) : t('NO SAMPLES','暂无采样');
    draw(ms);
    if(s && !stale && !motion.matches) handle=requestAnimationFrame(animate);
  }
  function focus(){
    const s=current();
    name.textContent=s?label(s):t('Waiting for authorized metrics','等待授权指标');
    value.textContent=s?formatted(s):'—';
    summary.textContent=s?[s.points.length+t(' samples',' 个采样'),number.format(s.low)+' – '+number.format(s.high),'z '+(s.z===null?'—':number.format(s.z))].join('  ·  '):t('No valid points in this window.','当前时间范围没有有效采样。');
    Array.from(list.children).forEach((b,i)=>{
      const active=rows[i]===s;
      b.setAttribute('aria-pressed',String(active));
      b.style.background=active?'#183545':'#111c2d';
    });
    animate();
  }
  function update(series=[]){
    if(closed)return;
    rows=series.map(s=>signal(s)).filter(Boolean);
    selected=current()?.input.id;
    const offset=list.scrollTop;
    list.replaceChildren();
    for(const s of rows){
      const b=el('button',list,'display:flex;gap:12px;justify-content:space-between;color:inherit;text-align:left;border:0;border-radius:7px;padding:10px;cursor:pointer;font:inherit;min-width:0');
      b.type='button';
      el('span',b,'overflow-wrap:anywhere',label(s));
      el('span',b,'color:#d6e6f3;font-family:monospace;white-space:nowrap',formatted(s));
      b.onclick=()=>{selected=s.input.id;focus();onSelect(s.input);};
    }
    list.scrollTop=offset;
    focus();
  }
  const wake=()=>animate();
  const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;wake();});
  observer.observe(scene);
  document.addEventListener('visibilitychange',wake);
  motion.addEventListener('change',wake);
  const timer=setInterval(wake,30000);
  update();
  return {update,destroy(){
    closed=true;clearInterval(timer);cancelAnimationFrame(handle);observer.disconnect();
    document.removeEventListener('visibilitychange',wake);
    motion.removeEventListener('change',wake);rows=[];box.remove();
  }};
}
