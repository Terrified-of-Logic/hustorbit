import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { courseLeverage, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { currentTerm, useBingyan, useProfile, useSettings } from '@/app/store';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import bingyanMark from '@/assets/bingyan-mark.png';
import { EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { dateTime, signed } from '@/lib/format';
import { teachingWeek } from '@/lib/teaching-week';
import { GradeImport } from './GradeImport';
import { CourseResources, CourseSearch } from './CourseResources';

const CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const DIFFICULTIES: Difficulty[] = ['吃力', '正常', '轻松'];
const RESOURCE_LABEL = { evaluation: '课程评价', materials: '1037wiki 资料', credits: '学分核对' } as const;

function CourseEditor({ course, onDone }: { course?: CourseRecord; onDone: () => void }) {
  const { addManualCourse, saveGrade } = useBingyan();
  const [name, setName] = useState(course?.name ?? '');
  const [credits, setCredits] = useState(course?.credits ? String(course.credits) : '');
  const [category, setCategory] = useState<CourseCategory>(course?.categoryKnown === false ? '必修' : course?.category ?? '必修');
  const [score, setScore] = useState(course?.score == null ? '' : String(course.score));
  const [term, setTerm] = useState(course?.term || currentTerm());
  const [code, setCode] = useState(course?.code ?? '');
  const [instructor, setInstructor] = useState(course?.instructor ?? '');
  const [gradedOn, setGradedOn] = useState(course?.gradedOn ?? '');
  const [gradeLabel, setGradeLabel] = useState(course?.gradeLabel ?? '');
  const { published } = useAcademicCatalog();
  const gradeLabels = Object.keys(published?.gradeScaleValues ?? {});
  const [retake, setRetake] = useState(course?.retake ?? false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  // 次要字段默认收起；课程本身带这些值时自动展开，避免编辑时被静默清掉。
  const [moreOpen, setMoreOpen] = useState(Boolean(course && (course.code || course.instructor || course.gradedOn || course.gradeLabel || course.retake)));

  return <form className="space-y-4" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    const input = { name, credits: Number(credits), category, score: score === '' ? null : Number(score), term,
      courseCode: code, courseId: course?.syncedId ?? (course?.id.startsWith('manual-') ? course.id : undefined),
      retake, instructor, gradedOn, gradeLabel };
    try {
      if (course?.gradeId) await saveGrade(input, course.gradeId);
      else await addManualCourse(input);
      onDone();
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
      <Label className="flex flex-col items-start sm:col-span-2">课程名<Input required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">学分<Input required type="number" min={0.5} max={10} step="any" value={credits} onChange={(event) => setCredits(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">成绩<Input required={Boolean(course) && !gradeLabel} disabled={Boolean(gradeLabel)} type="number" min={0} max={100} step="any" value={score} onChange={(event) => setScore(event.target.value)} placeholder={gradeLabel ? '已填等级成绩' : course ? '' : '留空表示在修'} /></Label>
      <Label className="flex flex-col items-start">学期<Input required pattern="[0-9]{4}[12]" value={term} onChange={(event) => setTerm(event.target.value)} title="四位学年起始年份加学期号，例如 20261" /></Label>
      <div className="space-y-1.5">
        <Label htmlFor="course-category">类别</Label>
        <FieldSelect id="course-category" label="类别" value={category} onChange={(next) => setCategory(next as CourseCategory)}
          options={CATEGORIES.map((item) => ({ value: item, label: item }))} />
      </div>
    </fieldset>
    <details className="space-y-3 border border-line p-3" open={moreOpen} onToggle={(event) => setMoreOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer text-sm">更多字段（选填）</summary>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <Label className="flex flex-col items-start">课程代码<Input value={code} onChange={(event) => setCode(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">教师<Input maxLength={80} value={instructor} onChange={(event) => setInstructor(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">出分日期<Input type="date" value={gradedOn} onChange={(event) => setGradedOn(event.target.value)} /></Label>
        {gradeLabels.length ? <div className="space-y-1.5">
          <Label htmlFor="course-grade-label">等级成绩</Label>
          <FieldSelect id="course-grade-label" label="等级成绩" value={gradeLabel} onChange={setGradeLabel}
            options={[{ value: '', label: '填写百分制' }, ...gradeLabels.map((label) => ({ value: label, label }))]} />
        </div> : null}
        <Label className="min-h-9 items-center"><input type="checkbox" className="size-4" checked={retake} onChange={(event) => setRetake(event.target.checked)} /> 重修</Label>
      </fieldset>
    </details>
    <div className="flex items-center gap-3">
      <Button disabled={busy}>{course ? '保存成绩' : '添加课程'}</Button>
      {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    </div>
  </form>;
}

function Timetable() {
  const { feed, terms, termId, setTermId } = useBingyan();
  const term = feed.data?.term;
  const [selection, setSelection] = useState<{ term: string; week: number } | null>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      clearTimeout(timer);
      const current = new Date();
      setNow(current);
      const midnight = new Date(current);
      midnight.setHours(24, 0, 0, 0);
      timer = setTimeout(update, midnight.getTime() - current.getTime() + 100);
    };
    const onVisible = () => { if (document.visibilityState === 'visible') update(); };
    update();
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  const timing = term ? teachingWeek(term, now) : null;
  const syncedTerms = (terms.data?.terms ?? []).map((item) => ({ ...item, startDate: item.start_date, endDate: item.end_date }));
  const currentTermId = syncedTerms.find((item) => teachingWeek(item, now)?.phase === 'active')?.id
    ?? syncedTerms.find((item) => item.current)?.id
    ?? (timing?.phase === 'active' ? term?.id : undefined);
  const automaticWeek = timing?.week ?? 1;
  const week = selection && selection.term === term?.id ? selection.week : automaticWeek;
  const lessons = (feed.data?.schedule ?? []).flatMap((course) => (course.lessons ?? [])
    .filter((lesson) => lesson.weeks.includes(week)).map((lesson) => ({ course, lesson })))
    .sort((a, b) => a.lesson.weekday - b.lesson.weekday || a.lesson.startPeriod - b.lesson.startPeriod);
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
  return <SectionCard title="同步课表" accent="course" actions={<Button size="sm" variant="outline" onClick={feed.reload}>刷新课表</Button>}>
    <div className="flex flex-wrap gap-3 text-sm">
      <FieldSelect className="w-auto min-w-32" label="同步学期" value={termId} onChange={(id) => { setSelection(null); setTermId(id); }}
        options={[{ value: '', label: '当前学期' }, ...syncedTerms.map((item) => ({ value: item.id, label: item.name }))]} />
      {term ? <FieldSelect className="w-auto min-w-28" label="课表周次" value={String(week)}
        onChange={(next) => setSelection({ term: term.id, week: Number(next) })}
        options={Array.from({ length: term.weeks }, (_, index) => ({ value: String(index + 1),
          label: `第 ${index + 1} 周${timing?.phase === 'active' && index + 1 === automaticWeek ? '（本周）' : ''}` }))} /> : null}
      <Button size="sm" variant="outline" onClick={() => {
        setNow(new Date());
        setSelection(null);
        if (!currentTermId || term?.id !== currentTermId) setTermId(currentTermId ?? '');
      }}>回到本周</Button>
    </div>
    {term && timing?.phase !== 'active' ? <p className="mt-2 text-xs text-muted-foreground">
      {!timing ? '缺少有效的学期日期，请手动选择周次。' : timing.phase === 'before' ? '本学期尚未开始，默认展示第 1 周。' : '本学期已结束，默认展示最后一周。'}
    </p> : null}
    {feed.loading ? <p role="status" className="mt-2">正在同步课表…</p> : null}
    {feed.error || terms.error ? <p role="alert" className="mt-2">{feed.error ?? terms.error}。可重新授权冰岩，或手动添加课程。</p> : null}
    {feed.data?.notice ? <p role="status" className="mt-2">{feed.data.notice.code === 'BINGYAN_RATE_LIMITED' ? '冰岩请求受限，当前显示缓存数据。' : '冰岩暂不可用，当前显示缓存数据。'}</p> : null}
    {feed.data && !term ? <p className="mt-2 text-sm">未同步当前学期。可切换学期，或在 Hustoday 同步后重试。</p> : null}
    {term ? <div className="orbit-timetable mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {weekdays.map((day, index) => <div key={day} className="orbit-timetable-day space-y-2 border border-line p-2 text-sm">
        <h3 className="font-medium">周{day}</h3>
        {lessons.filter(({ lesson }) => lesson.weekday === index + 1).map(({ course, lesson }, row) => (
          <div key={row} className="border-t border-line pt-1">
            <p>{course.name} {course.custom ? '（自定义）' : ''}</p>
            <p className="text-xs text-muted-foreground">{lesson.startPeriod}–{lesson.endPeriod} 节 {lesson.location} {lesson.teacher}</p>
          </div>
        ))}
      </div>)}
    </div> : null}
    {feed.data?.events?.length ? <div className="mt-3 space-y-1 text-sm">
      <h3 className="font-medium">自定义日程</h3>
      {feed.data.events.map((item, index) => <p key={index}>{item.date} · 第 {item.period} 节 · {item.name} {item.content}</p>)}
    </div> : null}
  </SectionCard>;
}

type Editor = CourseRecord | 'new';

export function CoursesPage() {
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, courses, connect, disconnect, bindingPending, removeManualCourse, setDifficulty, feed, grades, draftCourses } = useBingyan();
  const { record } = useProfile();
  const { policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [coursesExpanded, setCoursesExpanded] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  const [resource, setResource] = useState<{ id: string; name: string; mode: 'evaluation' | 'materials' | 'credits' }>();
  const displayCourses = [...matchCurriculum(courses, curriculum, assigned, modules)]
    .sort((a, b) => b.credits - a.credits);
  const visibleCourses = coursesExpanded ? displayCourses : displayCourses.slice(0, 5);
  const eligibleCourses = policyRecords(displayCourses, published, record?.enrollmentYear);
  const leverage = courseLeverage(eligibleCourses, policy);
  const review = reviewPriority(eligibleCourses, policy, { target });
  const connected = status === 'connected';

  async function changeBinding(value?: string) {
    setError('');
    try {
      if (value === undefined) await disconnect();
      else await connect(value);
      setKey('');
      setResource(undefined);
    } catch (cause) { setError(describeError(cause)); }
  }

  return <div className="space-y-6">
    <PageHeader title="课程" accent="course" variant="bar" />

    {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
      action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
    {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
      action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}

    {/* 主任务先出现；冰岩连接用标题旁一枚点亮的标志表示，录入和资料改走 Sheet。 */}
    <SectionCard title="我的课程" description={`共 ${courses.length} 门`} accent="course"
      actions={<div className="flex flex-wrap items-center gap-2">
        {connected ? <span className="bingyan-mark" role="img" aria-label={`冰岩已连接，${keyMasked}，绑定于 ${dateTime(updatedAt)}`}
          title={`冰岩已连接 · ${keyMasked} · 绑定于 ${dateTime(updatedAt)}`}>
          <img src={bingyanMark} alt="" />
        </span> : null}
        {displayCourses.length > 5 ? <Button size="sm" variant="outline" aria-expanded={coursesExpanded} aria-controls="my-courses-list"
          onClick={() => setCoursesExpanded(!coursesExpanded)}>
          {coursesExpanded ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
          {coursesExpanded ? '收起课程' : '展开课程'}
        </Button> : null}
        <Button size="sm" onClick={() => setEditor('new')}>添加课程</Button>
      </div>}>
      {gradeError ? <p role="alert" className="text-sm text-destructive">{gradeError}</p> : null}
      <div id="my-courses-list">
      {courses.length === 0 ? <EmptyState title="还没有课程" description="同步冰岩课表或手动录入课程后查看"
        action={<Button size="sm" onClick={() => setEditor('new')}>添加课程</Button>} /> : null}
      <ul className="divide-y">{visibleCourses.map((course) => <li key={course.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <strong className="text-sm">{course.name}</strong>
            <span className="text-xs text-muted-foreground">{[course.instructor, course.term, course.code].filter(Boolean).join(' · ')}</span>
            <span className="text-xs text-ink-2">
              {course.credits ? `${course.credits} 学分` : course.name.includes('考试') ? null : '学分待确认'}
              {course.status !== 'in_progress' && course.score !== null ? ` · ${course.gradeLabel ? `${course.gradeLabel}（${course.score} 分）` : `${course.score} 分`}` : ''}
              {course.status === 'in_progress' && leverage[course.id] > 0 ? ` · 每提高 1 分，总加权 ${signed(leverage[course.id] / 10)}` : ''}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {course.syncedId && connected ? <>
            {(['evaluation', 'materials', 'credits'] as const).map((mode) => <Button key={mode} size="sm" variant="ghost"
              onClick={() => setResource({ id: course.syncedId!, name: course.name, mode })}>
              {RESOURCE_LABEL[mode]}
            </Button>)}
          </> : null}
          {course.source === 'manual' ? <Button size="sm" variant="ghost" aria-label={`删除 ${course.name}`} onClick={() => {
            setGradeError('');
            void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
          }}>删除</Button> : null}
          {course.status === 'in_progress' && course.credits > 0 ? <div className="flex gap-1" role="group" aria-label={`${course.name}的吃力程度`}>
            {DIFFICULTIES.map((item) => <Button size="sm" variant={(course.difficulty ?? '正常') === item ? 'secondary' : 'ghost'}
              key={item} onClick={() => { void setDifficulty(course.id, item).catch((cause) => setGradeError(describeError(cause))); }}>{item}</Button>)}
          </div> : null}
        </div>
      </li>)}</ul>
      </div>
    </SectionCard>

    <GradeImport onManualEntry={() => setEditor(displayCourses[0] ?? 'new')} />

    {connected ? null : <SectionCard title="冰岩连接" description="连接后同步课表、已修课程和课程评价" accent="course">
      <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void changeBinding(key); }}>
        {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
        <Label htmlFor="courses-key">冰岩 Key</Label>
        <div className="flex gap-2"><Input id="courses-key" required value={key} type="password" autoComplete="off"
          onChange={(event) => setKey(event.target.value)} /><Button disabled={bindingPending}>连接</Button></div>
        <a className="text-xs underline" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
      </form>
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    </SectionCard>}

    {connected ? <Timetable /> : null}

    <SectionCard title="复习规划" accent="course" description={`按学分、提分空间和估计风险排序，目标 ${target.toFixed(1)} 分`}>
      {review.length ? <ul className="divide-y">{review.map((item) => <li key={item.course.id} className="py-2 text-sm">
        <strong>{item.course.name}</strong> · 建议投入 {item.suggestedDays} 天 · {item.reason}
      </li>)}</ul> : <p className="text-sm text-muted-foreground">确认在修课程学分后可查看复习优先级</p>}
    </SectionCard>

    {connected ? <SectionCard title="课程搜索" description="按课程名或教师查找评价" accent="course"><CourseSearch /></SectionCard> : null}

    <Sheet open={editor !== undefined} onOpenChange={(open) => { if (!open) setEditor(undefined); }}>
      <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-10">
          <SheetTitle>{editor && editor !== 'new' ? '成绩录入' : '添加课程'}</SheetTitle>
          <SheetDescription>在修课程和已确认成绩保存到账号</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mb-4 space-y-2">
            <FieldSelect label="选择录入课程" value={editor && editor !== 'new' ? editor.id : 'new'}
              options={[{ value: 'new', label: '手动新增课程' }, ...displayCourses.map((course) => ({ value: course.id,
                label: [course.name, course.term, course.score === null ? '待录入' : `${course.score} 分`].filter(Boolean).join(' · ') }))]}
              onChange={(id) => setEditor(displayCourses.find((course) => course.id === id) ?? 'new')} />
          </div>
          <CourseEditor key={editor === 'new' || editor === undefined ? 'new' : editor.id} course={editor && editor !== 'new' ? editor : undefined}
            onDone={() => { setEditor(undefined); setCoursesExpanded(true); }} />
        </div>
      </SheetContent>
    </Sheet>

    <Sheet open={Boolean(resource)} onOpenChange={(open) => { if (!open) setResource(undefined); }}>
      <SheetContent side="right" className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-10">
          <SheetTitle>{resource ? `${resource.name} · ${RESOURCE_LABEL[resource.mode]}` : '课程资料'}</SheetTitle>
          <SheetDescription className="sr-only">课程评价、资料与学分核对</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {resource ? <CourseResources key={`${resource.id}:${resource.mode}`} id={resource.id} mode={resource.mode}
            onCredits={feed.reload} /> : null}
        </div>
      </SheetContent>
    </Sheet>
  </div>;
}
