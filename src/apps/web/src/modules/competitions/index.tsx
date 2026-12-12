import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Search, X } from 'lucide-react';
import { cn } from 'cn';
import { Link, useLocation, useSearchParams } from 'react-router';
import { addDays, presentCompetition } from '@hustorbit/rules';
import type { Competition, RankedCompetition } from '@hustorbit/rules';
import { useApp, useData, usePlan, useProfile } from '@/app/store';
import { DataFreshness, EmptyState, PageHeader, Reveal, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { CompetitionCard } from './CompetitionCard';
import { CompetitionDetail } from './CompetitionDetail';
import { DeadlineOrbit } from './DeadlineOrbit';
import { LEVELS, isOpen, type LevelFilter } from './labels';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { uid } from '@/lib/format';
import { describeError, request, type PlanRecord, type PlanTask } from '@/app/api';
import { useResource } from '@/app/resources';
import { competitionFromAPI, rankingFromAPI, type CompetitionDetails, type CompetitionList } from '@/app/competition-data';
import { CompetitionLeads } from './CompetitionLeads';
import { FieldSelect } from '@/components/FieldSelect';

export function CompetitionsPage() {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const { has, toggle, loading: saving, error: favoriteError, reload: reloadFavorites } = usePlan();
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const requestedDetail = params.get('detail');
  const setQuery = (value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set('q', value); else next.delete('q');
    next.delete('detail');
    return next;
  }, { replace: true });
  const [settledQuery, setSettledQuery] = useState(query);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettledQuery(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);
  const [grade, setGrade] = useState('');
  const [team, setTeam] = useState('');
  const [recognition, setRecognition] = useState('');
  const [level, setLevel] = useState<LevelFilter>('全部');
  const [page, setPage] = useState<{ criteria: string; cursor: string }>({ criteria: '', cursor: '' });
  const criteria = new URLSearchParams();
  if (settledQuery.trim()) criteria.set('q', settledQuery.trim());
  if (grade) criteria.set('grade', grade);
  if (team) criteria.set('teamMode', team);
  if (level !== '全部') criteria.set('level', level);
  if (recognition) criteria.set('recognition', recognition);
  if (record) {
    criteria.set('college', record.college); criteria.set('major', record.major); criteria.set('cohort', String(record.targetCohort));
  }
  const criteriaKey = JSON.stringify([criteria.toString(), recommendationScope]);
  const cursor = page.criteria === criteriaKey ? page.cursor : '';
  if (cursor) criteria.set('cursor', cursor);
  const list = useResource<CompetitionList>(api, account ? `/competitions?${criteria}` : null, recommendationScope);
  const today = list.data?.asOf ?? catalog.today;
  const loading = account ? list.loading : catalog.loading;
  const error = account ? list.error : catalog.error;
  const reload = account ? list.reload : catalog.reload;
  // 排序、资格和理由都由服务端给出；公开浏览时只有目录字段。
  const ranked = useMemo<RankedCompetition[]>(() => {
    if (!account) return catalog.competitions.map((competition) => presentCompetition(competition, today));
    return (list.data?.groups ?? []).flatMap(({ items }) =>
      items.map((item) => presentCompetition(competitionFromAPI(item), today, rankingFromAPI(item))));
  }, [account, list.data, catalog.competitions, today]);
  const crawledAt = ranked.reduce((date, item) => item.competition.crawledAt > date ? item.competition.crawledAt : date, '');
  const openTotal = ranked.filter(isOpen).length;
  const keyword = query.trim().toLowerCase();
  const visible = account ? ranked : ranked.filter(({ competition }) =>
    (level === '全部' || competition.level === level) &&
    (!grade || competition.eligibleGrades.some((value) => value === grade)) &&
    (!team || (competition.teamModeKnown && competition.teamMode === team)) &&
    (!keyword || [competition.name, competition.organizer, competition.category, ...competition.tags]
      .some((value) => value.toLowerCase().includes(keyword))));
  const groups = { open: visible.filter(isOpen), upcoming: visible.filter((item) => item.status === 'upcoming'),
    unannounced: visible.filter((item) => item.status === 'unannounced'), closed: visible.filter((item) => item.status === 'closed') };
  const present = ranked.find((item) => item.competition.id === requestedDetail);
  const detailResource = useResource<CompetitionDetails>(account ? api : request, requestedDetail && !present
    ? `${account ? '' : '/content'}/competitions/${encodeURIComponent(requestedDetail)}` : null, recommendationScope);
  const detail = present ?? (detailResource.data
    ? presentCompetition(competitionFromAPI(detailResource.data), today, rankingFromAPI(detailResource.data)) : null);
  const openDetail = (item: RankedCompetition) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    next.set('detail', item.competition.id);
    return next;
  }, { replace: true });
  const closeDetail = () => setParams((previous) => {
    const next = new URLSearchParams(previous);
    next.delete('detail');
    return next;
  }, { replace: true });

  const card = (item: RankedCompetition) => (
    <CompetitionCard
      key={item.competition.id}
      item={item}
      inPlan={has(item.competition.id)}
      muted={item.status === 'closed'}
      personalized={account ? personalization && item.fit !== null : false}
      canSave={Boolean(account)}
      saving={saving}
      onToggle={() => void toggle(item.competition.id)}
      onOpen={() => openDetail(item)}
    />
  );

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <PageHeader
          title="比赛"
          accent="competition"
          variant="bar"

        />
        <div className="catalog-toolbar">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <LevelFilterBar value={level} onChange={setLevel} />
          {query || grade || team || recognition || level !== '全部' ? <Button size="sm" variant="ghost" onClick={() => { setLevel('全部'); setQuery(''); setGrade(''); setTeam(''); setRecognition(''); setPage({ criteria: '', cursor: '' }); }}>清除筛选</Button> : null}
        </div>
        <div className="grid gap-2 min-[360px]:grid-cols-2 xl:flex xl:flex-wrap">
          <div className="catalog-search min-w-0 min-[360px]:col-span-2 xl:flex-1"><Search aria-hidden="true" /><Input aria-label="搜索比赛" placeholder="搜索比赛、主办方或方向" value={query} onChange={(event) => setQuery(event.target.value)} />
            {query ? <button type="button" aria-label="清空搜索" onClick={() => setQuery('')}><X size={14} className="mx-auto" /></button> : null}
          </div>
          <FieldSelect className="xl:w-auto" label="按年级筛选" value={grade} onChange={setGrade}
            options={[{ value: '', label: '全部年级' }, ...['大一', '大二', '大三', '大四'].map((value) => ({ value, label: value }))]} />
          <FieldSelect className="xl:w-auto" label="按组队方式筛选" value={team} onChange={setTeam}
            options={[{ value: '', label: '全部组队方式' }, { value: 'solo', label: '个人' }, { value: 'team', label: '组队' }, { value: 'both', label: '个人或组队' }]} />
          {account ? <FieldSelect className="min-[360px]:col-span-2 xl:w-auto" label="按学院认定筛选" value={recognition} onChange={setRecognition}
            options={[{ value: '', label: '全部认定状态' }, { value: 'listed', label: '规则列明' }, { value: 'applicable', label: '满足条件可申请' },
              { value: 'excluded', label: '规则明确排除' }, { value: 'unverified', label: '待核实' }]} /> : null}
          {!account ? <Button asChild className="min-[360px]:col-span-2" size="sm" variant="outline"><Link to="/auth">登录保存计划</Link></Button> : null}
        </div>
        {loading || error || !crawledAt ? null : <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-3"><DataFreshness crawledAt={crawledAt} total={ranked.length} open={openTotal} /><span className="meta-zh" role="status">当前显示 {visible.length} 场</span></div>}
        </div>
      </div>

      {loading ? <ListSkeleton /> : null}
      {favoriteError ? <StateBanner kind="error" title="收藏操作失败" description={favoriteError}
        action={<Button size="sm" onClick={reloadFavorites}>刷新收藏</Button>} /> : null}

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
          title="没有符合条件的比赛"
          description="可切换其他级别，或显示全部"
          action={
            <Button size="sm" variant="outline" onClick={() => { setLevel('全部'); setQuery(''); setGrade(''); setTeam(''); setRecognition(''); setPage({ criteria: '', cursor: '' }); }}>
              显示全部
            </Button>
          }
        />
      ) : null}

      {!loading && !error && visible.length > 0 ? (
        <>
          <Reveal className="catalog-group">
            <GroupTitle title="可报名" count={groups.open.length} hint={personalization && account ? "按适合度排序" : "可查看报名入口"} />
            {groups.open.length > 0 ? (
              <div>{groups.open.map(card)}</div>
            ) : (
              <p className="competition-list-empty">该级别下暂无可报名的比赛</p>
            )}
          </Reveal>

          <Reveal className="catalog-group" delay={0.05}>
            <GroupTitle title="即将开放报名" count={groups.upcoming.length} hint="以官方时间为准" />
            {groups.upcoming.length > 0 ? (
              <div>{groups.upcoming.map(card)}</div>
            ) : (
              <p className="competition-list-empty">该级别下暂无即将开放报名的比赛</p>
            )}
          </Reveal>

          {groups.unannounced.length > 0 ? <Reveal className="catalog-group">
            <GroupTitle title="报名时间待公布" count={groups.unannounced.length} hint="关注官方公告" />
            <div>{groups.unannounced.map(card)}</div>
          </Reveal> : null}
          <Reveal className="catalog-group" delay={0.1}>
            <details className="group">
              <summary className="catalog-group-heading cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <ChevronRight className="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
                <h2 className="text-sm font-medium">已截止</h2>
                <Badge variant="secondary">{groups.closed.length} 场</Badge>
                <span className="text-xs text-muted-foreground">保留供对比参考</span>
              </summary>
              {groups.closed.length > 0 ? (
                <div>{groups.closed.map(card)}</div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">该级别下暂无已截止的比赛</p>
              )}
            </details>
          </Reveal>
        </>
      ) : null}

      {requestedDetail && !detail ? (detailResource.loading ? <p role="status">正在读取比赛…</p> : detailResource.error ?
        <p role="alert">{detailResource.error} <Button size="sm" onClick={detailResource.reload}>重试</Button></p> : null) : null}
      {account && (cursor || list.data?.nextCursor) ? <div className="flex gap-2">
        {cursor ? <Button variant="outline" onClick={() => setPage({ criteria: criteriaKey, cursor: '' })}>返回第一页</Button> : null}
        {list.data?.nextCursor ? <Button variant="outline" onClick={() => setPage({ criteria: criteriaKey, cursor: list.data?.nextCursor ?? '' })}>下一页</Button> : null}
      </div> : null}
      {account ? <CompetitionLeads /> : null}
      <CompetitionDetail
        item={detail}
        open={Boolean(requestedDetail && detail)}
        inPlan={detail ? has(detail.competition.id) : false}
        onToggle={() => {
          if (detail) void toggle(detail.competition.id);
        }}
        onClose={closeDetail}
      />
    </div>
  );
}

