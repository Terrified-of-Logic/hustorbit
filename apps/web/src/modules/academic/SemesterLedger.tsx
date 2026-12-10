import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from 'cn';
import { EmptyState, SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { score } from '@/lib/format';
import { creditText, type SemesterEntry } from './semester';

function SemesterRow({ entry }: { entry: SemesterEntry }) {
  const [expanded, setExpanded] = useState(false);
  const panelId = `semester-panel-${entry.term || 'unknown'}`;

  return (
    <li>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={panelId}
        onClick={() => setExpanded((current) => !current)}
        className="flex w-full items-center gap-3 py-4 text-left transition-colors hover:bg-secondary/60"
      >
        <ChevronRight
          aria-hidden
          className={cn('size-4 shrink-0 text-muted-foreground transition-transform', expanded && 'rotate-90')}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{entry.label}</span>
          <span className="meta-zh tabular">
            {entry.courses.length} 门 · {creditText(entry.credits)} 学分
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-[20px] leading-[28px] font-normal tabular">{score(entry.weighted, 2)}</span>
          <span className="meta-zh">学期加权</span>
        </span>
      </button>
      <ul id={panelId} hidden={!expanded} className="ml-8 border-l border-line pb-4 pl-4">
        {entry.courses.map((course) => {
          const failed = course.score !== null && course.score < 60;
          return (
            <li
              key={course.id}
              className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block text-sm leading-snug">{course.name}</span>
                <span className="meta-zh tabular">
                  {course.category} · {creditText(course.credits)} 学分
                  {course.retake ? ' · 重修' : ''}
                </span>
              </span>
              <span className={cn('shrink-0 text-sm font-medium tabular', failed ? 'text-destructive-ink' : 'text-ink')}>
                {score(course.score, 0)}
              </span>
            </li>
          );
        })}
      </ul>
    </li>
  );
}

export function SemesterLedger({ entries }: { entries: SemesterEntry[] }) {
  return (
    <SectionCard
      title="学期账本"
      description="最近的学期在上"
      accent="academic"
      actions={entries.length > 0 ? <span className="meta-zh tabular">{entries.length} 个学期</span> : undefined}
    >
      {entries.length === 0 ? (
        <EmptyState
          title="还没有学期记录"
          description="录入或导入成绩后，会按学期显示在这里"
          action={
            <Button asChild size="sm">
              <Link to="/app/courses">去课程页</Link>
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-line">
          {entries.map((entry) => (
            <SemesterRow key={entry.term || 'unknown'} entry={entry} />
          ))}
        </ul>
      )}
    </SectionCard>
  );
}
