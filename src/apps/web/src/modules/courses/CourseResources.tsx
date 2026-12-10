import { useEffect, useState } from 'react';
import { useApp } from '@/app/store';
import { useResource } from '@/app/resources';
import { describeError } from '@/app/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

interface Reply { id: string; author: string; content: string; replies?: Reply[] }
interface Review extends Reply { rating: string; replyCount?: number; reply_count?: number }
interface Evaluation { quality: number | null; reviewCount?: number; review_count?: number; reviews: Review[] }
interface Material { id: string; title: string; url: string; category?: string }
interface CreditCandidate { value: number; source: string; basis: string; ambiguity?: string }

export const CREDIT_SOURCES: Record<string, string> = {
  transcript: '成绩记录', curriculum: '培养方案', catalog: '课程库', user: '本人确认',
};

function Replies({ items }: { items: Reply[] }) {
  return <ul className="ml-3 space-y-2 border-l border-line pl-3 text-sm">{items.map((item) => <li key={item.id}>
    <p className="break-words"><span className="text-muted-foreground">{item.author || '匿名'}：</span>{item.content}</p>
    {item.replies?.length ? <Replies items={item.replies} /> : null}
  </li>)}</ul>;
}

function ReviewItem({ review }: { review: Review }) {
  const { api, account } = useApp();
  const [open, setOpen] = useState(false);
  const thread = useResource<{ replies: Reply[] }>(api, open ? `/bingyan/courses/reviews/${encodeURIComponent(review.id)}` : null, account?.id);
  const count = review.replyCount ?? review.reply_count ?? 0;
  return <li className="space-y-2 py-2">
    <p className="text-sm"><strong>{review.author || '匿名'}</strong> · {review.rating}</p>
    <p className="whitespace-pre-wrap break-words text-sm">{review.content}</p>
    {count > 0 ? <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? '收起回复' : `查看 ${count} 条回复`}</Button> : null}
    {thread.loading ? <p role="status">正在读取回复…</p> : null}
    {thread.error ? <p role="alert">{thread.error}</p> : null}
    {thread.data ? <Replies items={thread.data.replies ?? []} /> : null}
  </li>;
}

export function CourseEvaluation({ path }: { path: string }) {
  const { api, account } = useApp();
  const evaluation = useResource<Evaluation>(api, path, account?.id);
  if (evaluation.loading) return <p role="status">正在读取评价…</p>;
  if (evaluation.error) return <p role="alert">{evaluation.error} <Button size="sm" onClick={evaluation.reload}>重试</Button></p>;
  const result = evaluation.data;
  if (!result) return null;
  return <div className="space-y-2">
    <p className="text-sm text-muted-foreground">{result.reviewCount ?? result.review_count ?? 0} 条评价
      {result.quality != null ? ` · 质量 ${result.quality.toFixed(2)}（1–3，越低越好）` : ''}</p>
    <ul className="divide-y">{(result.reviews ?? []).map((review) => <ReviewItem key={review.id} review={review} />)}</ul>
  </div>;
}

/** 面板内容本身不带卡片：标题和关闭由 Sheet 提供，之前插在页面中段时结果出现在视口之外。 */
export function CourseResources({ id, mode, onCredits }: {
  id: string; mode: 'materials' | 'evaluation' | 'credits'; onCredits: () => void;
}) {
  const { api, account } = useApp();
  const path = `/courses/${encodeURIComponent(id)}`;
  const [page, setPage] = useState(1);
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const materials = useResource<{ items: Material[]; hasMore: boolean }>(api,
    mode === 'materials' ? `${path}/materials?page=${page}` : null, account?.id);
  const credits = useResource<{ candidates: CreditCandidate[] }>(api, mode === 'credits' ? `${path}/credits` : null, account?.id);

  async function confirm(number: number, source: string) {
    setBusy(true);
    setMessage('');
    try {
      await api(`${path}/credits/confirm`, { method: 'POST', body: { value: number, source } });
      onCredits();
      credits.reload();
      setMessage('已确认学分');
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }

  if (mode === 'evaluation') return <CourseEvaluation path={`${path}/evaluation`} />;

  if (mode === 'materials') {
    return <div className="space-y-3 text-sm">
      {materials.error ? <p role="alert">{materials.error} <Button size="sm" onClick={materials.reload}>重试</Button></p> : null}
      {materials.loading && !materials.data ? <p role="status">正在读取…</p> : null}
      {materials.data ? (materials.data.items.length ? <ul className="space-y-2">{materials.data.items.map((item) => <li key={item.id}>
        <a href={item.url} target="_blank" rel="noreferrer" className="underline">{item.title}</a>
        {item.category ? <span className="text-muted-foreground"> · {item.category}</span> : null}
      </li>)}</ul> : <p className="text-muted-foreground">暂无匹配资料</p>) : null}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page === 1 || materials.loading} onClick={() => setPage(page - 1)}>上一页</Button>
        <Button size="sm" variant="outline" disabled={!materials.data?.hasMore || materials.loading} onClick={() => setPage(page + 1)}>下一页</Button>
      </div>
    </div>;
  }

  return <div className="space-y-4 text-sm">
    {credits.error ? <p role="alert">{credits.error} <Button size="sm" onClick={credits.reload}>重试</Button></p> : null}
    {credits.loading && !credits.data ? <p role="status">正在读取…</p> : null}
    {credits.data?.candidates.length ? <ul className="space-y-2">{credits.data.candidates.map((item, index) => <li key={index} className="space-y-1 border border-line p-3">
      <p className="font-medium tabular">{item.value} 学分 · {CREDIT_SOURCES[item.source] ?? item.source}</p>
      <p className="text-muted-foreground">{item.basis}</p>
      {item.ambiguity ? <p className="text-warning-ink">待核实：{item.ambiguity}</p> : null}
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void confirm(item.value, item.source)}>采用这个学分</Button>
    </li>)}</ul> : credits.data ? <p className="text-muted-foreground">没有候选学分，可以自己填。</p> : null}
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void confirm(Number(value), 'user'); }}>
      <Label htmlFor="manual-credit" className="flex-col items-start">自填学分</Label>
      <div className="flex gap-2">
        <Input id="manual-credit" type="number" min={0.5} max={10} step="any" required value={value} onChange={(event) => setValue(event.target.value)} />
        <Button size="sm" disabled={busy}>确认</Button>
      </div>
    </form>
    <Button size="sm" variant="ghost" disabled={busy} onClick={async () => {
      setBusy(true); setMessage('');
      try {
        await api(`${path}/credits/confirm`, { method: 'DELETE' });
        credits.reload(); onCredits(); setMessage('已恢复自动学分');
      } catch (error) { setMessage(describeError(error)); }
      finally { setBusy(false); }
    }}>恢复自动学分</Button>
    {message ? <p role="status">{message}</p> : null}
  </div>;
}

