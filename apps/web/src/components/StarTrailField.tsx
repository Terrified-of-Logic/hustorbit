import { useReducedMotion } from 'framer-motion';
import { cn } from 'cn';

export type TrailLayout = 'hero' | 'band' | 'square';

export interface TrailArc {
  label: string;
  color: string;
  radius: number;
  start: number;
  sweep: number;
}

const LAYOUTS: Record<TrailLayout, { viewBox: string; rMin: number; rMax: number; rings: number }> = {
  hero: { viewBox: '-960 -420 1920 840', rMin: 40, rMax: 920, rings: 96 },
  band: { viewBox: '-1600 -110 3200 220', rMin: 24, rMax: 1700, rings: 110 },
  square: { viewBox: '-420 -420 840 840', rMin: 40, rMax: 400, rings: 60 },
};

const NIGHT_COLORS = ['#ffffff', '#a0daf7', '#00a1ff', '#ffffff', '#00f6ff', '#a0daf7', '#ffffff', '#ffd1d4'];
const PAPER_COLORS = ['#121212', '#007cff', '#a0daf7', '#121212', '#8d9390'];

const ARC_RADII: Record<TrailLayout, [number, number, number]> = {
  hero: [132, 192, 252],
  band: [40, 68, 96],
  square: [132, 192, 252],
};

const ARC_STARTS = [196, 318, 78];
const ARC_SWEEPS = [150, 132, 168];
const ARC_LABELS = ['比赛', '课程', '学业'];
const NIGHT_ARC_COLORS = ['#00a1ff', '#32ff7d', '#a78bfa'];
const PAPER_ARC_COLORS = ['#007cff', '#0e9a44', '#8b5cf6'];

/** 三条亮弧就是画像：比赛、课程、学业共用一份画像，绕同一个极点。 */
export function profileArcs(variant: 'night' | 'paper' = 'night', layout: TrailLayout = 'hero'): TrailArc[] {
  const colors = variant === 'night' ? NIGHT_ARC_COLORS : PAPER_ARC_COLORS;
  return ARC_LABELS.map((label, index) => ({
    label,
    color: colors[index],
    radius: ARC_RADII[layout][index],
    start: ARC_STARTS[index],
    sweep: ARC_SWEEPS[index],
  }));
}

/**
 * 星轨：绕极点的同心圆弧。半径按黄金比序列散开，长短、粗细、明暗各不相同，
 * 所以看起来是长时间曝光的星轨，不是等距的靶环。
 * 位置和长度都是算出来的，不随机，不做粒子。
 * 整幅星轨绕极点慢转，prefers-reduced-motion 下停住；画像三弧不转。
 */
export function StarTrailField({
  variant = 'night',
  layout = 'hero',
  arcs = [],
  className,
  label,
}: {
  variant?: 'night' | 'paper';
  layout?: TrailLayout;
  arcs?: TrailArc[];
  className?: string;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const config = LAYOUTS[layout];
  const colors = variant === 'night' ? NIGHT_COLORS : PAPER_COLORS;
  const night = variant === 'night';

  const trails = Array.from({ length: config.rings }, (_, index) => {
    const spread = (index * 0.61803398875) % 1;
    return {
      radius: config.rMin + spread * spread * (config.rMax - config.rMin),
      start: (index * 137.508) % 360,
      sweep: 28 + ((index * 53) % 132),
      width: 0.5 + (((index * 7) % 10) / 10) * 1.3,
      opacity: (night ? 0.16 : 0.1) + (((index * 11) % 10) / 10) * (night ? 0.7 : 0.32),
      color: colors[index % colors.length],
    };
  });

  const stars = Array.from({ length: 30 }, (_, index) => {
    const angle = index * 2.399963;
    const radius = 24 + ((index * 37) % 380);
    return {
      x: Math.cos(angle) * radius,
      y: Math.sin(angle) * radius,
      r: 0.7 + ((index * 13) % 10) / 10,
      opacity: 0.3 + ((index * 7) % 10) / 24,
    };
  });

  const ink = night ? '#ffffff' : '#121212';

  return (
    <svg
      viewBox={config.viewBox}
      preserveAspectRatio="xMidYMid slice"
      className={cn('pointer-events-none select-none', className)}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g>
        {!reduce ? <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="300s" repeatCount="indefinite" /> : null}
        {trails.map((trail, index) => {
          const circumference = 2 * Math.PI * trail.radius;
          const dash = (trail.sweep / 360) * circumference;
          return (
            <g key={index} transform={`rotate(${trail.start})`}>
              <circle
                r={trail.radius}
                fill="none"
                stroke={trail.color}
                strokeOpacity={trail.opacity}
                strokeWidth={trail.width}
                strokeDasharray={`${dash} ${circumference - dash}`}
              />
            </g>
          );
        })}
        {stars.map((star, index) => (
          <circle key={index} cx={star.x} cy={star.y} r={star.r} fill={ink} opacity={star.opacity} />
        ))}
      </g>

      <circle r={2.5} fill={ink} />

      {arcs.map((arc) => {
        const circumference = 2 * Math.PI * arc.radius;
        const dash = (arc.sweep / 360) * circumference;
        const head = ((arc.start + arc.sweep) * Math.PI) / 180;
        const hx = Math.cos(head) * arc.radius;
        const hy = Math.sin(head) * arc.radius;
        const tx = hx + Math.cos(head) * 16;
        const ty = hy + Math.sin(head) * 16;
        const anchor = Math.cos(head) > 0.2 ? 'start' : Math.cos(head) < -0.2 ? 'end' : 'middle';
        const labelWidth = arc.label.length * 20 + 12;
        const boxX = anchor === 'start' ? tx - 6 : anchor === 'end' ? tx - labelWidth + 6 : tx - labelWidth / 2;
        return (
          <g key={arc.label}>
            <g transform={`rotate(${arc.start})`}>
              <circle r={arc.radius} fill="none" stroke={arc.color} strokeWidth={3} strokeDasharray={`${dash} ${circumference - dash}`} />
            </g>
            <circle cx={hx} cy={hy} r={6} fill={arc.color} />
            <rect x={boxX} y={ty - 13} width={labelWidth} height={26} fill={night ? '#002f5b' : '#faf9f7'} opacity={0.84} />
            <text
              x={tx}
              y={ty}
              textAnchor={anchor}
              dominantBaseline="central"
              fill={arc.color}
              style={{ fontFamily: 'var(--font-mono)', fontSize: 18, fontWeight: 500, letterSpacing: '0.08em' }}
            >
              {arc.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
