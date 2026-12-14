import type { ReactNode } from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { Link } from 'react-router';
import { Button } from '@/components/ui/button';

const CHUNK_LOAD_ERROR = /(?:Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Loading chunk [\w-]+ failed)/i;

export function isChunkLoadError(error: unknown) {
  return error instanceof Error && CHUNK_LOAD_ERROR.test(error.message);
}

function retry(error: unknown, resetErrorBoundary: () => void) {
  // 发版或开发服务器重启后，旧页面引用的懒加载 chunk 可能已经不存在；重新加载页面才能拿到新入口。
  if (isChunkLoadError(error)) {
    window.location.reload();
    return;
  }
  resetErrorBoundary();
}

function ErrorActions({ onRetry, children }: { onRetry: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button type="button" onClick={onRetry}>重试</Button>
      {children}
    </div>
  );
}

/** 根级兜底：此时 Router 可能不可用，不依赖路由组件。 */
export function RootErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <main role="alert" className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 py-24 text-center">
      <p className="h2">页面暂时无法显示</p>
      <p className="text-sm text-ink-2">可以重试，或回到首页</p>
      <ErrorActions onRetry={() => retry(error, resetErrorBoundary)}>
        <Button type="button" variant="outline" onClick={() => window.location.assign(import.meta.env.BASE_URL || '/')}>
          回到首页
        </Button>
      </ErrorActions>
    </main>
  );
}

/** 工作区兜底：外壳保留，只替换内容区。 */
export function RouteErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <section role="alert" className="mx-auto flex min-h-[50vh] max-w-md flex-col justify-center gap-4 px-6 py-16 text-center">
      <p className="h2">页面暂时无法显示</p>
      <p className="text-sm text-ink-2">可以重试，或回到首页</p>
      <ErrorActions onRetry={() => retry(error, resetErrorBoundary)}>
        <Button asChild variant="outline">
          <Link to="/app/home">回到首页</Link>
        </Button>
      </ErrorActions>
    </section>
  );
}
