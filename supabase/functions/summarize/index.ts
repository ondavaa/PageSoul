// Edge Function: приложение -> Supabase -> Claude API. Ключ Claude хранится только в секретах Supabase.
Deno.serve(async (req) => {
  try {
    const { text } = await req.json();
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 200,
        thinking: { type: 'disabled' },
        messages: [{
          role: 'user',
          content: `Сделай саммари в одно предложение (до 20 слов) для читательского дневника. Только саммари, без вступления.\n\n${String(text).slice(0, 2000)}`,
        }],
      }),
    });
    const d = await r.json();
    const summary = d.content?.find((b: { type: string }) => b.type === 'text')?.text ?? '';
    return new Response(JSON.stringify({ summary }), { headers: { 'content-type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ summary: '', error: String(e) }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
});
