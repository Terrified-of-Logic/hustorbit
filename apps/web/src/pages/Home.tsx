import { Timetable } from '@/modules/courses/Timetable';
import { useState } from 'react';
import { CalendarDays, EyeOff, FileCheck2, Users } from 'lucide-react';
import { Link, useOutletContext } from 'react-router';
import { presentCompetition, weightedScore, type CourseRecord } from '@hustorbit/rules';
import { matchCurriculum, policyRecords, useAcademicCatalog } from '@/app/academic-data';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp, useBingyan, useData, useProfile } from '@/app/store';
import type { WorkspaceOutlet } from '@/components/AppShell';
import { ChatPanel } from '@/components/ChatPanel';
import { DashboardHero, DashboardLink, DashboardMetric, DashboardPanel } from '@/components/Dashboard';
import { DisclosureSummary, StateBanner } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dateTime, score, shortDate } from '@/lib/format';
import { isOpen } from '@/modules/competitions/labels';

type HotPost = { id: string; title: string; content: string; publisher: string; publishedAt: string };
type HotSearchPost = { id: string; title: string; content: string; publisher: { nickname: string }; publish_time: string };
type HomeCard = { id: string; type: 'competition' | 'material'; title: string; targetId: string; reason: string; dueDate?: string; url?: string };

interface HomeData {
  personalized: boolean;
  cards: HomeCard[];
  hot: HotPost[];
  progress?: { title: string; earned: number; inProgress: number; gap: number } | null;
}

const credit = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
const workday = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric', weekday: 'long', timeZone: 'Asia/Shanghai' });

function AcademicProgress({ progress, loading, courses }: { progress: HomeData['progress']; loading: boolean; courses: CourseRecord[] }) {
  const { target, profileRecord } = useApp();
  const { choices, items, details, policy, published, curriculum, assigned, modules, precision } = useAcademicCatalog();
  const counted = policyRecords(matchCurriculum(courses, curriculum, assigned, modules), published, profileRecord?.enrollmentYear);
  const { weighted } = weightedScore(counted, policy);

  return (
    <DashboardPanel title="学业进度" accent="academic" action={<DashboardLink to="/app/academic">查看</DashboardLink>}>
      {progress ? <>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm">已修学分 <strong className="ml-1 text-[30px] font-semibold text-academic tabular-nums">{credit.format(progress.earned)}</strong></p>
          <p className="text-sm text-ink-2">{progress.gap ? `差 ${credit.format(progress.gap)} 学分` : '已达学分门槛'}</p>
        </div>
        <progress aria-label="已修学分进度" value={progress.earned} max={progress.earned + progress.gap || 1} className="dashboard-progress" />
        <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-2">
          <span>{progress.title}</span><span>在修 {credit.format(progress.inProgress)} 学分</span>
        </div>
      </> : <p className="text-sm text-ink-2">
        {loading || choices.loading || details.loading ? '正在读取学分…' : choices.error || details.error ? '培养方案读取失败'
          : details.data ? '暂无学分进度' : items.length > 1 ? '选择班型后查看进度' : '暂无适用培养方案'}
      </p>}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/45 pt-3 text-sm">
        <span className="flex flex-wrap gap-x-3 tabular-nums">
          <span>当前加权 <strong className="text-academic">{score(weighted, precision)}</strong></span>
          <span>目标 <strong className="text-academic">{target}</strong></span>
        </span>
        <DashboardLink to="/app/academic">推演加权</DashboardLink>
      </div>
    </DashboardPanel>
  );
}

function CampusHot({ posts }: { posts: HotPost[] }) {
  const { api, account } = useApp();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const hot = useResource<{ items: HotSearchPost[] }>(api, query
    ? `/bingyan/hot/search?${new URLSearchParams({ q: query, page_size: '5' })}` : null, account?.id);
  const items = query ? (hot.data?.items ?? []).map((item) => ({
    ...item, publisher: item.publisher.nickname, publishedAt: item.publish_time,
  })) : posts;

  return (
    <DashboardPanel title="校园热点">
      <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
        <Input aria-label="搜索校园热点" placeholder="搜索热点" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
        <Button variant="outline" size="sm">搜索</Button>
      </form>
      {hot.loading ? <p role="status" className="mt-3 text-sm">正在搜索…</p> : null}
      {hot.error ? <p role="alert" className="mt-3 text-sm">{hot.error} <Button size="sm" onClick={hot.reload}>重试</Button></p> : null}
      {!items.length && !hot.loading && !hot.error ? <p className="mt-3 text-sm text-ink-2">暂无热点</p> : null}
      {items.length ? <ul className="dashboard-list mt-2">
        {items.map((item) => <li key={item.id} className="py-2 text-sm">
          <details>
            <DisclosureSummary>{item.title}</DisclosureSummary>
            <p className="mt-1 break-words">{item.content}</p>
            <p className="mt-1 text-ink-2">{item.publisher} · {dateTime(item.publishedAt)}</p>
          </details>
        </li>)}
      </ul> : null}
    </DashboardPanel>
  );
}

