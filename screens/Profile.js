import { useState } from 'react';
import { Platform, Share } from 'react-native';
import { useData, unwrap } from '../lib/store';
import { supabase as db } from '../lib/supabase';
import { GENRES } from '../lib/logic';
import { Btn, Card, Field, Multi, Chips, T, Sub } from '../ui';
const HOURS = [null, 8, 12, 20, 22];
async function reminders(hour) {
  if (Platform.OS === 'web') return;
  const api = await import('expo-notifications');
  if (hour !== null && !(await api.requestPermissionsAsync()).granted)
    throw { userMessage: 'Разрешите уведомления в настройках устройства.' };
  await api.cancelAllScheduledNotificationsAsync();
  if (hour !== null)
    await api.scheduleNotificationAsync({
      content: { title: 'PageSoul', body: 'Время прочитать несколько страниц и записать мысль.' },
      trigger: { type: api.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
    });
}
export default function Profile() {
  const { uid, user, local, profile, books, insights, days, feedback, canon, mutate, leave, busy, run } =
    useData();
  const [p, set] = useState({
      genres: [],
      authors: '',
      excluded: '',
      alias: '',
      social: false,
      remind_hour: null,
      ...profile,
    }),
    [confirm, type] = useState(''),
    [message, say] = useState('');
  const update = (patch) => {
    set({ ...p, ...patch });
    say('');
  };
  async function save() {
    const { genres, authors, excluded, alias, social, remind_hour } = p;
    await mutate('profile', profile, { genres, authors, excluded, alias, social, remind_hour });
    await reminders(remind_hour);
    say('Настройки сохранены.');
  }
  async function download() {
    const json = JSON.stringify({ profile, books, insights, days, feedback, canon }, null, 2);
    if (Platform.OS !== 'web') return Share.share({ message: json });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = 'PageSoul.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <>
      <Card>
        <T bold size={20}>
          Предпочтения
        </T>
        <Multi
          items={GENRES}
          values={p.genres}
          onToggle={(i) =>
            update({ genres: p.genres.includes(i) ? p.genres.filter((g) => g !== i) : [...p.genres, i] })
          }
        />
        {[
          ['authors', 'Любимые авторы'],
          ['excluded', 'Исключаемые темы'],
        ].map(([key, label]) => (
          <Field
            key={key}
            label={label}
            value={p[key]}
            placeholder="Через запятую"
            onChangeText={(v) => update({ [key]: v })}
          />
        ))}
        <T bold size={20}>
          Настройки
        </T>
        <Sub>
          Напоминание о чтении ·{' '}
          {Platform.OS === 'web' ? 'В браузере сохраняется только время' : 'Ежедневно на устройстве'}
        </Sub>
        <Chips
          items={['Выкл', '08:00', '12:00', '20:00', '22:00']}
          value={HOURS.indexOf(p.remind_hour)}
          onChange={(i) => update({ remind_hour: HOURS[i] })}
        />
        {!local && (
          <>
            <Field label="Псевдоним" value={p.alias} onChangeText={(alias) => update({ alias })} />
            <Chips
              items={['Скрытый профиль', 'Участвую в поиске двойников']}
              value={Number(p.social)}
              onChange={(v) => update({ social: !!v })}
            />
            <Sub>
              Участники видят псевдоним и записи, отмеченные для публикации. При повторном участии ранее
              опубликованные записи снова станут видны.
            </Sub>
          </>
        )}
        <Btn t="Сохранить профиль" disabled={busy} onPress={() => run(save)} />
        {!!message && <T>{message}</T>}
      </Card>
      <Card>
        <T bold size={20}>
          Управление данными
        </T>
        <Btn quiet t="Экспорт данных" onPress={() => run(download)} />
        {!local && !user.is_anonymous && (
          <Btn
            quiet
            t="Хочу Pro"
            onPress={() =>
              run(async () => {
                await unwrap(
                  db.from('pro_interest').upsert({ user_id: uid }, { ignoreDuplicates: true }),
                );
                say('Интерес к Pro зарегистрирован.');
              })
            }
          />
        )}
        <Sub>
          {local
            ? 'При выходе удалятся локальные данные демо и черновик.'
            : user.is_anonymous
              ? 'После выхода доступ к анонимной сессии будет утрачен.'
              : 'При выходе локальная копия и черновик очищаются.'}
        </Sub>
        <Btn quiet t="Выйти" disabled={busy} onPress={() => run(leave)} />
        {!local && (
          <>
            <Field
              label="Для удаления аккаунта и его данных введите УДАЛИТЬ"
              value={confirm}
              onChangeText={type}
            />
            <Btn
              quiet
              t="Удалить аккаунт"
              disabled={busy || confirm !== 'УДАЛИТЬ'}
              onPress={() =>
                run(async () => {
                  await unwrap(db.functions.invoke('delete-account', { body: { confirm } }));
                  await leave();
                })
              }
            />
          </>
        )}
      </Card>
    </>
  );
}
