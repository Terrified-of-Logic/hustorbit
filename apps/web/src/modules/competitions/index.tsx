import { Expandable } from '@/components/Expandable';
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ChevronDown, Trophy } from 'lucide-react';
import { CompetitionViews, type ListPosition } from '@/app/workspace-navigation';
import { usePlan } from '@/app/favorites';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router';
import { useApp, useData, useProfile } from '@/app/store';
import { SubNav } from '@/components/SubNav';
import { DisclosureSummary, EmptyState, PageTitle, Reveal, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CompetitionCard, MobileCompetitionCard } from './CompetitionCard';
import { CompetitionDetail } from './CompetitionDetail';
import { DeadlineOrbit } from './DeadlineOrbit';
import { PlanItem } from './PlanItem';
import { CompetitionFilters, CompetitionScope } from './CompetitionFilters';
import { useCompetitionPlan } from './CompetitionPlan';
import { academicYear, groupNames, groupOrder, readFilters, useCompetitionResults, type Filters, type Group } from './competition-results';
import { CompetitionLeads } from './CompetitionLeads';

const batchSize = 6;

/** 比赛卡比通用网格更宽松：列宽下限 24rem，行列间距放大。 */
const competitionGrid = 'competition-grid grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))]';

export function CompetitionsPage() {
  const { account, personalization } = useApp();
  const { record } = useProfile();
  const { today } = useData();
  const { planFor, changedId, error: planError, reload: reloadPlan } = useCompetitionPlan();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  const requestedDetail = params.get('detail');
  const currentYear = academicYear(today);
  const filters = useMemo(() => readFilters(params, currentYear, Boolean(account)), [params, currentYear, account]);
  // 按筛选与关键词隔离，详情和分组锚点仍属于同一列表。先恢复批次，再让外壳定位。
  const views = useContext(CompetitionViews);
  const listKey = JSON.stringify([filters, query.trim()]);
  const fromList: ListPosition | undefined = location.state?.competitionList;
  const initial = (): ListPosition => {
    const saved = views?.get(listKey) ?? fromList ?? { limits: {}, closed: false };
    const target = groupOrder.find((group) => location.hash === `#${group}`);
    if (!target) return saved;
    return { ...saved, closed: saved.closed || target === 'closed', expanded: { ...saved.expanded, [target]: true } };
  };
  const viewKey = listKey + location.hash;
  const [position, setPosition] = useState<ListPosition>(initial);
  const [activeKey, setActiveKey] = useState(viewKey);
  if (activeKey !== viewKey) {
    setActiveKey(viewKey);
    setPosition(initial());
  }
  const list = useCompetitionResults(filters, query, currentYear, location.hash, position.loaded);
  const { visible, mobile, anchor, hasMore, loading, error } = list;
  const loaded = visible?.count;
  useLayoutEffect(() => {
    if (!views || !mobile || loading || error || loaded === undefined) return;
    // 清空已过期的资源缓存后，按上次加载的匹配数补取分页，避免只还原第一批。
    if (hasMore && loaded < (position.loaded ?? 0)) return;
    if (views.size >= 40 && !views.has(listKey)) views.delete(views.keys().next().value!);
    views.set(listKey, { ...position, loaded });
  }, [views, listKey, position, mobile, loading, error, loaded, hasMore]);
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const publicScroll = useRef<number | undefined>(location.state?.publicScroll);
  const lastAnchor = useRef(fromList ? anchor : undefined);
  const anchorReady = anchor && (visible?.groups[anchor].length || (anchor === 'open' && visible?.count && !(hasMore && list.needsAnchor)));
  useEffect(() => {
    if (!anchor) lastAnchor.current = undefined;
    if (!anchor || !anchorReady || loading || error || requestedDetail || lastAnchor.current === anchor) return;
    document.getElementById(anchor)?.scrollIntoView();
    lastAnchor.current = anchor;
  }, [anchor, anchorReady, loading, error, requestedDetail]);

  function updateFilters(next: Filters, text: string) {
    const search = new URLSearchParams(params);
    search.delete('teamMode');
    for (const [key, value] of Object.entries({ ...next, q: text })) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    void navigate({ search: search.toString() }, { replace: true, preventScrollReset: true });
  }

  function openDetail(id: string, trigger: HTMLButtonElement) {
    detailTrigger.current = trigger;
    // 公开目录在 AppShell 之外，返回时自行恢复窗口位置。
    if (location.pathname === '/competitions') publicScroll.current = window.scrollY;
    const search = new URLSearchParams(params);
    search.set('detail', id);
    void navigate({ search: search.toString(), hash: location.hash }, {
      state: { competitionList: position, publicScroll: publicScroll.current }, preventScrollReset: true,
    });
  }
  function closeDetail() {
    if (fromList) {
      void navigate(-1);
      return;
    }
    const search = new URLSearchParams(params);
    search.delete('detail');
    void navigate({ search: search.toString(), hash: location.hash }, { replace: true, preventScrollReset: true });
  }

  const incomplete = hasMore || loading || Boolean(error);
  function loadNext() {
    if (mobile && visible) {
      const limits = { ...position.limits };
      for (const group of groupOrder) {
        const count = visible.groups[group].length;
        if (count && count <= (limits[group] ?? batchSize)) limits[group] = count + batchSize;
      }
      setPosition({ ...position, limits });
    }
    list.loadMore();
  }
  const groups = groupOrder.filter((group) => visible?.groups[group].length);
  const firstGroup = groups[0];
  const lastGroup = groups.at(-1);
  function isExpanded(group: Group) {
    if (!mobile) return group !== 'closed' || position.closed;
    // 没有报名中的比赛时展示首个可用组，搜索时展开所有命中组。
    return position.expanded?.[group] ?? (Boolean(query.trim()) || group === 'open' || group === firstGroup);
  }
  const feedbackInCard = changedId && visible && groupOrder.some((group) => {
    if (!isExpanded(group)) return false;
    const index = visible.groups[group].findIndex(({ competition }) => competition.id === changedId);
    return index >= 0 && (!mobile || index < (position.limits[group] ?? batchSize));
  });
  function renderGroup(group: Group) {
    const items = visible?.groups[group];
    if (!items?.length) {
      if ((mobile && anchor !== 'open') || group !== 'open' || !visible?.count || loading || error || (hasMore && list.needsAnchor)) return null;
      return <section key={group} id="open" className="scroll-mt-20 space-y-2">
        <GroupTitle title={groupNames.open} count={0} incomplete={hasMore} />
        {!hasMore ? <p className="text-sm text-muted-foreground">暂无报名中的比赛</p> : null}
      </section>;
    }
    const limit = mobile ? position.limits[group] ?? batchSize : items.length;
    const show = isExpanded(group);
    const shown = !mobile && !show ? [] : items.length > limit ? items.slice(0, limit) : items;
    const cards = <>
      <div className={mobile ? 'grid min-w-0 gap-x-(--card-gap-x) gap-y-(--card-gap-y)' : competitionGrid}>
        {shown.map((item) => {
          const id = item.competition.id;
          const props = { item, plan: planFor(id), onOpen: (trigger: HTMLButtonElement) => openDetail(id, trigger) };
          return mobile ? <MobileCompetitionCard key={id} {...props} today={list.today} />
            : <CompetitionCard key={id} {...props} personalized={Boolean(account && personalization)} />;
        })}
      </div>
      {items.length > limit ? <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal"
        onClick={() => setPosition({ ...position, limits: { ...position.limits, [group]: limit + batchSize } })}>
        展开更多{groupNames[group]}比赛（{limit}/{items.length}）
      </Button> : null}
    </>;
    if (mobile) {
      // 分页按状态顺序返回，出现后续分组时，之前的组已完整。
      const partial = incomplete && group === lastGroup;
      return <section id={group} className="scroll-mt-20" key={group}>
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <h2>
            <button type="button" className="control-focus flex min-h-11 items-center gap-1.5 text-base font-semibold"
              aria-expanded={show} aria-controls={`events-${group}`}
              onClick={() => setPosition({ ...position, expanded: { ...position.expanded, [group]: !show } })}>
              {group === 'unannounced' ? '时间待公布' : groupNames[group]}
              <span className="text-sm font-medium tabular text-ink-2">{partial ? '已加载 ' : ''}{items.length}</span>
              <ChevronDown aria-hidden className={show ? 'size-4 rotate-180' : 'size-4'} />
            </button>
          </h2>
          {account && group === firstGroup ? <CompetitionScope view={filters.view}
            onChange={(view) => updateFilters({ ...filters, view }, query)} /> : null}
        </div>
        <Expandable id={`events-${group}`} open={show}><div className="space-y-2.5">{cards}</div></Expandable>
      </section>;
    }
    return <section id={group} className="scroll-mt-20" key={group}>
      <Reveal className="space-y-3">
        {group === 'closed' ? <details open={position.closed} onToggle={(event) => {
          const closed = event.currentTarget.open;
          setPosition((previous) => previous.closed === closed ? previous : { ...previous, closed });
        }}>
          <DisclosureSummary className="disclosure-surface border border-line px-3">
            <span className="inline-flex flex-wrap items-center gap-2">已截止 <Badge variant="secondary">{incomplete ? '已加载 ' : ''}{items.length} 场</Badge></span>
          </DisclosureSummary>
          {show ? <div className="mt-3 space-y-3">{cards}</div> : null}
        </details> : <>
          <GroupTitle title={groupNames[group]} count={items.length} incomplete={incomplete} />
          {cards}
        </>}
      </Reveal>
    </section>;
  }

  const scope = record ? `${record.college} ${record.major} ${record.targetCohort} 届` : '档案中的学院、专业和推免届别';
  return (
    <div className="competition-list space-y-1.5 md:space-y-6">
      <header className={account ? 'titled-subnav-header' : 'pb-1'}>
        <PageTitle accent="competition" icon={<Trophy />}>比赛</PageTitle>
        {account ? <SubNav group="competitions" /> : null}
      </header>
      <CompetitionFilters filters={filters} query={query} currentYear={currentYear} signedIn={Boolean(account)} scope={scope}
        disabled={Boolean(requestedDetail)} preview={list.preview} onChange={updateFilters} />
      {changedId && !feedbackInCard ? planFor(changedId)?.feedback : null}
      {planError ? <StateBanner kind="error" title="计划读取失败" description={planError}
        action={<Button variant="outline" onClick={reloadPlan}>刷新计划</Button>} /> : null}
      {loading && !visible ? <ListSkeleton mobile={mobile} /> : null}
      {error ? <StateBanner kind="error" title={visible ? '更新失败，仍显示上次结果' : '比赛数据加载失败'} description={error}
        action={<Button onClick={list.reload}>重试</Button>} /> : null}
      {!incomplete && visible?.count === 0 ? <EmptyState
        title={filters.view === 'recognized' ? '暂无符合条件的加分赛事' : '没有符合条件的比赛'}
        description={filters.view === 'recognized' && !record ? '请先在设置中填写学院、专业和推免届别。' : undefined}
        action={<Button variant="outline" onClick={() => updateFilters({ view: 'all', level: '', team: '', year: currentYear, sort: 'default' }, query)}>
          {query ? '保留搜索并重置筛选' : '查看本学年全部比赛'}
        </Button>} /> : null}
      {groupOrder.map(renderGroup)}
      {list.pageError ? <StateBanner kind="error" title="后续比赛加载失败" description={list.pageError}
        action={<Button onClick={loadNext}>重试加载</Button>} /> : hasMore ? <Button variant="outline" className="min-h-11 w-full" disabled={list.loadingMore} onClick={loadNext}>
        {list.loadingMore ? '加载中…' : '加载更多比赛'}
      </Button> : null}
      {account ? <CompetitionLeads mobile={mobile} /> : null}
      <CompetitionDetail requestedId={requestedDetail} today={list.today}
        summary={requestedDetail ? list.items?.find((item) => item.competition.id === requestedDetail) : undefined}
        plan={requestedDetail ? planFor(requestedDetail) : undefined} planError={planError} reloadPlan={reloadPlan}
        onClose={closeDetail}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (detailTrigger.current?.isConnected) detailTrigger.current.focus({ preventScroll: true });
          if (publicScroll.current !== undefined && window.location.pathname.endsWith('/competitions')) {
            window.scrollTo({ top: publicScroll.current, behavior: 'instant' });
          }
        }} />
    </div>
  );
}

