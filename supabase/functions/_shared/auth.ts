import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export function reply(status: number, data: unknown) {
  return Response.json(data, { status, headers });
}
export async function authorize(req: Request) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, {});
  const jwt = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!jwt) return reply(401, {});
  const url = Deno.env.get('SUPABASE_URL')!;
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.getUser(jwt);
  if (error || !data.user) return reply(401, {});
  return { db, user: data.user };
}
