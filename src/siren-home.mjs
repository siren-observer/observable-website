// Fills the homepage triage chapter from the live triage view. Same numbers,
// same hashed names as /live; signed-in visitors see real names.
import { fetchView, facts, total, modeLine } from './siren-data.mjs';

const root = document.querySelector('[data-siren-triage]');
const n = (v) => (Number.isFinite(v) ? Math.round(v).toLocaleString() : '—');
async function fill() {
  let doc;
  try { doc = await fetchView('triage', '24h'); } catch { return; }
  const f = facts(doc);
  const set = (k, v) => { const el = root.querySelector(`[data-siren-fact="${k}"]`); if (el) el.textContent = v; };
  const targets = total(f.targets_total), up = total(f.targets_up);
  set('restarts', n(total(f.restarts_total_24h)));
  set('looping', n(total(f.looping_workloads)));
  set('targets', targets ? `${n(targets - up)} / ${n(targets)}` : '—');
  set('firing', n((f.alerts_firing || []).length));
  set('nodes', n((f.node_ready_7d || []).filter((r) => r.value < 0.8).length));
  root.querySelector('[data-siren-mode]').textContent = modeLine(doc);
  const top = root.querySelector('[data-siren-top]');
  top.replaceChildren();
  for (const r of (f.restarts_24h || []).sort((a, b) => b.value - a.value).slice(0, 5)) {
    const li = document.createElement('li');
    li.textContent = `${r.label} · ${n(r.value)}`;
    top.append(li);
  }
}
if (root) { fill(); setInterval(() => { if (!document.hidden) fill(); }, 60000); }
