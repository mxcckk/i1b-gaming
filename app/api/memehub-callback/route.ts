import { NextRequest, NextResponse } from 'next/server';
import {
  clearCookie,
  createSessionToken,
  getRedirectUri,
  getSiteUrl,
  isConfigured,
  rememberLogin,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  setCookie,
  STATE_COOKIE,
  verifyStateToken,
} from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

function cleanText(value: unknown, max: number, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return cleaned ? cleaned.slice(0, max) : fallback;
}

function finish(req: NextRequest, path: string, stateToken?: string): NextResponse {
  const response = NextResponse.redirect(new URL(path, getSiteUrl()), 302);
  if (stateToken) clearCookie(response, req, STATE_COOKIE);
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const code = params.get('code') || '';
  const state = params.get('state') || '';
  const oauthError = params.get('error');
  const stateToken = req.cookies.get(STATE_COOKIE)?.value;

  if (!isConfigured()) return finish(req, '/?err=config', stateToken);
  if (oauthError) return finish(req, '/?err=approval', stateToken);
  if (!code || !state || !verifyStateToken(stateToken, state)) {
    return finish(req, '/?err=state', stateToken);
  }
  if (code.length > 4096) {
    return finish(req, '/?err=token', stateToken);
  }

  let tokenResponse: Response;
  try {
    tokenResponse = await fetch('https://i1bspsei.vercel.app/api/v1/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: process.env.MEMEHUB_CLIENT_ID,
        client_secret: process.env.MEMEHUB_CLIENT_SECRET,
        code,
        redirect_uri: getRedirectUri(),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    return finish(req, '/?err=token', stateToken);
  }

  if (!tokenResponse.ok) {
    return finish(req, tokenResponse.status === 403 ? '/?err=approval' : '/?err=token', stateToken);
  }

  try {
    const payload = (await tokenResponse.json()) as Record<string, unknown>;
    const rawUser =
      payload.user && typeof payload.user === 'object'
        ? (payload.user as Record<string, unknown>)
        : payload;
    const sub = typeof rawUser.sub === 'string' ? rawUser.sub.trim() : '';
    if (!sub || sub.length > 128) return finish(req, '/?err=token', stateToken);

    const name = cleanText(
      rawUser.displayName || rawUser.username,
      80,
      'MemeHub uživatel',
    );
    const rawEmail = typeof rawUser.email === 'string' ? rawUser.email.trim().toLowerCase() : '';
    const email =
      rawEmail && rawEmail.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)
        ? rawEmail
        : sub + '@memehub.invalid';

    await rememberLogin({ sub, name, email });

    const response = finish(req, '/#/dashboard', stateToken);
    setCookie(
      response,
      req,
      SESSION_COOKIE,
      createSessionToken({ sub, name, email }),
      SESSION_TTL_SECONDS,
    );
    clearCookie(response, req, 'mh_session');
    clearCookie(response, req, 'mh_state');
    return response;
  } catch {
    return finish(req, '/?err=token', stateToken);
  }
}
