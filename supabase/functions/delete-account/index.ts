import { authorize, reply } from '../_shared/auth.ts';
Deno.serve(async (req) => {
  const auth = await authorize(req);
  if (auth instanceof Response) return auth;
  const body = await req.json().catch(() => null);
  if (body?.confirm !== 'УДАЛИТЬ') return reply(400, {});
  const { error } = await auth.db.auth.admin.deleteUser(auth.user.id);
  return reply(error ? 503 : 200, { deleted: !error });
});
