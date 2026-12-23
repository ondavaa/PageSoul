import { useState, useEffect } from 'react';
import { View } from 'react-native';
import { Flame, Check, Trophy } from 'lucide-react-native';
import { useData } from '../lib/store';
import { iso, GENRES } from '../lib/logic';
import { series, readingDates } from '../lib/math';
import { Card, Row, Btn, T, C, Sub } from '../ui';

const weekdays = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
function dayWord(n) {
  if (n % 100 >= 11 && n % 100 <= 14) return 'дней';
  return n % 10 === 1 ? 'день' : n % 10 >= 2 && n % 10 <= 4 ? 'дня' : 'дней';
}
function useToday() {
  const [today, setToday] = useState(() => iso(new Date()));
  useEffect(() => {
    let timer;
    function refresh() {
      clearTimeout(timer);
      const now = new Date();
      setToday(iso(now));
      const next = new Date(now);
      next.setHours(24, 0, 0, 0);
      timer = setTimeout(refresh, Math.min(60000, next.getTime() - now.getTime() + 50));
    }
    refresh();
    globalThis.addEventListener?.('focus', refresh);
    return () => {
      clearTimeout(timer);
      globalThis.removeEventListener?.('focus', refresh);
    };
  }, []);
  return today;
}
export default function Streak() {
  const { books, insights, days: rawDays, mark, run, busy } = useData();
  const today = useToday();
  const days = readingDates(rawDays, today);
  const { current, best } = series(days, today);
  const done = days.includes(today);
  const calendar = Array.from({ length: 28 }, (_, i) => {
    const date = new Date(today + 'T12:00:00');
    date.setDate(date.getDate() + i - 27);
    return date;
  });
  const goal = (Math.floor(current / 7) + 1) * 7;
  const left = goal - current;
  const topics = insights.flatMap((n) => n.topics.map((t) => t.name));
  const month = today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today + 'T12:00:00');
    d.setDate(1);
    d.setMonth(d.getMonth() - 5 + i);
    return iso(d).slice(0, 7);
  });
  return (
    <>
      <Row style={{ alignItems: 'stretch', gap: 16 }}>
        <Card
          style={{
            flexGrow: 1,
            flexBasis: 320,
            maxWidth: '100%',
            flexShrink: 1,
            borderColor: done ? '#557331' : C.ln,
          }}
        >
          <Row>
            <Flame color={C.ac} size={23} />
            <T bold size={19}>
              Серия чтения
            </T>
          </Row>
          <T size={36} bold color={C.ac}>
            {current} {dayWord(current)} подряд
          </T>
          <Row>
            <Trophy color={C.mut} size={16} />
            <Sub>
              Рекорд · {best} {dayWord(best)}
            </Sub>
          </Row>
          <View style={{ height: 6, borderRadius: 6, backgroundColor: C.ln, overflow: 'hidden' }}>
            <View style={{ height: 6, width: (100 * current) / goal + '%', backgroundColor: C.ac }} />
          </View>
          <Sub>
            До цели в {goal} {dayWord(goal)} — ещё {left} {dayWord(left)}.
          </Sub>
          <T>
            {done
              ? 'День засчитан. Продолжайте завтра.'
              : current
                ? 'Отметьте чтение до полуночи, чтобы продолжить серию.'
                : 'Отметьте первый день новой серии.'}
          </T>
          <Btn
            t={done ? 'Сегодня отмечено' : 'Отметить сегодня'}
            disabled={busy || done}
            icon={done ? Check : Flame}
            onPress={() => run(mark)}
            quiet={done}
          />
          <Sub>Новая запись в дневнике тоже засчитывает день. За сутки можно получить одну отметку.</Sub>
        </Card>
        <Card style={{ flexGrow: 1.55, flexBasis: 410, maxWidth: '100%', flexShrink: 1 }}>
          <T bold size={19}>
            Последние 28 дней
          </T>
          <Sub>
            {calendar[0].toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })} —{' '}
            {calendar[27].toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}
          </Sub>
          <Row style={{ gap: 5, flexWrap: 'nowrap' }}>
            {calendar.slice(0, 7).map((d) => (
              <Sub key={iso(d)} style={{ flex: 1, textAlign: 'center' }}>
                {weekdays[d.getDay()]}
              </Sub>
            ))}
          </Row>
          {[0, 1, 2, 3].map((i) => (
            <Row key={i} style={{ gap: 5, flexWrap: 'nowrap' }}>
              {calendar.slice(i * 7, i * 7 + 7).map((d) => {
                const key = iso(d),
                  active = days.includes(key);
                return (
                  <View
                    key={key}
                    accessible
                    accessibilityLabel={key + (active ? ' — чтение' : ' — без отметки')}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 7,
                      borderWidth: 1,
                      borderRadius: 9,
                      borderColor: key === today ? C.ink : 'transparent',
                      backgroundColor: active ? C.ac : C.chip,
                    }}
                  >
                    <T mono size={13} color={active ? C.bg : C.ink}>
                      {d.getDate()}
                    </T>
                  </View>
                );
              })}
            </Row>
          ))}
          <Row>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: C.ac }} />
            <Sub>День чтения</Sub>
            <View
              style={{ width: 10, height: 10, borderRadius: 3, borderWidth: 1, borderColor: C.ink }}
            />
            <Sub>Сегодня</Sub>
          </Row>
        </Card>
      </Row>
      <Row>
        {[
          ['Книг прочитано', books.filter((b) => b.status === 2).length],
          ['Всего инсайтов', insights.length],
          ['Дней чтения за месяц', days.filter((d) => d.startsWith(month)).length],
          [
            'Инсайтов за месяц',
            insights.filter((x) => iso(new Date(x.created_at)).startsWith(month)).length,
          ],
        ].map(([label, n]) => (
          <Card key={label} style={{ flexGrow: 1, flexBasis: 145 }}>
            <Sub>{label}</Sub>
            <T mono size={26}>
              {n}
            </T>
          </Card>
        ))}
      </Row>
      {[
        ['Дни чтения', months, days.map((d) => d.slice(0, 7))],
        ['Жанры', GENRES, books.map((b) => GENRES[b.genre])],
        [
          'Частые темы',
          [...new Set(topics)]
            .sort((a, b) => topics.filter((x) => x === b).length - topics.filter((x) => x === a).length)
            .slice(0, 8),
          topics,
        ],
      ].map(([title, labels, values]) => (
        <Card key={title}>
          <T bold size={19}>
            {title}
          </T>
          {!labels.length && <Sub>Тем пока нет</Sub>}
          {labels.map((label) => {
            const count = values.filter((x) => x === label).length;
            return (
              <Row key={label}>
                <Sub style={{ width: 110 }}>{label}</Sub>
                <View style={{ backgroundColor: C.ln, height: 6, flex: 1, borderRadius: 6 }}>
                  <View
                    style={{
                      width: (100 * count) / (values.length || 1) + '%',
                      height: 6,
                      backgroundColor: C.ac,
                      borderRadius: 6,
                    }}
                  />
                </View>
                <T mono>{count}</T>
              </Row>
            );
          })}
        </Card>
      ))}
    </>
  );
}
