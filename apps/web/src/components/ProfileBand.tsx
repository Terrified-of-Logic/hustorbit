import { Link } from 'react-router';
import { COLLEGES } from '@hustorbit/data';
import { useProfile } from '@/app/store';
import { StarTrailField, profileArcs } from '@/components/StarTrailField';

/** 三块的形状各不相同：比赛三角、课程方、学业圆。颜色和星轨里的三条亮弧一致。 */
const LEGEND = [
  { label: '比赛', color: '#00a1ff', shape: 'triangle' },
  { label: '课程', color: '#32ff7d', shape: 'square' },
  { label: '学业', color: '#a78bfa', shape: 'circle' },
] as const;

function Glyph({ shape, color }: { shape: 'triangle' | 'square' | 'circle'; color: string }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      {shape === 'triangle' ? <path d="M5 0.5 L9.5 9.5 L0.5 9.5 Z" fill={color} /> : null}
      {shape === 'square' ? <rect x="0.5" y="0.5" width="9" height="9" fill={color} /> : null}
      {shape === 'circle' ? <circle cx="5" cy="5" r="4.5" fill={color} /> : null}
    </svg>
  );
}

/** 工作区顶部的星轨带：一份画像，三条亮弧。正文留在浅底上，只有这一条是夜空。 */
export function ProfileBand() {
  const { profile } = useProfile();
  if (!profile) return null;
  const college = COLLEGES.find((item) => item.id === profile.college)?.name ?? profile.college;
  const interests = profile.interests.length ? profile.interests.join('、') : '未选兴趣';

  return (
    <section className="relative overflow-hidden bg-night text-white">
      <StarTrailField variant="night" layout="band" arcs={profileArcs('night', 'band')} className="absolute inset-0 h-full w-full" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-r from-night via-night/70 to-transparent" />
      <div className="relative mx-auto flex min-h-[176px] w-full max-w-[1480px] flex-wrap items-end justify-between gap-x-8 gap-y-3 px-4 py-6 lg:px-6">
        <div className="space-y-1.5">
          <div className="kicker text-night-ink-2">画像 · 比赛、课程、学业共用一份</div>
          <p className="text-xl font-light tracking-tight">
            {college} · {profile.grade} · {interests}
          </p>
        </div>
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {LEGEND.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              <Glyph shape={item.shape} color={item.color} />
              <span className="kicker text-white/85">{item.label}</span>
            </li>
          ))}
          <li>
            <Link to="/app/account" className="kicker text-night-ink-2 underline-offset-4 hover:underline">
              修改画像
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