/** 计划里的比赛：加载、出错、空态和每场比赛的任务卡。计划页和「我参加的比赛」共用。 */
export function PlanList({ mobile = false }: { mobile?: boolean }) {
  const { items, loading, error, reload, toggle } = usePlan();
  const { hash } = useLocation();
  useEffect(() => {
    if (!loading && hash) {
      const target = items.find(({ id }) => hash.slice(1) === id || hash.slice(1) === encodeURIComponent(id));
      if (target) document.getElementById(target.id)?.scrollIntoView({ block: 'start' });
    }
  }, [loading, hash, items]);
  return (
    <>
      {mobile ? <div className="flex min-h-11 items-center justify-between">
        <h2 className="text-base font-semibold">备赛计划 {!loading && !error ? <span className="text-sm font-medium tabular text-ink-2">{items.length}</span> : null}</h2>
        <button type="button" className="control-focus flex min-h-11 items-center gap-1 text-sm text-competition"
          onClick={() => {
            const history = document.getElementById('competition-history');
            history?.focus({ preventScroll: true });
            history?.scrollIntoView({ block: 'start' });
          }}>
          参赛记录<ArrowDown aria-hidden className="size-4" />
        </button>
      </div> : null}
      {loading ? <ListSkeleton mobile={mobile} /> : null}

      {error ? (
        <StateBanner
          kind="error"
          title="计划列表出错"
          description={error}
          action={
            <Button size="sm" onClick={reload}>
              重试
            </Button>
          }
        />
      ) : null}

      {!loading && !error && items.length === 0 ? (
        <EmptyState title="计划里还没有比赛" description="先找一场感兴趣的赛事，加入计划后就可以安排任务。正式报名需前往主办方网站。"
          action={<Button asChild><Link to="/app/competitions">去看比赛</Link></Button>} />
      ) : null}
      {items.map((competition) => <PlanItem key={competition.id} competition={competition} mobile={mobile}
        onRemove={() => void toggle(competition.id)} />)}
    </>
  );
}

