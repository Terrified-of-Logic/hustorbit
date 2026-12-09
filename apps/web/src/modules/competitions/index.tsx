import { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { loadPolicy } from '@hustorbit/data';
import { buildPrepTimeline, competitionStatus, rankCompetitions } from '@hustorbit/rules';
import type { Competition, RankedCompetition } from '@hustorbit/rules';
import { useData, usePlan, useProfile } from '@/app/store';
import { DataFreshness, EmptyState, PageHeader, Reveal, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { CompetitionCard } from './CompetitionCard';
import { CompetitionDetail } from './CompetitionDetail';
import { DeadlineOrbit } from './DeadlineOrbit';
import { LEVELS, isOpen, type LevelFilter } from './labels';
import { Timeline } from './Timeline';

export function CompetitionsPage() {
  const { profile } = useProfile();
  const { today, loading, error, competitions, crawledAt, reload } = useData();
  const { has, toggle } = usePlan();
  const [level, setLevel] = useState<LevelFilter>('全部');
  const [detail, setDetail] = useState<RankedCompetition | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const ranked = useMemo(
    () => (profile ? rankCompetitions(profile, competitions, loadPolicy(profile.college), { today }) : []),
    [profile, competitions, today],
  );
  const openTotal = useMemo(() => ranked.filter(isOpen).length, [ranked]);
  const visible = useMemo(
    () => (level === '全部' ? ranked : ranked.filter((item) => item.competition.level === level)),
    [ranked, level],
  );
  const groups = useMemo(
    () => ({
      open: visible.filter(isOpen),
      upcoming: visible.filter((item) => item.status === 'upcoming'),
      closed: visible.filter((item) => item.status === 'closed'),
    }),
    [visible],
  );

  const openDetail = (item: RankedCompetition) => {
    setDetail(item);
    setDetailOpen(true);
  };

  const card = (item: RankedCompetition) => (
    <CompetitionCard
      key={item.competition.id}
      item={item}
      inPlan={has(item.competition.id)}
      muted={item.status === 'closed'}
      onToggle={() => toggle(item.competition.id)}
      onOpen={() => openDetail(item)}
    />
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <PageHeader
          title="比赛"
          description="按你的画像排序，每条附推荐理由"
          accent="competition"
          variant="bar"
          actions={<LevelFilterBar value={level} onChange={setLevel} />}
        />
        {loading || error ? null : <DataFreshness crawledAt={crawledAt} total={competitions.length} open={openTotal} />}
      </div>

      {loading ? <ListSkeleton /> : null}

      {error ? (
        <div className="space-y-2">
          <StateBanner
            kind="error"
            title="竞赛数据加载失败"
            description={error}
            action={
              <Button size="sm" onClick={reload}>
                重试
              </Button>
            }
          />
          <p className="text-xs text-muted-foreground">请检查网络后重试</p>
        </div>
      ) : null}

      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          title="这个级别下没有收录比赛"
          description="可切换其他级别，或显示全部"
          action={
            <Button size="sm" variant="outline" onClick={() => setLevel('全部')}>
              显示全部
            </Button>
          }
        />
      ) : null}

      {!loading && !error && visible.length > 0 ? (
        <>
          <Reveal className="space-y-3">
            <GroupTitle title="可报名" count={groups.open.length} hint="按适合度排序" />
            {groups.open.length > 0 ? (
              <div className="grid gap-4 xl:grid-cols-2">{groups.open.map(card)}</div>
            ) : (
              <p className="text-sm text-muted-foreground">该级别下暂无可报名的比赛</p>
            )}
          </Reveal>

          <Reveal className="space-y-3" delay={0.05}>
            <GroupTitle title="即将开放报名" count={groups.upcoming.length} hint="180 天内" />
            {groups.upcoming.length > 0 ? (
              <div className="grid gap-4 xl:grid-cols-2">{groups.upcoming.map(card)}</div>
            ) : (
              <p className="text-sm text-muted-foreground">该级别下暂无即将开放报名的比赛</p>
            )}
          </Reveal>

          <Reveal className="space-y-3" delay={0.1}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
                <h2 className="text-sm font-medium">已截止</h2>
                <Badge variant="secondary">{groups.closed.length} 场</Badge>
                <span className="text-xs text-muted-foreground">保留供对比参考</span>
              </summary>
              {groups.closed.length > 0 ? (
                <div className="mt-3 grid gap-4 xl:grid-cols-2">{groups.closed.map(card)}</div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">该级别下暂无已截止的比赛</p>
              )}
            </details>
          </Reveal>
        </>
      ) : null}

      <CompetitionDetail
        item={detail}
        open={detailOpen}
        today={today}
        inPlan={detail ? has(detail.competition.id) : false}
        onToggle={() => {
          if (detail) toggle(detail.competition.id);
        }}
        onClose={() => setDetailOpen(false)}
      />
    </div>
  );
}

