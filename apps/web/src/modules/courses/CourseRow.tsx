import { Expandable } from '@/components/Expandable';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, ChevronRight, Ellipsis, FileText, MessageSquare, PenLine, Sparkles, Trash2 } from 'lucide-react';
import { DEFAULT_EXPECTED, diffDays, examStartAt, examStartClock, examStartLabel, formatExamRemaining, type CourseRecord, type ReviewItem } from '@hustorbit/rules';
import { describeError, type Binding } from '@/app/api';
import { currentTerm, useApp } from '@/app/store';
import { cn } from 'cn';
import { ConfirmDialog } from '@/components/common';
import { ScoreControl } from '@/components/ScoreControl';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { signed } from '@/lib/format';
import { semesterLabel } from './CourseEditor';
import { CourseMaterialBrowser } from './CourseMaterialBrowser';
import { MobileExpectedScore } from './MobileExpectedScore';
import './course-row-mobile.css';

export type EvaluationTarget = { id: string; name: string };

interface Actions {
  status: Binding['status'];
  removeManualCourse: (id: string) => Promise<void>;
  dismissCourse: (id: string) => Promise<void>;
  confirmCatalogCredits: (id: string, credits: number) => Promise<void>;
  setExpectedScore: (id: string, value?: number) => void;
  edit: (course: CourseRecord, trigger: HTMLButtonElement) => void;
  showEvaluation: (target: EvaluationTarget, trigger: HTMLButtonElement) => void;
  onDeleted: (course: CourseRecord) => void;
}

function CourseActions({ course, actions }: { course: CourseRecord; actions: Actions }) {
  const menu = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { syncedId, name } = course;
  const syncedMaterialId = actions.status === 'connected' && !syncedId?.startsWith('manual-') ? syncedId : undefined;
  const removable = true;
  const current = course.status === 'in_progress';
  const assumed = Boolean(course.assumed);
  const removeLabel = current || assumed ? '删除课程' : '删除成绩';
  const { personalization, consent } = useApp();
  const subject = personalization && consent?.shareCourses ? `《${name}》` : '这门课';
  const prompt = current
    ? `请帮我安排${subject}的复习计划。${personalization && consent?.shareSchedule && course.examAt ? `课表考试日期为 ${course.examAt}。` : ''}`
    : `请帮我梳理${subject}的核心知识和后续学习建议。`;

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (assumed) await actions.dismissCourse(course.id);
      else if (course.source === 'manual') await actions.removeManualCourse(course.gradeId ?? course.id);
      else await actions.dismissCourse(course.id);
      setConfirm(false);
      actions.onDeleted(course);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  const manual = current && course.source === 'manual' && !syncedId && actions.status === 'connected';

  return <div className="course-actions flex flex-wrap items-center gap-1">
    <Button size="sm" variant="default"
      aria-label={course.score == null ? '录入成绩' : '编辑成绩'}
      onClick={(event) => actions.edit(course, event.currentTarget)}>
      <PenLine aria-hidden className="size-4 max-[360px]:hidden lg:hidden" />
      <span>{course.score == null ? '录入成绩' : '编辑成绩'}</span>
    </Button>
    <CourseMaterialBrowser id={manual ? course.id : syncedMaterialId} name={name} manual={manual} backLabel="返回课程列表"
      trigger={<Button type="button" size="sm" variant="outline" aria-label="课程资料">
        <FileText aria-hidden className="size-4 max-[360px]:hidden lg:hidden" /><span>资料</span>
      </Button>} />
    {current ? <Button size="sm" variant="ghost" asChild className="max-lg:hidden"><Link to="/app/chat" state={{ prompt }} aria-label="问星伴"><Sparkles aria-hidden className="size-4" style={{ color: 'var(--warning-ink)' }} /></Link></Button> : null}
    {syncedMaterialId || removable || !current ? <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={menu} size="icon-sm" variant="ghost" className="course-more-trigger" aria-label={`${name} 更多操作`}><Ellipsis aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-44">
        <DropdownMenuItem asChild className={cn(current && 'lg:hidden')}><Link to="/app/chat" state={{ prompt }}><Sparkles aria-hidden className="size-4" style={{ color: 'var(--warning-ink)' }} />问星伴</Link></DropdownMenuItem>
        {syncedMaterialId ? <DropdownMenuItem onSelect={() => {
          if (menu.current) actions.showEvaluation({ id: syncedMaterialId, name }, menu.current);
        }}><MessageSquare className="lg:hidden" />课程评价</DropdownMenuItem> : null}
        {removable ? <>
          <DropdownMenuSeparator className={cn(current && !syncedMaterialId && 'lg:hidden')} />
          <DropdownMenuItem variant="destructive" onSelect={() => { setError(''); setConfirm(true); }}><Trash2 />{removeLabel}</DropdownMenuItem>
        </> : null}
      </DropdownMenuContent>
    </DropdownMenu> : null}
    {confirm ? <ConfirmDialog open busy={busy} title={`${removeLabel} ${name}？`}
      description={(assumed
        ? '这是培养方案推断的课程，将不再出现在课程列表和统计中；不会改动冰岩课表或成绩记录。'
        : course.source === 'manual'
          ? (current ? '这门手动添加的在修课程将从课程列表、复习规划和加权推演中移除。'
            : '将删除这条成绩并重新计算学分进度和加权。冰岩同步或培养方案推断的课程可能再次显示为未录成绩。')
          : '这门课将从课程列表、复习规划和加权推演中移除；冰岩同步的原始数据不受影响。')
        + '此操作不可撤销。' + (error ? `删除失败：${error}` : '')}
      confirmLabel={busy ? '删除中…' : error ? '重试删除' : removeLabel} onCancel={() => { if (!busy) setConfirm(false); }} onConfirm={() => void remove()} /> : null}
  </div>;
}

