import { useState } from 'react';
import { Link } from 'react-router';
import { examPeriodLabel, examStartAt, examStartLabel, formatExamRemaining, reviewDuration, reviewMinutes, type ReviewItem } from '@hustorbit/rules';
import { SectionCard } from '@/components/common';
import { signed } from '@/lib/format';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Props {
  review: ReviewItem[];
  loading: boolean;
  hours: number;
  now: Date;
  onChange: (hours: number) => void;
}

export function ReviewPlan({ review, loading, hours, now, onChange }: Props) {
  const [draft, setDraft] = useState<string>();
  const invalid = draft !== undefined && (!draft || Number(draft) < 0 || Number(draft) > 60);
  const budget = reviewMinutes(hours);
  return <SectionCard title="复习规划" accent="course">
    {review.length ? <>
      <div className="mb-4 border-l-2 border-course bg-paper px-3 py-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Label htmlFor="review-hours" className="text-base">未来 7 天可复习</Label>
          <Input id="review-hours" type="number" min={0} max={60} step="any" inputMode="decimal"
            className="h-8 w-14 bg-card px-2 text-center text-base tabular" aria-invalid={invalid}
            value={draft ?? hours} onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => {
              const input = event.currentTarget;
              setDraft(input.value);
              if (input.value && input.validity.valid) onChange(input.valueAsNumber);
            }}
            onBlur={() => setDraft(undefined)} onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
            }} />
          <span className="text-sm text-ink-2">小时</span>
        </div>
        {invalid ? <p role="alert" className="mt-1 text-sm text-destructive-ink">请输入 0 到 60 之间的小时数</p> : null}
      </div>
      <ul className="divide-y divide-line-strong">
        {review.map((item) => {
          const examStart = item.course.examAt ? examStartAt(item.course) : undefined;
          const examPeriod = examPeriodLabel(item.course);
          const examRemaining = examStart ? formatExamRemaining(examStart, now) : undefined;
          return <li key={item.course.id} className="py-3 first:pt-0">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <Link className="control-focus flex min-h-11 min-w-0 items-center font-medium hover:underline"
                to={`/app/courses?course=${encodeURIComponent(item.course.id)}`}>
                <span className="min-w-0 wrap-anywhere text-base">{item.course.name}</span>
              </Link>
              {budget > 0 ? <span className="shrink-0 text-base font-medium tabular">
                {item.suggestedMinutes ? reviewDuration(item.suggestedMinutes) : '暂未分配'}
              </span> : null}
            </div>
            <div className="my-2 h-1.5 bg-paper-2" aria-hidden="true">
              <span className="block h-full bg-course" style={{ width: `${item.priority}%` }} />
            </div>
            <p className="wrap-anywhere text-sm text-ink-2 tabular">
              {item.reason}
              {item.gap !== null ? <> <span className={item.gap > 0 ? 'text-success-ink' : item.gap < 0 ? 'text-destructive' : ''}>
                {item.gap === 0 ? '±0' : signed(item.gap, 1)}
              </span></> : null}
            </p>
            {item.course.examAt ? <p className="mt-1 text-sm text-ink-2 tabular">
              {examStartLabel(item.course)}{examPeriod ? ` · ${examPeriod}` : ''}{examRemaining ? ` · ${examRemaining}` : ''}
            </p> : null}
          </li>
        })}
      </ul>
    </> : loading ? <p role="status">正在读取课程…</p> :
      <p className="text-sm text-muted-foreground">暂无可安排的课程。请核对本学期在修课程的学分、加权范围和考试日期。</p>}
  </SectionCard>;
}
