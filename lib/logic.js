// Вся логика без UI: справочники, даты, рекомендации (ФТ.07, ФТ.08)
export const GENRES = ['Фантастика', 'Детектив', 'Классика', 'Нон-фикшн', 'Фэнтези'];
export const STATUS = ['Хочу прочитать', 'Читаю', 'Прочитано'];
export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Демо-читатели: [название, автор, индекс жанра]
export const READERS = [
  {
    name: 'Алина',
    books: [
      ['Дюна', 'Ф. Герберт', 0],
      ['Солярис', 'С. Лем', 0],
      ['Основание', 'А. Азимов', 0],
      ['Нейромант', 'У. Гибсон', 0],
    ],
  },
  {
    name: 'Максим',
    books: [
      ['Убийство в «Восточном экспрессе»', 'А. Кристи', 1],
      ['Девушка в поезде', 'П. Хокинс', 1],
      ['Имя розы', 'У. Эко', 1],
      ['Sapiens', 'Ю. Харари', 3],
    ],
  },
  {
    name: 'Ира',
    books: [
      ['Преступление и наказание', 'Ф. Достоевский', 2],
      ['Мастер и Маргарита', 'М. Булгаков', 2],
      ['Думай медленно', 'Д. Канеман', 3],
      ['Атомные привычки', 'Дж. Клир', 3],
    ],
  },
  {
    name: 'Тимур',
    books: [
      ['Ведьмак', 'А. Сапковский', 4],
      ['Властелин колец', 'Дж. Толкин', 4],
      ['Имя ветра', 'П. Ротфусс', 4],
      ['Дюна', 'Ф. Герберт', 0],
    ],
  },
];

// Вектор вкуса: вес книг по каждому из 5 жанров (оценка, «читаю» = 3, «хочу» = 1)
export const vec = (books) => {
  const v = [0, 0, 0, 0, 0];
  books.forEach((b) => {
    v[b.genre] += b.status === 2 && b.rating ? b.rating : b.status === 0 ? 1 : 3;
    if (b.anti_review) v[b.genre] -= 2; // ФТ.09: антиотзыв как отрицательный сигнал
  });
  return v;
};

// Косинусное сходство двух векторов
export const cos = (a, b) => {
  let d = 0,
    x = 0,
    y = 0;
  a.forEach((v, i) => {
    d += v * b[i];
    x += v * v;
    y += b[i] * b[i];
  });
  return x && y ? d / Math.sqrt(x * y) : 0;
};

// ФТ.17: грубое определение жанра по темам из каталога; null, если не удалось
export function guessGenre(subjects) {
  const s = (subjects ?? []).join(' ').toLowerCase();
  if (/fantasy/.test(s)) return 4;
  if (/science fiction|sci-fi/.test(s)) return 0;
  if (/detective|mystery|crime|thriller/.test(s)) return 1;
  if (/nonfiction|non-fiction|history|psychology|philosophy|science|economics|biography/.test(s))
    return 3;
  return null;
}
