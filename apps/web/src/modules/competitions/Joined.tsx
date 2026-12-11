import { Link } from 'react-router';
import { EmptyState, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { useData, usePlan } from '@/app/store';
import { PlanSection } from './index';

/** 比赛 → 我参加的比赛：列出已加入备战计划的赛事。 */
export function JoinedCompetitionsPage() {
  const { has, items } = usePlan();
  const catalog = useData();
  const joined = catalog.competitions.filter((competition) => has(competition.id));

  return (
    <div className="workspace-page">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="h-6 w-1.5" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>

      <section className="space-y-3">
        <h2 className="h3">备战计划</h2>
        <PlanSection />
      </section>

      <SectionCard title={`我参加的比赛 · ${joined.length} 场`}>
        {catalog.loading ? <p role="status" className="text-sm text-ink-2">正在读取赛事…</p> : null}
        {!catalog.loading && !joined.length ? (
          <EmptyState title="还没有加入的比赛" description="在赛事页选择比赛，点「加入计划」后会出现在这里" />
        ) : null}
        {joined.length ? (
          <ul className="dashboard-list">
            {joined.map((competition) => (
              <li key={competition.id} className="dashboard-row">
                <Link className="font-medium hover:underline" to={`/app/competitions?detail=${encodeURIComponent(competition.id)}`}>
                  {competition.name}
                </Link>
                <span className="shrink-0 text-sm text-ink-2">{competition.level}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </SectionCard>
      <p className="meta-zh">已加入 {items.length} 场 · 可在备战计划里继续安排时间线</p>
    </div>
  );
}
