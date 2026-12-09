import { useState } from 'react';
import { motion, LayoutGroup } from 'framer-motion';
import { cn } from 'cn';
import { LogOut, MessageSquare, User } from 'lucide-react';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router';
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
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';

const NAV = [
  { to: '/app/home', label: '首页' },
  { to: '/app/competitions', label: '比赛' },
  { to: '/app/plan', label: '备战计划' },
  { to: '/app/courses', label: '课程' },
  { to: '/app/academic', label: '学业' },
  { to: '/app/teams', label: '组队' },
];

function TopNav() {
  const { account, logout } = useApp();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center gap-x-4 px-4 py-2 sm:min-h-14 lg:gap-x-6 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <LayoutGroup>
          <nav aria-label="工作区" className="order-3 flex w-full items-center gap-0.5 overflow-x-auto sm:order-none sm:w-auto">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className="relative shrink-0 px-2 py-1.5 text-sm lg:px-3">
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 bg-ink"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    ) : null}
                    <span className={cn('relative', isActive ? 'text-paper' : 'text-muted-foreground hover:text-ink')}>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </LayoutGroup>
        <div className="ml-auto flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <User className="size-3.5" />
                {account?.nickname}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuLabel>{account?.nickname}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => navigate('/app/account')}>账号设置</DropdownMenuItem>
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

export function AppShell() {
  const { account } = useApp();
  const { profile } = useProfile();
  const [chatOpen, setChatOpen] = useState(false);

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
    <div className="min-h-screen bg-paper">
      <TopNav />
      <ProfileBand />
      <div className="mx-auto flex w-full max-w-[1480px] items-start gap-6 px-4 py-8 lg:px-6">
        <main className="min-w-0 flex-1 space-y-8">
          <Outlet />
        </main>
        <aside className="sticky top-20 hidden w-[360px] shrink-0 xl:block">
          <ChatPanel />
        </aside>
      </div>
      <div className="fixed right-4 bottom-4 xl:hidden">
        <Sheet open={chatOpen} onOpenChange={setChatOpen}>
          <SheetTrigger asChild>
            <Button size="icon" className="size-11" aria-label="打开对话">
              <MessageSquare />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[380px]">
            <SheetTitle className="sr-only">对话</SheetTitle>
            <SheetDescription className="sr-only">向 Hustorbit 助手提问</SheetDescription>
            <ChatPanel onOpenSettings={() => setChatOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </div>
    </CandidatesProvider>
  );
}
