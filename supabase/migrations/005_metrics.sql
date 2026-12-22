create view reading_metrics with(security_invoker=true) as
with reader as (
 select distinct i.book_id,l.theme_id from insights i join insight_themes l on i.id=l.insight_id
)
select i.id as insight_id,b.id as book_id,c.id as canon_id,
 case when exists(select from canon_themes where canon_id=c.id) then
 (select round(100.0*count(*) filter(where ct.theme_id is null)/nullif(count(*),0))
 from insight_themes it left join canon_themes ct on ct.canon_id=c.id and ct.theme_id=it.theme_id where it.insight_id=i.id)
 end as originality,
 case when exists(select from reader where book_id=b.id) then
 (select round(100.0*count(r.theme_id)/nullif(count(*),0)) from canon_themes ct
 left join reader r on r.theme_id=ct.theme_id and r.book_id=b.id where ct.canon_id=c.id)
 end as coverage
 from insights i join books b on b.id=i.book_id
 left join book_canon c on c.title=lower(trim(b.title)) and c.author=lower(trim(b.author));
grant select on reading_metrics to authenticated;

create function rate_suggestion(book_title text,positive boolean,inputs real[],coefficients real[],expected integer)
returns void language plpgsql set search_path='' as $$
begin
 if cardinality(inputs)<>5 or cardinality(coefficients)<>6 then raise exception 'Неверная размерность'; end if;
 if expected is null then
 insert into public.profiles(weights) values(coefficients);
 else
 update public.profiles set weights=coefficients where user_id=auth.uid() and version=expected;
 if not found then raise exception 'Профиль изменён' using errcode='40001'; end if;
 end if;
 insert into public.recommendation_feedback(title,liked,features) values(book_title,positive,inputs);
end $$;
revoke all on function rate_suggestion(text,boolean,real[],real[],int) from public,anon;
grant execute on function rate_suggestion(text,boolean,real[],real[],int) to authenticated;
