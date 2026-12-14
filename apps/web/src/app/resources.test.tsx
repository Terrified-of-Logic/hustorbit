import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiRequest } from './api';
import { useResource } from './resources';

function makeClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: 60_000, gcTime: 300_000 },
    },
  });
}

let testClient = makeClient();

function TestWrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={testClient}>{children}</QueryClientProvider>;
}

describe('useResource', () => {
  beforeEach(() => {
    testClient = makeClient();
  });

  it('同资源并发挂载只请求一次并共享数据', async () => {
    let resolveFetch: ((value: { value: number }) => void) | undefined;
    const fetch = vi.fn(() => new Promise<{ value: number }>((resolve) => {
      resolveFetch = resolve;
    })) as unknown as ApiRequest;
    const first = renderHook(() => useResource<{ value: number }>(fetch, '/same', 'acc'), { wrapper: TestWrapper });
    const second = renderHook(() => useResource<{ value: number }>(fetch, '/same', 'acc'), { wrapper: TestWrapper });

    expect(fetch).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFetch?.({ value: 1 });
    });
    await waitFor(() => expect(first.result.current.data).toEqual({ value: 1 }));
    expect(second.result.current.data).toEqual({ value: 1 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('同 scope 换查询串保留旧数据，scope 变化不保留', async () => {
    const fetch = vi.fn(async (path: string) => ({ path })) as unknown as ApiRequest;
    const { result, rerender } = renderHook(
      ({ path, scope }: { path: string; scope: string }) => useResource<{ path: string }>(fetch, path, scope),
      { wrapper: TestWrapper, initialProps: { path: '/items?page=1', scope: 'acc' } },
    );

    await waitFor(() => expect(result.current.data).toEqual({ path: '/items?page=1' }));
    rerender({ path: '/items?page=2', scope: 'acc' });
    expect(result.current.stale).toBe(true);
    expect(result.current.data).toEqual({ path: '/items?page=1' });
    await waitFor(() => expect(result.current.data).toEqual({ path: '/items?page=2' }));

    rerender({ path: '/elsewhere?page=2', scope: 'acc' });
    expect(result.current.stale).toBe(false);
    expect(result.current.data).toBeUndefined();
  });

  it('update 写入缓存并通知另一个消费者', async () => {
    const fetch = vi.fn(async () => ({ value: 1 })) as unknown as ApiRequest;
    const first = renderHook(() => useResource<{ value: number }>(fetch, '/same', 'acc'), { wrapper: TestWrapper });
    const second = renderHook(() => useResource<{ value: number }>(fetch, '/same', 'acc'), { wrapper: TestWrapper });

    await waitFor(() => expect(first.result.current.data).toEqual({ value: 1 }));
    await act(async () => {
      first.result.current.update({ value: 2 });
    });
    await waitFor(() => expect(first.result.current.data).toEqual({ value: 2 }));
    await waitFor(() => expect(second.result.current.data).toEqual({ value: 2 }));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
