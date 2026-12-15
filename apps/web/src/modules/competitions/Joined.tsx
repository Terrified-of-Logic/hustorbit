import { useState } from 'react';
import { ArrowUp, Pin, Plus, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ConfirmDialog, PageTitle, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
import { FieldSelect } from '@/components/FieldSelect';
import { useApp, useData } from '@/app/store';
import {
  participatedFromCompetition, participatedId, readParticipated, writeParticipated,
  type ParticipatedCompetition,
} from '@/app/participated';
import { useCompetitionMobile } from './competition-results';
import { PlanList } from './index';

const LEVELS = ['国际级', '国家级', '省级', '校级', '未识别', '自行记录'];

/** 赛事库里没有对应条目时，用户可选的级别。 */
const blankRecord = (): ParticipatedCompetition => ({
  id: participatedId(), name: '', level: '自行记录', award: '', addedAt: '',
  category: '', organizer: '', edition: undefined,
  registrationStart: '', registrationEnd: '', eventStart: '', eventEnd: '', entryUrl: '',
});

/** 名称框 + 始终可见的下拉候选；选中库里赛事时其余字段只读。 */
function CompetitionPicker({
  value, onInput, onPick, onClear,
}: { value: string; onInput: (text: string) => void; onPick: (name: string) => void; onClear: () => void }) {
  const catalog = useData();
  const [open, setOpen] = useState(false);
  const keyword = value.trim();
  const options = catalog.competitions
    .filter((item) => !keyword || item.name.includes(keyword))
    .slice(0, 8);

  return <div className="relative">
    <Input
      value={value}
      maxLength={60}
      placeholder="搜索赛事库，或直接写比赛名"
      aria-label="比赛名称"
      autoComplete="off"
      onFocus={() => setOpen(true)}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
      onChange={(event) => { onInput(event.target.value); onClear(); setOpen(true); }}
    />
    {open ? <ul className="control-menu absolute z-20 mt-1 max-h-60 w-full overflow-auto border border-line-strong bg-card animate-in fade-in-0 slide-in-from-top-1 duration-150">
      {options.length ? options.map((item) => (
        <li key={item.id}>
          <button type="button" className="control-option block w-full px-3 py-2 text-left text-sm hover:bg-paper-2"
            onMouseDown={(event) => { event.preventDefault(); onPick(item.name); setOpen(false); }}>
            {item.name}
          </button>
        </li>
      )) : <li className="px-3 py-2 text-sm text-ink-2">赛事库里没有这个名称，添加时按手填记录</li>}
    </ul> : null}
  </div>;
}

function ParticipatedForm({ initial, onSave, onClose }: {
  initial?: ParticipatedCompetition;
  onSave: (record: ParticipatedCompetition) => void;
  onClose: () => void;
}) {
  const isNew = !initial;
  const catalog = useData();
  const [draft, setDraft] = useState<ParticipatedCompetition>(() => initial ?? blankRecord());
  const [libraryId, setLibraryId] = useState<string | undefined>(() =>
    initial && catalog.competitions.some((item) => item.id === initial.id) ? initial.id : undefined);
  const locked = Boolean(libraryId);
  const patch = (value: Partial<ParticipatedCompetition>) => setDraft((current) => ({ ...current, ...value }));

  function pick(name: string) {
    const competition = catalog.competitions.find((item) => item.name === name);
    if (!competition) {
      patch({ name });
      setLibraryId(undefined);
      return;
    }
    const snapshot = participatedFromCompetition(competition as typeof competition & { edition?: number }, draft.award);
    setDraft({ ...snapshot, award: draft.award, bonus: draft.bonus, addedAt: initial?.addedAt ?? snapshot.addedAt });
    setLibraryId(competition.id);
  }

  function submit() {
    const name = draft.name.trim();
    if (!name) return;
    const base = libraryId
      ? (() => {
        const competition = catalog.competitions.find((item) => item.id === libraryId);
        const snapshot = competition
          ? participatedFromCompetition(competition as typeof competition & { edition?: number }, draft.award.trim())
          : draft;
        // 赛事库快照里没有加分和获奖情况，这两项是学生自己填的，必须从草稿带回来。
        return {
          ...snapshot, id: libraryId, award: draft.award.trim(), bonus: draft.bonus,
          addedAt: initial?.addedAt ?? snapshot.addedAt,
        };
      })()
      : {
        ...draft,
        name,
        id: initial && !catalog.competitions.some((item) => item.id === initial.id) ? initial.id : participatedId(),
        level: draft.level || '自行记录',
        award: draft.award.trim(),
        addedAt: initial?.addedAt ?? new Date().toISOString(),
      };
    onSave(base);
  }

  return <div className="space-y-4">
    <fieldset disabled={locked} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="pc-name">比赛名称</Label>
        {locked ? <div className="flex items-center gap-2">
          <Input id="pc-name" value={draft.name} readOnly className="flex-1" />
          {isNew ? <Button type="button" variant="outline" size="sm"
            onClick={() => { setLibraryId(undefined); patch(blankRecord()); }}>重新选择</Button> : null}
        </div> : <CompetitionPicker value={draft.name} onInput={(text) => patch({ name: text })}
          onPick={pick} onClear={() => setLibraryId(undefined)} />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="pc-level">级别</Label>
          <FieldSelect id="pc-level" label="级别" value={draft.level}
            onChange={(next) => patch({ level: next })}
            options={LEVELS.map((item) => ({ value: item, label: item }))} />
        </div>
        <Label className="flex flex-col items-start">类别
          <Input className="mt-1.5" value={draft.category ?? ''} maxLength={40}
            onChange={(event) => patch({ category: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">届次
          <Input className="mt-1.5" type="number" min={1900} max={2100} value={draft.edition ?? ''}
            onChange={(event) => patch({ edition: event.target.value ? Number(event.target.value) : undefined })} />
        </Label>
        <Label className="flex flex-col items-start">主办方
          <Input className="mt-1.5" value={draft.organizer ?? ''} maxLength={60}
            onChange={(event) => patch({ organizer: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">报名开始
          <Input className="mt-1.5" type="date" value={draft.registrationStart ?? ''}
            onChange={(event) => patch({ registrationStart: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">报名截止
          <Input className="mt-1.5" type="date" value={draft.registrationEnd ?? ''}
            onChange={(event) => patch({ registrationEnd: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">赛事开始
          <Input className="mt-1.5" type="date" value={draft.eventStart ?? ''}
            onChange={(event) => patch({ eventStart: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start">赛事结束
          <Input className="mt-1.5" type="date" value={draft.eventEnd ?? ''}
            onChange={(event) => patch({ eventEnd: event.target.value })} />
        </Label>
        <Label className="flex flex-col items-start sm:col-span-2">赛事链接
          <Input className="mt-1.5" value={draft.entryUrl ?? ''} placeholder="https://"
            onChange={(event) => patch({ entryUrl: event.target.value })} />
        </Label>
      </div>
    </fieldset>
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
      <Label className="flex flex-col items-start">获奖情况
        <Input className="mt-1.5" value={draft.award} maxLength={80} placeholder="如 国家级一等奖 / 省级二等奖 / 未获奖"
          onChange={(event) => patch({ award: event.target.value })} />
      </Label>
      <Label className="flex flex-col items-start">对应加分
        <Input className="mt-1.5" type="number" min={0} max={60} step={0.5} value={draft.bonus ?? ''}
          placeholder="如 5"
          onChange={(event) => patch({ bonus: event.target.value === '' ? undefined : Number(event.target.value) })} />
      </Label>
    </div>
    <div className="mobile-form-footer flex items-center justify-end gap-2">
      <Button type="button" variant="outline" onClick={onClose}>取消</Button>
      <Button type="button" disabled={!draft.name.trim()} onClick={submit}>{initial ? '保存' : '添加'}</Button>
    </div>
  </div>;
}

/** 比赛 → 我参加的比赛：备战计划模块 + 参加过的比赛（记录赛事字段和获奖情况）。 */
export function JoinedCompetitionsPage() {
  const { account } = useApp();
  const mobile = useCompetitionMobile();
  const [history, setHistory] = useState<ParticipatedCompetition[]>(() => readParticipated(account?.id));
  const [editor, setEditor] = useState<{ mode: 'add' } | { mode: 'edit'; id: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ParticipatedCompetition | null>(null);

  function save(next: ParticipatedCompetition[]) {
    setHistory(next);
    writeParticipated(account?.id, next);
  }

  function move(index: number, to: number) {
    if (to < 0 || to >= history.length) return;
    const next = [...history];
    const [item] = next.splice(index, 1);
    next.splice(to, 0, item);
    save(next);
  }

  const editing = editor?.mode === 'edit' ? history.find((item) => item.id === editor.id) : undefined;
  const bonus = history.reduce((sum, item) => sum + Math.max(0, item.bonus ?? 0), 0);

  const records = (
    <div>
      {history.length ? <ul className="divide-y divide-line-strong">
        {history.map((item, index) => (
          <li key={item.id} className="flex flex-col gap-1 py-3 last:pb-0 md:flex-row md:items-start md:justify-between md:gap-4 md:py-5 md:first:pt-1">
            <div className="min-w-0">
              <p className="text-sm leading-5 font-medium wrap-anywhere sm:text-base sm:leading-6">{item.name}</p>
              <p className="text-sm md:mt-1 md:min-h-5">
                {item.award ? <><span className="text-ink-2">获奖情况：</span>{item.award}</> : null}
              </p>
            </div>
            <div className="flex shrink-0 items-center justify-between gap-2 md:flex-col md:items-end">
              {item.bonus ? <span className="text-base leading-6 font-semibold tabular-nums md:text-2xl" style={{ color: 'var(--competition)' }}>{item.bonus} 分</span> : null}
              <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                <Button size="icon-sm" variant="ghost" aria-label={`上移 ${item.name}`} disabled={index === 0}
                  onClick={() => move(index, index - 1)}>
                  <ArrowUp aria-hidden className="size-4" />
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label={`置顶 ${item.name}`} disabled={index === 0}
                  onClick={() => move(index, 0)}>
                  <Pin aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => setEditor({ mode: 'edit', id: item.id })}>编辑</Button>
                <Button size="sm" variant="ghost" aria-label={`删除 ${item.name}`}
                  onClick={() => setPendingDelete(item)}>
                  <X aria-hidden className="size-4" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul> : <p className="text-base text-ink-2">还没有记录参加过的比赛</p>}
    </div>
  );

  return (
    <div className="competition-joined space-y-1.5 md:space-y-6">
      <header className="titled-subnav-header">
        <PageTitle accent="competition" icon={<Trophy />}>比赛</PageTitle>
        <SubNav group="competitions" />
      </header>

      <div className="workspace-split lg:grid-cols-[minmax(0,3fr)_minmax(17rem,2fr)]">
        <div className="min-w-0 space-y-2.5 md:space-y-4 lg:col-start-1 lg:row-start-1">
          <PlanList mobile={mobile} />
        </div>

        <div className="min-w-0 space-y-4 lg:col-start-2 lg:row-start-1">
          {mobile ? <section id="competition-history" tabIndex={-1} className="scroll-mt-20">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">参赛记录 <span className="text-sm font-medium tabular text-ink-2">{history.length}</span></h2>
              <button className="control-focus flex min-h-11 items-center gap-1 text-sm text-competition" type="button"
                onClick={() => setEditor({ mode: 'add' })}><Plus aria-hidden className="size-4" />添加记录</button>
            </div>
            <div className="rounded-lg bg-card p-3.5 shadow-xs">
              <p className="text-sm text-ink-2">
                {history.length ? <>合计加分 <strong className="text-competition">{bonus} 分</strong> · 仅保存在本浏览器</>
                  : '记录参赛经历、奖项与加分，仅保存在本浏览器。'}
              </p>
              {history.length ? records : null}
            </div>
          </section> : <>
            <Card style={{ borderTop: '2px solid var(--competition)' }}>
              <CardContent className="flex flex-wrap items-baseline justify-between gap-2 sm:items-end sm:gap-6">
                <div>
                  <div className="meta-zh max-sm:inline">合计加分</div>
                  <p className="mt-2 flex items-baseline gap-2 leading-none tabular-nums max-sm:ml-2 max-sm:inline-flex">
                    <span className="text-2xl font-normal sm:text-[56px]" style={{ color: 'var(--competition)' }}>{bonus}</span>
                    <span className="text-base text-ink-2">分</span>
                  </p>
                </div>
              </CardContent>
            </Card>

            <SectionCard title="参加过的比赛" accent="competition"
              description={history.length ? `共 ${history.length} 项 仅保存在本浏览器` : '记录参加经历与加分，仅保存在本浏览器'}
              actions={
                <Button size="sm" className="gap-1.5" onClick={() => setEditor({ mode: 'add' })}>
                  <Plus aria-hidden className="size-4" />添加比赛
                </Button>
              }>
              {records}
            </SectionCard>
          </>}
        </div>
      </div>

      <ConfirmDialog open={pendingDelete !== null}
        title={`删除「${pendingDelete?.name ?? ''}」`}
        description="删除后这条参赛记录和对应加分都会移除，无法撤销。"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) save(history.filter((entry) => entry.id !== pendingDelete.id)); setPendingDelete(null); }} />

      <Sheet open={editor !== null} onOpenChange={(open) => { if (!open) setEditor(null); }}>
        <SheetContent side="right" className="w-full! max-w-[520px]! gap-0 p-0">
          <SheetHeader className="shrink-0 border-b pr-14">
            <SheetTitle>{editor?.mode === 'edit' ? '编辑参加过的比赛' : '添加参加过的比赛'}</SheetTitle>
            <SheetDescription>赛事信息来自赛事库时不可修改，获奖情况随时可以补</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {editor ? <ParticipatedForm key={editing?.id ?? 'add'} initial={editing}
              onClose={() => setEditor(null)}
              onSave={(record) => {
                save(editing
                  ? history.map((item) => item.id === editing.id ? record : item)
                  : [record, ...history]);
                setEditor(null);
              }} /> : null}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
