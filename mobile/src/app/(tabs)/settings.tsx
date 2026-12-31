import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { allow, look, type Permission } from '../../lib/background';
import { cleanUrl, incidents, ServerError } from '../../lib/server';
import { useStore } from '../../lib/store';
import { Button, C, Card, Head, T, s } from '../../ui/kit';

const Field = ({ label, ...p }: TextInputProps & { label: string }) => <View style={{ gap: 6 }}><T mut>{label}</T>
  <TextInput accessibilityLabel={label} placeholderTextColor="#8d6a68" autoCapitalize="none" autoCorrect={false} style={f.input} {...p} /></View>;
const Toggle = ({ label, value, onChange }: { label: string; value: boolean; onChange(v: boolean): void }) => <View style={[s.row, { justifyContent: 'space-between', minHeight: 44 }]}><T style={{ flex: 1 }}>{label}</T>
  <Switch accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{ true: C.warn, false: C.edge }} thumbColor={C.ink} /></View>;

export default function Settings() {
  const { w, lang, server, settings, change, connect } = useStore(), top = useSafeAreaInsets().top;
  const [url, setUrl] = useState(''), [token, setToken] = useState(''), [me, setMe] = useState(settings.me), [busy, setBusy] = useState(false), [error, setError] = useState<ServerError['kind'] | null>(null), [system, setSystem] = useState<Permission>('on');
  const save = async () => {
    setBusy(true); setError(null);
    // Ask the server before keeping anything, so a wrong token never looks connected.
    try { const next = { url: cleanUrl(url, __DEV__), token: token.trim() }; if (!next.token) throw new ServerError('token'); await incidents(next, lang); await change({ me: me.trim() }); await connect(next); setToken(''); setUrl(''); }
    catch (e) { setError(e instanceof ServerError ? e.kind : 'answer'); }
    setBusy(false);
  };
  const toggle = (key: 'watchExample' | 'watchServer') => async (v: boolean) => {
    if (v) { const p = await allow(); setSystem(p); if (p === 'refused') return; }
    await change({ [key]: v }); if (v) look().catch(() => {});
  };
  const leave = () => Alert.alert(w.disconnect, w.disconnectAsk, [{ text: w.cancel, style: 'cancel' }, { text: w.disconnect, style: 'destructive', onPress: () => { connect(null); } }]);
  return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, { paddingTop: top + 16, paddingBottom: 110 }]}>
      <T big accessibilityRole="header">{w.tabs[2]}</T>
      <Head>{w.server}</Head>
      <Card>{server ? <><T>{w.connected}</T><T mut selectable>{server.url}</T></> : <><T mut>{w.serverNote}</T>
        <Field label={w.address} value={url} onChangeText={setUrl} placeholder="https://siren.example.com" keyboardType="url" textContentType="URL" />
        <Field label={w.token} value={token} onChangeText={setToken} secureTextEntry autoComplete="off" /></>}
        <Field label={w.name} value={me} onChangeText={setMe} onEndEditing={() => change({ me: me.trim() })} placeholder={w.namePlace} maxLength={60} />
        {error && <T accessibilityLiveRegion="polite" style={{ color: C.crit }}>{w.errors[error]}</T>}
        {server ? <Button quiet danger title={w.disconnect} onPress={leave} /> : <Button title={busy ? w.saving : w.save} busy={busy} onPress={save} />}</Card>
      <Head>{w.alerts}</Head>
      <Card>{server && <Toggle label={w.alertServer} value={settings.watchServer} onChange={toggle('watchServer')} />}
        <Toggle label={w.alertExample} value={settings.watchExample} onChange={toggle('watchExample')} />
        {system !== 'on' && <><T style={{ color: C.warn }}>{system === 'refused' ? w.alertRefused : w.alertRestricted}</T><Button quiet title={w.openSettings} onPress={() => { Linking.openSettings(); }} /></>}
        <T mut>{w.alertNote}</T></Card>
      <Head>{w.language}</Head>
      <View accessibilityRole="radiogroup" style={[s.row, { gap: 8 }]}>{(['auto', 'zh', 'en'] as const).map((l, i) => <Pressable key={l} accessibilityRole="radio" accessibilityState={{ checked: settings.lang === l }} onPress={() => { change({ lang: l }); }} style={[f.pick, settings.lang === l && f.picked]}><T style={settings.lang === l && { color: C.acc }}>{w.langs[i]}</T></Pressable>)}</View>
      <Head>{w.privacy}</Head><T mut>{w.privacyText}</T>
      <T mut>{w.version} {Constants.expoConfig?.version}</T>
    </ScrollView></KeyboardAvoidingView>;
}
const f = StyleSheet.create({ input: { color: C.ink, backgroundColor: C.raised, borderColor: C.edge, borderWidth: 1, borderRadius: 10, minHeight: 48, paddingHorizontal: 14, fontSize: 16 },
  pick: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: C.panel, borderColor: C.edge, borderWidth: 1 }, picked: { backgroundColor: '#3d1018', borderColor: '#8f2a30' } });
