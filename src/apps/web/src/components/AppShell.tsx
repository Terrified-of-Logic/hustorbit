import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { Bell, BookOpen, Flag, GraduationCap, Home, LogOut, MessageSquare, Trophy, User, Users } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { Logo } from '@/components/Logo';
import { SiteFooter } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';

const NAV = [
  { to: '/app/home', label: '首页', icon: Home },
  { to: '/app/competitions', label: '比赛', icon: Trophy },
  { to: '/app/plan', label: '备战计划', icon: Flag },
  { to: '/app/courses', label: '课程', icon: BookOpen },
  { to: '/app/academic', label: '学业', icon: GraduationCap },
  { to: '/app/teams', label: '组队', icon: Users },
];

function TopNav({ onChat }: { onChat: () => void }) {
  const { account, logout, roles } = useApp();
  const navigate = useNavigate();
  return (
    <header className="site-header orbit-topbar">
      <a className="skip-link" href="#main-content">跳到主要内容</a>
      <div className="site-header-inner">
        <NavLink to="/" className="site-brand" aria-label="Hustorbit 首页"><Logo /></NavLink>
        <div className="site-header-actions">
          <Button variant="ghost" size="icon" aria-label="打开对话" title="打开对话" onClick={onChat}>
            <MessageSquare />
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="通知" title="通知"><NavLink to="/app/notifications"><Bell /></NavLink></Button>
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

function OrbitSidebar({ onChat }: { onChat: () => void }) {
  return <aside className="orbit-sidebar">
    <NavLink to="/app/home" className="orbit-sidebar-logo" aria-label="Hustorbit 工作区"><Logo /></NavLink>
    <nav className="orbit-rail-nav" aria-label="工作区">
      {NAV.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} className="orbit-rail-link">
        <Icon size={21} aria-hidden="true" /><span>{label}</span>
      </NavLink>)}
    </nav>
    <div className="orbit-rail-bottom">
      <button type="button" className="orbit-rail-link" onClick={onChat}><MessageSquare size={21} aria-hidden="true" /><span>AI 助手</span></button>
      <NavLink to="/app/account" className="orbit-rail-link"><User size={21} aria-hidden="true" /><span>设置</span></NavLink>
    </div>
  </aside>;
}

function MobileNav() {
  return (
    <nav
      className="mobile-workspace-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map((item) => (
        <NavLink key={item.to} to={item.to} className="flex min-h-14 flex-col items-center justify-center gap-1 py-2">
          {({ isActive }) => (
            <>
              <item.icon aria-hidden="true" className="size-4" />
              <span className={cn('text-[12px] leading-[16px]', isActive ? 'font-medium text-brand-deep' : 'text-ink-2')}>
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
      <div className="orbit-workspace min-h-screen bg-paper">
        <OrbitSidebar onChat={() => setChatOpen(true)} />
        <div className="orbit-workspace-body">
        <TopNav onChat={() => setChatOpen(true)} />
        <main id="main-content" className="site-container workspace-main">
          <motion.div key={location.pathname} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}>
            <Outlet />
          </motion.div>
        </main>
        <SiteFooter />
        </div>
        <Dialog open={chatOpen} onOpenChange={setChatOpen}>
          <DialogContent className="orbit-chat-dialog">
            <DialogTitle className="sr-only">AI 助手</DialogTitle>
            <DialogDescription className="sr-only">向 Hustorbit 助手提问比赛、课程和学业规划问题</DialogDescription>
            <ChatPanel key={chatRevision} onOpenSettings={() => setChatOpen(false)} />
          </DialogContent>
        </Dialog>
        <MobileNav />
      </div>
    </CandidatesProvider>
  );
}
