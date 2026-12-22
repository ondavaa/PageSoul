-- Дополнения к схеме с рабочего стола. Перед обновлением проверить дубли.
alter table books add column if not exists cover text not null default '';
alter table books add column work_id text, add column progress smallint not null default 0 check(progress between 0 and 100),
 add constraint book_owner unique(user_id,id), add constraint title_present check(btrim(title)<>'') not valid;
create unique index book_title_author on books(user_id,lower(btrim(title)),lower(btrim(author)));
create unique index book_work on books(user_id,work_id) where work_id is not null;
alter table profiles add column social boolean not null default false, add column alias text not null default '',
 add column weights real[] not null default '{}';
alter table insights drop constraint insights_book_id_fkey,
 add constraint own_book foreign key(user_id,book_id) references books(user_id,id) on delete set null (book_id),
 add constraint body_size check(length(btrim(body)) between 1 and 6000) not valid,
 add column chapter text not null default '', add column page integer check(page>0),
 add column shared boolean not null default false, add column model text, add column request_id uuid default gen_random_uuid() not null,
 add constraint unique_send unique(user_id,request_id);
create index by_book on insights(user_id,book_id);
create function bump_version() returns trigger language plpgsql set search_path='' as $$
begin new.version:=old.version+1; return new; end $$;
do $$ declare t text; begin
 foreach t in array array['books','insights','profiles'] loop
 execute format('alter table %I add column version integer not null default 1',t);
 execute format('create trigger bump before update on %I for each row execute function bump_version()',t);
 end loop;
end $$;
create table recommendation_feedback(
 user_id uuid default auth.uid() references auth.users on delete cascade, title text not null,
 liked boolean not null, features real[] not null, created_at timestamptz not null default now(), primary key(user_id,title));
create table pro_interest(user_id uuid default auth.uid() primary key references auth.users on delete cascade, created_at timestamptz default now());
create table waitlist(email text primary key check(email ~ '^[^@ ]+@[^@ ]+[.][^@ ]+$'),created_at timestamptz default now());
alter table recommendation_feedback enable row level security;
alter table pro_interest enable row level security;
alter table waitlist enable row level security;
create policy mine on recommendation_feedback for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy registered on pro_interest for all to authenticated using(user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','true')='false');
create policy signup on waitlist for insert to anon,authenticated with check(true);
revoke all on waitlist from public,anon,authenticated;
grant insert(email) on waitlist to anon,authenticated;
grant select,insert,update,delete on books,profiles,insights,reading_days,recommendation_feedback,pro_interest to authenticated;
grant usage on all sequences in schema public to authenticated;
alter function seed_demo() rename to seed_books;
revoke all on function seed_books() from public,anon,authenticated;
create function seed_demo() returns void security definer language plpgsql set search_path=pg_catalog,public as $$
begin
 if auth.uid() is null then raise exception 'Требуется вход'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not exists(select from public.books where user_id=auth.uid()) then perform public.seed_books(); end if;
end $$;
revoke all on function seed_demo() from public,anon;
grant execute on function seed_demo() to authenticated;
