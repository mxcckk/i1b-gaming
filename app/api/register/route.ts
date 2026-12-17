import crypto from 'crypto';
import { NextRequest } from 'next/server';
import { clientIp, fail, isSameOrigin, json, readJson } from '@/lib/server/http';
import { rateLimit, readStore, StorageError, writeStore } from '@/lib/server/store';

export const dynamic = 'force-dynamic';

function clean(value: unknown, max: number, required = true): string | null {
  if (value == null && !required) return '';
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
  if (required && !cleaned) return null;
  if (cleaned.length > max) return null;
  return cleaned;
}

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req)) return fail('forbidden', 403);

  const ipHash = crypto.createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 32);
  if (!(await rateLimit('register:' + ipHash, 5, 600))) return fail('rate', 429);

  const body = await readJson(req);
  if (!body) return fail('invalid', 400);

  const name = clean(body.name, 80);
  const email = clean(body.email, 254);
  const nick = clean(body.nick, 40);
  const note = clean(body.note, 1000, false);
  if (!name || !email || !nick || note === null) return fail('invalid', 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('invalid', 400);

  try {
    const store = await readStore();
    const normalizedEmail = email.toLowerCase();
    if (
      store.accounts.some((item) => item.email.toLowerCase() === normalizedEmail) ||
      store.registrations.some((item) => item.email.toLowerCase() === normalizedEmail)
    ) {
      return fail('exists', 409);
    }
    if (store.registrations.length >= 500) return fail('rate', 429);

    store.registrations.push({
      id: crypto.randomUUID(),
      name,
      email: normalizedEmail,
      nick,
      note,
      ts: Date.now(),
    });
    await writeStore(store);
    return json({ ok: true }, 201);
  } catch (error) {
    if (error instanceof StorageError) {
      return error.reason === 'config' ? fail('storage', 503) : fail('storagefail', 502);
    }
    return fail('generic', 500);
  }
}
