import { useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { FieldSelect } from '@/components/FieldSelect';
import { useApp, useData } from '@/app/store';
import { PlanSection } from './index';

type History = { id: string; name: string; level: string };

const STORAGE_PREFIX = 'hustorbit.history:';

function readHistory(accountId: string | undefined): History[] {
  if (!accountId) return [];
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + accountId);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item?.name === 'string') : [];
  } catch {
    return [];
  }
}

function writeHistory(accountId: string | undefined, items: History[]) {
  if (!accountId) return;
  try {
    localStorage.setItem(STORAGE_PREFIX + accountId, JSON.stringify(items));
  } catch {
    /* 本地存储不可用时仅当前会话生效 */
  }
}

/** 比赛 → 我参加的比赛：备战计划模块 + 参加过的比赛（可添加、可浏览）。 */
export function JoinedCompetitionsPage() {
  const { account } = useApp();
  const catalog = useData();
  const [pick, setPick] = useState('');
  const [custom, setCustom] = useState('');
  const [history, setHistory] = useState<History[]>(() => readHistory(account?.id));

  const options = useMemo(
    () => catalog.competitions.map((competition) => ({ value: competition.id, label: competition.name })),
    [catalog.competitions],
  );

  function save(next: History[]) {
    setHistory(next);
    writeHistory(account?.id, next);
  }

  function addCompetition() {
    const picked = catalog.competitions.find((competition) => competition.id === pick);
    const name = picked?.name ?? custom.trim();
    if (!name) return;
    if (history.some((item) => item.name === name)) return;
    save([...history, { id: picked?.id ?? name, name, level: picked?.level ?? '自行记录' }]);
    setPick('');
    setCustom('');
  }

  return (
    <div className="workspace-page">
      <header className="titled-subnav-header">
        <h1 className="h2 flex items-center gap-3">
          <span aria-hidden className="h-6 w-1.5" style={{ backgroundColor: 'var(--competition)' }} />比赛
        </h1>
        <SubNav group="competitions" />
      </header>

      <section className="space-y-3">
        <h2 className="h3">我参加的比赛</h2>
        <PlanSection />
      </section>

      <SectionCard title="参加过的比赛">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div className="grid gap-2 sm:grid-cols-2">
            <FieldSelect label="从赛事中选择" value={pick} placeholder="选择参加过的比赛"
              options={[{ value: '', label: '选择参加过的比赛' }, ...options]} onChange={setPick} />
            <div className="flex items-end gap-2">
              <input
                aria-label="自定义比赛名称"
                className="h-10 min-w-0 flex-1 border border-line bg-card px-3 text-sm"
                placeholder="也可以直接写比赛名"
                value={custom}
                maxLength={60}
                onChange={(event) => setCustom(event.target.value)}
              />
              <Button type="button" className="h-10 gap-1.5" onClick={addCompetition} disabled={!pick && !custom.trim()}>
                <Plus aria-hidden className="size-4" />添加
              </Button>
            </div>
          </div>
        </div>

        {history.length ? (
          <ul className="dashboard-list mt-3">
            {history.map((item) => (
              <li key={item.id} className="dashboard-row">
                <span className="min-w-0 font-medium">{item.name}</span>
                <span className="flex shrink-0 items-center gap-3 text-sm text-ink-2">
                  {item.level}
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`移除 ${item.name}`}
                    onClick={() => save(history.filter((entry) => entry.id !== item.id))}>
                    <X aria-hidden className="size-4" />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-ink-2">还没有记录参加过的比赛，可以从上面选择或手动填写</p>
        )}
      </SectionCard>
    </div>
  );
}
