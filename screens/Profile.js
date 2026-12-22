import { useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { Btn, C, Chips, Multi, s } from '../ui';
import { GENRES } from '../lib/logic';

const HOURS = [null, 8, 12, 20, 22];

// ФТ.02: профиль читателя (фильтр для подбора), ФТ.10: время напоминания
export default function Profile({ uid, profile, reloadProfile, anon }) {
  const [genres, setGenres] = useState(profile?.genres ?? []);
  const [authors, setAuthors] = useState(profile?.authors ?? '');
  const [excluded, setExcluded] = useState(profile?.excluded ?? '');
  const [hour, setHour] = useState(Math.max(0, HOURS.indexOf(profile?.remind_hour ?? null)));

  const toggle = (i) => setGenres((g) => (g.includes(i) ? g.filter((x) => x !== i) : [...g, i]));

  async function save() {
    const { error } = await supabase.from('profiles').upsert({ user_id: uid, genres, authors: authors.trim(), excluded: excluded.trim(), remind_hour: HOURS[hour] });
    if (error) return notify('Не удалось сохранить', error.message);
    reloadProfile();
    notify('Профиль сохранён');
  }

  // ФТ.23: заглушка тарифа Pro, фиксирует интерес один раз на пользователя
  async function wantPro() {
    if (anon) return notify('Создайте аккаунт', 'В демо-режиме заявку оставить нельзя.');
    const { error } = await supabase.from('pro_interest').upsert({ user_id: uid }, { onConflict: 'user_id', ignoreDuplicates: true });
    if (error) return notify('Не удалось отправить', error.message);
    notify('Спасибо!', 'Мы учтём вашу заявку на Pro.');
  }

  return (
    <ScrollView style={s.screen} keyboardShouldPersistTaps="handled">
      <Text style={s.h2}>Профиль читателя</Text>
      <Text style={s.mut}>Любимые жанры</Text>
      <Multi items={GENRES} values={genres} onToggle={toggle} />
      <Text style={s.mut}>Любимые авторы</Text>
      <TextInput style={s.input} value={authors} onChangeText={setAuthors} placeholder="Через запятую" />
      <Text style={s.mut}>Исключить темы (слова через запятую, в подборе их не будет)</Text>
      <TextInput style={s.input} value={excluded} onChangeText={setExcluded} placeholder="Например: война, хоррор" />
      <Text style={s.mut}>Время напоминания о чтении</Text>
      <Chips items={['Выкл', '8:00', '12:00', '20:00', '22:00']} value={hour} onChange={setHour} />
      <Text style={[s.mut, { marginBottom: 12 }]}>Время сохраняется в профиле. Отправка уведомлений появится в релизной сборке.</Text>
      <Btn t="Сохранить профиль" onPress={save} />
      <Btn t="Выйти" onPress={() => supabase.auth.signOut()} style={{ backgroundColor: C.mut }} />
      <Text style={s.h2}>Тариф</Text>
      <View style={s.card}>
        <Text style={s.ink}>Free: библиотека, дневник, рекомендации и несколько AI-анализов в день.</Text>
        <Text style={[s.ink, { marginTop: 8 }]}>Pro (в разработке): безлимитные граф идей и канон, экспорт, расширенные метрики.</Text>
        <Btn t="Хочу Pro" onPress={wantPro} style={{ marginTop: 12 }} />
      </View>
    </ScrollView>
  );
}