export function PlanPage() {
  const { today, loading, error, competitions, reload } = useData();
  const { ids, isChecked, toggle, toggleNode } = usePlan();

  const items = useMemo(() => {
    const found = ids
      .map((id) => competitions.find((competition) => competition.id === id))
      .filter((competition): competition is Competition => competition !== undefined);
    return found
      .map((competition) => ({ competition, closed: competitionStatus(competition, today) === 'closed' }))
      .sort((a, b) => {
        if (a.closed !== b.closed) return a.closed ? 1 : -1;
        // 还能报的按截止日从近到远，已截止的从近到远（最近截止的在前）
        return a.closed
          ? b.competition.registrationEnd.localeCompare(a.competition.registrationEnd)
          : a.competition.registrationEnd.localeCompare(b.competition.registrationEnd);
      });
  }, [ids, competitions, today]);
  const missing = ids.length - items.length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <PageHeader title="备战计划" description="按报名截止日生成备战节点，勾选记录进度" accent="competition" variant="bar" />
        <p className="text-xs text-muted-foreground">进度保存在当前浏览器</p>
      </div>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-label="正在加载备战计划">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      ) : null}

      {error ? (
        <StateBanner
          kind="error"
          title="竞赛数据加载失败"
          description={error}
          action={
            <Button size="sm" onClick={reload}>
              重试
            </Button>
          }
        />
      ) : null}

      {!loading && !error && items.length > 0 ? <DeadlineOrbit items={items} today={today} /> : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState
          title="计划里还没有比赛"
          description="在比赛页点击「加入计划」后，这里会按报名截止日生成备战节点"
          action={
            <Button asChild>
              <Link to="/app/competitions">去看比赛</Link>
            </Button>
          }
        />
      ) : null}

      {!loading && !error && items.length > 0 ? (
        <Reveal className="space-y-4">
          {items.map(({ competition, closed }) => (
            <PlanItem
              key={competition.id}
              competition={competition}
              closed={closed}
              today={today}
              isChecked={isChecked}
              onToggleNode={toggleNode}
              onRemove={() => toggle(competition.id)}
            />
          ))}
        </Reveal>
      ) : null}

      {!loading && !error && missing > 0 ? (
        <p className="text-xs text-muted-foreground">有 {missing} 场比赛信息暂缺</p>
      ) : null}
    </div>
  );
}

function PlanItem({
  competition,
  closed,
  today,
  isChecked,
  onToggleNode,
  onRemove,
}: {
  competition: Competition;
  closed: boolean;
  today: string;
  isChecked: (nodeId: string) => boolean;
  onToggleNode: (nodeId: string) => void;
  onRemove: () => void;
}) {
  const nodes = useMemo(() => buildPrepTimeline(competition, today), [competition, today]);
  const done = nodes.filter((node) => isChecked(node.id)).length;
  const percent = nodes.length === 0 ? 0 : Math.round((done / nodes.length) * 100);

  return (
    <SectionCard
      title={competition.name}
      description={`${competition.level} · ${competition.category} · 报名截止 ${competition.registrationEnd}`}
      accent="competition"
      actions={
        <div className="flex items-center gap-2">
          {closed ? <Badge variant="outline">已截止</Badge> : null}
          <Button variant="ghost" size="sm" onClick={onRemove}>
            移出计划
          </Button>
        </div>
      }
      className={closed ? 'opacity-70' : undefined}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Progress value={percent} aria-label={`完成度 ${percent}%`} className="flex-1" />
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            已完成 {done}/{nodes.length}
          </span>
        </div>
        <Timeline nodes={nodes} checked={isChecked} onToggle={onToggleNode} />
      </div>
    </SectionCard>
  );
}

function LevelFilterBar({ value, onChange }: { value: LevelFilter; onChange: (next: LevelFilter) => void }) {
  return (
    <div role="group" aria-label="按级别筛选" className="flex flex-wrap items-center gap-1">
      {LEVELS.map((option) => (
        <Button
          key={option}
          size="sm"
          variant={value === option ? 'default' : 'outline'}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {option}
        </Button>
      ))}
    </div>
  );
}

function GroupTitle({ title, count, hint }: { title: string; count: number; hint: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      <Badge variant="secondary">{count} 场</Badge>
      <span className="text-xs text-muted-foreground">{hint}</span>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 xl:grid-cols-2" aria-busy="true" aria-label="正在加载竞赛数据">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-52 w-full rounded-xl" />
      ))}
    </div>
  );
}
