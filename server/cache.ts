interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  staleUntil: number;
}

class TtlCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();

  get<T>(key: string): { hit: boolean; stale: boolean; value?: T } {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;
    if (!entry) {
      return { hit: false, stale: false };
    }
    const now = Date.now();
    if (now <= entry.expiresAt) {
      return { hit: true, stale: false, value: entry.value };
    }
    if (now <= entry.staleUntil) {
      return { hit: true, stale: true, value: entry.value };
    }
    this.store.delete(key);
    return { hit: false, stale: false };
  }

  set<T>(key: string, value: T, ttlMs = 60_000, staleMs = 180_000): void {
    const now = Date.now();
    this.store.set(key, {
      value,
      expiresAt: now + ttlMs,
      staleUntil: now + ttlMs + staleMs,
    });
  }

  async getOrFetch<T>(
    key: string,
    fetcher: () => Promise<T>,
    ttlMs = 60_000,
    staleMs = 180_000
  ): Promise<T> {
    const cached = this.get<T>(key);
    if (cached.hit && !cached.stale && cached.value !== undefined) {
      return cached.value;
    }

    if (cached.hit && cached.stale && cached.value !== undefined) {
      if (!this.inflight.has(key)) {
        const refresh = fetcher()
          .then((fresh) => {
            this.set(key, fresh, ttlMs, staleMs);
            return fresh;
          })
          .catch(() => cached.value as T)
          .finally(() => {
            this.inflight.delete(key);
          });
        this.inflight.set(key, refresh);
      }
      return cached.value;
    }

    const existing = this.inflight.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    const promise = fetcher()
      .then((fresh) => {
        this.set(key, fresh, ttlMs, staleMs);
        return fresh;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidatePrefix(prefix: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        count++;
      }
    }
    return count;
  }

  clearAll(): void {
    this.store.clear();
  }
}

export const wcCache = new TtlCache();
