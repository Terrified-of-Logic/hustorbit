const PREFIX = 'hustorbit.';

/** 概念版：账号、画像、计划都存在浏览器本地，后端起来后换成接口。 */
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
    // 存不下就不存，不影响演示。
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    // 同上。
  }
}

/** AI Key 只放 sessionStorage，关掉标签页就失效。 */
export function readSession<T>(key: string, fallback: T): T {
  try {
    const raw = window.sessionStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeSession(key: string, value: unknown): void {
  try {
    window.sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // 同上。
  }
}

export function removeSession(key: string): void {
  try {
    window.sessionStorage.removeItem(PREFIX + key);
  } catch {
    // 同上。
  }
}
