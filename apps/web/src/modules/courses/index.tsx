import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronDown, Plus, Search, SlidersHorizontal } from 'lucide-react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { courseLeverage, EXAMPLE_REVIEW_HOURS, matchCurriculum, policyRecords, reviewPriority, weightedScore, type CourseRecord, type CurriculumCourse } from '@hustorbit/rules';
import { useCandidates } from '@/app/ai-candidates';
import { describeError } from '@/app/api';
import { useBingyan } from '@/app/course-data';
import { currentTerm, semesterOfEnrollment, useApp, useData } from '@/app/store';
import { useAcademicCatalog } from '@/app/academic-data';
import { useNow } from '@/app/use-now';
import { BingyanStatus } from '@/components/BingyanStatus';
import { EmptyState, PageTitle, SectionCard, StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { SubNav } from '@/components/SubNav';
import { CourseEditor, semesterLabel, type EditorTarget } from './CourseEditor';
import { ReviewPlan } from './ReviewPlan';
import { CourseResources } from './CourseResources';
import { CourseRow, RESOURCE_LABEL, type Resource } from './CourseRow';

type Tab = 'current' | 'completed' | 'pending' | 'review';

function TermCaption() {
  const term = currentTerm();
  const year = Number(term.slice(0, 4));
  return <p className="mt-1 text-sm text-ink-2">{year} — {year + 1} 学年 · {term.endsWith('1') ? '秋' : '春'}季学期</p>;
}

function SyncPanel({ onChanged }: { onChanged: () => void }) {
  const { status, keyMasked, bindingPending, connect, disconnect } = useBingyan();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const connected = status === 'connected';

  async function changeBinding() {
    setError('');
    try {
      if (connected) await disconnect();
      else await connect(key);
      setKey('');
      onChanged();
    } catch (cause) { setError(describeError(cause)); }
  }

  return <div className="panel-box space-y-2 border border-line border-t-2 border-course bg-card p-4 sm:px-5">
    {connected ? <>
      <h2 className="text-base font-semibold">冰岩同步</h2>
      <BingyanStatus status={status} keyMasked={keyMasked} pending={bindingPending} onDisconnect={() => void changeBinding()} />
    </> : <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void changeBinding(); }}>
      <h2 className="text-xl font-semibold">连接冰岩</h2>
      <p className="text-sm text-ink-2">同步课表和已修课程，查看课程评价与资料。</p>
      {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
      <Label htmlFor="courses-key">冰岩 Key</Label>
      <Input id="courses-key" required value={key} type="password" autoComplete="off" disabled={bindingPending}
        onChange={(event) => { setKey(event.target.value); setError(''); }} />
      <Button className="w-full" type="submit" disabled={bindingPending}>{bindingPending ? '正在连接…' : error ? '重试连接' : '连接并同步'}</Button>
      <a className="inline-flex min-h-11 items-center text-sm underline underline-offset-4" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
    </form>}
    {error ? <p role="alert" className="wrap-anywhere text-sm text-destructive">{error}</p> : null}
  </div>;
}

