import { cn } from 'cn';
import type { RankedCompetition } from '@hustorbit/rules';
import { ScoreRing } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { countdown, countdownClass, levelVariant } from './labels';

interface Props {
  item: RankedCompetition;
  inPlan: boolean;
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
  return <article className={cn('competition-row', (muted || eligible === false) && 'opacity-65')}>
    <div className="min-w-0">
      <h3><button type="button" className="competition-row-title" onClick={onOpen}>{competition.name}</button></h3>
      <div className="competition-row-meta">
        <Badge variant={levelVariant(competition.level)}>{competition.level}</Badge>
        {meta ? <span>{meta}</span> : null}
        <span className={cn('font-medium', countdownClass(status))}>{countdown(item)}</span>
        {eligible === false ? <Badge variant="outline">你不能报</Badge> : null}
      </div>
      {personalized && reason ? <p className="mt-2 text-sm text-ink-2">{reason}</p> : null}
      {personalized && shownUnknowns.length > 0 ? <p className="mt-1 text-xs text-muted-foreground">
        待核实：{shownUnknowns.join('、')}{unknowns.length > shownUnknowns.length ? ` 等 ${unknowns.length} 项` : ''}
      </p> : null}
    </div>
    <div className="competition-row-actions">
      {personalized && fit !== null ? <ScoreRing value={fit} size={40} stroke={3} accent="competition" label={`适合度 ${fit} 分`} /> : null}
      <Button variant="outline" size="sm" onClick={onOpen}>查看详情</Button>
      {canSave ? <Button size="sm" disabled={saving} variant={inPlan ? 'outline' : 'default'} aria-pressed={inPlan} onClick={onToggle}>
        {inPlan ? '移出计划' : '加入计划'}
      </Button> : null}
    </div>
  </article>;
}