export function PlanPage() {
  const { items, loading, error, reload, toggle } = usePlan();
  const { today } = useData();
  const { hash } = useLocation();
  useEffect(() => {
    if (!loading && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [loading, hash]);
  const planEntries = items.map((competition) => ({
    competition,
    closed: competition.status === 'closed' || competition.registrationEnd < today,
  }));
  return (
    <div className="space-y-6">
      <PageHeader
        title="备战计划"
        accent="competition"
        variant="bar"
      />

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

      {!loading && !error && planEntries.length > 0 ? <DeadlineOrbit items={planEntries} today={today} /> : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState title="计划里还没有比赛" description="在比赛页点击「加入计划」后开始"
          action={<Button asChild><Link to="/app/competitions">去看比赛</Link></Button>} />
      ) : null}
      {items.map((competition) => <PlanItem key={competition.id} competition={competition}
        onRemove={() => void toggle(competition.id)} />)}
    </div>
  );
}

function PlanItem({ competition, onRemove }: { competition: Competition; onRemove: () => void }) {
  const { api, account, planningRevision } = useApp();
  const path = `/plans/${encodeURIComponent(competition.id)}`;
  const plan = useResource<PlanRecord>(api, path, account ? `${account.id}:${planningRevision}` : null);
  const [saved, setSaved] = useState<{ record: PlanRecord; revision: number }>();
  const [draft, setDraft] = useState<{ tasks: PlanTask[]; updatedAt: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const record = saved?.revision === planningRevision ? saved.record : plan.data;
  const tasks = draft?.tasks ?? record?.tasks ?? [];

  function writeDraft(next: PlanTask[]) {
    if (record) setDraft({ tasks: next, updatedAt: draft?.updatedAt ?? record.updatedAt });
  }
  const done = tasks.filter((task) => task.done).length;
  const percent = tasks.length ? Math.round(100 * done / tasks.length) : 0;

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const next = await api<PlanRecord>(`${path}/tasks`, { method: 'PUT', body: draft });
      setSaved({ record: next, revision: planningRevision });
      setDraft(null);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  async function acknowledge() {
    setBusy(true);
    setError('');
    try {
      await api<void>(`${path}/acknowledge`, { method: 'POST' });
      setSaved(undefined);
      plan.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  function edit(id: string, patch: Partial<PlanTask>) {
    writeDraft(tasks.map((task) => task.id === id ? { ...task, ...patch } : task));
  }

  function suggest() {
    const anchor = record?.officialNodes.find((node) => node.date === competition.registrationEnd && node.date);
    const targets = [{ title: '核对报名资格与材料', offset: -7 }, { title: '完成报名', offset: 0 }];
    writeDraft(targets.map(({ title, offset }) => ({
      id: uid(), title, done: false, affectedBy: anchor?.id ?? null,
      dueDate: anchor?.date ? addDays(anchor.date, offset) : null,
    })));
  }

  return (
    <div id={competition.id} className="scroll-mt-18"><SectionCard title={competition.name}
      description={competition.registrationEnd ? `报名截止 ${competition.registrationEnd}` : '报名截止时间待公布'}
      accent="competition" actions={<Button variant="ghost" size="sm" onClick={onRemove}>移出计划</Button>}>
      {plan.loading && !record ? <p role="status">正在读取计划…</p> : null}
      {plan.error ? <p role="alert">{plan.error} <Button variant="outline" size="sm" onClick={plan.reload}>重试</Button></p> : null}
      {record ? <div className="space-y-4">
        {record.officialNodes.some((node) => node.changed) ? <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">官方节点时间有变化</Badge>
          <Button size="sm" variant="outline" disabled={busy || draft !== null} onClick={() => void acknowledge()}>确认已查看</Button>
        </div> : null}
        {record.officialNodes.length ? <details className="space-y-2">
          <summary className="cursor-pointer text-sm">官方节点（{record.officialNodes.length}）</summary>
          <ul className="space-y-1 text-sm">
            {record.officialNodes.map((node) => <li key={node.id}>{node.label} · {node.date ?? '待公布'}
              {node.changed ? <Badge className="ml-2" variant="outline">时间有变化</Badge> : null}</li>)}
          </ul>
        </details> : <p className="text-sm text-muted-foreground">暂无已公布节点</p>}
        <div className="flex items-center gap-3">
          <Progress value={percent} aria-label={`完成度 ${percent}%`} />
          <span className="shrink-0 text-sm">已完成 {done}/{tasks.length}</span>
        </div>
        <div className="space-y-2">
          {tasks.map((task, index) => <div key={task.id} className="flex flex-wrap items-center gap-2">
            <Label className="min-h-9 gap-2">
              <input type="checkbox" className="size-4" aria-label={`完成 ${task.title || index + 1}`} checked={task.done} disabled={busy}
                onChange={(event) => edit(task.id, { done: event.target.checked })} />
              <span className={cn('text-sm', task.done && 'text-muted-foreground line-through')}>{task.title || `任务 ${index + 1}`}</span>
            </Label>
            <Input aria-label={`任务 ${index + 1} 标题`} className="min-w-32 flex-1" value={task.title} maxLength={100}
              disabled={busy} onChange={(event) => edit(task.id, { title: event.target.value })} />
            <Input type="date" aria-label={`任务 ${index + 1} 日期`} className="w-auto" value={task.dueDate ?? ''}
              disabled={busy} onChange={(event) => edit(task.id, { dueDate: event.target.value || null })} />
            {task.affectedBy && record.officialNodes.some((node) => node.id === task.affectedBy && node.changed)
              ? <Badge variant="outline">核对关联节点</Badge> : null}
            <Button variant="ghost" size="icon-sm" aria-label={`删除任务 ${task.title || index + 1}`} disabled={busy}
              onClick={() => writeDraft(tasks.filter((item) => item.id !== task.id))}><X /></Button>
          </div>)}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => writeDraft([...tasks, {
            id: uid(), title: '', dueDate: null, done: false, affectedBy: null,
          }])}>新增任务</Button>
          {tasks.length === 0 ? <Button size="sm" variant="outline" disabled={busy} onClick={suggest}>生成建议任务</Button> : null}
          {draft ? <><Button size="sm" disabled={busy || tasks.some((task) => !task.title.trim())} onClick={() => void save()}>保存任务</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => { setDraft(null); setSaved(undefined); setError(''); plan.reload(); }}>取消</Button></> : null}
        </div>
      </div> : null}
    </SectionCard></div>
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
    <div className="catalog-group-heading">
      <h2 className="h3">{title}</h2>
      <span className="meta-zh tabular">{count} 场</span>
      <span className="meta-zh">{hint}</span>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-2" aria-busy="true" aria-label="正在加载竞赛数据">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-24 w-full" />
      ))}
    </div>
  );
}
