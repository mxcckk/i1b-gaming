import { NextRequest } from 'next/server';
import {
  createSessionToken,
  setCookie,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from '@/lib/server/auth';
import { clientIp, fail, isSameOrigin, json, readJson } from '@/lib/server/http';
import { rateLimit, readStore } from '@/lib/server/store';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function firebaseApiKey(): string {
  return (
    process.env.FIREBASE_API_KEY ||
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    ''
  ).trim();
}

function firebaseAdminEmails(): string[] {
  return (process.env.FIREBASE_ADMIN_EMAILS || process.env.ADMIN_EMAILS || '')
    .replace(/[\[\]"']/g, '')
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
  if (!apiKey) {
    console.error('[firebase-login] Chybí FIREBASE_API_KEY / NEXT_PUBLIC_FIREBASE_API_KEY');
    return fail('config', 503);
  }

  try {
    const allowed = await rateLimit('firebase-login:' + clientIp(req), 10, 60);
    if (!allowed) return fail('rate', 429);
  } catch (err) {
    console.warn('[firebase-login] rateLimit selhal, pokračuji bez limitu:', err);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  let response: Response;
  try {
    response = await fetch(
      'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' +
        encodeURIComponent(apiKey),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
        cache: 'no-store',
        signal: controller.signal,
      },
    );
  } catch (err) {
    console.error('[firebase-login] Chyba spojení s Firebase:', err);
    return fail('generic', 502);
  } finally {
    clearTimeout(timer);
  }

  const data = (await response.json().catch(() => ({}))) as {
    localId?: string;
    email?: string;
    displayName?: string;
    error?: { message?: string };
  };

  if (!response.ok || !data.localId) {
    const message = data.error?.message || '';
    console.error('[firebase-login] Firebase odmítl přihlášení:', response.status, message);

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

  const isEnvAdmin = firebaseAdminEmails().includes(userEmail.toLowerCase());
  let role: Role = isEnvAdmin ? 'admin' : 'user';

  if (!isEnvAdmin) {
    try {
      const store = await readStore();
      const account = store.accounts.find(
        (item) => item.email.toLowerCase() === userEmail.toLowerCase(),
      );
      if (account) role = account.role;
    } catch (err) {
      console.warn('[firebase-login] readStore selhal, držím roli user:', err);
    }
  }

  // Pokud createSessionToken v @/lib/server/auth vyžaduje nebo podporuje `role`,
  // přidej ji do objektu: { sub: 'firebase:' + uid, name, email: userEmail, role }
  const token = createSessionToken({ sub: 'firebase:' + uid, name, email: userEmail });
  const result = json({ user: { name, email: userEmail, role } });
  setCookie(result, req, SESSION_COOKIE, token, SESSION_TTL_SECONDS);
  return result;
}
