import type { CompetitionLevel, CompetitionStatus, RankedCompetition } from '@hustorbit/rules';

export const LEVELS = ['全部', '国际级', '国家级', '省级', '校级', '未识别'] as const;

export type LevelFilter = (typeof LEVELS)[number];

export function levelVariant(level: CompetitionLevel): 'default' | 'secondary' | 'outline' {
  if (level === '国际级' || level === '国家级') return 'default';
  return level === '省级' ? 'secondary' : 'outline';
}

export function isOpen(item: RankedCompetition): boolean {
  return item.status === 'open' || item.status === 'closing';
}

/** 截止倒计时：还能报、即将开放、已截止三种说法。 */
export function countdown(item: RankedCompetition): string {
  if (item.status === 'upcoming') return `${item.daysToOpen} 天后开放报名`;
  if (item.status === 'unannounced') return '报名时间待公布';
  if (item.status === 'closed') return '已截止';
  if (!item.competition.registrationEnd) return '报名中';
  return item.daysToDeadline === 0 ? '今天截止' : `还有 ${item.daysToDeadline} 天截止`;
}

/** 一周内截止的标红，已截止的用灰字。 */
export function countdownClass(status: CompetitionStatus): string {
  if (status === 'closing') return 'text-destructive';
  return status === 'closed' ? 'text-muted-foreground' : 'text-competition';
}
