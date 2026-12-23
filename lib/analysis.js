// Extractive analysis. The source text stays on the client during scoring.
const vocabulary = {
  свобода: ['свобод', 'несвобод'],
  выбор: ['выбор', 'выбир', 'выбра'],
  память: ['памят', 'воспомин', 'помн'],
  страх: ['страх', 'боят', 'боим', 'боюсь'],
  власть: ['власт', 'правител'],
  любовь: ['любов', 'любим', 'любит', 'любить'],
  дружба: ['друж', 'друз', 'другу'],
  экология: ['эколог', 'природ', 'климат'],
  вина: ['винова', 'вины', 'вина'],
  одиночество: ['одиноч', 'одинок'],
  время: ['время', 'времен'],
  справедливость: ['справедлив', 'несправедлив'],
  ответственность: ['ответствен'],
  судьба: ['судьб'],
  надежда: ['надежд'],
  семья: ['семь', 'семей'],
  доверие: ['довери', 'доверя'],
  счастье: ['счаст'],
  история: ['истори'],
  смерть: ['смерт'],
  общество: ['обществ'],
  смелость: ['смел', 'храбр'],
  дружелюбие: ['дружелюб'],
  война: ['войн', 'военн'],
  искусство: ['искусств'],
};
const ignore = new Set(
  'когда чтобы можно только между если этот эта это этой этого есть было были будет может очень после потому почему даже себя него меня снова свои больше который которая которые которое кажется автор герой книга книги говорит всегда просто через этого себя совсем становится'.split(
    ' ',
  ),
);
const words = (text) =>
  text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .match(/[а-яa-z]{3,}/g) || [];
export function extract(text) {
  const parts = text
    .trim()
    .match(/[^.!?\n]+[.!?]*/g)
    ?.map((s) => s.trim())
    .filter(Boolean) || [text.trim()];
  const counts = new Map();
  const terms = parts.map((part) =>
    words(part)
      .filter((w) => !ignore.has(w))
      .map((w) => {
        const term =
          Object.keys(vocabulary).find((k) => vocabulary[k].some((stem) => w.startsWith(stem))) || w;
        counts.set(term, (counts.get(term) || 0) + 1);
        return term;
      }),
  );
  const score = (term) => (counts.get(term) || 0) + (Object.hasOwn(vocabulary, term) ? 3 : 0);
  const ranked = [...counts.keys()].sort((a, b) => score(b) - score(a));
  const concepts = ranked.filter((t) => Object.hasOwn(vocabulary, t));
  const topics = (concepts.length >= 2 ? concepts : ranked)
    .slice(0, 4)
    .map((name) => ({ name, weight: score(name) / score(ranked[0]) }));
  let best = 0,
    max = -1;
  terms.forEach((list, i) => {
    const value = [...new Set(list)].reduce((sum, w) => sum + score(w), 0) / Math.sqrt(list.length || 1);
    if (value > max) {
      best = i;
      max = value;
    }
  });
  const tokens = parts[best].split(/\s+/);
  return {
    summary: tokens.slice(0, 25).join(' ') + (tokens.length > 25 ? '…' : ''),
    topics,
    model: 'extractive',
  };
}
