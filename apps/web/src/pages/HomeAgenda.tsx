import { Expandable } from '@/components/Expandable';
import { useState, type ReactNode } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Link } from 'react-router';
import { diffDays, type CourseRecord } from '@hustorbit/rules';
import type { HomeCard, HomeTodo } from '@/app/api';
import { score } from '@/lib/format';
import { notificationLink } from './Notifications';

type Action = {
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

function agendaItems(today: string, courses: CourseRecord[], todos: HomeTodo[], competitions: HomeCard[]) {
  const items: Action[] = [];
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
  const items = agendaItems(today, courses, todos, competitions);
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
