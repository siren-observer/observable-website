// Writes src/lib/demo.json from the Siren server source: made-up incidents for readers without a server.
//   npx tsx scripts/demo.mts /path/to/siren-next
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { strips } from '../src/lib/server.ts';
const { createApi } = await import(pathToFileURL(process.argv[2] + '/api.mjs').href);
const api = createApi({ seed: true }), out: any = {};
for (const lang of ['zh', 'en']) {
  const get = (p: string) => api.handle('GET', `/v1/incidents${p}${p.includes('?') ? '&' : '?'}lang=${lang}`, null, 'demo').body;
  out[lang] = get('').incidents.map((x: any) => {
    const d = get('/' + x.id), s = get(`/${x.id}/series`), phone = get(`/${x.id}/phone?ack=5`);
    return { ...x, alert: undefined, returns: undefined, more: {
      detail: { id: d.id, title: d.title, simulated: true, at: d.at, onset: d.onset, start: d.start, end: d.end, say: d.say,
        places: d.places.map((p: any) => ({ place: p.place, state: p.state })),
        suspects: d.suspects.map(({ id, title, t, grade, gradeName, say }: any) => ({ id, title, t, grade, gradeName, say })) },
      strips: strips(s.checks, d.start, d.at), phone: { calls: phone.calls.map(({ at, who }: any) => ({ at, who })), answered: phone.answered }, handoff: get(`/${x.id}/handoff`).text } };
  });
}
writeFileSync(new URL('../src/lib/demo.json', import.meta.url), JSON.stringify(out) + '\n');
