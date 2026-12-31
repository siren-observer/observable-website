// The public example cluster, read from the website's own endpoint. Without a session every name in it is already anonymous.
import { lanes, priority } from '../../../src/lanes.mjs';
import { alertNamesFor } from '../../../src/alert-names.mjs';
import type { Cluster, Lane, Lang, Priority } from './types';

export const SITE = 'https://srn.observer';
export const STALE = 900;   // older than this and "now" is no longer true

export function readCluster(doc: any): Cluster {
  if (!doc?.window || !Array.isArray(doc.series)) throw new Error('unexpected answer');
  // The query itself failed: an empty list would look like "all is well".
  if (doc.failed?.includes('alerts_firing')) throw new Error('alerts unavailable');
  const r = lanes([doc]) as { times: number[]; lanes: Lane[] };
  return { ...r, at: doc.window.end, freshness: 'live' };
}
export const age = (c: Cluster, now: number): Cluster => (c.freshness === 'live' && now - c.at > STALE ? { ...c, freshness: 'old' } : c);

export async function fetchCluster(signal?: AbortSignal): Promise<Cluster> {
  const res = await fetch(`${SITE}/api/siren/views/alerts?range=6h`, { headers: { Accept: 'application/json' }, credentials: 'omit', signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return age(readCluster(await res.json()), Date.now() / 1000);
}

export const level = (l: Lane) => priority(l) as Priority;
export const going = (c: Cluster) => c.lanes.filter((l) => l.runs.at(-1)?.to === null);
// The cluster is one big machine. Only P0 and P1 mean its output suffers; everything else is wear it already absorbs.
export const matters = (l: Lane) => level(l) === 'P0' || level(l) === 'P1';
export type Mood = 'down' | 'hurt' | 'fine';
export function mood(c: Cluster): { mood: Mood; hurt: Lane[]; degraded: Lane[] } {
  const on = going(c), hurt = on.filter(matters), degraded = on.filter((l) => !matters(l));
  return { mood: hurt.some((l) => level(l) === 'P0') ? 'down' : hurt.length ? 'hurt' : 'fine', hurt, degraded };
}

const added: Record<string, string> = {
  SirenP0ServiceDown: '关键服务停了', SirenP1ServiceDown: '重要服务停了',
  SirenDeliveryUnavailable: '告警送不出去', SirenDnsQuorumLost: '域名服务整体失灵',
};
export function alertName(name: string, lang: Lang) {
  const zh = lang === 'zh' && ((alertNamesFor('zh-CN') as Record<string, string>)[name] || added[name]);
  return zh || name.replace(/^(Siren|Re8ch)/, '').replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
}
