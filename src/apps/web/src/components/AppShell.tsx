import { useEffect, useState } from 'react';
import { motion, LayoutGroup, useReducedMotion } from 'framer-motion';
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
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center gap-6 px-4 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <LayoutGroup>
          <nav aria-label="工作区" className="hidden items-center gap-0.5 lg:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className="relative px-2 py-1.5 text-[14px] leading-[20px] xl:px-3">
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 bg-ink"
                        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    <span className={cn('relative', isActive ? 'text-paper' : 'text-ink-2 hover:text-ink')}>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </LayoutGroup>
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
