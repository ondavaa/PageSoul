begin;
alter table public.profiles
 add column if not exists alias text not null default '',
 add column if not exists social boolean not null default false,
 add column if not exists weights real[] not null default '{}';
notify pgrst,'reload schema';
commit;
