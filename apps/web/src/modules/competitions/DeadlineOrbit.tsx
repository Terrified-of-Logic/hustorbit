import type { Competition } from '@hustorbit/rules';

const DAY = 86_400_000;
const WINDOW_DAYS = 84;
const CENTER = 120;

export interface PlanEntry {
  competition: Competition;
  closed: boolean;
}

function daysTo(deadline: string, today: string) {
  return Math.round((Date.parse(`${deadline}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / DAY);
}

/** 未来 12 周的截止星座：角度是距截止的天数，半径分三档，撞车用黄色。 */
export function DeadlineOrbit({ items, today }: { items: PlanEntry[]; today: string }) {
  const live = items
    .filter((item) => !item.closed)
    .map((item) => ({ ...item, days: Math.max(0, Math.min(WINDOW_DAYS, daysTo(item.competition.registrationEnd, today))) }))
    .sort((a, b) => a.days - b.days);

  if (live.length === 0) return null;

  const weeks = new Map<number, number>();
  live.forEach((item) => {
    const week = Math.floor(item.days / 7);
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
  });

  const radiusFor = (days: number) => (days <= 28 ? 72 : days <= 56 ? 54 : 36);
  const nodes = live.map((item) => {
    const angle = (-90 + (item.days / WINDOW_DAYS) * 360) * (Math.PI / 180);
    const radius = radiusFor(item.days);
    const week = Math.floor(item.days / 7);
    return {
      ...item,
      x: CENTER + Math.cos(angle) * radius,
      y: CENTER + Math.sin(angle) * radius,
      collision: (weeks.get(week) ?? 0) > 1,
    };
  });

  const labels = nodes.slice(0, 3);

  return (
    <section className="grid gap-8 border border-line bg-card p-6 md:grid-cols-[1fr_300px] md:items-center" style={{ borderTop: '2px solid var(--competition)' }}>
      <div>
        <div className="meta-zh">备战计划 · 未来 12 周</div>
        <h2 className="h2 mt-1">截止星座</h2>
        <p className="body-text mt-2 max-w-[28em] text-ink-2">
          每颗点是一场比赛的报名截止。角度是距今多少天，半径是准备时间；同一周挤在一起就用黄色标出来。
        </p>
        <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2" style={{ backgroundColor: 'var(--competition)' }} />
            <span className="meta-zh">还能报名</span>
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2" style={{ backgroundColor: 'var(--warning)' }} />
            <span className="meta-zh">截止日撞车</span>
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-full border border-line-strong" />
            <span className="meta-zh">已截止</span>
          </li>
        </ul>
        <p className="mt-5 text-[14px] leading-[24px] font-medium tabular">
          {live.length} 场 / {WINDOW_DAYS / 7} 周
        </p>
      </div>

      <div className="mx-auto w-[240px] max-w-full space-y-3">
        <svg viewBox="0 0 240 240" className="w-full" role="img" aria-label={`未来 12 周共有 ${live.length} 场比赛截止`}>
          {[36, 54, 72].map((radius) => (
            <circle key={radius} cx={CENTER} cy={CENTER} r={radius} fill="none" stroke="var(--line-strong)" strokeOpacity="0.7" />
          ))}
          {Array.from({ length: 13 }, (_, week) => {
            const angle = (-90 + (week / 12) * 360) * (Math.PI / 180);
            return (
              <line
                key={week}
                x1={CENTER + Math.cos(angle) * 30}
                y1={CENTER + Math.sin(angle) * 30}
                x2={CENTER + Math.cos(angle) * 78}
                y2={CENTER + Math.sin(angle) * 78}
                stroke="var(--line)"
                strokeWidth="0.5"
              />
            );
          })}
          <circle cx={CENTER} cy={CENTER} r="3" fill="var(--ink)" />
          <text
            x={CENTER}
            y={CENTER + 18}
            textAnchor="middle"
            style={{ fontFamily: 'var(--font-mono)', fontSize: 8, letterSpacing: '0.08em', fill: 'var(--ink-3)' }}
          >
            12W
          </text>

          {nodes.map((node) => (
            <g key={node.competition.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={node.collision ? 6 : 4.5}
                fill={node.collision ? 'var(--warning)' : 'var(--competition)'}
                stroke="var(--card)"
                strokeWidth="1.5"
              />
              {node.collision ? <circle cx={node.x} cy={node.y} r="9" fill="none" stroke="var(--warning)" strokeOpacity="0.5" /> : null}
            </g>
          ))}
        </svg>

        <ul className="space-y-1.5">
          {labels.map((node) => (
            <li key={`label-${node.competition.id}`} className="flex items-baseline justify-between gap-2 text-[12px] leading-[18px]">
              <span className="truncate text-ink-2">{node.competition.name}</span>
              <span className="shrink-0 tabular">{node.days} 天</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
