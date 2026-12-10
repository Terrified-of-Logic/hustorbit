import { useState } from 'react';
import { useApp } from '@/app/store';
import { useResource } from '@/app/resources';
import { describeError } from '@/app/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SectionCard } from '@/components/common';

interface Reply { id: string; author: string; content: string; replies?: Reply[] }
interface Review extends Reply { rating: string; replyCount?: number; reply_count?: number }
interface Evaluation { quality: number | null; reviewCount?: number; review_count?: number; reviews: Review[] }
interface Material { id: string; title: string; url: string; category?: string }
interface CreditCandidate { value: number; source: string; basis: string; ambiguity?: string }

export const CREDIT_SOURCES: Record<string, string> = {
  transcript: '成绩记录', curriculum: '培养方案', catalog: '课程库', user: '本人确认',
};

function Replies({ items }: { items: Reply[] }) {
  return <ul className="ml-3 space-y-2 border-l pl-3 text-sm">{items.map((item) => <li key={item.id}>
    <p>{item.author || '匿名'}：{item.content}</p>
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
    <p className="whitespace-pre-wrap text-sm">{review.content}</p>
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
    <p className="text-sm">{result.reviewCount ?? result.review_count ?? 0} 条评价
      {result.quality != null ? ` · 质量 ${result.quality.toFixed(2)}（1–3，越低越好）` : ' · 暂无综合评分'}</p>
    <ul className="divide-y">{(result.reviews ?? []).map((review) => <ReviewItem key={review.id} review={review} />)}</ul>
  </div>;
}

export function CourseResources({ id, name, mode, onClose, onCredits }: {
  id: string; name: string; mode: 'materials' | 'evaluation' | 'credits'; onClose: () => void; onCredits: () => void;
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
      setMessage('已确认学分');
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }

  const source = mode === 'materials' ? materials : credits;
  return <SectionCard title={`${name} · ${{ materials: '1037wiki 资料', evaluation: '课程评价', credits: '学分核对' }[mode]}`}
    actions={<Button variant="ghost" size="sm" onClick={onClose}>关闭</Button>}>
    {mode === 'evaluation' ? <CourseEvaluation path={`${path}/evaluation`} /> : null}
    {source.loading ? <p role="status">正在读取…</p> : null}
    {source.error ? <p role="alert">{source.error} <Button size="sm" onClick={source.reload}>重试</Button></p> : null}
    {materials.data ? <div className="space-y-2 text-sm">
      {materials.data.items.length ? <ul className="space-y-2">{materials.data.items.map((item) => <li key={item.id}>
        <a href={item.url} target="_blank" rel="noreferrer" className="underline">{item.title}</a> {item.category}
      </li>)}</ul> : <p>暂无匹配资料</p>}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>上一页</Button>
        <Button size="sm" variant="outline" disabled={!materials.data.hasMore} onClick={() => setPage(page + 1)}>下一页</Button>
      </div>
    </div> : null}
    {mode === 'credits' ? <div className="space-y-2 text-sm">
      {(credits.data?.candidates ?? []).map((item, index) => <p key={index}>
        {item.value} 学分 · {CREDIT_SOURCES[item.source] ?? item.source} · {item.basis} {item.ambiguity}
        <Button className="ml-2" size="sm" variant="outline" disabled={busy} onClick={() => void confirm(item.value, item.source)}>确认</Button>
      </p>)}
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); void confirm(Number(value), 'user'); }}>
        <Input aria-label="手动确认学分" type="number" min={0.5} max={10} step="any" required value={value} onChange={(event) => setValue(event.target.value)} />
        <Button size="sm" disabled={busy}>确认自填学分</Button>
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
    </div> : null}
  </SectionCard>;
}

interface CatalogCourse { name: string; teacher: string; review_count: number; credit?: number }

export function CourseSearch() {
  const { api, account } = useApp();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState({ keyword: '', page: 1 });
  const [selected, setSelected] = useState<CatalogCourse>();
  const result = useResource<{ items: CatalogCourse[]; has_more: boolean }>(api, search.keyword
    ? `/bingyan/courses/search?${new URLSearchParams({ keyword: search.keyword, page: String(search.page) })}` : null, account?.id);
  return <SectionCard title="课程搜索" description="按课程名或教师查找爱选修评价">
    <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setSelected(undefined); setSearch({ keyword: query.trim(), page: 1 }); }}>
      <Input aria-label="课程或教师" maxLength={50} required value={query} onChange={(event) => setQuery(event.target.value)} />
      <Button size="sm">搜索课程</Button>
    </form>
    {result.loading ? <p role="status" className="mt-2">正在搜索…</p> : null}
    {result.error ? <p role="alert" className="mt-2">{result.error}</p> : null}
    {result.data ? <div className="mt-2 space-y-2">
      {result.data.items.length ? <ul className="divide-y">{result.data.items.map((item) =>
        <li key={JSON.stringify([item.name, item.teacher])} className="flex items-center justify-between gap-2 py-2 text-sm">
          <span>{item.name} · {item.teacher} · {item.review_count} 条评价</span>
          <Button size="sm" variant="outline" onClick={() => setSelected(item)}>查看评价</Button>
        </li>)}</ul> : <p className="text-sm">没有匹配课程</p>}
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={search.page === 1}
          onClick={() => { setSelected(undefined); setSearch({ ...search, page: search.page - 1 }); }}>上一页</Button>
        <Button size="sm" variant="outline" disabled={!result.data.has_more}
          onClick={() => { setSelected(undefined); setSearch({ ...search, page: search.page + 1 }); }}>下一页</Button>
      </div>
    </div> : null}
    {selected ? <div className="mt-3 border-t pt-3">
      <h3 className="mb-2 font-medium">{selected.name} · {selected.teacher}</h3>
      <CourseEvaluation path={`/bingyan/courses/detail?${new URLSearchParams({ name: selected.name, teacher: selected.teacher })}`} />
    </div> : null}
  </SectionCard>;
}
