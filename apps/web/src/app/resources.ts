import { useCallback, useEffect, useState } from 'react';
import { describeError, type ApiRequest } from './api';

type State<T> = { key: string; data?: T; error?: string };

/** 同一个资源（path 的查询串之前相同、scope 相同）换页或重载时，上一份数据仍然算数。 */
function sameResource(previousKey: string, nextKey: string) {
  try {
    const [previousPath, previousScope] = JSON.parse(previousKey) as [string | null, string | null];
    const [nextPath, nextScope] = JSON.parse(nextKey) as [string | null, string | null];
    return previousScope === nextScope && (previousPath ?? '').split('?')[0] === (nextPath ?? '').split('?')[0];
  } catch {
    return false;
  }
}

export function useResource<T>(fetch: ApiRequest, path: string | null, scope: string | null = null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<State<T>>();
  const key = JSON.stringify([path, scope, revision]);
  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    void fetch<T>(path, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setState({ key, data }); },
      (error: unknown) => { if (!controller.signal.aborted) setState({ key, error: describeError(error) }); },
    );
    return () => controller.abort();
  }, [fetch, path, key]);

  const current = state?.key === key ? state : undefined;
  // 之前 path 一变 data 就变 undefined，列表连同分页条一起消失，鼠标下的「下一页」凭空不见；
  // 现在换页期间保留旧数据，只用 stale 标记。
  const stale = !current && state?.key !== undefined && state.data !== undefined && sameResource(state.key, key) ? state.data : undefined;
  return { data: current?.data ?? stale, stale: stale !== undefined, error: current?.error, loading: path !== null && !current, reload };
}
