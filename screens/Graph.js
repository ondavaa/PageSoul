import { useMemo, useState } from 'react';
import { View, Pressable, PanResponder, useWindowDimensions } from 'react-native';
import Svg, { Line, Defs, Pattern, Rect, Circle } from 'react-native-svg';
import { forceSimulation, forceLink, forceManyBody, forceCollide, forceCenter } from 'd3-force';
import { Minus, Plus, Maximize2, SlidersHorizontal, ArrowUpRight } from 'lucide-react-native';
import { router } from 'expo-router';
import { useData } from '../lib/store';
import { edges, series } from '../lib/math';
import { iso } from '../lib/logic';
import { Btn, C, Card, Chips, Row, T, Sub } from '../ui';
import { Cover } from './Library';
function layout(notes, width, height) {
  const nodes = notes.map((n, i) => ({
    ...n,
    x: Math.cos(i * 2.4) * Math.sqrt(i) * 42,
    y: Math.sin(i * 2.4) * Math.sqrt(i) * 42,
  }));
  const links = edges(notes);
  forceSimulation(nodes)
    .force(
      'link',
      forceLink(links)
        .id((n) => n.id)
        .strength(0.24)
        .distance((l) => 140 - 80 * l.value),
    )
    .force('charge', forceManyBody().strength(-270))
    .force('space', forceCollide(49))
    .force('center', forceCenter())
    .stop()
    .tick(160);
  for (const [key, limit, pad] of [
    ['x', width, 58],
    ['y', height - 30, 45],
  ]) {
    const min = Math.min(...nodes.map((n) => n[key])),
      max = Math.max(...nodes.map((n) => n[key]));
    nodes.forEach((n) => {
      n[key] = max === min ? limit / 2 : pad + ((limit - pad * 2) * (n[key] - min)) / (max - min);
    });
  }
  return { nodes, links };
}
export function MapView({ notes, selected, onPick, preview }) {
  const [width, resize] = useState(640),
    height = preview ? 320 : width < 500 ? 370 : 455;
  const [{ x, y, k }, move] = useState({ x: 0, y: 0, k: 1 });
  const [origin] = useState(() => ({ x: 0, y: 0 }));
  const pan = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => !preview && Math.abs(g.dx) + Math.abs(g.dy) > 5,
    onPanResponderGrant: () => {
      Object.assign(origin, { x, y });
    },
    onPanResponderMove: (_, g) => move({ x: origin.x + g.dx, y: origin.y + g.dy, k }),
  });
  const { nodes, links } = useMemo(() => layout(notes, width, height), [notes, width, height]);
  const px = (n) => (n.x - width / 2) * k + width / 2 + x,
    py = (n) => (n.y - height / 2) * k + height / 2 + y;
  const near = (l) => l.source.id === selected || l.target.id === selected;
  const visible = new Set(links.filter(near).flatMap((l) => [l.source.id, l.target.id]));
  return (
    <View
      style={{
        height,
        overflow: 'hidden',
        backgroundColor: '#101214',
        borderRadius: 16,
        touchAction: 'none',
      }}
      onLayout={(e) => resize(e.nativeEvent.layout.width)}
      {...pan.panHandlers}
    >
      <Svg width="100%" height={height} style={{ position: 'absolute' }}>
        <Defs>
          <Pattern id="dots" width={22} height={22} patternUnits="userSpaceOnUse">
            <Circle cx={2} cy={2} r={1} fill="#303338" />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#dots)" />
        {links.map((l, i) => (
          <Line
            key={i}
            x1={px(l.source)}
            y1={py(l.source)}
            x2={px(l.target)}
            y2={py(l.target)}
            stroke={near(l) ? C.ac : '#828B79'}
            strokeWidth={0.65 + 2 * l.value}
            opacity={near(l) ? 0.85 : selected ? 0.14 : 0.43}
          />
        ))}
      </Svg>
      {nodes.map((n, i) => {
        const active = n.id === selected,
          bright = active || (!selected && i % 3 === 0) || visible.has(n.id);
        const size = active ? 23 : bright ? 16 : 11;
        return (
          <Pressable
            key={n.id}
            accessibilityLabel={'Инсайт ' + n.id}
            disabled={preview}
            onPress={() => onPick(n.id)}
            style={{
              position: 'absolute',
              left: px(n) - 24,
              top: py(n) - 24,
              width: 48,
              height: 48,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: !selected || bright ? 1 : 0.46,
            }}
          >
            <View
              style={{
                width: size + 16,
                height: size + 16,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 24,
                borderWidth: active ? 1 : 0,
                borderColor: C.ac,
                backgroundColor: bright ? '#C6FF3D18' : '#FFFFFF0C',
              }}
            >
              <View
                style={{
                  width: size,
                  height: size,
                  borderRadius: 16,
                  backgroundColor: bright ? C.ac : '#BFC5B9',
                }}
              />
            </View>
            {(active || (!selected && i % 3 === 0 && i < 15)) && (
              <T size={12} style={{ position: 'absolute', top: 45, width: 110, textAlign: 'center' }}>
                {n.topics.find(
                  (t) =>
                    !nodes
                      .slice(0, i)
                      .some((other, j) => j % 3 === 0 && other.topics[0]?.name === t.name),
                )?.name ||
                  n.topics[0]?.name ||
                  'Без темы'}
              </T>
            )}
          </Pressable>
        );
      })}
      {!preview && (
        <Row style={{ position: 'absolute', bottom: 12, right: 12, gap: 5 }}>
          {[
            [Minus, 0.8, 'Уменьшить'],
            [Plus, 1.25, 'Увеличить'],
            [Maximize2, 0, 'Сбросить'],
          ].map(([Icon, d, label]) => (
            <Btn
              key={label}
              icon={Icon}
              label={label}
              small
              quiet
              onPress={() =>
                move(d ? { x, y, k: Math.min(4, Math.max(0.5, k * d)) } : { x: 0, y: 0, k: 1 })
              }
            />
          ))}
        </Row>
      )}
    </View>
  );
}
export default function Graph() {
  const { books, insights, days } = useData(),
    wide = useWindowDimensions().width >= 1190;
  const [id, pick] = useState(null),
    [filters, toggle] = useState(false),
    [book, B] = useState(0),
    [topic, F] = useState(0),
    [period, P] = useState(0);
  const [now] = useState(Date.now);
  const themes = useMemo(
    () => [...new Set(insights.flatMap((n) => n.topics.map((t) => t.name)))].sort(),
    [insights],
  );
  const notes = useMemo(
    () =>
      insights.filter(
        (n) =>
          (!book || n.book_id === books[book - 1]?.id) &&
          (!topic || n.topics.some((t) => t.name === themes[topic - 1])) &&
          (!period || now - Date.parse(n.created_at) < [0, 7, 30][period] * 86400000),
      ),
    [insights, book, books, topic, themes, period, now],
  );
  const links = edges(notes),
    current = notes.find((n) => n.id === id),
    chosen = current || notes[0];
  const title = (n) => books.find((b) => b.id === n.book_id)?.title || 'Без книги';
  return (
    <View style={{ gap: 18 }}>
      <Row style={{ gap: 8 }}>
        {[
          ['Инсайты', notes.length],
          ['Связи', links.length],
          ['Темы', new Set(notes.flatMap((n) => n.topics.map((t) => t.name))).size],
          ['Дней подряд', series(days, iso(new Date())).current],
        ].map(([label, count]) => (
          <Card key={label} style={{ flex: 1, minWidth: 138, gap: 3, padding: 16 }}>
            <Sub>{label}</Sub>
            <T mono size={26}>
              {count}
            </T>
          </Card>
        ))}
      </Row>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 16 }}>
        <Card style={{ flex: wide ? 1 : undefined, padding: 10 }}>
          <Row style={{ padding: 6, justifyContent: 'space-between' }}>
            <T size={18} bold>
              Карта мыслей
            </T>
            <Btn icon={SlidersHorizontal} small quiet t="Фильтры" onPress={() => toggle(!filters)} />
          </Row>
          {filters && (
            <>
              <Chips items={['Все книги', ...books.map((b) => b.title)]} value={book} onChange={B} />
              <Chips items={['Все темы', ...themes]} value={topic} onChange={F} />
              <Chips items={['Всё время', 'Неделя', '30 дней']} value={period} onChange={P} />
            </>
          )}
          {chosen ? (
            <MapView notes={notes} selected={current?.id} onPick={(x) => pick(x === id ? null : x)} />
          ) : (
            <Sub>
              {insights.length
                ? 'Нет совпадений с фильтрами.'
                : 'Добавьте книгу и запишите первую мысль.'}
            </Sub>
          )}
          <Sub style={{ padding: 6 }}>Каждая точка — инсайт. Чем толще линия, тем больше общих тем.</Sub>
        </Card>
        <View style={{ gap: 16, width: wide ? 320 : '100%' }}>
          {chosen && (
            <Card>
              <Sub color={C.ac}>{current ? 'Выбранный инсайт' : 'Последний инсайт'}</Sub>
              <T bold size={20}>
                {title(chosen)}
              </T>
              <T numberOfLines={6}>{chosen.body}</T>
              <Row>
                {chosen.topics.map((t) => (
                  <T key={t.name} size={13} color={C.ac}>
                    #{t.name}
                  </T>
                ))}
              </Row>
              {current &&
                links
                  .filter((l) => l.source === id || l.target === id)
                  .sort((a, b) => b.value - a.value)
                  .map((l) => {
                    const n = notes.find((x) => x.id === (l.source === id ? l.target : l.source));
                    return (
                      <Pressable key={n.id} onPress={() => pick(n.id)}>
                        <Sub>
                          {title(n)} · {Math.round(l.value * 100)}%
                        </Sub>
                      </Pressable>
                    );
                  })}
              <Btn
                quiet
                icon={ArrowUpRight}
                t="Открыть запись"
                onPress={() => router.navigate({ pathname: '/diary', params: { id: chosen.id } })}
              />
            </Card>
          )}
          <Card>
            <T bold size={18}>
              Сейчас читаю
            </T>
            {books
              .filter((b) => b.status === 1)
              .slice(0, 3)
              .map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => router.navigate({ pathname: '/library', params: { id: b.id } })}
                >
                  <Row>
                    <Cover book={b} width={44} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <T bold numberOfLines={1}>
                        {b.title}
                      </T>
                      <Sub>{b.author}</Sub>
                      <View style={{ height: 4, backgroundColor: C.ln }}>
                        <View style={{ width: b.progress + '%', height: 4, backgroundColor: C.ac }} />
                      </View>
                    </View>
                    <Sub mono>{b.progress}%</Sub>
                  </Row>
                </Pressable>
              ))}
            {!books.some((b) => b.status === 1) && (
              <Btn quiet t="Выбрать книгу" onPress={() => router.navigate('/library')} />
            )}
          </Card>
        </View>
      </View>
    </View>
  );
}
