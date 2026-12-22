import { Pressable, StyleSheet, Text, View } from 'react-native';

export const C = { bg: '#eef1f6', card: '#ffffff', ink: '#1b2540', mut: '#6a7490', ac: '#4b3fd6', am: '#e8a317', ln: '#d6dbe6', chip: '#e4e1fb' };

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg, padding: 16 },
  card: { backgroundColor: C.card, borderWidth: 1, borderColor: C.ln, borderRadius: 12, padding: 12, marginBottom: 10 },
  input: { borderWidth: 1, borderColor: C.ln, borderRadius: 8, padding: 10, marginBottom: 8, color: C.ink, backgroundColor: C.card },
  h2: { fontSize: 22, fontWeight: '600', color: C.ink, marginVertical: 10 },
  mut: { color: C.mut, fontSize: 14 },
  ink: { color: C.ink, fontSize: 16 },
});

export const Btn = ({ t, onPress, style, tc }) => (
  <Pressable onPress={onPress} style={[{ backgroundColor: C.ac, borderRadius: 8, padding: 12, alignItems: 'center', marginBottom: 8 }, style]}>
    <Text style={{ color: tc ?? '#fff', fontWeight: '600' }}>{t}</Text>
  </Pressable>
);

// Выбор одного варианта из списка (жанр, статус, оценка)
export const Chips = ({ items, value, onChange }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
    {items.map((x, i) => (
      <Pressable key={i} onPress={() => onChange(i)} style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, backgroundColor: i === value ? C.ac : C.chip }}>
        <Text style={{ color: i === value ? '#fff' : C.ac }}>{x}</Text>
      </Pressable>
    ))}
  </View>
);

// Выбор нескольких вариантов (любимые жанры)
export const Multi = ({ items, values, onToggle }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
    {items.map((x, i) => (
      <Pressable key={i} onPress={() => onToggle(i)} style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 16, backgroundColor: values.includes(i) ? C.ac : C.chip }}>
        <Text style={{ color: values.includes(i) ? '#fff' : C.ac }}>{x}</Text>
      </Pressable>
    ))}
  </View>
);
