const stages = document.querySelectorAll('[data-simulation="observable"]');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const colors = { blue: '#1268f3', cyan: '#0a7fbe', green: '#00b559', yellow: '#ffd619', red: '#f81018', warning: '#f59e0b' };

function theme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function rgba(hex, alpha) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function text(ctx, label, x, y, size = 12, color = null) {
  ctx.fillStyle = color || (theme() === 'dark' ? '#eef6ff' : '#08111f');
  ctx.font = `850 ${size}px system-ui, -apple-system, Segoe UI, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y);
}

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, a, b, color, alpha = .35, width = 2) {
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = width;
  ctx.setLineDash([7, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function point(a, b, t) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function node(ctx, x, y, r, color, label) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = 24;
  ctx.fillStyle = rgba(color, .9);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 2;
  ctx.stroke();
  if (label) text(ctx, label, x, y + r + 18, 12);
  ctx.restore();
}

function clear(ctx, w, h) {
  const gradient = ctx.createLinearGradient(0, 0, w, h);
  gradient.addColorStop(0, theme() === 'dark' ? '#07111f' : '#ffffff');
  gradient.addColorStop(1, theme() === 'dark' ? '#10213a' : '#f2f7ff');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = rgba(colors.blue, theme() === 'dark' ? .1 : .06);
  for (let x = 0; x < w; x += 42) for (let y = 0; y < h; y += 42) ctx.fillRect(x, y, 1, 1);
}

function draw(ctx, w, h, time) {
  clear(ctx, w, h);
  const center = { x: w * .5, y: h * .46 };
  const signals = [
    { label: 'Logs', x: w * .16, y: h * .22, color: colors.cyan },
    { label: 'Metrics', x: w * .84, y: h * .24, color: colors.green },
    { label: 'Traces', x: w * .18, y: h * .74, color: colors.yellow },
    { label: 'Alerts', x: w * .82, y: h * .74, color: colors.red },
  ];
  const pulse = reduceMotion ? .72 : (time * .0009) % 1;
  signals.forEach((signal, i) => {
    line(ctx, signal, center, signal.color);
    const p = point(signal, center, (pulse + i * .22) % 1);
    node(ctx, signal.x, signal.y, 17, signal.color, signal.label);
    node(ctx, p.x, p.y, 5, signal.color, '');
  });
  for (let i = 0; i < 4; i += 1) {
    ctx.strokeStyle = rgba(colors.blue, .14 + i * .07);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(center.x, center.y, 42 + i * 26 + Math.sin(time * .003 + i) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  node(ctx, center.x, center.y, 32, colors.blue, 'Correlation Engine');
  const chain = [
    { x: w * .32, y: h * .59, label: 'Database timeout', color: colors.red },
    { x: w * .5, y: h * .68, label: 'Payment latency', color: colors.warning },
    { x: w * .69, y: h * .59, label: 'Alert firing', color: colors.red },
  ];
  chain.forEach((item, i) => {
    if (i > 0) line(ctx, chain[i - 1], item, item.color, .62, 3);
    node(ctx, item.x, item.y, 13, item.color, item.label);
  });
  rounded(ctx, w * .18, h * .82, w * .64, 60, 8);
  ctx.fillStyle = theme() === 'dark' ? 'rgba(18,104,243,.18)' : 'rgba(18,104,243,.09)';
  ctx.fill();
  ctx.strokeStyle = rgba(colors.blue, .34);
  ctx.stroke();
  text(ctx, 'AI insight: prioritize DB connection pool and retry budget.', w * .5, h * .865, 14);
}

function start(stage) {
  if (!stage) return;
  const canvas = stage.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const resize = () => {
    const rect = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const frame = (time = 0) => {
    const rect = canvas.getBoundingClientRect();
    draw(ctx, rect.width, rect.height, time);
    if (!reduceMotion) requestAnimationFrame(frame);
  };
  resize();
  stage.classList.add('simulation-ready');
  window.addEventListener('resize', resize);
  window.addEventListener('re8ch-theme-change', () => frame(0));
  frame();
}

stages.forEach(start);
