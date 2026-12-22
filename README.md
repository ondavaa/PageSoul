# PageSoul / DeepRead: структура и запуск

Мобильное приложение: читательский дневник и подбор книг. React Native (Expo) → Supabase → Claude API.

## Как работает проект

```
Телефон (Expo Go)  ──HTTPS──►  Supabase  ──HTTPS──►  Claude API
 App.js, screens/              Auth, Postgres (RLS),    claude-haiku-5-5
 lib/logic.js                  Edge Function summarize
```

- **Приложение** показывает экраны и само считает стрик и рекомендации.
- **Supabase** отвечает за вход (Auth), хранение данных (Postgres) и защиту (RLS: пользователь видит только свои строки).
- **Claude API** вызывает только Edge Function `summarize`. Ключ лежит в секретах Supabase, в приложении его нет.

Потоки данных:
1. **Вход (ФТ.01):** `App.js` → `supabase.auth` → сессия сохраняется в AsyncStorage на телефоне.
2. **Библиотека (ФТ.03):** `Library.js` → таблица `books`.
3. **Инсайт (ФТ.05, ФТ.06):** `Diary.js` → Edge Function `summarize` → Claude возвращает саммари → запись в `insights` → день чтения в `reading_days`.
4. **Стрик (ФТ.04):** `Streak.js` берёт даты из `reading_days` и считает серию дней подряд назад от сегодня.
5. **Профиль и антиотзыв (ФТ.02, ФТ.09):** `Profile.js` → таблица `profiles`, антиотзыв → поле `books.anti_review`. Любимые жанры усиливают вектор вкуса, антиотзыв его ослабляет, исключённые слова убирают книги из подбора.
6. **Подбор (ФТ.07, ФТ.08):** `Recs.js` + `lib/logic.js`: вектор жанров пользователя сравнивается с векторами читателей по cosine similarity. Ближайший читатель — книжный двойник, его книги — рекомендации.

## Что куда класть

```
pagesoul/                      папка, которую создаст create-expo-app
├─ App.js                      вход, вкладки, авторизация (заменить стандартный)
├─ ui.js                       общие кнопки, чипы, стили
├─ .env                        из .env.example, сюда ключи Supabase
├─ lib/
│  ├─ supabase.js              клиент Supabase
│  └─ logic.js                 жанры, даты, cosine similarity
├─ screens/
│  ├─ Library.js               вкладка «Книги»
│  ├─ Diary.js                 вкладка «Дневник»
│  ├─ Streak.js                вкладка «Стрик»
│  ├─ Recs.js                  вкладка «Подбор»
│  └─ Profile.js               вкладка «Профиль»
├─ er-diagram.png              ER-диаграмма БД (исходник er.dot)
└─ supabase/
   ├─ schema.sql               таблицы, RLS, демо-данные (вставить в SQL Editor Supabase)
   └─ functions/summarize/index.ts   Edge Function с вызовом Claude API
```

## Запуск по шагам

1. **Supabase:** supabase.com → New project. В SQL Editor вставь `supabase/schema.sql` и нажми Run.
2. **Authentication → Providers → Email:** выключи «Confirm email», иначе вход не сработает без письма (название раздела может немного отличаться).
3. **Project Settings → API:** скопируй Project URL и anon key.
4. **Проект Expo** (нужен Node.js):
   ```
   npx create-expo-app pagesoul --template blank
   cd pagesoul
   npx expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill
   ```
5. **Файлы:** скопируй содержимое архива в папку `pagesoul` (App.js заменить). Переименуй `.env.example` в `.env` и вставь URL и anon key.
6. **Claude через Edge Function.** Ключ создаётся на platform.claude.com (API keys). Два способа:
   - Через дашборд: Edge Functions → Deploy a new function → имя `summarize` → вставить код из `index.ts`. Ключ добавить в Edge Functions → Secrets как `ANTHROPIC_API_KEY`.
   - Через консоль:
     ```
     npx supabase login
     npx supabase init
     npx supabase link --project-ref ТВОЙ_REF
     npx supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
     npx supabase functions deploy summarize
     ```
7. **Запуск:** `npx expo start`, затем отсканируй QR в приложении Expo Go. Телефон и компьютер должны быть в одной сети.

Без шага 6 приложение работает: саммари тогда будет просто началом текста.

Для показа: на вкладке «Книги» при пустой библиотеке есть кнопка «Заполнить демо-данными» (функция `seed_demo` из `schema.sql`).

## Соответствие ТЗ

| Требование | Где | Статус |
|---|---|---|
| ФТ.01 вход | App.js | email + пароль (Google/Apple не сделаны) |
| ФТ.02 профиль читателя | Profile.js | есть, влияет на подбор |
| ФТ.03 библиотека | Library.js | есть |
| ФТ.04 стрик | Streak.js | есть |
| ФТ.05, ФТ.06 дневник | Diary.js | есть, с фильтром по книге |
| ФТ.07, ФТ.08 рекомендации, двойник | Recs.js, logic.js | есть, на демо-читателях |
| ФТ.09 антиотзыв | Library.js, logic.js | есть, ослабляет жанр в подборе |
| ФТ.10 напоминания | Profile.js | только настройка времени, отправки нет |

## Чем отличается от ЛР4 (на защите лучше сказать сразу)

- Саммари делает Edge Function, а не клиент напрямую: так ключ Claude не попадает в приложение.
- Инсайты пишутся сразу в Postgres. Офлайн-кэша SQLite нет.
- Рекомендации считаются на клиенте по зашитым демо-читателям. Следующий шаг: функция в Postgres, которая сравнивает реальных пользователей.

## Схема БД (то, что смотрят в первую очередь)

ER-диаграмма: `er-diagram.png`. Полный SQL: `supabase/schema.sql`.

| Таблица | Назначение | Связи |
|---|---|---|
| `profiles` | профиль читателя и время напоминания (ФТ.02, ФТ.10) | 1:1 с `auth.users` |
| `books` | библиотека, оценка, антиотзыв (ФТ.03, ФТ.09) | N:1 с `auth.users` |
| `insights` | записи дневника и саммари от Claude (ФТ.05, ФТ.06) | N:1 с `auth.users`, N:1 с `books` |
| `reading_days` | дни чтения для стрика (ФТ.04) | N:1 с `auth.users`, ключ (user_id, day) |

Что можно сказать про схему:
- Во всех таблицах включён RLS: политика `user_id = auth.uid()`, поэтому чужие данные недоступны даже с anon key.
- `user_id` заполняется на сервере по умолчанию (`auth.uid()`), клиент не может подставить чужой.
- Значения жанра, статуса и оценки ограничены `check`.
- Удаление пользователя удаляет все его данные (`on delete cascade`), удаление книги не стирает инсайты (`on delete set null`).
- Дата дня чтения приходит с телефона: так день считается по местному времени, а не по UTC.

## Сценарий показа (3 минуты)

1. Создать аккаунт и войти (ФТ.01).
2. «Книги» → «Заполнить демо-данными»: 5 книг, у «Убийства в Восточном экспрессе» есть антиотзыв (ФТ.03, ФТ.09).
3. «Дневник» → записать мысль по книге → показать саммари от Claude → переключить фильтр по книге (ФТ.05, ФТ.06).
4. «Стрик» → серия дней, «Отметить сегодня» (ФТ.04).
5. «Подбор» → книжный двойник и рекомендации (ФТ.07, ФТ.08).
6. «Профиль» → выбрать «Фэнтези», исключить «Кристи» → вернуться в «Подбор», список изменился (ФТ.02).
7. Открыть Supabase → Table Editor: показать таблицы с данными, потом `er-diagram.png`.
