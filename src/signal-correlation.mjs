// Correlation of the signal snapshot, computed at build time so the page ships
// numbers, not a promise. Robust z-scores (median / MAD) keep one spike from
// flattening the rest of a strip; Pearson runs on those z-scores across small lags.

const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function robustZ(values) {
  const med = median(values);
  let mad = 1.4826 * median(values.map((v) => Math.abs(v - med)));
  if (!mad) {
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    mad = Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length) || 1;
  }
  return values.map((v) => Math.max(-12, Math.min(12, (v - med) / mad)));
}

function pearson(a, b) {
  const n = a.length;
  const ma = a.reduce((x, y) => x + y, 0) / n;
  const mb = b.reduce((x, y) => x + y, 0) / n;
  let num = 0; let da = 0; let db = 0;
  for (let i = 0; i < n; i += 1) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

// A strip with its own steady beat (e.g. an hourly flush) would look like a
// spike on every beat. Find the strongest short period and score against the
// per-phase median instead, so only departures from the beat count.
export function rhythm(values, maxPeriod = 8) {
  let best = { period: 0, r: 0 };
  for (let p = 2; p <= maxPeriod; p += 1) {
    const r = pearson(values.slice(0, -p), values.slice(p));
    if (r > best.r) best = { period: p, r };
  }
  // A slow drift also correlates with itself at every lag; a beat correlates
  // more at its period than with the next step.
  const next = pearson(values.slice(0, -1), values.slice(1));
  return best.r >= 0.6 && best.r - next >= 0.3 ? best : { period: 0, r: best.r };
}

function deseason(values, period) {
  if (!period) return values;
  const phase = Array.from({ length: period }, (_, k) => median(values.filter((_, i) => i % period === k)));
  const base = median(values);
  return values.map((v, i) => v - phase[i % period] + base);
}

export function correlate(snapshot, { maxLag = 2, spike = 3.5, quorum = 3 } = {}) {
  const series = snapshot.series.map((s) => {
    const beat = rhythm(s.values);
    return { ...s, beat, z: robustZ(deseason(s.values, beat.period)), median: median(s.values) };
  });
  const pairs = [];
  for (let i = 0; i < series.length; i += 1) {
    for (let j = i + 1; j < series.length; j += 1) {
      let best = { r: 0, lag: 0 };
      for (let lag = -maxLag; lag <= maxLag; lag += 1) {
        const a = []; const b = [];
        for (let t = 0; t < snapshot.points; t += 1) {
          const u = t + lag;
          if (u < 0 || u >= snapshot.points) continue;
          a.push(series[i].z[t]); b.push(series[j].z[u]);
        }
        const r = pearson(a, b);
        if (Math.abs(r) > Math.abs(best.r) + 1e-9) best = { r, lag };
      }
      pairs.push({ a: i, b: j, r: Math.round(best.r * 100) / 100, lag: best.lag });
    }
  }
  pairs.sort((x, y) => Math.abs(y.r) - Math.abs(x.r));

  // Moments when a quorum of strips leave their baseline in the same step.
  const events = [];
  for (let t = 0; t < snapshot.points; t += 1) {
    const hits = series.map((s, k) => ({ k, z: s.z[t] })).filter((h) => Math.abs(h.z) >= spike);
    if (hits.length >= quorum) {
      events.push({
        t,
        at: new Date(Date.parse(snapshot.start) + t * snapshot.stepSeconds * 1000).toISOString(),
        hits: hits.map((h) => ({ k: h.k, z: Math.round(h.z * 10) / 10, v: series[h.k].values[t], x: Math.round((series[h.k].values[t] / (series[h.k].median || 1)) * 100) / 100 })),
      });
    }
  }
  return {
    series: series.map((s) => ({ beat: s.beat.period ? { period: s.beat.period, r: Math.round(s.beat.r * 100) / 100 } : null, id: s.id, organ: s.organ, label: s.label, unit: s.unit, query: s.query, values: s.values, median: s.median, z: s.z.map((v) => Math.round(v * 100) / 100) })),
    pairs,
    events,
  };
}

// Circular order that puts strongly correlated strips next to each other:
// grow a chain from the strongest pair, always attaching the remaining strip
// that correlates most with either end.
export function orderByCorrelation(pairs, n) {
  const r = (a, b) => {
    const p = pairs.find((q) => (q.a === a && q.b === b) || (q.a === b && q.b === a));
    return p ? Math.abs(p.r) : 0;
  };
  if (n < 2 || !pairs.length) return [...Array(n).keys()];
  const chain = [pairs[0].a, pairs[0].b];
  const left = new Set([...Array(n).keys()].filter((k) => !chain.includes(k)));
  while (left.size) {
    let best = null;
    for (const k of left) {
      for (const [end, side] of [[chain[0], 0], [chain[chain.length - 1], 1]]) {
        const v = r(k, end);
        if (!best || v > best.v) best = { k, side, v };
      }
    }
    if (best.side) chain.push(best.k); else chain.unshift(best.k);
    left.delete(best.k);
  }
  return chain;
}

// Replace the raw lagged Pearson pairs with the siren_verify grades from
// src/data/signal-evidence.json (see scripts/signal_evidence.py). Each pair then
// carries the tested r and lag, its evidence level L0..L4, BH q and the first
// check that kept it from a higher level. Only L1+ pairs count as coupled, and
// the correlation order is built from those alone.
export function applyEvidence(organism, evidence) {
  const n = organism.series.length;
  if (evidence.pairs.length !== (n * (n - 1)) / 2) throw new Error('signal-evidence.json does not cover every pair');
  const moments = evidence.moments;
  if (JSON.stringify(moments.pageMoments) !== JSON.stringify(organism.events.map((e) => e.t))) {
    throw new Error('signal-evidence.json moments differ from the page: rerun scripts/signal_evidence.py');
  }
  const pairs = evidence.pairs.map((p) => ({ a: p.a, b: p.b, r: p.r, lag: p.lag, level: p.level, q: p.q, blockedBy: p.blockedBy }));
  pairs.sort((x, y) => y.level - x.level || Math.abs(y.r) - Math.abs(x.r));
  return { ...organism, pairs, moments };
}

export function orderByEvidence(pairs, n) {
  return orderByCorrelation(pairs.map((p) => (p.level >= 1 ? p : { ...p, r: 0 })), n);
}
