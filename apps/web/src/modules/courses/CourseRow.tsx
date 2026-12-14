import { wikiSearch } from './materials';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { ChevronDown, Ellipsis, FileText, PenLine, Sparkles, Trash2 } from 'lucide-react';
import { DEFAULT_EXPECTED, diffDays, examPeriodLabel, examStartAt, examStartClock, examStartLabel, formatExamRemaining, type CourseRecord, type ReviewItem } from '@hustorbit/rules';
import { describeError, type Binding } from '@/app/api';
import { useApp } from '@/app/store';
import { cn } from 'cn';
import { ConfirmDialog } from '@/components/common';
import { ScoreControl } from '@/components/ScoreControl';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { signed } from '@/lib/format';
import { semesterLabel } from './CourseEditor';

export const RESOURCE_LABEL = { evaluation: '课程评价', materials: '资料' } as const;
export type Resource = { id: string; manual?: boolean; name: string; mode: keyof typeof RESOURCE_LABEL };

interface Actions {
  status: Binding['status'];
  removeManualCourse: (id: string) => Promise<void>;
  dismissCourse: (id: string) => Promise<void>;
  confirmCatalogCredits: (id: string, credits: number) => Promise<void>;
  setExpectedScore: (id: string, value?: number) => void;
  edit: (course: CourseRecord, trigger: HTMLButtonElement) => void;
  showResource: (resource: Resource, trigger: HTMLButtonElement) => void;
  onDeleted: (course: CourseRecord) => void;
}

