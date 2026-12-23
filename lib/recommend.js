import { READERS, GENRES, vec, cos } from './logic.js';
import { norm } from './math.ts';
import { predict, train } from './ranking.ts';
const tags = [
  'власть экология выбор',
  'память контакт одиночество',
  'цивилизация история',
  'свобода технологии',
  'вина выбор',
  'память страх',
  'власть вера',
  'история цивилизация',
  'вина свобода',
  'любовь выбор',
  'решения выбор',
  'привычки воля',
  'выбор судьба',
  'дружба власть',
  'музыка память',
];
const catalog = [...new Map(READERS.flatMap((r) => r.books).map((b) => [b[0], b])).values()].map(
  ([title, author, genre], i) => ({ title, author, genre, topics: tags[i].split(' ') }),
);
const slowPace = new Set([
  'Дюна',
  'Солярис',
  'Имя розы',
  'Преступление и наказание',
  'Властелин колец',
  'Имя ветра',
]);
const words = (s) => (s || '').split(',').map(norm).filter(Boolean);
export function recommend(books, profile, insights, feedback, now) {
  const model = profile.weights?.length === 6 ? profile.weights : train(feedback);
  const taste = vec(books);
  profile.genres.forEach((g) => {
    taste[g] += 3;
  });
  const excludeSlow = books.some((book) =>
    /(медленн|нетороплив|затянут)[а-яё]*\s+(темп|повествован|разгон|сюжет)/iu.test(
      book.anti_review || '',
    ),
  );
  const interests = new Map();
  for (const n of insights)
    for (const t of n.topics) {
      const idf =
        1 +
        Math.log((1 + catalog.length) / (1 + catalog.filter((b) => b.topics.includes(t.name)).length));
      const recency = Math.pow(0.5, Math.max(0, now - Date.parse(n.created_at)) / 15552000000);
      interests.set(t.name, (interests.get(t.name) || 0) + t.weight * idf * recency);
    }
  const readers = READERS.map((r) => ({
    ...r,
    sim: cos(taste, vec(r.books.map((b) => ({ genre: b[2], status: 2, rating: 5 })))),
  }));
  return catalog
    .filter(
      (b) =>
        !books.some((x) => norm(x.title) === norm(b.title)) &&
        !(excludeSlow && slowPace.has(b.title)) &&
        !feedback.some((x) => x.title === b.title) &&
        !words(profile.excluded).some((w) =>
          norm([b.title, b.author, GENRES[b.genre], ...b.topics].join(' ')).includes(w),
        ),
    )
    .map((b) => {
      const author = Number(
        words(profile.authors).some((a) => norm(b.author).includes(a.split(' ').pop())),
      );
      const twin = readers
        .filter((r) => r.books.some((x) => x[0] === b.title))
        .sort((a, b) => b.sim - a.sim)[0];
      const shared = b.topics.filter((t) => interests.has(t));
      const topical = Math.tanh(shared.reduce((s, t) => s + interests.get(t), 0) / 4);
      const genre = Math.tanh(taste[b.genre] / 5);
      const features = [
        genre,
        author,
        topical,
        Math.max(0, twin.sim),
        Number(profile.genres.includes(b.genre)),
      ];
      const score =
        0.26 * genre +
        0.23 * author +
        0.22 * topical +
        0.19 * features[3] +
        0.1 * features[4] +
        (model.length ? predict(model, features) - 0.5 : 0);
      const reason = author
        ? 'Любимый автор'
        : shared.length
          ? 'Общие темы · ' + shared.join(', ')
          : features[4]
            ? 'Любимый жанр · ' + GENRES[b.genre]
            : twin.sim > 0
              ? 'Похожий вкус · демо-читатель ' + twin.name
              : 'Знакомство с жанром · ' + GENRES[b.genre];
      return { ...b, reason, features, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}
