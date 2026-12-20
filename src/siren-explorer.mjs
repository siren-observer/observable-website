const { series, pairs, stepSeconds, start, t } = JSON.parse(document.querySelector('[data-organism-data]').textContent);
const select = document.querySelector('#signal-pair');
const chart = document.querySelector('#pair-chart');
const summary = document.querySelector('#pair-summary');
const zh = document.documentElement.lang.startsWith('zh');
const name = (i) => t.labels[series[i].id];
const colors = ['#ffa657', '#7dd3fc'];

function draw(tag, attrs, label = '') {
  const element = document.createElementNS(chart.namespaceURI, tag);
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  element.textContent = label;
  chart.append(element);
}

function render() {
  const pair = pairs[select.selectedIndex];
  chart.replaceChildren();
  if (!pair) {
    summary.textContent = zh ? '暂无通过验证的信号对' : 'No verified pairs available';
    return;
  }
  const { a, b, r, level, lag, q } = pair;
  const rows = [series[a].z, series[b].z];
  const limit = Math.ceil(Math.max(1, ...rows.flat().map(Math.abs)));
  const y = (value) => 130 - (value / limit) * 85;
  const x = (i) => 48 + 750 * i / (rows[0].length - 1);
  summary.textContent = `L${level} · r = ${r} · q = ${q} · ${zh ? '滞后' : 'Lag'} ${lag * stepSeconds / 60} min`;
  for (const tick of [-limit, 0, limit]) {
    draw('line', { x1: 48, x2: 798, y1: y(tick), y2: y(tick), stroke: 'currentColor', opacity: 0.23 });
    draw('text', { x: 4, y: y(tick) + 5, fill: 'currentColor' }, tick);
  }
  for (let j = 0; j <= 4; j++) {
    const i = Math.round(j * (rows[0].length - 1) / 4);
    const clock = new Date(Date.parse(start) + i * stepSeconds * 1000);
    draw('text', { x: x(i), y: 244, fill: 'currentColor', 'text-anchor': 'middle' }, clock.toISOString().slice(11, 16));
  }
  rows.forEach((values, j) => {
    draw('text', { x: 48 + 380 * j, y: 20, fill: colors[j] }, name([a, b][j]));
    draw('polyline', { points: values.map((v, i) => `${x(i)},${y(v)}`).join(' '),
      fill: 'none', stroke: colors[j], 'stroke-width': 2, 'stroke-dasharray': j ? '6 3' : 'none' });
  });
}

for (const pair of pairs) select.add(new Option(`${name(pair.a)} ↔ ${name(pair.b)}`));
select.addEventListener('change', render);
render();
