import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CompetitionViews } from '@/app/workspace-navigation';
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router';
import { useDesktop } from '@/app/desktop';
import { CompareCheck, CompetitionTable, CompetitionTools, compareLimit } from './CompetitionTable';
import { useCompetitionDesk } from './useCompetitionDesk';
import { useApp, useData, usePlan, useProfile } from '@/app/store';
import { SubNav } from '@/components/SubNav';
import { DataFreshness, DisclosureSummary, EmptyState, Reveal, StateBanner } from '@/components/common';
import { useEnteredKeys } from '@/components/motion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CompetitionCard } from './CompetitionCard';
import { CompetitionDetail } from './CompetitionDetail';
import { DeadlineOrbit } from './DeadlineOrbit';
import { PlanBoard } from './PlanBoard';
import { PlanItem } from './PlanItem';
import { CompetitionFilters } from './CompetitionFilters';
import { useCompetitionPlan } from './CompetitionPlan';
import { academicYear, groupNames, groupOrder, readFilters, useCompetitionResults, type Filters, type Group, type ListPosition } from './competition-results';
import { CompetitionLeads } from './CompetitionLeads';

const batchSize = 6;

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
  const desktop = useDesktop();
  const navigation = useNavigationType();
  const table = desktop && params.get('layout') === 'table';
  const currentYear = academicYear(today);
  const filters = useMemo(() => readFilters(params, currentYear, Boolean(account)), [params, currentYear, account]);
  // 按筛选与关键词隔离，详情和分组锚点仍属于同一列表。先恢复批次，再让外壳定位。
  const views = useContext(CompetitionViews);
  // Desktop sorting only rearranges the same choices. Keep its comparisons separate from mobile batches.
  const listKey = desktop ? JSON.stringify(['desktop', filters.view, filters.team, filters.year, filters.level, query.trim()])
    : JSON.stringify([filters, query.trim()]);
  const fromList: ListPosition | undefined = location.state?.competitionList;
  const initial = () => views?.get(listKey) ?? fromList ?? { limits: {}, closed: location.hash === '#closed' };
  const [position, setPosition] = useState<ListPosition>(initial);
  const [activeKey, setActiveKey] = useState(listKey);
  if (activeKey !== listKey) {
    setActiveKey(listKey);
    setPosition(initial());
  }
  const list = useCompetitionResults(filters, query, currentYear, location.hash, desktop, position.loaded);
  const { visible, mobile, anchor, hasMore, loading, error } = list;
  // Only cards added since the last commit animate; a restored list keeps its place.
  const shownIds = visible ? groupOrder.flatMap((group) => {
    const items = visible.groups[group];
    const limit = mobile ? position.limits[group] ?? batchSize : items.length;
    return group !== 'closed' || position.closed ? items.slice(0, limit).map(({ competition }) => competition.id) : [];
  }) : [];
  const entered = useEnteredKeys(shownIds);
  const loaded = visible?.count;
  useLayoutEffect(() => {
    if (!views || (!desktop && !mobile) || loading || error || loaded === undefined) return;
    // 清空已过期的资源缓存后，按上次加载的匹配数补取分页，避免只还原第一批。
    if (hasMore && loaded < (position.loaded ?? 0)) return;
    if (views.size >= 40 && !views.has(listKey)) views.delete(views.keys().next().value!);
    views.set(listKey, { ...position, loaded });
  }, [views, listKey, position, mobile, desktop, loading, error, loaded, hasMore]);
  const desk = useCompetitionDesk({ desktop, detail: requestedDetail, close: closeDetail, listKey, views, table,
    restore: !location.hash && (navigation === 'POP' || location.state?.restoreView),
    ready: !loading && !error && (!hasMore || (loaded ?? 0) >= (position.loaded ?? 0)) });
  const detailTrigger = useRef<HTMLButtonElement>(null);
  const publicScroll = useRef<number | undefined>(location.state?.publicScroll);
  const lastAnchor = useRef(fromList ? anchor : undefined);
  const anchorReady = anchor && (visible?.groups[anchor].length || ((desktop || anchor === 'open') && visible?.count && !(hasMore && list.needsAnchor)));
  useEffect(() => {
    if (!anchor) lastAnchor.current = undefined;
    if (!anchor || !anchorReady || loading || error || requestedDetail || lastAnchor.current === anchor) return;
    if (desktop && anchor === 'closed') setPosition((previous) => previous.closed ? previous : { ...previous, closed: true });
    document.getElementById(anchor)?.scrollIntoView();
    lastAnchor.current = anchor;
  }, [anchor, anchorReady, loading, error, requestedDetail, desktop]);

  function updateFilters(next: Filters, text: string) {
    const search = new URLSearchParams(params);
    search.delete('teamMode');
    if (desktop) {
      desk.editList();
      search.delete('detail');
    }
    for (const [key, value] of Object.entries({ ...next, q: text })) {
      if (value) search.set(key, value);
      else search.delete(key);
    }
    void navigate({ search: search.toString() }, { replace: true, preventScrollReset: true });
  }

  function switchMode(next: boolean) {
    if (table === next) return;
    const search = new URLSearchParams(params);
    if (next) search.set('layout', 'table');
    else search.delete('layout');
    desk.editList();
    search.delete('detail');
    void navigate({ search: search.toString(), hash: location.hash }, { replace: true, preventScrollReset: true });
  }

  function openDetail(id: string, trigger: HTMLButtonElement) {
    if (requestedDetail === id) return;
    detailTrigger.current = trigger;
    if (desktop) setPosition((previous) => ({ ...previous, active: id }));
    // 公开目录在 AppShell 之外，返回时自行恢复窗口位置。
    if (location.pathname === '/competitions') publicScroll.current = window.scrollY;
    const search = new URLSearchParams(params);
    search.set('detail', id);
    void navigate({ search: search.toString(), hash: location.hash }, {
      // Replace subsequent previews so Back exits the entire browsing session in one step.
      replace: Boolean(requestedDetail), preventScrollReset: true,
      state: requestedDetail ? location.state : { competitionList: position, publicScroll: publicScroll.current },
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
  const selected = position.selected ?? [];
  const comparisons = useMemo(() => desktop && position.selected ? position.selected.flatMap((id) =>
    list.items?.find(({ competition }) => competition.id === id) ?? []) : [], [desktop, position.selected, list.items]);
  // Wait for the last cursor before pruning IDs from an expired workspace snapshot.
  if (desktop && activeKey === listKey && !incomplete && visible && comparisons.length !== selected.length) {
    setPosition({ ...position, selected: comparisons.map(({ competition }) => competition.id) });
  }
  const active = desktop ? requestedDetail || position.active : undefined;
  const personalized = Boolean(account && personalization);
  function toggleCompare(id: string) {
    setPosition((previous) => {
      const ids = previous.selected ?? [];
      if (ids.includes(id)) return { ...previous, selected: ids.filter((current) => current !== id) };
      if (ids.length >= compareLimit) return previous;
      return { ...previous, selected: [...ids, id] };
    });
  }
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
  const feedbackInCard = changedId && visible && groupOrder.some((group) => {
    if (group === 'closed' && !position.closed) return false;
    const index = visible.groups[group].findIndex(({ competition }) => competition.id === changedId);
    return index >= 0 && (!mobile || index < (position.limits[group] ?? batchSize));
  });
  function renderGroup(group: Group) {
    const items = visible?.groups[group];
    if (!items?.length) {
      if ((group !== 'open' && !(desktop && group === anchor)) || !visible?.count || loading || error || (hasMore && list.needsAnchor)) return null;
      return <section key={group} id={group} className="scroll-mt-20 space-y-2 lg:scroll-mt-(--events-top)">
        <GroupTitle title={groupNames[group]} count={0} incomplete={hasMore} />
        {!hasMore ? <p className="text-sm text-muted-foreground">暂无{groupNames[group]}的比赛</p> : null}
      </section>;
    }
    const limit = mobile ? position.limits[group] ?? batchSize : items.length;
    const show = group !== 'closed' || position.closed;
    const shown = show ? (items.length > limit ? items.slice(0, limit) : items) : [];
    const cards = show ? <>
      {table ? <CompetitionTable items={shown} group={groupNames[group]} active={active} selected={selected}
        toggle={toggleCompare} planFor={planFor} open={openDetail} personalized={personalized} entering={entered} /> :
        <div className="competition-grid">{shown.map((item) => <CompetitionCard key={item.competition.id}
          item={item} personalized={personalized} plan={planFor(item.competition.id)} active={active === item.competition.id}
          entering={entered.has(item.competition.id)}
          compare={desktop ? <CompareCheck card item={item} selected={selected} toggle={toggleCompare} /> : undefined}
          onOpen={(trigger) => openDetail(item.competition.id, trigger)} />)}</div>}
      {items.length > limit ? <Button variant="outline" className="h-auto min-h-11 w-full whitespace-normal"
        onClick={() => setPosition({ ...position, limits: { ...position.limits, [group]: limit + batchSize } })}>
        展开更多{groupNames[group]}比赛（{limit}/{items.length}）
      </Button> : null}
    </> : null;
    return <section id={group} className="scroll-mt-20 lg:scroll-mt-(--events-top)" key={group}>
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

  const scope = record ? `${record.college} · ${record.major} · ${record.targetCohort} 届` : '档案中的学院、专业和推免届别';
  const filterBar = <CompetitionFilters filters={filters} query={query} currentYear={currentYear} signedIn={Boolean(account)} scope={scope}
    disabled={!desktop && Boolean(requestedDetail)} preview={list.preview} onChange={updateFilters}
    tools={desktop ? <CompetitionTools table={table} switchMode={switchMode} selected={comparisons}
      clear={() => setPosition((previous) => ({ ...previous, selected: [] }))} /> : undefined} />;
  const partialLabel = filters.sort === 'time'
    ? desktop ? '暂按已加载比赛的截止时间排序' : '全部分页加载后按截止时间排序'
    : desktop ? '非最终总数' : '还有更多数据';
  const results = <>
      {desktop && filters.view === 'recognized' ? <p className="text-sm wrap-anywhere text-ink-2">{scope} · 含往届参考</p> : null}
      {changedId && !feedbackInCard ? planFor(changedId)?.feedback : null}
      {planError ? <StateBanner kind="error" title="计划读取失败" description={planError}
        action={<Button variant="outline" onClick={reloadPlan}>刷新计划</Button>} /> : null}
      {loading && !visible ? <ListSkeleton /> : null}
      {loading && visible ? <p role="status" className="text-sm text-ink-2">正在更新，暂时显示上次结果…</p> : null}
      {error ? <StateBanner kind="error" title={visible ? '更新失败，仍显示上次结果' : '比赛数据加载失败'} description={error}
        action={<Button onClick={list.reload}>重试</Button>} /> : null}
      {visible && !loading && !error ? <div role="status">
        {hasMore ? <p className="text-sm tabular text-ink-2">
          {visible.crawledAt ? `数据截至 ${visible.crawledAt} · ` : ''}已加载 {visible.count} 场 · {partialLabel}
        </p> : visible.crawledAt ? <DataFreshness crawledAt={visible.crawledAt} total={visible.count} /> : <p className="text-sm">共 {visible.count} 场</p>}
      </div> : null}
      {!incomplete && visible?.count === 0 ? <EmptyState
        title={filters.view === 'recognized' ? '暂无符合条件的加分赛事' : '没有符合条件的比赛'}
        description={filters.view === 'recognized' && !record ? '请先在设置中填写学院、专业和推免届别。' : '试试其他搜索词或学年。'}
        action={<Button variant="outline" onClick={() => updateFilters({ view: 'all', level: '', team: '', year: currentYear, sort: 'default' }, query)}>
          {query ? '保留搜索并重置筛选' : '查看本学年全部比赛'}
        </Button>} /> : null}
      {groupOrder.map(renderGroup)}
      {list.pageError ? <StateBanner kind="error" title="后续比赛加载失败" description={list.pageError}
        action={<Button onClick={loadNext}>重试加载</Button>} /> : list.loadingMore ? <p role="status" className="text-sm text-ink-2">
          {desktop && visible?.count ? '正在后台加载其余比赛…' : `正在查找 ${filters.year} 学年的比赛`}
        </p> : hasMore ? <Button variant="outline" className="min-h-11 w-full" onClick={loadNext}>加载更多比赛</Button> : null}
      {account ? <CompetitionLeads /> : null}
    </>;
  const detail = <CompetitionDetail requestedId={requestedDetail} today={list.today} inline={desktop}
        summary={requestedDetail ? list.items?.find((item) => item.competition.id === requestedDetail) : undefined}
        plan={requestedDetail ? planFor(requestedDetail) : undefined} planError={planError} reloadPlan={reloadPlan}
        onClose={closeDetail}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (detailTrigger.current?.isConnected) detailTrigger.current.focus({ preventScroll: true });
          if (publicScroll.current !== undefined && window.location.pathname.endsWith('/competitions')) {
            window.scrollTo({ top: publicScroll.current, behavior: 'instant' });
          }
        }} />;
  return (
    <div ref={desk.root} className="space-y-4 sm:space-y-6 lg:space-y-3">
      <header className={account ? 'titled-subnav-header' : 'pb-1'}>
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        {account ? <SubNav group="competitions" /> : null}
      </header>
      {desktop ? <>
        <div ref={desk.toolbar} className="sticky top-[65px] z-20">{filterBar}</div>
        <div className={requestedDetail ? 'grid grid-cols-[minmax(0,1fr)_clamp(22rem,38%,30rem)] gap-4' : undefined}>
          <div className="min-w-0 space-y-4">{results}</div>
          {detail}
        </div>
      </> : <>{filterBar}{results}{detail}</>}
    </div>
  );
}

export function PlanSection() {
  const desktop = useDesktop();
  const { items, loading, error, reload, toggle } = usePlan();
  const { today } = useData();
  const { hash } = useLocation();
  useEffect(() => {
    if (!loading && hash) {
      const target = items.find(({ id }) => hash.slice(1) === id || hash.slice(1) === encodeURIComponent(id));
      if (target) document.getElementById(target.id)?.scrollIntoView({ block: 'start' });
    }
  }, [loading, hash, items]);
  const planEntries = items.map((competition) => ({
    competition,
    closed: competition.status === 'closed' || Boolean(competition.registrationEnd && competition.registrationEnd < today),
  }));
  return (
    <div className="space-y-4">
      {loading ? <ListSkeleton /> : null}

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
        <EmptyState title="计划里还没有比赛"
          action={<Button asChild><Link to="/app/competitions">去看比赛</Link></Button>} />
      ) : null}
      {desktop && items.length ? <PlanBoard items={planEntries} today={today} /> : items.length ? <div className="workspace-split">
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
          {items.map((competition) => <PlanItem key={competition.id} competition={competition}
            onRemove={() => void toggle(competition.id)} />)}
        </div>
        {!loading && !error ? <DeadlineOrbit items={planEntries} today={today} /> : null}
      </div> : null}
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

function ListSkeleton() {
  return (
    <div className="competition-grid" aria-busy="true" aria-label="正在加载竞赛数据">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-52 w-full rounded-xl" />
      ))}
    </div>
  );
}

export function PlanPage() {
  return (
    <div className="workspace-page">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="w-1.5 self-stretch min-h-10" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>
      <PlanSection />
    </div>
  );
}
