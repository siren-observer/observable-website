import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { alertName, level, matters } from '../../lib/cluster';
import { useStore } from '../../lib/store';
import { clock, stamp } from '../../lib/words';
import { C, Card, Cells, Head, T, s } from '../../ui/kit';

export default function Alert() {
  const { name } = useLocalSearchParams<{ name: string }>(), { cluster: c, w, lang } = useStore(), lane = c?.lanes.find((l) => l.name === name);
  if (!c || !lane) return <View style={[s.page, { paddingTop: 40 }]}><T>{w.gone}</T></View>;
  const hot = matters(lane), color = level(lane) === 'P0' ? C.crit : hot ? C.warn : C.mut;
  return <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.page}>
    <Stack.Screen options={{ title: level(lane) }} />
    <T big accessibilityRole="header">{alertName(lane.name, lang)}</T>
    <T mut>{w.example} · {c.freshness === 'live' ? w.live(clock(c.at)) : c.freshness === 'old' ? w.old(stamp(c.at)) : w.recording(stamp(c.at))}</T>
    <Head>{w.times(Math.round((c.times.at(-1)! - c.times[0]) / 3600))}</Head>
    <Cells height={44} cells={lane.v.map((v) => (v > 0 ? 1 : 0))} colors={[C.edge, color]} heights={[.12, .9]} />
    <View style={[s.row, { justifyContent: 'space-between' }]}><T mut>{clock(c.times[0])}</T><T mut>{clock(c.times.at(-1)!)}</T></View>
    {lane.runs.slice(-6).reverse().map((r) => <T key={r.from}>{r.from <= c.times[0] ? w.before(clock(r.from)) : clock(r.from)} {w.until} {r.to ? clock(r.to) : w.now} · {w.dur((r.to ?? c.at) - r.from)}</T>)}
    <Card style={{ marginTop: 14 }}><T style={s.headText}>{hot ? w.whyHurt : w.why}</T><T mut>{hot ? w.whyHurtText : w.whyText}</T></Card>
    <T mut selectable>{w.ruleName} {lane.name}</T>
  </ScrollView>;
}
