import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from 'cn';
import { Bell, BookOpen, GraduationCap, House, LogOut, MessageSquare, Settings, SlidersHorizontal, Trophy, User } from 'lucide-react';
import { Link, NavLink, Navigate, Outlet, useLocation, useMatch, useNavigate } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';
import { AgentChatProvider } from '@/app/agent-chat';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { WorkspaceNavigation, useDestination } from '@/app/workspace-navigation';
import { RouteErrorFallback } from '@/components/AppError';
import { SiteCanvas } from '@/components/SiteCanvas';
import { SiteHeader } from '@/components/SiteHeader';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const NAV = [
  { to: '/app/home', label: '首页', icon: House, color: 'var(--home)' },
  { to: '/app/courses', label: '课程', icon: BookOpen, color: 'var(--course)' },
  // 推免认定路由在 /app/recommendation，也算学业这一栏
  { to: '/app/academic', label: '学业', icon: GraduationCap, color: 'var(--academic)', group: 'academic', match: ['/app/academic', '/app/recommendation'] },
  // 比赛默认进「我参加的比赛」，但赛事和组队也算在比赛这一栏里高亮
  { to: '/app/competitions/joined', label: '比赛', icon: Trophy, color: 'var(--competition)', group: 'competitions', match: ['/app/competitions', '/app/teams', '/app/plan'] },
];

