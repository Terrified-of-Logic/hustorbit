import { useState } from 'react';
import { motion, LayoutGroup } from 'framer-motion';
import { cn } from 'cn';
import { FlaskConical, LogOut, MessageSquare, User } from 'lucide-react';
import { NavLink, Navigate, Outlet, useNavigate } from 'react-router';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useBingyan, useProfile, useQa } from '@/app/store';
import type { BingyanStatus } from '@/app/store';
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
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';

const NAV = [
  { to: '/app/competitions', label: '比赛' },
  { to: '/app/plan', label: '备战计划' },
  { to: '/app/courses', label: '课程' },
  { to: '/app/academic', label: '学业' },
  { to: '/app/teams', label: '组队' },
];

const STATUS_OPTIONS: { value: BingyanStatus; label: string }[] = [
  { value: 'disconnected', label: '未连接' },
  { value: 'connected', label: '已连接' },
  { value: 'expired', label: 'Key 已失效' },
  { value: 'rate_limited', label: '请求受限' },
];

/** 状态模拟：概念版没有后端，用这里切到文档第 8 节的错误态。 */
function QaPanel() {
  const { offline, setOffline, partialData, setPartialData } = useQa();
  const { status, keyMasked, simulate } = useBingyan();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline" size="sm">
          <FlaskConical className="size-3.5" />
          演示状态
        </Button>
      </SheetTrigger>
      <SheetContent side="right">
        <SheetHeader>
          <SheetTitle>演示状态</SheetTitle>
          <SheetDescription>切换数据源状态，查看不同情况下的页面表现</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-4">
          <div className="space-y-2">
            <Label>冰岩连接</Label>
            <div className="grid grid-cols-2 gap-2">
              {STATUS_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  size="sm"
                  variant={status === option.value ? 'default' : 'outline'}
                  onClick={() => simulate(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              当前：{STATUS_OPTIONS.find((option) => option.value === status)?.label}
              {keyMasked ? ` · ${keyMasked}` : ''}
            </p>
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="qa-offline">断网</Label>
            <Switch id="qa-offline" checked={offline} onCheckedChange={setOffline} />
          </div>
          <div className="flex items-center justify-between gap-4">
            <Label htmlFor="qa-partial">竞赛数据未收录完整</Label>
            <Switch id="qa-partial" checked={partialData} onCheckedChange={setPartialData} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TopNav() {
  const { account, logout } = useApp();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b-2 border-ink bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center gap-6 px-4 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <LayoutGroup>
          <nav className="flex items-center gap-0.5">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className="relative px-3 py-1.5 text-sm">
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
          <QaPanel />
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
      <div className="bg-ink px-4 py-2 text-center">
        <p className="kicker text-paper">演示数据：竞赛、培养方案、课表和成绩均为示例</p>
      </div>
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
