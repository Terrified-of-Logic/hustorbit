import { useState } from 'react';
import { useApp } from '@/app/store';
import { useResource } from '@/app/resources';
import { Button } from '@/components/ui/button';

interface Reply { id: string; author: string; content: string; replies?: Reply[] }
interface Review extends Reply { rating: string; replyCount?: number; reply_count?: number }
interface Evaluation { quality: number | null; reviewCount?: number; review_count?: number; reviews: Review[] }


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
    <p className="text-sm"><strong>{review.author || '匿名'}</strong> {review.rating}</p>
    <p className="whitespace-pre-wrap break-words text-sm">{review.content}</p>
    {count > 0 ? <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(!open)}>{open ? '收起回复' : `查看 ${count} 条回复`}</Button> : null}
    {thread.loading ? <p role="status">正在读取回复…</p> : null}
    {thread.error ? <p role="alert">{thread.error} <Button size="sm" onClick={thread.reload}>重试</Button></p> : null}
    {thread.data ? <Replies items={thread.data.replies ?? []} /> : null}
  </li>;
}

export function CourseEvaluation({ id }: { id: string }) {
  const { api, account } = useApp();
  const evaluation = useResource<Evaluation>(api, `/courses/${encodeURIComponent(id)}/evaluation`, account?.id);
  if (evaluation.loading) return <p role="status">正在读取评价…</p>;
  if (evaluation.error) return <p role="alert">{evaluation.error} <Button size="sm" onClick={evaluation.reload}>重试</Button></p>;
  const result = evaluation.data;
  if (!result) return null;
  const reviews = result.reviews ?? [];
  if (!reviews.length) return <p className="text-sm text-muted-foreground">暂无相关课程评价</p>;
  return <div className="space-y-2">
    <p className="text-sm text-muted-foreground">{result.reviewCount ?? result.review_count ?? 0} 条评价
      {result.quality != null ? ` 质量 ${result.quality.toFixed(2)}（1–3，越低越好）` : ''}</p>
    <ul className="divide-y">{reviews.map((review) => <ReviewItem key={review.id} review={review} />)}</ul>
  </div>;
}
