import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { describeError, type ApiRequest } from './api';
import { clearQueryCache } from './query';

/** 退出登录、切换账号时清空，避免串号。 */
export function clearResourceCache() {
  clearQueryCache();
}

function basePath(path: string | null | undefined) {
  return (path ?? '').split('?')[0];
}

/** 同一个资源（path 的查询串不同、scope 相同）换页时，上一份数据仍然算数。 */
function sameResource(
  previousPath: string | null | undefined,
  previousScope: string | null | undefined,
  nextPath: string | null,
  nextScope: string | null,
) {
  return previousScope === nextScope && basePath(previousPath) === basePath(nextPath);
}

export function useResource<T>(fetch: ApiRequest, path: string | null, scope: string | null = null) {
  const client = useQueryClient();
  const queryKey = useMemo(() => ['resource', path, scope] as const, [path, scope]);
  const query = useQuery<T>({
    queryKey,
    queryFn: ({ signal }) => {
      if (path === null) return Promise.reject(new Error('资源路径为空'));
      return fetch<T>(path, { signal });
    },
    enabled: path !== null,
    placeholderData: (previousData, previousQuery) => {
      if (previousData === undefined || !previousQuery) return undefined;
      const [, previousPath, previousScope] = previousQuery.queryKey as [string, string | null, string | null];
      return sameResource(previousPath, previousScope, path, scope) ? previousData : undefined;
    },
  });
  // useQuery 的 refetch 函数在同一个 observer 生命周期内保持稳定；
  // 保留 useCallback 让调用方可以放心把它放进依赖数组。
  const { refetch } = query;
  const reload = useCallback(() => {
    void refetch();
  }, [refetch]);
  const update = useCallback((data: T) => {
    if (path === null) return;
    client.setQueryData(queryKey, data);
  }, [client, path, queryKey]);
  return {
    data: query.data,
    stale: query.isPlaceholderData,
    error: query.error ? describeError(query.error) : undefined,
    loading: path !== null && query.isPending,
    reload,
    update,
  };
}
