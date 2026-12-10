import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  describeError, type AgentAcademicContext, type AgentPlanDraft, type AgentScenarioDraft, type ScenarioRecord,
} from '@/app/api';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';

interface DraftCardProps {
  title: string;
  children: ReactNode;
  destination: string;
  linkText: string;
  confirm: () => Promise<void>;
  onNavigate?: () => void;
  disabledReason?: string;
}

function DraftCard({ title, children, destination, linkText, confirm, onNavigate, disabledReason }: DraftCardProps) {
  const [state, setState] = useState<'ready' | 'saving' | 'saved' | 'dismissed'>('ready');
  const [error, setError] = useState('');
  const saving = useRef(false);

  async function save() {
    if (saving.current || state !== 'ready' || disabledReason) return;
    saving.current = true;
    setState('saving');
    setError('');
    try {
      await confirm();
      setState('saved');
    } catch (cause) {
      setState('ready');
      setError(describeError(cause));
    } finally {
      saving.current = false;
    }
  }

  if (state === 'dismissed') return <p className="text-xs text-muted-foreground">已忽略草稿</p>;
  return <section className="w-full space-y-2 rounded-lg border bg-background p-3 text-sm" aria-label={title}>
    <h3 className="font-medium">{title}</h3>
    {children}
    {error ? <p role="alert" className="text-destructive">{error}</p> : null}
    {state === 'saved' ? <p role="status">已保存 · <Link to={destination} onClick={onNavigate} className="underline">{linkText}</Link></p> :
      <>
        {disabledReason ? <p className="text-muted-foreground">{disabledReason}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" disabled={state === 'saving' || Boolean(disabledReason)} onClick={() => void save()}>
            {state === 'saving' ? '正在保存…' : '确认保存'}
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={state === 'saving'} onClick={() => setState('dismissed')}>忽略</Button>
        </div>
      </>}
  </section>;
}

export function ScenarioDraftCard({ draft, academic, onNavigate }: {
  draft: AgentScenarioDraft;
  academic?: AgentAcademicContext;
  onNavigate?: () => void;
}) {
  const { api, refreshWorkspace } = useApp();
  const current = new Map(academic?.inProgress?.map((course) => [course.id, course]));
  const baselineCredits = academic?.weighted?.credits ?? 0;
  const baselinePoints = (academic?.weighted?.score ?? 0) * baselineCredits;
  const credits = draft.courses.reduce((total, course) => total + course.credits, baselineCredits);
  const points = draft.courses.reduce((total, course) => total + course.credits * course.expected, baselinePoints);
  const changed = !academic?.weighted || academic.policyId !== draft.policyId || Math.abs(credits - draft.credits) > 1e-8 ||
    Math.abs(points / credits - draft.weighted) > 1e-8 || draft.courses.some((course) => current.get(course.id)?.credits !== course.credits);

  return <DraftCard title={`推演草稿 · ${draft.name}`} destination="/app/academic#scenarios" linkText="查看推演场景"
    onNavigate={onNavigate} disabledReason={changed ? '学业数据或授权已变化，请重新生成草稿。' : undefined}
    confirm={async () => {
      await api<ScenarioRecord>('/scenarios', { method: 'POST', body: {
        requestId: draft.id, name: draft.name, policyId: draft.policyId,
        courseIds: draft.courses.map((course) => course.id),
        expected: Object.fromEntries(draft.courses.map((course) => [course.id, course.expected])),
      } });
      refreshWorkspace('scenarios');
    }}>
    <p>推演加权 {draft.weighted.toFixed(draft.precision)} · 合计 {draft.credits} 学分</p>
    <ul className="space-y-1 text-muted-foreground">
      {draft.courses.map((course) => <li key={course.id}>{course.name}{course.term ? `（${course.term}）` : ''} · {course.expected} 分</li>)}
    </ul>
  </DraftCard>;
}

export function PlanDraftCard({ draft, onNavigate }: { draft: AgentPlanDraft; onNavigate?: () => void }) {
  const { api, refreshWorkspace } = useApp();
  const id = encodeURIComponent(draft.competitionId);
  return <DraftCard title={`备赛草稿 · ${draft.name}`} destination={`/app/plan#${id}`} linkText="查看备战计划" onNavigate={onNavigate}
    confirm={async () => {
      await api(`/plans/${id}/tasks`, { method: 'POST', body: { version: draft.version, tasks: draft.tasks } });
      refreshWorkspace('plans');
    }}>
    <ul className="space-y-1 text-muted-foreground">
      {draft.tasks.map((task) => <li key={task.id}>{task.dueDate} · {task.title}</li>)}
    </ul>
    <p className="text-muted-foreground">确认后追加到个人备战计划。</p>
  </DraftCard>;
}
