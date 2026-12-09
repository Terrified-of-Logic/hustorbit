import { useCallback, useEffect, useState } from 'react';
import { describeError, type ApiRequest } from './api';

export function useResource<T>(fetch: ApiRequest, path: string | null, scope: string | null = null) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{ key: string; data?: T; error?: string }>();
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
  return { data: current?.data, error: current?.error, loading: path !== null && !current, reload };
}
