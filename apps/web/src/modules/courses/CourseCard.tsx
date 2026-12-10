import type { ReactNode } from 'react';
import type { CourseCategory } from '@hustorbit/rules';
import { cn } from 'cn';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

/** 课程 box 的两种语气：正常课程用课程灰绿；缺成绩待补录用黄色风险色。 */
export type CourseCardTone = 'course' | 'missing';

interface Props {
  name: string;
  /** 学分、学期/成绩、所属模块，按顺序用 · 连接。 */
  meta: string[];
  /** 课程类别；颜色只表示模块，类别用形状编码。 */
  category?: CourseCategory;
  badge?: ReactNode;
  /** 附加一句提示，例如提分对总加权的影响。 */
  hint?: string;
  tone?: CourseCardTone;
  children?: ReactNode;
}

/** 类别形状：必修实心、限选半实心、任选空心、实践斜线。 */
function CategoryMark({ category }: { category: CourseCategory }) {
  return (
    <span aria-hidden className="relative inline-block size-2 shrink-0 border border-course">
      {category === '必修' ? <span className="absolute inset-0 bg-course" /> : null}
      {category === '限选' ? <span className="absolute inset-y-0 left-0 w-1/2 bg-course" /> : null}
      {category === '实践' ? <span className="absolute top-1/2 left-[-2px] h-px w-[12px] -translate-y-1/2 rotate-45 bg-course" /> : null}
    </span>
  );
}

/** 课程卡片：主视图的基本单位，不再按周一到周日铺格子。 */
export function CourseCard({ name, meta, category, badge, hint, tone = 'course', children }: Props) {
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
        <p className="meta-zh flex flex-wrap items-center gap-x-2 gap-y-1">
          {category ? <span className="inline-flex items-center gap-1"><CategoryMark category={category} />{category}</span> : null}
          {meta.filter(Boolean).length ? <span>{meta.filter(Boolean).join(' · ')}</span> : null}
        </p>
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
