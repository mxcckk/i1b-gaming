import { NextRequest } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { fail, json } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return fail('unauthorized', 401);
  return json({ user });
}
