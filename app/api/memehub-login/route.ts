import { NextRequest, NextResponse } from 'next/server';
import {
  createStateToken,
  getRedirectUri,
  isConfigured,
  setCookie,
  STATE_COOKIE,
  STATE_TTL_SECONDS,
} from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  if (!isConfigured()) {
    const response = NextResponse.redirect(new URL('/?err=config', req.url), 302);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }

  try {
    const { state, token } = createStateToken();
    const query = new URLSearchParams({
      client_id: process.env.MEMEHUB_CLIENT_ID as string,
      redirect_uri: getRedirectUri(),
      state,
    });
    const response = NextResponse.redirect(
      'https://i1bspsei.vercel.app/oauth/authorize?' + query.toString(),
      302,
    );
    setCookie(response, req, STATE_COOKIE, token, STATE_TTL_SECONDS);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch {
    const response = NextResponse.redirect(new URL('/?err=config', req.url), 302);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
}
