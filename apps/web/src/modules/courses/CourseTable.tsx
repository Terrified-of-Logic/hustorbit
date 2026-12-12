import { Fragment, memo, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronRight, ClipboardPaste, Search, Undo2 } from 'lucide-react';
import { weightedScore, type CourseRecord, type ReviewItem } from '@hustorbit/rules';
import { policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { useProfile } from '@/app/store';
import { ConfirmDialog } from '@/components/common';
import { DesktopFilters, type FilterField } from '@/components/DesktopFilters';
import { useEnteredKeys } from '@/components/motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { semesterLabel } from './CourseEditor';
import { CourseActions, CourseDetails, type Actions } from './CourseRow';
import { GradePaste } from './GradePaste';
import { gradeRows, normalize, type GradeRow } from './gradeRows';
import { useGradeDrafts } from './useGradeDrafts';

interface TableProps {
  accountId: string;
  originals: CourseRecord[];
  matched: CourseRecord[];
  currentCount: number;
  kind: 'current' | 'completed';
  focused?: string;
  today: string;
  actions: Actions;
  review: Map<string, ReviewItem>;
  leverage: Record<string, number>;
  ready: boolean;
  reliable: boolean;
  weighted: number | null;
  add: ReactNode;
  children: ReactNode;
}

// The menus and dialogs don't need to reconcile on every grade keystroke.
const RowActions = memo(CourseActions);
const defaults = { term: '', issue: '', order: 'credits' };
const filters = { search: '', ...defaults };

function shortTerm(term?: string) {
  if (!term || !/^\d{4}[12]$/.test(term)) return term || '—';
  return term[4] === '1' ? `${term.slice(0, 4)} · 秋` : `${Number(term.slice(0, 4)) + 1} · 春`;
}

function courseFields(rows: GradeRow[], current: boolean) {
  const terms = new Set<string>();
  let hasExams = false;
  for (const { course } of rows) {
    if ((course.status === 'in_progress') !== current) continue;
    if (course.term) terms.add(course.term);
    if (course.examAt) hasExams = true;
  }
  const fields: FilterField<keyof typeof defaults>[] = [];
  if (terms.size > 1) fields.push({ key: 'term', label: '学期', options: [
    { value: '', label: '全部学期' },
    ...[...terms].sort().reverse().map((term) => ({ value: term, label: shortTerm(term) })),
  ] });
  const issues = [{ value: '', label: '全部' }, { value: 'credits', label: '学分待确认' }];
  const orders = [{ value: 'credits', label: '学分从高到低' }];
  if (current) {
    if (hasExams) orders.push({ value: 'exam', label: '考试日期从早到晚' });
    orders.push({ value: 'review', label: '复习优先级' });
  } else {
    issues.push({ value: 'missing', label: '未录成绩' }, { value: 'failed', label: '不及格' });
    orders.push({ value: 'score', label: '成绩从高到低' });
  }
  fields.push({ key: 'issue', label: '状态', options: issues }, { key: 'order', label: '排序', options: orders });
  return fields;
}

function moveFocus(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
  event.preventDefault();
  const inputs = event.currentTarget.closest('tbody')?.querySelectorAll<HTMLInputElement>('input[data-grade]:enabled');
  if (!inputs) return;
  const index = Array.prototype.indexOf.call(inputs, event.currentTarget);
  inputs[index + (event.shiftKey ? -1 : 1)]?.focus();
}

function visibleRows(rows: GradeRow[], current: boolean, { search, term, issue, order }: typeof filters, review: TableProps['review']) {
  const query = normalize(search);
  const result = rows.filter(({ course, input }) => {
    if (current !== (course.status === 'in_progress') || (term && term !== course.term)) return false;
    if (issue === 'missing' && (course.score != null || course.gradeLabel)) return false;
    if (issue === 'credits' && course.credits > 0) return false;
    if (issue === 'failed' && (course.score == null || course.score >= 60)) return false;
    return !query || normalize(course.name).includes(query) || normalize(course.code).includes(query) || normalize(input.courseCode || '').includes(query);
  });
  // Use saved values only. A keystroke must never move a row during entry.
  if (order !== 'credits') result.sort(({ course: a }, { course: b }) => {
    if (order === 'exam') return (a.examAt || '9999-12-31').localeCompare(b.examAt || '9999-12-31');
    if (order === 'score') return (b.score ?? -1) - (a.score ?? -1);
    return (review.get(b.id)?.priority ?? -1) - (review.get(a.id)?.priority ?? -1);
  });
  return result;
}

export function CourseTable(props: TableProps) {
  const { accountId, originals, matched, currentCount, kind, today, ready, reliable, weighted, review, leverage, actions } = props;
  const { key } = useLocation();
  const { record } = useProfile();
  const { policy, published, precision } = useAcademicCatalog();
  const current = kind === 'current';
  const rows = useMemo(() => gradeRows(matched, originals), [matched, originals]);
  const { drafts, changes, errors, saving, message, stage, discard, save } = useGradeDrafts(accountId, rows, ready);
  const [paste, setPaste] = useState<string>();
  const [discardOpen, setDiscardOpen] = useState(false);
  const [view, setView] = useState({ key, ...filters });
  const fields = useMemo(() => courseFields(rows, current), [rows, current]);
  const filter = useMemo(() => {
    if (view.key !== key) return filters;
    // Saving grades can move the last course of a term out of this view.
    const next = { ...filters, search: view.search };
    for (const field of fields) {
      if (field.options.some((option) => option.value === view[field.key])) next[field.key] = view[field.key];
    }
    return next;
  }, [fields, key, view]);
  const visible = useMemo(() => visibleRows(rows, current, filter, review), [rows, current, filter, review]);
  const entered = useEnteredKeys(visible.map(({ course }) => course.id));
  const [detail, setDetail] = useState<{ key: string; id?: string }>();
  const expanded = detail?.key === key ? detail.id : props.focused;
  const hidden = drafts.size ? visible.reduce((count, { course }) => count - Number(drafts.has(course.id)), drafts.size) : 0;
  const hasFailure = [...drafts.values()].some((draft) => draft.error);
  const canPreview = reliable && !saving && !errors.size;
  let projected: number | null = null;
  if (canPreview && changes.size) {
    const proposed = matched.map((course): CourseRecord => {
      const score = changes.get(course.id);
      return score === undefined ? course : { ...course, score, status: 'completed', gradeLabel: '' };
    });
    projected = weightedScore(policyRecords(proposed, published, record?.enrollmentYear), policy).weighted;
  }

  return <section id={`courses-${kind}`} className="min-w-0 border-t-2 border-course bg-card text-sm shadow-card"
    onKeyDown={(event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's' && !event.nativeEvent.isComposing) {
        event.preventDefault();
        if (paste === undefined && !discardOpen && event.currentTarget.contains(event.target as Node)) void save();
      }
    }}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3">
      <nav aria-label="课程视图" className="flex">
        {(['current', 'completed'] as const).map((id) => <Link key={id} to={`?tab=${id}`} aria-current={id === kind ? 'page' : undefined}
          className="control-focus border-b-2 border-transparent px-3 py-3 font-medium text-ink-2 aria-[current=page]:border-course aria-[current=page]:text-course-ink">
          {id === 'current' ? `在修课程 · ${currentCount}` : `已修课程 · ${matched.length - currentCount}`}
        </Link>)}
      </nav>
      <div className="flex gap-2 py-2">
        <Button size="sm" variant="outline" disabled={!ready || saving} onClick={() => setPaste('')}><ClipboardPaste />粘贴成绩</Button>
        {props.add}
      </div>
    </div>
    <div role="search" aria-label="课程搜索" className="flex items-center gap-3 p-3">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-ink-2" />
        <Input type="search" aria-label="搜索课程名或代码" placeholder="搜索课程名或代码" className="pl-10" value={filter.search}
          onChange={(event) => setView({ ...filter, key, search: event.target.value })} />
      </div>
      <DesktopFilters key={kind} label="筛选课程" fields={fields} defaults={defaults} value={filter}
        onChange={(next) => setView({ ...next, search: filter.search, key })} />
    </div>
    <div className="sticky top-[65px] z-10 space-y-2 border-y border-line bg-course-soft px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
          当前加权 <strong className="text-base">{reliable && !saving ? weighted?.toFixed(precision) ?? '—' : '—'}</strong>
          <span aria-hidden="true">→</span>预计加权 <strong className="text-base text-course-ink">{canPreview ? projected?.toFixed(precision) ?? '—' : '—'}</strong>
          <span className="meta-zh">{!reliable ? '数据未就绪' : errors.size ? '待修正' : published ? '学院口径' : '通用估算'}</span>
        </div>
        <div className="flex items-center gap-2">
          {drafts.size ? <Button size="sm" variant="ghost" disabled={saving} onClick={() => setDiscardOpen(true)}>放弃修改</Button> : null}
          <Button size="sm" disabled={!ready || saving || !drafts.size} onClick={() => void save()}>
            {saving ? '保存中…' : hasFailure ? '重试保存' : '保存成绩'}{drafts.size ? ` · ${drafts.size}` : ''}
          </Button>
        </div>
      </div>
      {message ? <p role="status">{message}</p> : null}
      {drafts.size ? <details key={hasFailure ? 'failure' : 'drafts'} open={hasFailure}>
        <summary className="control-focus cursor-pointer font-medium">{drafts.size} 门未保存{hidden ? `（含未显示的 ${hidden} 门）` : ''}{errors.size ? ` · ${errors.size} 门需修正` : ''}</summary>
        <ul className="mt-1 max-h-[min(18dvh,9rem)] divide-y divide-line overflow-y-auto">
          {[...drafts].map(([id, draft]) => <li key={id} className="flex items-center gap-2 wrap-anywhere">
            <span>{draft.name} · {draft.text || '空值'}</span>
            <span className="text-destructive-ink">{errors.get(id) || draft.error}</span>
            <Button variant="ghost" size="icon-sm" aria-label={`撤销${draft.name}成绩修改`} className="ml-auto" disabled={saving} onClick={() => discard(id)}><Undo2 /></Button>
          </li>)}
        </ul>
      </details> : null}
    </div>
    {props.children}
    {visible.length ? <div className="overflow-x-auto">
      <table className="w-full min-w-[36rem] table-fixed text-left tabular-nums">
        <thead className="bg-paper-2 text-ink-2"><tr className="[&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
          <th scope="col">课程 / 代码</th><th scope="col" className="w-1/5">教师 / 学期</th><th scope="col" className="w-18">学分</th>
          {current ? <th scope="col" className="w-23">考试 / 复习</th> : null}
          <th scope="col" className="w-23">实际成绩</th><th scope="col" className="w-20 text-right">操作</th>
        </tr></thead>
        <tbody className="divide-y divide-line">
          {visible.map((row) => {
            const { course, blocked } = row;
            const { id, name, examAt, score } = course;
            const item = review.get(id);
            const draft = drafts.get(id);
            const error = errors.get(id) || draft?.error;
            const open = expanded === id;
            const days = examAt ? (Date.parse(examAt) - Date.parse(today)) / 86_400_000 : undefined;
            return <Fragment key={id}>
              <tr id={`course-${id}`} tabIndex={-1} className={`scroll-mt-44 hover:bg-paper focus-within:bg-course-soft [&>td]:px-2 [&>td]:py-2${entered.has(id) ? ' row-enter' : ''}`}>
                <th scope="row" className="p-2 font-medium">
                  <button className="control-focus flex w-full items-center gap-1 text-left hover:underline" aria-expanded={open}
                    onClick={() => setDetail({ key, id: open ? undefined : id })}>
                    <ChevronRight className={`size-4 shrink-0 ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
                    <span className="min-w-0 wrap-anywhere">{name}</span>
                  </button>
                  <p className="meta-zh pl-5 wrap-anywhere">{[row.input.courseCode || course.code, course.assumed && '培养方案推断', course.retake && '重修'].filter(Boolean).join(' · ')}</p>
                </th>
                <td className="wrap-anywhere">{course.instructor || '—'}<p className="meta-zh" title={semesterLabel(course.term)}>{shortTerm(course.term)}</p></td>
                <td>{course.credits > 0 ? course.credits : <button className="control-focus text-warning-ink underline" onClick={() => setDetail({ key, id })}>待确认</button>}
                  <p className="meta-zh">{course.extracurricular ? '课外必修' : course.categoryKnown === false ? '待核对' : course.category}</p>
                </td>
                {current ? <td><span title={examAt} className={days !== undefined && days >= 0 && days <= 7 ? 'text-destructive-ink' : ''}>{examAt?.slice(5) || '—'}</span>
                  {item ? <p className="meta-zh">{item.risk}风险 · {item.suggestedDays}天</p> : null}
                </td> : null}
                <td>{blocked ? <div title={blocked} className="wrap-anywhere">{course.gradeLabel || (score ?? '未录')}<p className="meta-zh">{blocked}</p></div>
                  : <Input id={`grade-${id}`} data-grade="" aria-label={`${name}实际成绩`} inputMode="decimal" autoComplete="off" placeholder="未录"
                    className={`h-8 scroll-mt-48 px-1 text-center tabular-nums ${error ? '' : draft ? 'border-course! bg-course-soft!' : score != null && score < 60 ? 'text-destructive-ink!' : ''}`}
                    disabled={saving || !ready} value={draft?.text ?? score ?? ''} aria-invalid={Boolean(error)} aria-describedby={error ? `grade-error-${id}` : undefined}
                    onFocus={(event) => event.currentTarget.select()} onKeyDown={moveFocus}
                    onChange={(event) => stage([{ row, value: event.target.value }])}
                    onPaste={(event) => {
                      const text = event.clipboardData.getData('text/plain');
                      if (/[\t\r\n]/.test(text)) { event.preventDefault(); setPaste(text); }
                    }} />}
                </td>
                <td><RowActions compact locked={Boolean(draft || saving)} course={course} actions={actions} /></td>
              </tr>
              {error || open ? <tr className="row-enter"><td colSpan={current ? 6 : 5} className="space-y-2 bg-paper px-4 py-2">
                {error ? <p role="alert" id={`grade-error-${id}`} className="wrap-anywhere text-destructive-ink">{name}：{error}</p> : null}
                {open ? <CourseDetails course={course} actions={actions} today={today} leverage={leverage[id]} /> : null}
              </td></tr> : null}
            </Fragment>;
          })}
        </tbody>
      </table>
    </div> : (current ? currentCount : matched.length - currentCount) ? <p className="p-4 text-center">没有匹配的课程。
      <Button variant="link" onClick={() => setView({ key, ...filters })}>清除筛选</Button></p> : null}
    {paste !== undefined ? <GradePaste initial={paste} rows={rows} drafts={drafts} ready={ready}
      onClose={() => setPaste(undefined)} onConfirm={(items) => { stage(items); setPaste(undefined); }} /> : null}
    <ConfirmDialog open={discardOpen} title="放弃所有未保存的成绩？" description="在修和已修课程的成绩草稿都将被清除，已保存的成绩不受影响。"
      confirmLabel="放弃修改" onCancel={() => setDiscardOpen(false)} onConfirm={() => { discard(); setDiscardOpen(false); }} />
  </section>;
}
