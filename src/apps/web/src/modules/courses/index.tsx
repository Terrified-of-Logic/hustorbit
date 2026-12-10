import { useState } from 'react';
import { courseLeverage, reviewPriority } from '@hustorbit/rules';
import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { describeError } from '@/app/api';
import { currentTerm, useBingyan, useProfile, useSettings } from '@/app/store';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { EmptyState, PageHeader, SectionCard, StateBanner } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dateTime, signed } from '@/lib/format';
import { ScheduleEvents } from './ScheduleEvents';
import { GradeImport } from './GradeImport';
import { CREDIT_SOURCES, CourseResources, CourseSearch } from './CourseResources';

const CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const DIFFICULTIES: Difficulty[] = ['吃力', '正常', '轻松'];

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

  return <form className="space-y-3" onSubmit={async (event) => {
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
      setMessage('已保存课程');
      if (!course) { setName(''); setCredits(''); setScore(''); setCode(''); setRetake(false); setInstructor(''); setGradedOn(''); setGradeLabel(''); }
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }}>
    <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3">
      <Label className="flex flex-col items-start">课程名<Input required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">学分<Input required type="number" min={0.5} max={10} step="any" value={credits} onChange={(event) => setCredits(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">成绩<Input required={Boolean(course) && !gradeLabel} disabled={Boolean(gradeLabel)} type="number" min={0} max={100} step="any" value={score} onChange={(event) => setScore(event.target.value)} placeholder={course ? '' : '留空表示在修'} /></Label>
      <Label className="flex flex-col items-start">学期<Input required pattern="[0-9]{4}[12]" value={term} onChange={(event) => setTerm(event.target.value)} title="四位学年起始年份加学期号，例如 20261" /></Label>
      <Label className="flex flex-col items-start">课程代码<Input value={code} onChange={(event) => setCode(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">类别<select className="rounded border bg-background px-2 py-1" value={category}
        onChange={(event) => setCategory(event.target.value as CourseCategory)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></Label>
      <Label className="flex flex-col items-start">教师<Input maxLength={80} value={instructor} onChange={(event) => setInstructor(event.target.value)} /></Label>
      <Label className="flex flex-col items-start">出分日期<Input type="date" value={gradedOn} onChange={(event) => setGradedOn(event.target.value)} /></Label>
      {gradeLabels.length ? <Label className="flex flex-col items-start">等级成绩<select className="rounded border bg-background p-1"
        value={gradeLabel} onChange={(event) => setGradeLabel(event.target.value)}>
        <option value="">填写百分制</option>{gradeLabels.map((label) => <option key={label}>{label}</option>)}
      </select></Label> : null}
      <Label><input type="checkbox" checked={retake} onChange={(event) => setRetake(event.target.checked)} /> 重修</Label>
    </fieldset>
    <Button size="sm" disabled={busy}>{course ? '保存成绩' : '添加课程'}</Button>
    {message ? <p role="status" className="text-sm">{message}</p> : null}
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
      <Label>学期<select aria-label="同步学期" className="rounded border bg-background px-2 py-1" value={termId}
        onChange={(event) => setTermId(event.target.value)}>
        <option value="">当前学期</option>
        {(terms.data?.terms ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Label>
      {term ? <Label>周次<select aria-label="课表周次" className="rounded border bg-background px-2 py-1" value={week}
        onChange={(event) => setSelection({ term: term.id, week: Number(event.target.value) })}>
        {Array.from({ length: term.weeks }, (_, index) => <option key={index} value={index + 1}>第 {index + 1} 周</option>)}
      </select></Label> : null}
    </div>
    {feed.loading ? <p role="status" className="mt-2">正在同步课表…</p> : null}
    {feed.error || terms.error ? <p role="alert" className="mt-2">{feed.error ?? terms.error}。可重新授权冰岩，或手动添加课程。</p> : null}
    {feed.data?.notice ? <p role="status" className="mt-2">{feed.data.notice.code === 'BINGYAN_RATE_LIMITED' ? '冰岩请求受限，当前显示缓存数据。' : '冰岩暂不可用，当前显示缓存数据。'}</p> : null}
    {feed.data && !term ? <p className="mt-2 text-sm">未同步当前学期。可切换学期，或在 Hustoday 同步后重试。</p> : null}
    {term ? <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
      {weekdays.map((day, index) => <div key={day} className="space-y-2 rounded border p-2 text-sm">
        <h3 className="font-medium">周{day}</h3>
        {lessons.filter(({ lesson }) => lesson.weekday === index + 1).map(({ course, lesson }, row) => (
          <div key={row} className="border-t pt-1">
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

export function CoursesPage() {
  const { target } = useSettings();
  const { status, keyMasked, updatedAt, courses, connect, disconnect, bindingPending, removeManualCourse, setDifficulty, feed, grades, draftCourses } = useBingyan();
  const { record } = useProfile();
  const { policy, curriculum, published, assigned, modules } = useAcademicCatalog();
  const [key, setKey] = useState('');
  const [error, setError] = useState('');
  const [gradeError, setGradeError] = useState('');
  const [editor, setEditor] = useState<CourseRecord>();
  const [resource, setResource] = useState<{ id: string; name: string; mode: 'evaluation' | 'materials' | 'credits' }>();
  const displayCourses = matchCurriculum(courses, curriculum, assigned, modules);
  const eligibleCourses = policyRecords(displayCourses, published, record?.enrollmentYear);
  const leverage = courseLeverage(eligibleCourses, policy);
  const review = reviewPriority(eligibleCourses, policy, { target });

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
    <PageHeader title="课程" description="查看同步课表、已修课程和已确认学分" accent="course" variant="bar" />
    <SectionCard title="冰岩连接" accent="course">
      {status === 'connected' ? <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge>已连接</Badge><span>{keyMasked} · 绑定于 {dateTime(updatedAt)}</span>
        <Button size="sm" variant="outline" disabled={bindingPending} onClick={() => void changeBinding()}>断开连接</Button>
      </div> : <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void changeBinding(key); }}>
        {status === 'expired' ? <StateBanner kind="warning" title="冰岩 Key 已失效" description="输入新 Key 重新连接" /> : null}
        <Label htmlFor="courses-key">冰岩 Key</Label>
        <div className="flex gap-2"><Input id="courses-key" required value={key} type="password" autoComplete="off"
          onChange={(event) => setKey(event.target.value)} /><Button size="sm" disabled={bindingPending}>连接</Button></div>
        <a className="text-xs underline" href="https://open.bingyan.net/keys" target="_blank" rel="noreferrer">在冰岩开放平台申请 Key</a>
      </form>}
      {error ? <p role="alert" className="mt-2 text-sm text-destructive">{error}</p> : null}
    </SectionCard>

    {status === 'connected' ? <><Timetable /><CourseSearch /></> : null}

    <ScheduleEvents />
    <div id="course-editor"><SectionCard title={editor ? `录入或修改成绩 · ${editor.name}` : '手动添加课程'} description="在修课程和已确认成绩保存到账号" accent="course"
      actions={editor ? <Button size="sm" variant="ghost" onClick={() => setEditor(undefined)}>取消编辑</Button> : undefined}>
      <CourseEditor key={editor?.id ?? 'new'} course={editor} onDone={() => setEditor(undefined)} />
    </SectionCard></div>

    <GradeImport />
    {draftCourses.error ? <StateBanner kind="error" title="在修课程读取失败" description={draftCourses.error}
      action={<Button size="sm" onClick={draftCourses.reload}>重试</Button>} /> : null}
    {grades.error ? <StateBanner kind="error" title="成绩读取失败" description={grades.error}
      action={<Button size="sm" onClick={grades.reload}>重试</Button>} /> : null}

    {resource && status === 'connected' ? <CourseResources key={`${resource.id}:${resource.mode}`} {...resource}
      onClose={() => setResource(undefined)} onCredits={feed.reload} /> : null}

    <SectionCard title="我的课程" description={`共 ${courses.length} 门`} accent="course">
      {gradeError ? <p role="alert" className="text-sm text-destructive">{gradeError}</p> : null}
      {courses.length === 0 ? <EmptyState title="还没有课程" description="同步冰岩课表或手动录入课程后查看" /> : null}
      <ul className="divide-y">{displayCourses.map((course) => <li key={course.id} className="space-y-2 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="text-sm">{course.name}</strong>
          <span className="text-xs text-muted-foreground">{[course.instructor, course.term, course.code].filter(Boolean).join(' · ')}</span>
          <Badge variant="outline">{course.source === 'bingyan' ? '冰岩同步' : '手动记录'}</Badge>
          <Badge variant="outline">{course.categoryKnown === false ? '类别待核对' : `${course.category}${course.categorySource === 'curriculum' ? ' · 培养方案' : course.categorySource === 'user' ? ' · 本人确认' : ''}`}</Badge>
          <Badge variant="outline">{course.status === 'in_progress' ? '在修' : course.score === null ? '已修 · 未录成绩' : course.gradeLabel ? `${course.gradeLabel}（${course.score} 分）` : `${course.score} 分`}</Badge>
        </div>
        <p className="text-sm">
          {course.credits ? `${course.credits} 学分${course.creditSource ? `（${CREDIT_SOURCES[course.creditSource] ?? course.creditSource}）` : ''}` : '学分待确认'}
          {course.status === 'in_progress' && leverage[course.id] > 0 ? ` · 每提高 1 分，总加权 ${signed(leverage[course.id] / 10)}` : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          {course.syncedId && status === 'connected' ? <>
            {(['evaluation', 'materials', 'credits'] as const).map((mode) => <Button key={mode} size="sm" variant="outline"
              onClick={() => setResource({ id: course.syncedId!, name: course.name, mode })}>
              {{ evaluation: '查看评价', materials: '1037wiki 资料', credits: '核对学分' }[mode]}
            </Button>)}
          </> : null}
          <Button size="sm" variant="outline" onClick={() => {
            setEditor(course);
            document.getElementById('course-editor')?.scrollIntoView();
          }}>{course.score === null ? (course.source === 'bingyan' ? '用同步信息录入成绩' : '录入成绩') : '编辑成绩'}</Button>
          {course.source === 'manual' ? <Button size="sm" variant="ghost" aria-label={`删除 ${course.name}`} onClick={() => {
            setGradeError('');
            void removeManualCourse(course.id).catch((cause) => setGradeError(describeError(cause)));
          }}>删除</Button> : null}
          {course.status === 'in_progress' && course.credits > 0 ? <div className="flex gap-1" role="group" aria-label={`${course.name}的吃力程度`}>
            {DIFFICULTIES.map((item) => <Button size="sm" variant={(course.difficulty ?? '正常') === item ? 'secondary' : 'ghost'}
              key={item} onClick={() => { void setDifficulty(course.id, item).catch((cause) => setGradeError(describeError(cause))); }}>{item}</Button>)}
            {course.difficulty ? <Button size="sm" variant="ghost" onClick={() => {
              void setDifficulty(course.id).catch((cause) => setGradeError(describeError(cause)));
            }}>恢复默认</Button> : null}
          </div> : null}
        </div>
      </li>)}</ul>
    </SectionCard>
    <SectionCard title="复习规划" accent="course" description={`按学分、提分空间和估计风险排序，目标 ${target.toFixed(1)} 分`}>
      {review.length ? <ul className="divide-y">{review.map((item) => <li key={item.course.id} className="py-2 text-sm">
        <strong>{item.course.name}</strong> · 建议投入 {item.suggestedDays} 天 · {item.reason}
      </li>)}</ul> : <p className="text-sm text-muted-foreground">确认在修课程学分后可查看复习优先级</p>}
    </SectionCard>
  </div>;
}
