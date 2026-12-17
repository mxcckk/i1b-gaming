import { promises as fs } from 'fs';
import path from 'path';
import type { StoreData, StorageMode } from '../types';

export class StorageError extends Error {
  constructor() {
    super('storage');
    this.name = 'StorageError';
  }
}

const EMPTY: StoreData = {
  localFeed: [],
  hiddenDefaults: [],
  accounts: [],
  registrations: [],
};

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
  if (!config) throw new StorageError();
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
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new StorageError();
  }
  if (!response.ok) throw new StorageError();
  let payload: { result?: unknown; error?: string };
  try {
    payload = await response.json();
  } catch {
    throw new StorageError();
  }
  if (payload.error) throw new StorageError();
  return payload.result as T;
}

function normalize(raw: unknown): StoreData {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      throw new StorageError();
    }
  }
  if (!value || typeof value !== 'object') return { ...EMPTY };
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
    return result == null ? { ...EMPTY } : normalize(result);
  }
  if (mode === 'unavailable') return { ...EMPTY };

  try {
    const contents = await fs.readFile(dataFile(), 'utf8');
    return normalize(contents);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { ...EMPTY };
    throw new StorageError();
  }
}

export async function writeStore(data: StoreData): Promise<void> {
  const mode = storageMode();
  if (mode === 'redis') {
    await redisCommand(['SET', DATA_KEY, JSON.stringify(data)]);
    return;
  }
  if (mode === 'unavailable') throw new StorageError();

  const file = dataFile();
  try {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temporary = file + '.' + process.pid + '.tmp';
    await fs.writeFile(temporary, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    await fs.rename(temporary, file);
  } catch {
    throw new StorageError();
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
