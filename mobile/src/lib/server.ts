// The reader's own Siren server: an address and a token, nothing else. The token goes to that address only.
import type { Detail, Duty, Incident, Phone, Strip } from './types';

export type Server = { url: string; token: string };
export class ServerError extends Error { constructor(public kind: 'address' | 'token' | 'reach' | 'answer', detail = '') { super(kind + (detail ? ': ' + detail : '')); } }

// https only, because the token travels with every request. Plain http is for a developer's own machine.
export function cleanUrl(text: string, dev = false): string {
  let u: URL;
  const raw = text.trim();
  try { u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { throw new ServerError('address'); }
  const local = ['localhost', '127.0.0.1', '10.0.2.2'].includes(u.hostname);
  if (!u.hostname || u.username || u.password || u.search || u.hash || !(u.protocol === 'https:' || (dev && local && u.protocol === 'http:'))) throw new ServerError('address');
  return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
}

async function call(s: Server, path: string, init: { method?: string; body?: unknown } = {}): Promise<any> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 12000);
  let res: Response;
  try {
    res = await fetch(s.url + path, { method: init.method ?? 'GET', signal: stop.signal, credentials: 'omit',
      headers: { Authorization: 'Bearer ' + s.token, Accept: 'application/json', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined });
    if (res.status === 401 || res.status === 403) throw new ServerError('token');
    if (res.status === 404) return null;
    if (!res.ok) throw new ServerError('answer', 'HTTP ' + res.status);
    return await res.json().catch(() => { throw new ServerError('answer', 'not JSON'); });
  } catch (e) {
    throw e instanceof ServerError ? e : new ServerError('reach');
  } finally { clearTimeout(timer); }
}

const q = (lang: string) => 'lang=' + lang;
export async function incidents(s: Server, lang: string): Promise<Incident[]> {
  const r = await call(s, '/v1/incidents?' + q(lang));
  if (!Array.isArray(r?.incidents)) throw new ServerError('answer', 'no incidents');
  // The server ships with made-up examples. On a real server they would only be in the way.
  return r.incidents.filter((x: Incident) => !x.simulated).sort((a: Incident, b: Incident) => b.start - a.start);
}
export async function incident(s: Server, id: string, lang: string): Promise<{ detail: Detail; strips: Strip[]; phone: Phone; handoff: string }> {
  const p = '/v1/incidents/' + encodeURIComponent(id);
  const [detail, series, phone, hand] = await Promise.all([call(s, `${p}?${q(lang)}`), call(s, `${p}/series`), call(s, `${p}/phone`), call(s, `${p}/handoff?${q(lang)}`)]);
  if (!detail?.say) throw new ServerError('answer', 'no incident');
  return { detail, strips: strips(series?.checks ?? [], detail.start, detail.at), phone, handoff: hand?.text ?? '' };
}
export async function duty(s: Server, now: number): Promise<Duty> {
  const r = await call(s, '/v1/oncall?at=' + Math.floor(now));
  return r?.now ? { now: r.now, next: r.next } : null;
}
export async function answer(s: Server, service: string, by: string, now: number): Promise<void> {
  const at = Math.floor(now), r = await call(s, '/v1/observations', { method: 'POST', body: [{ id: `app-${service}-${at}`, service, kind: 'ack', at, body: { by } }] });
  if (!r || r.refused?.length) throw new ServerError('answer', 'refused');
}

export function strips(checks: { t: number; place: string; ok: boolean }[], from: number, to: number, cells = 48): Strip[] {
  const by = new Map<string, number[]>(), width = Math.max(1, (to - from) / cells);
  for (const c of checks) {
    if (c.t < from || c.t > to) continue;
    if (!by.has(c.place)) by.set(c.place, Array(cells).fill(0));
    const row = by.get(c.place)!, i = Math.min(cells - 1, Math.floor((c.t - from) / width));
    row[i] = Math.max(row[i], c.ok ? 1 : 2);
  }
  return [...by].map(([place, row]) => ({ place, cells: row }));
}