function CourseActions({ course, actions }: { course: CourseRecord; actions: Actions }) {
  const menu = useRef<HTMLButtonElement>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { syncedId, name } = course;
  const resources = syncedId && !syncedId.startsWith('manual-') && actions.status === 'connected';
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

  function resource(mode: Resource['mode']) {
    if (syncedId && menu.current) actions.showResource({ id: syncedId, name, mode }, menu.current);
  }
  const manual = current && course.source === 'manual' && !syncedId && actions.status === 'connected';

  return <div className="flex flex-wrap items-center gap-1">
    <Button size="sm" variant="default" className="icon-button-compact" aria-label={course.score == null ? '录入成绩' : '编辑成绩'}
      onClick={(event) => actions.edit(course, event.currentTarget)}>
      <PenLine aria-hidden className="size-4 lg:hidden" />
      <span className="max-lg:hidden">{course.score == null ? '录入成绩' : '编辑成绩'}</span>
    </Button>
    {resources || manual ? <Button size="sm" variant="outline" className="icon-button-compact" aria-label="课程资料" onClick={event => actions.showResource({ id: syncedId ?? course.id, manual, name, mode: 'materials' }, event.currentTarget)}>
      <FileText aria-hidden className="size-4 lg:hidden" /><span className="max-lg:hidden">资料</span>
    </Button>
      : <Button size="sm" variant="outline" asChild className="icon-button-compact" aria-label="课程资料"><a href={wikiSearch(name)} target="_blank" rel="noreferrer">
        <FileText aria-hidden className="size-4 lg:hidden" /><span className="max-lg:hidden">资料</span>
      </a></Button>}
    {current ? <Button size="sm" variant="ghost" asChild><Link to="/app/chat" state={{ prompt }} aria-label="问星伴"><Sparkles aria-hidden className="size-4" style={{ color: 'var(--warning-ink)' }} /></Link></Button> : null}
    {resources || removable || !current ? <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button ref={menu} size="icon-sm" variant="ghost" aria-label={`${name} 更多操作`}><Ellipsis aria-hidden="true" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {!current ? <DropdownMenuItem asChild><Link to="/app/chat" state={{ prompt }}><Sparkles aria-hidden className="size-4" style={{ color: 'var(--warning-ink)' }} />星伴</Link></DropdownMenuItem> : null}
        {resources ? <DropdownMenuItem onSelect={() => resource('evaluation')}>{RESOURCE_LABEL.evaluation}</DropdownMenuItem> : null}
        {removable ? <>
          {!current || resources ? <DropdownMenuSeparator /> : null}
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

export function CourseRow({ course, actions, today, now, review, leverage = 0 }: {
  course: CourseRecord; actions: Actions; today: string; now: Date; review?: ReviewItem; leverage?: number;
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

  if (course.status === 'completed') return <li id={id} tabIndex={-1}
    className="flex flex-wrap items-start gap-x-4 gap-y-2 py-4 first:pt-1 last:pb-1 focus:bg-course-soft">
    <div className="min-w-0 flex-[1_1_13rem] space-y-1">
      <div className="flex items-baseline justify-between gap-2">
        {title}
        {course.score != null || course.gradeLabel
          ? <span className="shrink-0 text-xl font-medium tabular sm:hidden">{course.gradeLabel || `${course.score} 分`}</span>
          : null}
      </div>
      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">{credits}<span>{category}</span>
        {course.assumed ? <span>培养方案推断</span> : null}{course.retake ? <span>重修</span> : null}
      </p>
      {metadata ? <p className="meta-zh wrap-anywhere">{metadata}</p> : null}
      <ConfirmCredits course={course} actions={actions} />
    </div>
    <div className="ml-auto flex shrink-0 flex-col items-end gap-2">
      {course.score != null || course.gradeLabel ? <span className="hidden text-xl font-medium tabular sm:inline">{course.gradeLabel || `${course.score} 分`}</span> : null}
      <CourseActions course={course} actions={actions} />
    </div>
  </li>;

  const days = course.examAt ? diffDays(course.examAt, today) : undefined;
  const soon = days !== undefined && days >= 0 && days <= 7;
  const urgent = review && (review.risk === '高' || soon || ((review.room ?? 0) > 0 && review.priority >= 30));
  const examStart = course.examAt ? examStartAt(course) : undefined;
  const examClock = course.examAt ? examStartClock(course.examAt, course.examStartPeriod) : undefined;
  const examPeriod = examPeriodLabel(course);
  const examRemaining = examStart ? formatExamRemaining(examStart, now) : undefined;
  return <li id={id} tabIndex={-1} className="py-4 first:pt-1 last:pb-1 focus:bg-course-soft">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="min-w-0 flex-[1_1_13rem] space-y-1">
        <button type="button" aria-expanded={expanded} aria-controls={`${id}-detail`} onClick={() => setExpanded((open) => !open)}
          className="control-focus flex w-full items-center gap-2 text-left">
          {title}
        </button>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">{credits}<span>{category}</span>
          {course.assumed ? <span>培养方案推断</span> : null}{course.retake ? <span>重修</span> : null}
        </p>
        {soon || urgent ? <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {soon ? <span className="text-destructive-ink">
            {days === 0 ? '今天' : days === 1 ? '明天' : `${days} 天后`}{examClock ? ` ${examClock}` : ''} 考试
            {examRemaining ? ` · ${examRemaining}` : ''}
          </span> : null}
          {urgent && review ? <span className="text-warning-ink">优先复习</span> : null}
        </p> : null}
        <ConfirmCredits course={course} actions={actions} />
      </div>
      <button type="button" aria-expanded={expanded} aria-controls={`${id}-detail`} aria-label={`${expanded ? '收起' : '展开'}${course.name}`}
        onClick={() => setExpanded((open) => !open)}
        className="control-focus flex size-11 shrink-0 items-center justify-center text-ink-2 hover:text-ink">
        <ChevronDown aria-hidden className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
      </button>
      <div className="ml-auto flex shrink-0 flex-col items-end gap-2">
        <CourseActions course={course} actions={actions} />
      </div>
    </div>
    {expanded ? <div id={`${id}-detail`} className="mt-3 space-y-3 border-t border-line pt-3">
      {metadata ? <p className="meta-zh wrap-anywhere">{metadata}</p> : null}
      {course.examAt ? <p className={soon ? 'text-destructive' : 'text-ink-2'}>
        考试时间：{examStartLabel(course)}{examPeriod ? `（${examPeriod}）` : ''}
        {days !== undefined && days < 0 ? '（已结束）' : examRemaining ? ` · ${examRemaining}` : ''}
      </p> : null}
      {course.credits ? <>
        <div className="space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-1"><span className="text-base font-medium">预估分</span>
            {course.expectedScore == null ? <span className="meta-zh">未填 默认 {DEFAULT_EXPECTED} 分</span> : null}</div>
          <ScoreControl label={`${course.name}的预估分`} value={localData.expected[course.id] ?? course.expectedScore ?? DEFAULT_EXPECTED} integer
            onChange={(value) => actions.setExpectedScore(course.id, value)} />
        </div>
        {leverage > 0 ? <p className="text-sm text-ink-2">每提高
          <span className="mx-1 text-base font-semibold tabular-nums text-ink">1</span>分，预计总加权
          <span className="ml-1.5 text-base font-semibold tabular-nums" style={{ color: 'var(--academic)' }}>{signed(leverage / 10)}</span>
        </p> : null}
      </> : null}
    </div> : null}
  </li>;
}
