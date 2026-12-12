import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { addDays, diffDays } from '@hustorbit/rules';
import { ApiError, describeError, type PlanRecord } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp, usePlan } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { useEnteredKeys } from '@/components/motion';
import { DeadlineOrbit, type PlanEntry } from './DeadlineOrbit';
import { PlanItem } from './PlanItem';

interface Snapshot {
  data?: PlanRecord;
  error?: string;
  loading: boolean;
  reload: () => void;
  update: (record: PlanRecord) => void;
}

// The plan API is per event. Reuse the exact cache entry and version used by PlanItem.
function PlanSource({ id, report }: { id: string; report: (id: string, resource: Snapshot) => void }) {
  const { api, account, planningRevision } = useApp();
  const { data, loading, error, reload, update } = useResource<PlanRecord>(api, `/plans/${encodeURIComponent(id)}`, account ? `${account.id}:${planningRevision}` : null);
  useEffect(() => {
    report(id, { data, loading, error, reload, update });
  }, [id, data, loading, error, reload, update, report]);
  return null;
}

interface BoardProps {
  items: PlanEntry[];
  today: string;
}

type Period = '未完成' | '本周' | '已完成';

function Timeline({ items, today, busy, setBusy, reveal }: BoardProps & {
  busy: boolean;
  setBusy: (busy: boolean) => void;
  reveal: (id: string, taskId?: string) => void;
}) {
  const { api, refreshHome } = useApp();
  const [period, setPeriod] = useState<Period>('未完成');
  const [plans, setPlans] = useState<Map<string, Snapshot>>(() => new Map());
  const report = useCallback((id: string, snapshot: Snapshot) => {
    setPlans((previous) => new Map(previous).set(id, snapshot));
  }, []);
  const [result, setResult] = useState<{ text: string; error?: boolean; undo?: { id: string; task: string; version: string } }>();
  const start = addDays(today, -((new Date(today).getUTCDay() + 6) % 7));
  const end = addDays(start, 6);
  const rows = items.flatMap(({ competition }) => (plans.get(competition.id)?.data?.tasks ?? [])
    .filter((task) => period === '已完成' ? task.done : !task.done && (period !== '本周' || (task.dueDate && task.dueDate >= start && task.dueDate <= end)))
    .map((task) => ({ competition, task })))
    .sort((a, b) => (a.task.dueDate ?? '9999').localeCompare(b.task.dueDate ?? '9999'));
  const loading = items.some(({ competition }) => plans.get(competition.id)?.loading !== false);
  const errors = items.filter(({ competition }) => plans.get(competition.id)?.error);
  const entered = useEnteredKeys(rows.map(({ task, competition }) => `${competition.id}:${task.id}`));

  async function change(id: string, taskId: string, undoVersion?: string) {
    const source = plans.get(id);
    const record = source?.data;
    const task = record?.tasks.find((item) => item.id === taskId);
    if (busy || !source || source.loading || !record || !task) return;
    if (undoVersion && record.updatedAt !== undoVersion) {
      setResult({ text: '任务已经更新，请重新核对。', error: true });
      return;
    }
    setBusy(true);
    setResult(undefined);
    try {
      const tasks = record.tasks.map((item) => item.id === taskId ? { ...item, done: !item.done } : item);
      const saved = await api<PlanRecord>(`/plans/${encodeURIComponent(id)}/tasks`, { method: 'PUT', body: { tasks, updatedAt: record.updatedAt } });
      source.update(saved);
      report(id, { ...source, data: saved });
      refreshHome();
      setResult({ text: undoVersion ? '已撤销' : `${task.done ? '已移回待办' : '已完成'}「${task.title}」`,
        undo: undoVersion ? undefined : { id, task: taskId, version: saved.updatedAt } });
    } catch (cause) {
      setResult({ text: describeError(cause), error: true });
      if (cause instanceof ApiError && cause.code === 'PLAN_CHANGED') source.reload();
    } finally { setBusy(false); }
  }

  const undo = result?.undo;
  return <SectionCard title="任务时间表" accent="competition" actions={<div className="flex gap-1" role="group" aria-label="任务范围">
    {(['未完成', '本周', '已完成'] as const).map((scope) => <Button key={scope} variant="choice" size="sm" aria-pressed={period === scope} onClick={() => setPeriod(scope)}>{scope}</Button>)}
  </div>}>
    {items.map(({ competition }) => <PlanSource key={competition.id} id={competition.id} report={report} />)}
    {period === '本周' ? <p className="text-sm text-ink-2">{start} 至 {end}</p> : null}
    {loading ? <p role="status">正在汇总任务…</p> : null}
    {errors.map(({ competition }) => <p key={competition.id} role="alert" className="text-sm text-destructive-ink">
      {competition.name}：{plans.get(competition.id)?.error} <Button size="sm" variant="outline" onClick={plans.get(competition.id)?.reload}>重试</Button>
    </p>)}
    {busy || result ? <div role={result?.error ? 'alert' : 'status'} className="flex min-h-10 items-center justify-between gap-2 bg-paper px-3 text-sm">
      {busy ? '保存中…' : result?.text}{undo ? <Button size="sm" variant="link" onClick={() => void change(undo.id, undo.task, undo.version)}>撤销</Button> : null}
    </div> : null}
    {rows.length ? <ul className="mt-2 divide-y divide-line/50">{rows.map(({ task, competition }) => {
      const days = task.dueDate ? diffDays(task.dueDate, today) : undefined;
      const source = plans.get(competition.id);
      return <li key={`${competition.id}:${task.id}`} className={`grid min-h-14 grid-cols-[2rem_7rem_minmax(0,1fr)_minmax(0,0.8fr)] items-center gap-2 text-sm${entered.has(`${competition.id}:${task.id}`) ? ' item-enter' : ''}`}>
        <label className="grid size-8 cursor-pointer place-items-center">
          <input type="checkbox" className="size-4" checked={task.done} aria-label={`${task.done ? '取消完成' : '完成'} ${task.title}`}
            disabled={busy || source?.loading || Boolean(source?.error)} onChange={() => void change(competition.id, task.id)} />
        </label>
        <span className={!task.done && days !== undefined && days <= 1 ? 'text-destructive-ink' : 'text-ink-2'}>
          {days === 0 ? '今天' : days === 1 ? '明天' : task.dueDate ?? '未设日期'}{days !== undefined && days < 0 && !task.done ? ' · 逾期' : ''}
        </span>
        <button className="min-h-11 text-left font-medium wrap-anywhere hover:underline" disabled={busy} onClick={() => reveal(competition.id, task.id)}>{task.title}</button>
        <button className="min-h-11 text-left wrap-anywhere text-competition-ink hover:underline" disabled={busy} onClick={() => reveal(competition.id)}>{competition.name}</button>
      </li>;
    })}</ul> : !loading && !errors.length ? <p className="py-5 text-sm text-ink-2">{period === '本周' ? '本周暂无到期待办' : '暂无任务'}</p> : null}
  </SectionCard>;
}

