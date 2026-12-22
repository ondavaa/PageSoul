import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { predict, train, loss } from '../lib/ranking.ts';
const users = Array.from({ length: 1201 }, () => []);
for await (const line of createInterface({
  input: createReadStream(process.argv[2] || 'ratings.csv'),
})) {
  const [u, b, r] = line.split(',').map(Number);
  if (u > 0 && u <= 1200) users[u].push([b, r]);
}
// Первые 800 профилей образуют неизменный набор соседей.
const base = users.slice(1, 801).map((history) => new Map(history));
const size = (row) => Math.sqrt([...row.values()].reduce((s, r) => s + r * r, 0));
const norms = base.map(size);
function features(history) {
  const known = new Map(history.slice(0, -20));
  const norm = size(known);
  const similarity = base.map((row, i) => {
    let product = 0;
    for (const [b, r] of known) product += r * (row.get(b) || 0);
    return product / (norm * norms[i] || 1);
  });
  return history.slice(-20).map(([book, rating]) => {
    let votes = 0,
      total = 0,
      sum = 0,
      weight = 0;
    base.forEach((neighbor, i) => {
      const r = neighbor.get(book);
      if (!r) return;
      votes++;
      total += r;
      sum += similarity[i] * r;
      weight += similarity[i];
    });
    const mean = total / (votes || 1) / 5,
      popularity = Math.log1p(votes) / Math.log1p(base.length);
    const cosine = weight ? sum / weight / 5 : mean;
    return { book, liked: rating >= 4, features: [mean, popularity, cosine, Math.min(1, weight / 5)] };
  });
}
const examples = users.slice(801, 1001).flatMap(features);
const weights = train(examples);
const test = users
  .slice(1001)
  .map(features)
  .filter((row) => row.some((r) => r.liked));
const methods = {
  Популярность: (x) => x[1],
  Косинус: (x) => x[2],
  Гибрид: (x) => 0.25 * x[0] + 0.15 * x[1] + 0.6 * x[2],
  Регрессия: (x) => predict(weights, x),
};
const gain = (i) => 1 / Math.log2(i + 2);
console.log(
  'Обучение',
  examples.length,
  'Тест',
  test.length,
  'Веса',
  weights,
  'Потери',
  loss(examples, weights),
);
for (const [name, score] of Object.entries(methods)) {
  const totals = [0, 0, 0];
  for (const row of test) {
    const relevant = row.filter((x) => x.liked);
    const top = [...row]
      .sort((a, b) => score(b.features) - score(a.features) || a.book - b.book)
      .slice(0, 5);
    const hits = top.filter((x) => x.liked).length;
    const dcg = top.reduce((s, x, i) => s + (x.liked ? gain(i) : 0), 0);
    const ideal = relevant.slice(0, 5).reduce((s, _, i) => s + gain(i), 0);
    totals[0] += hits / 5;
    totals[1] += hits / relevant.length;
    totals[2] += dcg / ideal;
  }
  console.log(name, ...totals.map((x) => (x / test.length).toFixed(5)));
}
