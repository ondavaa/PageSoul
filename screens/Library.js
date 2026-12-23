import { useEffect, useState } from 'react';
import { View, Pressable, Image } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { Btn, C, Card, Chips, Field, Row, Sheet, T, Sub } from '../ui';
import { GENRES, STATUS, guessGenre } from '../lib/logic';
import { useData, unwrap } from '../lib/store';
import { workDetails } from '../lib/catalog';
import { supabase } from '../lib/supabase';
import { metrics, norm } from '../lib/math';
export function Cover({ book, width = 88 }) {
  const [failed, fail] = useState(false);
  const style = { width, height: width * 1.48, borderRadius: 5, overflow: 'hidden' };
  if (book.cover && !failed)
    return <Image style={style} source={{ uri: book.cover }} onError={() => fail(true)} />;
  const tone = ['#BD6036', '#3C5C6E', '#762D32', '#D5C9AE', '#365A4D'][((book.id || 1) - 1) % 5];
  return (
    <View
      style={[
        style,
        {
          backgroundColor: tone,
          padding: width * 0.09,
          justifyContent: 'space-between',
          borderLeftWidth: 3,
          borderColor: '#0004',
        },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          width: width * 1.2,
          height: width * 1.2,
          borderRadius: width,
          borderWidth: width * 0.14,
          borderColor: '#10101075',
          top: width * 0.53,
          left: width * 0.18,
        }}
      />
      <T size={width * 0.082} color={tone === '#D5C9AE' ? '#111' : 'white'} numberOfLines={1}>
        {book.author}
      </T>
      <T bold size={width * 0.146} color={tone === '#D5C9AE' ? '#111' : 'white'} numberOfLines={3}>
        {book.title.toUpperCase()}
      </T>
      <View style={{ width: width * 0.27, height: 2, backgroundColor: C.ink }} />
    </View>
  );
}
export const canonFor = (book, canon) =>
  book?.title &&
  canon.find((c) => norm(c.title) === norm(book.title) && norm(c.author) === norm(book.author));
