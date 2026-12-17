import { Expandable } from '@/components/Expandable';
import { useState, type ReactNode } from 'react';
import { ArrowRight, ChevronRight, Flame } from 'lucide-react';
import { Link } from 'react-router';
import { diffDays, type CourseRecord } from '@hustorbit/rules';
import type { HomeCard, HomeTodo } from '@/app/api';
import { DashboardLink, DashboardMetric, DashboardPanel } from '@/components/Dashboard';
import { score } from '@/lib/format';
import { notificationLink } from './Notifications';

export type AgendaItem = {
  id: string;
  title: string;
  label: string;
  to: string;
  recommendation?: HomeCard;
  priority: number;
  days?: number;
};

const events = {
  favorite_deadline_soon: { label: '报名截止', priority: 1 },
  task_due: { label: '备战任务', priority: 2 },
  deadline_changed: { label: '时间节点有变更', priority: 3 },
  recognition_changed: { label: '学院认定有变更', priority: 3 },
};

function monthDay(date: string) {
  return date.replace(/^\d{4}-0?(\d{1,2})-0?(\d{1,2})$/, '$1月$2日');
}

function dueLabel(days: number) {
  if (days < 0) return `逾期 ${-days} 天`;
  return days === 0 ? '今天' : days === 1 ? '明天' : `${days} 天后`;
}

export function buildAgendaItems(today: string, courses: CourseRecord[], todos: HomeTodo[], competitions: HomeCard[]) {
  const items: AgendaItem[] = [];
  for (const { eventId, eventType, targetId, title, dueDate } of todos) {
    const { label, priority } = events[eventType];
    const deadline = eventType === 'task_due' || eventType === 'favorite_deadline_soon';
    const days = deadline && dueDate ? diffDays(dueDate, today) : undefined;
    items.push({ id: `${eventType}:${eventId}`, days, priority, to: notificationLink(eventType, targetId),
      label: days === undefined ? label : `${dueLabel(days)} ${label}`,
      title: eventType === 'favorite_deadline_soon' ? title.replace(/报名即将截止$/, '') : title,
    });
  }
  const missingCredit: CourseRecord[] = [];
  let missingScore = 0;
  for (const course of courses) {
    if (course.status === 'in_progress' && course.examAt) {
      const days = diffDays(course.examAt, today);
      if (days >= 0 && days <= 7) items.push({
        id: course.id, days, priority: 0,
        label: `${dueLabel(days)}考试`, title: course.name,
        to: `/app/courses?course=${encodeURIComponent(course.id)}`,
      });
    }
    if (course.assumed) continue;
    if (!course.credits) missingCredit.push(course);
    if (course.status === 'completed' && course.score === null && !course.gradeLabel) missingScore++;
  }
  if (missingCredit.length) {
    const first = missingCredit[0];
    items.push({ id: 'credits', priority: 4, label: '', title: `${missingCredit.length} 门课待确认学分`,
      to: `/app/courses${first.status === 'completed' ? '/completed' : ''}?course=${encodeURIComponent(first.id)}` });
  }
  if (missingScore) items.push({ id: 'scores', priority: 4, label: '', title: `${missingScore} 门课待补成绩`, to: '/app/courses/completed' });
  const destinations = new Set(items.map(item => item.to));
  for (const card of competitions) {
    const to = `/app/competitions?detail=${encodeURIComponent(card.targetId)}`;
    if (destinations.has(to)) continue;
    destinations.add(to);
    items.push({ id: card.id, title: card.title, to, priority: 5, recommendation: card,
      label: card.dueDate ? `${monthDay(card.dueDate)}截止` : '' });
  }
  return items.sort((a, b) => a.priority - b.priority || (a.days ?? 0) - (b.days ?? 0));
}

interface Props {
  competitions: HomeCard[];
  hideButton: (card: HomeCard) => ReactNode;
  today: string;
  courses: CourseRecord[];
  todos: HomeTodo[];
  loading: boolean;
  failed: boolean;
  connected: boolean;
  weighted: number | null;
  target: number;
  precision: number;
  earned?: number;
  inProgress: number;
  open?: number;
  composite: { total: number; bonus: number } | null;
}

