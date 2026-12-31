import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Share, View } from 'react-native';
import demo from '../../lib/demo.json';
import { answer, incident, ServerError } from '../../lib/server';
import { useStore } from '../../lib/store';
import type { Answer, Detail, Phone, Strip } from '../../lib/types';
import { clock, stamp } from '../../lib/words';
import { Button, C, Card, Cells, Head, T, s } from '../../ui/kit';

type Page = { detail: Detail; strips: Strip[]; phone: Phone; handoff: string };
export default function One() {
  const { id } = useLocalSearchParams<{ id: string }>(), { w, lang, server, settings, tick } = useStore();
  const [page, setPage] = useState<Page | null>(null), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!server) { const x = demo[lang].find((x) => x.id === id); if (x) setPage(x.more as unknown as Page); else setError(w.gone); return; }
    try { setPage(await incident(server, id, lang)); setError(null); } catch (e) { setError(e instanceof ServerError ? w.errors[e.kind] : w.errors.answer); }
  }, [server, lang, id, w]);
  useEffect(() => { load(); }, [load, tick]);
  if (!page) return <View style={[s.page, { paddingTop: 40 }]}>{error ? <><T>{error}</T><Button quiet title={w.retry} onPress={load} /></> : <ActivityIndicator color={C.ink} />}</View>;
  const { detail: d, strips, phone, handoff } = page, states = new Map(d.places.map((p) => [p.place, p.state]));
  const take = () => {
    if (d.simulated) return Alert.alert(w.simulated, w.takeDemo);
    if (!settings.me.trim()) return Alert.alert(w.name, w.needName);
    Alert.alert(d.title, w.takeAsk, [{ text: w.cancel, style: 'cancel' }, { text: w.take, onPress: async () => {
      setBusy(true);
      try { await answer(server!, d.title, settings.me.trim(), Date.now() / 1000); await load(); } catch (e) { Alert.alert(d.title, e instanceof ServerError ? w.errors[e.kind] : w.errors.answer); }
      setBusy(false);
    } }]);
  };
  return <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={s.page}>
    <Stack.Screen options={{ title: d.title }} />
    {error && <Card><T style={{ color: C.warn }}>{error}</T><T mut>{w.old(stamp(d.at))}</T></Card>}
    <View accessible style={{ gap: 6 }}><T big accessibilityRole="header">{d.say.over[0]}</T><T>{d.say.over[1]}</T>
      <T mut>{d.simulated ? w.simulated + ' · ' : ''}{stamp(d.onset ?? d.start)} {w.until} {clock(d.at)}</T></View>
    {strips.length > 0 && <><Head>{w.places}</Head>
      {strips.map((x) => { const st = w.state[states.get(x.place) ?? ''] ?? ''; return <View key={x.place} style={{ gap: 4 }}><View style={[s.row, { justifyContent: 'space-between' }]}><T>{x.place}</T><T mut>{st}</T></View>
        <Cells cells={x.cells} colors={[C.edge, C.ok, C.crit]} heights={[.1, .4, 1]} label={`${x.place} ${st}`} /></View>; })}
      <View style={[s.row, { flexWrap: 'wrap' }]}>{([[C.ok, 0], [C.crit, 1], [C.edge, 2]] as const).map(([color, i]) => <View key={i} style={[s.row, { gap: 6 }]}><View style={{ width: 4, height: [7, 16, 3][i], backgroundColor: color }} /><T mut>{w.legend[i]}</T></View>)}</View></>}
    {([['whose', 1], ['cause', 2]] as const).map(([k, i]) => <View key={k} style={{ gap: 4 }}><Head>{w.q[i]}</Head><T style={{ fontWeight: '600' }}>{d.say[k][0]}</T><T mut>{d.say[k][1]}</T></View>)}
    {d.suspects.length > 0 && <><Head>{w.suspects}</Head>{d.suspects.map((x) => <Card key={x.id}><T>{x.title}</T><T mut>{clock(x.t)} · {x.gradeName}</T>
      {x.say.map((y) => <T mut key={y.text}>{y.pass ? '✓' : '✕'} {y.text}</T>)}</Card>)}</>}
    <Card style={{ marginTop: 14 }}><T>{phone?.answered ? w.taken(phone.answered.by, clock(phone.answered.at)) : w.notTaken}</T>
      {!phone?.answered && !(['yes', 'nothing'] as Answer[]).includes((d as any).over?.answer) && <Button title={w.take} busy={busy} onPress={take} />}
      {!!handoff && <Button quiet title={w.share} onPress={() => { Share.share({ message: handoff }).catch(() => {}); }} />}</Card>
  </ScrollView>;
}