interface CatalogCourse { name: string; teacher: string; review_count: number; credit?: number }

export function CourseSearch() {
  const { api, account } = useApp();
  const [query, setQuery] = useState('');
  const [composing, setComposing] = useState(false);
  const [search, setSearch] = useState({ keyword: '', page: 1 });
  const [selected, setSelected] = useState<CatalogCourse>();
  const keyword = query.trim();
  useEffect(() => {
    if (composing || !keyword || search.keyword === keyword) return;
    const timer = setTimeout(() => setSearch({ keyword, page: 1 }), 250);
    return () => clearTimeout(timer);
  }, [keyword, composing, search.keyword]);
  const active = Boolean(keyword && !composing && search.keyword === keyword);
  const result = useResource<{ items: CatalogCourse[]; has_more: boolean }>(api, active
    ? `/bingyan/courses/search?${new URLSearchParams({ keyword: search.keyword, page: String(search.page) })}` : null,
    JSON.stringify([account?.id, search.keyword]));
  return <div className="space-y-3">
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (!keyword || composing) return; setSelected(undefined); setSearch({ keyword, page: 1 }); }}>
      <Input aria-label="课程或教师" maxLength={50} required value={query}
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        onChange={(event) => {
          const value = event.target.value;
          setQuery(value);
          setSelected(undefined);
          if (!value.trim()) setSearch({ keyword: '', page: 1 });
        }} placeholder="课程名或教师" />
      <Button size="sm" disabled={!keyword || composing}>搜索</Button>
    </form>
    {keyword && !composing && (!active || (result.loading && !result.data)) ? <p role="status" className="text-sm">正在搜索…</p> : null}
    {active && result.error ? <p role="alert" className="text-sm">{result.error}</p> : null}
    {active && result.data ? <div className="space-y-2">
      {result.data.items.length ? <ul className="divide-y">{result.data.items.map((item) =>
        <li key={JSON.stringify([item.name, item.teacher])} className="flex items-center justify-between gap-2 py-2 text-sm">
          <span>{item.name} · {item.teacher} · {item.review_count} 条评价</span>
          <Button size="sm" variant="outline" onClick={() => setSelected(item)}>查看评价</Button>
        </li>)}</ul> : <p className="text-sm text-muted-foreground">没有匹配课程</p>}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={search.page === 1 || result.loading}
          onClick={() => { setSelected(undefined); setSearch({ ...search, page: search.page - 1 }); }}>上一页</Button>
        <Button size="sm" variant="outline" disabled={!result.data.has_more || result.loading}
          onClick={() => { setSelected(undefined); setSearch({ ...search, page: search.page + 1 }); }}>下一页</Button>
      </div>
    </div> : null}
    <Sheet open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(undefined); }}>
      <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-10">
          <SheetTitle>{selected ? `${selected.name} · ${selected.teacher}` : '课程评价'}</SheetTitle>
          <SheetDescription>课程评价</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {selected ? <CourseEvaluation key={JSON.stringify([selected.name, selected.teacher])}
            path={`/bingyan/courses/detail?${new URLSearchParams({ name: selected.name, teacher: selected.teacher })}`} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}
