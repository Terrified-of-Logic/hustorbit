const PREFIX = 'hustorbit.';

/** 浏览器保存的界面与旧版数据。 */
export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 浏览器存储不可用时，当前操作仍可继续。
  }
}

export function removeJson(key: string): void {
  try { window.localStorage.removeItem(PREFIX + key); }
  catch { /* Browser storage may be disabled. */ }
}
