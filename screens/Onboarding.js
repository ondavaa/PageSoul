import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { notify } from '../lib/notify';
import { Btn, C, Multi, s } from '../ui';
import { GENRES } from '../lib/logic';

// ФТ.18: онбординг из трёх экранов при первом входе
export default function Onboarding({ uid, onDone }) {
  const [step, setStep] = useState(0);
  const [genres, setGenres] = useState([]);

  const toggle = (i) => setGenres((g) => (g.includes(i) ? g.filter((x) => x !== i) : [...g, i]));

  async function finish(withGenres) {
    const { error } = await supabase
      .from('profiles')
      .upsert({ user_id: uid, genres: withGenres ? genres : [] });
    if (error) return notify('Не удалось сохранить', error.message);
    onDone();
  }

  const dots = [0, 1, 2].map((i) => (
    <View
      key={i}
      style={{
        width: 8,
        height: 8,
        borderRadius: 4,
        marginRight: 6,
        backgroundColor: i === step ? C.ac : C.chip,
      }}
    />
  ));

  return (
    <ScrollView style={s.screen} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', marginBottom: 16 }}>{dots}</View>
      {step === 0 && (
        <View>
          <Text style={s.h2}>Добро пожаловать в PageSoul</Text>
          <Text style={[s.ink, { marginBottom: 20 }]}>
            Это читательский дневник, который помогает понимать и запоминать прочитанное: записывай мысли
            по книгам, получай подбор под свой вкус и смотри, как твои идеи связаны.
          </Text>
          <Btn t="Дальше" onPress={() => setStep(1)} />
        </View>
      )}
      {step === 1 && (
        <View>
          <Text style={s.h2}>Что ты любишь читать?</Text>
          <Text style={[s.mut, { marginBottom: 12 }]}>
            Выбери жанры, это улучшит первые рекомендации. Потом можно изменить в профиле.
          </Text>
          <Multi items={GENRES} values={genres} onToggle={toggle} />
          <Btn t="Дальше" onPress={() => setStep(2)} style={{ marginTop: 8 }} />
        </View>
      )}
      {step === 2 && (
        <View>
          <Text style={s.h2}>Как пользоваться</Text>
          <View style={s.card}>
            <Text style={s.ink}>
              1. Добавь книгу на вкладке «Книги»: можно найти её в каталоге с обложкой.
            </Text>
          </View>
          <View style={s.card}>
            <Text style={s.ink}>2. Записывай инсайты в «Дневнике»: мысль, цитату или итог главы.</Text>
          </View>
          <View style={s.card}>
            <Text style={s.ink}>3. Заглядывай в «Подбор»: там книжный двойник и рекомендации.</Text>
          </View>
          <Btn t="Начать" onPress={() => finish(true)} />
        </View>
      )}
      {step < 2 && (
        <Text onPress={() => finish(false)} style={{ color: C.mut, marginTop: 12, textAlign: 'center' }}>
          Пропустить
        </Text>
      )}
    </ScrollView>
  );
}
