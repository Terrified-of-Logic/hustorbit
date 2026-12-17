import { Expandable } from '@/components/Expandable';
import { useMobile } from '@/app/use-mobile';
import { useMemo, useState } from 'react';
import { Ellipsis, EyeOff } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { bonusTotal, compositeScore, matchCurriculum, policyRecords, presentCompetition, weightedScore } from '@hustorbit/rules';
import { useAcademicCatalog } from '@/app/academic-data';
import { describeError, type HomeCard, type HomeData } from '@/app/api';
import { useBingyan } from '@/app/course-data';
import { useResource } from '@/app/resources';
import { useApp, useData, useProfile, semesterOfEnrollment } from '@/app/store';
import { readParticipated } from '@/app/participated';
import { ChatPanel } from '@/components/ChatPanel';
import { DashboardHero, DashboardLink, DashboardPanel } from '@/components/Dashboard';
import { StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { score, shortDate } from '@/lib/format';
import { isOpen } from '@/modules/competitions/labels';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useNow } from '@/app/use-now';
import { HomeMaterials } from './HomeMaterials';
import { materialGroups } from '@/modules/courses/materials';
import { HomeAgenda, HomeOverviewDesktop, HomeWatchlistDesktop } from './HomeAgenda';

const credit = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });

/** 按当前时间给出问候语。 */
function greeting(now: Date) {
  const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', hour: 'numeric', hour12: false }).format(now));
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 13) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}
const compactDate = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' });
const workday = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai' });
const weekdayName = new Intl.DateTimeFormat('zh-CN', { weekday: 'long', timeZone: 'Asia/Shanghai' });

