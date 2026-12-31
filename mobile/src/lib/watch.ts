// What deserves a buzz, decided without a clock or a network so it can be tested.
// A machine that drops out is wear, not an incident: only things that hurt the whole ever get here.
import type { Incident } from './types';
export type Open = Record<string, string>;                 // key -> title
export type Known = { [source: string]: Open | undefined };
export type Notice = { kind: 'begin' | 'over'; key: string; title: string };

// The first look after switching on only takes note: what is already going on is on the screen.
export function decide(before: Open | undefined, now: Open): Notice[] {
  if (!before) return [];
  return [
    ...Object.keys(now).filter((k) => !(k in before)).map((key) => ({ kind: 'begin' as const, key, title: now[key] })),
    ...Object.keys(before).filter((k) => !(k in now)).map((key) => ({ kind: 'over' as const, key, title: before[key] })),
  ];
}
// "Proving", "soon" and "can't see" are not endings, so an incident we already told about stays open. They do not open one either.
export function openIncidents(list: Pick<Incident, 'id' | 'title' | 'answer'>[], before: Open = {}): Open {
  return Object.fromEntries(list.filter((x) => x.answer === 'no' || (x.id in before && !['yes', 'nothing'].includes(x.answer))).map((x) => [x.id, x.title]));
}