function ConfirmCredits({ course, actions }: { course: CourseRecord; actions: Actions }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { syncedId, creditCandidate } = course;
  if (course.credits || !syncedId || creditCandidate === undefined) return null;
  async function confirm(id: string, value: number) {
    setBusy(true);
    setError('');
    try { await actions.confirmCatalogCredits(id, value); }
    catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }
  return <div className="flex flex-wrap items-center gap-2 text-sm">
    <span className="text-ink-2">冰岩课程库参考</span>
    <Button size="sm" variant="outline" disabled={busy} onClick={() => void confirm(syncedId, creditCandidate)}>
      {busy ? '确认中…' : error ? '重试确认' : '确认'} {creditCandidate} 学分
    </Button>
    {error ? <p role="alert" className="w-full wrap-anywhere text-destructive">{error}</p> : null}
  </div>;
}

export function CourseRow({ course, actions, today, now, review, mobile, leverage = 0 }: {
  course: CourseRecord; actions: Actions; today: string; now: Date; review?: ReviewItem; leverage?: number; mobile: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const { localData } = useApp();
  const metadata = [course.assumed && course.status === 'in_progress' ? '培养方案推断' : undefined, course.instructor, semesterLabel(course.term)].filter(Boolean).join(' ');
  const category = course.extracurricular ? '课外必修' : course.categoryKnown === false ? '' : course.category;
  // 学分未确认时什么都不显示；只有冰岩给了候选学分才提示去确认。
  const credits = course.credits > 0 ? <span className="shrink-0 font-medium whitespace-nowrap tabular">{course.credits} 学分</span>
    : course.creditCandidate !== undefined ? <span className="text-sm font-medium text-warning-ink">待确认学分</span> : null;
  const title = <span className="min-w-0 flex-1 wrap-anywhere text-base font-semibold">{course.name}</span>;
  const id = `course-${course.id}`;

  const completed = course.status === 'completed';
  const score = course.gradeLabel || (course.score != null ? `${course.score} 分` : null);
  const expected = localData.expected[course.id] ?? course.expectedScore;
  const mobileTerm = course.term && course.term !== currentTerm() ? semesterLabel(course.term) : '';
  const facts = <span className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
    {credits}{credits && category ? <span aria-hidden className="lg:hidden">·</span> : null}{category}
    {course.assumed ? <span>培养方案推断</span> : null}{course.retake ? <span>重修</span> : null}
    {expanded && course.instructor ? <span className="text-ink-2/85 lg:hidden">· {course.instructor}</span> : null}
  </span>;

  const days = course.examAt ? diffDays(course.examAt, today) : undefined;
  const soon = days !== undefined && days >= 0 && days <= 7;
  const urgent = review && (review.risk === '高' || soon || ((review.room ?? 0) > 0 && review.priority >= 30));
  const examStart = course.examAt ? examStartAt(course) : undefined;
  const examClock = course.examAt ? examStartClock(course.examAt, course.examStartPeriod) : undefined;
  const examRemaining = examStart ? formatExamRemaining(examStart, now) : undefined;
  const rowActions = <div className="course-row-actions flex flex-col gap-2 lg:col-start-2 lg:row-start-1 lg:items-end">
    {completed && score ? <span className="hidden text-xl font-medium tabular lg:inline">{score}</span> : null}
    <CourseActions course={course} actions={actions} />
  </div>;
  return <li id={id} tabIndex={-1} className="focus:bg-course-soft lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-4 lg:py-4 lg:first:pt-1 lg:last:pb-1">
    <div className="min-w-0 lg:col-start-1 lg:row-start-1">
      {completed ? <div className="hidden space-y-1 lg:block">
        {title}
        {facts}
        {metadata ? <p className="meta-zh wrap-anywhere">{metadata}</p> : null}
      </div> : null}
      <button type="button" aria-expanded={expanded} aria-controls={`${id}-detail`}
        onClick={() => setExpanded((open) => !open)}
        className={cn('control-focus flex w-full items-center gap-2 text-left max-lg:py-4 max-lg:transition-[padding] max-lg:aria-expanded:pb-2', completed && 'lg:hidden')}>
        <span className="course-summary flex min-w-0 flex-1 flex-col gap-1">
          {title}
          {facts}
          {!completed && (soon || urgent) ? <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {soon ? <span className="text-destructive-ink">
              {days === 0 ? '今天' : days === 1 ? '明天' : `${days} 天后`}{examClock ? ` ${examClock}` : ''} 考试
              {examRemaining ? `，${examRemaining}` : ''}
            </span> : null}
            {urgent && review ? <span className="text-warning-ink">优先复习</span> : null}
          </span> : null}
        </span>
        {completed && score ? <span className="font-medium tabular">{score}</span> : null}
        <ChevronRight aria-hidden className={cn('size-5 shrink-0 text-ink-2/70 transition-transform lg:hidden', expanded && 'rotate-90')} />
        <ChevronDown aria-hidden className={cn('hidden size-4 text-ink-2 transition-transform lg:block', expanded && 'rotate-180')} />
      </button>
      <ConfirmCredits course={course} actions={actions} />
    </div>
    <Expandable open={expanded} id={`${id}-detail`} className="lg:col-span-2 lg:row-start-2">
      <div className="min-w-0 space-y-1 max-lg:pl-4 lg:mt-3 lg:space-y-3 lg:border-t lg:border-line lg:pt-3">
        {!completed && course.credits ? <MobileExpectedScore name={course.name} value={expected ?? DEFAULT_EXPECTED}
          usingDefault={expected == null} leverage={leverage / 10} onSave={(value) => actions.setExpectedScore(course.id, value)} /> : null}
        {metadata ? <p className="meta-zh hidden wrap-anywhere lg:block">{metadata}</p> : null}
        {mobileTerm ? <p className="meta-zh lg:hidden">{mobileTerm}</p> : null}
        {course.examAt ? <p className={cn('text-sm', soon ? 'text-destructive' : 'text-ink-2')}>
          考试时间：{examStartLabel(course)}
          {days !== undefined && days < 0 ? '（已结束）' : examRemaining ? `，${examRemaining}` : ''}
        </p> : null}
        {!completed && course.credits ? <div className="hidden space-y-3 lg:block">
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline justify-between gap-1"><span className="text-base font-medium">预估分</span>
              {expected == null ? <span className="meta-zh">未填 默认 {DEFAULT_EXPECTED} 分</span> : null}</div>
            <ScoreControl label={`${course.name}的预估分`} value={expected ?? DEFAULT_EXPECTED} integer
              onChange={(value) => actions.setExpectedScore(course.id, value)} />
          </div>
          {leverage > 0 ? <p className="text-sm text-ink-2">每提高
            <span className="mx-1 text-base font-semibold tabular-nums text-ink">1</span>分，预计总加权
            <span className="ml-1.5 text-base font-semibold tabular-nums" style={{ color: 'var(--academic)' }}>{signed(leverage / 10)}</span>
          </p> : null}
        </div> : null}
      </div>
      {mobile ? rowActions : null}
    </Expandable>
    {!mobile ? rowActions : null}
  </li>;
}
