import { QueryClient } from '@tanstack/react-query';

/**
 * 所有服务端状态共用一个 QueryClient。
 * 关闭窗口聚焦/重连自动重取，保持与现有“只由操作触发或 TTL 触发”的行为一致。
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 30 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

/** 退出、切换账号时取消进行中的请求并清空缓存，避免串号。 */
export function clearQueryCache() {
  void queryClient.cancelQueries();
  queryClient.clear();
}

/**
 * 按接口路径前缀让查询失效。useResource 的 key 为 ['resource', path, scope]，
 * 这里只比较去掉查询串后的 path，覆盖 /courses?termId=... 和 /courses/manual 等。
 */
export function invalidateResources(...prefixes: string[]) {
  return queryClient.invalidateQueries({
    predicate: (query) => {
      const path = query.queryKey[1];
      if (typeof path !== 'string') return false;
      const base = path.split('?')[0];
      return prefixes.some((prefix) => base === prefix || base.startsWith(`${prefix}/`));
    },
  });
}

/** 画像候选由 CandidatesProvider 单独轮询，刷新入口放在这里供工作区操作复用。 */
export function invalidateProfileCandidates() {
  return queryClient.invalidateQueries({ queryKey: ['profile-candidates'] });
}
