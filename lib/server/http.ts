import { NextRequest, NextResponse } from 'next/server';

const MAX_BODY_BYTES = 16_384;

export function json(data: unknown, status = 200): NextResponse {
  const response = NextResponse.json(data, { status });
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}

export function fail(code: string, status: number): NextResponse {
  return json({ error: code }, status);
}

export function siteOrigin(): string {
  try {
    return new URL(process.env.SITE_URL || 'https://i1g-spsei.vercel.app').origin;
  } catch {
    return 'https://i1g-spsei.vercel.app';
  }
}

export function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  const allowed = new Set<string>([siteOrigin()]);

  function add(value: string) {
    try {
      allowed.add(new URL(value).origin);
    } catch {
      // Ignore malformed origins.
    }
  }

  add(req.url);

  (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .forEach(add);

  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = forwardedHost || req.headers.get('host');
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  const proto = forwardedProto || req.nextUrl.protocol.replace(':', '');
  if (host) add(proto + '://' + host);

  return allowed.has(origin);
}

export async function readJson(req: NextRequest): Promise<Record<string, unknown> | null> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (!contentType.startsWith('application/json')) return null;

  const length = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return null;

  try {
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
    return body as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function clientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}
