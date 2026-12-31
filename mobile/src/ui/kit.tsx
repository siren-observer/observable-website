import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

// The website's colours (src/theme.css): black sky, crimson light.
export const C = { bg: '#050106', panel: '#12060b', raised: '#241017', edge: '#3d1a23', ink: '#fff3ec', mut: '#d3aca6', acc: '#ffd21f', crit: '#ff5a4c', warn: '#ffb020', ok: '#2ed47c', dim: '#5a3038' };
export const BIG = 'QingKe';

export const T = ({ style, big, mut, ...p }: TextProps & { big?: boolean; mut?: boolean }) => <Text maxFontSizeMultiplier={big ? 1.4 : 2} {...p} style={[s.text, mut && s.mut, big && s.big, style]} />;
export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
export const Head = ({ children, right }: { children: string; right?: string }) => <View style={s.head}><T accessibilityRole="header" style={s.headText}>{children}</T>{right != null && <T mut>{right}</T>}</View>;
export function Button({ title, onPress, quiet, busy, danger }: { title: string; onPress(): void; quiet?: boolean; busy?: boolean; danger?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={onPress} style={({ pressed }) => [s.button, quiet && s.quiet, pressed && { opacity: .6 }]}>
    {busy && <ActivityIndicator color={quiet ? C.ink : C.bg} />}<T style={[s.buttonText, quiet && { color: danger ? C.crit : C.ink }]}>{title}</T></Pressable>;
}
export const Dot = ({ color }: { color: string }) => <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />;

// A row of equal cells. Colours carry the state and heights repeat it, so it also reads without colour.
export function Cells({ cells, colors, heights, label, height = 18 }: { cells: number[]; colors: string[]; heights: number[]; label?: string; height?: number }) {
  const n = cells.length || 1;
  return <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} style={{ height }}>
    <Svg width="100%" height={height} viewBox={`0 0 ${n * 4} ${height}`} preserveAspectRatio="none">
      {cells.map((c, i) => <Rect key={i} x={i * 4 + .4} width={3.2} y={height * (1 - heights[c]) / 2} height={height * heights[c]} fill={colors[c]} />)}
    </Svg></View>;
}
export const s = StyleSheet.create({
  text: { color: C.ink, fontSize: 16, lineHeight: 23 }, mut: { color: C.mut, fontSize: 14, lineHeight: 20 }, big: { fontFamily: BIG, fontSize: 40, lineHeight: 48 },
  card: { backgroundColor: C.panel, borderColor: C.edge, borderWidth: StyleSheet.hairlineWidth, borderRadius: 14, padding: 16, gap: 10 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 14, gap: 12 }, headText: { fontWeight: '600', fontSize: 17, flexShrink: 1 },
  button: { minHeight: 48, borderRadius: 12, backgroundColor: C.acc, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingVertical: 10 },
  quiet: { backgroundColor: C.raised }, buttonText: { color: C.bg, fontWeight: '600', textAlign: 'center' },
  page: { padding: 16, gap: 12, paddingBottom: 48 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
