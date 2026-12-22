import { analyze } from './handler.ts';
import assert from 'node:assert/strict';
Deno.test('HTTP · проверка сессии, владельца, квоты, повторов и отказа ИИ', async () => {
  const original = globalThis.fetch;
  const user = crypto.randomUUID();
  const api = 'http://localhost:54321';
  Deno.env.set('SUPABASE_URL', api);
  Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', crypto.randomUUID());
  Deno.env.set('AI_PROVIDER', 'test');
  let usage = 'ok',
    saved = 0;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user });
    if (url.pathname === '/rest/v1/insights') {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + user);
      return Response.json(
        url.searchParams.get('id') === 'eq.1'
          ? [{ id: 1, body: 'Память связана со страхом', version: 2 }]
          : [],
      );
    }
    if (url.pathname.endsWith('/reserve_ai')) return Response.json(usage);
    if (url.pathname.endsWith('/store_analysis')) {
      const data = await req.json();
      assert.equal(data.revision, 2);
      assert.equal(data.owner_id, user);
      assert.equal(data.provider, 'test');
      saved++;
      return Response.json(1);
    }
    throw Error('Запрос вне тестового контракта');
  };
  const invoke = (id: number, extra = '') =>
    analyze(
      new Request(api, {
        method: 'POST',
        headers: { authorization: 'Bearer ' + crypto.randomUUID() },
        body: JSON.stringify({ id, canon: false, request_id: crypto.randomUUID(), extra }),
      }),
    );
  try {
    assert.equal((await analyze(new Request(api, { method: 'POST' }))).status, 401);
    assert.equal((await invoke(0)).status, 400);
    assert.equal((await invoke(1, 'я'.repeat(2000))).status, 413);
    assert.equal((await invoke(2)).status, 404);
    const ok = await invoke(1);
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).model, 'test');
    usage = 'duplicate';
    assert.equal((await invoke(1)).status, 409);
    usage = 'limit';
    assert.equal((await invoke(1)).status, 429);
    usage = 'ok';
    Deno.env.set('AI_PROVIDER', 'anthropic');
    Deno.env.delete('ANTHROPIC_API_KEY');
    assert.equal((await invoke(1)).status, 503);
    assert.equal(saved, 1);
  } finally {
    globalThis.fetch = original;
  }
});
