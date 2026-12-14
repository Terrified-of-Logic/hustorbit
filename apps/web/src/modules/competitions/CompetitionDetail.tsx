import { AccentGlyph, DisclosureSummary } from '@/components/common';
import { ExternalLink, Sparkles } from 'lucide-react';
import { presentCompetition, type RankedCompetition } from '@hustorbit/rules';
import { Link } from 'react-router';
import { request } from '@/app/api';
import { competitionFromAPI, rankingFromAPI, type CompetitionDetails, type Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { canPrepare, countdown, countdownClass, eligibilityLabel, isOpen, levelVariant, teamLabel } from './labels';
import { PlanButton, type EventPlan } from './CompetitionPlan';

import { RecognitionRules } from '@/components/RecognitionRules';

interface Props {
  requestedId: string | null;
  summary?: RankedCompetition;
  today: string;
  plan: EventPlan;
  planError?: string;
  reloadPlan: () => void;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}

/** 区块标题：比折叠项（12px 元信息）高一级，带模块形状，撑起整页的层次。 */
function SectionLabel({ children }: { children: React.ReactNode }) {
  return <h3 className="flex items-center gap-2 text-base font-semibold text-ink">
    <AccentGlyph accent="competition" />
    {children}
  </h3>;
}

export function CompetitionDetail({ requestedId, summary, today, plan, planError, reloadPlan, onClose, onCloseAutoFocus }: Props) {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const id = requestedId && encodeURIComponent(requestedId);
  const detail = useResource<CompetitionDetails>(account ? api : request, id ? `${account ? '' : '/content'}/competitions/${id}` : null, recommendationScope);
  const item = detail.data ? presentCompetition(competitionFromAPI(detail.data), today, rankingFromAPI(detail.data)) : summary;
  const competition = item?.competition;
  const query = record && new URLSearchParams({ college: record.college, major: record.major, cohort: String(record.targetCohort) });
  const recognitions = useResource<{ items: Recognition[] }>(api,
    id && query && account ? `/competitions/${id}/recognitions?${query}` : null, recommendationScope);
  const ready = item && canPrepare(item);
  const needsTeam = ready && (!competition?.teamModeKnown || competition.teamMode !== 'solo');
  const registration = item && ready && isOpen(item) && plan?.inPlan && competition?.entryUrl;
  const progress = detail.error ? <p role="alert">{detail.error} <Button variant="outline" onClick={detail.reload}>重试</Button></p>
    : detail.loading ? <p role="status">正在读取详情…</p> : null;

  return (
    <Sheet open={Boolean(requestedId)} onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus} className="w-full! max-w-[520px]! gap-0 p-0"
        style={{ borderTopWidth: 2, borderTopColor: 'var(--competition)' }}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true });
        }}>
        {item && competition ? <>
          <div key={competition.id} className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-reveal>
            <SheetHeader className="sticky top-0 z-10 border-b border-line bg-card pr-14 max-[480px]:py-3">
              <SheetTitle className="mb-1 text-2xl leading-snug">{competition.name}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                {competition.level ? <Badge variant={levelVariant(competition.level)} className="h-6 px-2.5 text-sm">{competition.level}</Badge> : null}
                {teamLabel(competition) ? <span>{teamLabel(competition)}</span> : null}
              </SheetDescription>
            </SheetHeader>
            <div className="p-5">
              <div className="space-y-1.5">
                <p className={`text-base font-medium ${countdownClass(item.status)}`}>{countdown(item)}</p>
                <p className="text-sm tabular text-ink-2">报名 {competition.registrationStart || '待公布'} 至 {competition.registrationEnd || '待公布'}</p>
                {eligibilityLabel(item.eligible) ? <p className={item.eligible === false ? 'text-sm font-medium text-destructive' : 'text-sm text-ink-2'}>{eligibilityLabel(item.eligible)}</p> : null}
                <p className="text-sm text-ink-2">{[competition.category, competition.organizer].filter(Boolean).join(' ')}</p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {registration ? null : competition.entryUrl ? <Button variant="outline" asChild className="h-auto min-h-11 max-w-full whitespace-normal">
                  <a href={competition.entryUrl} target="_blank" rel="noopener noreferrer">
                    {ready && isOpen(item) ? item.eligible === null ? '前往官网核实资格' : '报名入口' : '查看官方信息'}
                    <ExternalLink aria-hidden className="size-4" />
                  </a>
                </Button> : ready && isOpen(item) ? <p className="text-sm text-ink-2">暂未收录报名入口，请以官方通知为准。</p> : null}
                {account ? <>
                  {needsTeam ? <Button size="sm" variant="ghost" asChild><Link to={`/app/teams?competition=${id}`}>找队友</Link></Button> : null}
                  <Button size="icon" variant="ghost" asChild aria-label="问星伴" title="星伴"><Link to="/app/chat" state={{ prompt: `请帮我分析「${competition.name}」：${countdown(item)}，报名截止日期${competition.registrationEnd || '待公布'}，${teamLabel(competition)}，${eligibilityLabel(item.eligible)}。${ready ? '需要核实哪些资格和加分条件？怎样安排备赛？' : '如何核对参赛要求并为下一届做准备？'}` }}><Sparkles aria-hidden className="size-4" style={{ color: 'var(--warning-ink)' }} /></Link></Button>
                </> : null}
              </div>

              {progress ? <div className="mt-4">{progress}</div> : null}

              {personalization && item.fit !== null ? <section className="mt-5 space-y-2 border-t border-line/60 pt-4">
                <SectionLabel>适合度</SectionLabel>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-2xl font-semibold tabular">{item.fit} 分</span>
                  {item.fitCoverage != null ? <span className="text-sm text-ink-2">依据覆盖 {item.fitCoverage}%</span> : null}
                </p>
                {item.reason ? <p className="text-sm leading-6 text-ink-2">{item.reason}</p> : null}
              </section> : null}

              {/* 学生最需要核实的是学院认定，放在描述之前；之前在 Sheet 最底部，中间隔三四屏。 */}
              {record ? <section className="mt-5 space-y-2 border-t border-line/60 pt-4">
                <SectionLabel>学院认定 {record.targetCohort} 届</SectionLabel>
                {recognitions.loading ? <p role="status" className="text-sm text-ink-2">正在查询…</p> : recognitions.error ? <p role="alert" className="text-sm">{recognitions.error} <Button size="sm" variant="outline" onClick={recognitions.reload}>重试</Button></p> :
                  recognitions.data?.items.length ? <RecognitionRules items={recognitions.data.items} /> : <p className="text-sm text-ink-2">暂无适用于该专业和届别的公开认定条目</p>}
              </section> : null}

              {detail.data ? <>
                <section className="mt-5 space-y-2 border-t border-line/60 pt-4">
                  <SectionLabel>时间节点</SectionLabel>
                  {detail.data.nodes.length ? <ul className="space-y-1 text-sm">{detail.data.nodes.map((node, index) =>
                    <li key={index} className="tabular">{node.label} {node.date ?? '待公布'}</li>)}</ul> : <p className="text-sm text-ink-2">暂无已公布时间节点</p>}
                </section>
                {detail.data.results.length ? <section className="mt-5 space-y-2 border-t border-line/60 pt-4">
                  <SectionLabel>往届华科战绩</SectionLabel>
                  <ul className="space-y-1 text-sm">{detail.data.results.map((result, index) => {
                    const fields = [`${result.edition} 年`, result.award, result.track, result.team].filter(Boolean);
                    return <li key={index}>{result.url ? <a className="underline underline-offset-4" href={result.url} target="_blank" rel="noreferrer">{fields.join(' ')}</a> : <span>{fields.join(' ')}</span>}</li>;
                  })}</ul>
                </section> : null}
                {detail.data.eligibility ? <details className="mt-4 border-t border-line/60 pt-2 text-sm">
                  <DisclosureSummary className="-mx-2 min-h-10 px-2 text-sm font-medium">参赛资格</DisclosureSummary>
                  <p className="pt-2 leading-6 text-ink-2">{detail.data.eligibility}</p>
                </details> : null}
                <details className="mt-4 border-t border-line/60 pt-2 text-sm">
                  <DisclosureSummary className="-mx-2 min-h-10 px-2 text-sm font-medium">赛事说明与来源</DisclosureSummary>
                  <div className="space-y-2 pt-2">
                    {detail.data.description ? <p className="leading-6">{detail.data.description}</p> : null}
                    <ul className="space-y-1">{detail.data.sources.map((source) =>
                      <li key={source.id} className="flex flex-wrap items-baseline gap-x-2">
                        <a className="underline underline-offset-4" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
                        <span className="meta-zh">核验于 {source.verifiedAt}</span>
                      </li>)}</ul>
                  </div>
                </details>
                {item.fitCoverage != null ? <details className="mt-4 border-t border-line/60 pt-2 text-sm">
                  <DisclosureSummary className="-mx-2 min-h-10 px-2 text-sm font-medium">推荐分数怎么算</DisclosureSummary>
                  <div className="space-y-1 pt-2 text-ink-2">
                    <p>综合兴趣、专业、相关经历、推免认定、组队偏好和备赛时间。课程和成绩仅在分别授权后使用。</p>
                    <p>覆盖率是有依据的项目所占的权重。缺失项不计分，依据越少，分数越接近 50 分。适合度不代表获奖概率。</p>
                  </div>
                </details> : null}
              </> : null}
            </div>
          </div>
          {ready || plan?.inPlan || plan?.feedback || planError ? <SheetFooter className="max-h-[42dvh] shrink-0 overflow-y-auto border-t bg-card">
            {planError ? <p role="alert">计划读取失败：{planError} <Button variant="outline" onClick={reloadPlan}>刷新计划</Button></p> : null}
            {plan?.feedback ?? null}
            {plan ? <div className="flex w-full flex-wrap items-center gap-2 [&>button]:w-full">
              {registration ? <Button asChild className="min-h-12 w-full">
                <a href={registration} target="_blank" rel="noopener noreferrer">{item.eligible === null ? '官网核实资格' : '前往官方报名'} <ExternalLink aria-hidden /></a>
              </Button> : ready || plan.inPlan ? <PlanButton plan={plan} /> : null}
            </div> : ready ? <Button asChild><Link to="/auth" state={{ returnTo: `/app/competitions?detail=${encodeURIComponent(competition.id)}&view=all` }}>登录保存计划</Link></Button> : null}
          </SheetFooter> : null}
        </> : <>
          <SheetHeader className="pr-14"><SheetTitle>比赛详情</SheetTitle><SheetDescription>赛事信息与报名条件</SheetDescription></SheetHeader>
          <div className="p-4">{progress}</div>
        </>}
      </SheetContent>
    </Sheet>
  );
}
