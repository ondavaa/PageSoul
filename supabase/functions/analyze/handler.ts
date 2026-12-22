import { authorize, reply } from '../_shared/auth.ts';
import { anthropic, testProvider } from '../_shared/provider.ts';
export async function analyze(req: Request) {
  try {
    const auth = await authorize(req);
    if (auth instanceof Response) return auth;
    const { db, user } = auth;
    const reader = req.body?.getReader();
    const decoder = new TextDecoder();
    let raw = '',
      size = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 2048) {
        await reader.cancel();
        return reply(413, {});
      }
      raw += decoder.decode(value, { stream: true });
    }
    const payload = await Promise.resolve()
      .then(() => JSON.parse(raw + decoder.decode()))
      .catch(() => null);
    if (
      !payload ||
      !Number.isSafeInteger(payload.id) ||
      payload.id < 1 ||
      typeof payload.canon !== 'boolean' ||
      !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(payload.request_id)
    )
      return reply(400, {});
    const { id, canon, request_id } = payload;
    const { data: row, error } = await db
      .from(canon ? 'books' : 'insights')
      .select('*')
      .eq('id', id)
      .eq('user_id', user.id)
      .maybeSingle();
    if (error) throw error;
    if (!row) return reply(404, {});
    const input = canon ? JSON.stringify([row.title, row.author]) : row.body;
    if (!input.trim() || input.length > 6000) return reply(422, {});
    const provider =
      Deno.env.get('AI_PROVIDER') === 'test'
        ? testProvider
        : anthropic(Deno.env.get('ANTHROPIC_API_KEY') || '', Deno.env.get('ANTHROPIC_MODEL'));
    if (canon) {
      const { data: cached, error } = await db
        .from('canon_metrics')
        .select('*')
        .eq('title', row.title.trim().toLowerCase())
        .eq('author', row.author.trim().toLowerCase())
        .eq('model', provider.model)
        .maybeSingle();
      if (error) throw error;
      if (cached)
        return reply(200, { summary: cached.summary, topics: cached.topics, model: cached.model });
    }
    const { data: status, error: failure } = await db.rpc('reserve_ai', {
      owner_id: user.id,
      request: request_id,
    });
    if (failure) throw failure;
    if (status !== 'ok') return reply(status === 'limit' ? 429 : 409, { error: status });
    const result = await provider.run(input, canon);
    const saved = await db.rpc('store_analysis', {
      owner_id: user.id,
      target: id,
      revision: row.version,
      is_canon: canon,
      result,
      provider: provider.model,
    });
    if (saved.error) throw saved.error;
    if (!saved.data) return reply(409, { error: 'revision' });
    return reply(200, { ...result, model: provider.model });
  } catch {
    return reply(503, { error: 'Анализ недоступен' });
  }
}
