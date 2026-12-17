import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { DEFAULT_FEED, KINDS, STATUSES } from '@/lib/feed';
import { getSessionUser } from '@/lib/server/auth';
import { fail, isSameOrigin, json, readJson } from '@/lib/server/http';
import { readStore, StorageError, storageMode, writeStore } from '@/lib/server/store';
import type { Account, FeedItem, FeedStatus, Kind, Role, StoreData, User } from '@/lib/types';

export const dynamic = 'force-dynamic';

type Guard = { user: User; error?: never } | { user?: never; error: NextResponse };

function clean(value: unknown, max: number, required = false): string | null {
  if (value == null || value === '') return required ? null : '';
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (required && !cleaned) return null;
  if (cleaned.length > max) return null;
  return cleaned;
}

function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function requireAdmin(req: NextRequest): Promise<Guard> {
  const user = await getSessionUser(req);
  if (!user) return { error: fail('unauthorized', 401) };
  if (user.role !== 'admin') return { error: fail('forbidden', 403) };
  return { user };
}

function allFeed(store: StoreData): FeedItem[] {
  const hidden = new Set(store.hiddenDefaults);
  return [
    ...store.localFeed.map((item) => ({ ...item, isLocal: true })),
    ...DEFAULT_FEED.filter((item) => !hidden.has(item.id)).map((item) => ({ ...item, isLocal: false })),
  ].sort((a, b) => (b.ts || 0) - (a.ts || 0));
}

function storageFail(error: StorageError) {
  return error.reason === 'config' ? fail('storage', 503) : fail('storagefail', 502);
}

function idFrom(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= 80 ? value : null;
}

export async function GET(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;

  try {
    const store = await readStore();
    return json({
      feed: allFeed(store),
      accounts: store.accounts,
      registrations: store.registrations,
      storage: storageMode(),
    });
  } catch (error) {
    if (error instanceof StorageError) return storageFail(error);
    return fail('generic', 500);
  }
}

export async function POST(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const body = await readJson(req);
  if (!body) return fail('invalid', 400);
  const action = body.action;

  try {
    const store = await readStore();

    if (action === 'feed.add') {
      const kind = body.kind as Kind;
      const status = body.status as FeedStatus;
      const title = clean(body.title, 120, true);
      const titleEn = clean(body.titleEn, 120);
      const desc = clean(body.desc, 500);
      const descEn = clean(body.descEn, 500);
      if (!KINDS.includes(kind) || !STATUSES.includes(status) || !title || titleEn === null || desc === null || descEn === null) {
        return fail('invalid', 400);
      }
      if (store.localFeed.length >= 200) return fail('rate', 429);
      store.localFeed.push({
        id: crypto.randomUUID(),
        ts: Date.now(),
        kind,
        status,
        title,
        titleEn,
        desc,
        descEn,
        isLocal: true,
      });
      await writeStore(store);
      return json({ ok: true }, 201);
    }

    if (action === 'feed.restore') {
      store.hiddenDefaults = [];
      await writeStore(store);
      return json({ ok: true });
    }

    if (action === 'accounts.add') {
      const name = clean(body.name, 80, true);
      const email = clean(body.email, 254, true);
      const role = body.role as Role;
      if (!name || !email || !isEmail(email) || (role !== 'user' && role !== 'admin')) {
        return fail('invalid', 400);
      }
      const normalizedEmail = email.toLowerCase();
      if (store.accounts.some((item) => item.email.toLowerCase() === normalizedEmail)) {
        return fail('exists', 409);
      }
      if (store.accounts.length >= 500) return fail('rate', 429);
      store.accounts.push({
        id: crypto.randomUUID(),
        name,
        email: normalizedEmail,
        role,
        ts: Date.now(),
      });
      await writeStore(store);
      return json({ ok: true }, 201);
    }

    if (action === 'registrations.resolve') {
      const id = idFrom(body.id);
      const decision = body.decision;
      if (!id || (decision !== 'approve' && decision !== 'dismiss')) return fail('invalid', 400);
      const registration = store.registrations.find((item) => item.id === id);
      if (!registration) return fail('notfound', 404);
      if (decision === 'approve') {
        const exists = store.accounts.some(
          (item) => item.email.toLowerCase() === registration.email.toLowerCase(),
        );
        if (exists) return fail('exists', 409);
        store.accounts.push({
          id: crypto.randomUUID(),
          name: registration.name,
          email: registration.email.toLowerCase(),
          role: 'user',
          ts: Date.now(),
        });
      }
      store.registrations = store.registrations.filter((item) => item.id !== id);
      await writeStore(store);
      return json({ ok: true });
    }

    return fail('invalid', 400);
  } catch (error) {
    if (error instanceof StorageError) return storageFail(error);
    return fail('generic', 500);
  }
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const body = await readJson(req);
  if (!body) return fail('invalid', 400);

  try {
    const store = await readStore();

    if (body.action === 'feed.status') {
      const id = idFrom(body.id);
      const status = body.status as FeedStatus;
      if (!id || !STATUSES.includes(status)) return fail('invalid', 400);
      const item = store.localFeed.find((entry) => entry.id === id);
      if (!item) return fail('notfound', 404);
      item.status = status;
      await writeStore(store);
      return json({ ok: true });
    }

    if (body.action === 'accounts.role') {
      const id = idFrom(body.id);
      const role = body.role as Role;
      if (!id || (role !== 'user' && role !== 'admin')) return fail('invalid', 400);
      const account = store.accounts.find((entry: Account) => entry.id === id);
      if (!account) return fail('notfound', 404);
      if (account.email.toLowerCase() === guard.user.email.toLowerCase()) return fail('self', 403);
      account.role = role;
      await writeStore(store);
      return json({ ok: true });
    }

    return fail('invalid', 400);
  } catch (error) {
    if (error instanceof StorageError) return storageFail(error);
    return fail('generic', 500);
  }
}

export async function DELETE(req: NextRequest) {
  const guard = await requireAdmin(req);
  if (guard.error) return guard.error;
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const resource = req.nextUrl.searchParams.get('resource');
  const id = idFrom(req.nextUrl.searchParams.get('id'));
  if (!id || (resource !== 'feed' && resource !== 'account')) return fail('invalid', 400);

  try {
    const store = await readStore();

    if (resource === 'feed') {
      const local = store.localFeed.some((item) => item.id === id);
      if (local) {
        store.localFeed = store.localFeed.filter((item) => item.id !== id);
      } else if (DEFAULT_FEED.some((item) => item.id === id)) {
        if (!store.hiddenDefaults.includes(id)) store.hiddenDefaults.push(id);
      } else {
        return fail('notfound', 404);
      }
      await writeStore(store);
      return json({ ok: true });
    }

    const account = store.accounts.find((item) => item.id === id);
    if (!account) return fail('notfound', 404);
    if (account.email.toLowerCase() === guard.user.email.toLowerCase()) return fail('self', 403);
    store.accounts = store.accounts.filter((item) => item.id !== id);
    await writeStore(store);
    return json({ ok: true });
  } catch (error) {
    if (error instanceof StorageError) return storageFail(error);
    return fail('generic', 500);
  }
}
