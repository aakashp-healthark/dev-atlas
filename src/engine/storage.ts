/**
 * Safe localStorage access. Storage can be missing, full or blocked (private windows,
 * strict privacy settings), so every read and write is wrapped and the app keeps
 * working in memory when it fails.
 */

export function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: state stays in memory for this session.
  }
}
