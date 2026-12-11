import { DisclosureSummary } from '@/components/common';
import { ArrowRight, Sparkles } from 'lucide-react';
import { Link, Navigate } from 'react-router';
import { presentCompetition, type RankedCompetition } from '@hustorbit/rules';
import { useApp, useData } from '@/app/store';
import { DashboardHero, DashboardLink, DashboardMetric, DashboardPanel } from '@/components/Dashboard';
import { SiteCanvas } from '@/components/SiteCanvas';
import { PublicHeader } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';
import { shortDate } from '@/lib/format';
import { countdown, isOpen } from '@/modules/competitions/labels';

const entry = '/auth?mode=register';

function CompetitionPreview({ items }: { items: RankedCompetition[] }) {
  return <ul className="dashboard-list">
    {items.slice(0, 5).map((item) => {
      const { competition, status } = item;
      const date = status === 'upcoming' ? competition.registrationStart : competition.registrationEnd;
      return <li key={competition.id}>
        <Link to={`/competitions?detail=${encodeURIComponent(competition.id)}`} className="dashboard-row hover:text-brand-deep">
          <div className="min-w-0">
            <p className="font-medium">{competition.name}</p>
            <p className="text-ink-2">{[competition.level, competition.category].filter(Boolean).join(' · ')}</p>
          </div>
          <span className="shrink-0 text-right text-ink-2">
            {date && status !== 'closed' ? `${shortDate(date)} ${status === 'upcoming' ? '开放' : '截止'}` : countdown(item)}
          </span>
        </Link>
      </li>;
    })}
  </ul>;
}

export function LandingPage() {
  const { account } = useApp();
  const { competitions, today, loading, error, reload } = useData();
  if (account) return <Navigate to="/app/home" replace />;

  const catalog = competitions.map((item) => presentCompetition(item, today));
  const open = catalog.filter(isOpen).sort((a, b) =>
    (a.competition.registrationEnd || '9999').localeCompare(b.competition.registrationEnd || '9999'));
  const upcoming = catalog.filter((item) => item.status === 'upcoming').sort((a, b) =>
    a.competition.registrationStart.localeCompare(b.competition.registrationStart));
  const current = [...open, ...upcoming];
  const unannounced = catalog.filter((item) => item.status === 'unannounced');
  const list = current.length ? current : [...catalog].sort((a, b) => b.competition.crawledAt.localeCompare(a.competition.crawledAt));
  const known = !loading && !error;

  return (
    <SiteCanvas>
      <PublicHeader />
      <main className="site-width site-main space-y-4">
        <DashboardHero title="华科学业规划" context="找比赛、查课程、算加权" spacious>
          <Button asChild className="border-night-ink bg-night-ink text-night-2 hover:bg-white">
            <Link to={entry}>创建账号 <ArrowRight aria-hidden /></Link>
          </Button>
        </DashboardHero>

        <div className="dashboard-metrics" aria-label="赛事概览" role="group">
          <DashboardMetric label="可报名" value={known ? open.length : '—'} to="/competitions#open" accent="competition" />
          <DashboardMetric label="即将报名" value={known ? upcoming.length : '—'} to="/competitions#upcoming" accent="course" />
          <DashboardMetric label="赛事目录" value={known ? catalog.length : '—'} to="/competitions" accent="academic" />
        </div>

        <div className="dashboard-columns">
          <div className="dashboard-column">
            <DashboardPanel title={current.length ? '报名动态' : '赛事一览'} accent="competition"
              action={<DashboardLink to="/competitions">全部竞赛</DashboardLink>}>
              {loading ? <p role="status" className="text-sm text-ink-2">正在读取赛事…</p> : null}
              {error ? <div className="flex items-center justify-between gap-3 text-sm" role="alert">
                <span>赛事读取失败</span><Button variant="outline" size="sm" onClick={reload}>重试</Button>
              </div> : null}
              {known && !list.length ? <p className="text-sm text-ink-2">暂无赛事</p> : null}
              {list.length ? <CompetitionPreview items={list} /> : null}
            </DashboardPanel>
            {current.length && unannounced.length ? <DashboardPanel title="关注赛事" accent="competition"
              action={<DashboardLink to="/competitions#unannounced">查看</DashboardLink>}>
              <CompetitionPreview items={unannounced.slice(0, 3)} />
            </DashboardPanel> : null}
          </div>

          <div className="dashboard-column">
            <DashboardPanel title="星伴 · AI 助手" action={<Sparkles aria-hidden className="size-4 text-brand" />}>
              <ul className="dashboard-list mb-3">
                {['近期有什么比赛可以报名？', '哪些课程对加权影响最大？', '怎么核对推免规则？'].map((question) => (
                  <li key={question} className="dashboard-row">{question}</li>
                ))}
              </ul>
              <Button asChild variant="outline"><Link to="/auth">登录后提问 <ArrowRight aria-hidden /></Link></Button>
            </DashboardPanel>
            <DashboardPanel title="课程与学业" accent="academic" action={<DashboardLink to="/auth">登录查看</DashboardLink>}>
              <ul className="dashboard-list">
                <li className="dashboard-row">同步课表与课程资料</li>
                <li className="dashboard-row">核对学分与推演加权</li>
              </ul>
            </DashboardPanel>
          </div>
        </div>

        <details className="border-t border-line py-3 text-sm text-ink-2">
          <DisclosureSummary>数据与隐私</DisclosureSummary>
          <p className="mt-2">赛事和学业规则附官方来源。课程来自冰岩，成绩由本人录入。AI 仅使用你授权的数据。</p>
        </details>
      </main>
    </SiteCanvas>
  );
}
