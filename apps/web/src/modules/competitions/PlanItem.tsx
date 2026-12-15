import { useRef, useState } from 'react';
import { BookmarkMinus, ChevronRight, Ellipsis, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { diffDays, presentCompetition, type Competition } from '@hustorbit/rules';
import { ApiError, describeError, type PlanRecord, type PlanTask } from '@/app/api';
import { invalidateResources } from '@/app/query';
import { useResource } from '@/app/resources';
import { useApp, useData } from '@/app/store';
import { ConfirmDialog, DisclosureSummary, SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { CompetitionTiming, mobileDate } from './CompetitionTiming';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';

interface Editor {
  tasks: PlanTask[];
  existing: boolean;
  base: PlanRecord;
}

function TaskEditor({ editor, busy, error, onClose, onSubmit }: {
  editor: Editor;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (tasks: PlanTask[], message: string) => void;
}) {
  const [tasks, setTasks] = useState(editor.tasks);
  const [discard, setDiscard] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);
  const [deleting, setDeleting] = useState(false);
  function close() {
    if (busy) return;
    if (tasks !== editor.tasks) { setDiscard(true); return; }
    onClose();
  }
  function edit(id: string, patch: Partial<PlanTask>) {
    setDiscard(false);
    setTasks((current) => current.map((task) => task.id === id ? { ...task, ...patch } : task));
  }
  const heading = editor.existing ? '编辑任务' : tasks.length > 1 ? '确认建议任务' : '新增任务';
  return <Sheet open onOpenChange={(open) => { if (!open) close(); }}>
    <SheetContent side="right" className="w-full! max-w-[460px]! gap-0 p-0" showCloseButton={!busy}
      onOpenAutoFocus={(event) => { event.preventDefault(); firstInput.current?.focus(); }}>
      <SheetHeader className="border-b pr-14">
        <SheetTitle>{heading}</SheetTitle>
        <SheetDescription>截止日期选填。保存后可在计划里直接勾选完成。</SheetDescription>
      </SheetHeader>
      <form className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" onSubmit={(event) => {
        event.preventDefault();
        if (busy || tasks.some((task) => !task.title.trim())) return;
        const next = editor.existing ? editor.base.tasks.map((task) => task.id === tasks[0].id ? tasks[0] : task) : [...editor.base.tasks, ...tasks];
        onSubmit(next, '任务已保存');
      }}>
        {tasks.map((task, index) => <fieldset key={task.id} disabled={busy} className="space-y-3">
          <Label className="flex flex-col items-start">任务名称{tasks.length > 1 ? ` ${index + 1}` : ''}
            <Input ref={index === 0 ? firstInput : undefined} required maxLength={100} value={task.title} onChange={(event) => edit(task.id, { title: event.target.value })} />
          </Label>
          <Label className="flex flex-col items-start">截止日期
            <Input type="date" value={task.dueDate ?? ''} onChange={(event) => edit(task.id, { dueDate: event.target.value || null })} />
          </Label>
        </fieldset>)}
        {editor.existing ? <Button type="button" disabled={busy} variant="ghost" className="text-destructive-ink" onClick={() => setDeleting(true)}><Trash2 />删除任务</Button> : null}
        {deleting ? <div className="space-y-2" role="alert">
          <p>从计划删除「{tasks[0].title}」？</p>
          <Button type="button" disabled={busy} variant="outline" onClick={() => setDeleting(false)}>保留任务</Button>{' '}
          <Button type="button" disabled={busy} variant="destructive" onClick={() => onSubmit(editor.base.tasks.filter((task) => task.id !== tasks[0].id), '已删除任务')}>确认删除</Button>
        </div> : null}
        {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
        {discard ? <p role="alert">有未保存的修改，请保存或放弃。</p> : null}
        <div className="mobile-form-footer flex justify-end gap-2">
          <Button type="button" disabled={busy} variant="outline" onClick={discard ? onClose : close}>{discard ? '放弃修改' : '取消'}</Button>
          <Button type="submit" disabled={busy || tasks.some((task) => !task.title.trim())}>{busy ? '保存中…' : '保存任务'}</Button>
        </div>
      </form>
    </SheetContent>
  </Sheet>;
}