/** 计划里还没截止的比赛，放在右列。 */
export function PlanDeadlines() {
  const { items, loading, error } = usePlan();
  const { today } = useData();
  if (loading || error || !items.length) return null;
  const planEntries = items.map((competition) => ({
    competition,
    closed: competition.status === 'closed' || Boolean(competition.registrationEnd && competition.registrationEnd < today),
  }));
  return <DeadlineOrbit items={planEntries} today={today} />;
}

export function PlanSection() {
  return (
    <div className="workspace-split">
      <div className="min-w-0 space-y-3 lg:col-start-1 lg:row-start-1"><PlanList /></div>
      <PlanDeadlines />
    </div>
  );
}

function GroupTitle({ title, count, incomplete }: { title: string; count: number; incomplete: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <h2 className="h3">{title}</h2>
      <span className="text-sm text-ink-2 tabular">{incomplete ? '已加载 ' : ''}{count} 场</span>
    </div>
  );
}

function ListSkeleton({ mobile = false }: { mobile?: boolean }) {
  return (
    <div className={mobile ? 'grid gap-x-(--card-gap-x) gap-y-(--card-gap-y) pt-11' : competitionGrid} aria-busy="true" aria-label="正在加载竞赛数据">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className={mobile ? 'h-24 w-full rounded-lg' : 'h-52 w-full rounded-xl'} />
      ))}
    </div>
  );
}

export function PlanPage() {
  return (
    <div className="workspace-page">
      <header className="titled-subnav-header">
        <PageTitle accent="competition" icon={<Trophy />}>比赛</PageTitle>
        <SubNav group="competitions" />
      </header>
      <PlanSection />
    </div>
  );
}
