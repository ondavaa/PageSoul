import { useState } from 'react';
import { router } from 'expo-router';
import { useData } from '../lib/store';
import { recommend } from '../lib/recommend';
import { train } from '../lib/ranking';
import { Btn, Card, Row, T, Sub } from '../ui';
export default function Recs() {
  const { books, profile, feedback, insights, mutate, run, busy } = useData();
  const [now] = useState(Date.now);
  const list = recommend(books, profile || { genres: [] }, insights, feedback, now);
  async function vote(book, liked) {
    const item = { title: book.title, liked, features: book.features };
    await mutate('feedback', null, item);
    if (profile) await mutate('profile', profile, { weights: train([...feedback, item]) });
  }
  return (
    <>
      <Sub>Книги из редакционной подборки с учётом вашего дневника.</Sub>
      {!list.length && <T>Подборка закончилась. Проверьте исключения в профиле.</T>}
      {list.map((b) => (
        <Card key={b.title}>
          <T bold size={21}>
            {b.title}
          </T>
          <Sub>{b.author}</Sub>
          <T>{b.reason}</T>
          <Row>
            <Btn
              small
              t="В библиотеку"
              onPress={() =>
                router.navigate({
                  pathname: '/library',
                  params: { title: b.title, author: b.author, genre: b.genre },
                })
              }
            />
            {[true, false].map((liked) => (
              <Btn
                key={String(liked)}
                small
                quiet
                disabled={busy}
                t={liked ? 'Нравится' : 'Не интересно'}
                onPress={() => run(() => vote(b, liked))}
              />
            ))}
          </Row>
        </Card>
      ))}
    </>
  );
}
