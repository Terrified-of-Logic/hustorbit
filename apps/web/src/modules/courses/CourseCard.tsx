import type { ReactNode } from 'react';
import { cn } from 'cn';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

/** 课程 box 的两种语气：正常课程用课程橄榄；缺成绩待补录用黄色风险色。 */
export type CourseCardTone = 'course' | 'missing';

interface Props {
  name: string;
  /** 学分、类别、学期/成绩、所属模块，按顺序用 · 连接。 */
  meta: string[];
  badge?: ReactNode;
  /** 附加一句提示，例如提分对总加权的影响。 */
  hint?: string;
  tone?: CourseCardTone;
  children?: ReactNode;
}

/** 课程卡片：主视图的基本单位，不再按周一到周日铺格子。 */
export function CourseCard({ name, meta, badge, hint, tone = 'course', children }: Props) {
  return (
    <Card
      size="sm"
      className={cn('h-full gap-6 [--card-spacing:--spacing(6)] lg:[--card-spacing:--spacing(8)]', hint && 'min-h-[216px]', tone === 'missing' && 'bg-warning-soft/40')}
    >
      <CardHeader className="gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2">
            <span
              aria-hidden
              className="mt-2 size-2 shrink-0"
              style={{ backgroundColor: tone === 'missing' ? 'var(--warning)' : 'var(--course)' }}
            />
            <CardTitle className="h3 line-clamp-2 min-w-0 break-words">{name}</CardTitle>
          </div>
          {badge ? <div className="shrink-0">{badge}</div> : null}
        </div>
        <p className="meta-zh">{meta.filter(Boolean).join(' · ')}</p>
      </CardHeader>
      {hint || children ? (
        <CardContent className="mt-auto space-y-4">
          {hint ? <p className="meta-zh">{hint}</p> : null}
          {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
        </CardContent>
      ) : null}
    </Card>
  );
}

export function MissingGradeBadge() {
  return (
    <Badge variant="outline" className="border-warning text-warning-ink">
      补录成绩
    </Badge>
  );
}

export function StatusBadge({ children }: { children: ReactNode }) {
  return <Badge variant="outline">{children}</Badge>;
}
