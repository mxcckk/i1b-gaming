import { NextRequest } from 'next/server';
import { createSessionToken, rememberLogin, setCookie, SESSION_COOKIE, SESSION_TTL_SECONDS } from '@/lib/server/auth';
import { fail, isSameOrigin, json, readJson } from '@/lib/server/http';
import { rateLimit } from '@/lib/server/store';
import { clientIp } from '@/lib/server/http';
import type { Role } from '@/lib/types';
import { readStore } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

function firebaseApiKey(): string {
  return (process.env.FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '').trim();
}

function firebaseAdminEmails(): string[] {
  return (process.env.FIREBASE_ADMIN_EMAILS || process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const body = await readJson(req);
  if (!body) return fail('invalid', 400);

  const email = String(body.email || '').trim();
  const password = String(body.password || '');
  if (!email || !password || email.length > 254 || password.length > 128) {
    return fail('invalid', 400);
  }

  const apiKey = firebaseApiKey();
  if (!apiKey) return fail('config', 503);

  const allowed = await rateLimit('firebase-login:' + clientIp(req), 10, 60);
  if (!allowed) return fail('rate', 429);

  let response: Response;
  try {
    response = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(apiKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      },
    );
  } catch {
    return fail('generic', 502);
  }

  const data = (await response.json().catch(() => ({}))) as {
    localId?: string;
    email?: string;
    displayName?: string;
    error?: { message?: string };
  };

  if (!response.ok || !data.localId) {
    const message = data.error?.message || '';
    if (
      message.includes('INVALID_PASSWORD') ||
      message.includes('EMAIL_NOT_FOUND') ||
      message.includes('INVALID_LOGIN_CREDENTIALS') ||
      message.includes('USER_DISABLED')
    ) {
      return fail('invalid', 401);
    }
    return fail('generic', 401);
  }

  const uid = data.localId;
  const userEmail = (data.email || email).trim();
  const name = (data.displayName || userEmail.split('@')[0] || 'Firebase').trim();

  let role: Role = 'user';
  if (firebaseAdminEmails().includes(userEmail.toLowerCase())) role = 'admin';
  try {
    const store = await readStore();
    const account = store.accounts.find((item) => item.email.toLowerCase() === userEmail.toLowerCase());
    if (account) role = account.role;
  } catch {
    // Keep the least privileged role if storage is unavailable.
  }
  if (firebaseAdminEmails().includes(userEmail.toLowerCase())) role = 'admin';

  await rememberLogin({ sub: 'firebase:' + uid, name, email: userEmail });

  const token = createSessionToken({ sub: 'firebase:' + uid, name, email: userEmail });
  const result = json({ user: { name, email: userEmail, role } });
  setCookie(result, req, SESSION_COOKIE, token, SESSION_TTL_SECONDS);
  return result;
}
