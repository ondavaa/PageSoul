import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

test('БД · чистые миграции, изоляция, согласие, квоты и каскад', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  const a = randomUUID(),
    b = randomUUID();
  await db.exec(`create role authenticated; create role anon; create role service_role bypassrls;
 create schema auth; grant usage on schema auth to authenticated,anon;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('app.uid',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('is_anonymous',auth.uid()='${b}')$$;
 insert into auth.users values('${a}'),('${b}');`);
  for (const f of (await readdir('supabase/migrations')).sort())
    await db.exec(await readFile('supabase/migrations/' + f, 'utf8'));
  const login = (uid) => db.exec(`reset role;set role authenticated;set app.uid='${uid}'`);
  const count = async (name, n) =>
    assert.equal((await db.query('select * from ' + name)).rows.length, n, name);
  await login(a);
  await db.exec(
    "select seed_demo();select seed_demo();insert into profiles(social) values(true);update insights set shared=true;insert into insights(body) values('Только я')",
  );
  await count('books', 5);
  const ref = randomUUID();
  const send = (day) => db.query("select save_note($1,1,'Повтор','',null,false,$2) as id", [ref, day]);
  const first = await send('2026-01-03');
  const again = await send('2026-01-04');
  assert.equal(first.rows[0].id, again.rows[0].id);
  await count("reading_days where day in ('2026-01-03','2026-01-04')", 1);
  await db.query('delete from insights where request_id=$1', [ref]);

  await count('idea_graph', 2);
  await assert.rejects(
    db.exec("insert into books(title,author) values(' Дюна ','Ф. Герберт')"),
    /unique/,
  );
  await login(b);
  await count('idea_graph', 0);
  await count('public_insights()', 0);
  await assert.rejects(db.exec("insert into insights(body,book_id) values('Чужая',1)"), /foreign key/);
  await assert.rejects(db.exec('insert into pro_interest default values'), /row-level/);
  await assert.rejects(db.exec('select reserve_ai(auth.uid(),gen_random_uuid())'), /permission/);
  await db.exec('insert into profiles(social) values(true)');
  await count('public_insights()', 1);
  await db.exec("insert into reports(insight_id,reason) values(1,'Спам')");
  await assert.rejects(db.exec("insert into reports(insight_id,reason) values(2,'Чужая')"), /row-level/);
  await db.exec("reset role;set role anon;set app.uid=''");
  await assert.rejects(db.exec('select * from insights'), /permission/);
  await db.exec('reset role; set role service_role');
  const reserve = async (id) =>
    (await db.query('select reserve_ai($1,$2) as status', [a, id])).rows[0].status;
  const key = randomUUID();
  assert.deepEqual(await Promise.all([reserve(key), reserve(key)]), ['ok', 'duplicate']);
  const results = await Promise.all(Array.from({ length: 25 }, () => reserve(randomUUID())));
  assert.equal(results.filter((x) => x === 'ok').length, 19);
  assert.equal(results.filter((x) => x === 'limit').length, 6);
  const analyze = async (canon, version) =>
    (
      await db.query('select store_analysis($1,1,$2,$3,$4,$5) as id', [
        a,
        version,
        canon,
        JSON.stringify({
          summary: 'Тема',
          topics: [
            { name: 'страх', weight: 1 },
            { name: 'сила', weight: 0.2 },
          ],
        }),
        'test',
      ])
    ).rows[0].id;
  assert.equal(await analyze(false, 2), 1);
  assert.equal(await analyze(false, 2), null);
  assert.equal(await analyze(true, 1), 1);
  assert.equal(await analyze(true, 1), null);
  await login(a);
  await count('canon_metrics', 1);
  await count('insight_themes', 2);
  const stats = (await db.query('select * from reading_metrics where insight_id=1')).rows[0];
  assert.equal(Number(stats.originality), 0);
  assert.equal(Number(stats.coverage), 100);
  await db.exec("select rate_suggestion('Книга',true,'{1,1,1,1,1}','{1,2,3,4,5,6}',1)");
  await count('recommendation_feedback', 1);
  await db.exec('update profiles set social=false');
  await login(b);
  await count('themes', 0);
  await count('canon_metrics', 0);
  await count('public_insights()', 0);
  await login(a);
  await db.exec("update insights set body='Новая мысль' where id=1;delete from books");
  await count('insight_themes', 0);
  await count('insights where book_id is null', 2);
  await db.exec(`reset role;delete from auth.users where id='${a}'`);
  await count('insights', 0);
  await count('reports', 0);
});
