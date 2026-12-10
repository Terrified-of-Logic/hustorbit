import { ExternalLink } from 'lucide-react';
import type { RankedCompetition } from '@hustorbit/rules';
import { Link } from 'react-router';
import { request } from '@/app/api';
import type { CompetitionDetails } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { ReasonList } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { countdown } from './labels';

interface Recognition {
  id: string;
  status: 'listed' | 'applicable' | 'excluded' | 'unverified';
  awardLevel?: string;
  score?: number;
  cap?: number;
  memberOrder?: string;
  conditions?: string[];
  historical: boolean;
  clause?: { sourceUrl?: string; section?: string; quote?: string; page?: number };
}

const STATUS = { listed: '规则列明', applicable: '满足条件可申请', excluded: '规则明确排除', unverified: '待核实' };

interface Props {
  item: RankedCompetition | null;
  open: boolean;
  inPlan: boolean;
  onClose: () => void;
  onToggle: () => void;
}

export function CompetitionDetail({ item, open, inPlan, onClose, onToggle }: Props) {
  const { account, api, personalization } = useApp();
  const { record } = useProfile();
  const competition = item?.competition;
  const id = open && competition ? encodeURIComponent(competition.id) : null;
  const detail = useResource<CompetitionDetails>(request, id ? `/content/competitions/${id}` : null);
  const query = record && new URLSearchParams({
    college: record.college,
    cohort: String(record.targetCohort),
    ...(record.major ? { major: record.major } : {}),
  });
  const recognitions = useResource<{ items: Recognition[] }>(api,
    id && query && account ? `/competitions/${id}/recognitions?${query}` : null, account?.id);

  return (
    <Sheet open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent side="right" className="w-full! max-w-[520px]! gap-0 p-0">
        {item && competition ? <>
          <SheetHeader className="shrink-0 border-b pr-10">
            <SheetTitle>{competition.name}</SheetTitle>
            <SheetDescription>{[competition.level, competition.category, competition.organizer].filter(Boolean).join(' · ')}</SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            <Badge>{countdown(item)}</Badge>
            <p className="text-sm">报名时间 {competition.registrationStart || '待公布'} 至 {competition.registrationEnd || '待公布'}</p>
            {competition.entryUrl ? <Button size="sm" variant="outline" asChild>
              <a href={competition.entryUrl} target="_blank" rel="noreferrer">官方报名入口 <ExternalLink className="size-3" /></a>
            </Button> : null}
            {record && personalization ? <ReasonList whyYou={item.whyYou} whyNow={item.whyNow} /> : null}
            {detail.loading ? <p role="status">正在读取详情…</p> : null}
            {detail.error ? <p role="alert">{detail.error} <Button size="sm" onClick={detail.reload}>重试</Button></p> : null}
            {detail.data ? <>
              <p className="text-sm">{detail.data.description}</p>
              <p className="text-sm">参赛资格：{detail.data.eligibility || '以官方公告为准'}</p>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">官方节点</h3>
                {detail.data.nodes.length ? <ul className="space-y-1 text-sm">{detail.data.nodes.map((node, index) =>
                  <li key={index}>{node.label} · {node.date ?? '待公布'}</li>)}</ul> : <p className="text-sm">暂无已公布节点</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">往届华科战绩</h3>
                {detail.data.results.length ? <ul className="space-y-1 text-sm">{detail.data.results.map((result, index) =>
                  <li key={index}>{result.url ? <a className="underline" href={result.url} target="_blank" rel="noreferrer">
                    {result.edition} 年 · {result.award} {result.track} {result.team}
                  </a> : <span>{result.edition} 年 · {result.award}</span>}</li>)}</ul> : <p className="text-sm">暂无核验记录</p>}
              </section>
              <section className="space-y-2">
                <h3 className="text-sm font-medium">官方来源</h3>
                <ul className="space-y-1 text-sm">{detail.data.sources.map((source) =>
                  <li key={source.id}><a className="underline underline-offset-2" href={source.url} target="_blank" rel="noreferrer">
                    {source.title}
                  </a> <span className="text-muted-foreground">核验于 {source.verifiedAt}</span></li>)}</ul>
              </section>
            </> : null}
            {record ? <section className="space-y-2 text-sm">
              <h3 className="font-medium">学院认定 · {record.targetCohort} 届</h3>
              {recognitions.loading ? <p role="status">正在查询…</p> : recognitions.error ? <p role="alert">{recognitions.error}</p> :
                recognitions.data?.items.length ? <ul className="space-y-2">{recognitions.data.items.map((rule) => <li key={rule.id} className="space-y-1">
                  <p className="font-medium">
                    {STATUS[rule.status]} {rule.awardLevel}
                    {rule.score !== undefined ? ` · 加 ${rule.score} 分` : ''}
                    {rule.cap !== undefined ? ` · 上限 ${rule.cap} 分` : ''}
                    {rule.memberOrder ? ` · ${rule.memberOrder}` : ''}
                    {rule.historical ? '（历史参考）' : ''}
                  </p>
                  {rule.conditions?.length ? <p className="text-muted-foreground">{rule.conditions.join('；')}</p> : null}
                  {rule.clause?.quote ? <p className="text-muted-foreground">“{rule.clause.quote}”</p> : null}
                  {rule.clause?.section ? <p className="meta-zh">{rule.clause.section}{rule.clause.page ? ` · 第 ${rule.clause.page} 页` : ''}</p> : null}
                  {rule.clause?.sourceUrl ? <a className="underline underline-offset-2" href={rule.clause.sourceUrl} target="_blank" rel="noreferrer">规则原文</a> : null}
                </li>)}</ul> : <p>当前学院与届别的赛事认定待核实</p>}
            </section> : null}
          </div>
          <SheetFooter className="shrink-0 border-t sm:flex-row sm:justify-end">
            {account ? <>
              <Button variant="outline" asChild><Link to={`/app/teams?competition=${competition.id}`}>找队友</Link></Button>
              <Button variant={inPlan ? 'outline' : 'default'} onClick={onToggle}>{inPlan ? '已在计划' : '加入计划'}</Button>
            </> : <Button asChild><Link to="/auth">登录保存计划</Link></Button>}
          </SheetFooter>
        </> : null}
      </SheetContent>
    </Sheet>
  );
}
