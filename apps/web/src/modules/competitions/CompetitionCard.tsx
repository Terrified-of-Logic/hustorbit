import { cn } from 'cn';
import type { RankedCompetition } from '@hustorbit/rules';
import { AccentGlyph, ReasonList, ScoreRing } from '@/components/common';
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
  const { competition, score, status, eligible } = item;
  return (
    <Card
      className={cn(
        'motion-safe:transition-transform motion-safe:duration-200 motion-safe:hover:-translate-y-0.5',
        (muted || (personalized && !eligible)) && 'opacity-60',
      )}
    >
      <CardHeader>
        <CardTitle className="flex items-start gap-2">
          <span className="mt-1.5"><AccentGlyph accent="competition" /></span>
          {competition.name}
        </CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Badge variant={levelVariant(competition.level)}>{competition.level}</Badge>
          <span>{competition.category}</span>
          <span aria-hidden>·</span>
          <span>{competition.organizer}</span>
        </CardDescription>
        {personalized ? <CardAction>
          <ScoreRing value={score} accent="competition" label={`适合度 ${score} 分`} />
        </CardAction> : null}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={cn('font-medium', countdownClass(status))}>{countdown(item)}</span>
          {personalized ? <span className="text-muted-foreground">适合度 {score} 分</span> : null}
          {!personalized || eligible ? null : <Badge variant="outline">你不能报</Badge>}
        </div>
        {personalized ? <ReasonList whyYou={item.whyYou} whyNow={item.whyNow} /> : null}
      </CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onOpen}>
          查看详情
        </Button>
        {canSave ? <Button size="sm" disabled={saving} variant={inPlan ? 'outline' : 'default'} onClick={onToggle}>
          {inPlan ? '已在计划' : '加入计划'}
        </Button> : null}
      </CardFooter>
    </Card>
  );
}
