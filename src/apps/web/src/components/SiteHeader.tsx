import { BookOpen, GraduationCap, Home, Trophy, Users } from 'lucide-react';
import { NavLink } from 'react-router';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';

const links = [
  { to: '/', label: '首页', icon: Home },
  { to: '/competitions', label: '比赛', icon: Trophy },
  { to: '/app/courses', label: '课程', icon: BookOpen },
  { to: '/app/academic', label: '学业', icon: GraduationCap },
  { to: '/app/teams', label: '组队', icon: Users },
];

export function PublicHeader({ inverse = false }: { inverse?: boolean }) {
  return <header className="site-header"><a className="skip-link" href="#main-content">跳到主要内容</a><div className="site-header-inner">
    <NavLink to="/" className="site-brand" aria-label="Hustorbit 首页"><Logo inverse={inverse} /></NavLink>
    <nav className="site-navigation" aria-label="主导航">
      {links.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === '/'} className="site-nav-link"><Icon aria-hidden="true" size={15} /><span>{label}</span></NavLink>)}
    </nav>
    <div className="site-header-actions">
      <Button asChild variant="secondary" size="sm"><NavLink to="/auth">登录</NavLink></Button>
      <Button asChild size="sm"><NavLink to="/auth?mode=register">注册</NavLink></Button>
    </div>
  </div></header>;
}

export function SiteFooter() {
  return <footer className="site-footer"><p>Hustorbit · 华科本科生学业规划</p><p>比赛、课程、学业共用一份画像</p><p className="mt-2 text-xs">演示版 · 页面数据为演示样本，认定口径以官方文件为准</p></footer>;
}
