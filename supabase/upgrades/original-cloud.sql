-- Additive upgrade for the original hosted PageSoul schema. Run once as project owner.
begin;
set local lock_timeout='5s';
alter table public.books
 add column if not exists progress smallint check(progress between 0 and 100),
 add column if not exists work_id text;
alter table public.insights
 add column if not exists chapter text,
 add column if not exists page integer check(page between 1 and 9999999),
 add column if not exists request_id uuid,
 add column if not exists topics jsonb,
 add column if not exists model text;
create unique index if not exists ps_note_request on public.insights(user_id,request_id);
create table if not exists public.reader_votes(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 title text not null, liked boolean not null, features real[] not null,
 created_at timestamptz not null default now(), primary key(user_id,title));
create table if not exists public.reader_drafts(
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 slot text not null, content jsonb not null, primary key(user_id,slot),
 check(jsonb_typeof(content)='object' and octet_length(content::text)<131072));
alter table public.reader_votes enable row level security;
alter table public.reader_drafts enable row level security;
revoke all on public.reader_votes,public.reader_drafts from public,anon,authenticated;
grant select,insert,update,delete on public.reader_votes,public.reader_drafts to authenticated;
do $$
declare t text;
begin
 foreach t in array array['reader_votes','reader_drafts'] loop
 if not exists(select 1 from pg_policies where schemaname='public' and tablename=t and policyname='private_reader') then
 execute format('create policy private_reader on public.%I for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid())',t);
 end if;
 end loop;
end $$;
notify pgrst,'reload schema';
commit;
