import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, matchPath, useLocation } from 'react-router';
import { cn } from 'cn';
import { useDestination } from '@/app/workspace-navigation';

type Item = { to: string; label: string; compactLabel?: string; end?: boolean; mobileOnly?: boolean };

const GROUPS: Record<'competitions' | 'academic' | 'courses', Item[]> = {
  competitions: [
    { to: '/app/competitions/joined', label: '我参加的比赛' },
    { to: '/app/competitions', label: '赛事', end: true },
    { to: '/app/teams', label: '组队' },
  ],
  academic: [
    { to: '/app/academic', label: '加权分析', end: true },
    { to: '/app/academic/curriculum', label: '培养方案' },
    { to: '/app/recommendation', label: '推免认定' },
  ],
  courses: [
    { to: '/app/courses', label: '在修课程', compactLabel: '在修', end: true },
    { to: '/app/courses/completed', label: '已修课程', compactLabel: '已修' },
    { to: '/app/courses/pending', label: '未修课程', compactLabel: '未修' },
    { to: '/app/courses/review', label: '复习规划', compactLabel: '复习计划', mobileOnly: true },
  ],
};

/** 比赛 / 学业的二级菜单：同一组页面共用，当前页高亮。 */
export function SubNav({ group, currentCount }: { group: keyof typeof GROUPS; currentCount?: number }) {
  const { pathname } = useLocation();
  const destination = useDestination();
  // 公开赛事与备战计划也属于对应的二级栏目。
  const current = pathname === '/competitions' ? '/app/competitions'
    : pathname === '/app/plan' ? '/app/competitions/joined' : pathname;
  const items = GROUPS[group];
  const activeIndex = items.findIndex((item) => matchPath({ path: item.to, end: item.end ?? false }, current));
  const navRef = useRef<HTMLElement>(null);
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [bar, setBar] = useState<{ left: number; top: number; width: number } | null>(null);

  // 高亮条按当前项实测位置摆放，切换栏目时滑过去，而不是只在原地淡入淡出。
  const measure = useCallback(() => {
    const nav = navRef.current;
    const link = activeIndex >= 0 ? linkRefs.current[activeIndex] : null;
    if (!nav || !link) {
      setBar(null);
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = link.getBoundingClientRect();
    setBar({
      left: box.left - navBox.left + nav.scrollLeft,
      top: box.bottom - navBox.top - 2 + nav.scrollTop,
      width: box.width,
    });
  }, [activeIndex]);

  useLayoutEffect(() => { measure(); }, [measure, pathname]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  return (
    <nav ref={navRef} aria-label={group === 'academic' ? '学业' : group === 'courses' ? '课程' : '比赛'} className="subnav">
      {bar ? <span aria-hidden className="subnav-indicator" style={{ transform: `translate(${bar.left}px, ${bar.top}px)`, width: bar.width }} /> : null}
      {items.map((item, index) => {
        const active = matchPath({ path: item.to, end: item.end ?? false }, current);
        return (
          <Link key={item.to} to={pathname === '/competitions' && active ? pathname : destination(item.to)} state={{ restoreView: true }}
            aria-current={active ? 'page' : undefined}
            ref={(node) => { linkRefs.current[index] = node; }}
            className={cn('subnav-item', active && 'subnav-item-active', item.mobileOnly && 'subnav-item-mobile-only')}>
            {item.compactLabel ? <>
              <span className="hidden lg:inline">{item.label}</span>
              <span className="lg:hidden">{item.compactLabel}{item.to === '/app/courses' && currentCount !== undefined ? ` ${currentCount}` : ''}</span>
            </> : item.label}
          </Link>
        );
      })}
    </nav>
  );
}
