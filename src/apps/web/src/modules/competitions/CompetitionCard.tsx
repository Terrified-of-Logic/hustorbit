import { cn } from 'cn';
import type { RankedCompetition } from '@hustorbit/rules';
import { ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { countdown, countdownClass, levelVariant } from './labels';

interface Props {
  item: RankedCompetition;
  inPlan: boolean;
  /** 已截止的卡片置灰 */
  muted?: boolean;
  personalized: boolean;
  canSave: boolean;
  saving: boolean;
  onToggle: () => void;
  onOpen: () => void;
}

export function CompetitionCard({ item, inPlan, muted = false, personalized, canSave, saving, onToggle, onOpen }: Props) {
  const { competition, fit, status, eligible, reason, unknowns } = item;
  const meta = [competition.category, competition.organizer].filter(Boolean).join(' · ');
  const shownUnknowns = unknowns.slice(0, 2);
  return (
    <Card
      style={{ borderTop: '2px solid var(--competition)' }}
      className={cn(
        'motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5',
        (muted || eligible === false) && 'opacity-60',
      )}
    >
      <CardHeader>
        <CardTitle>{competition.name}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={levelVariant(competition.level)}>{competition.level}</Badge>
          {meta ? <span>{meta}</span> : null}
        </CardDescription>
        {personalized && fit !== null ? <CardAction>
          <ScoreRing value={fit} accent="competition" label={`适合度 ${fit} 分`} />
        </CardAction> : null}
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={cn('font-medium', countdownClass(status))}>{countdown(item)}</span>
          {eligible === false ? <Badge variant="outline">你不能报</Badge> : null}
        </div>
        {personalized && reason ? <p className="text-sm text-ink-2">{reason}</p> : null}
        {/* 待核实项最多两条，其余进详情；之前每条一个 badge，卡片在移动端被撑到 300px。 */}
        {personalized && shownUnknowns.length > 0 ? (
          <p className="text-xs text-muted-foreground">
            待核实：{shownUnknowns.join('、')}{unknowns.length > shownUnknowns.length ? ` 等 ${unknowns.length} 项` : ''}
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onOpen}>
          查看详情
        </Button>
        {canSave ? <Button size="sm" disabled={saving} variant={inPlan ? 'outline' : 'default'} aria-pressed={inPlan} onClick={onToggle}>
          {inPlan ? '移出计划' : '加入计划'}
        </Button> : null}
      </CardFooter>
    </Card>
  );
}