export function HomePage() {
  const { openChat } = useOutletContext<WorkspaceOutlet>();
  const { api, account, planningRevision, recommendationScope } = useApp();
  const { record } = useProfile();
  const catalog = useData();
  const { courses, status, feed, draftCourses } = useBingyan();
  const home = useResource<HomeData>(api, '/home', `${recommendationScope}:${planningRevision}`);
  const [error, setError] = useState('');
  const [hiding, setHiding] = useState<string>();
  const cards = home.data?.cards ?? [];
  const competitions = cards.filter((card) => card.type === 'competition');
  const materials = cards.filter((card) => card.type === 'material');
  const current = courses.filter((course) => course.status === 'in_progress');
  const courseLoading = feed.loading || draftCourses.loading;
  const courseError = feed.error ?? draftCourses.error;
  const open = catalog.competitions.filter((item) => isOpen(presentCompetition(item, catalog.today))).length;
  const context = [record?.college, record?.major, record?.grade].filter(Boolean).join(' · ');

  async function hide(id: string) {
    setHiding(id);
    setError('');
    try {
      await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'POST' });
      home.reload();
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setHiding(undefined);
    }
  }

  function hideButton(card: HomeCard) {
    return <Button size="icon-sm" variant="ghost" className="text-ink-2" disabled={Boolean(hiding)}
      aria-label={`隐藏推荐 ${card.title}`} title="隐藏推荐" onClick={() => void hide(card.id)}><EyeOff /></Button>;
  }

  return (
    <div className="space-y-4">
      <DashboardHero title={account?.nickname ?? '我的工作台'} seed={account?.nickname} context={[workday.format(new Date()), context].filter(Boolean).join(' · ')}>
        <Link to="/app/plan" className="dashboard-shortcut"><CalendarDays aria-hidden />备战计划</Link>
        <Link to="/app/teams" className="dashboard-shortcut"><Users aria-hidden />组队</Link>
        <Link to="/app/recommendation" className="dashboard-shortcut"><FileCheck2 aria-hidden />推免认定</Link>
      </DashboardHero>

      <div className="dashboard-metrics" aria-label="工作台概览" role="group">
        <DashboardMetric label="可报名" value={catalog.loading || catalog.error ? '—' : open} to="/app/competitions#open" accent="competition" />
        <DashboardMetric label="在修课程" value={courseLoading || courseError ? '—' : current.length} to="/app/courses" accent="course" />
        <DashboardMetric label="已修学分" value={home.data?.progress ? credit.format(home.data.progress.earned) : '—'} to="/app/academic" accent="academic" />
      </div>

      {home.error ? <StateBanner kind="error" title="工作台读取失败" description={home.error}
        action={<Button size="sm" onClick={home.reload}>重试</Button>} /> : null}
      {error ? <p role="alert" className="text-sm text-destructive-ink">{error}</p> : null}

      <div className="dashboard-columns">
        <div className="dashboard-column">
          <ChatPanel onExpand={openChat} />
          <DashboardPanel title={home.data?.personalized ? '推荐比赛' : '可报名比赛'} accent="competition"
            action={<DashboardLink to="/app/competitions">全部比赛</DashboardLink>}>
            {home.loading && !home.data ? <p role="status" className="text-sm text-ink-2">正在读取比赛…</p> : null}
            {home.data && !competitions.length ? <p className="text-sm text-ink-2">暂无可报名推荐</p> : null}
            {competitions.length ? <ul className="dashboard-list">{competitions.map((card) => (
              <li key={card.id} className="dashboard-row">
                <div className="min-w-0">
                  <Link className="font-medium hover:underline" to={`/app/competitions?detail=${encodeURIComponent(card.targetId)}`}>{card.title}</Link>
                  {home.data?.personalized && card.reason ? <p className="text-ink-2">{card.reason}</p> : null}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {card.dueDate ? <span className="text-ink-2">{shortDate(card.dueDate)} 截止</span> : null}
                  {hideButton(card)}
                </div>
              </li>
            ))}</ul> : null}
          </DashboardPanel>
        </div>

        <div className="dashboard-column">
          <AcademicProgress progress={home.data?.progress} loading={home.loading && !home.data} courses={courses} />
          <DashboardPanel title="在修课程" accent="course" action={<DashboardLink to="/app/courses">全部课程</DashboardLink>}>
            {courseError ? <p role="alert" className="text-sm text-destructive-ink">{courseError}</p> : null}
            {courseLoading && !current.length ? <p role="status" className="text-sm text-ink-2">正在读取课程…</p> : null}
            {!courseLoading && !courseError && !current.length ? <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-ink-2">暂无在修课程</p>
              <DashboardLink to="/app/courses">{status === 'connected' ? '录入课程' : '连接冰岩或录入课程'}</DashboardLink>
            </div> : null}
            {current.length ? <ul className="dashboard-list">{current.slice(0, 4).map((course) => <li key={course.id} className="dashboard-row">
              <span className="font-medium">{course.name}</span>
              <span className="shrink-0 text-ink-2">{course.credits ? `${course.credits} 学分` : '暂无匹配学分'}</span>
            </li>)}</ul> : null}
            {materials.length ? <div className="mt-4 border-t border-line/45 pt-3">
              <h3 className="mb-1 text-sm font-semibold">本学期资料</h3>
              <ul className="dashboard-list">{materials.map((card) => <li key={card.id} className="dashboard-row">
                {card.url ? <a className="font-medium underline-offset-4 hover:underline" href={card.url} target="_blank" rel="noreferrer">{card.title}</a>
                  : <Link className="font-medium hover:underline" to="/app/courses">{card.title}</Link>}
                {hideButton(card)}
              </li>)}</ul>
            </div> : null}
          </DashboardPanel>

          {status === 'connected' ? <CampusHot posts={home.data?.hot ?? []} /> : null}
        </div>
      </div>
      <Timetable />
    </div>
  );
}
