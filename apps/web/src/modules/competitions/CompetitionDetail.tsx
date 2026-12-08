import { cn } from 'cn';
import { ExternalLink } from 'lucide-react';
import { Link } from 'react-router';
import { buildPrepTimeline } from '@hustorbit/rules';
import type { RankedCompetition } from '@hustorbit/rules';
import { ReasonList, SampleTag, ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { shortDate } from '@/lib/format';
import { countdown, countdownClass, levelVariant } from './labels';
import { Timeline } from './Timeline';

interface Props {
  /** 关闭后仍保留上一条，退出动画里内容不闪空 */
  item: RankedCompetition | null;
  open: boolean;
  today: string;
  inPlan: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export function CompetitionDetail({ item, open, today, inPlan, onToggle, onClose }: Props) {
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {/* shadcn 默认是 w-3/4 + sm:max-w-sm，变体选择器优先级更高，所以用 !important 覆盖成窄屏占满、其余 520px */}
      <SheetContent side="right" className="w-full! max-w-[520px]! gap-0 p-0">
        {item ? <DetailBody item={item} today={today} inPlan={inPlan} onToggle={onToggle} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function DetailBody({ item, today, inPlan, onToggle }: Omit<Props, 'open' | 'onClose'> & { item: RankedCompetition }) {
  const { competition, score, status, eligible } = item;
  return (
    <>
      <SheetHeader className="shrink-0 border-b pr-10">
        <SheetTitle>{competition.name}</SheetTitle>
        <SheetDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={levelVariant(competition.level)}>{competition.level}</Badge>
          <span>{competition.category}</span>
          <span aria-hidden>·</span>
          <span>{competition.organizer}</span>
        </SheetDescription>
      </SheetHeader>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        <div className="flex items-center gap-4">
          <ScoreRing value={score} accent="competition" label={`适合度 ${score} 分`} />
          <div className="space-y-1">
            <div className={cn('text-sm font-medium', countdownClass(status))}>{countdown(item)}</div>
            <div className="text-xs text-muted-foreground">适合度 {score} 分</div>
            {eligible ? null : <Badge variant="outline">你不能报</Badge>}
          </div>
        </div>

        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-muted-foreground">报名起止</dt>
          <dd className="tabular-nums">
            {competition.registrationStart} 至 {competition.registrationEnd}
          </dd>
          <dt className="text-muted-foreground">比赛时间</dt>
          <dd className="tabular-nums">
            {competition.eventStart} 至 {competition.eventEnd}
          </dd>
          <dt className="text-muted-foreground">级别</dt>
          <dd>{competition.level}</dd>
          <dt className="text-muted-foreground">要求</dt>
          <dd>
            <ul className="space-y-1">
              {competition.requirements.map((requirement) => (
                <li key={requirement}>{requirement}</li>
              ))}
            </ul>
          </dd>
          <dt className="text-muted-foreground">往届本校最好成绩</dt>
          <dd>
            {competition.pastBest.year} 年 · {competition.pastBest.team} · {competition.pastBest.award}（{competition.pastBest.college}）
          </dd>
          <dt className="text-muted-foreground">来源</dt>
          <dd>
            <a
              href={competition.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline underline-offset-3"
            >
              {competition.sourceCollege}通知原文
              <ExternalLink className="size-3" />
            </a>
          </dd>
        </dl>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>数据截至 {shortDate(competition.crawledAt)}</span>
          <SampleTag />
        </div>

        <section className="space-y-2">
          <h3 className="text-sm font-medium">为什么适合你</h3>
          <ReasonList whyYou={item.whyYou} whyNow={item.whyNow} />
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-medium">备战时间线</h3>
          <Timeline nodes={buildPrepTimeline(competition, today)} />
          <p className="text-xs text-muted-foreground">加入计划后可在备战计划中勾选进度</p>
        </section>
      </div>

      <SheetFooter className="shrink-0 border-t sm:flex-row sm:justify-end">
        <Button variant="outline" asChild>
          <Link to={`/app/teams?competition=${competition.id}`}>找队友</Link>
        </Button>
        <Button variant={inPlan ? 'outline' : 'default'} onClick={onToggle}>
          {inPlan ? '已在计划' : '加入计划'}
        </Button>
      </SheetFooter>
    </>
  );
}
