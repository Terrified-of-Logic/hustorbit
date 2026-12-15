import { useEffect, useMemo, useRef } from 'react';
import { useReducedMotion } from '@/app/use-reduced-motion';

/** 参考画作取样色：只做颜色事件，不进 :root，不参与语义。坐标沿用 900×1052 的画布比例。 */
const ART = {
  pinkRed: '#C4553C',
  red: '#E0452F',
  amber: '#E8B23B',
  blue: '#2E7F94',
  brown: '#96683A',
  ochre: '#EBA62A',
  ghost: '#B5B84B',
  plumRed: '#9E4433',
  green: '#2B8C63',
  orange: '#955F26',
  tealLight: '#52A3AE',
};

/** 大黄圆圆心：所有轨道都以它为圆心。 */
const CENTER = { x: 567, y: 423 };
/** 额外加几圈更外围的轨道（半径按 900×1052 画布坐标）。 */
const EXTRA_RINGS = [
  { radius: 740, opacity: 0.085 },
  { radius: 810, opacity: 0.08 },
  { radius: 850, opacity: 0.075 },
  { radius: 950, opacity: 0.07 },
  { radius: 1050, opacity: 0.065 },
  { radius: 1120, opacity: 0.06 },
  { radius: 1250, opacity: 0.055 },
  { radius: 1480, opacity: 0.05 },
  { radius: 1550, opacity: 0.045 },
  { radius: 1800, opacity: 0.04 },
  { radius: 2100, opacity: 0.035 },
];

/** 启动缓入时长（秒）：从静止到正常速度。 */
const START_SECONDS = 4.5;
/** 角速度的正弦摆动：振幅、基准频率（落地页 hero 的 OMEGA_SWAY / OMEGA_SWAY_RATE）。 */
const OMEGA_SWAY = 0.34;
const OMEGA_SWAY_RATE = 0.33;
/** hover 减速：对齐落地页 hero，0.6s 过渡到 15% 速度。 */
const HOVER_SECONDS = 0.6;
const HOVER_FACTOR = 0.15;

type Disc = { x: number; y: number; r: number; fill: string; opacity?: number; orbit: boolean };

/** 大块半透明圆，从后往前叠；大黄本身不绕行，压着它的青绿圆也不绕行。 */
const WASHES: Disc[] = [
  { x: 567, y: 423, r: 228, fill: '#F5DD6B', opacity: 0.88, orbit: false },
  { x: 250, y: 332, r: 178, fill: '#C57C3E', opacity: 0.88, orbit: true },
  { x: 424, y: 366, r: 118, fill: '#2F6F63', opacity: 0.8, orbit: false },
];

/** 实心小圆与散落的小点，全部绕大黄圆心转。 */
const DISCS: Disc[] = [
  { x: 180, y: 262, r: 48, fill: ART.pinkRed, opacity: 0.8, orbit: true },
  { x: 666, y: 104, r: 38, fill: ART.red, opacity: 0.95, orbit: true },
  { x: 754, y: 251, r: 46, fill: ART.amber, opacity: 0.9, orbit: true },
  { x: 754, y: 371, r: 60, fill: ART.blue, opacity: 0.85, orbit: true },
  { x: 535, y: 625, r: 66, fill: ART.brown, opacity: 0.5, orbit: true },
  { x: 296, y: 790, r: 92, fill: ART.ochre, opacity: 0.85, orbit: true },
  { x: 708, y: 740, r: 54, fill: ART.ghost, opacity: 0.45, orbit: true },
  { x: 724, y: 833, r: 60, fill: ART.plumRed, opacity: 0.55, orbit: true },
  { x: 808, y: 820, r: 39, fill: ART.amber, opacity: 0.9, orbit: true },
  { x: 92, y: 890, r: 33, fill: ART.green, opacity: 0.9, orbit: true },
  { x: 122, y: 712, r: 16, fill: ART.red, opacity: 0.9, orbit: true },
  { x: 180, y: 706, r: 17, fill: ART.tealLight, opacity: 0.9, orbit: true },
  { x: 168, y: 790, r: 16, fill: ART.orange, opacity: 0.9, orbit: true },
];

type Orbit = {
  radius: number;
  jitter: number;
  speed: number;
  direction: 1 | -1;
  /** 正弦摆动：振幅、频率、相位（对齐落地页 hero 的 breath 逻辑） */
  sway: number;
  swayRate: number;
  swayPhase: number;
};

function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 用户名作为种子，决定每个圆的初始相位、方向和速度。 */
function buildOrbits(seed: string): Orbit[] {
  const rng = mulberry32(hashSeed(seed || 'hustorbit'));
  return [...WASHES, ...DISCS].map((disc) => ({
    radius: Math.hypot(disc.x - CENTER.x, disc.y - CENTER.y),
    jitter: 0,
    speed: 360 / (14.4 + rng() * 12),
    direction: rng() > 0.5 ? 1 : -1,
    sway: OMEGA_SWAY,
    swayRate: OMEGA_SWAY_RATE * (0.62 + rng() * 0.86),
    swayPhase: rng() * Math.PI * 2,
  }));
}

