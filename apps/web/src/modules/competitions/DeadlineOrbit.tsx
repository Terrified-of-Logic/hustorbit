import type { Competition } from '@hustorbit/rules';
import { shortDate } from '@/lib/format';

const DAY = 86_400_000;

export interface PlanEntry {
  competition: Competition;
  closed: boolean;
}

function daysTo(deadline: string, today: string) {
  return Math.round((Date.parse(`${deadline}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / DAY);
}

/**
 * 备战计划的截止清单：按周分组，每组一行日期。
 * 之前的「截止星座」把天数编码成角度、半径再编码成准备时间，84 天以上的比赛全落在同一坐标，
 * 只标前 3 个名字；用户要的是「哪周、几场、什么时候截止」，列表直接给。
 */
export function DeadlineOrbit({ items, today, reveal }: { items: PlanEntry[]; today: string; reveal?: (id: string) => void }) {
  const live = items
    .filter((item) => !item.closed && item.competition.registrationEnd)
    .map((item) => ({ ...item, days: daysTo(item.competition.registrationEnd, today) }))
    .sort((a, b) => a.days - b.days);

  if (live.length === 0) return null;

  const weeks = new Map<number, typeof live>();
  live.forEach((item) => {
    const week = Math.max(0, Math.floor(item.days / 7));
    weeks.set(week, [...(weeks.get(week) ?? []), item]);
  });
  const crowded = [...weeks.values()].filter((group) => group.length > 1);

  return (
    <section className="min-w-0 border border-line bg-card p-4 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-100px)] lg:overflow-y-auto" style={{ borderTop: '2px solid var(--competition)' }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="h3">未来截止</h2>
        <p className="meta-zh tabular">{live.length} 场 · 未来 {Math.ceil(Math.max(...live.map((item) => item.days)) / 7)} 周</p>
      </div>
      {crowded.length > 0 ? <p className="mt-1 text-sm text-warning-ink">有 {crowded.length} 周同时截止两场以上</p> : null}
      <ul className="mt-3 divide-y">{[...weeks.entries()].map(([week, group]) => (
        <li key={week} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 text-sm">
          <span className="w-16 shrink-0 font-medium tabular">{week === 0 ? '本周' : `${week} 周后`}</span>
          <ul className="min-w-0 flex-1 space-y-1">
            {group.map((item) => (
              <li key={item.competition.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                {reveal ? <button type="button" className="min-h-9 text-left wrap-anywhere text-competition-ink underline-offset-4 hover:underline"
                  onClick={() => reveal(item.competition.id)}>{item.competition.name}</button> : <span className="min-w-0 break-words">{item.competition.name}</span>}
                <span className="shrink-0 tabular text-muted-foreground">{shortDate(item.competition.registrationEnd)} · {item.days === 0 ? '今天' : `${item.days} 天`}</span>
              </li>
            ))}
          </ul>
        </li>
      ))}</ul>
    </section>
  );
}
