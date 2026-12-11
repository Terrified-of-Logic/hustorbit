import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { courseLeverage, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { currentTerm, useBingyan, useProfile, useSettings } from '@/app/store';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { DisclosureSummary, EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { dateTime, signed } from '@/lib/format';
import { CREDIT_SOURCES, CourseResources } from './CourseResources';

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
      <DisclosureSummary>更多字段（选填）</DisclosureSummary>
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
  const [selection, setSelection] = useState({ term: '', week: 1 });
  const week = term?.id === selection.term ? selection.week : 1;
  const lessons = (feed.data?.schedule ?? []).flatMap((course) => (course.lessons ?? [])
    .filter((lesson) => lesson.weeks.includes(week)).map((lesson) => ({ course, lesson })))
    .sort((a, b) => a.lesson.weekday - b.lesson.weekday || a.lesson.startPeriod - b.lesson.startPeriod);
  const weekdays = ['一', '二', '三', '四', '五', '六', '日'];
  return <SectionCard title="同步课表" accent="course" actions={<Button size="sm" variant="outline" onClick={feed.reload}>刷新课表</Button>}>
    <div className="flex flex-wrap gap-3 text-sm">
      <FieldSelect className="w-auto min-w-32" label="同步学期" value={termId} onChange={setTermId}
        options={[{ value: '', label: '当前学期' }, ...(terms.data?.terms ?? []).map((item) => ({ value: item.id, label: item.name }))]} />
      {term ? <FieldSelect className="w-auto min-w-28" label="课表周次" value={String(week)}
        onChange={(next) => setSelection({ term: term.id, week: Number(next) })}
        options={Array.from({ length: term.weeks }, (_, index) => ({ value: String(index + 1), label: `第 ${index + 1} 周` }))} /> : null}
    </div>
    {feed.loading ? <p role="status" className="mt-2">正在同步课表…</p> : null}
    {feed.error || terms.error ? <p role="alert" className="mt-2">{feed.error ?? terms.error}。可重新授权冰岩，或手动添加课程。</p> : null}
    {feed.data?.notice ? <p role="status" className="mt-2">{feed.data.notice.code === 'BINGYAN_RATE_LIMITED' ? '冰岩请求受限，当前显示缓存数据。' : '冰岩暂不可用，当前显示缓存数据。'}</p> : null}
    {feed.data && !term ? <p className="mt-2 text-sm">未同步当前学期。可切换学期，或在 Hustoday 同步后重试。</p> : null}
    {term ? <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-4 2xl:grid-cols-7">
      {weekdays.map((day, index) => <div key={day} className="space-y-2 border border-line p-2 text-sm">
        <h3 className="font-medium">周{day}</h3>
        {lessons.filter(({ lesson }) => lesson.weekday === index + 1).map(({ course, lesson }, row) => (
          <div key={row} className="border-t border-line pt-1">
            <p>{course.name} {course.custom ? '（自定义）' : ''}</p>
            <p className="text-xs text-muted-foreground">{lesson.startPeriod}–{lesson.endPeriod} 节 {lesson.location} {lesson.teacher}</p>
          </div>
        ))}
      </div>)}
    </div> : null}
  </SectionCard>;
}

type Editor = CourseRecord | 'new';

export function CoursesPage() {
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, courses, connect, disconnect, bindingPending, removeManualCourse, setDifficulty, feed, grades, draftCourses } = useBingyan();
  const { record } = useProfile();
  const { choices, details, items, selected, policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [editor, setEditor] = useState<Editor>();
  const [resource, setResource] = useState<{ id: string; name: string; mode: 'evaluation' | 'materials' | 'credits' }>();
  const displayCourses = matchCurriculum(courses, curriculum, assigned, modules);
  const eligibleCourses = policyRecords(displayCourses, published, record?.enrollmentYear);
  const leverage = courseLeverage(eligibleCourses, policy);
  const review = reviewPriority(eligibleCourses, policy, { target });
  const connected = status === 'connected';
  const unresolved = courses.filter((course) => course.source === 'bingyan' && course.creditStatus !== 'confirmed').length;

  const sheetTrigger = useRef<HTMLButtonElement>(null);

  function restoreSheetFocus(event: Event) {
    if (!sheetTrigger.current?.isConnected) return;
    event.preventDefault();
    sheetTrigger.current.focus({ preventScroll: true });
  }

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
    <PageHeader title="课程" accent="course" />

    {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
      action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
    {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
      action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}

    <div className="workspace-split">
      <SectionCard title={`我的课程 · ${courses.length} 门`} accent="course"
        actions={<Button size="sm" onClick={(event) => {
          sheetTrigger.current = event.currentTarget;
          setEditor('new');
        }}>添加课程</Button>}>
        {gradeError ? <p role="alert" className="text-sm text-destructive">{gradeError}</p> : null}
        {unresolved > 0 ? <div className="mb-2 flex flex-wrap items-center justify-between gap-2 bg-course-soft px-3 py-2 text-sm">
          <span>{unresolved} 门学分需核对{choices.loading || details.loading ? ' · 正在读取培养方案'
            : choices.error || details.error ? ' · 培养方案读取失败'
              : !items.length ? ' · 暂无适用培养方案' : !selected ? ' · 班型尚未确认' : ''}</span>
          {!selected && !choices.loading ? <Link to="/app/academic" className="shrink-0 font-medium underline underline-offset-4">查看培养方案</Link> : null}
        </div> : null}
        {displayCourses.length ? <ul className="space-y-2">{displayCourses.map((course) => {
          const { syncedId } = course;
          const metadata = [course.instructor, course.term, course.code].filter(Boolean).join(' · ');

          return <li key={course.id}>
            <details className="border border-line bg-paper open:border-course/40 [--disclosure-active:var(--course-soft)]">
              <DisclosureSummary className="min-h-12 px-3 text-base font-semibold">{course.name}</DisclosureSummary>
              <div className="space-y-3 border-t border-line px-4 py-3">
                {metadata ? <p className="text-sm text-muted-foreground">{metadata}</p> : null}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{course.source === 'bingyan' ? '冰岩同步' : '手动记录'}</Badge>
                  <Badge variant="outline">{course.categoryKnown === false ? '类别待核对' : `${course.category}${course.categorySource === 'curriculum' ? ' · 培养方案' : course.categorySource === 'user' ? ' · 本人确认' : ''}`}</Badge>
                  <Badge variant="outline">{course.status === 'in_progress' ? '在修' : course.score === null ? '已修 · 未录成绩' : course.gradeLabel ? `${course.gradeLabel}（${course.score} 分）` : `${course.score} 分`}</Badge>
                </div>
                <p className="text-sm">
                  {course.credits ? `${course.credits} 学分${course.creditSource ? `（${CREDIT_SOURCES[course.creditSource] ?? course.creditSource}）` : ''}`
                    : course.creditStatus === 'candidate' ? '有候选学分，待核对' : '暂无已确认学分'}
                  {course.status === 'in_progress' && leverage[course.id] > 0 ? ` · 每提高 1 分，总加权 ${signed(leverage[course.id] / 10)}` : ''}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={(event) => {
                    sheetTrigger.current = event.currentTarget;
                    setEditor(course);
                  }}>
                    {course.score === null ? '录入成绩' : '编辑成绩'}
                  </Button>
                  {syncedId && connected ? (['evaluation', 'materials', 'credits'] as const).map((mode) => (
                    <Button key={mode} size="sm" variant="ghost" onClick={(event) => {
                      sheetTrigger.current = event.currentTarget;
                      setResource({ id: syncedId, name: course.name, mode });
                    }}>
                      {RESOURCE_LABEL[mode]}
                    </Button>
                  )) : null}
                  {course.source === 'manual' ? <Button size="sm" variant="ghost" aria-label={`删除 ${course.name}`} onClick={() => {
                    setGradeError('');
                    void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
                  }}>删除</Button> : null}
                  {course.status === 'in_progress' && course.credits > 0 ? <div className="flex flex-wrap gap-1" role="group" aria-label={`${course.name}的吃力程度`}>
                    {DIFFICULTIES.map((item) => <Button size="sm" variant="choice" aria-pressed={(course.difficulty ?? '正常') === item}
                      key={item} onClick={() => { void setDifficulty(course.id, item).catch((cause) => setGradeError(describeError(cause))); }}>{item}</Button>)}
                  </div> : null}
                </div>
              </div>
            </details>
          </li>;
        })}</ul> : <EmptyState title="还没有课程" description="同步冰岩课表或手动录入课程后查看" />}
      </SectionCard>
      <div className="min-w-0 space-y-4">
        {connected ? <SectionCard title="冰岩连接" accent="course"><div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge>冰岩已连接</Badge>
          <span className="text-muted-foreground">{keyMasked} · 绑定于 {dateTime(updatedAt)}</span>
          <Button size="sm" variant="outline" disabled={bindingPending} onClick={() => void changeBinding()}>断开连接</Button>
          {error ? <p role="alert" className="text-destructive">{error}</p> : null}
        </div></SectionCard> : <SectionCard title="冰岩连接" description="连接后同步课表、已修课程和课程评价" accent="course">
          <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void changeBinding(key); }}>
            {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
            <Label htmlFor="courses-key">冰岩 Key</Label>
            <div className="flex gap-2"><Input id="courses-key" required value={key} type="password" autoComplete="off"
              onChange={(event) => setKey(event.target.value)} /><Button disabled={bindingPending}>连接</Button></div>
            <a className="text-xs underline" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
          </form>
          {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
        </SectionCard>}
        <SectionCard title="复习规划" accent="course" description={`按学分、提分空间和估计风险排序，目标 ${target.toFixed(1)} 分`}>
          {review.length ? <ul className="divide-y">{review.map((item) => <li key={item.course.id} className="py-2 text-sm">
            <strong>{item.course.name}</strong> · 建议投入 {item.suggestedDays} 天 · {item.reason}
          </li>)}</ul> : <p className="text-sm text-muted-foreground">确认在修课程学分后可查看复习优先级</p>}
        </SectionCard>
      </div>
    </div>

    {connected ? <Timetable /> : null}

    <Sheet open={editor !== undefined} onOpenChange={(open) => { if (!open) setEditor(undefined); }}>
      <SheetContent side="right" onCloseAutoFocus={restoreSheetFocus} className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-14">
          <SheetTitle>{editor && editor !== 'new' ? `编辑成绩 · ${editor.name}` : '添加课程'}</SheetTitle>
          <SheetDescription>在修课程和已确认成绩保存到账号</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <CourseEditor key={editor === 'new' || editor === undefined ? 'new' : editor.id} course={editor && editor !== 'new' ? editor : undefined} onDone={() => setEditor(undefined)} />
        </div>
      </SheetContent>
    </Sheet>

    <Sheet open={Boolean(resource)} onOpenChange={(open) => { if (!open) setResource(undefined); }}>
      <SheetContent side="right" onCloseAutoFocus={restoreSheetFocus} className="w-full! max-w-[480px]! gap-0 p-0">
        <SheetHeader className="shrink-0 border-b pr-14">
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
