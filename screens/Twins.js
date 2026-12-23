import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { supabase as db } from '../lib/supabase';
import { useData, unwrap } from '../lib/store';
import { Btn, Card, T, Sub } from '../ui';
import { cos } from '../lib/logic';
export default function Twins() {
  const { profile, local, basic, insights, run } = useData();
  const [rows, set] = useState(null),
    [message, say] = useState('');
  useEffect(() => {
    if (profile?.social && !local)
      unwrap(db.rpc('public_insights'))
        .then(set)
        .catch(() => say('Не удалось получить публикации.'));
  }, [local, profile?.social]);
  if (basic)
    return (
      <Card>
        <T>Публикации в этой версии отключены. Записи доступны только в вашем дневнике.</T>
      </Card>
    );
  if (local || !profile?.social)
    return (
      <Card>
        <T>
          {local
            ? 'Для поиска других читателей войдите в Supabase.'
            : 'Разрешите участие в поиске двойников в профиле.'}
        </T>
        <Btn quiet t="Профиль" onPress={() => router.navigate('/profile')} />
      </Card>
    );
  const names = [
    ...new Set(
      insights.flatMap((n) => n.topics.map((t) => t.name)).concat((rows || []).flatMap((n) => n.topics)),
    ),
  ];
  const vector = (list) => names.map((name) => list.filter((t) => t === name).length);
  const mine = vector(insights.flatMap((n) => n.topics.map((t) => t.name)));
  const ranked = [...new Set(rows?.map((n) => n.reader))]
    .map((id) => {
      const notes = rows.filter((n) => n.reader === id);
      return { id, notes, score: cos(mine, vector(notes.flatMap((n) => n.topics))) };
    })
    .sort((a, b) => b.score - a.score);
  return (
    <>
      {!!message && <T>{message}</T>}
      {!ranked.length && <Sub>{rows ? 'Публикаций других участников пока нет.' : 'Загрузка…'}</Sub>}
      {ranked.map(({ id, notes, score }) => (
        <Card key={id}>
          <T bold>
            {notes[0].alias} · сходство {Math.round(100 * score)}%
          </T>
          {notes.map((n) => (
            <Card key={n.id}>
              <T>{n.body}</T>
              <Sub>{n.topics.join(' · ')}</Sub>
              <Btn
                quiet
                small
                t="Пожаловаться"
                onPress={() =>
                  run(async () => {
                    await unwrap(
                      db.from('reports').insert({ insight_id: n.id, reason: 'Проверить публикацию' }),
                    );
                    say('Жалоба отправлена.');
                  })
                }
              />
            </Card>
          ))}
        </Card>
      ))}
    </>
  );
}