export function PlanBoard({ items, today }: BoardProps) {
  const { toggle } = usePlan();
  const { hash } = useLocation();
  const [timeline, setTimeline] = useState(false);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<{ id: string; taskId?: string }>();
  function reveal(id: string, taskId?: string) {
    if (busy) return;
    setTimeline(false);
    setTarget({ id, taskId });
  }
  useEffect(() => {
    if (hash && hash !== '#participated') setTimeline(false);
  }, [hash]);
  useEffect(() => {
    if (!target || timeline) return;
    const section = document.getElementById(target.id);
    if (!section) return;
    const row = target.taskId ? document.getElementById(`plan-task-${target.id}-${target.taskId}`) : null;
    const details = row?.closest('details');
    if (details) details.open = true;
    const element = row ?? section;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: 'center' });
    setTarget(undefined);
  }, [timeline, target]);
  return <div className="space-y-3">
    <div className="flex items-center gap-2">
      <h2 className="mr-3 text-xl font-semibold">备战计划</h2>
      <Button size="sm" variant="choice" disabled={busy} aria-pressed={!timeline} onClick={() => setTimeline(false)}>按比赛</Button>
      <Button size="sm" variant="choice" disabled={busy} aria-pressed={timeline} onClick={() => setTimeline(true)}>按时间</Button>
      <Button asChild variant="link" className="ml-auto"><Link to="/app/competitions">浏览赛事</Link></Button>
    </div>
    <div className="workspace-split">
      {timeline ? <div key="timeline" className="item-enter min-w-0"><Timeline items={items} today={today} busy={busy} setBusy={setBusy} reveal={reveal} /></div>
        : <div key="by-event" className="item-enter min-w-0 space-y-4">
        {items.map(({ competition }) => <PlanItem key={competition.id} competition={competition} onRemove={() => void toggle(competition.id)} />)}
      </div>}
      <DeadlineOrbit items={items} today={today} reveal={reveal} />
    </div>
  </div>;
}