function GreetingOrbit({ className }: { className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 150 126" className={className} fill="none">
    <circle cx="77" cy="60" r="58" stroke="var(--line)" strokeOpacity=".44" />
    <circle cx="77" cy="60" r="39" fill="var(--course)" fillOpacity=".23" />
    <circle cx="42" cy="33" r="11" fill="var(--competition)" fillOpacity=".38" />
    <circle cx="125" cy="101" r="15" fill="var(--warning)" fillOpacity=".5" />
    <g>
      <ellipse cx="77" cy="60" rx="87" ry="24" stroke="var(--line-strong)" strokeOpacity=".68" />
      <circle cx="0" cy="71" r="5" fill="var(--course)" opacity=".85" />
    </g>
  </svg>;
}

function AcademicProgress({ progress, loading, weighted }: { progress: HomeData['progress']; loading: boolean; weighted: number | null }) {
  const { target } = useApp();
  const { choices, items, details, precision } = useAcademicCatalog();

  return (
    <DashboardPanel title="学业进度" accent="academic" action={<DashboardLink to="/app/academic">查看与推演</DashboardLink>}>
      {progress ? <>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm">已修学分 <strong className="ml-1 text-[30px] font-semibold text-academic tabular-nums">{credit.format(progress.earned)}</strong></p>
          <p className="text-sm text-ink-2">{progress.gap ? `差 ${credit.format(progress.gap)} 学分` : '已达学分门槛'}</p>
        </div>
        <progress aria-label="已修学分进度" value={progress.earned} max={progress.earned + progress.gap || 1} className="dashboard-progress" />
        <p className="text-sm text-ink-2">在修 {credit.format(progress.inProgress)} 学分</p>
      </> : <p className="text-sm text-ink-2">
        {loading || choices.loading || details.loading ? '正在读取学分…' : choices.error || details.error ? '培养方案读取失败'
          : details.data ? '暂无学分进度' : items.length > 1 ? '选择班型后查看进度' : '暂无适用培养方案'}
      </p>}
      <div className="mt-3 space-y-1 border-t border-line/45 pt-3 text-sm tabular-nums">
        <p className="flex flex-wrap gap-x-3">
          <span>已录入成绩加权 <strong className="font-semibold text-academic">{score(weighted, precision)}</strong></span>
          <span>目标 <strong className="font-semibold text-academic">{target}</strong></span>
        </p>
      </div>
    </DashboardPanel>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const now = useNow(60_000);
  const mobile = useMobile();
  const { api, account, target, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const { courses, dismissed, syncedInProgress, status, updatedAt, feed, draftCourses, grades } = useBingyan();
  const home = useResource<HomeData>(api, '/home', recommendationScope);
  const hidden = useResource<{ items: string[] }>(api, account ? '/recommendations/hidden' : null, recommendationScope);
  const [error, setError] = useState('');
  const [hiding, setHiding] = useState<string>();
  const [hiddenOpen, setHiddenOpen] = useState(false);
  const cards = home.data?.cards ?? [];
  const competitions = cards.filter((card) => card.type === 'competition');
  const { policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const { matched, current, weighted, composite } = useMemo(() => {
    const matched = matchCurriculum(courses, curriculum, assigned, modules, semesterOfEnrollment(record?.enrollmentYear), { dismissed, syncedInProgress });
    const bonus = bonusTotal(readParticipated(account?.id));
    const counted = policyRecords(matched, published, record?.enrollmentYear);
    const weighted = weightedScore(counted, policy);
    return {
      matched,
      current: matched.filter((course) => course.status === 'in_progress'),
      weighted,
      composite: compositeScore(weighted.weighted, bonus),
    };
  }, [courses, dismissed, syncedInProgress, curriculum, assigned, modules, record?.enrollmentYear, account?.id, published, policy]);
  const groups = materialGroups(current, status === 'connected');
  const courseLoading = feed.loading || draftCourses.loading || grades.loading;
  const courseError = feed.error ?? draftCourses.error ?? grades.error;
  const open = catalog.competitions.filter((item) => isOpen(presentCompetition(item, catalog.today))).length;
  const context = [record?.college, record?.major, record?.grade].filter(Boolean) as string[];

  async function hide(id: string) {
    setHiding(id);
    setError('');
    try {
      await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'POST' });
      if (id.startsWith('competition:')) home.reload();
      hidden.reload();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setHiding(undefined);
    }
  }

  async function restore(id: string) {
    setHiding(id);
    setError('');
    try {
      await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'DELETE' });
      hidden.reload();
      if (id.startsWith('competition:')) home.reload();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setHiding(undefined);
    }
  }

  /** 隐藏记录只存卡片 id，标题优先从本地赛事目录还原。 */
  function hiddenTitle(id: string) {
    if (id.startsWith('competition:')) {
      const editionID = id.slice('competition:'.length);
      return catalog.competitions.find((item) => item.id === editionID)?.name ?? '已隐藏的赛事推荐';
    }
    return '已隐藏的课程资料';
  }

  const hiddenItems = hidden.data?.items ?? [];

  function hideButton(card: Pick<HomeCard, 'id' | 'title'>) {
    if (mobile) return <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`${card.title} 更多操作`} disabled={Boolean(hiding)}
          className="control-focus grid size-11 shrink-0 place-items-center text-ink-2"><Ellipsis aria-hidden className="size-5" /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void hide(card.id)}><EyeOff />隐藏推荐</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>;
    return <Button size="icon-sm" variant="ghost" className="text-ink-2" disabled={Boolean(hiding)}
      aria-label={`隐藏推荐 ${card.title}`} title="隐藏推荐" onClick={() => void hide(card.id)}><EyeOff /></Button>;
  }

  const title = `${greeting(now)}，${account?.nickname ?? '同学'}`;
  const notices = <>
    {home.error ? <StateBanner kind="error" title="工作台读取失败" description={home.error}
      action={<Button size="sm" onClick={home.reload}>重试</Button>} /> : null}
    {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}
  </>;
  const materials = groups.length && !courseLoading ? <HomeMaterials key={JSON.stringify([recommendationScope, updatedAt, groups])}
    mobile={mobile} groups={groups} hidden={hiddenItems} hideButton={hideButton} /> : null;
  const restorePanel = hiddenItems.length ? <div className="mt-3 border-t border-line/45 pt-3 text-sm">
    <button type="button" aria-expanded={hiddenOpen}
      className="text-ink-2 underline-offset-4 hover:text-ink hover:underline"
      onClick={() => setHiddenOpen((open) => !open)}>
      {hiddenItems.length} 条推荐已隐藏{hiddenOpen ? ' 收起' : ' 恢复'}
    </button>
    <Expandable open={hiddenOpen}><ul className="mt-2 space-y-1">
      {hiddenItems.map((id) => <li key={id} className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-ink-2">{hiddenTitle(id)}</span>
        <Button size="sm" variant="ghost" disabled={hiding === id} onClick={() => void restore(id)}>恢复</Button>
      </li>)}
    </ul></Expandable>
  </div> : null;
  const agendaProps = {
    today: catalog.today,
    courses: matched,
    todos: home.data?.todos ?? [],
    loading: courseLoading,
    failed: Boolean(courseError),
    connected: status === 'connected',
    weighted: courseError || courseLoading ? null : weighted.weighted,
    target,
    precision,
    earned: home.data?.progress?.earned,
    inProgress: current.length,
    open: catalog.loading || catalog.error ? undefined : open,
    competitions,
    hideButton,
    composite: courseError || courseLoading ? null : composite,
  };

  if (mobile) return (
    <div className="home-brief">
      <header className="brief-greeting">
        <p className="text-sm text-ink-2">{compactDate.format(now)} · {weekdayName.format(now)}</p>
        <h1>{title}</h1>
        <GreetingOrbit className="brief-orbit" />
      </header>
      {notices}
      {courseError ? <StateBanner kind="error" title="课程读取失败" description={courseError}
        action={<Button size="sm" onClick={() => { feed.reload(); grades.reload(); draftCourses.reload(); }}>重试</Button>} /> : null}
      <HomeAgenda {...agendaProps} />
      {materials}
      {restorePanel}
    </div>
  );

  return (
    <div className="home-desktop space-y-3">
      <DashboardHero
        eyebrow={<>
          <span>{workday.format(now)}</span>
          <span>{weekdayName.format(now)}</span>
        </>}
        title={title}
        seed={account?.nickname}
        context={context}
      />

      {notices}
      {courseError ? <StateBanner kind="error" title="课程读取失败" description={courseError}
        action={<Button size="sm" onClick={() => { feed.reload(); grades.reload(); draftCourses.reload(); }}>重试</Button>} /> : null}

      <div className="home-cards">
        <HomeOverviewDesktop {...agendaProps} />

        <div className="home-layout">
          <div className="home-primary">
            <HomeWatchlistDesktop {...agendaProps} />
            <ChatPanel className="chat-panel-preview" onExpand={() => navigate('/app/chat')} />
          </div>

          <aside className="home-rail" aria-label="学习资源、学业进度与推荐比赛">
            {materials ? <DashboardPanel title="学习资源" accent="course"
              action={<DashboardLink to="/app/courses">全部课程</DashboardLink>}>
              {materials}
            </DashboardPanel> : null}
            <AcademicProgress progress={home.data?.progress ?? null} loading={home.loading && !home.data} weighted={weighted.weighted} />
            <DashboardPanel title={home.data?.personalized ? '推荐比赛' : '可报名比赛'} accent="competition"
              action={<DashboardLink to="/app/competitions?view=all">全部比赛</DashboardLink>}>
              {home.loading && !home.data ? <p role="status" className="text-sm text-ink-2">正在读取比赛…</p> : null}
              {home.data && !competitions.length ? <p className="text-sm text-ink-2">暂无可报名的加分相关赛事</p> : null}
              {competitions.length ? <ul className="dashboard-list">{competitions.map((card) => (
                <li key={card.id} className="dashboard-row">
                  <div className="min-w-0">
                    <Link className="font-medium hover:underline" to={`/app/competitions?detail=${encodeURIComponent(card.targetId)}`}>{card.title}</Link>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {card.dueDate ? <span className="text-ink-2">{shortDate(card.dueDate)} 截止</span> : null}
                    {hideButton(card)}
                  </div>
                </li>
              ))}</ul> : null}
              {restorePanel}
            </DashboardPanel>
          </aside>
        </div>
      </div>
    </div>
  );
}
