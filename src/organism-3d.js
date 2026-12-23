// Signal organism: real signal strips stream from an organic periphery (heart,
// skin, hearing) into the core, where the product's creature watches them.
// Radius = time (outer rim = now, core = 24 h ago), height = robust z-score.
// Moments when several strips leave their baseline together are stitched into
// glowing rings; a focused strip grows nerves to the strips it correlates with.
// Dependency-free canvas renderer: perspective camera, orbit, zoom, pan,
// click-to-focus. Text goes through textContent or the canvas, never innerHTML.
(() => {
  const root = document.querySelector('[data-organism]');
  if (!root) return;
  const stage = root.querySelector('[data-organism-stage]');
  const canvas = stage && stage.querySelector('canvas');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const data = JSON.parse(root.querySelector('[data-organism-data]').textContent);
  const { series, pairs, events, t, points, start, stepSeconds } = data;
  const panel = root.querySelector('[data-organism-panel]');
  const initialPanel = [...panel.childNodes].map((n) => n.cloneNode(true));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fill = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

  // ---------- palette ----------
  const ORGAN = {
    heart: { rgb: [255, 106, 94], label: t.organs.heart },
    skin: { rgb: [255, 210, 31], label: t.organs.skin },
    ear: { rgb: [58, 162, 255], label: t.organs.ear },
  };
  const STITCH = [255, 243, 236];
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // ---------- scene ----------
  const R_IN = 1.25;
  const R_OUT = 5.4;
  const FLOOR = -0.42;
  const order = ['heart', 'skin', 'ear'];
  const sectors = order.map((o) => series.map((s, k) => (s.organ === o ? k : -1)).filter((k) => k >= 0));
  const GAPA = 0.2;
  const total = Math.PI * 2 - GAPA * order.length;
  const per = total / series.length;
  // Two layouts: grouped by organ (a metaphor, the default) or ordered so the
  // strongest correlates sit side by side. `angle` is blended between them.
  const angleOrgan = [];
  let a0 = -Math.PI / 2 - (sectors[0].length * per) / 2;
  sectors.forEach((ks) => {
    ks.forEach((k, j) => { angleOrgan[k] = a0 + (j + 0.5) * per; });
    a0 += ks.length * per + GAPA;
  });
  const angleCorr = [];
  data.corrOrder.forEach((k, j) => { angleCorr[k] = -Math.PI / 2 + (j / series.length) * Math.PI * 2; });
  const angle = [...angleOrgan];
  let layoutMix = 0;
  let layoutTarget = 0;
  function blendAngles() {
    const u = layoutMix * layoutMix * (3 - 2 * layoutMix);
    for (let k = 0; k < series.length; k += 1) {
      let d = angleCorr[k] - angleOrgan[k];
      d = Math.atan2(Math.sin(d), Math.cos(d));
      angle[k] = angleOrgan[k] + d * u;
    }
  }
  const radiusOf = (ti) => R_IN + (ti / (points - 1)) * (R_OUT - R_IN);
  // ECG-like: small wiggle inside the baseline band, sharp rise outside it.
  const heightOf = (z) => 0.12 * Math.tanh(z / 2) + Math.sign(z) * 1.15 * Math.tanh(Math.max(0, Math.abs(z) - 2) / 4);
  const pos = (k, ti, y) => {
    const r = radiusOf(ti);
    return [Math.cos(angle[k]) * r, y === undefined ? heightOf(series[k].z[ti]) : y, Math.sin(angle[k]) * r];
  };
  const strips = series.map((s, k) => ({
    k,
    organ: s.organ,
    line: [],
  }));
  const relayout = () => strips.forEach((s) => { s.line = series[s.k].z.map((_, ti) => pos(s.k, ti)); });
  relayout();
  // Eyes: one per dashboard. Each subscribes to a set of strips; a strip can feed several eyes.
  const ids = new Map(series.map((s, k) => [s.id, k]));
  const eyes = (data.dashboards || []).map((d, i) => ({
    i, id: d.id, label: t.dashboards[d.id] || d.id,
    ks: d.signals.map((id) => ids.get(id)).filter((k) => k !== undefined),
    look: -Math.PI / 2 + i, open: 1, excite: 0, wander: i * 2.1,
  }));
  const subscribers = (k) => eyes.filter((e) => e.ks.includes(k));
  const circMean = (ks) => { const v = ks.reduce((a, k) => [a[0] + Math.cos(angle[k]), a[1] + Math.sin(angle[k])], [0, 0]); return Math.atan2(v[1], v[0]); };
  const partners = (k) => pairs.filter((p) => (p.a === k || p.b === k) && p.level >= 1).map((p) => ({ k: p.a === k ? p.b : p.a, r: p.r, lag: p.a === k ? p.lag : -p.lag, level: p.level, blockedBy: p.blockedBy }));
  const evIndex = new Map(events.map((e, i) => [e.t, i]));

  // ---------- camera ----------
  const home = { yaw: 0.0, pitch: 0.55, zoom: 1, cx: 0, cy: 0.2, cz: 0.3 };
  const cam = { ...home };
  const FOCAL = 16;
  let target = null;
  let selected = null; // { type: 'strip', k } | { type: 'event', i }
  let hover = null;
  let dpr = 1;
  let W = 0;
  let H = 0;
  let base = 1;

  function project([px, py, pz]) {
    const x = px - cam.cx; const y = py - cam.cy; const z = pz - cam.cz;
    const cy = Math.cos(cam.yaw); const sy = Math.sin(cam.yaw);
    const cp = Math.cos(cam.pitch); const sp = Math.sin(cam.pitch);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const y2 = y * cp - z1 * sp;
    const z2 = y * sp + z1 * cp;
    // Larger z2 is farther from the viewer.
    const s = (base * cam.zoom * FOCAL) / Math.max(1, FOCAL + z2);
    return [W / 2 + x1 * s, H * 0.6 - y2 * s, z2, s];
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width;
    H = rect.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    base = Math.min(W * 0.45, H * 0.6) / (R_OUT + 1.4);
    draw();
  }

  // ---------- drawing helpers ----------
  function path(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  }
  function arcPoints(r, aFrom, aTo, y, steps = 48) {
    const out = [];
    for (let i = 0; i <= steps; i += 1) {
      const a = aFrom + ((aTo - aFrom) * i) / steps;
      out.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    return out;
  }
  function focusOf() { return selected || hover; }
  function stripAlpha(k) {
    const f = focusOf();
    if (!f) return 1;
    if (f.type === 'strip') {
      if (f.k === k) return 1;
      return partners(f.k).some((p) => p.k === k) ? 0.75 : 0.12;
    }
    if (f.type === 'event') return events[f.i].hits.some((h) => h.k === k) ? 1 : 0.14;
    if (f.type === 'dash') return eyes[f.d].ks.includes(k) ? 1 : 0.1;
    return 1;
  }

  let clock = 0; // seconds of animation time
  let bead = points - 1; // index the inbound pulse is at
  const flash = new Map(); // event index -> remaining glow (0..1)
  let attention = { i: null };
  let drawnLines = [];
  let drawnRings = [];

  function drawBackground() {
    const c = project([0, 0, 0]);
    const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], Math.min(W, H) * 0.5);
    g.addColorStop(0, 'rgba(70, 8, 16, 0.55)');
    g.addColorStop(0.35, 'rgba(18, 6, 14, 0.35)');
    g.addColorStop(1, 'rgba(3, 4, 9, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  function drawFloor() {
    // Time rings on the floor: the same radius is the same moment on every strip.
    ctx.save();
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    for (let h = 0; h <= 24; h += W < 640 ? 12 : 6) {
      const ti = Math.round(((24 - h) * 3600) / stepSeconds);
      const r = radiusOf(Math.min(points - 1, ti));
      const pts = arcPoints(r, 0, Math.PI * 2, FLOOR, 96).map(project);
      path(pts);
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      const lp = project([Math.cos(Math.PI / 2 + 0.08) * r, FLOOR, Math.sin(Math.PI / 2 + 0.08) * r]);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.fillText(h === 0 ? t.now : fill(t.hoursAgo, { h }), lp[0], lp[1] + 14);
    }
    ctx.restore();
  }

  function drawMembranes() {
    // The organic periphery: one breathing membrane per organ, outside the strips.
    sectors.forEach((ks, si) => {
      const organ = order[si];
      const col = ORGAN[organ].rgb;
      const aFrom = angle[ks[0]] - per * 0.5;
      const aTo = angle[ks[ks.length - 1]] + per * 0.5;
      const f = focusOf();
      const lit = !f || (f.type === 'strip' && series[f.k].organ === organ) || (f.type === 'event' && events[f.i].hits.some((h) => series[h.k].organ === organ)) || (f.type === 'dash' && eyes[f.d].ks.some((k) => series[k].organ === organ));
      ctx.globalAlpha = Math.max(0, 1 - layoutMix * 1.4);
      if (ctx.globalAlpha <= 0.01) { ctx.globalAlpha = 1; return; }
      for (let layer = 0; layer < 3; layer += 1) {
        const pts = [];
        const steps = 72;
        for (let i = 0; i <= steps; i += 1) {
          const a = aFrom + ((aTo - aFrom) * i) / steps;
          const wob = 0.12 * Math.sin(a * 9 + clock * (1.3 + layer * 0.4) + si) + 0.07 * Math.sin(a * 23 - clock * 2.1);
          const beat = organ === 'heart' ? 0.18 * Math.max(0, Math.sin(clock * 5.2)) ** 8 : 0;
          const r = R_OUT + 0.38 + layer * 0.17 + wob * (0.6 + layer * 0.3) + beat;
          pts.push(project([Math.cos(a) * r, FLOOR + 0.25 + layer * 0.12 + 0.12 * Math.sin(a * 5 + clock), Math.sin(a) * r]));
        }
        path(pts);
        ctx.strokeStyle = rgba(col, (lit ? 0.55 : 0.15) / (layer + 1));
        ctx.lineWidth = 3 - layer;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      // Organ label just outside the membrane.
      const mid = (aFrom + aTo) / 2;
      const lp = project([Math.cos(mid) * (R_OUT + 1.25), FLOOR + 0.3, Math.sin(mid) * (R_OUT + 1.25)]);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '600 13px Inter, ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = rgba(col, lit ? 0.95 : 0.4);
      ctx.fillText(ORGAN[organ].label[0].toUpperCase(), lp[0], lp[1]);
      ctx.font = '11px Inter, ui-sans-serif, system-ui, sans-serif';
      ctx.fillStyle = `rgba(148,163,184,${lit ? 0.75 : 0.3})`;
      if (W > 640 && f && lit) ctx.fillText(ORGAN[organ].label[1], lp[0], lp[1] + 15);
      ctx.restore();
      ctx.globalAlpha = 1;
    });
  }

  function drawStrip(s) {
    const alpha = stripAlpha(s.k);
    const col = ORGAN[s.organ].rgb;
    const line = s.line.map(project);
    // ECG paper standing on the floor.
    const top = 1.3;
    const paper = [pos(s.k, 0, FLOOR), pos(s.k, points - 1, FLOOR), pos(s.k, points - 1, top), pos(s.k, 0, top)].map(project);
    path(paper);
    ctx.closePath();
    ctx.fillStyle = rgba(col, 0.045 * alpha);
    ctx.fill();
    // Paper grid: one vertical every hour, three horizontals.
    ctx.beginPath();
    for (let ti = 0; ti < points; ti += 3) {
      const a = project(pos(s.k, ti, FLOOR));
      const b = project(pos(s.k, ti, top));
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    for (const y of [FLOOR, 0, top]) {
      const a = project(pos(s.k, 0, y));
      const b = project(pos(s.k, points - 1, y));
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
    }
    ctx.strokeStyle = rgba(col, 0.07 * alpha);
    ctx.lineWidth = 0.6;
    ctx.stroke();
    // Tendril from the inner end down into the core.
    const inner = s.line[0];
    const tendril = [];
    for (let i = 0; i <= 16; i += 1) {
      const u = i / 16;
      const r = R_IN * (1 - u) + 0.55 * u;
      const y = inner[1] * (1 - u) * (1 - u) + 0.15 * u;
      tendril.push(project([Math.cos(angle[s.k] + 0.25 * Math.sin(u * 3 + clock * 0.8 + s.k)) * r, y, Math.sin(angle[s.k] + 0.25 * Math.sin(u * 3 + clock * 0.8 + s.k)) * r]));
    }
    path(tendril);
    ctx.strokeStyle = rgba(col, 0.35 * alpha);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // The signal itself, with a soft glow.
    path(line);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rgba(col, 0.22 * alpha);
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = rgba(col, 0.95 * alpha);
    ctx.lineWidth = selected && selected.type === 'strip' && selected.k === s.k ? 2.4 : 1.5;
    ctx.stroke();
    // Inbound pulse: a bead riding the strip toward the core.
    if (!reduceMotion) {
      const i0 = Math.floor(bead);
      const u = bead - i0;
      const a = s.line[i0];
      const b = s.line[Math.min(points - 1, i0 + 1)];
      const p = project([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
      const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 9);
      g.addColorStop(0, rgba([255, 255, 255], 0.9 * alpha));
      g.addColorStop(0.3, rgba(col, 0.7 * alpha));
      g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(p[0] - 9, p[1] - 9, 18, 18);
    }
    drawnLines.push({ k: s.k, pts: line });
  }

  function drawStitches() {
    drawnRings = [];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    events.forEach((e, i) => {
      const f = focusOf();
      const on = !f || (f.type === 'event' && f.i === i);
      const near = f && ((f.type === 'strip' && e.hits.some((h) => h.k === f.k)) || (f.type === 'dash' && e.hits.filter((h) => eyes[f.d].ks.includes(h.k)).length >= 2));
      const glow = flash.get(i) || 0;
      const r = radiusOf(e.t);
      // The ring: a full circle on the floor at this moment's radius...
      const ring = arcPoints(r, 0, Math.PI * 2, FLOOR, 120).map(project);
      path(ring);
      ctx.setLineDash([1, 6]);
      ctx.strokeStyle = rgba(STITCH, (on ? 0.16 : 0.05) + glow * 0.4);
      ctx.lineWidth = 1 + glow * 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
      // ...and the stitch: a thread through each strip that spiked, at its peak.
      const hits = [...e.hits].sort((x, y) => angle[x.k] - angle[y.k]);
      const knots = hits.map((h) => pos(h.k, e.t));
      const thread = [];
      for (let j = 0; j < knots.length; j += 1) {
        const p = knots[j];
        const q = knots[(j + 1) % knots.length];
        let a1 = angle[hits[j].k];
        let a2 = angle[hits[(j + 1) % hits.length].k];
        if (a2 <= a1) a2 += Math.PI * 2;
        const steps = Math.max(4, Math.round((a2 - a1) * 14));
        for (let s = 0; s <= steps; s += 1) {
          const u = s / steps;
          const a = a1 + (a2 - a1) * u;
          const sag = Math.sin(Math.PI * u) * 0.35;
          thread.push(project([Math.cos(a) * r, p[1] + (q[1] - p[1]) * u + sag, Math.sin(a) * r]));
        }
      }
      if (thread.length > 1) {
        path(thread);
        ctx.strokeStyle = rgba(STITCH, (on ? 0.5 : near ? 0.2 : 0.08) + glow * 0.5);
        ctx.lineWidth = (selected && selected.type === 'event' && selected.i === i ? 2.6 : 1.4) + glow * 1.5;
        ctx.stroke();
      }
      knots.forEach((k) => {
        const p = project(k);
        ctx.beginPath();
        ctx.arc(p[0], p[1], 2.6 + glow * 3, 0, Math.PI * 2);
        ctx.fillStyle = rgba(STITCH, (on ? 0.9 : near ? 0.6 : 0.2) + glow * 0.1);
        ctx.fill();
      });
      drawnRings.push({ i, pts: thread.concat(ring) });
    });
    ctx.restore();
  }

  function drawNerves() {
    const f = focusOf();
    if (!f || f.type !== 'strip') return;
    const from = pos(f.k, Math.round(points * 0.62), 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    partners(f.k).forEach((p) => {
      const to = pos(p.k, Math.round(points * 0.62), 0.9);
      const ctl = [(from[0] + to[0]) * 0.15, 2.6 + Math.abs(p.r), (from[2] + to[2]) * 0.15];
      const pts = [];
      for (let i = 0; i <= 40; i += 1) {
        const u = i / 40;
        const w = (1 - u) * (1 - u); const m = 2 * u * (1 - u); const v = u * u;
        pts.push(project([from[0] * w + ctl[0] * m + to[0] * v, from[1] * w + ctl[1] * m + to[1] * v, from[2] * w + ctl[2] * m + to[2] * v]));
      }
      path(pts);
      const col = p.r < 0 ? [125, 211, 252] : ORGAN[series[f.k].organ].rgb;
      ctx.strokeStyle = rgba(col, 0.45 + Math.abs(p.r) * 0.55);
      ctx.lineWidth = 1.2 + Math.abs(p.r) * 4;
      if (p.r < 0) ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
      const mid = pts[20];
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(241,245,249,0.92)';
      ctx.fillText(`r ${p.r > 0 ? '+' : ''}${p.r.toFixed(2)}`, mid[0], mid[1] - 6);
    });
    ctx.restore();
  }

  function drawCore() {
    // The creature: a ring of cilia around layered membranes, and an eye whose
    // slit pupil follows whatever is pulling its attention.
    const c = project([0, 0.35, 0]);
    const R = Math.max(26, c[3] * 0.78);
    const excited = flash.size ? 1 : 0;
    const breathe = 1 + 0.035 * Math.sin(clock * 1.7) + (bead < 1.2 && !reduceMotion ? 0.06 : 0);
    // Halo.
    const halo = ctx.createRadialGradient(c[0], c[1], R * 0.4, c[0], c[1], R * 2.6);
    halo.addColorStop(0, `rgba(255, 60, 70, ${0.28 + excited * 0.15})`);
    halo.addColorStop(1, 'rgba(255, 60, 70, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(c[0], c[1], R * 2.6, 0, Math.PI * 2); ctx.fill();
    // Cilia: short tendrils that sway, longer when excited.
    ctx.lineCap = 'round';
    for (let i = 0; i < 44; i += 1) {
      const a = (i / 44) * Math.PI * 2;
      const sway = 0.22 * Math.sin(clock * 1.6 + i * 0.7);
      const len = R * (0.42 + 0.18 * Math.sin(i * 2.3 + clock) + excited * 0.25);
      const r0 = R * 1.05 * breathe;
      const x0 = c[0] + Math.cos(a) * r0; const y0 = c[1] + Math.sin(a) * r0 * 0.8;
      const x1 = c[0] + Math.cos(a + sway) * (r0 + len); const y1 = c[1] + Math.sin(a + sway) * (r0 + len) * 0.8;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(c[0] + Math.cos(a - sway) * (r0 + len * 0.6), c[1] + Math.sin(a - sway) * (r0 + len * 0.6) * 0.8, x1, y1);
      ctx.strokeStyle = `rgba(255, ${90 + (i % 3) * 20}, ${100 + (i % 4) * 10}, 0.55)`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Membranes.
    for (let layer = 2; layer >= 0; layer -= 1) {
      const rr = R * (1 + layer * 0.14) * breathe;
      ctx.beginPath();
      for (let i = 0; i <= 72; i += 1) {
        const a = (i / 72) * Math.PI * 2;
        const wob = 1 + 0.05 * Math.sin(a * 5 + clock * (0.9 + layer * 0.3)) + 0.03 * Math.sin(a * 11 - clock * 1.4 + layer);
        const x = c[0] + Math.cos(a) * rr * wob;
        const y = c[1] + Math.sin(a) * rr * wob * 0.8;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
      const g = ctx.createRadialGradient(c[0], c[1] - rr * 0.3, rr * 0.1, c[0], c[1], rr);
      g.addColorStop(0, `rgba(${150 - layer * 30}, ${22 + layer * 4}, ${36 + layer * 6}, 1)`);
      g.addColorStop(1, `rgba(${46 - layer * 8}, 6, 16, 1)`);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 110, 120, ${0.55 - layer * 0.15})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // Eyes float out in the field, each above the strips its dashboard watches,
  // tethered to the core by a stalk.
  function eyeWorld(e) {
    const a = circMean(e.ks);
    const r = R_IN + (R_OUT - R_IN) * 0.42;
    return [Math.cos(a) * r, 1.9 + 0.12 * Math.sin(clock * 0.9 + e.i * 2), Math.sin(a) * r];
  }
  function drawEyes() {
    drawnEyes = [];
    const list = eyes.map((e) => ({ e, w: eyeWorld(e), p: project(eyeWorld(e)) })).sort((x, y) => y.p[2] - x.p[2]);
    const f = focusOf();
    const core = project([0, 0.6, 0]);
    for (const { e, w, p } of list) {
      const pts = [];
      for (let i = 0; i <= 24; i += 1) {
        const u = i / 24;
        const sway = 0.15 * Math.sin(u * 4 + clock * 1.2 + e.i);
        pts.push(project([w[0] * u + sway, 0.6 + (w[1] - 0.6) * Math.sin((u * Math.PI) / 2) - 0.1 * u, w[2] * u - sway]));
      }
      path(pts);
      ctx.strokeStyle = `rgba(255, 80, 95, ${0.25 + e.excite * 0.35})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      void core;
    }
    for (const { e, p } of list) {
      // Subscription threads: eye -> inner end of each strip it watches.
      if (f && f.type === 'dash' && f.d === e.i) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        e.ks.forEach((k) => {
          const q = project(pos(k, Math.round(points * 0.42)));
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          ctx.quadraticCurveTo((p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 30, q[0], q[1]);
          ctx.strokeStyle = rgba(ORGAN[series[k].organ].rgb, 0.8);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        });
        ctx.restore();
      }
      drawEye(e, p[0], p[1], Math.max(12, p[3] * 0.32) * (f && f.type === 'dash' && f.d === e.i ? 1.2 : 1));
    }
  }

  let drawnEyes = [];
  function drawEye(e, cx, cy, ir) {
    const look = project([Math.cos(e.look) * 3, 0.35, Math.sin(e.look) * 3]);
    const c0 = [cx, cy];
    let dx = look[0] - c0[0]; let dy = look[1] - c0[1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const open = Math.max(0.08, e.open);
    ctx.save();
    // Socket.
    ctx.beginPath();
    ctx.ellipse(cx, cy, ir * 1.12, ir * 0.9 * open + ir * 0.06, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10, 2, 6, 0.95)';
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 110, 120, ${0.35 + e.excite * 0.5})`;
    ctx.lineWidth = 1 + e.excite;
    ctx.stroke();
    // Lids: clip the iris to the open part.
    ctx.beginPath();
    ctx.ellipse(cx, cy, ir * 1.05, ir * 0.82 * open, 0, 0, Math.PI * 2);
    ctx.clip();
    const ix = cx + dx * ir * 0.14;
    const iy = cy + dy * ir * 0.1;
    const gi = ctx.createRadialGradient(ix + dx * ir * 0.3, iy + dy * ir * 0.25, 0, ix, iy, ir);
    gi.addColorStop(0, 'rgba(255, 226, 150, 1)');
    gi.addColorStop(0.35, 'rgba(255, 140, 60, 1)');
    gi.addColorStop(0.75, 'rgba(206, 30, 40, 1)');
    gi.addColorStop(1, 'rgba(70, 6, 14, 1)');
    ctx.beginPath();
    ctx.ellipse(ix, iy, ir, ir * 0.8, 0, 0, Math.PI * 2);
    ctx.fillStyle = gi;
    ctx.fill();
    ctx.strokeStyle = 'rgba(80, 8, 10, 0.35)';
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 28; i += 1) {
      const a = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(ix + Math.cos(a) * ir * 0.25, iy + Math.sin(a) * ir * 0.2);
      ctx.lineTo(ix + Math.cos(a + 0.1) * ir, iy + Math.sin(a + 0.1) * ir * 0.8);
      ctx.stroke();
    }
    const px = ix + dx * ir * 0.32;
    const py = iy + dy * ir * 0.26;
    ctx.beginPath();
    ctx.ellipse(px, py, ir * (0.12 + e.excite * 0.14), ir * 0.66, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#050106';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ix - ir * 0.32, iy - ir * 0.34, Math.max(1.5, ir * 0.11), Math.max(1, ir * 0.07), -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fill();
    ctx.restore();
    drawnEyes.push({ d: e.i, x: cx, y: cy, r: ir * 1.1 });
  }

  // Where each eye looks and how open it is, from the current focus or event.
  function steerEyes(dt) {
    const f = focusOf();
    const flashed = [...flash.keys()].pop();
    for (const e of eyes) {
      let lookAt = null; let open = 0.85; let excite = 0;
      if (f && f.type === 'dash') {
        if (f.d === e.i) { lookAt = circMean(e.ks) + 0.6 * Math.sin(clock * 0.7); open = 1; excite = 0.4; } else open = 0.25;
      } else if (f && f.type === 'strip') {
        if (e.ks.includes(f.k)) { lookAt = angle[f.k]; open = 1; excite = 0.5; } else open = 0.3;
      } else {
        const i = f && f.type === 'event' ? f.i : flashed;
        if (i !== undefined && i !== null) {
          const mine = events[i].hits.filter((h) => e.ks.includes(h.k)).map((h) => h.k);
          if (mine.length) { lookAt = circMean(mine); open = 1; excite = Math.min(1, mine.length / 3); } else open = 0.45;
        }
      }
      if (lookAt === null) { e.wander += dt * 0.25; lookAt = circMean(e.ks) + 1.1 * Math.sin(e.wander); }
      let d = lookAt - e.look;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = Math.min(1, dt * 4);
      e.look += d * k;
      e.open += (open - e.open) * k;
      e.excite += (excite - e.excite) * k;
    }
  }

  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawFloor();
    drawMembranes();
    drawnLines = [];
    // Painter's order: strips behind the core, the core, strips in front.
    const depth = (k) => project(pos(k, Math.round(points / 2), 0))[2];
    const sorted = strips.map((s) => ({ s, d: depth(s.k) })).sort((a, b) => b.d - a.d);
    const core = project([0, 0, 0])[2];
    let coreDrawn = false;
    for (const { s, d } of sorted) {
      if (!coreDrawn && d < core) { drawCore(); coreDrawn = true; }
      drawStrip(s);
    }
    if (!coreDrawn) drawCore();
    drawStitches();
    drawNerves();
    drawEyes();
    drawStripLabels();
  }

  function drawStripLabels() {
    ctx.save();
    ctx.font = '11px Inter, ui-sans-serif, system-ui, sans-serif';
    const f = focusOf();
    strips.forEach((s) => {
      const alpha = stripAlpha(s.k);
      if (f && alpha < 0.5) return;
      const p = project(pos(s.k, points - 1, 1.45));
      ctx.textAlign = Math.cos(angle[s.k] + cam.yaw) >= 0 ? 'left' : 'right';
      ctx.fillStyle = `rgba(226,232,240,${0.8 * alpha})`;
      if (W > 560 || (f && alpha === 1)) ctx.fillText(t.labels[series[s.k].id], p[0], p[1]);
    });
    ctx.restore();
  }

  // ---------- picking ----------
  function distToPolyline(px, py, pts) {
    let best = Infinity;
    for (let i = 1; i < pts.length; i += 1) {
      const [x1, y1] = pts[i - 1]; const [x2, y2] = pts[i];
      const dx = x2 - x1; const dy = y2 - y1;
      const l = dx * dx + dy * dy || 1;
      const u = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
      best = Math.min(best, Math.hypot(px - (x1 + u * dx), py - (y1 + u * dy)));
    }
    return best;
  }
  function pick(px, py) {
    let best = null;
    for (const e of drawnEyes) {
      const d = Math.hypot(px - e.x, py - e.y);
      if (d < e.r && (!best || d < best.d)) best = { type: 'dash', d: e.d, dist: d };
    }
    if (best) return best;
    for (const r of drawnRings) {
      const d = distToPolyline(px, py, r.pts.slice(0, -121));
      if (d < 9 && (!best || d < best.d)) best = { type: 'event', i: r.i, d };
    }
    if (best) return best;
    for (const l of drawnLines) {
      const d = distToPolyline(px, py, l.pts);
      if (d < 10 && (!best || d < best.d)) best = { type: 'strip', k: l.k, d };
    }
    return best;
  }

  // ---------- panel (DOM only) ----------
  const el = (tag, cls, ...kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const k of kids) if (k !== null && k !== undefined && k !== false) n.append(k instanceof Node ? k : String(k));
    return n;
  };
  const num = (v) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2));
  const at = (ti) => new Date(Date.parse(start) + ti * stepSeconds * 1000);
  const hhmm = (d) => `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
  const setPanel = (...kids) => panel.replaceChildren(...kids.filter(Boolean));
  const swatch = (organ) => { const i = el('i', 'sw'); i.style.background = rgba(ORGAN[organ].rgb, 1); return i; };

  function showStrip(k) {
    const s = series[k];
    const peak = Math.max(...s.values);
    const ps = partners(k);
    const evs = events.filter((e) => e.hits.some((h) => h.k === k));
    setPanel(
      el('div', 'ph',
        el('p', 'kind', swatch(s.organ), `${ORGAN[s.organ].label[0]} · ${t.strip}`),
        el('h3', null, t.labels[s.id], el('span', null, ` ${s.unit}`))),
      el('dl', null,
        el('div', null, el('dt', null, t.median), el('dd', null, num(s.median))),
        el('div', null, el('dt', null, t.peak), el('dd', null, num(peak))),
        el('div', null, el('dt', null, t.events), el('dd', evs.length ? 'hot' : null, String(evs.length)))),
      s.beat ? el('p', 'note', fill(t.beat, { m: (s.beat.period * stepSeconds) / 60, name: data.name })) : null,
      el('p', 'share', t.movesWith),
      ps.length
        ? el('ul', null, ...ps.map((p) => el('li', null, swatch(series[p.k].organ), t.labels[series[p.k].id],
          el('span', null, `L${p.level} · r ${p.r > 0 ? '+' : ''}${p.r.toFixed(2)}${p.r < 0 ? ` · ${t.inverse}` : ''} · ${p.lag ? fill(t.lagged, { m: Math.abs(p.lag * stepSeconds) / 60 }) : t.sameStep}`, el('br'), el('small', null, `${t.levels[p.level]}${p.blockedBy ? ` · ${t.notHigher}: ${t.blockers[p.blockedBy] || p.blockedBy}` : ''}`)))))
        : el('p', 'note', t.noPartner),
      el('code', 'q', `${t.query}: ${s.query}`),
    );
  }
  function showEvent(i) {
    const e = events[i];
    setPanel(
      el('div', 'ph',
        el('p', 'kind', el('i', 'sw stitch'), t.moment),
        el('h3', null, hhmm(at(e.t)), el('span', null, ` ${at(e.t).toISOString().slice(0, 10)}`))),
      el('p', 'share', fill(t.together, { n: e.hits.length })),
      el('ul', null, ...e.hits.map((h) => el('li', null, swatch(series[h.k].organ), t.labels[series[h.k].id],
        el('span', null, `${num(h.v)} ${series[h.k].unit} · ${h.x.toFixed(2)}${t.baseline} · z ${h.z > 0 ? '+' : ''}${h.z}`)))),
    );
  }
  function showDash(d) {
    const e = eyes[d];
    const set = new Set(e.ks);
    const inside = pairs.filter((p) => set.has(p.a) && set.has(p.b));
    const woke = events.filter((ev) => ev.hits.filter((h) => set.has(h.k)).length >= 2);
    setPanel(
      el('div', 'ph', el('p', 'kind', el('i', 'sw eye'), t.dash), el('h3', null, e.label, el('span', null, ` ${fill(t.watches, { n: e.ks.length })}`))),
      el('ul', null, ...e.ks.map((k) => {
        const others = subscribers(k).filter((o) => o.i !== d).map((o) => o.label);
        return el('li', null, swatch(series[k].organ), t.labels[series[k].id], el('span', null, others.length ? `${t.sharedWith}: ${others.join(', ')}` : ''));
      })),
      el('p', 'share', t.inside),
      inside.length ? el('ul', null, ...inside.map((p) => el('li', null, `${t.labels[series[p.a].id]} ↔ ${t.labels[series[p.b].id]}`, el('span', null, `L${p.level} · r ${p.r > 0 ? '+' : ''}${p.r.toFixed(2)}`)))) : el('p', 'note', t.noPartner),
      el('p', 'share', `${t.woke}: ${woke.length}`),
      woke.length ? el('ul', null, ...woke.map((ev) => el('li', null, el('i', 'sw stitch'), hhmm(at(ev.t)), el('span', null, `${ev.hits.filter((h) => set.has(h.k)).length}/${e.ks.length}`)))) : null,
    );
  }
  function restorePanel() { panel.replaceChildren(...initialPanel.map((n) => n.cloneNode(true))); }

  // ---------- focus & animation ----------
  function animateTo(next) {
    target = { ...cam, ...next };
    if (reduceMotion) { Object.assign(cam, target); target = null; }
    wake();
  }
  function focusStrip(k) {
    selected = { type: 'strip', k };
    attention = { i: null };
    showStrip(k);
    const r = (R_IN + R_OUT) / 2;
    animateTo({ yaw: -angle[k] - Math.PI / 2 + 0.55, pitch: 0.42, zoom: 1.25, cx: Math.cos(angle[k]) * r * 0.35, cy: 0.4, cz: Math.sin(angle[k]) * r * 0.35 });
    syncChips();
  }
  function focusEvent(i) {
    selected = { type: 'event', i };
    const e = events[i];
    attention = { i };
    setAttention();
    flash.set(i, 1);
    showEvent(i);
    animateTo({ pitch: 0.95, zoom: 1.05 + (R_OUT - radiusOf(e.t)) * 0.06, cx: 0, cy: 0, cz: 0 });
    syncChips();
  }
  function focusDash(d) {
    selected = { type: 'dash', d };
    showDash(d);
    animateTo({ pitch: 0.75, zoom: 1.35, cx: 0, cy: 0.3, cz: 0 });
    syncChips();
  }
  function reset() {
    selected = null;
    hover = null;
    restorePanel();
    animateTo({ ...home });
    syncChips();
  }

  let raf = 0;
  let lastTs = 0;
  let visible = true;
  function loop(ts) {
    raf = 0;
    const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
    lastTs = ts;
    let moving = false;
    if (target) {
      let done = true;
      for (const k of Object.keys(target)) {
        let d = target[k] - cam[k];
        if (k === 'yaw') d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) > 1e-3) { cam[k] += d * 0.12; done = false; } else cam[k] = target[k];
      }
      if (done) target = null; else moving = true;
    }
    if (layoutMix !== layoutTarget) {
      const step = reduceMotion ? 1 : dt * 0.9;
      layoutMix = layoutTarget > layoutMix ? Math.min(layoutTarget, layoutMix + step) : Math.max(layoutTarget, layoutMix - step);
      blendAngles();
      relayout();
      moving = true;
    }
    steerEyes(reduceMotion ? 1 : dt);
    if (!reduceMotion) {
      clock += dt;
      // The pulse travels from the rim (now) to the core (24 h ago) in ~14 s.
      const prev = bead;
      bead -= dt * (points / 14);
      if (bead < 0) bead += points - 1;
      events.forEach((e, i) => {
        if (prev >= e.t && bead < e.t) {
          flash.set(i, 1);
          if (!selected) { attention = { i }; setAttention(); }
        }
      });
      for (const [i, g] of flash) { const n = g - dt * 0.7; if (n <= 0) flash.delete(i); else flash.set(i, n); }
      if (!selected && !dragging) cam.yaw += dt * 0.025;
      moving = true;
    }
    draw();
    if (moving && visible) raf = requestAnimationFrame(loop);
  }
  function wake() { if (!raf) { lastTs = 0; raf = requestAnimationFrame(loop); } }

  const attentionNode = root.querySelector('[data-organism-attention]');
  function setAttention() {
    if (!attentionNode) return;
    const e = attention.i !== null ? events[attention.i] : null;
    const n = e ? eyes.filter((y) => e.hits.some((h) => y.ks.includes(h.k))).length : 0;
    attentionNode.textContent = e ? fill(t.attentionEyes, { n, m: eyes.length, what: `${hhmm(at(e.t))} · ${fill(t.together, { n: e.hits.length })}` }) : '';
  }

  // ---------- input ----------
  const pointers = new Map();
  let dragged = false;
  let dragging = false;
  let last = null;
  let pinch = null;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    dragged = false;
    dragging = true;
    last = [e.clientX, e.clientY, e.shiftKey || e.button === 2];
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom: cam.zoom };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!pointers.has(e.pointerId)) {
      if (selected) { canvas.style.cursor = pick(e.clientX - rect.left, e.clientY - rect.top) ? 'pointer' : 'grab'; return; }
      const hit = pick(e.clientX - rect.left, e.clientY - rect.top);
      const next = hit ? (hit.type === 'strip' ? { type: 'strip', k: hit.k } : hit.type === 'dash' ? { type: 'dash', d: hit.d } : { type: 'event', i: hit.i }) : null;
      if (JSON.stringify(next) !== JSON.stringify(hover)) {
        hover = next;
        if (!hover) restorePanel(); else if (hover.type === 'strip') showStrip(hover.k); else if (hover.type === 'dash') showDash(hover.d); else showEvent(hover.i);
        if (reduceMotion) draw();
      }
      canvas.style.cursor = hit ? 'pointer' : 'grab';
      return;
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      cam.zoom = Math.max(0.55, Math.min(4, pinch.zoom * (Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d)));
      target = null; draw(); return;
    }
    const dx = e.clientX - last[0];
    const dy = e.clientY - last[1];
    if (Math.abs(dx) + Math.abs(dy) > 3) dragged = true;
    if (last[2]) {
      const s = base * cam.zoom;
      cam.cx -= (dx * Math.cos(cam.yaw)) / s;
      cam.cz += (dx * Math.sin(cam.yaw)) / s;
      cam.cy += dy / s;
    } else {
      cam.yaw += dx * 0.008;
      cam.pitch = Math.max(0.12, Math.min(1.4, cam.pitch + dy * 0.006));
    }
    last = [e.clientX, e.clientY, last[2]];
    target = null;
    canvas.style.cursor = 'grabbing';
    draw();
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    dragging = pointers.size > 0;
    if (!dragged && e.type === 'pointerup') {
      const rect = canvas.getBoundingClientRect();
      const hit = pick(e.clientX - rect.left, e.clientY - rect.top);
      if (!hit) reset();
      else if (hit.type === 'event') focusEvent(hit.i);
      else if (hit.type === 'dash') focusDash(hit.d);
      else focusStrip(hit.k);
    }
    canvas.style.cursor = 'grab';
    wake();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { if (!selected && hover) { hover = null; restorePanel(); draw(); } });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // Wheel zoom only once the view is active (clicked or focused) or on a trackpad
  // pinch (ctrlKey), so scrolling past the section never gets trapped.
  canvas.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && document.activeElement !== canvas) return;
    e.preventDefault();
    cam.zoom = Math.max(0.55, Math.min(4, cam.zoom * Math.exp(-e.deltaY * 0.0015)));
    target = null;
    draw();
  }, { passive: false });
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k === '+' || k === '=') cam.zoom = Math.min(4, cam.zoom * 1.2);
    else if (k === '-') cam.zoom = Math.max(0.55, cam.zoom / 1.2);
    else if (k === 'ArrowLeft') cam.yaw -= 0.12;
    else if (k === 'ArrowRight') cam.yaw += 0.12;
    else if (k === 'ArrowUp') cam.pitch = Math.max(0.12, cam.pitch - 0.08);
    else if (k === 'ArrowDown') cam.pitch = Math.min(1.4, cam.pitch + 0.08);
    else if (k === 'Escape' || k === '0') { reset(); return; }
    else return;
    e.preventDefault();
    target = null;
    draw();
  });

  stage.querySelectorAll('[data-organism-action]').forEach((btn) => btn.addEventListener('click', () => {
    const a = btn.dataset.organismAction;
    if (a === 'reset') reset();
    else if (a === 'zoom-in') animateTo({ zoom: Math.min(4, cam.zoom * 1.3) });
    else if (a === 'zoom-out') animateTo({ zoom: Math.max(0.55, cam.zoom / 1.3) });
  }));

  // Accessible jump list: every strip and every stitched moment is a button.
  const selVal = () => (selected.type === 'strip' ? selected.k : selected.type === 'dash' ? selected.d : selected.i);
  const chips = [...root.querySelectorAll('[data-organism-focus]')];
  function syncChips() {
    chips.forEach((c) => {
      const [type, v] = c.dataset.organismFocus.split(':');
      const on = selected && selected.type === type && selVal() === Number(v);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  chips.forEach((c) => c.addEventListener('click', () => {
    const [type, v] = c.dataset.organismFocus.split(':');
    const n = Number(v);
    const same = selected && selected.type === type && selVal() === n;
    if (same) reset(); else if (type === 'strip') focusStrip(n); else if (type === 'dash') focusDash(n); else focusEvent(n);
  }));

  const layoutBtn = root.querySelector('[data-organism-layout]');
  if (layoutBtn) {
    layoutBtn.hidden = false;
    layoutBtn.addEventListener('click', () => {
      layoutTarget = layoutTarget ? 0 : 1;
      layoutBtn.textContent = layoutTarget ? layoutBtn.dataset.labelOrgan : layoutBtn.dataset.labelCorr;
      layoutBtn.setAttribute('aria-pressed', layoutTarget ? 'true' : 'false');
      wake();
    });
  }

  // 2D / 3D toggle
  const toggle = root.querySelector('[data-organism-mode]');
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      const to3d = root.dataset.mode !== '3d';
      root.dataset.mode = to3d ? '3d' : '2d';
      toggle.textContent = to3d ? toggle.dataset.label2d : toggle.dataset.label3d;
      if (to3d) { resize(); wake(); }
    });
  }
  root.dataset.mode = '3d';
  if (toggle) toggle.textContent = toggle.dataset.label2d;

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      visible = entries.some((en) => en.isIntersecting) && !document.hidden;
      if (visible) wake();
    }, { rootMargin: '120px' }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) wake(); });
  void evIndex;
  new ResizeObserver(resize).observe(stage);
  resize();
  wake();
})();
