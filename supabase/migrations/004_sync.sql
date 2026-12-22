-- Идемпотентная отправка с локальной датой чтения в одной транзакции.
grant select on canon_metrics,idea_graph to service_role;
create function save_note(ref uuid,book bigint,content text,section text,position_in_book integer,visible boolean,reading_date date)
returns bigint language plpgsql set search_path='' as $$
declare note public.insights;
begin
 insert into public.insights(request_id,book_id,body,chapter,page,shared)
 values(ref,book,content,section,position_in_book,visible)
 on conflict (user_id,request_id) do nothing returning * into note;
 if note.id is null then
 select * into strict note from public.insights where user_id=auth.uid() and request_id=ref;
 if (note.book_id,note.body,note.chapter,note.page,note.shared) is distinct from (book,content,section,position_in_book,visible) then
 raise exception 'Изменённый повтор' using errcode='23505';
 end if;
 else
 insert into public.reading_days(day) values(reading_date) on conflict do nothing;
 end if;
 return note.id;
end $$;
revoke all on function save_note(uuid,bigint,text,text,integer,boolean,date) from public,anon;
grant execute on function save_note(uuid,bigint,text,text,integer,boolean,date) to authenticated;