export function PlanItem({ competition, onRemove, mobile }: { competition: Competition; onRemove: () => void; mobile: boolean }) {
  const { api, account } = useApp();
  const { today } = useData();
  const path = `/plans/${encodeURIComponent(competition.id)}`;
  const plan = useResource<PlanRecord>(api, path, account?.id ?? null);
  const [editor, setEditor] = useState<Editor>();
  const [optimistic, setOptimistic] = useState<PlanTask[]>();
  const [feedback, setFeedback] = useState<{ message: string; undo?: PlanTask[] }>();
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const record = plan.data;
  const tasks = optimistic ?? record?.tasks ?? [];
  const pending = tasks.filter((task) => !task.done);
  const detailUrl = `/app/competitions?view=all&detail=${encodeURIComponent(competition.id)}`;
  const completed = tasks.filter((task) => task.done);
  const percent = tasks.length ? Math.round(100 * completed.length / tasks.length) : 0;
  const changed = record?.officialNodes.filter((node) => node.changed) ?? [];
  const deadlineDays = competition.registrationEnd ? diffDays(competition.registrationEnd, today) : null;

  function start(tasks: PlanTask[], existing = false) {
    if (!record) return;
    setError('');
    setEditor({ tasks, existing, base: record });
  }
  function close() {
    setEditor(undefined);
    setError('');
    trigger.current?.focus({ preventScroll: true });
  }
  async function save(next: PlanTask[], message: string, undoable = true) {
    const base = editor?.base ?? record;
    if (!base || busy) return;
    setBusy(true);
    setError('');
    if (!editor) setOptimistic(next);
    try {
      const saved = await api<PlanRecord>(`${path}/tasks`, { method: 'PUT', body: { tasks: next, updatedAt: base.updatedAt } });
      plan.update(saved);
      void invalidateResources('/home');
      if (editor) close();
      setFeedback({ message, undo: undoable ? base.tasks : undefined });
    } catch (cause) {
      setError(describeError(cause));
      if (cause instanceof ApiError && cause.code === 'PLAN_CHANGED') {
        setConflict(true);
        setFeedback(undefined);
      }
    } finally { setBusy(false); setOptimistic(undefined); }
  }
  async function acknowledge() {
    setBusy(true);
    setError('');
    try {
      await api<void>(`${path}/acknowledge`, { method: 'POST' });
      setFeedback({ message: '已确认时间节点变更' });
      plan.reload();
      void invalidateResources('/home');
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }
  const disabled = busy || plan.loading || conflict;
  function row(task: PlanTask) {
    const days = task.dueDate ? diffDays(task.dueDate, today) : undefined;
    const remaining = days === undefined ? '' : days < 0 ? `已逾期 ${-days} 天`
      : days === 0 ? '今天截止' : days === 1 ? '明天截止' : `还有 ${days} 天`;
    return <li key={task.id} className={mobile ? 'flex items-center gap-1 text-sm leading-5' : 'flex items-center gap-2 border-b border-line/45'}>
      <label className={`grid size-11 shrink-0 cursor-pointer place-items-center ${mobile ? '-ml-3' : ''}`}>
        <input type="checkbox" className={mobile ? 'size-4 accent-competition' : 'size-5'} aria-label={`${task.done ? '取消完成' : '完成'} ${task.title}`} checked={task.done} disabled={disabled}
          onChange={(event) => {
            const done = event.target.checked;
            void save(tasks.map((item) => item.id === task.id ? { ...item, done } : item), done ? `已完成「${task.title}」` : '已移回待办');
          }} />
      </label>
      <button type="button" disabled={disabled} className="control-focus flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 py-2 text-left" onClick={(event) => {
        trigger.current = event.currentTarget;
        start([task], true);
      }}>
        <span className="min-w-0 wrap-anywhere">
          <span className={task.done ? 'text-ink-2 line-through' : mobile ? 'line-clamp-2 font-medium' : 'text-base font-medium'}>{task.title}</span>
          {!task.done && days !== undefined && task.dueDate ? <span className={`block text-sm ${days <= 1 ? 'text-destructive-ink' : 'text-ink-2'}`}>
            {mobile
              ? days > 1 ? `${mobileDate(task.dueDate, today)}前完成` : remaining
              : `${task.dueDate} ${remaining}`}
          </span> : null}
          {changed.some((node) => node.id === task.affectedBy) ? <span className="block text-sm text-warning-ink">关联时间节点有变更，请核对</span> : null}
        </span><ChevronRight aria-hidden className="size-4 shrink-0 text-ink-2" />
      </button>
    </li>;
  }

  const content = <>
    {plan.loading && !record ? <p role="status">正在读取计划…</p> : null}
    {plan.error ? <p role="alert">{plan.error} <Button variant="outline" size="sm" onClick={plan.reload}>重试</Button></p> : null}
    {record ? <div className={mobile ? 'space-y-1.5 not-empty:pb-1' : 'space-y-3'}>
      {changed.length ? <div className="space-y-1 rounded-sm bg-warning-soft p-3">
        <p>时间节点有变化</p>
        {changed.map((node) => <p key={node.id}>{node.label} {node.date ?? '待公布'}</p>)}
        <Button size="sm" variant="outline" disabled={disabled} onClick={() => void acknowledge()}>确认已查看</Button>
      </div> : null}
      {!mobile ? <p className="text-sm">
        <span className="font-semibold" style={{ color: 'var(--competition)' }}>
          {competition.registrationEnd ? `报名截止 ${competition.registrationEnd}` : '报名截止时间待公布'}
        </span>
        {deadlineDays !== null && competition.registrationEnd ? <span className="ml-2 text-ink-2">
          {deadlineDays > 0 ? `还有 ${deadlineDays} 天` : deadlineDays === 0 ? '今天截止' : '已截止'}
        </span> : null}
      </p> : null}
      {tasks.length > (mobile ? 1 : 0) ? <div className="flex items-center gap-3"><Progress value={percent}
        className={mobile ? 'bg-competition-soft [&>[data-slot=progress-indicator]]:bg-competition' : undefined} aria-label={`完成度 ${percent}%`} />
        <span className="shrink-0 text-sm tabular-nums">已完成 {completed.length}/{tasks.length}</span></div> : null}
      {pending.length ? <ul className={mobile ? 'divide-y divide-line/30 border-t border-line/30' : undefined}>
        {pending.map(row)}
      </ul> : null}
      {completed.length ? <details><DisclosureSummary>已完成任务（{completed.length}）</DisclosureSummary><ul>{completed.map(row)}</ul></details> : null}
      {error && !editor ? <p role="alert" className="text-destructive-ink">{error}</p> : null}
      {conflict ? <Button variant="outline" onClick={() => { setError(''); setConflict(false); plan.reload(); }}>重新读取计划</Button> : null}
      {!error && (busy || feedback) ? <div role="status" className="flex flex-wrap items-center justify-between gap-1 rounded-sm bg-paper px-3 text-sm">
        <span className="py-2">{busy ? '保存中…' : feedback?.message}</span>
        {!busy && feedback?.undo ? <Button size="sm" variant="link" disabled={disabled} onClick={() => void save(feedback.undo!, '已撤销', false)}>撤销</Button> : null}
      </div> : null}
    </div> : null}
    {!mobile ? <div className="mt-8 flex flex-wrap justify-between gap-2 border-t border-line/45 pt-2">
      <Button asChild size="sm" variant="link"><Link to={detailUrl}>查看赛事与报名</Link></Button>
      <Button variant="ghost" size="sm" disabled={busy} onClick={() => setRemoving(true)}>移出计划</Button>
    </div> : null}
    {editor ? <TaskEditor editor={editor} busy={busy} error={error} onClose={close} onSubmit={save} /> : null}
    <ConfirmDialog open={removing} title="移出备战计划？" description={`「${competition.name}」将不再显示在备战列表中，不影响主办方的报名记录。`}
      confirmLabel="移出计划" onCancel={() => setRemoving(false)} onConfirm={() => { setRemoving(false); onRemove(); }} />
  </>;

  if (!mobile) return <div id={competition.id} className="scroll-mt-18">
    <SectionCard title={competition.name} accent="competition">{content}</SectionCard>
  </div>;

  return <article id={competition.id} className="event-card scroll-mt-18 rounded-lg bg-card px-3.5 shadow-xs">
    <div className="flex items-start gap-1">
      <Link to={detailUrl} aria-label={`查看赛事与报名：${competition.name}`}
        className="control-focus flex min-w-0 flex-1 flex-col gap-1 py-3 active:text-competition">
        <h3 className="line-clamp-2 text-pretty text-base leading-snug font-semibold wrap-anywhere">{competition.name}</h3>
        <CompetitionTiming item={presentCompetition(competition, today)} today={today} />
      </Link>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label={`更多操作：${competition.name}`}
            className="control-focus -mr-2 grid size-11 shrink-0 place-items-center text-ink-2">
            <Ellipsis aria-hidden className="size-5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem asChild className="min-h-11"><Link to={detailUrl}><ChevronRight aria-hidden />查看赛事与报名</Link></DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" className="min-h-11" disabled={busy} onSelect={() => setRemoving(true)}>
            <BookmarkMinus aria-hidden />移出计划
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    {content}
  </article>;
}
