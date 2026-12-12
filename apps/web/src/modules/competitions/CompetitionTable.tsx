import { Fragment, type ReactNode } from 'react';
import { Columns3, LayoutGrid, List, X } from 'lucide-react';
import type { RankedCompetition } from '@hustorbit/rules';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useCompetitionInfo } from './CompetitionDetail';
import { PlanButton, type EventPlan } from './CompetitionPlan';
import { canPrepare, countdown, countdownClass, eligibilityLabel, recognitionLabel, teamLabel } from './labels';

export const compareLimit = 3;

export function CompareCheck({ item, selected, toggle, card }: {
  item: RankedCompetition;
  selected: string[];
  toggle: (id: string) => void;
  card?: boolean;
}) {
  const { id, name } = item.competition;
  const checked = selected.includes(id);
  const full = !checked && selected.length >= compareLimit;
  return <label className={card ? 'mr-auto flex items-center gap-1.5 text-sm text-ink-2' : 'flex min-h-10 items-center justify-center'}
    title={full ? '最多选择 3 场比赛' : `对比「${name}」`}>
    <input type="checkbox" className="size-4 cursor-pointer accent-competition disabled:cursor-not-allowed disabled:opacity-40"
      aria-label={`对比「${name}」`} checked={checked} disabled={full} onChange={() => toggle(id)} />
    {card ? '对比' : null}
  </label>;
}

function Eligibility({ item }: { item: RankedCompetition }) {
  const detail = useCompetitionInfo(item.competition.id);
  const grades = item.competition.eligibleGrades;
  return <div className="space-y-1">
    <p className={item.eligible === false ? 'text-destructive' : undefined}>{eligibilityLabel(item.eligible)}</p>
    {grades.length ? <p>年级：{grades.join('、')}</p> : null}
    {detail.data?.eligibility ? <p className="text-ink-2">{detail.data.eligibility}</p> : null}
    {detail.loading ? <p role="status">正在读取参赛条件…</p> : null}
    {detail.error ? <Button size="sm" variant="outline" onClick={detail.reload}>重试读取参赛条件</Button> : null}
  </div>;
}

const dimensions: [string, (item: RankedCompetition) => ReactNode][] = [
  ['报名截止', (item) => <><p className="tabular">{item.competition.registrationEnd || '待公布'}</p>
    <span className={countdownClass(item.status)}>{countdown(item)}</span></>],
  ['组队方式', ({ competition }) => teamLabel(competition)],
  ['参赛资格', (item) => <Eligibility item={item} />],
  ['学院认定', ({ competition }) => recognitionLabel(competition)],
  ['备赛投入', ({ competition }) => competition.prepWeeks > 0 ? `建议备赛 ${competition.prepWeeks} 周` : '暂无备赛时长信息'],
];

export function CompetitionTools({ table, switchMode, selected, clear }: {
  table: boolean;
  switchMode: (table: boolean) => void;
  selected: RankedCompetition[];
  clear: () => void;
}) {
  return <>
    <div role="group" aria-label="赛事视图" className="flex shrink-0 bg-paper-2 p-1">
      <Button size="sm" variant="ghost" className="aria-pressed:bg-card aria-pressed:text-competition-ink" aria-pressed={!table} onClick={() => switchMode(false)}><LayoutGrid />卡片</Button>
      <Button size="sm" variant="ghost" className="aria-pressed:bg-card aria-pressed:text-competition-ink" aria-pressed={table} onClick={() => switchMode(true)}><List />列表</Button>
    </div>
    {selected.length > 0 ? <div className="flex shrink-0 items-center gap-1 border-l border-line/60 pl-3">
    <Dialog>
      <DialogTrigger asChild><Button disabled={selected.length < 2} title="勾选 2 至 3 场比赛进行对比">
        <Columns3 />对比 {selected.length}/{compareLimit}
      </Button></DialogTrigger>
      <DialogContent className="sm:max-w-[min(64rem,94vw)]!">
        <DialogHeader>
          <DialogTitle>赛事对比</DialogTitle>
          <DialogDescription className="sr-only">对比报名条件、学院认定和备赛投入</DialogDescription>
        </DialogHeader>
        <table className="w-full table-fixed text-left wrap-anywhere [&_td]:border [&_td]:p-3 [&_td]:align-top [&_th]:border [&_th]:bg-paper-2 [&_th]:p-3 [&_th]:font-medium">
          <thead><tr><th scope="col" className="w-28">比赛</th>{selected.map(({ competition }) =>
            <th scope="col" key={competition.id}>{competition.name}</th>)}</tr></thead>
          <tbody>{dimensions.map(([label, value]) => <tr key={label}>
            <th scope="row">{label}</th>{selected.map((item) => <td key={item.competition.id}>{value(item)}</td>)}
          </tr>)}</tbody>
        </table>
      </DialogContent>
    </Dialog>
    <Button size="icon-sm" variant="ghost" onClick={clear} aria-label="清空对比" title="清空对比"><X /></Button>
    </div> : null}
  </>;
}

