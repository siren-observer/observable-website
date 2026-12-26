(() => {
  const {history} = JSON.parse(document.getElementById('health-data').textContent);
  if (!history?.length) return;
  const root = document.getElementById('health');
  const panel = document.createElement('article');
  root.querySelector('.cards').after(panel);
  panel.style.marginTop='12px';
  panel.innerHTML = `<div class="row"><h3>6 小时回放</h3><small></small></div>
    <svg viewBox="0 0 1000 126" aria-hidden="true">
      <path stroke="#29383f" d="M0 10H1000 M0 60H1000 M0 110H1000"/>
      <polygon fill="#6ee7cc17"/><polyline fill="none" stroke="#6ee7cc" stroke-width="2.5"/>
      <line y1="0" y2="125" stroke="#ffbd84"/><circle r="6" fill="#ffbd84"/>
    </svg>
    <input type="range" min="0" aria-label="回放时间">
    <div class="row"><time></time><output></output></div>`;
  const get = tag => panel.querySelector(tag);
  const slider = get('input');
  slider.max=history.length-1;
  slider.value=history.findIndex(r=>r.down===Math.max(...history.map(s=>s.down)));
  const clock = r => new Date(r.utc).toISOString().slice(0,16).replace('T',' ');
  const x = i => 8+i*984/Math.max(1,history.length-1);
  function draw(k) {
    const field=['down','ready_nodes','restarts_1h','failed_deployments'][k];
    const points=history.map(r=>r[field]);
    const min=Math.min(...points), max=Math.max(...points);
    const y = v => 110-(v-min)*100/(max-min||1);
    const line=points.map((v,i)=>x(i)+','+y(v)).join(' ');
    get('polyline').setAttribute('points',line);
    get('polygon').setAttribute('points','8,120 '+line+' 992,120');
    get('h3').textContent=['采集失败','就绪节点','滚动一小时重启','不可用副本'][k]+' · '+min+' – '+max;
    get('small').textContent=clock(history[0])+' → '+clock(history.at(-1))+' UTC · 5 分钟采样';
    slider.oninput=()=>{
      const i=Number(slider.value), r=history[i];
      for (const a of ['x1','x2']) get('line').setAttribute(a,x(i));
      get('circle').setAttribute('cx',x(i)); get('circle').setAttribute('cy',y(points[i]));
      get('time').textContent=clock(r)+' UTC';
      get('output').textContent='失败 '+r.down+'/'+r.targets+' · 就绪 '+r.ready_nodes+'/'+r.nodes+' · 重启 '+r.restarts_1h+' · 缺副本 '+r.failed_deployments;
    };
    slider.oninput();
  }
  get('svg').onclick=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    slider.value=Math.round(((e.clientX-rect.left)*1000/rect.width-8)/984*(history.length-1));
    slider.oninput();
  };
  root.querySelectorAll('.cards button').forEach((b,k)=>b.addEventListener('click',()=>draw(k)));
  draw(0);
})();
