import { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { randomUUID } from 'expo-crypto';
import { supabase as db } from './supabase';
import storage from './cache';
import { clearDrafts } from './drafts';
import { train } from './ranking';
import { demo } from './demo';
import { iso } from './logic';
import { basicCloud, readCloud, writeCloud } from './cloud';
import { extract } from './analysis';
import { testProvider } from '../supabase/functions/_shared/provider';
export const Data = createContext(null);
export const useData = () => useContext(Data);
export const unwrap = async (promise) => {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
};
const tables = {
  books: 'books',
  insights: 'idea_graph',
  days: 'reading_days',
  feedback: 'recommendation_feedback',
  canon: 'canon_metrics',
  profile: 'profiles',
};
async function fetchData() {
  const pairs = await Promise.all(
    Object.entries(tables).map(async ([key, table]) => {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        const order = { days: 'day', profile: 'user_id', feedback: 'title' }[key] || 'id';
        const part = await unwrap(
          db
            .from(table)
            .select('*')
            .order(order, { ascending: false })
            .range(offset, offset + 499),
        );
        rows.push(...part);
        if (part.length < 500) break;
      }
      return [key, key === 'days' ? rows.map((x) => x.day) : key === 'profile' ? rows[0] || null : rows];
    }),
  );
  return Object.fromEntries(pairs);
}
export function useReader(user, logout) {
  const uid = user.id,
    local = uid === 'local',
    key = 'reader:' + uid;
  const [state, set] = useState(null),
    [error, setError] = useState(''),
    [offline, flag] = useState(false),
    [busy, wait] = useState(false);
  const active = useRef(false),
    lock = useRef(false),
    generation = useRef(0);
  const publish = useCallback(
    async (data) => {
      if (!active.current) return;
      await storage.setItem(key, JSON.stringify(data));
      if (active.current) set(data);
    },
    [key],
  );
  const refresh = useCallback(async () => {
    const n = ++generation.current;
    try {
      const raw = await storage.getItem(key);
      if (n !== generation.current) return;
      if (local) {
        await publish(raw ? JSON.parse(raw) : demo());
        return;
      }
      if (raw && active.current) set(JSON.parse(raw));
      const data = basicCloud ? await readCloud(db, uid, raw ? JSON.parse(raw) : {}) : await fetchData();
      if (n === generation.current) {
        await publish(data);
        flag(false);
        setError('');
      }
    } catch {
      flag(true);
      setError('Не удалось обновить данные. Проверьте подключение.');
    }
  }, [key, local, publish, uid]);
  useEffect(() => {
    active.current = true;
    const start = setTimeout(refresh, 0);
    const online = () => {
      if (!lock.current) void refresh();
    };
    globalThis.addEventListener?.('online', online);
    return () => {
      active.current = false;
      clearTimeout(start);
      globalThis.removeEventListener?.('online', online);
    };
  }, [refresh]);
  async function run(fn) {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    setError('');
    try {
      await fn();
      return true;
    } catch (e) {
      const message =
        e.code === '23505'
          ? 'Такая запись уже есть.'
          : e.code === 'PGRST116'
            ? 'Данные изменились. Обновите список и сравните с черновиком.'
            : e.context?.status === 429
              ? 'Исчерпан лимит в 20 запросов на сегодня.'
              : e.userMessage || 'Не удалось выполнить действие. Проверьте сеть и повторите.';
      setError(message);
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  async function mutate(table, row, patch) {
    let saved;
    if (!local && basicCloud) {
      generation.current++;
      if (table === 'feedback') {
        await publish({
          ...state,
          feedback: [patch, ...state.feedback.filter((x) => x.title !== patch.title)],
        });
        return;
      }
      const updated = await writeCloud(db, uid, table, row, patch, state);
      // A committed insert must not be sent twice if the follow-up refresh fails.
      try {
        const data = await readCloud(db, uid, updated);
        await publish(data);
        flag(false);
        if (updated.missedDay) setError('Запись сохранена. Отметьте день вручную в статистике.');
      } catch {
        flag(true);
        setError('Изменения отправлены. Обновите список после подключения.');
      }
      return;
    }
    if (local) {
      const next = { ...state };
      if (
        table === 'insights' &&
        patch &&
        !row &&
        state.insights.some((note) => note.request_id === patch.request_id)
      )
        throw { code: '23505' };

      if (table === 'profile') next.profile = { ...state.profile, ...patch };
      else if (table === 'days') next.days = [...new Set([...state.days, patch.day])];
      else if (table === 'feedback') {
        next.feedback = [patch, ...state.feedback.filter((x) => x.title !== patch.title)];
        next.profile = { ...state.profile, weights: train(next.feedback) };
      } else if (table === 'canon') next.canon = [patch, ...state.canon];
      else {
        const remaining = state[table].filter((x) => x.id !== row?.id);
        const record = {
          id: Date.now(),
          created_at: new Date().toISOString(),
          topics: [],
          ...row,
          ...patch,
          version: (row?.version || 0) + 1,
        };
        if (table === 'insights' && patch?.body !== undefined && row?.body !== patch.body)
          Object.assign(record, { topics: [], model: null, summary: '' });
        if (table === 'insights' && patch && !row)
          next.days = [...new Set([...state.days, iso(new Date())])];
        next[table] = patch ? [record, ...remaining] : remaining;
        if (table === 'books' && !patch)
          next.insights = state.insights.map((i) =>
            i.book_id === row.id ? { ...i, book_id: null } : i,
          );
      }
      await publish(next);
      if (table === 'insights' && patch?.body !== undefined) {
        const record = next.insights[0];
        const result = extract(record.body);
        await publish({
          ...next,
          insights: [{ ...record, ...result }, ...next.insights.slice(1)],
        });
      }
      return next[table]?.[0];
    }
    generation.current++;
    const query = db.from(
      { profile: 'profiles', feedback: 'recommendation_feedback', days: 'reading_days' }[table] || table,
    );
    if (table === 'feedback')
      await unwrap(
        db.rpc('rate_suggestion', {
          book_title: patch.title,
          positive: patch.liked,
          inputs: patch.features,
          coefficients: train([...state.feedback, patch]),
          expected: state.profile?.version ?? null,
        }),
      );
    else if (table === 'days')
      saved = await unwrap(query.upsert({ ...patch, user_id: uid }, { onConflict: 'user_id,day' }));
    else if (row) {
      const q = patch ? query.update(patch) : query.delete();
      saved = await unwrap(
        q
          .eq(table === 'profile' ? 'user_id' : 'id', table === 'profile' ? uid : row.id)
          .eq('version', row.version)
          .select()
          .single(),
      );
    } else if (table === 'insights') {
      const id = await unwrap(
        db.rpc('save_note', {
          ref: patch.request_id,
          book: patch.book_id,
          content: patch.body,
          section: patch.chapter,
          position_in_book: patch.page,
          visible: patch.shared,
          reading_date: iso(new Date()),
        }),
      );
      saved = { id };
    } else saved = await unwrap(query.insert(patch).select().single());
    await refresh();
    return saved;
  }
  async function analyze(row, canon = false) {
    if (basicCloud && !local) {
      if (!canon) await mutate('insights', row, { body: row.body });
      return;
    }
    if (local) {
      const result = canon ? await testProvider.run(row.title, true) : extract(row.body);
      await mutate(canon ? 'canon' : 'insights', canon ? null : row, {
        ...(canon
          ? {
              id: row.id,
              title: row.title.trim().toLowerCase(),
              author: row.author.trim().toLowerCase(),
            }
          : {}),
        model: 'test',
        ...result,
      });
    } else {
      await unwrap(
        db.functions.invoke('analyze', { body: { id: row.id, canon, request_id: randomUUID() } }),
      );
      await refresh();
    }
  }
  async function leave() {
    if (!local) {
      const api = await import('./reminders');
      await api.cancel();
    }
    if (!local) await unwrap(db.auth.signOut({ scope: 'local' }));
    active.current = false;
    await Promise.all([clearDrafts(uid), storage.removeItem(key), storage.removeItem('local-session')]);
    logout();
  }
  return {
    ...state,
    ready: !!state,
    basic: basicCloud && !local,
    uid,
    user,
    local,
    offline,
    error,
    setError,
    busy,
    run,
    mutate,
    refresh,
    analyze,
    leave,
    mark: () => mutate('days', null, { day: iso(new Date()) }),
  };
}
