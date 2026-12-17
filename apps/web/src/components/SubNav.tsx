import { useContext, useLayoutEffect, useRef } from 'react';
import { Link, matchPath, useLocation } from 'react-router';
import { cn } from 'cn';
import { LastSubNav, useDestination } from '@/app/workspace-navigation';
import { prefersReducedMotion } from '@/app/use-reduced-motion';

type Item = { to: string; label: string; compactLabel?: string; end?: boolean; mobileOnly?: boolean };

const GROUPS: Record<'competitions' | 'academic' | 'courses', Item[]> = {
  competitions: [
    { to: '/app/competitions/joined', label: '我参加的比赛', compactLabel: '我的比赛' },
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
  const linkRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const barRef = useRef<HTMLSpanElement>(null);
  const last = useContext(LastSubNav);

  useLayoutEffect(() => {
    const bar = barRef.current;
    const link = linkRefs.current[activeIndex];
    if (!bar || !link) return;
    const previous = last?.current;
    if (last) last.current = { group, index: activeIndex };
    const measure = () => {
      bar.style.left = `${link.offsetLeft}px`;
      bar.style.width = `${link.offsetWidth}px`;
      bar.style.top = `${link.offsetTop}px`;
      bar.style.height = `${link.offsetHeight}px`;
    };
    measure();
    // Measure both tabs on the new page: counts, font sizes and widths may have changed.
    const from = previous?.group === group ? linkRefs.current[previous.index] : null;
    if (from && from !== link && from.offsetWidth && link.offsetWidth && !prefersReducedMotion()) {
      const dx = from.offsetLeft - link.offsetLeft;
      const dy = from.offsetTop - link.offsetTop;
      bar.animate?.([
        { transform: `translate(${dx}px, ${dy}px) scaleX(${from.offsetWidth / link.offsetWidth})` },
        { transform: 'none' },
      ], { duration: 250, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    }
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    for (const item of linkRefs.current) if (item) observer.observe(item);
    return () => observer.disconnect();
  }, [activeIndex, group, last]);

  return (
    <nav data-group={group} aria-label={group === 'academic' ? '学业' : group === 'courses' ? '课程' : '比赛'} className={cn('subnav', group === 'competitions' && 'competition-nav')}>
      {activeIndex >= 0 ? <span aria-hidden ref={barRef} className="subnav-indicator" /> : null}
      {items.map((item, index) => {
        const active = matchPath({ path: item.to, end: item.end ?? false }, current);
        return (
          <Link key={item.to} to={pathname === '/competitions' && active ? pathname : destination(item.to)} state={{ restoreView: true }}
            aria-current={active ? 'page' : undefined}
            ref={(node) => { linkRefs.current[index] = node; }}
            className={cn('subnav-item', active && 'subnav-item-active', item.mobileOnly && 'subnav-item-mobile-only')}>
            {item.compactLabel ? <>
              <span className={group === 'competitions' ? 'hidden md:inline' : 'hidden lg:inline'}>{item.label}</span>
              <span className={group === 'competitions' ? 'md:hidden' : 'lg:hidden'}>{item.compactLabel}{item.to === '/app/courses' && currentCount !== undefined ? ` ${currentCount}` : ''}</span>
            </> : item.label}
          </Link>
        );
      })}
    </nav>
  );
}
