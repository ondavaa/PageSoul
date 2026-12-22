-- Локальная редакция графа. Справочник тем виден только через собственные связи.
create table themes(id bigint generated always as identity primary key, name text unique not null check(length(name) between 1 and 64 and name=lower(trim(name))));
create table insight_themes(insight_id bigint references insights on delete cascade,theme_id bigint references themes on delete restrict,weight real not null check(weight between 0 and 1),primary key(insight_id,theme_id));
create table book_canon(id bigint generated always as identity primary key,title text not null,author text not null,work_id text,summary text not null,model text not null,created_at timestamptz default now(),unique(title,author,model));
create table canon_themes(canon_id bigint references book_canon on delete cascade,theme_id bigint references themes,weight real not null check(weight between 0 and 1),primary key(canon_id,theme_id));
create table ai_usage(user_id uuid references auth.users on delete cascade,request_id uuid,day date not null default (now() at time zone 'UTC')::date,primary key(user_id,request_id));
create index daily on ai_usage(user_id,day);
create table reports(id bigint generated always as identity primary key,user_id uuid not null default auth.uid() references auth.users on delete cascade,
 insight_id bigint references insights on delete cascade,canon_id bigint references book_canon on delete cascade,reason text not null check(length(reason) between 1 and 500),created_at timestamptz default now(),check(num_nonnulls(insight_id,canon_id)=1),unique nulls not distinct(user_id,insight_id,canon_id));
do $$ declare t text; begin
 foreach t in array array['themes','insight_themes','book_canon','canon_themes','ai_usage','reports'] loop
 execute format('alter table %I enable row level security',t);
 execute format('revoke all on %I from public,anon,authenticated',t);
 end loop;
end $$;
grant select on themes,insight_themes,book_canon,canon_themes,ai_usage,reports to authenticated;
grant insert on reports to authenticated;
grant usage on sequence reports_id_seq to authenticated;
grant all on themes,insight_themes,book_canon,canon_themes,ai_usage,reports,books,insights to service_role;
grant usage on all sequences in schema public to service_role;
create policy mine on insight_themes for select to authenticated using(exists(select from insights where id=insight_id and user_id=auth.uid()));
create policy mine on ai_usage for select to authenticated using(user_id=auth.uid());
create policy mine on reports for select to authenticated using(user_id=auth.uid());
create policy canon on book_canon for select to authenticated using(exists(select from books b where b.user_id=auth.uid() and lower(trim(b.title))=book_canon.title and lower(trim(b.author))=book_canon.author));
create policy linked on canon_themes for select to authenticated using(exists(select from book_canon where id=canon_id));
create policy linked on themes for select to authenticated using(exists(select from insight_themes where theme_id=themes.id) or exists(select from canon_themes where theme_id=themes.id));
create view idea_graph with(security_invoker=true) as
 select i.*,coalesce((select jsonb_agg(jsonb_build_object('name',t.name,'weight',l.weight) order by l.weight desc) from insight_themes l join themes t on t.id=l.theme_id where l.insight_id=i.id),'[]') topics from insights i;
create view canon_metrics with(security_invoker=true) as
 select c.*,coalesce((select jsonb_agg(jsonb_build_object('name',t.name,'weight',l.weight)) from canon_themes l join themes t on t.id=l.theme_id where l.canon_id=c.id),'[]') topics from book_canon c;
grant select on idea_graph,canon_metrics to authenticated;
create function public_insights() returns table(id bigint,reader uuid,alias text,body text,topics text[]) language sql stable security definer set search_path='' as $$
 select i.id,p.user_id,coalesce(nullif(p.alias,''),'Читатель'),i.body,array(select t.name from public.themes t join public.insight_themes l on l.theme_id=t.id where l.insight_id=i.id)
 from public.insights i join public.profiles p using(user_id)
 where p.social and i.shared and p.user_id<>auth.uid() and exists(select from public.profiles where user_id=auth.uid() and social)
$$;
revoke all on function public_insights() from public,anon;
grant execute on function public_insights() to authenticated;
create policy report_allowed on reports for insert to authenticated with check(user_id=auth.uid() and
 (exists(select from public_insights() where id=insight_id) or exists(select from book_canon where id=canon_id)));
create function reserve_ai(owner_id uuid,request uuid) returns text language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,1));
 if exists(select from public.ai_usage where user_id=owner_id and request_id=request) then return 'duplicate'; end if;
 if (select count(*) from public.ai_usage where user_id=owner_id and day=(now() at time zone 'UTC')::date)>=20 then return 'limit'; end if;
 insert into public.ai_usage(user_id,request_id) values(owner_id,request);
 return 'ok';
end $$;
create function store_analysis(owner_id uuid,target bigint,revision int,is_canon boolean,result jsonb,provider text) returns bigint language plpgsql security definer set search_path='' as $$
declare dest bigint; item jsonb; tid bigint;
begin
 if is_canon then
 insert into public.book_canon(title,author,work_id,summary,model)
 select lower(trim(title)),lower(trim(author)),work_id,result->>'summary',provider from public.books where id=target and user_id=owner_id and version=revision
 on conflict(title,author,model) do nothing returning id into dest;
 if dest is null then return null; end if;
 else
 update public.insights set summary=result->>'summary',model=provider where id=target and user_id=owner_id and version=revision returning id into dest;
 if dest is null then return null; end if;
 delete from public.insight_themes where insight_id=dest;
 end if;
 for item in select * from jsonb_array_elements(result->'topics') order by value->>'name' loop
 insert into public.themes(name) values(item->>'name') on conflict(name) do update set name=excluded.name returning id into tid;
 if is_canon then insert into public.canon_themes values(dest,tid,(item->>'weight')::real);
 else insert into public.insight_themes values(dest,tid,(item->>'weight')::real); end if;
 end loop;
 return dest;
end $$;
revoke all on function reserve_ai(uuid,uuid),store_analysis(uuid,bigint,int,boolean,jsonb,text) from public,anon,authenticated;
grant execute on function reserve_ai(uuid,uuid),store_analysis(uuid,bigint,int,boolean,jsonb,text) to service_role;
create function clear_analysis() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.body is distinct from old.body then
 new.summary:=''; new.model:=null;
 delete from public.insight_themes where insight_id=old.id;
 end if;
 return new;
end $$;
create trigger changed before update of body on insights for each row execute function clear_analysis();
revoke insert,update on insights from authenticated;
grant insert(book_id,body,chapter,page,shared,request_id),update(book_id,body,chapter,page,shared) on insights to authenticated;
