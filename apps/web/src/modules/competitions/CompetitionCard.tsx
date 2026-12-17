import type { CSSProperties } from 'react';
import { cn } from 'cn';
import { BookmarkCheck, BookmarkPlus, ExternalLink, Info } from 'lucide-react';
import type { RankedCompetition } from '@hustorbit/rules';
import { ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { CompetitionTiming } from './CompetitionTiming';
import { PlanButton, type EventPlan } from './CompetitionPlan';
import { canPrepare, countdown, countdownClass, eligibilityLabel, isOpen, levelVariant, recognitionLabel, teamLabel } from './labels';

/** 桌面端默认收起，鼠标悬停或键盘聚焦到卡片时才浮现。 */
const hoverReveal = 'transition-opacity duration-200 md:opacity-0 md:group-hover/card:opacity-100 md:group-focus-within/card:opacity-100';

interface Props {
  item: RankedCompetition;
  plan: EventPlan;
  personalized: boolean;
  onOpen: (trigger: HTMLButtonElement) => void;
}

export function MobileCompetitionCard({ item, plan, onOpen, today }: Omit<Props, 'personalized'> & { today: string }) {
  const { competition, eligible } = item;
  const { name, level } = competition;
  const meta = [level, teamLabel(competition)].filter(Boolean).join(' · ');
  const PlanIcon = plan?.inPlan ? BookmarkCheck : BookmarkPlus;
  const action = plan?.pending ? '保存中' : plan?.inPlan ? '移出计划' : '加入计划';
  return <article className="event-card rounded-lg bg-card shadow-xs">
    <div className="flex items-center pr-1">
      <button type="button" className="control-focus flex min-w-0 flex-1 flex-col gap-1 rounded-lg py-3 pr-1 pl-3.5 text-left"
        aria-haspopup="dialog" onClick={(event) => onOpen(event.currentTarget)}>
        <span className="line-clamp-2 text-pretty text-base leading-snug font-semibold wrap-anywhere">{name}</span>
        {meta || eligible === false ? <span className="flex flex-wrap gap-x-2 text-sm leading-5 text-ink-2">
          {meta}{eligible === false ? <span className="text-destructive">{eligibilityLabel(eligible)}</span> : null}
        </span> : null}
        <CompetitionTiming item={item} today={today} />
      </button>
      {plan && (canPrepare(item) || plan.inPlan) ? <button type="button"
        className="control-focus grid size-11 shrink-0 place-items-center rounded-sm text-competition active:bg-competition-soft disabled:opacity-50"
        aria-label={`${action}：${name}`} aria-pressed={plan.inPlan} disabled={plan.disabled} onClick={plan.save}>
        <PlanIcon aria-hidden className={cn('size-5', plan.inPlan && 'fill-competition-soft')} />
      </button> : null}
    </div>
    {plan?.feedback ? <div className="px-3.5 pb-2">{plan.feedback}</div> : null}
  </article>;
}

export function CompetitionCard({ item, plan, personalized, onOpen }: Props) {
  const { competition, fit, status, eligible, reason } = item;
  const meta = [competition.category, competition.organizer].filter(Boolean).join(' ');
  const ready = canPrepare(item);
  const deadline = competition.registrationEnd;
  const team = teamLabel(competition);
  const recognition = recognitionLabel(competition);
  const eligibility = eligibilityLabel(eligible);
  return (
    <Card size="sm" style={{ '--card-spacing': '1.25rem' } as CSSProperties}
      className={cn('@container/competition transition-transform duration-200 md:hover:-translate-y-0.5',
        !ready && !plan?.inPlan && 'md:opacity-70')}>
      <CardHeader>
        <CardTitle className="min-w-0 border-b border-line pb-3 text-base leading-snug text-competition-ink group-data-[size=sm]/card:text-base md:group-data-[size=sm]/card:text-[20px]">
          <h3>{competition.name}</h3>
        </CardTitle>
        <CardDescription className="flex min-w-0 flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
            <span className={cn('font-semibold', countdownClass(status))}>{countdown(item)}</span>
            {deadline ? <time dateTime={deadline} className="tabular text-ink-2">{status === 'upcoming' || status === 'unannounced' ? '截止 ' : ''}{deadline}</time>
              : competition.registrationStart ? <time dateTime={competition.registrationStart}>{competition.registrationStart} 开始 截止待公布</time>
              : isOpen(item) ? <span>截止日期待公布</span> : null}
          </div>
          {competition.level || team || recognition ? <div className="flex flex-wrap items-center gap-2">
            {competition.level ? <Badge variant={levelVariant(competition.level)} className="h-6 px-2.5 text-sm">{competition.level}</Badge> : null}
            {team ? <Badge variant="secondary" className="h-6 px-2.5 text-sm">{team}</Badge> : null}
            {recognition ? <Badge variant="outline" className="h-6 px-2.5 text-sm">{recognition}</Badge> : null}
          </div> : null}
        </CardDescription>
        {personalized && fit !== null ? <CardAction className="hidden text-center md:block">
          <ScoreRing value={fit} accent="competition" size={72} stroke={8} valueFontSize={26} label={`适合度 ${fit} 分`} />
        </CardAction> : null}
      </CardHeader>
      <CardContent className="mt-auto space-y-3">
        {meta ? <p className={cn('hidden text-sm text-ink-2 wrap-anywhere md:block', hoverReveal)}>{meta}</p> : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
          {personalized && fit !== null ? <span className="font-medium text-competition-ink md:hidden">适合度 {fit} 分</span> : null}
          {eligible !== true && eligibility ? <span className={eligible === false ? 'font-medium text-destructive' : 'text-ink-2'}>{eligibility}</span> : null}
          {plan?.inPlan ? <Badge variant="secondary" className={cn('h-6 px-2.5 text-sm', hoverReveal)}>已在计划中</Badge> : null}
        </div>
        {personalized && reason ? <p className={cn('text-sm wrap-anywhere text-ink-2 max-md:line-clamp-2', hoverReveal)}>{reason}</p> : null}
        {plan?.feedback}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line/45 pt-3 @min-[32rem]/competition:border-0">
          {isOpen(item) && ready && competition.entryUrl ? <a className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-competition-ink underline underline-offset-4 md:min-h-8"
            href={competition.entryUrl} target="_blank" rel="noopener noreferrer">
            {eligible === null ? '官网核实资格' : '官方报名入口'} <ExternalLink aria-hidden className="size-4" />
          </a> : null}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="icon-button-compact min-w-0 whitespace-normal" aria-haspopup="dialog"
              aria-label={eligible === false ? '查看资格' : status === 'closed' ? '查看往届' : '查看详情'}
              onClick={(event) => onOpen(event.currentTarget)}>
              <Info aria-hidden className="size-4 lg:hidden" />
              <span className="max-lg:hidden">{eligible === false ? '查看资格' : status === 'closed' ? '查看往届' : '查看详情'}</span>
            </Button>
            {plan && (ready || plan.inPlan) ? <PlanButton small iconOnMobile plan={plan} /> : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
