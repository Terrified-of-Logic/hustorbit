import { useId } from 'react';
import { useReducedMotion } from 'framer-motion';

interface Orbit {
  label: string;
  rx: number;
  ry: number;
  tilt: number;
  duration: number;
}

const ORBITS: Orbit[] = [
  { label: '比赛', rx: 186, ry: 74, tilt: -20, duration: 26 },
  { label: '课程', rx: 138, ry: 138, tilt: 0, duration: 34 },
  { label: '学业', rx: 96, ry: 40, tilt: 28, duration: 20 },
];

/** 固定的星点位置，不随机，不做粒子。 */
const STARS = Array.from({ length: 34 }, (_, index) => {
  const angle = index * 2.399963;
  const radius = 70 + ((index * 37) % 150);
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    r: 0.8 + ((index * 13) % 10) / 10,
    opacity: 0.18 + ((index * 7) % 10) / 28,
    twinkle: index % 5 === 0,
  };
});

/**
 * 轨道图：中间的「你」是画像，三条轨道是比赛、课程、学业。
 * 旋转用 SVG 自带的 animateTransform，prefers-reduced-motion 下停住。
 * dark 用在克莱因蓝底上，light 用在纸色底上。
 */
export function OrbitScene({ variant = 'light', className }: { variant?: 'light' | 'dark'; className?: string }) {
  const reduce = useReducedMotion();
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const dark = variant === 'dark';
  const line = dark ? 'rgba(255,255,255,0.34)' : 'rgba(10,10,10,0.2)';
  const planets = dark ? ['#ffffff', '#96b0ff', '#d5deef'] : ['#002fa7', '#5b7bff', '#0a0a0a'];
  const chipFill = dark ? 'rgba(255,255,255,0.12)' : '#fafaf8';
  const chipText = dark ? '#ffffff' : '#0a0a0a';
  const centerFill = dark ? '#ffffff' : '#0a0a0a';
  const centerText = dark ? '#002fa7' : '#fafaf8';
  const starFill = dark ? '#ffffff' : '#0a0a0a';

  return (
    <svg viewBox="-262 -240 524 480" className={className} role="img" aria-label="一份画像连着比赛、课程、学业">
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0%" stopColor={dark ? '#ffffff' : '#002fa7'} stopOpacity={dark ? '0.2' : '0.14'} />
          <stop offset="100%" stopColor={dark ? '#ffffff' : '#002fa7'} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-100%" y="-100%" width="300%" height="300%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
      </defs>

      <circle r="170" fill={`url(#${id}-glow)`} />
      {STARS.map((star, index) => (
        <circle key={index} cx={star.x} cy={star.y} r={star.r} fill={starFill} opacity={star.opacity}>
          {!reduce && star.twinkle ? (
            <animate
              attributeName="opacity"
              values={`${star.opacity};${Math.min(0.9, star.opacity * 3)};${star.opacity}`}
              dur={`${3 + (index % 4)}s`}
              repeatCount="indefinite"
            />
          ) : null}
        </circle>
      ))}
      <circle r="214" fill="none" stroke={line} strokeWidth="1" strokeDasharray="2 10" opacity="0.7" />

      {ORBITS.map((orbit, index) => {
        const trail = Math.round(orbit.rx * 0.55);
        const color = planets[index];
        return (
          <g key={orbit.label} transform={`rotate(${orbit.tilt})`}>
            <ellipse rx={orbit.rx} ry={orbit.ry} fill="none" stroke={line} strokeWidth="1.25" />
            <g>
              {!reduce ? (
                <animateTransform attributeName="transform" type="rotate" from="0" to="360" dur={`${orbit.duration}s`} repeatCount="indefinite" />
              ) : null}
              <ellipse
                rx={orbit.rx}
                ry={orbit.ry}
                fill="none"
                stroke={color}
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={`${trail} 2000`}
                strokeDashoffset={trail}
                opacity="0.5"
              />
              <circle cx={orbit.rx} r="16" fill={color} opacity="0.35" filter={`url(#${id}-blur)`} />
              <circle cx={orbit.rx} r="8.5" fill={color} />
              <g transform={`translate(${orbit.rx} 0) rotate(${-orbit.tilt})`}>
                <g>
                  {!reduce ? (
                    <animateTransform
                      attributeName="transform"
                      type="rotate"
                      from="360"
                      to="0"
                      dur={`${orbit.duration}s`}
                      repeatCount="indefinite"
                    />
                  ) : null}
                  <rect x="16" y="-13" width="52" height="26" fill={chipFill} stroke={color} strokeWidth="1.2" />
                  <text x="42" y="0" textAnchor="middle" dominantBaseline="central" fill={chipText} fontSize="13" fontWeight="500">
                    {orbit.label}
                  </text>
                </g>
              </g>
            </g>
          </g>
        );
      })}

      <circle r="37" fill={centerFill} />
      <text textAnchor="middle" dominantBaseline="central" fill={centerText} fontSize="16" fontWeight="600">
        你
      </text>
    </svg>
  );
}
