import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, FileText, X } from 'lucide-react';
import { useRef, type ReactElement } from 'react';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { materialsPath, wikiSearch, type MaterialPage } from './materials';
import './course-material-browser.css';

export function CourseMaterialBrowser({ id, name, manual = false, trigger, backLabel, open, onOpenChange }: {
  id?: string;
  name: string;
  manual?: boolean;
  trigger: ReactElement;
  backLabel: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const title = useRef<HTMLHeadingElement>(null);
  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetTrigger asChild>{trigger}</SheetTrigger>
    <SheetContent showCloseButton={false} aria-describedby={undefined} className="course-material-browser gap-0 overflow-hidden lg:max-w-[32rem]"
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        title.current?.focus({ preventScroll: true });
      }}>
      <SheetHeader className="course-material-header shrink-0 flex-row items-center gap-2 border-b border-line/60 px-4 py-3 lg:pr-14">
        <SheetClose asChild>
          <Button type="button" variant="ghost" size="icon-lg" aria-label={backLabel} className="-ml-2 text-brand-deep lg:hidden">
            <ArrowLeft aria-hidden className="size-5" />
          </Button>
        </SheetClose>
        <SheetClose asChild>
          <Button type="button" variant="ghost" size="icon" aria-label="关闭课程资料" className="absolute top-2 right-2 hidden lg:inline-flex">
            <X aria-hidden />
          </Button>
        </SheetClose>
        <SheetTitle ref={title} tabIndex={-1} className="min-w-0 text-lg leading-snug font-semibold outline-none">{name}</SheetTitle>
      </SheetHeader>
      {id ? <CourseMaterialResults id={id} manual={manual} />
        : <p className="flex-1 px-4 py-5 text-ink-2">可以按课程名在 1037wiki 搜索资料。</p>}
      <div className="course-material-footer shrink-0 border-t border-line/60 px-4 py-3">
        <Button asChild size="lg" variant="ghost" className="w-full bg-brand-soft text-brand-deep hover:bg-brand-soft/70">
          <a href={wikiSearch(name)} target="_blank" rel="noreferrer">在 1037wiki 搜索 <ArrowUpRight aria-hidden /></a>
        </Button>
      </div>
    </SheetContent>
  </Sheet>;
}

function CourseMaterialResults({ id, manual }: { id: string; manual: boolean }) {
  const { api, account } = useApp();
  const results = useInfiniteQuery({
    queryKey: ['course-materials', materialsPath(id, manual, 1), account?.id],
    queryFn: ({ pageParam, signal }) => api<MaterialPage>(materialsPath(id, manual, pageParam), { signal }),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, page) => last.hasMore ? page + 1 : undefined,
  });
  const pages = results.data?.pages ?? [];
  const items = [...new Map(pages.flatMap(page => page.items.map(item => [item.id, item] as const))).values()];

  return <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4">
    {results.isPending ? <p className="py-5 text-ink-2" role="status">正在读取课程资料…</p> : null}
    {results.isError && !results.data ? <div className="space-y-3 py-5">
      <p role="alert">{describeError(results.error)}</p>
      <Button type="button" size="lg" variant="outline" disabled={results.isFetching} onClick={() => void results.refetch()}>重试</Button>
    </div> : null}
    {results.data && !items.length ? <p className="py-5 text-ink-2">暂无匹配资料</p> : null}
    {items.length ? <ul className="divide-y divide-line/60" aria-label="课程资料">
      {items.map(item => <li key={item.id}>
        <a className="course-material-row control-focus flex min-h-14 items-center gap-3 py-3 hover:text-brand-deep" href={item.url} target="_blank" rel="noreferrer">
          <FileText aria-hidden className="course-material-icon" />
          <span className="min-w-0 flex-1 wrap-anywhere text-[15px] leading-snug font-medium">{item.title}</span>
          <ArrowUpRight aria-hidden className="size-4 shrink-0 text-ink-2" />
        </a>
      </li>)}
    </ul> : null}
    {results.hasNextPage || pages.length > 1 ? <div className="space-y-2 border-t border-line/60 py-3">
      {results.isFetchNextPageError ? <p role="alert" className="text-ink-2">更多资料加载失败</p> : null}
      <Button type="button" variant="ghost" size="lg" className="w-full aria-disabled:opacity-60"
        aria-disabled={results.isFetching || !results.hasNextPage}
        onClick={() => { if (results.hasNextPage && !results.isFetching) void results.fetchNextPage(); }}>
        <span aria-live="polite">{results.isFetchingNextPage ? '正在加载…' : results.isFetchNextPageError ? '重试加载更多' :
          results.hasNextPage ? '加载更多资料' : '已显示全部资料'}</span>
      </Button>
    </div> : null}
  </div>;
}