function Editor({ initial, close }) {
  const { books, insights, canon, mutate, analyze, busy, run, error, local, basic } = useData();
  const [detail, details] = useState(null);
  const [form, set] = useState({
    title: '',
    author: '',
    genre: 0,
    status: 0,
    rating: 0,
    anti_review: '',
    progress: 0,
    cover: '',
    work_id: null,
    ...initial,
  });
  const [q, query] = useState(''),
    [results, show] = useState([]),
    [hint, say] = useState(''),
    [confirm, ask] = useState(false),
    [warning, warn] = useState('');
  const update = (patch) => set((f) => ({ ...f, ...patch }));
  useEffect(() => {
    if (q.trim().length < 3) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      say('Ищем книги…');
      try {
        const r = await fetch(
          'https://openlibrary.org/search.json?q=' +
            encodeURIComponent(q.trim()) +
            '&limit=6&fields=key,title,author_name,cover_i,subject',
          { signal: abort.signal },
        );
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!abort.signal.aborted) {
          show(data.docs);
          say(data.docs.length ? '' : 'Ничего не найдено. Введите данные вручную.');
        }
      } catch {
        if (!abort.signal.aborted) say('Каталог недоступен. Заполните карточку вручную.');
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [q]);
  const match = canonFor(initial, canon);
  const coverage = metrics(
    insights.filter((n) => n.book_id === initial.id).flatMap((n) => n.topics),
    match?.topics || [],
  ).coverage;
  async function save() {
    const { title, author, genre, status, rating, anti_review, cover, work_id } = form;
    if (!title.trim()) return warn('Введите название книги');
    if (status === 1 && (!/^\d{1,3}$/.test(String(form.progress)) || Number(form.progress) > 100))
      return warn('Укажите прогресс от 0 до 100');
    if (
      books.some(
        (b) =>
          b.id !== initial.id &&
          ((norm(b.title) === norm(title) && norm(b.author) === norm(author)) ||
            (work_id && b.work_id === work_id)),
      )
    )
      return warn('Книга уже есть в библиотеке');
    const patch = {
      title: title.trim(),
      author: author.trim(),
      genre,
      status,
      rating,
      anti_review,
      cover,
      work_id,
      progress: status === 2 ? 100 : status === 0 ? 0 : Number(form.progress),
    };
    if (await run(() => mutate('books', initial.id ? initial : null, patch))) close();
  }
  return (
    <Sheet title={initial.id ? 'Карточка книги' : 'Новая книга'} close={close}>
      {!initial.id && (
        <>
          <Field
            label="Поиск по названию или автору"
            value={q}
            onChangeText={(v) => {
              query(v);
              show([]);
              say('');
            }}
            placeholder="Open Library"
          />
          {!!hint && <Sub>{hint}</Sub>}
          {results.map((b) => (
            <Pressable
              key={b.key}
              onPress={() => {
                update({
                  title: b.title,
                  author: b.author_name?.[0] || '',
                  cover: b.cover_i ? 'https://covers.openlibrary.org/b/id/' + b.cover_i + '-M.jpg' : '',
                  genre: guessGenre(b.subject) ?? 2,
                  work_id: b.key,
                });
                query('');
                say('');
                show([]);
              }}
            >
              <T>{b.title}</T>
              <Sub>{b.author_name?.[0]}</Sub>
            </Pressable>
          ))}
        </>
      )}
      {!!form.work_id && (
        <Card>
          <T bold>Open Library</T>
          {detail?.key === form.work_id && detail.info ? (
            <>
              {!!detail.info.year && <Sub>{detail.info.year}</Sub>}
              {!!detail.info.description && <T>{detail.info.description}</T>}
              {!!detail.info.subjects.length && <Sub>{detail.info.subjects.join(' · ')}</Sub>}
              {!detail.info.description && !detail.info.subjects.length && !detail.info.year && (
                <Sub>В каталоге пока нет описания.</Sub>
              )}
            </>
          ) : (
            <>
              <Btn
                quiet
                small
                disabled={detail?.loading}
                t={detail?.loading ? 'Загрузка…' : 'Сведения о книге'}
                onPress={async () => {
                  const key = form.work_id;
                  details({ key, loading: true });
                  try {
                    details({ key, info: await workDetails(key) });
                  } catch {
                    details({ key, failed: true });
                  }
                }}
              />
              {detail?.key === form.work_id && detail.failed && (
                <Sub>Описание недоступно. Книгу можно сохранить.</Sub>
              )}
            </>
          )}
        </Card>
      )}
      {['title', 'author'].map((k) => (
        <Field
          key={k}
          label={k === 'title' ? 'Название' : 'Автор'}
          value={form[k]}
          maxLength={240}
          onChangeText={(v) => update({ [k]: v, work_id: null })}
        />
      ))}
      <Sub>Жанр</Sub>
      <Chips items={GENRES} value={form.genre} onChange={(genre) => update({ genre })} />
      <Chips
        items={STATUS}
        value={form.status}
        onChange={(status) => {
          warn('');
          update({ status });
        }}
      />
      {form.status === 1 && (
        <Field
          label="Прочитано, %"
          keyboardType="number-pad"
          value={String(form.progress)}
          onChangeText={(progress) => update({ progress })}
        />
      )}
      {form.status === 2 && (
        <>
          <Sub>Оценка</Sub>
          <Chips
            items={['Без оценки', '1', '2', '3', '4', '5']}
            value={form.rating}
            onChange={(rating) => update({ rating })}
          />
          <Field
            label="Антиотзыв"
            value={form.anti_review}
            onChangeText={(anti_review) => update({ anti_review })}
            placeholder="Кому книга не подойдёт"
          />
        </>
      )}
      {!!(warning || error) && <T color={C.ac}>{warning || error}</T>}
      <Btn t="Сохранить книгу" disabled={busy} onPress={save} />
      {!!initial.id && (
        <>
          {basic ? null : match ? (
            <Card>
              <T bold>Версия ИИ {match.model === 'test' ? '· Тестовый режим' : ''}</T>
              <T>{match.summary}</T>
              <Sub>{match.topics.map((t) => t.name).join(' · ')}</Sub>
              <T>Охват канона · {coverage == null ? 'нет данных' : coverage + '%'}</T>
              <Sub>Доля тем этой трактовки, которые встречаются в ваших записях.</Sub>
              {!local && (
                <Btn
                  quiet
                  t="Сообщить об ошибке"
                  onPress={async () => {
                    if (
                      await run(() =>
                        unwrap(
                          supabase
                            .from('reports')
                            .insert({ canon_id: match.id, reason: 'Ошибка трактовки' }),
                        ),
                      )
                    )
                      warn('Сообщение принято');
                  }}
                />
              )}
            </Card>
          ) : (
            <Btn
              quiet
              t="Получить трактовку книги"
              disabled={busy}
              onPress={() => run(() => analyze(initial, true))}
            />
          )}
          {confirm ? (
            <>
              <T>Удалить книгу? Записи останутся в дневнике без привязки.</T>
              <Row>
                <Btn quiet t="Отмена" onPress={() => ask(false)} />
                <Btn
                  t="Да, удалить"
                  disabled={busy}
                  onPress={async () => {
                    if (await run(() => mutate('books', initial, null))) close();
                  }}
                />
              </Row>
            </>
          ) : (
            <Btn quiet t="Удалить книгу" onPress={() => ask(true)} />
          )}
        </>
      )}
    </Sheet>
  );
}
export default function Library() {
  const { books, local, run, refresh, setError } = useData();
  const params = useLocalSearchParams();
  const [edit, open] = useState(
    () =>
      books.find((b) => b.id === Number(params.id)) ||
      (params.title
        ? { title: params.title, author: params.author, genre: Number(params.genre) }
        : null),
  );
  const [q, search] = useState(''),
    [filter, F] = useState(0),
    [sort, S] = useState(0);
  const shown = books
    .filter(
      (b) => (!filter || b.status === filter - 1) && norm(b.title + ' ' + b.author).includes(norm(q)),
    )
    .sort((a, b) =>
      sort === 1
        ? a.title.localeCompare(b.title, 'ru')
        : sort === 2
          ? b.rating - a.rating
          : b.created_at.localeCompare(a.created_at),
    );
  return (
    <>
      <Row>
        <View style={{ flex: 1, minWidth: 160 }}>
          <Field placeholder="Название или автор" value={q} onChangeText={search} />
        </View>
        <Btn icon={Plus} t="Добавить книгу" onPress={() => open({})} />
      </Row>
      <Chips items={['Все', ...STATUS]} value={filter} onChange={F} />
      <Chips items={['Сначала новые', 'По названию', 'По оценке']} value={sort} onChange={S} />
      <Row>
        {shown.map((b) => (
          <Pressable
            key={b.id}
            accessibilityRole="button"
            accessibilityLabel={b.title}
            style={{ flexGrow: 1, flexBasis: 306, maxWidth: 475 }}
            onPress={() => open(b)}
          >
            <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Cover book={b} />
              <View style={{ flex: 1, gap: 6 }}>
                <Sub>{GENRES[b.genre]}</Sub>
                <T size={18} bold numberOfLines={2}>
                  {b.title}
                </T>
                <Sub>{b.author || 'Автор неизвестен'}</Sub>
                <T size={13} color={C.ac}>
                  {STATUS[b.status]}
                  {b.status === 1 ? ' · ' + b.progress + '%' : b.rating ? ' · ' + b.rating + '/5' : ''}
                </T>
              </View>
            </Card>
          </Pressable>
        ))}
      </Row>
      {!shown.length && (
        <Sub>{books.length ? 'Ничего не найдено' : 'Добавьте книгу из каталога или вручную.'}</Sub>
      )}
      {!books.length && !local && (
        <Btn
          quiet
          t="Заполнить демо-данными"
          onPress={() =>
            run(async () => {
              await unwrap(supabase.rpc('seed_demo'));
              await refresh();
            })
          }
        />
      )}
      {edit && (
        <Editor
          initial={edit}
          close={() => {
            open(null);
            setError('');
          }}
        />
      )}
    </>
  );
}
