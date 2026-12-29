let countsCache = null;
let countsExpiresAt = 0;
const COUNTS_TTL_MS = 5 * 60 * 1000; // 5 min (invalidated immediately on writes)

// Bounded in-memory TTL caches for hot directory queries & filter counts
const MAX_QUERY_ENTRIES = 250;
const MAX_COUNT_ENTRIES = 150;
const QUERY_TTL_MS = 45 * 1000; // 45s
const FILTER_COUNT_TTL_MS = 5 * 60 * 1000; // 5 min

const queryCache = new Map();
const countCache = new Map();

function lruGet(map, key) {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    map.delete(key);
    return null;
  }
  // Refresh LRU order
  map.delete(key);
  map.set(key, entry);
  return entry.value;
}

function lruSet(map, key, value, ttlMs, maxEntries) {
  if (map.has(key)) map.delete(key);
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
  while (map.size > maxEntries) {
    const oldestKey = map.keys().next().value;
    map.delete(oldestKey);
  }
}

export function getCachedCounts() {
  if (countsCache && Date.now() < countsExpiresAt) return countsCache;
  return null;
}

export function setCachedCounts(data) {
  countsCache = data;
  countsExpiresAt = Date.now() + COUNTS_TTL_MS;
}

export function getCachedQuery(key) {
  return lruGet(queryCache, key);
}

export function setCachedQuery(key, value, ttlMs = QUERY_TTL_MS) {
  lruSet(queryCache, key, value, ttlMs, MAX_QUERY_ENTRIES);
}

export function getCachedFilterCount(key) {
  return lruGet(countCache, key);
}

export function setCachedFilterCount(key, value, ttlMs = FILTER_COUNT_TTL_MS) {
  lruSet(countCache, key, value, ttlMs, MAX_COUNT_ENTRIES);
}

export function invalidateCountsCache() {
  countsCache = null;
  countsExpiresAt = 0;
  queryCache.clear();
  countCache.clear();
}

export function toCSV(rows, columns) {
  const escape = (val) => {
    const str = String(val ?? "").replace(/"/g, '""');
    return `"${str}"`;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(row[c.key])).join(","));
  return [header, ...body].join("\n");
}
