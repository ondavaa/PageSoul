import { View } from 'react-native';
import { useData } from '../lib/store';
import { iso, GENRES } from '../lib/logic';
import { series } from '../lib/math';
import { ago } from '../lib/demo';
import { Card, Row, Btn, T, C, Sub } from '../ui';
export default function Streak() {
  const { books, insights, days, mark, run } = useData();
  const today = iso(new Date()),
    { current, best } = series(days, today);
  const topics = insights.flatMap((n) => n.topics.map((t) => t.name));
  const month = today.slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 5 + i);
    return iso(d).slice(0, 7);
  });
  return (
    <>
      <Row>
        {[
          ['Прочитано', books.filter((b) => b.status === 2).length],
          ['Инсайтов', insights.length],
          ['Серия дней', current],
          ['Рекорд', best],
        ].map(([label, n]) => (
          <Card key={label} style={{ flex: 1, minWidth: 145 }}>
            <Sub>{label}</Sub>
            <T size={30} mono>
              {n}
            </T>
          </Card>
        ))}
      </Row>
      <Card>
        <T bold size={20}>
          Итоги месяца · {month}
        </T>
        <T>
          Дней чтения — {days.filter((d) => d.startsWith(month)).length}. Новых мыслей —{' '}
          {insights.filter((x) => iso(new Date(x.created_at)).startsWith(month)).length}.
        </T>
        <Sub>Последние 28 дней</Sub>
        <View style={{ maxWidth: 550, gap: 6 }}>
          {[0, 1, 2, 3].map((i) => (
            <Row key={i} style={{ gap: 6 }}>
              {Array.from({ length: 7 }, (_, j) => {
                const d = ago(27 - i * 7 - j),
                  active = days.includes(iso(d));
                return (
                  <View
                    key={j}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 8,
                      borderRadius: 8,
                      backgroundColor: active ? C.ac : C.chip,
                    }}
                  >
                    <T size={13} mono color={active ? C.bg : C.ink}>
                      {d.getDate()}
                    </T>
                  </View>
                );
              })}
            </Row>
          ))}
        </View>
        <Btn
          disabled={days.includes(today)}
          t={days.includes(today) ? 'Сегодня отмечено' : 'Отметить сегодня'}
          onPress={() => run(mark)}
        />
      </Card>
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
