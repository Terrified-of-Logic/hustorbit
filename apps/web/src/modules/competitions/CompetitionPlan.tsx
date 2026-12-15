import { useState, type ReactNode } from 'react';
import { Minus, Plus } from 'lucide-react';
import { cn } from 'cn';
import { usePlan } from '@/app/favorites';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';

type Write = { account: string; id: string; adding: boolean; status: 'pending' | 'success' | 'error' };

/** 列表和抽屉共享同一次写入。成功后先更新按钮，再由刷新后的计划列表接管。 */
export function useCompetitionPlan() {
  const { account } = useApp();
  const { has, toggle, loading, error, reload } = usePlan();
  const [write, setWrite] = useState<Write>();
  const current = write?.account === account?.id ? write : undefined;

  function planFor(id: string): EventPlan {
    const accountId = account?.id;
    if (!accountId) return;
    const change = current?.id === id ? current : undefined;
    const inPlan = change?.status === 'success' && (loading || error) ? change.adding : has(id);
    const pending = change?.status === 'pending';
    const failed = change?.status === 'error';
    const added = change?.status === 'success' && change.adding;
    const message = failed ? (error || '操作未完成，请重试。')
      : change?.status === 'success' && !added ? '已移出计划。' : null;
    const feedback = message ? <p role={failed ? 'alert' : 'status'} className={failed ? 'text-sm text-destructive' : 'text-sm text-competition-ink'}>
      {message}
    </p> : null;
    const save = async () => {
      const action = { account: accountId, id, adding: !inPlan };
      setWrite({ ...action, status: 'pending' });
      const success = await toggle(id);
      setWrite({ ...action, status: success ? 'success' : 'error' });
    };
    return { inPlan, feedback, pending, save, disabled: Boolean(loading || error || current?.status === 'pending') };
  }
  return { planFor, changedId: current?.id, error, reload };
}

export type EventPlan = {
  inPlan: boolean;
  feedback: ReactNode;
  pending: boolean;
  save: () => Promise<void>;
  disabled: boolean;
} | undefined;

export function PlanButton({ plan, small, iconOnMobile, variant = 'default' }: { plan: NonNullable<EventPlan>; small?: boolean; iconOnMobile?: boolean; variant?: 'default' | 'outline' }) {
  const label = plan.pending ? '保存中…' : plan.inPlan ? '移出计划' : '加入计划';
  return <Button size={small ? 'sm' : 'default'} aria-pressed={plan.inPlan} variant={plan.inPlan ? 'outline' : variant}
    aria-label={label}
    className={cn('min-w-0 whitespace-normal max-md:only:w-full', iconOnMobile ? 'icon-button-compact' : 'max-md:h-auto max-md:min-h-11')}
    disabled={plan.disabled} onClick={plan.save}>
    {iconOnMobile ? <>
      {plan.inPlan ? <Minus aria-hidden className="size-4 lg:hidden" /> : <Plus aria-hidden className="size-4 lg:hidden" />}
      <span className="max-lg:hidden">{label}</span>
    </> : label}
  </Button>;
}
