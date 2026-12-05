/** A duration for people: "450 ms" below a second, "1.2 s" above. */
export function formatMs(ms: number): string {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}
