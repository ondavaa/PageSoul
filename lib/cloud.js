// Adapter for the original PageSoul tables. No service credentials or schema changes.
import { extract } from './analysis.js';
import { iso } from './logic.js';
export const basicCloud = process.env.EXPO_PUBLIC_SUPABASE_SCHEMA === 'original';
const fields = {
  books: ['title', 'author', 'status', 'genre', 'rating', 'anti_review', 'cover', 'progress', 'work_id'],
  insights: ['book_id', 'body', 'summary', 'chapter', 'page', 'request_id', 'topics', 'model'],
  profile: ['authors', 'excluded', 'genres', 'remind_hour', 'alias', 'social', 'weights'],
};
const pick = (data, keys) =>
  Object.fromEntries(keys.filter((k) => data[k] !== undefined).map((k) => [k, data[k]]));
async function execute(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}
export async function readCloud(db, uid, cache = {}) {
  async function rows(table, order) {
    const all = [];
    for (let offset = 0; ; offset += 500) {
      const part = await execute(
        db
          .from(table)
          .select('*')
          .eq('user_id', uid)
          .order(order, { ascending: false })
          .range(offset, offset + 499),
      );
      all.push(...part);
      if (part.length < 500) return all;
    }
  }
  const [books, insights, days, profiles, votes] = await Promise.all([
    rows('books', 'id'),
    rows('insights', 'id'),
    rows('reading_days', 'day'),
    rows('profiles', 'user_id'),
    rows('reader_votes', 'created_at'),
  ]);
  const previous = (key) => new Map((cache[key] || []).map((r) => [r.id, r]));
  const notes = previous('insights');
  return {
    books: books.map((b) => ({
      ...b,
      author: b.author || '',
      progress: b.progress ?? (b.status === 2 ? 100 : 0),
      work_id: b.work_id || null,
    })),
    insights: insights.map((n) => ({
      ...n,
      ...pick(notes.get(n.id) || {}, ['page', 'chapter', 'request_id']),
      ...extract(n.body),
      topics: n.topics || extract(n.body).topics,
      model: n.model || 'extractive',
    })),
    days: days.map((d) => d.day),
    profile: profiles[0] || null,
    feedback: votes.map((v) => ({ title: v.title, liked: v.liked, features: v.features })),
    canon: [],
  };
}
export async function writeCloud(db, uid, table, row, patch, state) {
  const day = () =>
    execute(
      db
        .from('reading_days')
        .upsert(
          { day: iso(new Date()), user_id: uid },
          { onConflict: 'user_id,day', ignoreDuplicates: true },
        ),
    );
  if (table === 'feedback') {
    await execute(
      db
        .from('reader_votes')
        .upsert(
          { title: patch.title, liked: patch.liked, features: patch.features, user_id: uid },
          { onConflict: 'user_id,title' },
        ),
    );
    return state;
  }
  if (table === 'days') {
    await day();
    return state;
  }
  if (table === 'profile') {
    await execute(db.from('profiles').upsert({ ...pick(patch, fields.profile), user_id: uid }));
    return state;
  }
  if (!['books', 'insights'].includes(table)) throw Error('unsupported table');
  const isNote = table === 'insights';
  if (isNote && patch?.book_id != null && !state.books.some((b) => b.id === patch.book_id))
    throw Error('book');
  if (isNote && patch && !row && state.insights.some((n) => n.request_id === patch.request_id))
    throw { code: '23505' };
  const values = patch && pick(patch, fields[table]);
  if (isNote && values?.body) values.summary = extract(values.body).summary;
  const target = db.from(table);
  const query = row
    ? (values ? target.update(values) : target.delete()).eq('user_id', uid).eq('id', row.id)
    : target.insert({ ...values, user_id: uid });
  const saved = await execute(query.select('id').single());
  const merged = {
    ...state,
    [table]: [{ ...row, ...patch, id: saved.id }, ...state[table].filter((r) => r.id !== saved.id)],
  };
  if (isNote && !row) {
    try {
      await day();
    } catch {
      return { ...merged, missedDay: true };
    }
  }
  return merged;
}
