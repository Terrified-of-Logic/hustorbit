import { useState } from 'react';
import { Link } from 'react-router';
import { reviewDuration, reviewMinutes, type ReviewItem } from '@hustorbit/rules';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  review: ReviewItem[];
  target: number;
  loading: boolean;
  hours: number;
  source: '本机自定' | '示例' | '本周安排' | '每周偏好';
  onChange: (hours?: number) => void;
}

export function ReviewPlan({ review, target, loading, hours, source, onChange }: Props) {
  const [draft, setDraft] = useState<string>();
  const invalid = draft !== undefined && (!draft || Number(draft) < 0 || Number(draft) > 60);
  const budget = reviewMinutes(hours);
  const allocated = review.reduce((sum, item) => sum + item.suggestedMinutes, 0);
  return <SectionCard title="复习规划" accent="course" description="按学分、预估分、想提升的课程和考试日期分配时间">
    {review.length ? <>
      <div className="mb-4 space-y-2 bg-course-soft p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="review-hours">未来 7 天可复习</Label>
          <Input id="review-hours" type="number" min={0} max={60} step="any" inputMode="decimal"
            className="w-20 bg-card text-base tabular" aria-invalid={invalid} aria-describedby="review-summary"
            value={draft ?? hours} onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const input = event.currentTarget;
              setDraft(input.value);
              if (input.value && input.validity.valid) onChange(input.valueAsNumber);
            }}
            onBlur={() => setDraft(undefined)} onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }} />
          <span className="text-sm">小时</span>
          {source === '本机自定' ? <Button size="sm" variant="link" onClick={() => onChange(undefined)}>恢复默认</Button> : null}
        </div>
        <p className="text-sm text-course-ink" id="review-summary" aria-live="polite">
          {invalid ? '请输入 0 到 60 之间的小时数' : <>
            {source} · {budget ? `已安排 ${reviewDuration(allocated)}` : '仅显示复习顺序'}
            {budget > allocated ? `，考后留空 ${reviewDuration(budget - allocated)}` : ''}
          </>}
        </p>
      </div>
      <ul className="divide-y divide-line-strong">
        {review.map((item, index) => (
          <li key={item.course.id} className="py-3 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <Link className="control-focus flex min-h-11 min-w-0 items-center gap-2 font-medium hover:underline"
                to={`/app/courses?course=${encodeURIComponent(item.course.id)}`}>
                <span className="meta-zh tabular">{String(index + 1).padStart(2, '0')}</span>
                <span className="min-w-0 wrap-anywhere text-base">{item.course.name}</span>
              </Link>
              {budget > 0 ? <span className="shrink-0 text-base font-medium tabular">
                {item.suggestedMinutes ? reviewDuration(item.suggestedMinutes) : '暂未分配'}
              </span> : null}
            </div>
            <div className="my-2 h-1.5 bg-paper-2" aria-hidden="true">
              <span className="block h-full bg-course" style={{ width: `${item.priority}%` }} />
            </div>
            <p className="wrap-anywhere text-sm text-ink-2 tabular">{item.reason}</p>
          </li>
        ))}
      </ul>
      <p className="meta-zh border-t pt-3">横条表示复习优先级。以目标加权 {target.toFixed(1)} 分作参考，未填预估分的课程不判断风险。按每天可用时间相同估算，考试当天起不再安排。</p>
    </> : loading ? <p role="status">正在读取课程…</p> :
      <p className="text-sm text-muted-foreground">暂无可安排的课程。请核对本学期在修课程的学分、加权范围和考试日期。</p>}
  </SectionCard>;
}
