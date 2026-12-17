import { NextRequest } from 'next/server';
import { clearCookie, SESSION_COOKIE, STATE_COOKIE } from '@/lib/server/auth';
import { fail, isSameOrigin, json } from '@/lib/server/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const response = json({ ok: true });
  clearCookie(response, req, SESSION_COOKIE);
  clearCookie(response, req, STATE_COOKIE);
  clearCookie(response, req, 'mh_session');
  clearCookie(response, req, 'mh_state');
  return response;
}
