import { cn } from 'cn';
import type { RankedCompetition } from '@hustorbit/rules';
import { countdown, countdownClass, isOpen } from './labels';

export function mobileDate(date: string, today: string) {
  const [year, month, day] = date.split('-');
  return `${year === today.slice(0, 4) ? '' : year + '年'}${Number(month)}月${Number(day)}日`;
}

export function CompetitionTiming({ item, today }: { item: RankedCompetition; today: string }) {
  const { competition: { registrationStart, registrationEnd }, status, daysToDeadline } = item;
  // 待公布赛事可能仍带有未经确认的日期，列表只展示状态。
  const date = status === 'unannounced' ? '' : status === 'upcoming' ? registrationStart : registrationEnd;
  return <span className="flex flex-wrap items-baseline gap-x-2 text-sm leading-5 tabular text-ink-2">
    <span className={cn('font-medium', countdownClass(status))}>
      {isOpen(item) && registrationEnd && daysToDeadline > 0 ? `还剩 ${daysToDeadline} 天` : countdown(item)}
    </span>
    {date ? <time dateTime={date}>{mobileDate(date, today)}{status === 'upcoming' ? '开始' : '截止'}</time>
      : isOpen(item) ? '截止日期待公布' : null}
  </span>;
}
