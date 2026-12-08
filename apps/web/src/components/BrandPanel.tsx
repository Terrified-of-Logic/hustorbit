import { Logo } from '@/components/Logo';
import { StarTrailField, profileArcs } from '@/components/StarTrailField';

/** 登录和填三格左侧的品牌面板，小屏隐藏。 */
export function BrandPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-night p-12 text-white lg:flex lg:flex-col lg:justify-between">
      <StarTrailField variant="night" layout="square" arcs={profileArcs('night', 'square')} className="absolute inset-0 h-full w-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-night/80 via-night/35 to-transparent" />
      <div className="relative">
        <Logo inverse />
      </div>
      <div className="relative space-y-3">
        <div className="kicker text-night-ink-2">Hustorbit</div>
        <h2 className="text-4xl font-light leading-tight">填好画像，结论就出来</h2>
        <p className="max-w-md text-sm leading-relaxed text-white/85">比赛、课程、学业共用一份画像，每条结论都附来源</p>
      </div>
      <p className="kicker relative text-white/60">演示版</p>
    </div>
  );
}