export function CoursesPage({ view = 'current' }: { view?: 'current' | 'completed' | 'pending' | 'review' }) {
  const { target, profileRecord: record, localData, setReviewHours } = useApp();
  const { weeklyHours } = useCandidates();
  const defaultHours = weeklyHours ?? record?.weeklyHours;
  const hours = localData.reviewHours ?? defaultHours ?? EXAMPLE_REVIEW_HOURS;
  const { today } = useData();
  const now = useNow();
  const { status, courses, dismissed, syncedInProgress, feed, grades, draftCourses, removeManualCourse, dismissCourse, setExpectedScore, expectedScores, confirmCatalogCredits } = useBingyan();
  const { choices, details, policy, curriculum, published, assigned, modules, policies, general, memberships, precision } = useAcademicCatalog();
  const enrollmentYear = record?.enrollmentYear;
  const { pending, inProgress, completed, leverage, review, reviewById, weighted } = useMemo(() => {
    const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(enrollmentYear), { dismissed, syncedInProgress })
      .map((course) => ({ ...course, expectedScore: expectedScores[course.id] ?? course.expectedScore }));
    const eligible = policyRecords(matched, published, enrollmentYear);
    const review = reviewPriority(eligible, policy, {
      target, today, now, examMode: syncedInProgress, term: currentTerm(), weeklyHours: hours, improveCourses: record?.improveCourses,
    });
    const display = matched.sort((a, b) => b.credits - a.credits);
    const knownCodes = new Set(matched.map((course) => course.code).filter(Boolean));
    const knownNames = new Set(matched.map((course) => course.name.normalize('NFKC').replace(/\s/g, '').toLowerCase()));
    const pending = (curriculum?.courses ?? [])
      .filter((course) => !(course.code && knownCodes.has(course.code))
        && !knownNames.has(course.name.normalize('NFKC').replace(/\s/g, '').toLowerCase()))
      .sort((a, b) => (a.semester - b.semester) || (a.credits - b.credits));
    return {
      pending,
      inProgress: display.filter((course) => course.status === 'in_progress'),
      completed: display.filter((course) => course.status === 'completed'),
      leverage: courseLeverage(eligible, policy), review,
      reviewById: new Map(review.map((item) => [item.course.id, item])),
      weighted: weightedScore(eligible, policy).weighted,
    };
  }, [courses, dismissed, syncedInProgress, curriculum, assigned, modules, enrollmentYear, published, policy, target, expectedScores, today, now, hours, record?.improveCourses]);
  const connected = status === 'connected';
  const loading = feed.loading || draftCourses.loading || grades.loading || choices.loading || details.loading;
  const reliable = !loading && !feed.error && !feed.data?.stale && !draftCourses.error && !grades.error
    && !choices.error && !details.error && !memberships.error && !memberships.loading && !policies.loading && !policies.error
    && (Boolean(published) || (!general.error && !general.loading));

  const [params, setParams] = useSearchParams();
  const [completedQuery, setCompletedQuery] = useState('');
  const [currentQuery, setCurrentQuery] = useState('');
  const [pendingQuery, setPendingQuery] = useState('');
  const [completedTerm, setCompletedTerm] = useState('');
  const [currentSort, setCurrentSort] = useState<'default' | 'exam' | 'priority' | 'credits'>('default');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const requested = params.get('tab');
  const courseId = params.get('course');
  const newCourse = params.get('add') === 'new';
  const focused = courseId ? inProgress.find((course) => course.id === courseId || course.syncedId === courseId)
    ?? completed.find((course) => course.id === courseId || course.syncedId === courseId) : undefined;
  const tab: Tab = focused ? focused.status === 'completed' ? 'completed' : 'current'
    : requested === 'completed' ? 'completed'
      : view === 'completed' ? 'completed' : view === 'pending' ? 'pending' : view === 'review' ? 'review' : 'current';
  const [editor, setEditor] = useState<EditorTarget>();
  const [resource, setResource] = useState<Resource>();
  const [feedback, setFeedback] = useState('');
  const [pendingWeight, setPendingWeight] = useState<{ before: number | null; previous: typeof grades.data }>();
  const sheetTrigger = useRef<HTMLButtonElement | null>(null);
  const notice = useRef<HTMLDivElement>(null);
  const revealed = useRef<string | undefined>(undefined);
  const showNotice = useRef(false);

  // Consume entry actions once. A later refresh of grades or estimates must not reopen a collapsed course.
  useEffect(() => {
    if (revealed.current === location.key) return;
    if (newCourse) {
      revealed.current = location.key;
      sheetTrigger.current = null;
      setFeedback('');
      setEditor(tab === 'completed' ? 'completed' : 'current');
      return;
    }
    if (courseId && (loading || !focused)) return;
    if (requested === 'review' && loading) return;
    if (editor || resource) return;
    const frame = requestAnimationFrame(() => {
      revealed.current = location.key;
      if (showNotice.current) {
        showNotice.current = false;
        notice.current?.focus({ preventScroll: true });
        notice.current?.scrollIntoView({ block: 'start' });
      } else if (focused) {
        const row = document.getElementById(`course-${focused.id}`);
        const trigger = row?.querySelector<HTMLButtonElement>('button[aria-expanded]');
        const summary = trigger?.getClientRects().length ? trigger : null;
        if (summary?.getAttribute('aria-expanded') === 'false') summary.click();
        (summary ?? row)?.focus({ preventScroll: true });
        row?.scrollIntoView({ block: 'start' });
      } else if (requested) {
        const section = requested === 'sync' ? document.getElementById('courses-sync')
          : requested === 'review' ? document.getElementById('courses-review')
            : document.getElementById(`courses-${tab}`);
        if (requested === 'sync') (document.getElementById('courses-key') ?? section)?.focus({ preventScroll: true });
        if (requested === 'sync' || requested === 'review' || window.matchMedia('(min-width: 64rem)').matches) section?.scrollIntoView({ block: 'start' });
        else window.scrollTo(0, 0);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location.key, newCourse, courseId, requested, focused, tab, loading, editor, resource]);

  // saveGrade only schedules a reload. Report a difference after actual grades return, not a client-side guess.
  useEffect(() => {
    if (!pendingWeight || loading) return;
    if (reliable && grades.data && grades.data !== pendingWeight.previous && weighted !== null) {
      const before = pendingWeight.before?.toFixed(precision);
      const after = weighted.toFixed(precision);
      const change = before && before !== after ? `${before} → ${after}` : after;
      setFeedback((message) => `${message} 当前加权 ${change}`);
    }
    if (grades.error || grades.data !== pendingWeight.previous) setPendingWeight(undefined);
  }, [pendingWeight, reliable, loading, grades.data, grades.error, weighted, precision]);

  function restoreSheetFocus(event: Event) {
    const trigger = sheetTrigger.current;
    const element = trigger?.isConnected && trigger.getClientRects().length ? trigger : notice.current;
    if (!element) return;
    event.preventDefault();
    element.focus({ preventScroll: true });
  }

  function edit(value: EditorTarget, trigger: HTMLButtonElement) {
    sheetTrigger.current = trigger;
    setFeedback('');
    setPendingWeight(undefined);
    setEditor(value);
  }

  function closeEditor() {
    setEditor(undefined);
    if (newCourse) {
      const next = new URLSearchParams(params);
      next.delete('add');
      setParams(next, { replace: true });
    }
  }

  function saved(name: string, graded: boolean, more: boolean) {
    setFeedback(`《${name}》${graded ? '成绩已保存' : '已添加到在修课程'}`);
    setPendingWeight(graded && reliable ? { before: weighted, previous: grades.data } : undefined);
    if (more) return;
    showNotice.current = true;
    setEditor(undefined);
    sheetTrigger.current = null;
    navigate(graded ? '/app/courses/completed' : '/app/courses', { replace: true });
  }

  const actions = {
    status, removeManualCourse, dismissCourse, setExpectedScore, confirmCatalogCredits, edit,
    showResource(value: Resource, trigger: HTMLButtonElement) {
      sheetTrigger.current = trigger;
      setResource(value);
    },
    onDeleted(course: CourseRecord) {
      setFeedback(`已删除《${course.name}》${course.status === 'completed' && !course.assumed ? '的成绩' : ''}`);
      setPendingWeight(undefined);
      if (courseId) {
        showNotice.current = true;
        setParams({}, { replace: true });
      } else requestAnimationFrame(() => {
        notice.current?.focus({ preventScroll: true });
        notice.current?.scrollIntoView({ block: 'nearest' });
      });
    },
  };

  function listCaption(label: string, count: number, query: string, filter?: string) {
    return <h2 className="mt-4 text-sm text-ink-2 lg:hidden">
      {query ? `搜索结果 · ${count} 门` : `全部${label}课程`}{filter ? ` · ${filter}` : ''}
    </h2>;
  }

  function pendingList(all: CurriculumCourse[]) {
    const query = pendingQuery.normalize('NFKC').trim().toLowerCase();
    const list = !query ? all : all.filter((course) =>
      `${course.name} ${course.code} ${course.category}`.normalize('NFKC').toLowerCase().includes(query));
    return <section id="courses-pending">
      <SectionCard className="course-list" title={`未修课程　${list.length} 门`} accent="course">
        <div className="course-search mb-3">
          <Search aria-hidden className="size-5 lg:hidden" />
          <Input type="search" aria-label="搜索未修课程" placeholder="搜索课程名称或代码"
            className="h-12 border-line-strong bg-paper px-3 text-base" value={pendingQuery}
            onChange={(event) => setPendingQuery(event.target.value)} />
        </div>
        {listCaption('未修', list.length, query)}
        {list.length ? <ul className="divide-y divide-line">
          {list.map((course) => <li key={course.code || course.name}
            className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-4 lg:first:pt-1 lg:last:pb-1">
            <div className="course-summary min-w-0">
              <p className="wrap-anywhere text-base font-semibold">{course.name}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
                <span className="tabular">{course.credits} 学分</span>
                <span>{course.category}</span>
                <span className="meta-zh">
                  {course.semesterList?.length ? `第 ${course.semesterList.join('、')} 学期`
                    : course.semester ? `第 ${course.semester} 学期` : '学期未公布'}
                </span>
              </p>
            </div>
            <span className="hidden shrink-0 text-sm text-ink-2 lg:block">未修</span>
          </li>)}
        </ul> : loading ? <p role="status">正在读取培养方案…</p> : query
          ? <EmptyState title="没有符合条件的课程" description="换个课程名或课程代码试试" />
          : <EmptyState title="没有未修课程" description="培养方案里的课程都已修或在修" />}
      </SectionCard>
    </section>;
  }

  function courseList(kind: 'current' | 'completed', all: CourseRecord[]) {
    const current = kind === 'current';
    const query = (current ? currentQuery : completedQuery).normalize('NFKC').trim().toLowerCase();
    const terms = current ? [] : [...new Set(all.map((course) => course.term).filter((term): term is string => Boolean(term)))]
      .sort((a, b) => b.localeCompare(a));
    let list = !query ? all : all.filter((course) =>
      `${course.name} ${course.code} ${course.category}`.normalize('NFKC').toLowerCase().includes(query));
    if (!current && completedTerm) list = list.filter((course) => course.term === completedTerm);
    if (current && currentSort === 'exam') list = [...list].sort((a, b) => (a.examAt ?? '9999').localeCompare(b.examAt ?? '9999'));
    if (current && currentSort === 'priority') list = [...list].sort((a, b) => (reviewById.get(b.id)?.priority ?? 0) - (reviewById.get(a.id)?.priority ?? 0));
    if (current && currentSort === 'credits') list = [...list].sort((a, b) => b.credits - a.credits);
    const sortOptions = [
      { value: 'default', label: '默认顺序' },
      { value: 'exam', label: '考试时间' },
      { value: 'priority', label: '复习优先级' },
      { value: 'credits', label: '学分' },
    ];
    const termOptions = [{ value: '', label: '全部学期' },
      ...terms.map((term) => ({ value: term, label: semesterLabel(term) }))];
    const filterChoices = current ? sortOptions : termOptions;
    const filterValue = current ? currentSort : completedTerm;
    const filterLabel = filterChoices.find((option) => option.value === filterValue)?.label;
    const pickFilter = (value: string) => (current ? setCurrentSort(value as typeof currentSort) : setCompletedTerm(value));
    const filterMenu = <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className="h-12 shrink-0 gap-2 px-3">
          <SlidersHorizontal aria-hidden className="size-4" />
          <span className="max-w-28 truncate">{filterLabel}</span>
          <ChevronDown aria-hidden className="size-4 text-ink-2" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={filterValue} onValueChange={pickFilter}>
          {filterChoices.map((option) => <DropdownMenuRadioItem key={option.value} value={option.value}>{option.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>;
    return <section id={`courses-${kind}`}>
      <SectionCard className="course-list" title={`${current ? '在修' : '已修'}课程　${list.length} 门`} accent="course"
        actions={<Button size="sm" onClick={(event) => edit(kind, event.currentTarget)}>
          {current ? '添加课程' : '添加已修课程'}
        </Button>}>
        {current && connected && feed.data && !feed.data.term && !feed.data.schedule.length ? (
          <p className="mb-3 bg-course-soft px-3 py-2 text-sm">冰岩还没有你的课表。在 Houstoday App 的「设置 → 课表云同步」上传本学期课表后，这里会显示在修课程。</p>
        ) : null}
        <div className="course-search mb-3 flex items-center gap-2">
          <Search aria-hidden className="size-5 lg:hidden" />
          <Input type="search" aria-label={current ? '搜索在修课程' : '搜索已修课程'} placeholder="搜索课程名称或代码"
            className="h-12 min-w-0 flex-1 border-line-strong bg-paper px-3 text-base" value={current ? currentQuery : completedQuery}
            onChange={(event) => (current ? setCurrentQuery(event.target.value) : setCompletedQuery(event.target.value))} />
          <div className="hidden lg:block">{filterMenu}</div>
          <button type="button" aria-label="筛选" aria-haspopup="dialog" className="control-focus grid size-11 shrink-0 place-items-center lg:hidden"
            onClick={() => setFiltersOpen(true)}>
            <SlidersHorizontal aria-hidden className="size-5" />
          </button>
        </div>
        {listCaption(current ? '在修' : '已修', list.length, query,
          filterValue === filterChoices[0].value ? undefined : filterLabel)}
        <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>筛选{current ? '在修课程' : '已修课程'}</SheetTitle>
              <SheetDescription className="sr-only">排序与学期筛选</SheetDescription>
            </SheetHeader>
            <div className="space-y-3 px-4 pb-6">
              <Label>{current ? '排序' : '学期'}</Label>
              <div className="flex flex-wrap gap-2">
                {filterChoices.map((option) => <Button key={option.value} type="button" variant="choice"
                  aria-pressed={filterValue === option.value} className="h-auto min-h-11 px-3"
                  onClick={() => pickFilter(option.value)}>{option.label}</Button>)}
              </div>
              <Button type="button" className="w-full" onClick={() => setFiltersOpen(false)}>完成</Button>
            </div>
          </SheetContent>
        </Sheet>
        {list.length ? <ul className="divide-y divide-line">
          {list.map((course) => <CourseRow key={course.id} course={course} today={today} now={now} actions={actions}
            leverage={leverage[course.id]} review={reviewById.get(course.id)} />)}
        </ul> : loading ? <p role="status">正在读取课程…</p> : query
          ? <EmptyState title="没有符合条件的课程" description="换个课程名或课程代码试试" />
          : current ? <EmptyState title="还没有在修课程" description="同步冰岩课表或手动录入课程后查看" />
            : <EmptyState title="还没有已修课程" description="录入成绩后可查看加权和推免认定" />}
      </SectionCard>
    </section>;
  }

  const addKind = view === 'current' || view === 'completed' ? view : null;
  return <div className="courses-page space-y-4 lg:space-y-6">
    <header className="titled-subnav-header">
      <div className="hidden lg:block"><PageTitle accent="course" icon={<BookOpen />}>课程</PageTitle></div>
      <div className="flex w-full items-center justify-between gap-2 lg:hidden">
        <div>
          <h1 className="text-3xl font-bold">课程</h1>
          <TermCaption />
        </div>
        {addKind ? <button type="button" className="control-focus grid size-11 shrink-0 place-items-center rounded-[10px] bg-course text-white"
          aria-label={addKind === 'current' ? '添加课程' : '添加已修课程'} onClick={(event) => edit(addKind, event.currentTarget)}>
          <Plus aria-hidden className="size-7" strokeWidth={1.6} />
        </button> : null}
      </div>
      <SubNav group="courses" currentCount={loading ? undefined : inProgress.length} />
    </header>
    <div ref={notice} tabIndex={-1} className="space-y-2 empty:m-0">
      {feedback && !editor ? <p role="status" className="wrap-anywhere bg-course-soft p-3 text-sm text-course-ink">{feedback}</p> : null}
      {courseId && !focused && !loading ? <p role="status" className="text-sm text-ink-2">未找到这门课程，请核对课程或重新同步。</p> : null}
      {feed.error || feed.data?.stale ? <StateBanner kind={feed.error ? 'error' : 'warning'} title="冰岩同步未完成"
        description={feed.error || '正在显示上次同步的课程。'} action={<Button size="sm" disabled={feed.loading} onClick={feed.reload}>重试同步</Button>} /> : null}
      {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
        action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
      {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
        action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}
    </div>
    <div className="workspace-split">
      <div className="min-w-0 lg:space-y-4">
        {view === 'review'
          ? <section id="courses-review" tabIndex={-1}>
            <ReviewPlan review={review} loading={loading} hours={hours} now={now} onChange={setReviewHours} />
          </section>
          : view === 'pending' ? pendingList(pending) : courseList(view, view === 'completed' ? completed : inProgress)}
      </div>
      <div className="min-w-0 space-y-4">
        <section id="courses-sync" tabIndex={-1}>
          <SyncPanel onChanged={() => { setResource(undefined); setFeedback(''); }} />
        </section>
        {/* 桌面端复习规划放回右侧栏；手机端走「复习规划」页签，这里隐藏避免重复 */}
        {view === 'review' ? null : <section id="courses-review" className="hidden lg:block">
          <ReviewPlan review={review} loading={loading} hours={hours} now={now} onChange={setReviewHours} />
        </section>}
      </div>
    </div>
    {editor ? <CourseEditor target={editor} feedback={feedback} onClose={closeEditor} onSaved={saved} restoreFocus={restoreSheetFocus} /> : null}
    <Sheet open={Boolean(resource)} onOpenChange={(open) => { if (!open) setResource(undefined); }}>
      <SheetContent side="right" onCloseAutoFocus={restoreSheetFocus} className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-14">
          <SheetTitle>{resource ? `${resource.name} ${RESOURCE_LABEL[resource.mode]}` : '课程资料'}</SheetTitle>
          <SheetDescription className="sr-only">课程评价与资料</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {resource ? <CourseResources key={`${resource.id}:${resource.mode}`} id={resource.id} manual={resource.manual} mode={resource.mode} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}
