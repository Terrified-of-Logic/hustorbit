import { useState } from 'react';
import { Link } from 'react-router';
import { describeError, type NotificationKind } from '@/app/api';
import { useApp, useBingyan } from '@/app/store';
import { useAcademicCatalog } from '@/app/academic-data';
import { useResource } from '@/app/resources';
import { SectionCard, StateBanner } from '@/components/common';
import { ProfileBand } from '@/components/ProfileBand';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dateTime } from '@/lib/format';
import { notificationLabels, notificationLink } from './Notifications';

type HotPost = { id: string; title: string; content: string; publisher: string; publishedAt: string };
type HotSearchPost = { id: string; title: string; content: string; publisher: { nickname: string }; publish_time: string };
interface HomeData {
  personalized: boolean;
  todos: { eventType: NotificationKind; eventId: string; targetId: string; version: string; title: string; dueDate: string | null }[];
  cards: { id: string; type: 'competition' | 'material'; title: string; targetId: string; reason: string; dueDate?: string; url?: string;
    fit?: number; unknowns?: string[] }[];
  hot: HotPost[];
  progress?: { title: string; earned: number; inProgress: number; gap: number } | null;
}

/** 待核实项在列表里只给两条，其余留给详情；之前六条挤成一行 12px 灰字，848px 宽读不完。 */
function Unknowns({ items }: { items: string[] }) {
  if (!items.length) return null;
  const shown = items.slice(0, 2);
  return <p className="text-xs text-muted-foreground">
    待核实：{shown.join('、')}{items.length > shown.length ? ` 等 ${items.length} 项` : ''}
  </p>;
}

function CampusHot({ posts }: { posts: HotPost[] }) {
  const { api, account } = useApp();
  const { status } = useBingyan();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const hot = useResource<{ items: HotSearchPost[] }>(api, status === 'connected' && query
    ? `/bingyan/hot/search?${new URLSearchParams({ q: query, page_size: '5' })}` : null, account?.id);
  const items = query ? (hot.data?.items ?? []).map((item) => ({ ...item, publisher: item.publisher.nickname, publishedAt: item.publish_time })) : posts;
  return <SectionCard title="校园热点">
    <details className="space-y-2">
      <summary className="cursor-pointer text-sm">查看热点</summary>
      {status === 'connected' ? <>
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
          <Input aria-label="搜索校园热点" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
          <Button size="sm">搜索热点</Button>
        </form>
        {hot.loading ? <p role="status">正在读取热点…</p> : null}
        {hot.error ? <p role="alert">{hot.error} <Button size="sm" onClick={hot.reload}>重试</Button></p> : null}
        <ul className="divide-y">{items.map((item) => <li className="space-y-1 py-2 text-sm" key={item.id}>
          <strong>{item.title}</strong>
          <p>{item.content.length > 160 ? `${item.content.slice(0, 160)}…` : item.content}</p>
          <p className="text-xs text-muted-foreground">{item.publisher} · {dateTime(item.publishedAt)}</p>
        </li>)}</ul>
        {items.length === 0 && !hot.loading ? <p className="text-xs text-muted-foreground">暂无热点。</p> : null}
      </> : <Link className="text-sm underline" to="/app/courses">连接冰岩后查看</Link>}
    </details>
  </SectionCard>;
}

