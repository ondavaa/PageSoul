import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metrics, jaccard, edges, series } from '../lib/math.ts';
import { recommend } from '../lib/recommend.js';
import { train, predict, loss } from '../lib/ranking.ts';
import { validate, testProvider, anthropic } from '../supabase/functions/_shared/provider.ts';
const t = (...names) => names.map((name) => ({ name, weight: 0.5 }));
test('Граф · Жаккар, повторы, изоляты и пустой набор', () => {
  assert.deepEqual(edges([]), []);
  assert.equal(jaccard([], []), 0);
  assert.equal(jaccard(t('А', 'а'), t('а')), 1);
  assert.equal(jaccard(t('а', 'б'), t('б', 'в')), 1 / 3);
  assert.deepEqual(edges([t('а'), t('а'), t('б')].map((topics, id) => ({ topics, id }))), [
    { source: 0, target: 1, value: 1 },
  ]);
});
test('Метрики · отсутствие канона и разные знаменатели', () => {
  assert.deepEqual(metrics(t('а'), []), { originality: null, coverage: null });
  assert.deepEqual(metrics(t('а', 'б'), t('а', 'в', 'г')), { originality: 50, coverage: 33 });
});
test('Серия · граница года и пропуск', () => {
  const days = ['2025-12-30', '2025-12-31', '2026-01-01'];
  assert.equal(series(days, '2026-01-02').current, 3);
  assert.deepEqual(series(days, '2026-01-03'), { current: 0, best: 3 });
});
test('Обучение · снижение потерь, детерминизм, пустая история', () => {
  const data = [
    { liked: true, features: [1] },
    { liked: false, features: [-1] },
  ];
  const w = train(data);
  assert.ok(loss(data, w) < loss(data, [0, 0]));
  assert.ok(predict(w, [1]) > predict(w, [-1]));
  assert.deepEqual(train(data), w);
  assert.deepEqual(train([]), []);
});
test('Подбор · холодный старт и исключения', () => {
  const list = recommend([], { genres: [], excluded: 'дюна', authors: 'Лем' }, [], [], 0);
  assert.equal(list.length, 5);
  assert.equal(list[0].title, 'Солярис');
  assert.ok(!list.some((x) => x.title === 'Дюна'));
});
test('ИИ · валидация, тестовый режим и отсутствие ключа', async () => {
  const result = await testProvider.run('Страх перед свободой', false);
  assert.ok(result.topics.length >= 2);
  for (const topics of [[], t('а'), t('А', 'а'), [...t('а'), { name: 'б', weight: 2 }]])
    assert.throws(() => validate({ summary: 'текст', topics }));
  assert.throws(() => validate({ summary: 'слово '.repeat(26), topics: t('а', 'б') }));
  await assert.rejects(anthropic('').run('текст', false), /key/);
});
test('Антиотзыв · исключение медленного повествования по ЛР №3', () => {
  const profile = { genres: [0], authors: 'Лем' };
  const books = [
    {
      title: 'Проверка',
      genre: 1,
      status: 2,
      anti_review: 'не подходит любителям медленного повествования',
    },
  ];
  const list = recommend(books, profile, [], [], 0);
  assert.ok(list.length);
  assert.ok(
    !list.some((x) =>
      [
        'Дюна',
        'Солярис',
        'Имя розы',
        'Преступление и наказание',
        'Властелин колец',
        'Имя ветра',
      ].includes(x.title),
    ),
  );
});
test('Серия · високосный день, повторы, неверные и будущие даты', () => {
  assert.deepEqual(series([], '2024-03-01'), { current: 0, best: 0 });
  const dates = [
    '2024-02-29',
    '2024-02-28',
    '2024-02-29',
    '2024-03-01',
    '2024-03-02',
    '2024-02-30',
    'bad',
  ];
  assert.deepEqual(series(dates, '2024-03-01'), { current: 3, best: 3 });
  assert.deepEqual(series([...dates, '2024-03-06'], '2024-03-06'), { current: 1, best: 4 });
});
test('Локальный анализ · осмысленные темы и краткая цитата без сетевого запроса', async () => {
  const { extract } = await import('../lib/analysis.js');
  const result = extract('Дождь. Память и свобода меняют выбор героя.');
  assert.equal(result.summary, 'Память и свобода меняют выбор героя.');
  assert.deepEqual(
    result.topics.map((t) => t.name),
    ['память', 'свобода', 'выбор'],
  );
  assert.equal(extract('Тишина').topics[0].name, 'тишина');
  assert.deepEqual(extract('!').topics, []);
  assert.equal(extract('день '.repeat(40)).summary.split(' ').length, 25);
});
test('Каталог · идентификатор работы Open Library', async () => {
  const { workDetails } = await import('../lib/catalog.js');
  await assert.rejects(workDetails('https://example.org'), /work/);
});
