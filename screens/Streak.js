import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { Btn, C, s } from '../ui';
import { iso } from '../lib/logic';

// ФТ.04: стрик чтения
export default function Streak({ uid }) {
  const [days, setDays] = useState(new Set());
  const load = async () => {
    const { data } = await supabase.from('reading_days').select('day');
    setDays(new Set((data ?? []).map((r) => r.day)));
  };
  useEffect(() => { load(); }, []);

  // Серия считается назад от сегодня (или от вчера, если сегодня ещё не отмечено)
  let n = 0;
  const d = new Date();
  if (!days.has(iso(d))) d.setDate(d.getDate() - 1);
  while (days.has(iso(d))) { n++; d.setDate(d.getDate() - 1); }
  const word = n % 10 === 1 && n % 100 !== 11 ? 'день' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'дня' : 'дней';

  const week = [...Array(7)].map((_, k) => { const x = new Date(); x.setDate(x.getDate() - 6 + k); return x; });
  async function mark() {
    await supabase.from('reading_days').upsert({ user_id: uid, day: iso(new Date()) }, { onConflict: 'user_id,day', ignoreDuplicates: true });
    load();
  }

  return (
    <View style={s.screen}>
      <Text style={s.h2}>Стрик чтения</Text>
      <View style={[s.card, { alignItems: 'center' }]}>
        <Text style={{ fontSize: 72, fontWeight: '700', color: C.am }}>{n}</Text>
        <Text style={s.mut}>{word} подряд</Text>
        <View style={{ flexDirection: 'row', gap: 6, marginVertical: 14 }}>
          {week.map((x) => (
            <View key={iso(x)} style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: days.has(iso(x)) ? C.am : C.chip }}>
              <Text style={{ color: days.has(iso(x)) ? '#fff' : C.mut }}>{x.getDate()}</Text>
            </View>
          ))}
        </View>
        <Btn t="Отметить сегодня" onPress={mark} style={{ alignSelf: 'stretch' }} />
      </View>
    </View>
  );
}
