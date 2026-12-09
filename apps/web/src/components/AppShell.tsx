import { useState } from 'react';
import { motion, LayoutGroup, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { FlaskConical, LogOut, MessageSquare, User } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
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
  { to: '/app/competitions', label: '比赛', color: 'var(--competition)' },
  { to: '/app/plan', label: '备战计划', color: 'var(--warning)' },
  { to: '/app/courses', label: '课程', color: 'var(--course)' },
  { to: '/app/academic', label: '学业', color: 'var(--academic)' },
  { to: '/app/teams', label: '组队', color: 'var(--team)' },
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
        <Button variant="outline" size="sm" aria-label="演示状态">
          <FlaskConical className="size-3.5" />
          <span className="hidden sm:inline">演示状态</span>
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

function TopNav({ onChat }: { onChat: () => void }) {
  const { account, logout } = useApp();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-[1480px] items-center gap-6 px-4 lg:px-6">
        <NavLink to="/">
          <Logo />
        </NavLink>
        <LayoutGroup>
          <nav className="hidden items-center gap-0.5 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className="relative px-3 py-1.5 text-[14px] leading-[20px]">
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
          <Button variant="ghost" size="icon" className="xl:hidden" aria-label="打开对话" onClick={onChat}>
            <MessageSquare />
          </Button>
          <QaPanel />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <User className="size-3.5" />
                <span className="hidden sm:inline">{account?.nickname}</span>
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

function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-paper md:hidden" aria-label="工作区导航">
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
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const reduce = useReducedMotion();
  const [chatOpen, setChatOpen] = useState(false);

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
    <div className="min-h-screen bg-paper">
      <div className="border-b border-line bg-paper-2 px-4 py-2 text-center">
        <p className="meta-zh">预览数据：竞赛、培养方案、课表和成绩均为示例</p>
      </div>
      <TopNav onChat={() => setChatOpen(true)} />
      <ProfileBand />
      <div className="mx-auto flex w-full max-w-[1480px] items-start gap-6 px-4 py-8 pb-24 md:pb-8 lg:px-6">
        <main className="min-w-0 flex-1 space-y-8">
          <motion.div
            key={location.pathname}
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
        <aside className="sticky top-20 hidden w-[360px] shrink-0 xl:block">
          <ChatPanel />
        </aside>
      </div>
      <Sheet open={chatOpen} onOpenChange={setChatOpen}>
        <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-[380px]">
          <SheetTitle className="sr-only">对话</SheetTitle>
          <SheetDescription className="sr-only">向 Hustorbit 助手提问</SheetDescription>
          <ChatPanel onOpenSettings={() => setChatOpen(false)} />
        </SheetContent>
      </Sheet>
      <MobileNav />
    </div>
    </CandidatesProvider>
  );
}
