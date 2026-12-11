import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Bell, BookOpen, CalendarCheck, GraduationCap, House, LogOut, MessageSquare, Trophy, User, Users } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { AgentChatProvider } from '@/app/agent-chat';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
import { ChatPanel } from '@/components/ChatPanel';
import { SiteCanvas } from '@/components/SiteCanvas';
import { SiteHeader } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const NAV = [
  { to: '/app/home', label: '首页', icon: House },
  { to: '/app/competitions', label: '比赛', icon: Trophy },
  { to: '/app/plan', label: '备战计划', icon: CalendarCheck },
  { to: '/app/courses', label: '课程', icon: BookOpen },
  { to: '/app/academic', label: '学业', icon: GraduationCap },
  { to: '/app/teams', label: '组队', icon: Users },
];

export interface WorkspaceOutlet {
  openChat: (trigger: HTMLButtonElement) => void;
}

function TopNav({ openChat }: WorkspaceOutlet) {
  const { account, logout, roles } = useApp();
  const navigate = useNavigate();

  return (
    <SiteHeader>
      <nav aria-label="工作区" className="hidden min-w-0 items-center gap-1 lg:flex">
        {NAV.map(({ to, label }) => (
          <NavLink key={to} to={to} className="site-nav-link px-3 xl:px-4">
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <Button type="button" variant="ghost" size="icon" aria-label="打开星伴" aria-haspopup="dialog"
          onClick={(event) => openChat(event.currentTarget)}><MessageSquare /></Button>
        <Button asChild variant="ghost" size="icon" aria-label="通知"><NavLink to="/app/notifications"><Bell /></NavLink></Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label="账号菜单" className="max-sm:w-10 max-sm:px-0">
              <User className="size-3.5" />
              <span className="hidden max-w-28 truncate sm:inline">{account?.nickname}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="wrap-anywhere">{account?.nickname}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => navigate('/app/account')}>个人设置</DropdownMenuItem>
            {roles.includes('operator') || roles.includes('admin') ?
              <DropdownMenuItem onSelect={() => navigate('/app/admin')}>运营后台</DropdownMenuItem> : null}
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
    </SiteHeader>
  );
}

function MobileNav() {
  return (
    <nav
      className="site-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-card lg:hidden"
      aria-label="工作区导航"
    >
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className="site-nav-link min-h-14 flex-col gap-0.5 px-0.5 text-xs">
          <Icon aria-hidden="true" className="size-4" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

export function AppShell() {
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const params = new URLSearchParams(location.search);
  const opener = useRef<HTMLButtonElement>(null);
  const chatOpen = params.get('chat') === '1';

  function setChatOpen(open: boolean) {
    const next = new URLSearchParams(location.search);
    if (open) next.set('chat', '1');
    else next.delete('chat');
    navigate({ pathname: location.pathname, search: next.toString(), hash: location.hash }, { replace: true, preventScrollReset: true });
  }

  function openChat(trigger: HTMLButtonElement) {
    opener.current = trigger;
    setChatOpen(true);
  }

  // 长页跳短页时浏览器保留旧 scrollY，标题会落在视口外；hash 跳转由目标页自己滚。
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [location.pathname, location.hash]);

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <AgentChatProvider>
        <SiteCanvas>
          <TopNav openChat={openChat} />
          <main className="site-width site-main workspace-main">
            <motion.div
              key={location.pathname}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <Outlet context={{ openChat } satisfies WorkspaceOutlet} />
            </motion.div>
          </main>
          <MobileNav />
          <Dialog open={chatOpen} onOpenChange={setChatOpen}>
            <DialogContent showCloseButton={false} aria-describedby={undefined} className="chat-dialog"
              onCloseAutoFocus={(event) => {
                if (!opener.current?.isConnected) return;
                event.preventDefault();
                opener.current.focus({ preventScroll: true });
              }}>
              <DialogTitle className="sr-only">星伴对话</DialogTitle>
              <ChatPanel modal />
            </DialogContent>
          </Dialog>
        </SiteCanvas>
      </AgentChatProvider>
    </CandidatesProvider>
  );
}