export function HomePage() {
  const { api, recommendationScope } = useApp();
  const home = useResource<HomeData>(api, '/home', recommendationScope);
  const { curriculum, details } = useAcademicCatalog();
  const { courses, status } = useBingyan();
  const [error, setError] = useState('');
  const [hiding, setHiding] = useState<string>();
  const cards = home.data?.cards ?? [];
  const current = courses.filter((course) => course.status === 'in_progress');

  async function hide(id: string) {
    setHiding(id);
    setError('');
    try { await api(`/recommendations/${encodeURIComponent(id)}/hide`, { method: 'POST' }); home.reload(); }
    catch (cause) { setError(describeError(cause)); }
    finally { setHiding(undefined); }
  }

  return <div className="space-y-6">
    <ProfileBand />
    {home.error ? <StateBanner kind="error" title="首页读取失败" description={home.error}
      action={<Button size="sm" onClick={home.reload}>重试</Button>} /> : null}

    <div className="home-grid">
    <div className="home-main">
    <SectionCard title="待办与变更" actions={<Button asChild variant="outline" size="sm"><Link to="/app/plan">查看备战计划</Link></Button>}>
      {home.loading && !home.data ? <p role="status" className="text-sm">正在读取首页…</p> : null}
      {home.data?.todos.length === 0 ? <p className="text-sm text-muted-foreground">暂无临期任务或变更。</p> : null}
      <ul className="divide-y">{(home.data?.todos ?? []).map((item) => <li className="py-2 text-sm" key={`${item.eventType}:${item.eventId}:${item.version}`}>
        <Link className="font-medium underline" to={notificationLink(item.eventType, item.targetId)}>{item.title}</Link>
        <p className="text-xs text-muted-foreground">{notificationLabels[item.eventType]} {item.dueDate ?? ''}</p>
      </li>)}</ul>
    </SectionCard>

    {(['competition', 'material'] as const).map((type) => <SectionCard key={type}
      title={type === 'competition' ? (home.data?.personalized ? '推荐比赛' : '可报名比赛') : '本学期资料'}
      actions={<Button asChild size="sm" variant="outline"><Link to={type === 'competition' ? '/app/competitions' : '/app/courses'}>{type === 'competition' ? '查看比赛' : '查看课程'}</Link></Button>}>
      {home.data && !cards.some((card) => card.type === type) ? <p className="text-sm text-muted-foreground">
        {type === 'competition' ? '当前暂无可报名比赛。' : status === 'connected' ? '暂无匹配的在修课程资料。' : '连接冰岩后查看本学期推荐资料。'}
      </p> : null}
      <ul className="divide-y">{cards.filter((card) => card.type === type).map((card) => <li key={card.id} className="flex items-start justify-between gap-4 py-2 text-sm">
        <div className="min-w-0 space-y-1">
          {card.url ? <a className="font-medium underline" href={card.url} target="_blank" rel="noreferrer">{card.title}</a> :
            <Link className="font-medium underline" to={`/app/competitions?detail=${encodeURIComponent(card.targetId)}`}>{card.title}</Link>}
          <p className="text-muted-foreground">{card.reason}{card.dueDate ? ` · ${card.dueDate} 截止` : ''}</p>
          {card.fit !== undefined ? <p className="text-xs text-muted-foreground">适合度 {card.fit} 分</p> : null}
          <Unknowns items={card.unknowns ?? []} />
        </div>
        <Button size="sm" variant="ghost" className="shrink-0" disabled={Boolean(hiding)} aria-label={`隐藏推荐 ${card.title}`} onClick={() => void hide(card.id)}>隐藏</Button>
      </li>)}</ul>
    </SectionCard>)}
    {error ? <p role="alert" className="text-sm">{error}</p> : null}

    </div>
    <aside className="home-sidebar" aria-label="课程与学业概况">
      <SectionCard title="本学期课程">
        <p className="mb-2 text-sm">{current.length ? `${current.length} 门在修课` : '暂无在修课程'}</p>
        {current.length ? <ul className="orbit-course-preview">{current.slice(0, 4).map((course) => <li key={course.id}>
          <span>{course.name}</span><span>{course.creditStatus && course.creditStatus !== 'confirmed'
            ? course.name.includes('考试') ? null : '学分待确认'
            : `${course.credits} 学分`}</span>
        </li>)}</ul> : null}
        <Link className="text-sm underline" to="/app/courses">查看课程与资料</Link>
      </SectionCard>
      <SectionCard title="学业进度">
        <p className="mb-2 text-sm">{details.data ? `${curriculum.major} · ${curriculum.version}` : '核对适用培养方案和加权口径'}</p>
        {home.data?.progress ? <p className="mb-2 text-sm">
          已修 {home.data.progress.earned} 学分 · 距课内门槛 {home.data.progress.gap} 学分
        </p> : null}
        <Link className="text-sm underline" to="/app/academic">查看学业</Link>
      </SectionCard>
    <CampusHot posts={home.data?.hot ?? []} />
    </aside>
    </div>
  </div>;
}