/** 深色底上的圆盘画：以大黄圆为圆心，其余圆沿白色轨道慢转，hover 时减速。 */
export function DarkCirclesArt({ className, seed = 'hustorbit' }: { className?: string; seed?: string }) {
  const orbits = useMemo(() => buildOrbits(seed), [seed]);
  const all = useMemo(() => [...WASHES, ...DISCS], []);
  const svgRef = useRef<SVGSVGElement>(null);
  const groups = useRef<Array<SVGGElement | null>>([]);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined' || reducedMotion) return;
    const host = svgRef.current?.closest('.dashboard-hero') as HTMLElement | null;
    let hovered = false;
    const enter = () => { hovered = true; };
    const leave = () => { hovered = false; };
    host?.addEventListener('mouseenter', enter);
    host?.addEventListener('mouseleave', leave);

    // 顶带滚出视口或标签页隐藏时不做逐帧计算，避免无谓重绘
    let inView = true;
    const observer = host && typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => { inView = entries[0]?.isIntersecting ?? true; }, { rootMargin: '120px' })
      : null;
    observer?.observe(host as HTMLElement);

    const angles = orbits.map(() => 0);
    let factor = 0;
    let elapsed = 0;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!inView || document.hidden) {
        frame = requestAnimationFrame(tick);
        return;
      }
      // 指数缓动：启动 4.5s 缓入，hover 0.6s 减速到 15%
      const target = hovered ? HOVER_FACTOR : 1;
      const seconds = hovered ? HOVER_SECONDS : START_SECONDS;
      factor += (target - factor) * (1 - Math.exp(-dt / (seconds / 4)));
      elapsed += dt;
      orbits.forEach((orbit, index) => {
        const node = groups.current[index];
        if (!node) return;
        // 每个圆的速度按自己的相位做正弦呼吸，和落地页 hero 一致
        const breath = 1 + orbit.sway * Math.sin(elapsed * orbit.swayRate + orbit.swayPhase);
        angles[index] += orbit.speed * orbit.direction * factor * breath * dt;
        node.setAttribute(
          'transform',
          `rotate(${((orbit.jitter * 180) / Math.PI + angles[index]).toFixed(3)} ${CENTER.x} ${CENTER.y})`,
        );
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      host?.removeEventListener('mouseenter', enter);
      host?.removeEventListener('mouseleave', leave);
    };
  }, [orbits, reducedMotion]);

  /** 用两层同心圆模拟泛光；比 feGaussianBlur 便宜，逐帧不糊容器。 */
  function discShape(item: Disc) {
    const alpha = item.opacity ?? 1;
    return (
      <g>
        <circle cx={item.x} cy={item.y} r={item.r * 1.16} fill={item.fill} opacity={alpha * 0.1} />
        <circle cx={item.x} cy={item.y} r={item.r * 1.07} fill={item.fill} opacity={alpha * 0.16} />
        <circle cx={item.x} cy={item.y} r={item.r} fill={item.fill} opacity={alpha} />
      </g>
    );
  }

  function disc(item: Disc, index: number) {
    const orbit = orbits[index];
    if (!item.orbit) return <g key={`static-${index}`}>{discShape(item)}</g>;
    return (
      <g
        key={`orbit-${index}`}
        ref={(node) => { groups.current[index] = node; }}
        transform={`rotate(${((orbit.jitter * 180) / Math.PI).toFixed(3)} ${CENTER.x} ${CENTER.y})`}
      >
        {discShape(item)}
      </g>
    );
  }

  return (
    <div className={className} aria-hidden="true">
      {/* 静态层：轨道只画一次，不跟着圆逐帧重绘 */}
      <svg viewBox="0 0 900 1052" preserveAspectRatio="xMidYMid meet">
        {all.map((item, index) =>
          item.orbit ? (
            <circle
              key={`ring-${index}`}
              cx={CENTER.x}
              cy={CENTER.y}
              r={orbits[index].radius}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.1"
              strokeWidth="1.2"
            />
          ) : null,
        )}
        {EXTRA_RINGS.map((ring) => (
          <circle
            key={`extra-ring-${ring.radius}`}
            cx={CENTER.x}
            cy={CENTER.y}
            r={ring.radius}
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity={ring.opacity}
            strokeWidth="1"
          />
        ))}
      </svg>

      {/* 动效层：只有圆在变，绘制范围比整幅轨道小得多 */}
      <svg ref={svgRef} viewBox="0 0 900 1052" preserveAspectRatio="xMidYMid meet">
        {all.map((item, index) => disc(item, index))}
      </svg>
    </div>
  );
}
