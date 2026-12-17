import { promises as fs } from 'fs';
import path from 'path';
import type { Account, StoreData, StorageMode } from '../types';

export type StorageErrorReason = 'config' | 'failed';

export class StorageError extends Error {
  reason: StorageErrorReason;

  constructor(reason: StorageErrorReason = 'failed') {
    super('storage');
    this.name = 'StorageError';
    this.reason = reason;
  }
}

const EMPTY: StoreData = {
  localFeed: [],
  hiddenDefaults: [],
  accounts: [],
  registrations: [],
};

// Original accounts from the static site, kept as role mappings (no passwords).
const DEFAULT_ACCOUNTS: Account[] = [
  { id: 'default-admin', name: 'Admin', email: 'admin@i1b.cz', role: 'admin', ts: 0 },
  { id: 'default-test', name: 'Test', email: 'test@i1b.cz', role: 'user', ts: 0 },
  { id: 'default-mxcck', name: '.mxcck', email: 'nlmadmax@gmail.com', role: 'admin', ts: 0 },
];

function emptyStore(): StoreData {
  return {
    ...EMPTY,
    accounts: DEFAULT_ACCOUNTS.map((account) => ({ ...account })),
  };
}

const DATA_KEY = 'i1g:data:v1';

function redisConfig(): { url: string; token: string } | null {
  const url = (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').replace(/\/$/, '');
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
  if (!url || !token) return null;
  return { url, token };
}

export function storageMode(): StorageMode {
  if (redisConfig()) return 'redis';
  if (!process.env.VERCEL) return 'file';
  return 'unavailable';
}

async function redisCommand<T>(command: unknown[]): Promise<T> {
  const config = redisConfig();
  if (!config) throw new StorageError('config');

  // Retry once on network errors or timeouts, staying inside the function time limit.
  const deadline = Date.now() + 9000;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining < 500) break;

    let response: Response;
    try {
      response = await fetch(config.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
        cache: 'no-store',
        signal: AbortSignal.timeout(remaining),
      });
    } catch {
      continue;
    }

    if (!response.ok) {
      if (response.status >= 500) continue;
      throw new StorageError('failed');
    }

    let payload: { result?: unknown; error?: string };
    try {
      payload = await response.json();
    } catch {
      throw new StorageError('failed');
    }
    if (payload.error) throw new StorageError('failed');
    return payload.result as T;
  }

  throw new StorageError('failed');
}

function normalize(raw: unknown): StoreData {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      throw new StorageError('failed');
    }
  }
  if (!value || typeof value !== 'object') return emptyStore();
  const data = value as Partial<StoreData>;
  return {
    localFeed: Array.isArray(data.localFeed) ? data.localFeed : [],
    hiddenDefaults: Array.isArray(data.hiddenDefaults) ? data.hiddenDefaults : [],
    accounts: Array.isArray(data.accounts) ? data.accounts : [],
    registrations: Array.isArray(data.registrations) ? data.registrations : [],
  };
}

function dataFile(): string {
  return path.join(process.cwd(), '.data', 'store.json');
}

export async function readStore(): Promise<StoreData> {
  const mode = storageMode();
  if (mode === 'redis') {
    const result = await redisCommand<unknown>(['GET', DATA_KEY]);
    return result == null ? emptyStore() : normalize(result);
  }
  if (mode === 'unavailable') return emptyStore();

  try {
    const contents = await fs.readFile(dataFile(), 'utf8');
    return normalize(contents);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return emptyStore();
    throw new StorageError('failed');
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  const mode = storageMode();
  if (mode === 'redis') {
    await redisCommand(['SET', DATA_KEY, JSON.stringify(data)]);
    return;
  }
  if (mode === 'unavailable') throw new StorageError('config');

  const file = dataFile();
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = file + '.' + process.pid + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temporary, file);
  } catch {
    throw new StorageError('failed');
  }
}

const memoryLimits = new Map<string, { count: number; reset: number }>();

export async function rateLimit(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const key = `i1g:rl:${bucket}`;
  if (redisConfig()) {
    try {
      const count = await redisCommand<number>(['INCR', key]);
      if (count === 1) await redisCommand(['EXPIRE', key, windowSeconds]);
      return count <= limit;
    } catch {
      // Fall through to the in-process limiter.
    }
  }

  const now = Date.now();
  const current = memoryLimits.get(key);
  if (!current || current.reset <= now) {
    memoryLimits.set(key, { count: 1, reset: now + windowSeconds * 1000 });
    return true;
  }
  current.count += 1;
  if (memoryLimits.size > 10_000) memoryLimits.clear();
  return current.count <= limit;
}
