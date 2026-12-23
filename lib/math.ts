export type Topic = { name: string; weight: number };
export type Note = { id: number; book_id: number | null; topics: Topic[] };
export const norm = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
const names = (topics: Topic[]) => new Set(topics.map((t) => norm(t.name)).filter(Boolean));
function overlap(a: Set<string>, b: Set<string>) {
  return [...a].filter((x) => b.has(x)).length;
}
export function jaccard(left: Topic[], right: Topic[]) {
  const a = names(left),
    b = names(right),
    common = overlap(a, b);
  return common / (a.size + b.size - common || 1);
}
export function metrics(reader: Topic[], canon: Topic[]) {
  const a = names(reader),
    b = names(canon);
  if (!a.size || !b.size) return { originality: null, coverage: null };
  const count = overlap(a, b);
  return {
    originality: Math.round((100 * (a.size - count)) / a.size),
    coverage: Math.round((100 * count) / b.size),
  };
}
export function edges(notes: Note[]) {
  const result: { source: number; target: number; value: number }[] = [];
  const index = new Map<string, Note[]>();
  for (const note of notes) {
    const candidates = new Set<Note>();
    for (const name of names(note.topics)) {
      const group = index.get(name) || [];
      group.forEach((n) => candidates.add(n));
      group.push(note);
      index.set(name, group);
    }
    for (const other of candidates)
      result.push({ source: other.id, target: note.id, value: jaccard(other.topics, note.topics) });
  }
  return result;
}
export function readingDates(days: string[], today: string) {
  return [...new Set(days)]
    .filter((x) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x) || x > today) return false;
      const time = Date.parse(x);
      return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === x;
    })
    .sort();
}

export function series(days: string[], today: string) {
  const dates = readingDates(days, today);
  let best = 0,
    current = 0,
    last = -Infinity;
  for (const date of dates) {
    const day = Date.parse(date) / 86400000;
    current = day === last + 1 ? current + 1 : 1;
    best = Math.max(best, current);
    last = day;
  }
  return { best, current: Date.parse(today) / 86400000 - last <= 1 ? current : 0 };
}