export function HomeAgenda({ today, courses, todos, competitions, hideButton, loading, failed,
  connected, weighted, target, precision, earned, inProgress, open, composite }: Props) {
  const [expanded, setExpanded] = useState(false);
  const items = buildAgendaItems(today, courses, todos, competitions);
  const gap = weighted === null ? null : Number((target - weighted).toFixed(precision));
  const newUser = !courses.some(course => !course.assumed) && !failed && !loading;
  const highlight = (item: (typeof items)[number]) => <li key={item.id} className="brief-highlight">
    <Link to={item.to} className="flex min-w-0 flex-1 items-center justify-between gap-3">
      <span className="min-w-0 wrap-anywhere">
        {item.label ? <span className={item.days !== undefined && item.days <= 1 ? 'text-destructive-ink' : 'text-competition-ink'}>{item.label}</span> : null}
        <strong className="block text-base font-medium not-first:mt-1">{item.title}</strong>
      </span>
      {!item.recommendation ? <ChevronRight aria-hidden className="size-5 shrink-0" /> : null}
    </Link>
    {item.recommendation ? hideButton(item.recommendation) : null}
  </li>;
  return <>
    <section aria-labelledby="academic-overview">
      <div className="brief-heading">
        <h2 id="academic-overview">学业概览</h2>
        <Link to="/app/academic">{newUser ? '学业分析' : '加权推演'} <ChevronRight /></Link>
      </div>
      <div className="brief-academic" aria-busy={loading}>
        <div className="flex items-center justify-between gap-3">
          <dl className="flex flex-1 gap-4 tabular-nums">
            {weighted !== null ? <div className="flex-1"><dt>当前加权</dt><dd>{score(weighted, precision)}</dd></div> : null}
            <div className="flex-1"><dt>目标加权</dt><dd>{score(target, precision)}</dd></div>
          </dl>
          {weighted === null && !failed && !loading
            ? <Link className="brief-inline" to="/app/courses/completed?add=new">录入成绩 <ChevronRight /></Link> : null}
        </div>
        {weighted !== null && target > 0 ? <progress className="dashboard-progress" aria-label="加权目标进度"
          value={Math.min(weighted, target)} max={target} /> : null}
        {newUser ? <div className="brief-next">
          <Link className="brief-inline" to="/app/courses?add=new">添加课程 <ArrowRight /></Link>
          {!connected ? <Link className="brief-inline" to="/app/courses?tab=sync">连接冰岩</Link> : null}
        </div> : gap !== null ? <div className="brief-next">
          <span>{gap > 0 ? `差 ${score(gap, precision)} 分` : '已达标'}</span>
          {composite ? <Link to="/app/recommendation" className="brief-inline">
            综合估分 {composite.total.toFixed(2)} <ChevronRight />
          </Link> : null}
        </div> : null}
      </div>
      <div className="brief-metrics">
        <Link to="/app/courses"><strong className="text-course-ink">{loading || failed ? '—' : inProgress}</strong>在修课程</Link>
        <Link to="/app/academic/curriculum"><strong className="text-academic">{earned ?? '—'}</strong>已修学分</Link>
        <Link to="/app/competitions?view=all#open"><strong className="text-competition">{open ?? '—'}</strong>可报比赛</Link>
      </div>
    </section>
    {items.length ? <section aria-labelledby="brief-highlights">
      <div className="brief-heading">
        <h2 id="brief-highlights">值得关注</h2>
        {items.length > 2 ? <button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
          {expanded ? '收起' : `全部 ${items.length} 条`} <ChevronRight className={expanded ? '-rotate-90' : 'rotate-90'} />
        </button> : null}
      </div>
      <ul className="space-y-2">{items.slice(0, 2).map(highlight)}</ul>
      {items.length > 2 ? <Expandable open={expanded}>
        <ul className="space-y-2 pt-2">{items.slice(2).map(highlight)}</ul>
      </Expandable> : null}
    </section> : null}
  </>;
}

const DESKTOP_AGENDA_PREVIEW = 4;

function DesktopAgendaRow({ item, hideButton }: {
  item: AgendaItem;
  hideButton: Props['hideButton'];
}) {
  const urgent = item.days !== undefined && item.days <= 1;
  const label = item.label || (item.id === 'credits' ? '学分核对'
    : item.id === 'scores' ? '成绩补录'
      : item.recommendation ? '推荐比赛' : '提醒');
  return <li className="home-agenda-row" data-urgent={urgent ? 'true' : undefined}>
    <Link to={item.to} className="home-agenda-link">
      <span className="home-agenda-label">{label}</span>
      <span className="home-agenda-title">{item.title}</span>
      {!item.recommendation ? <ChevronRight aria-hidden className="size-4 shrink-0" /> : null}
    </Link>
    {item.recommendation ? <div className="home-agenda-action">{hideButton(item.recommendation)}</div> : null}
  </li>;
}