export function CompetitionTable({ items, group, active, selected, toggle, planFor, open, personalized, entering }: {
  items: RankedCompetition[];
  group: string;
  active?: string;
  selected: string[];
  toggle: (id: string) => void;
  planFor: (id: string) => EventPlan;
  open: (id: string, trigger: HTMLButtonElement) => void;
  personalized: boolean;
  entering: Set<string>;
}) {
  return <div className="@container/events border border-line bg-card">
    <table className="w-full table-fixed text-left text-sm wrap-anywhere [&_td]:px-2 [&_td]:py-1.5 [&_th]:px-2 [&_th]:py-2 [&_th]:font-medium" aria-label={`${group}比赛`}>
      <thead className="bg-paper-2 text-ink-2"><tr>
        <th scope="col" className="w-12 text-center">对比</th>
        <th scope="col">比赛名称</th>
        <th scope="col" className="w-32">报名截止</th>
        <th scope="col" className="hidden w-28 @min-[38rem]/events:table-cell">组队方式</th>
        <th scope="col" className="hidden w-36 @min-[55rem]/events:table-cell">报名资格</th>
        <th scope="col" className="hidden w-28 @min-[46rem]/events:table-cell">学院认定</th>
        <th scope="col" className="w-28 text-right">操作</th>
      </tr></thead>
      <tbody>{items.map((item) => {
        const { competition, eligible, fit } = item;
        const { id, name, registrationEnd } = competition;
        const plan = planFor(id);
        return <Fragment key={id}>
          <tr className={`cursor-pointer border-t border-line hover:bg-paper-2 data-[active=true]:bg-competition-soft${entering.has(id) ? ' row-enter' : ''}`} data-active={active === id}
            onClick={(event) => {
              if ((event.target as Element).closest('a, button, input, label')) return;
              event.currentTarget.querySelector<HTMLButtonElement>('[data-event-id]')?.click();
            }}>
            <td><CompareCheck item={item} selected={selected} toggle={toggle} /></td>
            <td>
              <button className="control-focus block w-full cursor-pointer text-left font-medium hover:underline aria-current:text-competition-ink"
                data-event-id={id} aria-current={active === id || undefined} onClick={(event) => open(id, event.currentTarget)}>{name}</button>
              <div className="flex flex-wrap gap-x-2 text-ink-2">
                <span>{competition.level || '级别待核实'}</span>
                {personalized && fit !== null ? <span className="text-competition-ink">适合度 {fit}</span> : null}
                <span className="@min-[38rem]/events:hidden">{teamLabel(competition)}</span>
                <span className="@min-[46rem]/events:hidden">{recognitionLabel(competition)}</span>
                <span className="@min-[55rem]/events:hidden">{eligibilityLabel(eligible)}</span>
              </div>
            </td>
            <td><div className="tabular">{registrationEnd || '待公布'}</div>
              <span className={countdownClass(item.status)}>{countdown(item)}</span></td>
            <td className="hidden @min-[38rem]/events:table-cell">{teamLabel(competition)}</td>
            <td className="hidden @min-[55rem]/events:table-cell">{eligibilityLabel(eligible)}</td>
            <td className="hidden @min-[46rem]/events:table-cell">{recognitionLabel(competition)}</td>
            <td className="text-right">{plan && (plan.inPlan || canPrepare(item)) ? <PlanButton small plan={plan} /> :
              <Button size="sm" variant="outline" onClick={(event) => open(id, event.currentTarget)}>查看详情</Button>}</td>
          </tr>
          {plan?.feedback ? <tr><td colSpan={7}>{plan.feedback}</td></tr> : null}
        </Fragment>;
      })}</tbody>
    </table>
  </div>;
}
