import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { alertName, going, level, mood } from '../../lib/cluster';
import { useStore } from '../../lib/store';
import type { Cluster, Lane } from '../../lib/types';
import { clock, stamp } from '../../lib/words';
import { Button, C, Cells, Head, T, s } from '../../ui/kit';
import { Tower } from '../../ui/tower';

const FEW = 3;
export const lengthOf = (l: Lane, c: Cluster) => { const r = l.runs.at(-1)!; return { secs: (r.to ?? c.at) - r.from, open: r.from <= c.times[0] }; };
export function Row({ lane, c }: { lane: Lane; c: Cluster }) {
  const { w, lang } = useStore(), on = lane.runs.at(-1)!.to === null, p = level(lane), hot = p === 'P0' ? C.crit : p === 'P1' ? C.warn : C.mut, { secs, open } = lengthOf(lane, c);
  const state = on ? (open ? w.sinceMore : w.since)(w.dur(secs)) : w.ended(clock(lane.runs.at(-1)!.to!));
  return <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/alert/[name]', params: { name: lane.name } })} style={({ pressed }) => [{ gap: 6, paddingVertical: 10 }, pressed && { opacity: .6 }]}>
    <T>{alertName(lane.name, lang)}</T>
    <Cells cells={lane.v.map((v) => (v > 0 ? 1 : 0))} colors={[C.edge, on ? hot : C.dim]} heights={[.15, .8]} height={12} />
    <T mut>{p} · {state}</T>
  </Pressable>;
}
function Group({ title, list, c, all }: { title: string; list: Lane[]; c: Cluster; all?: boolean }) {
  const { w } = useStore(), [more, setMore] = useState(false);
  if (!list.length) return null;
  return <View><Head right={String(list.length)}>{title}</Head>
    {(all || more ? list : list.slice(0, FEW)).map((l) => <Row key={l.name} lane={l} c={c} />)}
    {!all && list.length > FEW && <Button quiet title={more ? w.less : w.more(list.length - FEW)} onPress={() => setMore(!more)} />}</View>;
}
export default function Now() {
  const { cluster: c, w, refresh } = useStore(), [pulling, setPulling] = useState(false), top = useSafeAreaInsets().top, { height } = useWindowDimensions();
  const live = c?.freshness === 'live', m = c && mood(c), tall = Math.min(430, height * .48);
  const when = !c ? '' : c.freshness === 'live' ? w.live(clock(c.at)) : c.freshness === 'old' ? w.old(stamp(c.at)) : w.recording(stamp(c.at));
  return <ScrollView style={{ backgroundColor: C.bg }} contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: 110 }}
    refreshControl={<RefreshControl tintColor={C.ink} progressViewOffset={top} refreshing={pulling} onRefresh={async () => { setPulling(true); await refresh(); setPulling(false); }} />}>
    <Tower height={tall} awake={!!live && m!.mood !== 'fine'} dim={!!c && !live} />
    <View style={[s.page, { marginTop: -76 }]}>
      {!c || !m ? <ActivityIndicator color={C.ink} /> : <>
        <View accessible accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <T big style={{ fontSize: 52, lineHeight: 62, color: !live ? C.mut : m.mood === 'down' ? C.crit : m.mood === 'hurt' ? C.warn : C.ink }}>{live ? w.mood[m.mood] : w.blind}</T>
          <T>{live ? w.moodText[m.mood] : w.blindText}</T>
          <T mut>{w.example} · {when}</T>
        </View>
        {!live && <Button quiet title={w.retry} onPress={refresh} />}
        <Group all title={w.hurt} list={m.hurt} c={c} />
        <Group title={w.degraded} list={m.degraded} c={c} />
        <Group title={w.earlier} list={c.lanes.filter((l) => !going(c).includes(l))} c={c} />
        <T mut style={{ marginTop: 12 }}>{w.exampleNote}</T></>}
    </View>
  </ScrollView>;
}