/** 桌面学业概览：与移动端共用加权/指标口径，用桌面横向数字条呈现。 */
export function HomeOverviewDesktop({ courses, loading, failed, connected, weighted, target, precision,
  earned, inProgress, open, composite }: Props) {
  const gap = weighted === null ? null : Number((target - weighted).toFixed(precision));
  const newUser = !courses.some(course => !course.assumed) && !failed && !loading;
  const showEntry = weighted === null && !failed && !loading;
  return <DashboardPanel title="学业概览" accent="home" className="dashboard-overview"
    icon={<svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      <path d="M5 0.2 6.35 3.55 9.9 3.8 7.15 6.1 8 9.55 5 7.7 2 9.55 2.85 6.1 0.1 3.8 3.65 3.55 Z"
        fill="var(--home)" />
    </svg>}
    action={<DashboardLink to="/app/academic">{newUser ? '学业分析' : '加权推演'}</DashboardLink>}>
    <div className="dashboard-overview-content">
      <div className={weighted === null ? 'dashboard-academic-figures dashboard-academic-single' : 'dashboard-academic-figures'} aria-busy={loading}>
        {weighted !== null ? <>
          <div className="dashboard-figure">
            <p className="dashboard-figure-label">当前加权</p>
            <p className="dashboard-figure-value">{score(weighted, precision)}</p>
          </div>
          <div className="dashboard-figure">
            <p className="dashboard-figure-label">目标加权</p>
            <p className="dashboard-figure-value">{score(target, precision)}</p>
          </div>
          {gap !== null ? <div className="dashboard-figure-summary">
            <span className={gap > 0 ? 'text-warning-ink' : 'text-success-ink'}>
              {gap > 0 ? `差 ${score(gap, precision)} 分` : '已达标'}
            </span>
            {composite ? <DashboardLink to="/app/recommendation">综合估分 {composite.total.toFixed(2)}</DashboardLink> : null}
          </div> : null}
        </> : <>
          <div className="dashboard-figure">
            <p className="dashboard-figure-label">目标加权</p>
            <p className="dashboard-figure-value">{score(target, precision)}</p>
          </div>
        </>}
        {showEntry || newUser ? <div className="dashboard-figure-actions">
          {showEntry ? <DashboardLink to="/app/courses/completed?add=new">录入成绩</DashboardLink> : null}
          {newUser ? <>
            <DashboardLink to="/app/courses?add=new">添加课程</DashboardLink>
            {!connected ? <DashboardLink to="/app/courses?tab=sync">连接冰岩</DashboardLink> : null}
          </> : null}
        </div> : null}
      </div>
      <div className="dashboard-stat-strip">
        <DashboardMetric label="在修课程" value={loading || failed ? '—' : inProgress} to="/app/courses" accent="course" />
        <DashboardMetric label="已修学分" value={earned ?? '—'} to="/app/academic/curriculum" accent="academic" />
        <DashboardMetric label="可报比赛" value={open ?? '—'} to="/app/competitions?view=all#open" accent="competition" />
      </div>
    </div>
  </DashboardPanel>;
}

/** 桌面“值得关注”列表：与移动端共用 agendaItems 的来源、排序和去重。 */
export function HomeWatchlistDesktop({ today, courses, todos, competitions, hideButton }: Props) {
  const [expanded, setExpanded] = useState(false);
  const items = buildAgendaItems(today, courses, todos, competitions);
  const hasMore = items.length > DESKTOP_AGENDA_PREVIEW;
  return items.length ? <DashboardPanel title="值得关注" accent="notice" className="home-agenda"
      icon={<Flame aria-hidden className="size-4 shrink-0" style={{ color: 'var(--notice)' }} />}
      action={hasMore ? <button type="button" className="home-agenda-toggle" aria-expanded={expanded}
        onClick={() => setExpanded(value => !value)}>
        {expanded ? '收起' : `全部 ${items.length} 条`}
        <ChevronRight aria-hidden className={expanded ? '-rotate-90' : 'rotate-90'} />
      </button> : undefined}>
      <ul className="home-agenda-list">
        {items.slice(0, DESKTOP_AGENDA_PREVIEW).map(item => <DesktopAgendaRow key={item.id} item={item} hideButton={hideButton} />)}
      </ul>
      {hasMore ? <Expandable open={expanded}>
        <ul className="home-agenda-list home-agenda-more">
          {items.slice(DESKTOP_AGENDA_PREVIEW).map(item => <DesktopAgendaRow key={item.id} item={item} hideButton={hideButton} />)}
        </ul>
      </Expandable> : null}
    </DashboardPanel> : null;
}

/** 兼容同一个面板里同时展示概览与关注项的场景（如测试或桌面整体预览）。 */
export function HomeAgendaDesktop(props: Props) {
  return <>
    <HomeOverviewDesktop {...props} />
    <HomeWatchlistDesktop {...props} />
  </>;
}
