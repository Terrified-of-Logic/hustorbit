import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, MoreHorizontal } from 'lucide-react';
import { Link } from 'react-router';
import { addDays, courseLeverage, currentSemester, diffDays, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord, CurriculumCourse, Difficulty } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { currentTerm, useBingyan, useData, useProfile, useSettings } from '@/app/store';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { dateTime, shortDate, signed } from '@/lib/format';
import { CourseCard, MissingGradeBadge } from './CourseCard';
import { GradeImport } from './GradeImport';
import { CourseResources, CourseSearch } from './CourseResources';

const CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const DIFFICULTIES: Difficulty[] = ['吃力', '正常', '轻松'];
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日'];
const TERM_PATTERN = /^\d{4}[12]$/;

type ResourceMode = 'evaluation' | 'materials' | 'credits';

function CourseEditor({ course, onDone }: { course?: CourseRecord; onDone: () => void }) {
  const { addManualCourse, saveGrade, removeManualCourse } = useBingyan();
  const [name, setName] = useState(course?.name ?? '');
  const [credits, setCredits] = useState(course?.credits ? String(course.credits) : '');
  const [category, setCategory] = useState<CourseCategory>(course?.categoryKnown === false ? '必修' : course?.category ?? '必修');
  const [score, setScore] = useState(course?.score == null ? '' : String(course.score));
  const [term, setTerm] = useState(course?.term || currentTerm());
  const [code, setCode] = useState(course?.code ?? '');
  const [retake, setRetake] = useState(course?.retake ?? false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  return <form className="space-y-3" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const input = { name, credits: Number(credits), category, score: score === '' ? null : Number(score), term,
      courseCode: code, courseId: course?.syncedId, retake };
    try {
      if (course?.gradeId) await saveGrade(input, course.gradeId);
      else {
        await addManualCourse(input);
        if (course?.source === 'manual') await removeManualCourse(course.id);
      }
      onDone();
      setMessage('已保存课程');
      if (!course) { setName(''); setCredits(''); setScore(''); setCode(''); setRetake(false); }
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-3">
      <Label className="flex flex-col items-start gap-1">课程名<Input required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} /></Label>
      <Label className="flex flex-col items-start gap-1">学分<Input required type="number" min={0.5} max={10} step="any" value={credits} onChange={(event) => setCredits(event.target.value)} /></Label>
      <Label className="flex flex-col items-start gap-1">成绩<Input required={Boolean(course)} type="number" min={0} max={100} step="any" value={score} onChange={(event) => setScore(event.target.value)} placeholder={course ? '' : '留空表示在修'} /></Label>
      <Label className="flex flex-col items-start gap-1">学期<Input required pattern="[0-9]{4}[12]" value={term} onChange={(event) => setTerm(event.target.value)} title="四位学年起始年份加学期号，例如 20261" /></Label>
      <Label className="flex flex-col items-start gap-1">课程代码<Input value={code} onChange={(event) => setCode(event.target.value)} /></Label>
      <Label className="flex flex-col items-start gap-1">类别<select className="rounded-none border border-input bg-background px-2 py-1" value={category}
        onChange={(event) => setCategory(event.target.value as CourseCategory)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></Label>
      <Label className="flex items-center gap-2"><input type="checkbox" className="size-6" checked={retake} onChange={(event) => setRetake(event.target.checked)} /> 重修</Label>
    </fieldset>
    <Button size="sm" disabled={busy}>{course ? '保存成绩' : '添加课程'}</Button>
    {message ? <p role="status" className="text-sm">{message}</p> : null}
  </form>;
}

function weekOfTerm(term: { weeks: number; startDate?: string } | null | undefined, today: string) {
  if (!term?.startDate) return 1;
  return Math.min(term.weeks, Math.max(1, Math.floor(diffDays(today, term.startDate) / 7) + 1));
}

function hasTerm(term?: string) {
  return Boolean(term && TERM_PATTERN.test(term));
}

function normalizedCourseName(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

function termLabel(term?: string) {
  if (!term) return '';
  if (!TERM_PATTERN.test(term)) return term;
  const year = Number(term.slice(0, 4));
  return `${year}–${year + 1} ${term[4] === '1' ? '秋季' : '春季'}`;
}

function GroupTitle({ title, count, hint, badge }: { title: string; count: string; hint?: string; badge?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="text-sm font-medium">{title}</h2>
      <Badge variant="secondary">{count}</Badge>
      {badge}
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </div>
  );
}

export function CoursesPage() {
  const { target } = useSettings();
  const {
    status, keyMasked, updatedAt, courses, connect, disconnect, bindingPending,
    removeManualCourse, setDifficulty, feed, grades, terms, termId, setTermId,
  } = useBingyan();
  const { record, profile } = useProfile();
  const { policy, curriculum, published, details } = useAcademicCatalog();
  const { today } = useData();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [editor, setEditor] = useState<CourseRecord>();
  const [resource, setResource] = useState<{ id: string; name: string; mode: ResourceMode }>();
  const [showUnscheduled, setShowUnscheduled] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(false);

  const displayCourses = matchCurriculum(courses, curriculum);
  const eligibleCourses = policyRecords(displayCourses, published, record?.enrollmentYear);
  const leverage = courseLeverage(eligibleCourses, policy);
  const review = reviewPriority(eligibleCourses, policy, { target });

  const moduleByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const module of details.data?.modules ?? []) {
      for (const course of module.courses) {
        if (course.crossListed) continue;
        if (!map.has(course.code)) map.set(course.code, module.name);
      }
    }
    return map;
  }, [details.data]);

  const term = feed.data?.term;
  useEffect(() => {
    if (resource) document.getElementById('course-resources')?.scrollIntoView({ block: 'start' });
  }, [resource]);
  const week = weekOfTerm(term, today);
  const weekLessons = (feed.data?.schedule ?? []).flatMap((course) => (course.lessons ?? [])
    .filter((lesson) => lesson.weeks.includes(week))
    .map((lesson) => ({ course, lesson })))
    .sort((left, right) => left.lesson.weekday - right.lesson.weekday || left.lesson.startPeriod - right.lesson.startPeriod);
  const weekPeriods = weekLessons.reduce((sum, item) => sum + item.lesson.endPeriod - item.lesson.startPeriod + 1, 0);
  const weekCourses = new Set(weekLessons.map((item) => item.course.id)).size;
  const weekStart = term?.startDate ? addDays(term.startDate, (week - 1) * 7) : undefined;
  const weekEnd = weekStart ? addDays(weekStart, 6) : undefined;
  const weekEvents = (feed.data?.events ?? []).filter((item) =>
    weekStart && weekEnd ? item.date >= weekStart && item.date <= weekEnd : false);
  const syncing = status === 'connected' && feed.loading;

  const termCode = currentTerm();
  const semesterNow = record?.enrollmentYear
    ? Math.max(1, (Number(termCode.slice(0, 4)) - record.enrollmentYear) * 2 + Number(termCode[4]))
    : profile ? currentSemester(profile.grade) : 1;
  const inProgress = displayCourses.filter((course) => course.status === 'in_progress');
  const completed = displayCourses.filter((course) => course.status === 'completed');
  const currentCompleted = completed.filter((course) => course.term === termCode);
  const pastCompleted = completed.filter((course) => course.term !== termCode);
  const unscheduledCompleted = pastCompleted.filter((course) => !hasTerm(course.term));
  const visibleCompleted = showUnscheduled ? pastCompleted : pastCompleted.filter((course) => hasTerm(course.term));
  const completedCurrentNames = new Set(currentCompleted.map((course) => normalizedCourseName(course.name)));

  const examEntries = useMemo(() => {
    if (!term?.startDate) return [];
    return (feed.data?.exams ?? []).flatMap((exam) => {
      if (exam.term !== term.id) return [];
      return exam.lessons.flatMap((lesson) => lesson.weeks.map((examWeek) => {
        const date = addDays(term.startDate!, (examWeek - 1) * 7 + lesson.weekday - 1);
        return { key: `${exam.id}-${examWeek}-${lesson.weekday}-${lesson.startPeriod}`, name: exam.name, date, days: diffDays(date, today), lesson };
      }));
    }).filter((item) => item.days >= 0 && !completedCurrentNames.has(normalizedCourseName(item.name)))
      .sort((left, right) => left.date.localeCompare(right.date) || left.lesson.startPeriod - right.lesson.startPeriod);
  }, [feed.data, term, today, currentCompleted]);

  const endedGroups = useMemo(() => {
    const groups: { key: string; term: string; courses: CourseRecord[]; unscheduled?: boolean }[] = [];
    const byTerm = new Map<string, CourseRecord[]>();
    for (const course of visibleCompleted) {
      if (!hasTerm(course.term)) continue;
      const list = byTerm.get(course.term!) ?? [];
      list.push(course);
      byTerm.set(course.term!, list);
    }
    for (const [termId, list] of [...byTerm.entries()].sort(([left], [right]) => right.localeCompare(left))) {
      groups.push({ key: termId, term: termId, courses: [...list].sort((left, right) => left.name.localeCompare(right.name, 'zh')) });
    }
    if (showUnscheduled && unscheduledCompleted.length) {
      groups.push({ key: 'unscheduled', term: '', courses: [...unscheduledCompleted].sort((left, right) => left.name.localeCompare(right.name, 'zh')), unscheduled: true });
    }
    return groups;
  }, [visibleCompleted, unscheduledCompleted, showUnscheduled]);

  const takenCodes = new Set(displayCourses.map((course) => course.code).filter(Boolean));
  const takenNames = new Set(displayCourses.map((course) => normalizedCourseName(course.name)));
  const futureCourses = curriculum.courses.filter((course) =>
    !takenCodes.has(course.code) && !takenNames.has(normalizedCourseName(course.name)));
  const assignedFuture = futureCourses.filter((course) => course.semester > semesterNow && course.semester <= 8);
  const unassignedFuture = futureCourses.filter((course) => !(course.semester >= 1 && course.semester <= 8));
  const hasUnscheduled = unscheduledCompleted.length > 0 || unassignedFuture.length > 0;
  const futureGroups = useMemo(() => {
    const groups: { key: string; semester: number | null; courses: CurriculumCourse[] }[] = [];
    for (let semester = 1; semester <= 8; semester += 1) {
      const list = assignedFuture.filter((course) => course.semester === semester);
      if (list.length) groups.push({ key: String(semester), semester, courses: list });
    }
    if (showUnscheduled && unassignedFuture.length) {
      groups.push({ key: 'unscheduled', semester: null, courses: unassignedFuture });
    }
    return groups;
  }, [assignedFuture, unassignedFuture, showUnscheduled]);
  const futureCount = showUnscheduled ? assignedFuture.length + unassignedFuture.length : assignedFuture.length;
  const futureCredits = (showUnscheduled ? [...assignedFuture, ...unassignedFuture] : assignedFuture)
    .reduce((sum, course) => sum + course.credits, 0);
  const endedCount = visibleCompleted.length;
  const currentCount = inProgress.length + currentCompleted.length;

  async function changeBinding(value?: string) {
    setError('');
    try {
      if (value === undefined) await disconnect();
      else await connect(value);
      setKey('');
      setResource(undefined);
    } catch (cause) { setError(describeError(cause)); }
  }

  function openTools(target = 'course-tools') {
    setToolsOpen(true);
    requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }));
  }

  function openEditor(course: CourseRecord) {
    setEditor(course);
    setToolsOpen(true);
    requestAnimationFrame(() => document.getElementById('course-editor')?.scrollIntoView({ block: 'start' }));
  }

  function removeCourse(course: CourseRecord) {
    if (!window.confirm(`删除「${course.name}」？`)) return;
    setGradeError('');
    void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
  }

  function openResource(course: CourseRecord, mode: ResourceMode) {
    setToolsOpen(true);
    setResource({ id: course.syncedId!, name: course.name, mode });
  }

  function courseActions(course: CourseRecord) {
    const missing = course.status === 'completed' && course.score === null;
    const canResource = Boolean(course.syncedId) && status === 'connected';
    return <>
      {canResource ? <Button size="sm" variant="outline"
        onClick={() => openResource(course, 'evaluation')}>
        查看评价
      </Button> : null}
      <Button size="sm" variant={missing ? 'default' : 'outline'} onClick={() => openEditor(course)}>
        {missing ? '补录成绩' : course.score === null ? '录入成绩' : '编辑成绩'}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="ghost" aria-label={`${course.name} 更多操作`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {canResource ? <>
            <DropdownMenuItem onSelect={() => openResource(course, 'materials')}>
              1037wiki 资料
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => openResource(course, 'credits')}>
              核对学分
            </DropdownMenuItem>
          </> : null}
          {course.status === 'in_progress' && course.credits > 0 ? <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>吃力程度</DropdownMenuLabel>
            {DIFFICULTIES.map((item) => (
              <DropdownMenuItem key={item} onSelect={() => setDifficulty(course.id, item)}>
                <Check className={course.difficulty === item || (!course.difficulty && item === '正常') ? 'size-3.5' : 'size-3.5 opacity-0'} />
                {item}
              </DropdownMenuItem>
            ))}
          </> : null}
          {course.source === 'manual' ? <>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive-ink" onSelect={() => removeCourse(course)}>
              删除课程
            </DropdownMenuItem>
          </> : null}
        </DropdownMenuContent>
      </DropdownMenu>
    </>;
  }

  function renderCourse(course: CourseRecord) {
    const moduleName = course.code ? moduleByCode.get(course.code) : undefined;
    const missing = course.status === 'completed' && course.score === null;
    const meta = [
      course.instructor ?? '',
      course.credits > 0 ? `${course.credits} 学分` : '学分待确认',
      course.categoryKnown === false ? '类别待核对' : course.category,
      termLabel(course.term) || '学期待确认',
      course.score !== null ? `${course.score} 分` : '',
      moduleName ? `模块：${moduleName}` : '',
    ].filter(Boolean);
    const sessions = course.status === 'in_progress'
      ? (feed.data?.schedule ?? [])
        .filter((item) => normalizedCourseName(item.name) === normalizedCourseName(course.name))
        .flatMap((item) => item.lessons ?? [])
      : [];
    const firstSession = sessions[0];
    const sessionHint = firstSession
      ? `本周 ${sessions.length} 次课 · 周${WEEKDAYS[firstSession.weekday - 1]} 第 ${firstSession.startPeriod}–${firstSession.endPeriod} 节`
      : '本周暂无课';
    const hint = course.status === 'in_progress'
      ? (leverage[course.id] > 0
        ? `每提高 1 分，总加权 ${signed(leverage[course.id] / 10)} · ${sessionHint}`
        : sessionHint)
      : undefined;
    return <CourseCard key={course.id} name={course.name} meta={meta}
      badge={missing ? <MissingGradeBadge /> : undefined}
      hint={hint} tone={missing ? 'missing' : 'course'}>
      {courseActions(course)}
    </CourseCard>;
  }

  function renderFutureCourse(course: CurriculumCourse) {
    const moduleName = moduleByCode.get(course.code);
    const scheduled = course.semester >= 1 && course.semester <= 8;
    const meta = [
      `${course.credits} 学分`,
      course.category,
      scheduled ? '' : '学期待定',
      moduleName ? `模块：${moduleName}` : '',
    ].filter(Boolean);
    return <CourseCard key={course.code} name={course.name} meta={meta} />;
  }

  function endedHint(coursesInGroup: CourseRecord[]) {
    const credits = coursesInGroup.reduce((sum, course) => sum + course.credits, 0);
    const missing = coursesInGroup.filter((course) => course.score === null).length;
    return [
      credits > 0 ? `共 ${Number(credits.toFixed(1))} 学分` : '',
      missing ? `${missing} 门待补录` : '',
    ].filter(Boolean).join(' · ');
  }

  function futureHint(coursesInGroup: CurriculumCourse[]) {
    const credits = coursesInGroup.reduce((sum, course) => sum + course.credits, 0);
    return `待修 ${Number(credits.toFixed(1))} 学分`;
  }

  return <div className="space-y-6">
    <PageHeader title="课程" description="看本学期课、考试和待修课程" accent="course" variant="bar"
      actions={<div className="flex flex-wrap gap-2">
        {status === 'connected'
          ? <Button size="sm" variant="outline" disabled={feed.loading} onClick={feed.reload}>{feed.loading ? '刷新中…' : '刷新课表'}</Button>
          : <Button size="sm" variant="outline" onClick={() => openTools('bingyan-connection')}>连接冰岩</Button>}
        <Button size="sm" variant="outline" onClick={() => openTools()}>课程工具</Button>
      </div>} />

    <Tabs defaultValue="current" className="gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="current" className="data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:after:absolute data-[state=active]:after:inset-x-2 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:bg-ink">本学期<span className="text-xs tabular text-current opacity-70">{currentCount}</span></TabsTrigger>
          <TabsTrigger value="ended" className="data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:after:absolute data-[state=active]:after:inset-x-2 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:bg-ink">已结束<span className="text-xs tabular text-current opacity-70">{endedCount}</span></TabsTrigger>
          <TabsTrigger value="future" className="data-[state=active]:bg-card data-[state=active]:text-ink data-[state=active]:after:absolute data-[state=active]:after:inset-x-2 data-[state=active]:after:bottom-0 data-[state=active]:after:h-0.5 data-[state=active]:after:bg-ink">未来课程<span className="text-xs tabular text-current opacity-70">{futureCount}</span></TabsTrigger>
        </TabsList>
        {hasUnscheduled ? <Label className="flex min-h-11 items-center gap-2 font-normal">
          <input type="checkbox" className="size-6 accent-course" checked={showUnscheduled}
            onChange={(event) => setShowUnscheduled(event.target.checked)} />
          显示未排学期的课程
        </Label> : null}
      </div>

      {gradeError ? <StateBanner kind="error" title="操作失败" description={gradeError} /> : null}
      {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
        action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}
      {feed.error || terms.error ? <StateBanner kind="error" title="课表读取失败" description={feed.error ?? terms.error ?? ''}
        action={<Button size="sm" onClick={() => { feed.reload(); terms.reload(); }}>重试</Button>} /> : null}
      {feed.data?.notice ? <StateBanner kind="info" title="课表同步受限"
        description={`${feed.data.notice.code === 'BINGYAN_RATE_LIMITED' ? '请求过于频繁' : '冰岩暂时连不上'}，当前显示上次同步的结果`} /> : null}

      <TabsContent value="current">
        {weekLessons.length || weekEvents.length ? <div className="border-y border-line py-2">
          <details className="group">
            <summary className="flex cursor-pointer flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="text-sm font-medium tabular">第 {week} 周</span>
              <span className="meta-zh">本周 {weekCourses} 门课 {weekPeriods} 节</span>
              <span className="meta-zh underline underline-offset-2 group-open:hidden">展开课表</span>
              <span className="meta-zh hidden underline underline-offset-2 group-open:inline">收起课表</span>
            </summary>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2">
              {weekLessons.map(({ course, lesson }) => <li key={`${course.id}-${lesson.weekday}-${lesson.startPeriod}`} className="text-xs text-ink-2">
                周{WEEKDAYS[lesson.weekday - 1]} · {course.name} 第 {lesson.startPeriod}–{lesson.endPeriod} 节{lesson.location ? ` · ${lesson.location}` : ''}
              </li>)}
              {weekEvents.map((event, index) => <li key={`event-${index}`} className="text-xs text-ink-2">
                {shortDate(event.date)} · 第 {event.period} 节 · {event.name}{event.content ? ` · ${event.content}` : ''}
              </li>)}
            </ul>
          </details>
        </div> : null}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="order-2 space-y-6 lg:order-1">
            <section className="space-y-3" aria-label="本学期在修课程">
              <GroupTitle title="在修课程" count={`${inProgress.length} 门`} />
              {inProgress.length ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{inProgress.map(renderCourse)}</div>
                : syncing ? <p role="status" className="text-sm">正在同步课表…</p>
                  : <EmptyState title="本学期还没有在修课程" description="同步冰岩课表或手动添加课程后显示"
                    action={<Button size="sm" variant="outline" onClick={() => openTools('course-editor')}>手动添加课程</Button>} />}
              {currentCompleted.length ? <div className="space-y-3 pt-2">
                <GroupTitle title="本学期已出分" count={`${currentCompleted.length} 门`} />
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">{currentCompleted.map(renderCourse)}</div>
              </div> : null}
            </section>
          </div>

          <aside className="order-1 space-y-6 lg:order-2">
            {examEntries.length ? <SectionCard title="本学期考试" description="时间按课表推算，考场以教务处通知为准" accent="course" className="bg-warning-soft/45">
              <ul className="divide-y">
                {examEntries.map((entry) => <li key={entry.key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 text-sm">
                  <span className="font-medium">{entry.name}</span>
                  <span className="text-xs text-muted-foreground tabular">
                    {shortDate(entry.date)} 周{WEEKDAYS[entry.lesson.weekday - 1]} 第 {entry.lesson.startPeriod}–{entry.lesson.endPeriod} 节
                    {entry.lesson.location && entry.lesson.location !== '未公开考场' ? ` ${entry.lesson.location}` : ''}
                  </span>
                  <span className={entry.days === 0 ? 'font-medium text-warning-ink tabular' : 'text-ink-2 tabular'}>
                    {entry.days === 0 ? '今天' : `剩 ${entry.days} 天`}
                  </span>
                </li>)}
              </ul>
            </SectionCard> : null}

            <SectionCard title="复习规划" accent="course" description="优先复习这几门">
              {review.length ? <ul className="divide-y">{review.map((item) => <li key={item.course.id} className="py-2 text-sm">
                <span className="font-medium">{item.course.name}</span> 建议投入 {item.suggestedDays} 天 占本学期 {Math.round(item.weight * 100)}% 估计 {Math.round(item.estimate)} 分 {item.risk}风险
              </li>)}</ul> : <p className="text-sm text-muted-foreground">先核对在修课程的学分</p>}
            </SectionCard>
          </aside>
        </div>
      </TabsContent>

      <TabsContent value="ended" className="space-y-6">
        {endedGroups.length ? endedGroups.map((group) => <section key={group.key} className="space-y-3" aria-label={group.unscheduled ? '未排学期的已修课程' : `${termLabel(group.term)}已结束课程`}>
          <GroupTitle title={group.unscheduled ? '未排学期' : termLabel(group.term)} count={`${group.courses.length} 门`}
            hint={endedHint(group.courses)} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.courses.map(renderCourse)}</div>
        </section>) : grades.loading ? <p role="status" className="text-sm">正在读取成绩…</p>
          : <EmptyState title="还没有已结束的课程" description="录入或导入成绩后按学期归到这里"
            action={<Button size="sm" variant="outline" onClick={() => openTools('course-editor')}>录入成绩</Button>} />}
      </TabsContent>

      <TabsContent value="future" className="space-y-6">
        {details.loading ? <p role="status">正在读取培养方案…</p> : null}
        {details.error && !details.data ? <StateBanner kind="error" title="培养方案读取失败" description={details.error}
          action={<Button size="sm" onClick={details.reload}>重试</Button>} /> : null}
        {!details.loading && !details.error && !details.data ? <EmptyState title="还没有培养方案" description="在学业页确认适用培养方案后查看未来课程" /> : null}
        {!details.loading && !details.data ? <EmptyState title="还没有适用培养方案" description="去学业页选择方案后，这里会列出待修课程"
          action={<Button asChild size="sm" variant="outline"><Link to="/app/academic">去学业页</Link></Button>} /> : null}
        {details.data && futureGroups.length === 0 ? <EmptyState title="没有待修课程" description="培养方案里的课程都已匹配到成绩或在修" /> : null}
        {details.data && futureCount ? <p className="meta-zh">还有 {futureCount} 门待修，共 {Number(futureCredits.toFixed(1))} 学分</p> : null}
        {futureGroups.map((group) => <section key={group.key} className="space-y-3" aria-label={group.semester ? `建议第 ${group.semester} 学期的未来课程` : '未排学期的未来课程'}>
          <GroupTitle title={group.semester ? `第 ${group.semester} 学期` : '未排学期'} count={`${group.courses.length} 门`}
            hint={group.semester ? futureHint(group.courses) : '培养方案未给建议学期'} />
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.courses.map(renderFutureCourse)}</div>
        </section>)}
      </TabsContent>
    </Tabs>

    <details id="course-tools" open={toolsOpen} onToggle={(event) => setToolsOpen(event.currentTarget.open)} className="group border-y border-line py-3">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="text-sm font-medium">课程工具</span>
        <span className="meta-zh">连接、搜索、录入与导入</span>
      </summary>
      <div className="space-y-6 pt-4">
    <div id="bingyan-connection"><SectionCard title="冰岩连接" accent="course">
      {status === 'connected' ? <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>已连接</Badge><span>{keyMasked} · 绑定于 {dateTime(updatedAt)}</span>
          <Button size="sm" variant="outline" disabled={bindingPending} onClick={() => void changeBinding()}>断开连接</Button>
        </div>
        {(terms.data?.terms.length ?? 0) > 1 ? <Label className="flex flex-wrap items-center gap-2">同步学期
          <select aria-label="同步学期" className="rounded-none border border-input bg-background px-2 py-1" value={termId}
            onChange={(event) => setTermId(event.target.value)}>
            <option value="">当前学期</option>
            {(terms.data?.terms ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Label> : null}
        {feed.data && !term ? <p className="text-sm">未同步当前学期。可切换学期，或在 Hustoday 同步后重试。</p> : null}
      </div> : <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void changeBinding(key); }}>
        {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
        <Label htmlFor="courses-key">冰岩 Key</Label>
        <div className="flex gap-2"><Input id="courses-key" required value={key} type="password" autoComplete="off"
          onChange={(event) => setKey(event.target.value)} /><Button size="sm" disabled={bindingPending}>连接</Button></div>
        <a className="text-xs underline" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
      </form>}
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    </SectionCard></div>

    {resource && status === 'connected' ? <div id="course-resources">
      <CourseResources key={`${resource.id}:${resource.mode}`} {...resource}
        onClose={() => setResource(undefined)} onCredits={feed.reload} />
    </div> : null}

    <div className={status === 'connected' ? 'grid items-start gap-6 xl:grid-cols-2' : 'space-y-6'}>
      {status === 'connected' ? <CourseSearch /> : null}
      <div className="space-y-6">
        <div id="course-editor"><SectionCard title={editor ? `录入或修改成绩 · ${editor.name}` : '手动添加课程'}
          description="成绩保存到账号；在修课程先存在这台设备" accent="course"
          actions={editor ? <Button size="sm" variant="ghost" onClick={() => setEditor(undefined)}>取消编辑</Button> : undefined}>
          <CourseEditor key={editor?.id ?? 'new'} course={editor} onDone={() => setEditor(undefined)} />
        </SectionCard></div>
        <GradeImport />
      </div>
    </div>
      </div>
    </details>
  </div>;
}
