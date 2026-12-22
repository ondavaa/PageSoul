import { useState, useEffect, useRef } from 'react';
import { View, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Plus } from 'lucide-react-native';
import { Btn, C, Card, Chips, Field, Row, Sheet, T, Sub } from '../ui';
import { useData } from '../lib/store';
import storage from '../lib/cache';
import { canonFor } from './Library';
import { metrics, norm } from '../lib/math';
function Editor({ initial, close }) {
  const { uid, books, profile, mutate, run, busy, error, local, analyze } = useData();
  const key = 'draft:' + uid;
  const [form, set] = useState(null),
    [warning, warn] = useState(''),
    [confirm, ask] = useState(false);
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    let active = true;
    storage
      .getItem(key)
      .then((raw) => {
        const draft = raw ? JSON.parse(raw) : null;
        if (!active) return;
        if (draft && draft.id === initial?.id) {
          set(draft);
          warn('Восстановлен черновик.');
        } else
          set(
            initial
              ? { ...initial, page: String(initial.page || '') }
              : {
                  book_id: books[0]?.id,
                  body: '',
                  chapter: '',
                  page: '',
                  shared: false,
                  request_id: randomUUID(),
                },
          );
      })
      .catch(() => warn('Не удалось открыть хранилище черновиков.'));
    return () => {
      active = false;
    };
  }, [key, initial, books]);
  function update(patch) {
    const data = { ...form, ...patch };
    set(data);
    queue.current = queue.current
      .then(() => storage.setItem(key, JSON.stringify(data)))
      .catch(() => warn('Черновик не сохранён.'));
  }
  async function discard() {
    await queue.current;
    await storage.removeItem(key);
    close();
  }
  async function save() {
    if (!form.body.trim() || (!form.id && !form.book_id))
      return warn('Выберите книгу и напишите мысль.');
    if (form.page && !/^[1-9]\d{0,6}$/.test(form.page))
      return warn('Введите номер страницы от 1 до 9999999.');
    const patch = {
      body: form.body.trim(),
      page: Number(form.page) || null,
      chapter: (form.chapter || '').trim(),
      book_id: form.book_id,
      shared: !!profile?.social && form.shared,
    };
    if (!form.id) patch.request_id = form.request_id;
    let saved;
    if (
      await run(async () => {
        saved = await mutate('insights', form.id ? form : null, patch);
      })
    ) {
      await discard();
      if (!local) await run(() => analyze(saved || form));
    }
  }
  return (
    <Sheet title={initial ? 'Редактировать инсайт' : 'Новый инсайт'} close={close}>
      {form && (
        <>
          <Chips
            items={books.map((b) => b.title)}
            value={books.findIndex((b) => b.id === form.book_id)}
            onChange={(i) => update({ book_id: books[i].id })}
          />
          {!books.length && (
            <Btn
              quiet
              t="Добавить книгу"
              onPress={() => {
                close();
                router.navigate('/library');
              }}
            />
          )}
          <Field
            label="Моя мысль"
            multiline
            maxLength={6000}
            style={{ minHeight: 142, textAlignVertical: 'top' }}
            value={form.body}
            onChangeText={(body) => update({ body })}
            placeholder="Что запомнилось при чтении?"
          />
          <Row>
            {['chapter', 'page'].map((k) => (
              <View key={k} style={{ flex: 1 }}>
                <Field
                  label={k === 'chapter' ? 'Глава' : 'Страница'}
                  keyboardType={k === 'page' ? 'number-pad' : 'default'}
                  value={form[k]}
                  onChangeText={(v) => update({ [k]: v })}
                />
              </View>
            ))}
          </Row>
          {profile?.social && (
            <Chips
              items={['Только я', 'Видно участникам']}
              value={Number(form.shared)}
              onChange={(v) => update({ shared: !!v })}
            />
          )}
          <Sub>Черновик сохраняется на устройстве до отправки или выхода.</Sub>
          <Btn t="Сохранить инсайт" disabled={busy} onPress={save} />
          <Btn quiet t="Сбросить черновик" onPress={discard} />
          {initial &&
            (confirm ? (
              <Row>
                <Btn
                  t="Да, удалить"
                  onPress={async () => {
                    if (await run(() => mutate('insights', initial, null))) await discard();
                  }}
                />
                <Btn quiet t="Отмена" onPress={() => ask(false)} />
              </Row>
            ) : (
              <Btn quiet t="Удалить инсайт" onPress={() => ask(true)} />
            ))}
        </>
      )}
      {!!(error || warning) && <T color={C.ac}>{error || warning}</T>}
    </Sheet>
  );
}
export default function Diary() {
  const { books, insights, run, analyze, busy, canon, setError } = useData();
  const params = useLocalSearchParams();
  const [edit, open] = useState(params.new ? true : null),
    [q, search] = useState(''),
    [filter, F] = useState(0);
  const shown = insights
    .filter(
      (x) =>
        (!filter || x.book_id === books[filter - 1]?.id) &&
        norm([x.body, x.summary, ...x.topics.map((t) => t.name)].join(' ')).includes(norm(q)),
    )
    .sort(
      (a, b) =>
        Number(b.id === Number(params.id)) - Number(a.id === Number(params.id)) ||
        b.created_at.localeCompare(a.created_at),
    );
  return (
    <>
      <Row>
        <View style={{ flex: 1, minWidth: 160 }}>
          <Field placeholder="Поиск по тексту и темам" value={q} onChangeText={search} />
        </View>
        <Btn icon={Plus} t="Записать" onPress={() => open(true)} />
      </Row>
      <Chips items={['Все книги', ...books.map((b) => b.title)]} value={filter} onChange={F} />
      {!shown.length && <Sub>Здесь пока нет записей.</Sub>}
      {shown.map((n) => {
        const b = books.find((book) => book.id === n.book_id);
        const { originality } = metrics(n.topics, canonFor(b, canon)?.topics || []);
        return (
          <Card key={n.id} style={Number(params.id) === n.id && { borderColor: C.ac }}>
            <Row>
              <T bold size={18}>
                {b?.title || 'Без книги'}
              </T>
              <Sub>
                {[
                  n.created_at.slice(0, 10),
                  n.chapter,
                  n.page && 'стр. ' + n.page,
                  n.shared && 'Для участников',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Sub>
            </Row>
            <T size={17}>{n.body}</T>
            <Row>
              {n.topics.map((t) => (
                <Pressable key={t.name} onPress={() => search(t.name)}>
                  <T size={13} color={C.ac}>
                    #{t.name}
                  </T>
                </Pressable>
              ))}
            </Row>
            <Sub>
              {n.summary
                ? (n.model === 'test'
                    ? 'Тестовый анализ · '
                    : n.model
                      ? 'Саммари · '
                      : 'Ранее сохранено · ') + n.summary
                : 'Анализ пока не выполнен.'}
            </Sub>
            {originality != null && (
              <Sub>
                Оригинальность {originality}% · Доля тем вне версии ИИ. Показатель описывает различие тем
                и не оценивает качество мысли.
              </Sub>
            )}
            <Row>
              <Btn quiet small t="Изменить" onPress={() => open(n)} />
              <Btn
                quiet
                small
                t={n.topics.length ? 'Повторить анализ' : 'Анализировать'}
                disabled={busy}
                onPress={() => run(() => analyze(n))}
              />
            </Row>
          </Card>
        );
      })}
      {edit && (
        <Editor
          initial={edit === true ? null : edit}
          close={() => {
            open(null);
            setError('');
          }}
        />
      )}
    </>
  );
}
