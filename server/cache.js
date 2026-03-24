// Simple in-memory TTL cache
// Shape: { data: any, fetchedAt: number, error: string|null, stale: boolean }

const store = new Map();

export function set(key, data, error = null) {
  store.set(key, { data, error, fetchedAt: Date.now(), stale: false });
}

export function get(key) {
  return store.get(key) ?? { data: null, error: 'Not yet loaded', fetchedAt: null, stale: true };
}

export function markStale(key) {
  const entry = store.get(key);
  if (entry) store.set(key, { ...entry, stale: true });
}

export function getAll() {
  const result = {};
  for (const [key, value] of store.entries()) {
    result[key] = {
      fetchedAt: value.fetchedAt,
      error: value.error,
      stale: value.stale
    };
  }
  return result;
}
