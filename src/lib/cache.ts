// Multi-tier micro-cache: L1 In-Memory Map + L2 Versioned IndexedDB fallback for mobile resilience
const CACHE_VERSION = 'hostelos-cache-v1';
const DB_NAME = 'hostelos_local_cache';
const STORE_NAME = 'entries';

interface CacheEnvelope<T> {
  value: T;
  expiresAt: number;
  version: string;
}

class MemoryCache {
  private store = new Map<string, CacheEnvelope<unknown>>();
  private maxEntries = 200;

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.version !== CACHE_VERSION || Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs = 60_000): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) this.store.delete(oldestKey);
    }
    this.store.set(key, {
      value,
      expiresAt: Date.now() + ttlMs,
      version: CACHE_VERSION,
    });
  }

  invalidate(prefix?: string): void {
    if (!prefix) {
      this.store.clear();
      return;
    }
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
  }
}

export const memoryCache = new MemoryCache();

function openCacheDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function readPersistentCache<T>(key: string): Promise<T | null> {
  const memHit = memoryCache.get<T>(key);
  if (memHit !== null) return memHit;

  const db = await openCacheDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const envelope = req.result as CacheEnvelope<T> | undefined;
        if (!envelope || envelope.version !== CACHE_VERSION || Date.now() > envelope.expiresAt) {
          resolve(null);
          return;
        }
        memoryCache.set(key, envelope.value, envelope.expiresAt - Date.now());
        resolve(envelope.value);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writePersistentCache<T>(key: string, value: T, ttlMs = 5 * 60_000): Promise<void> {
  memoryCache.set(key, value, ttlMs);
  const db = await openCacheDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(
        { value, expiresAt: Date.now() + ttlMs, version: CACHE_VERSION } satisfies CacheEnvelope<T>,
        key
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearPersistentCache(): Promise<void> {
  memoryCache.invalidate();
  const db = await openCacheDB();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
