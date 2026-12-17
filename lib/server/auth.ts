import crypto from 'crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { Role, User } from '../types';
import { readStore, writeStore } from './store';

export const SESSION_COOKIE = 'i1g_session';
export const STATE_COOKIE = 'i1g_oauth_state';
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
export const STATE_TTL_SECONDS = 10 * 60;

type SessionPayload = {
  purpose: 'session';
  sub: string;
  name: string;
  email: string;
  exp: number;
};

type StatePayload = {
  purpose: 'oauth';
  state: string;
  exp: number;
};

export function getSiteUrl(): string {
  return (process.env.SITE_URL || 'https://i1g-spsei.vercel.app').replace(/\/+$/, '');
}

export function getRedirectUri(): string {
  return getSiteUrl() + '/api/memehub-callback';
}

export function isConfigured(): boolean {
  const secret = process.env.SESSION_SECRET || '';
  return secret.length >= 32 && !!process.env.MEMEHUB_CLIENT_ID && !!process.env.MEMEHUB_CLIENT_SECRET;
}

function secret(): string {
  const value = process.env.SESSION_SECRET || '';
  if (value.length < 32) throw new Error('SESSION_SECRET is missing or too short');
  return value;
}

function signature(value: string): string {
  return crypto.createHmac('sha256', secret()).update(value).digest('base64url');
}

function pack(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return encoded + '.' + signature(encoded);
}

function unpack<T extends { exp: number; purpose: string }>(token: string | undefined, purpose: string): T | null {
  if (!token || token.length > 4096) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  try {
    const expected = Buffer.from(signature(parts[0]));
    const received = Buffer.from(parts[1]);
    if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')) as T;
    if (!payload || payload.purpose !== purpose || typeof payload.exp !== 'number') return null;
    if (payload.exp <= Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function safeEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function createStateToken(): { state: string; token: string } {
  const state = crypto.randomBytes(16).toString('hex');
  const token = pack({
    purpose: 'oauth',
    state,
    exp: Date.now() + STATE_TTL_SECONDS * 1000,
  } satisfies StatePayload);
  return { state, token };
}

export function verifyStateToken(token: string | undefined, state: string): boolean {
  const payload = unpack<StatePayload>(token, 'oauth');
  if (!payload || typeof payload.state !== 'string' || !state) return false;
  return safeEqual(payload.state, state);
}

export function createSessionToken(user: { sub: string; name: string; email: string }): string {
  return pack({
    purpose: 'session',
    sub: user.sub,
    name: user.name,
    email: user.email,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  } satisfies SessionPayload);
}

export function cookieIsSecure(req: NextRequest): boolean {
  const forwarded = req.headers.get('x-forwarded-proto');
  if (forwarded) return forwarded.split(',')[0].trim() === 'https';
  const host = (req.headers.get('host') || '').toLowerCase();
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) return false;
  return req.nextUrl.protocol === 'https:';
}

export function setCookie(
  response: NextResponse,
  req: NextRequest,
  name: string,
  value: string,
  maxAge: number,
): void {
  response.cookies.set(name, value, {
    httpOnly: true,
    secure: cookieIsSecure(req),
    sameSite: 'lax',
    path: '/',
    maxAge,
  });
}

export function clearCookie(response: NextResponse, req: NextRequest, name: string): void {
  response.cookies.set(name, '', {
    httpOnly: true,
    secure: cookieIsSecure(req),
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

function adminSubs(): string[] {
  return (process.env.ADMIN_SUBS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function adminEmails(): string[] {
  return (process.env.FIREBASE_ADMIN_EMAILS || process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

async function roleFor(sub: string, email: string): Promise<Role> {
  if (adminSubs().includes(sub)) return 'admin';
  if (adminEmails().includes(email.toLowerCase())) return 'admin';
  try {
    const store = await readStore();
    const account = store.accounts.find(
      (item) => item.email.toLowerCase() === email.toLowerCase(),
    );
    if (account) return account.role;
  } catch {
    // If storage is down, fail closed to the least privileged role.
  }
  return 'user';
}

export async function rememberLogin(user: { sub: string; name: string; email: string }): Promise<void> {
  const email = user.email.trim().toLowerCase();
  if (!email || email.endsWith('@memehub.invalid')) return;
  try {
    const store = await readStore();
    const existing = store.accounts.find((item) => item.email.toLowerCase() === email);
    if (existing) {
      if (user.name && existing.name !== user.name) {
        existing.name = user.name;
        await writeStore(store);
      }
      return;
    }
    const role: Role =
      adminSubs().includes(user.sub) || adminEmails().includes(email) ? 'admin' : 'user';
    store.accounts.push({
      id: crypto.randomUUID(),
      name: user.name || email.split('@')[0],
      email,
      role,
      ts: Date.now(),
    });
    await writeStore(store);
  } catch {
    // Login must still work if storage is temporarily unavailable.
  }
}

export async function getSessionUser(req: NextRequest): Promise<User | null> {
  const payload = unpack<SessionPayload>(req.cookies.get(SESSION_COOKIE)?.value, 'session');
  if (!payload || typeof payload.sub !== 'string' || typeof payload.email !== 'string') return null;
  const role = await roleFor(payload.sub, payload.email);
  return {
    name: typeof payload.name === 'string' ? payload.name : 'MemeHub',
    email: payload.email,
    role,
  };
}
