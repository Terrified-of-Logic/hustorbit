import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Bell, LogOut, MessageSquare, User } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { Logo } from '@/components/Logo';
import { ProfileBand } from '@/components/ProfileBand';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

const NAV = [
  { to: '/app/home', label: '首页', color: 'var(--ink)' },
  { to: '/app/competitions', label: '比赛', color: 'var(--competition)' },
  { to: '/app/plan', label: '备战计划', color: 'var(--warning)' },
  { to: '/app/courses', label: '课程', color: 'var(--course)' },
  { to: '/app/academic', label: '学业', color: 'var(--academic)' },
  { to: '/app/teams', label: '组队', color: 'var(--team)' },
];

function TopNav({ onChat }: { onChat: () => void }) {
  const { account, logout, roles } = useApp();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    const activeLink = nav?.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
    if (!nav || !activeLink) {
      setIndicator(null);
      return;
    }

    function measure(link: HTMLAnchorElement) {
      const { offsetLeft: left, offsetWidth: width } = link;
      setIndicator((previous) => previous?.left === left && previous.width === width ? previous : { left, width });
    }

    measure(activeLink);
    const observer = new ResizeObserver(() => measure(activeLink));
    observer.observe(nav);
    observer.observe(activeLink);
    return () => observer.disconnect();
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center gap-6 px-4 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <nav ref={navRef} aria-label="工作区" className="relative isolate hidden shrink-0 items-stretch gap-1 lg:flex">
          {indicator ? (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 bg-ink transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{ width: indicator.width, transform: `translateX(${indicator.left}px)` }}
            />
          ) : null}
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn(
                'relative z-10 px-3 py-2 text-base/6 font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring xl:px-4',
                isActive ? 'text-paper' : 'text-ink-2 hover:text-ink',
              )}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="打开对话" onClick={onChat}>
            <MessageSquare />
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="通知"><NavLink to="/app/notifications"><Bell /></NavLink></Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" aria-label="账号菜单">
                <User className="size-3.5" />
                <span className="hidden sm:inline">{account?.nickname}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel>{account?.nickname}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate('/app/account')}>个人设置</DropdownMenuItem>
              {roles.includes('operator') || roles.includes('admin') ?
                <DropdownMenuItem onSelect={() => navigate('/app/admin')}>运营后台</DropdownMenuItem> : null}
              <DropdownMenuItem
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
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-paper lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map((item) => (
        <NavLink key={item.to} to={item.to} className="flex min-h-14 flex-col items-center justify-center gap-1 py-2">
          {({ isActive }) => (
            <>
              <span
                aria-hidden
                className="size-1.5"
                style={{ backgroundColor: item.color, opacity: isActive ? 1 : 0.35 }}
              />
              <span className={cn('text-[12px] leading-[16px]', isActive ? 'font-medium text-ink' : 'text-ink-2')}>
                {item.label}
              </span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const { account, chatRevision } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const reduce = useReducedMotion();
  const [chatOpen, setChatOpen] = useState(false);

  // 长页跳短页时浏览器保留旧 scrollY，标题会落在视口外；hash 跳转由目标页自己滚。
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <div className="min-h-screen bg-paper">
        <TopNav onChat={() => setChatOpen(true)} />
        {/* 画像带 239px 高，只有首页需要；其余页面首屏留给主任务。 */}
        {location.pathname === '/app/home' ? <ProfileBand /> : null}
        <div className="mx-auto w-full max-w-[1480px] px-4 py-8 pb-24 lg:px-6 lg:pb-12">
          <main className="mx-auto w-full max-w-[1080px]">
            <motion.div
              key={location.pathname}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet />
            </motion.div>
          </main>
        </div>
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetContent side="right" className="w-full! max-w-[420px]! gap-0 p-0">
            <SheetTitle className="sr-only">对话</SheetTitle>
            <SheetDescription className="sr-only">向 Hustorbit 助手提问</SheetDescription>
            <ChatPanel key={chatRevision} onOpenSettings={() => setChatOpen(false)} />
          </SheetContent>
        </Sheet>
        <MobileNav />
      </div>
    </CandidatesProvider>
  );
}
