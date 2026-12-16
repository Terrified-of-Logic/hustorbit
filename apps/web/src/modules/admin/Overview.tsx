import { useState, type CSSProperties } from 'react';
import { BookOpen, Bookmark, ChevronRight, ClipboardList, Inbox, MessageSquareText, Trophy, UsersRound } from 'lucide-react';
import { Link } from 'react-router';
import { DashboardLink, DashboardPanel } from '@/components/Dashboard';
import type { Schema } from './shared';

type Data = Schema['AdminOverview'];
const series = [
  { key: 'users', label: '新增用户', color: 'var(--academic)' },
  { key: 'favorites', label: '新增收藏', color: 'var(--course)' },
  { key: 'turns', label: '对话轮次', color: 'var(--warning)' },
] as const;
const queues = [
  ['leads', '待处理线索', Inbox], ['competitions', '比赛审核', Trophy],
  ['curricula', '培养方案审核', BookOpen], ['policies', '推免口径审核', ClipboardList],
] as const;

function Trend({ trend }: { trend: Data['trend'] }) {
  const [days, setDays] = useState(7);
  const [selected, setSelected] = useState<number>();
  const [hidden, setHidden] = useState<string[]>([]);
  const records = trend.slice(-days);
  const visible = series.filter(s => !hidden.includes(s.key));
  const max = Math.max(1, ...records.flatMap(d => visible.map(s => d[s.key])));
  const step = Math.ceil(max / 4);
  const labelInterval = days === 7 ? 1 : 5;
  const x = (i: number) => i / (days - 1) * 100;
  const y = (v: number) => 100 - v / (step * 4) * 100;
  const active = selected === undefined ? undefined : records[selected];
  return <DashboardPanel className="admin-trends" title="站点趋势" action={
      <fieldset className="admin-segments" aria-label="统计周期">{[7, 30].map(length =>
        <button key={length} type="button" aria-pressed={days === length} onClick={() => { setDays(length); setSelected(undefined); }}>近 {length} 天</button>)}</fieldset>
    }>
    <div className="admin-legend">{series.map(({ key, label, color }) => <button type="button" key={key} aria-pressed={!hidden.includes(key)}
      disabled={visible.length === 1 && !hidden.includes(key)} onClick={() => setHidden(hidden.includes(key) ? hidden.filter(h => h !== key) : [...hidden, key])}>
      <i style={{ background: color }} />{label}
    </button>)}</div>
    <fieldset className="admin-plot" aria-label="按北京时间统计的每日新增记录" onPointerLeave={() => setSelected(undefined)}>
      {[0, 1, 2, 3, 4].map(n => <div className="admin-gridline" key={n} style={{ top: `${y(n * step)}%` }}><span>{n * step}</span></div>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {visible.map(({ key, color }) => {
          const points = records.map((d, i) => `${x(i)},${y(d[key])}`).join(' ');
          return <g key={key}>
            <linearGradient id={`admin-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity=".15" /><stop offset="100%" stopColor={color} stopOpacity=".01" />
            </linearGradient>
            <polygon points={`0,100 ${points} 100,100`} fill={`url(#admin-${key})`} />
            <polyline points={points} fill="none" stroke={color} strokeWidth="2.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </g>;
        })}
      </svg>
      {records.map((day, i) => <div className="admin-day" data-minor={i % (labelInterval * 2) !== 0 && i !== days - 1 ? '' : undefined} data-edge={i === 0 ? 'start' : i === days - 1 ? 'end' : undefined} key={day.date} style={{ '--x': `${x(i)}%` } as CSSProperties}>
        {(i % labelInterval === 0 || i === days - 1) && <span>{day.date.slice(5).replace('-', '/')}</span>}
        {visible.map(({ key, color }) => (days === 7 || selected === i) && <i key={key} style={{ top: `${y(day[key])}%`, borderColor: color }} />)}
        <button type="button" aria-label={`${day.date}，${visible.map(s => `${s.label} ${day[s.key]}`).join('，')}`}
          style={{ width: `${100 / (days - 1)}%` }}
          onFocus={() => setSelected(i)} onBlur={() => setSelected(undefined)} onPointerEnter={() => setSelected(i)} onClick={() => setSelected(i)} />
      </div>)}
      {active && selected !== undefined && <div className="admin-popover" style={{ left: `${x(selected)}%`, transform: selected >= days / 2 ? 'translateX(calc(-100% - 8px))' : 'translateX(8px)' }}>
        <strong>{active.date}</strong>{visible.map(s => <div key={s.key}>{s.label}<b>{active[s.key]}</b></div>)}
      </div>}
    </fieldset>
  </DashboardPanel>;
}

export function Overview({ data }: { data: Data }) {
  const today = data.trend[data.trend.length - 1];
  const stats = [
    ['注册用户', data.users, `今日新增 ${today.users} 人${data.disabled ? ` · 停用 ${data.disabled} 人` : ''}`, UsersRound, 'academic'],
    ['已发布比赛', data.competitions, `备赛计划 ${data.plans} 份`, Trophy, 'competition'],
    ['比赛收藏', data.favorites, `今日新增 ${today.favorites} 次`, Bookmark, 'course'],
    ['星伴对话', data.turns, `今日新增 ${today.turns} 轮`, MessageSquareText, 'star'],
  ] as const;
  const metrics = [
    ['已填画像', data.profiles], ['冰岩已连接', data.connected], ['已组建队伍', data.teams],
    ['手动课程', data.courses], ['培养方案', data.curricula], ['推免口径', data.policies],
  ] as const;
  const total = Object.values(data.pending).reduce((a, b) => a + b, 0);
  return <div className="admin-dashboard">
    <div className="admin-stats">{stats.map(([label, value, note, Icon, accent]) =>
      <section key={label} className="admin-panel admin-stat" data-accent={accent}>
        <div>{label}<span><Icon size={19} /></span></div><strong>{value.toLocaleString()}</strong><p>{note}</p>
      </section>)}</div>
    <Trend trend={data.trend} />
    <DashboardPanel className="admin-queue" title="待办事项" accent="academic" action={<span>共 {total} 项</span>}>
      {queues.map(([key, label, Icon]) => <Link key={key} to={`?tab=${key}&status=${key === 'leads' ? 'pending' : 'pending_review'}`}>
        <Icon size={18} />{label}<strong data-pending={data.pending[key] > 0}>{data.pending[key]}</strong><ChevronRight size={16} />
      </Link>)}
    </DashboardPanel>
    <DashboardPanel className="admin-popular" title="比赛收藏排行" accent="competition" action={<DashboardLink to="?tab=competitions">全部比赛</DashboardLink>}>
      {data.popular.length === 0 && <div className="admin-empty"><Bookmark size={24} />暂无已发布比赛的收藏记录</div>}
      {data.popular.map((item, i) => <Link key={item.id} to={`?tab=competitions&edit=${encodeURIComponent(item.id)}`}>
        <span>{String(i + 1).padStart(2, '0')}</span><span className="truncate" title={item.name}>{item.name}</span>
        <div aria-hidden><i style={{ width: `${item.favorites / data.popular[0].favorites * 100}%` }} /></div><b>{item.favorites}</b>
      </Link>)}
    </DashboardPanel>
    <DashboardPanel title="站点数据" accent="course">
      <dl className="admin-metrics">{metrics.map(([label, n]) => <div key={label}><dt>{label}</dt><dd>{n.toLocaleString()}</dd></div>)}</dl>
    </DashboardPanel>
    <p className="admin-footnote">按北京时间统计当前保留的记录。收藏和备赛计划不代表官方报名，对话按问答轮次统计。</p>
  </div>;
}
