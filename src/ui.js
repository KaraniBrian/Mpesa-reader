import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
export const C = { G: '#0B6B2E', RED: '#B3261E', AMB: '#8A5A00', INK: '#14201A', MUTE: '#4E5B53', BG: '#F5F7F4', LINE: '#E1E7E2' };
export const money = (n) => (n == null ? '-' : Number(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const when = (ts) => {
  const d = new Date(ts), h = d.getHours();
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
export const PERIODS = ['This month', 'Last month', 'All time'];
export const range = (p) => {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth(), MAX = Number.MAX_SAFE_INTEGER;
  if (p === 'This month') return [new Date(y, m, 1).getTime(), MAX];
  if (p === 'Last month') return [new Date(y, m - 1, 1).getTime(), new Date(y, m, 1).getTime()];
  return [0, MAX];
};
export const Card = ({ children, style }) => <View style={[s.card, style]}>{children}</View>;
export const Btn = ({ t, onPress, alt }) => (
  <Pressable style={[s.btn, alt && s.btn2]} onPress={onPress} accessibilityRole="button"><Text style={[s.btnT, alt && { color: C.G }]}>{t}</Text></Pressable>
);
export const Chips = ({ items, value, onChange }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
    {items.map((x) => (
      <Pressable key={x} onPress={() => onChange(x)} accessibilityRole="button" style={[s.chip, value === x && { backgroundColor: C.G, borderColor: C.G }]}>
        <Text style={{ color: value === x ? '#fff' : C.INK }}>{x}</Text></Pressable>))}
  </View>
);
// bad=true: a high value is bad (spending limit). Otherwise high is good (saving target).
export const Progress = ({ label, text, ratio, bad }) => {
  const color = bad ? (ratio >= 1 ? C.RED : ratio >= 0.8 ? C.AMB : C.G) : C.G;
  return (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ fontWeight: '600' }}>{label}</Text><Text style={{ color }}>{text}</Text></View>
      <View style={s.track}><View style={{ height: 8, borderRadius: 4, backgroundColor: color, width: `${Math.min(100, Math.max(3, ratio * 100))}%` }} /></View>
    </View>
  );
};
export const s = StyleSheet.create({
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.LINE },
  btn: { minHeight: 48, borderRadius: 14, backgroundColor: C.G, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  btn2: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: C.G }, btnT: { color: '#fff', fontWeight: '600', fontSize: 16 },
  chip: { paddingHorizontal: 14, height: 38, justifyContent: 'center', borderRadius: 19, borderWidth: 1, borderColor: '#D5DDD7', backgroundColor: '#fff', marginRight: 6, marginBottom: 6 },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E4F2E8', marginTop: 6 },
  input: { minHeight: 44, borderWidth: 1, borderColor: '#D5DDD7', borderRadius: 12, backgroundColor: '#fff', paddingHorizontal: 14, marginBottom: 12, color: C.INK },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EDF1ED' },
  small: { fontSize: 12, color: C.MUTE, marginTop: 2 },
  h2: { fontWeight: '700', fontSize: 16, marginTop: 20, marginBottom: 8, color: C.INK },
});
