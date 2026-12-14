import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router';
import { KandinskyArt } from '@/components/KandinskyArt';
import { Logo } from '@/components/Logo';

/** 登录左侧的品牌面板：亮纸 + 康定斯基构成，小屏隐藏。logoTo 给了就让 Logo 可以点回首页。 */
export function BrandPanel({
  logoTo,
  magnetic = false,
  kicker = 'HUSTORBIT / YOUR ORBIT',
  heading,
}: {
  logoTo?: string;
  magnetic?: boolean;
  kicker?: string;
  heading?: ReactNode;
}) {
  return (
    <div className="canvas-grain relative hidden overflow-hidden border-r border-line bg-paper p-12 lg:flex lg:flex-col lg:justify-between">
      <KandinskyArt className="pointer-events-none absolute -right-28 -bottom-28 w-[620px] opacity-80" magnetic={magnetic} />
      <div className="fade-rise relative z-10" style={{ '--fade-delay': '40ms' } as CSSProperties}>
        {logoTo ? (
          <Link to={logoTo} aria-label="回到首页" className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink">
            <Logo />
          </Link>
        ) : (
          <Logo />
        )}
      </div>
      <div className="fade-rise relative z-10 max-w-md space-y-4" style={{ '--fade-delay': '100ms', '--fade-duration': '200ms' } as CSSProperties}>
        <div className="brand-kicker kicker text-brand-deep">{kicker}</div>
        <h2 className="h2">
          {heading ?? (
            <>
              比赛、课程和学业
              <br />
              放在一起看
            </>
          )}
        </h2>
      </div>
      {/* 占位：原来这里有一行脚注，删字后保留高度，避免整块内容被 justify-between 推到底部 */}
      <div aria-hidden className="meta-zh relative z-10">&nbsp;</div>
    </div>
  );
}
