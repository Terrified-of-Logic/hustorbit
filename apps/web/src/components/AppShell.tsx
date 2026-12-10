import { motion, LayoutGroup, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { LogOut, User } from 'lucide-react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { CandidatesProvider } from '@/app/ai-candidates';
import { useApp, useProfile } from '@/app/store';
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


const NAV = [
  { to: '/app/home', label: '首页', color: 'var(--ink)' },
  { to: '/app/competitions', label: '比赛', color: 'var(--competition)' },
  { to: '/app/plan', label: '备战计划', color: 'var(--warning)' },
  { to: '/app/courses', label: '课程', color: 'var(--course)' },
  { to: '/app/academic', label: '学业', color: 'var(--academic)' },
  { to: '/app/teams', label: '组队', color: 'var(--team)' },
];

function TopNav() {
  const { account, logout } = useApp();
  const reduce = useReducedMotion();
  const navigate = useNavigate();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-6 px-4 lg:px-8">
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
  const { account } = useApp();
  const { profile } = useProfile();
  const location = useLocation();
  const reduce = useReducedMotion();

  if (!account) return <Navigate to="/auth" replace />;
  if (!profile) return <Navigate to="/onboarding" replace />;

  return (
    <CandidatesProvider key={account.id}>
      <div className="app-canvas min-h-screen">
        <TopNav />
        <ProfileBand />
        <div className="mx-auto flex w-full max-w-[1280px] items-start gap-6 px-4 py-10 pb-24 lg:px-8 lg:pb-10">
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
        </div>
        <MobileNav />
      </div>
    </CandidatesProvider>
  );
}
