import { DisclosureSummary } from '@/components/common';
import { CalendarDays, ExternalLink, Sparkles, UsersRound, X } from 'lucide-react';
import { presentCompetition, type RankedCompetition } from '@hustorbit/rules';
import { Link } from 'react-router';
import { request } from '@/app/api';
import { competitionFromAPI, rankingFromAPI, type CompetitionDetails, type Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { useMobile } from '@/app/use-mobile';
import { Button } from '@/components/ui/button';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { canPrepare, countdown, countdownClass, eligibilityLabel, isOpen, teamLabel } from './labels';
import { PlanButton, type EventPlan } from './CompetitionPlan';
import { mobileDate } from './CompetitionTiming';
import { RecognitionRules } from '@/components/RecognitionRules';
import './competition-detail.css';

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

function DetailDate({ date, today }: { date: string | null; today: string }) {
  return date ? <time dateTime={date} className="tabular">{mobileDate(date, today)}</time> : <>待公布</>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <p className="competition-detail-row">
    <span>{label}</span>
    <span className="text-ink-2">{value}</span>
  </p>;
}

function DetailDisclosure({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return <details>
    <DisclosureSummary className="competition-detail-disclosure">
      <span className="competition-detail-row">
        <span>{label}</span>
        {value ? <span className="text-ink-2">{value}</span> : null}
      </span>
    </DisclosureSummary>
    <div className="competition-detail-expanded">{children}</div>
  </details>;
}

export function CompetitionDetail({ requestedId, summary, today, plan, planError, reloadPlan, onClose, onCloseAutoFocus }: Props) {
  const { account, api, personalization, recommendationScope } = useApp();
  const { record } = useProfile();
  const mobile = useMobile();
  const id = requestedId && encodeURIComponent(requestedId);
  const detail = useResource<CompetitionDetails>(account ? api : request, id ? `${account ? '' : '/content'}/competitions/${id}` : null, recommendationScope);
  const data = detail.data;
  const item = data ? presentCompetition(competitionFromAPI(data), today, rankingFromAPI(data)) : summary;
  const competition = item?.competition;
  const query = record && new URLSearchParams({ college: record.college, major: record.major, cohort: String(record.targetCohort) });
  const recognitions = useResource<{ items: Recognition[] }>(api,
    id && query && account ? `/competitions/${id}/recognitions?${query}` : null, recommendationScope);
  const rules = recognitions.data?.items;
  const ready = item && canPrepare(item);
  const accepting = item && ready && isOpen(item);
  const needsTeam = ready && (!competition?.teamModeKnown || competition.teamMode !== 'solo');
  const entry = competition?.entryUrl;
  const showPlan = plan && (ready || plan.inPlan) && !(entry && accepting && plan.inPlan);
  const signIn = !plan && ready;
  const hasFooter = entry || showPlan || signIn || plan?.feedback || planError;
  const team = competition && teamLabel(competition);
  const eligibility = item && eligibilityLabel(item.eligible);
  const dates = competition && (competition.registrationStart || competition.registrationEnd);
  const progress = detail.error ? <p role="alert" className="flex flex-wrap items-center gap-2">{detail.error} <Button variant="outline" onClick={detail.reload}>重试</Button></p>
    : detail.loading ? <p role="status" className="text-ink-2">正在读取详情…</p> : null;

  return (
    <Sheet open={Boolean(requestedId)} onOpenChange={(value) => { if (!value) onClose(); }}>
      <SheetContent side={mobile ? 'bottom' : 'right'} showCloseButton={false} onCloseAutoFocus={onCloseAutoFocus}
        className="competition-detail gap-0 p-0"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus({ preventScroll: true });
        }}>
        <SheetHeader className="competition-detail-header">
          <SheetTitle className="competition-detail-title">{competition?.name || '比赛详情'}</SheetTitle>
          <SheetDescription className={competition?.level || team ? 'competition-detail-meta' : 'sr-only'}>
            {competition?.level || team ? <>
              {competition?.level ? <span className="competition-detail-level">{competition.level}</span> : null}
              {team ? <span>{team}</span> : null}
            </> : '赛事信息与报名条件'}
          </SheetDescription>
          <SheetClose asChild>
            <Button variant="ghost" size="icon-lg" className="competition-detail-close" aria-label="关闭">
              <X aria-hidden className="size-5" />
            </Button>
          </SheetClose>
        </SheetHeader>

        <div key={competition?.id} className="competition-detail-scroll min-h-0 flex-1 overflow-y-auto">
          {item && competition ? <>
            <div className="competition-detail-status">
              <div className={`competition-detail-calendar ${countdownClass(item.status)}`}><CalendarDays aria-hidden className="size-5" /></div>
              <div className="min-w-0">
                <p className={`text-base font-semibold leading-snug ${countdownClass(item.status)}`}>{countdown(item)}</p>
                {dates ? <p className="competition-detail-dates">
                  <span>报名时间</span>
                  <span className="inline-flex flex-wrap gap-x-1.5">
                    <DetailDate date={competition.registrationStart} today={today} />
                    <span>至</span>
                    <DetailDate date={competition.registrationEnd} today={today} />
                  </span>
                </p> : null}
                {eligibility ? <p className={item.eligible === false ? 'text-destructive' : 'text-success-ink'}>{eligibility}</p> : null}
                {accepting && !entry ? <p className="text-ink-2">暂未收录报名入口，请以官方通知为准。</p> : null}
              </div>
            </div>

            {account ? <div className="competition-detail-tools">
              {needsTeam ? <Button size="sm" variant="ghost" asChild>
                <Link to={`/app/teams?competition=${id}`}><UsersRound aria-hidden />找队友</Link>
              </Button> : null}
              <Button size="sm" variant="ghost" asChild>
                <Link to="/app/chat" state={{ prompt: `请帮我分析「${competition.name}」：${countdown(item)}，报名截止日期${competition.registrationEnd || '待公布'}，${team}，${eligibility}。${ready ? '需要核实哪些资格和加分条件？怎样安排备赛？' : '如何核对参赛要求并为下一届做准备？'}` }}>
                  <Sparkles aria-hidden />问星伴
                </Link>
              </Button>
            </div> : null}

            {progress}

            {data?.nodes.length ? <section className="competition-detail-timeline">
              <h3>时间节点</h3>
              <ul>{data.nodes.map((node, index) =>
                <li key={index}>
                  <span>{node.label}</span>
                  <span className="text-ink-2"><DetailDate date={node.date} today={today} /></span>
                </li>)}</ul>
            </section> : null}

            <div className="competition-detail-records">
              {record ? <>
                {recognitions.loading ? <div role="status"><DetailRow label={`学院认定 · ${record.targetCohort} 届`} value="查询中…" /></div>
                  : recognitions.error ? <div role="alert" className="competition-detail-row">
                    <span>学院认定查询失败<br /><span className="font-normal text-ink-2">{recognitions.error}</span></span>
                    <Button size="sm" variant="outline" onClick={recognitions.reload}>重试</Button>
                  </div> : rules?.length ? <DetailDisclosure label={`学院认定 · ${record.targetCohort} 届`} value={`${rules.length} 条规则`}>
                    <RecognitionRules items={rules} />
                  </DetailDisclosure> : <DetailRow label={`学院认定 · ${record.targetCohort} 届`} value="暂无适用公开条目" />}
              </> : null}

              {personalization && item.fit !== null ? item.reason || item.fitCoverage != null ?
                <DetailDisclosure label="适合度" value={`${item.fit} 分`}>
                  {item.fitCoverage != null ? <p>依据覆盖 {item.fitCoverage}%</p> : null}
                  {item.reason ? <p>{item.reason}</p> : null}
                  {item.fitCoverage != null ? <p>综合兴趣、专业、相关经历、推免认定、组队偏好和备赛时间。课程和成绩仅在分别授权后使用。覆盖率是有依据的项目所占的权重。缺失项不计分，依据越少，分数越接近 50 分。适合度不代表获奖概率。</p> : null}
                </DetailDisclosure> : <DetailRow label="适合度" value={`${item.fit} 分`} /> : null}

              {data?.eligibility ? <DetailDisclosure label="参赛资格"><p>{data.eligibility}</p></DetailDisclosure> : null}

              {data?.results.length ? <DetailDisclosure label="往届华科战绩">
                <ul className="space-y-1">{data.results.map((result, index) => {
                  const text = [`${result.edition} 年`, result.award, result.track, result.team].filter(Boolean).join(' ');
                  return <li key={index}>{result.url ? <a className="underline underline-offset-4" href={result.url} target="_blank" rel="noreferrer">{text}</a> : text}</li>;
                })}</ul>
              </DetailDisclosure> : null}

              {competition.category || competition.organizer || data?.description || data?.sources.length ?
                <DetailDisclosure label="赛事说明与来源">
                  {competition.category || competition.organizer ? <dl className="space-y-1">
                    {competition.category ? <div className="flex gap-3"><dt className="shrink-0 font-medium text-ink">类别</dt><dd>{competition.category}</dd></div> : null}
                    {competition.organizer ? <div className="flex gap-3"><dt className="shrink-0 font-medium text-ink">主办方</dt><dd>{competition.organizer}</dd></div> : null}
                  </dl> : null}
                  {data?.description ? <p>{data.description}</p> : null}
                  {data?.sources.length ? <ul className="space-y-2">{data.sources.map((source) =>
                    <li key={source.id}>
                      <a className="underline underline-offset-4" href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
                      {source.verifiedAt ? <p className="text-ink-2">核验于 {source.verifiedAt}</p> : null}
                    </li>)}</ul> : null}
                </DetailDisclosure> : null}
            </div>
          </> : progress}
        </div>

        {item && competition && hasFooter ? <SheetFooter className="competition-detail-footer">
          {planError ? <p role="alert">计划读取失败：{planError} <Button variant="outline" onClick={reloadPlan}>刷新计划</Button></p> : null}
          {plan?.feedback}
          {entry || showPlan || signIn ? <div className="competition-detail-actions">
            {entry ? <Button variant={accepting || !(showPlan || signIn) ? 'default' : 'outline'} size="lg" asChild>
              <a href={entry} target="_blank" rel="noopener noreferrer">
                {accepting ? item.eligible === null ? '官网核实资格' : '前往官方报名' : '查看官方信息'}
                <ExternalLink aria-hidden />
              </a>
            </Button> : null}
            {showPlan ? <PlanButton plan={plan} variant={entry && accepting ? 'outline' : 'default'} /> : null}
            {signIn ? <Button variant={entry && accepting ? 'outline' : 'default'} size="lg" asChild>
              <Link to="/auth" state={{ returnTo: `/app/competitions?detail=${encodeURIComponent(competition.id)}&view=all` }}>登录保存计划</Link>
            </Button> : null}
          </div> : null}
        </SheetFooter> : null}
      </SheetContent>
    </Sheet>
  );
}
