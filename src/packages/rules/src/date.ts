const DAY_MS = 86_400_000;

/** 把 YYYY-MM-DD 转成 UTC 天数，避免时区影响。 */
export function toDayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** a 减 b 的天数。 */
export function diffDays(a: string, b: string): number {
  return toDayNumber(a) - toDayNumber(b);
}

export function addDays(date: string, days: number): string {
  return new Date((toDayNumber(date) + days) * DAY_MS).toISOString().slice(0, 10);
}
