type CacheEntry = { ts: number; data: unknown };

const store = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<unknown>>();

/**
 * In-memory client cache shared across client-side navigations. Prevents
 * every page in the marketplace from re-fetching the same public data and
 * flashing loading skeletons on each navigation.
 */
export async function fetchJsonCached<T>(url: string, ttlMs = 30000): Promise<T> {
  const cached = store.get(url);
  if (cached && Date.now() - cached.ts < ttlMs) {
    return cached.data as T;
  }
  const pending = inflight.get(url);
  if (pending) return pending as Promise<T>;

  const request = fetch(url)
    .then(async (res) => {
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data = (await res.json()) as T;
      store.set(url, { ts: Date.now(), data });
      return data;
    })
    .finally(() => {
      inflight.delete(url);
    });

  inflight.set(url, request);
  return request;
}

/** Never throws — returns the fallback on failure (e.g. 401 for guests). */
export async function fetchJsonCachedOptional<T>(
  url: string,
  fallback: T,
  ttlMs = 30000,
): Promise<T> {
  try {
    return await fetchJsonCached<T>(url, ttlMs);
  } catch {
    return fallback;
  }
}

export function invalidateClientCache(prefix?: string) {
  if (!prefix) {
    store.clear();
    return;
  }
  for (const key of [...store.keys()]) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}
