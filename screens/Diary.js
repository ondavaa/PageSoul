import { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { Btn, Chips, s } from '../ui';
import { iso } from '../lib/logic';

// ФТ.05 + ФТ.06: запись инсайтов и лента дневника
export default function Diary({ uid, books }) {
  const [items, setItems] = useState([]);
  const [book, setBook] = useState(0);
  const [text, setText] = useState('');
  const [filter, setFilter] = useState(0); // 0 = все книги
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase.from('insights').select('*').order('created_at', { ascending: false });
    setItems(data ?? []);
  };
  useEffect(() => { load(); }, []);

  async function save() {
    if (!text.trim() || !books[book]) return notify('Выберите книгу и напишите мысль');
    setBusy(true);
    // Саммари делает Edge Function через Claude API; если она недоступна, берём начало текста
    const { data } = await supabase.functions.invoke('summarize', { body: { text } });
    const summary = data?.summary || text.trim().slice(0, 90);
    const { error } = await supabase.from('insights').insert({ book_id: books[book].id, body: text.trim(), summary });
    if (error) notify('Не удалось сохранить', error.message);
    else {
      // Запись инсайта засчитывается как день чтения (стрик)
      await supabase.from('reading_days').upsert({ user_id: uid, day: iso(new Date()) }, { onConflict: 'user_id,day', ignoreDuplicates: true });
      setText(''); load();
    }
    setBusy(false);
  }

  const bookTitle = (id) => books.find((b) => b.id === id)?.title ?? 'Книга удалена';
  const shown = filter ? items.filter((x) => x.book_id === books[filter - 1]?.id) : items;

  return (
    <FlatList
      style={s.screen}
      data={shown}
      keyExtractor={(x) => String(x.id)}
      ListHeaderComponent={
        <View>
          <Text style={s.h2}>Дневник</Text>
          <View style={s.card}>
            <Chips items={books.map((b) => b.title)} value={book} onChange={setBook} />
            <TextInput style={[s.input, { minHeight: 80 }]} multiline placeholder="Ключевая мысль, цитата или итог главы" value={text} onChangeText={setText} />
            <Btn t={busy ? 'Сохраняю…' : 'Сохранить инсайт'} onPress={busy ? undefined : save} />
          </View>
          <Chips items={['Все книги', ...books.map((b) => b.title)]} value={filter} onChange={setFilter} />
        </View>
      }
      renderItem={({ item: x }) => (
        <View style={s.card}>
          <Text style={s.mut}>{x.created_at.slice(0, 10)} · {bookTitle(x.book_id)}</Text>
          <Text style={s.ink}>{x.body}</Text>
          <Text style={s.mut}>Саммари: {x.summary}</Text>
        </View>
      )}
      ListEmptyComponent={<Text style={s.mut}>Записей нет. Сохраните первую мысль по книге.</Text>}
    />
  );
}
