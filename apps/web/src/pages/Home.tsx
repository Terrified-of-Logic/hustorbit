import { useState } from 'react';
import { Link } from 'react-router';
import { diffDays, rankCompetitions } from '@hustorbit/rules';
import { useApp, useBingyan, useData, usePlan, useProfile } from '@/app/store';
import { matchCurriculum, useAcademicCatalog } from '@/app/academic-data';
import { useResource } from '@/app/resources';
import { PageHeader, SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dateTime } from '@/lib/format';

interface HotPost { id: string; title: string; content: string; publisher: { nickname: string }; publish_time: string }

function CampusHot() {
  const { api, account } = useApp();
  const { status } = useBingyan();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const hot = useResource<{ items: HotPost[] }>(api, status === 'connected'
    ? query ? `/bingyan/hot/search?${new URLSearchParams({ q: query, page_size: '5' })}`
      : '/bingyan/hot/posts?page_size=5'
    : null, account?.id);
  return <SectionCard title="校园热点">
    <details className="space-y-2">
      <summary className="cursor-pointer text-sm">查看热点</summary>
      {status === 'connected' ? <>
        <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); }}>
          <Input aria-label="搜索校园热点" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
          <Button size="sm">搜索热点</Button>
        </form>
        {hot.loading ? <p role="status">正在读取热点…</p> : null}
        {hot.error ? <p role="alert">{hot.error}</p> : null}
        <ul className="divide-y">{(hot.data?.items ?? []).map((item) => <li className="space-y-1 py-2 text-sm" key={item.id}>
          <span className="font-medium">{item.title}</span>
          <p>{item.content.length > 160 ? `${item.content.slice(0, 160)}…` : item.content}</p>
          <p className="text-xs text-muted-foreground">{item.publisher.nickname} · {dateTime(item.publish_time)}</p>
        </li>)}</ul>
        <p className="text-xs text-muted-foreground">{hot.data?.items.length === 0 ? '暂无匹配热点。' : ''}完整动态可在 Hustoday 查看。</p>
      </> : <Link className="text-sm underline" to="/app/courses">连接冰岩后查看</Link>}
    </details>
  </SectionCard>;
}

export function HomePage() {
  const { personalization } = useApp();
  const { profile } = useProfile();
  const { today, competitions, loading, error } = useData();
  const { items } = usePlan();
  const { courses } = useBingyan();
  const { curriculum, details, policy } = useAcademicCatalog();
  const open = competitions.filter((competition) => competition.status === 'open');
  const upcoming = items.filter((competition) => competition.status === 'open' && competition.registrationEnd &&
    diffDays(competition.registrationEnd, today) >= 0 && diffDays(competition.registrationEnd, today) <= 7);
  const ranked = profile && personalization ? rankCompetitions(profile, open, policy, { today }) : [];
  const cards = ranked.length && personalization
    ? ranked.slice(0, 4).map((item) => ({ competition: item.competition, reason: item.whyYou[0] }))
    : [...open].sort((left, right) => (left.registrationEnd || '9999').localeCompare(right.registrationEnd || '9999'))
      .slice(0, 4).map((competition) => ({ competition, reason: '当前可报名' }));
  const current = matchCurriculum(courses, curriculum).filter((course) => course.status === 'in_progress');
  return <div className="space-y-6">
    <PageHeader title="首页" description="查看报名提醒、课程和学业进度" accent="brand" variant="bar" />
    <SectionCard title="临期收藏" actions={<Button asChild variant="outline" size="sm"><Link to="/app/plan">备战计划</Link></Button>}>
      {upcoming.length ? <ul className="space-y-2 text-sm">{upcoming.map((item) => (
        <li key={item.id}>{item.name} · {item.registrationEnd} 截止</li>
      ))}</ul> : <p className="text-sm text-muted-foreground">近 7 天暂无收藏赛事截止</p>}
    </SectionCard>
    <SectionCard title={personalization ? '推荐比赛' : '可报名比赛'} actions={<Button asChild variant="outline" size="sm"><Link to="/app/competitions">查看比赛</Link></Button>}>
      {loading ? <p role="status">正在读取比赛…</p> : error ? <p role="alert">{error}</p> : cards.length ? <ul className="divide-y">
        {cards.map(({ competition, reason }) => <li key={competition.id} className="py-2 text-sm">
          <Link className="font-medium underline-offset-2 hover:underline" to={`/app/competitions?q=${encodeURIComponent(competition.name)}`}>{competition.name}</Link>
          <p className="text-muted-foreground">{reason}{competition.registrationEnd ? ` · ${competition.registrationEnd} 截止` : ''}</p>
        </li>)}
      </ul> : <p className="text-sm">当前暂无可报名比赛</p>}
    </SectionCard>
    <div className="grid gap-4 sm:grid-cols-2">
      <SectionCard title="本学期课程">
        <p className="mb-2 text-sm">{current.length ? `${current.length} 门在修课` : '暂无在修课程'}</p>
        <Link className="text-sm underline" to="/app/courses">查看课程与资料</Link>
      </SectionCard>
      <SectionCard title="学业进度">
        <p className="mb-2 text-sm">{details.data ? `${curriculum.major} · ${curriculum.version}` : '核对适用培养方案和加权口径'}</p>
        <Link className="text-sm underline" to="/app/academic">查看学业</Link>
      </SectionCard>
    </div>
    <CampusHot />
  </div>;
}
