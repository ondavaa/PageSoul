import { useEffect, useState } from 'react';
import { FlatList, Image, Platform, Pressable, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { Btn, C, Chips, s } from '../ui';
import { GENRES, STATUS, guessGenre } from '../lib/logic';

// ФТ.03: библиотека книг
export default function Library({ books, reload }) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState(0);
  const [status, setStatus] = useState(0);
  const [q, setQ] = useState('');
  const [found, setFound] = useState([]);
  const [cover, setCover] = useState('');

  // ФТ.17: поиск по каталогу Open Library; при ошибке остаётся ручной ввод
  useEffect(() => {
    if (q.trim().length < 3) { setFound([]); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`https://openlibrary.org/search.json?q=${encodeURIComponent(q.trim())}&limit=6&fields=key,title,author_name,cover_i,subject`);
        const d = await r.json();
        setFound(d.docs ?? []);
      } catch (e) { setFound([]); }
    }, 500);
    return () => clearTimeout(t);
  }, [q]);

  function pick(b) {
    setTitle(b.title);
    setAuthor((b.author_name ?? [])[0] ?? '');
    setGenre(guessGenre(b.subject) ?? genre);
    setCover(b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : '');
    setFound([]);
    setQ('');
  }

  async function add() {
    if (!title.trim()) return notify('Введите название книги');
    const { error } = await supabase.from('books').insert({ title: title.trim(), author: author.trim(), genre, status, cover });
    if (error) return notify('Не удалось добавить', error.message);
    setTitle(''); setAuthor(''); setCover(''); reload();
  }
  const patch = async (id, p) => { await supabase.from('books').update(p).eq('id', id); reload(); };
  const remove = async (id) => { await supabase.from('books').delete().eq('id', id); reload(); };
  async function seed() {
    const { error } = await supabase.rpc('seed_demo');
    if (error) notify('Не удалось', error.message);
    reload();
  }

  return (
    <FlatList
      style={s.screen}
      data={books}
      keyExtractor={(b) => String(b.id)}
      ListHeaderComponent={
        <View>
          <Text style={s.h2}>Моя библиотека</Text>
          <View style={s.card}>
            <TextInput style={s.input} placeholder="Найти в каталоге (название или автор)" value={q} onChangeText={setQ} />
            {found.map((b) => (
              <Pressable key={b.key ?? b.title} onPress={() => pick(b)} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6 }}>
                {b.cover_i ? <Image source={{ uri: `https://covers.openlibrary.org/b/id/${b.cover_i}-S.jpg` }} style={{ width: 32, height: 48, borderRadius: 3 }} /> : <View style={{ width: 32, height: 48, borderRadius: 3, backgroundColor: C.chip }} />}
                <View style={{ flex: 1 }}><Text style={s.ink}>{b.title}</Text><Text style={s.mut}>{(b.author_name ?? [])[0] ?? 'Автор не указан'}</Text></View>
              </Pressable>
            ))}
            <TextInput style={s.input} placeholder="Название" value={title} onChangeText={setTitle} />
            <TextInput style={s.input} placeholder="Автор" value={author} onChangeText={setAuthor} />
            <Chips items={GENRES} value={genre} onChange={setGenre} />
            <Chips items={STATUS} value={status} onChange={setStatus} />
            <Btn t="Добавить книгу" onPress={add} />
          </View>
          {!books.length && (
            <View>
              <Text style={s.mut}>Пока пусто. Добавьте первую книгу, чтобы запустить дневник и подбор.</Text>
              <Btn t="Заполнить демо-данными" onPress={seed} style={{ marginTop: 10, backgroundColor: C.am }} />
            </View>
          )}
        </View>
      }
      renderItem={({ item: b }) => (
        <View style={s.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {b.cover ? <Image source={{ uri: b.cover }} style={{ width: 48, height: 72, borderRadius: 4, marginRight: 10 }} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={s.ink}>{b.title}</Text>
              <Text style={s.mut}>{b.author || 'Автор не указан'} · {GENRES[b.genre]}</Text>
            </View>
            <Pressable onPress={() => remove(b.id)} hitSlop={12}><Text style={s.mut}>✕</Text></Pressable>
          </View>
          <Chips items={STATUS} value={b.status} onChange={(i) => patch(b.id, { status: i })} />
          {b.status === 2 && <Chips items={['1', '2', '3', '4', '5']} value={b.rating - 1} onChange={(i) => patch(b.id, { rating: i + 1 })} />}
          {b.status === 2 && (
            <TextInput style={s.input} defaultValue={b.anti_review} placeholder="Антиотзыв: кому книга точно не подойдёт" {...(Platform.OS === 'web' ? { onBlur: (e) => patch(b.id, { anti_review: (e.target?.value ?? '').trim() }) } : { onEndEditing: (e) => patch(b.id, { anti_review: e.nativeEvent.text.trim() }) })} />
          )}
        </View>
      )}
    />
  );
}