function navActive(pathname: string, item: (typeof NAV)[number]) {
  const prefixes = item.match ?? [item.to];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export interface WorkspaceOutlet {
  openChat: () => void;
}

function TopNav({ openChat }: WorkspaceOutlet) {
  const destination = useDestination();
  const { pathname } = useLocation();

  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const activeIndex = NAV.findIndex((item) => navActive(pathname, item));
  const [indicator, setIndicator] = useState<{ left: number; width: number; color: string } | null>(null);

  const measure = useCallback(() => {
    const nav = navRef.current;
    const link = activeIndex >= 0 ? linkRefs.current[activeIndex] : null;
    if (!nav || !link) {
      setIndicator(null);
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    setIndicator({ left: box.left - navBox.left, width: box.width, color: NAV[activeIndex].color });
  }, [activeIndex]);

  useLayoutEffect(() => { measure(); }, [measure, pathname]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return (
    <SiteHeader className="workspace-header">
      <nav ref={navRef} aria-label="工作区" className="relative hidden min-w-0 items-center gap-1 lg:flex">
        {indicator ? <span aria-hidden className="site-nav-indicator"
          style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width, backgroundColor: indicator.color }} /> : null}
        {NAV.map((item, index) => (
          <Link key={item.to} to={destination(item.to, item.group)} state={{ restoreView: true }} aria-current={navActive(pathname, item) ? 'page' : undefined}
            ref={(node) => { linkRefs.current[index] = node; }}
            className="site-nav-link px-3 xl:px-4" style={{ '--nav-accent': item.color } as CSSProperties}>
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center lg:gap-2">
        <Button type="button" variant="ghost" size="icon-lg" aria-label="打开星伴"
          onClick={() => openChat()}><MessageSquare /></Button>
        <Button asChild variant="ghost" size="icon-lg" aria-label="通知">
          <NavLink to="/app/notifications"><Bell /></NavLink></Button>
        <Button asChild variant="ghost" size="icon-lg" className="min-h-11 min-w-11">
          <Link to="/app/account" state={{ fromWorkspace: true }} aria-label="个人设置"><User /></Link>
        </Button>
      </div>
    </SiteHeader>
  );
}

function WorkspaceSidebar({ openChat }: WorkspaceOutlet) {
  const destination = useDestination();
  const { account, logout, roles } = useApp();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return <aside className="workspace-sidebar" aria-label="工作区侧栏">
    <Link to="/app/home" aria-label="Hustorbit 工作台" className="workspace-sidebar-logo control-focus">
      <Logo className="workspace-sidebar-brand" />
    </Link>
    <nav aria-label="工作区" className="workspace-sidebar-nav">
      {NAV.map((item) => {
        const Icon = item.icon;
        return <Link key={item.to} to={destination(item.to, item.group)} state={{ restoreView: true }}
          aria-current={navActive(pathname, item) ? 'page' : undefined}
          aria-label={item.label} title={item.label}
          style={{ '--nav-accent': item.color } as CSSProperties}
          className="workspace-sidebar-link">
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          <span className="workspace-sidebar-label min-w-0 truncate">{item.label}</span>
        </Link>;
      })}
    </nav>
    <div className="workspace-sidebar-footer">
      <button type="button" className="workspace-sidebar-action" aria-label="打开星伴" title="星伴" onClick={() => openChat()}>
        <MessageSquare aria-hidden="true" className="size-5 shrink-0" />
        <span className="workspace-sidebar-label min-w-0 truncate">星伴</span>
      </button>
      <NavLink to="/app/notifications" className="workspace-sidebar-action" aria-label="通知" title="通知">
        <Bell aria-hidden="true" className="size-5 shrink-0" />
        <span className="workspace-sidebar-label min-w-0 truncate">通知</span>
      </NavLink>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="workspace-sidebar-action" aria-label="账号菜单" title={account?.nickname ?? '账号菜单'}>
            <User aria-hidden="true" className="size-5 shrink-0" />
            <span className="workspace-sidebar-label min-w-0 truncate">{account?.nickname}</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuLabel className="wrap-anywhere">{account?.nickname}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/app/account')}><Settings className="size-3.5" />个人设置</DropdownMenuItem>
          {roles.includes('operator') || roles.includes('admin') ?
            <DropdownMenuItem onSelect={() => navigate('/app/admin')}><SlidersHorizontal className="size-3.5" />管理后台</DropdownMenuItem> : null}
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => {
              logout();
              navigate('/');
            }}
          >
            <LogOut className="size-3.5" />
            退出登录
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  </aside>;
}

function MobileNav() {
  const destination = useDestination();
  const { pathname } = useLocation();
  const activeIndex = NAV.findIndex((item) => navActive(pathname, item));
  return (
    <nav
      className="site-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-flow-col auto-cols-fr border-t border-line bg-card lg:hidden"
      aria-label="工作区导航"
    >
      {activeIndex >= 0 ? <span aria-hidden="true" className="mobile-nav-indicator" style={{
        width: `${100 / NAV.length}%`,
        transform: `translateX(${activeIndex * 100}%)`,
        color: NAV[activeIndex].color,
      }} /> : null}
      {NAV.map((item, index) => {
        const Icon = item.icon;
        return <Link key={item.to} to={destination(item.to, item.group)} state={{ restoreView: true }} aria-current={activeIndex === index ? 'page' : undefined}
          style={{ '--nav-accent': item.color } as CSSProperties}
          className="mobile-nav-link text-xs">
          <Icon aria-hidden="true" />
          <span>{item.label}</span>
        </Link>;
      })}
    </nav>
  );
}

export function AppShell() {
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();
  const chatFullWidth = location.pathname.startsWith('/app/chat');
  const accountPath = '/app/account';
  const inSettings = useMatch('/app/account/:section?') !== null;
  function openChat() {
    navigate('/app/chat');
  }

  // 星伴页固定在视口内，禁止整页滚动；离开时还原。
  useEffect(() => {
    const root = document.documentElement;
    if (!chatFullWidth) return;
    root.classList.add('chat-locked');
    return () => root.classList.remove('chat-locked');
  }, [chatFullWidth]);


  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <AgentChatProvider>
        <WorkspaceNavigation>
          <SiteCanvas className={cn(chatFullWidth && 'workspace-canvas-chat', inSettings && 'settings-canvas')}>
            {chatFullWidth ? null : <WorkspaceSidebar openChat={openChat} />}
            {!chatFullWidth && !inSettings ? <TopNav openChat={openChat} /> : null}
            <main className={cn('site-main workspace-main', chatFullWidth ? 'chat-bleed' : 'site-width')}>
              <ErrorBoundary FallbackComponent={RouteErrorFallback} resetKeys={[location.pathname]}>
                <Suspense fallback={null}>
                  <div className="workspace-view" key={inSettings ? accountPath : location.pathname}>
                    <Outlet context={{ openChat } satisfies WorkspaceOutlet} />
                  </div>
                </Suspense>
              </ErrorBoundary>
            </main>
            {!inSettings && <MobileNav />}
          </SiteCanvas>
        </WorkspaceNavigation>
      </AgentChatProvider>
    </CandidatesProvider>
  );
}
