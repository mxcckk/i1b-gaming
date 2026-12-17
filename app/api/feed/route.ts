import { NextRequest } from 'next/server';
import { DEFAULT_FEED } from '@/lib/feed';
import { getSessionUser } from '@/lib/server/auth';
import { fail, json } from '@/lib/server/http';
import { readStore } from '@/lib/server/store';
import type { FeedItem } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return fail('unauthorized', 401);

  let feed: FeedItem[] = DEFAULT_FEED;
  try {
    const store = await readStore();
    const hidden = new Set(store.hiddenDefaults);
    feed = [
      ...store.localFeed.map((item) => ({ ...item, isLocal: true })),
      ...DEFAULT_FEED.filter((item) => !hidden.has(item.id)),
    ].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  } catch {
    // Defaults remain available if server storage is temporarily unavailable.
  }

  return json({ feed });
}
