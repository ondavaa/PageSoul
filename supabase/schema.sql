-- PageSoul / DeepRead: схема БД (Supabase, PostgreSQL)
-- Выполнить целиком: SQL Editor → New query → Run

-- ФТ.02, ФТ.10: профиль читателя и настройка напоминаний (1 строка на пользователя)
create table profiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  genres smallint[] not null default '{}',   -- любимые жанры (индексы 0..4)
  authors text not null default '',          -- любимые авторы
  excluded text not null default '',         -- исключаемые темы, слова через запятую
  remind_hour smallint check (remind_hour between 0 and 23)  -- час напоминания, null = выключено
);

-- ФТ.03, ФТ.09: библиотека пользователя, антиотзыв хранится в книге
create table books (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null,
  author text not null default '',
  genre smallint not null default 0 check (genre between 0 and 4),   -- 0 фантастика, 1 детектив, 2 классика, 3 нон-фикшн, 4 фэнтези
  status smallint not null default 0 check (status between 0 and 2), -- 0 хочу, 1 читаю, 2 прочитано
  rating smallint not null default 0 check (rating between 0 and 5), -- 0 = без оценки
  anti_review text not null default '',                              -- кому книга точно не подойдёт
  created_at timestamptz not null default now()
);

-- ФТ.05, ФТ.06: инсайты дневника, summary создаёт Claude API
create table insights (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  book_id bigint references books on delete set null,
  body text not null,
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index insights_user_created on insights (user_id, created_at desc);

-- ФТ.04: дни чтения, из них считается стрик
create table reading_days (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,                         -- локальная дата телефона, приходит с клиента
  primary key (user_id, day)
);

-- Защита данных (RLS): пользователь видит и меняет только свои строки
alter table profiles enable row level security;
alter table books enable row level security;
alter table insights enable row level security;
alter table reading_days enable row level security;

create policy own_profiles on profiles for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_books on books for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_insights on insights for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own_days on reading_days for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Демо-данные для защиты: вызывается кнопкой в приложении, пишет только для текущего пользователя
create function seed_demo() returns void language plpgsql as $$
begin
  insert into books (title, author, genre, status, rating, anti_review) values
    ('Дюна', 'Ф. Герберт', 0, 2, 5, ''),
    ('Солярис', 'С. Лем', 0, 2, 4, ''),
    ('Sapiens', 'Ю. Харари', 3, 1, 0, ''),
    ('Убийство в «Восточном экспрессе»', 'А. Кристи', 1, 2, 2, 'Тем, кто не любит медленный разгон'),
    ('Мастер и Маргарита', 'М. Булгаков', 2, 0, 0, '');
  insert into insights (book_id, body, summary)
    select id, 'Страх убивает разум. Главное в «Дюне» — самообладание перед неизвестным.', 'Самообладание важнее силы.'
    from books where title = 'Дюна' and user_id = auth.uid() limit 1;
  insert into reading_days (day) select current_date - g from generate_series(0, 3) g on conflict do nothing;
end $$;
