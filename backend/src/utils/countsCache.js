let cache = null;
let expiresAt = 0;
const TTL_MS = 60 * 1000;

export function getCachedCounts() {
  if (cache && Date.now() < expiresAt) return cache;
  return null;
}

export function setCachedCounts(data) {
  cache = data;
  expiresAt = Date.now() + TTL_MS;
}

export function invalidateCountsCache() {
  cache = null;
  expiresAt = 0;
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
