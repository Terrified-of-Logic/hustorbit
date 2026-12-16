import { useState } from 'react';
import { ArrowLeft, BookOpen, ClipboardList, FileClock, Inbox, LayoutDashboard, LogOut, Menu, RefreshCw, Trophy, UsersRound } from 'lucide-react';
import { Link, useSearchParams } from 'react-router';
import { invalidateResources } from '@/app/query';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { PageTitle } from '@/components/common';
import { SiteCanvas } from '@/components/SiteCanvas';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { dateTime } from '@/lib/format';
import { Audit, Leads } from '@/modules/admin/Activity';
import { Catalog } from '@/modules/admin/Catalog';
import { Overview } from '@/modules/admin/Overview';
import { Users } from '@/modules/admin/Users';
import { ResourceState, sections, type Section, type Schema } from '@/modules/admin/shared';
import '@/modules/admin/admin.css';

const groups = [
  ['管理后台', ['overview', 'users']],
  ['内容管理', ['competitions', 'curricula', 'policies', 'leads']],
  ['系统', ['audit']],
] as const;
const icons = { overview: LayoutDashboard, users: UsersRound, competitions: Trophy, curricula: BookOpen, policies: ClipboardList, leads: Inbox, audit: FileClock };

const accents = {
  overview: 'brand', users: 'academic', competitions: 'competition', curricula: 'course',
  policies: 'academic', leads: 'notice', audit: 'brand',
} as const;

export function AdminPage() {
  const { roles } = useApp();
  if (!roles.includes('admin') && !roles.includes('operator')) return <main className="mx-auto max-w-md space-y-4 px-6 py-24">
    <h1 className="text-2xl font-semibold">管理后台</h1><p role="alert">当前账号没有运营或管理员权限。</p>
    <Button asChild><Link to="/app/home">返回工作区</Link></Button>
  </main>;
  return <Console isAdmin={roles.includes('admin')} />;
}

function Console({ isAdmin }: { isAdmin: boolean }) {
  const { api, account, logout } = useApp();
  const [params] = useSearchParams();
  const requested = params.get('tab') ?? 'overview';
  const tab = Object.hasOwn(sections, requested) && (requested !== 'users' || isAdmin) ? requested as Section : 'overview';
  const TitleIcon = icons[tab];
  const [open, setOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const overview = useResource<Schema['AdminOverview']>(api, '/admin/overview', account?.id);
  const pending = overview.data?.pending;
  const status = params.get('status') ?? '';
  const navigation = <div className="admin-rail">
    <Link to="/app/admin" onClick={() => setOpen(false)} aria-label="Hustorbit 管理后台"><Logo /></Link>
    <nav aria-label="后台导航">{groups.map(([title, items]) => <div key={title}>
      <p>{title}</p>
      {items.map(key => {
        if (!isAdmin && key === 'users') return null;
        const Icon = icons[key];
        const count = pending && (key === 'competitions' || key === 'curricula' || key === 'policies' || key === 'leads') ? pending[key] : 0;
        return <Link key={key} className="workspace-sidebar-link" data-accent={accents[key]} to={key === 'overview' ? '/app/admin' : `?tab=${key}`} aria-current={key === tab ? 'page' : undefined} onClick={() => setOpen(false)}>
          <Icon size={18} />{sections[key]}{count > 0 && <span>{count}</span>}
        </Link>;
      })}
    </div>)}</nav>
    <div className="admin-rail-bottom">
      <Link className="workspace-sidebar-link" to="/app/home"><ArrowLeft size={17} />返回工作区</Link>
      <div className="admin-identity">
        <span aria-hidden>{Array.from(account?.nickname ?? '')[0]}</span>
        <div className="min-w-0"><div className="truncate">{account?.nickname}</div><small>{isAdmin ? '管理员' : '运营人员'}</small></div>
        <button type="button" title="退出登录" aria-label="退出登录" onClick={logout}><LogOut size={18} /></button>
      </div>
    </div>
  </div>;
  return <SiteCanvas className="admin-shell">
    <aside className="hidden lg:block">{navigation}</aside>
    <main className="admin-content">
      <header className="admin-heading">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild><Button variant="outline" size="icon" className="lg:hidden" aria-label="打开后台导航"><Menu /></Button></SheetTrigger>
          <SheetContent side="left" className="admin-drawer" aria-describedby={undefined}>
            <SheetTitle className="sr-only">管理后台</SheetTitle>{navigation}
          </SheetContent>
        </Sheet>
        <PageTitle icon={<TitleIcon />} accent={accents[tab]}>{sections[tab]}</PageTitle>
        {tab === 'overview' && overview.data && <span className="hidden sm:inline">更新于 {dateTime(overview.data.asOf)}</span>}
        <Button variant="outline" disabled={refreshing} onClick={async () => {
          setRefreshing(true);
          try { await invalidateResources('/admin'); } finally { setRefreshing(false); }
        }}><RefreshCw className={refreshing ? 'animate-spin' : ''} />刷新</Button>
      </header>
      {tab === 'overview' ? (overview.data && !overview.error ? <Overview data={overview.data} /> : <ResourceState resource={overview} />)
        : tab === 'users' ? <Users />
        : tab === 'audit' ? <Audit isAdmin={isAdmin} />
        : tab === 'leads' ? <Leads key={status} initialStatus={status} />
        : <Catalog key={`${tab}:${status}`} kind={tab} initialStatus={status} />}
    </main>
  </SiteCanvas>;
}
