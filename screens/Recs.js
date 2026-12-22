import { ScrollView, Text, View } from 'react-native';
import { s } from '../ui';
import { GENRES, recommend } from '../lib/logic';

// ФТ.07 + ФТ.08: рекомендации и книжный двойник
export default function Recs({ books, profile }) {
  if (!books.length) {
    return <View style={s.screen}><Text style={s.mut}>Добавьте хотя бы одну книгу на вкладке «Книги», и появится подбор.</Text></View>;
  }
  const { twin, list } = recommend(books, profile);
  return (
    <ScrollView style={s.screen}>
      <Text style={s.h2}>Что читать дальше</Text>
      <View style={s.card}>
        <Text style={s.ink}>Ваш книжный двойник: {twin.r.name}</Text>
        <Text style={s.mut}>Сходство {Math.max(0, Math.round(twin.sim * 100))}% (cosine similarity по жанрам)</Text>
      </View>
      {list.map((o) => (
        <View key={o.title} style={s.card}>
          <Text style={s.ink}>{o.title}</Text>
          <Text style={s.mut}>{o.author} · {GENRES[o.genre]}</Text>
          <Text style={s.mut}>Нравится читателю с похожим вкусом: {o.from}, {o.pct}%</Text>
        </View>
      ))}
    </ScrollView>
  );
}
