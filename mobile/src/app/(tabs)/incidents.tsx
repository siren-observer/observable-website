import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import demo from '../../lib/demo.json';
import { duty, incidents, ServerError } from '../../lib/server';
import { useStore } from '../../lib/store';
import type { Answer, Duty, Incident } from '../../lib/types';
import { stamp } from '../../lib/words';
import { Button, C, Card, Dot, T, s } from '../../ui/kit';

export const answerColor = (a: Answer) => (a === 'no' ? C.crit : a === 'soon' || a === 'proving' ? C.warn : a === 'yes' ? C.ok : C.mut);
export default function Incidents() {
  const { w, lang, server, tick, refresh } = useStore(), top = useSafeAreaInsets().top;
  const [list, setList] = useState<Incident[] | null>(null), [on, setOn] = useState<Duty>(null), [error, setError] = useState<ServerError['kind'] | null>(null), [pulling, setPulling] = useState(false);
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;     // an answer from a server that was just disconnected must not be shown
    if (!server) { setList(demo[lang] as unknown as Incident[]); setError(null); setOn(null); return; }
    try { const [l, d] = await Promise.all([incidents(server, lang), duty(server, Date.now() / 1000).catch(() => null)]); if (mine === turn.current) { setList(l); setOn(d); setError(null); } }
    catch (e) { if (mine === turn.current) { setList(null); setOn(null); setError(e instanceof ServerError ? e.kind : 'answer'); } }
  }, [server, lang]);
  useFocusEffect(useCallback(() => { load(); }, [load, tick]));
  return <FlatList style={{ backgroundColor: C.bg }} contentContainerStyle={[s.page, { paddingTop: top + 16, paddingBottom: 110 }]} data={list ?? []} keyExtractor={(x) => x.id}
    refreshing={pulling} onRefresh={async () => { setPulling(true); await load(); setPulling(false); }}
    ListHeaderComponent={<View style={{ gap: 12 }}><T big accessibilityRole="header">{w.tabs[1]}</T>
      {server ? <T mut>{on ? w.onDuty(on.now, on.next) : list ? w.noDuty : ''}</T> : <Card><T>{w.simulatedNote}</T><Button title={w.connect} onPress={() => router.navigate('/settings')} /></Card>}
      {error && <Card><T>{w.errors[error]}</T><Button quiet title={w.retry} onPress={() => { load(); refresh(); }} /></Card>}</View>}
    ListEmptyComponent={error ? undefined : list ? <View><T>{w.noIncidents}</T><T mut>{w.noIncidentsText}</T></View> : <ActivityIndicator color={C.ink} />}
    renderItem={({ item: x }) => <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/incident/[id]', params: { id: x.id } })} style={({ pressed }) => pressed && { opacity: .6 }}>
      <Card><View style={s.row}><Dot color={answerColor(x.answer)} /><T style={{ flex: 1, fontWeight: '600' }}>{x.title}</T><T mut style={{ color: answerColor(x.answer) }}>{w.answers[x.answer]}</T></View>
        <T mut>{x.say[1]}</T><T mut>{x.simulated ? w.simulated : stamp(x.start)}</T></Card></Pressable>} />;
}
