/** 参考画作取样色：只做颜色事件，不进 :root，不参与语义。坐标沿用 900×1052 的画布比例。 */
const ART = {
  halo: '#E9E2A0',
  olive: '#A87A46',
  yellow: '#D9C766',
  tealDeep: '#2C443F',
  pinkRed: '#C96A52',
  red: '#E8503F',
  amber: '#EBB43F',
  blue: '#2F7A8C',
  brown: '#8A6238',
  ochre: '#E9A928',
  ghost: '#A8A94A',
  plumRed: '#8A4A3C',
  green: '#2C8A6A',
  orange: '#3E2A18',
  tealLight: '#4E9AA4',
};

type Disc = { x: number; y: number; r: number; fill: string; opacity?: number };

/** 大块半透明圆，从后往前叠。 */
const WASHES: Disc[] = [
  { x: 567, y: 423, r: 228, fill: '#F2DE6A', opacity: 0.58 },
  { x: 250, y: 332, r: 178, fill: '#C6874A', opacity: 0.92 },
  { x: 424, y: 366, r: 118, fill: '#2C564D', opacity: 0.7 },
];

/** 实心小圆与散落的小点。 */
const DISCS: Disc[] = [
  { x: 208, y: 252, r: 48, fill: ART.pinkRed, opacity: 0.8 },
  { x: 666, y: 104, r: 38, fill: ART.red, opacity: 0.95 },
  { x: 754, y: 251, r: 46, fill: ART.amber, opacity: 0.9 },
  { x: 754, y: 371, r: 60, fill: ART.blue, opacity: 0.85 },
  { x: 535, y: 625, r: 66, fill: ART.brown, opacity: 0.5 },
  { x: 296, y: 790, r: 92, fill: ART.ochre, opacity: 0.85 },
  { x: 708, y: 740, r: 54, fill: ART.ghost, opacity: 0.45 },
  { x: 724, y: 833, r: 60, fill: ART.plumRed, opacity: 0.55 },
  { x: 808, y: 820, r: 39, fill: ART.amber, opacity: 0.9 },
  { x: 92, y: 890, r: 33, fill: ART.green, opacity: 0.9 },
  { x: 115, y: 712, r: 16, fill: '#AC2415', opacity: 0.9 },
  { x: 180, y: 706, r: 17, fill: ART.tealLight, opacity: 0.9 },
  { x: 168, y: 790, r: 16, fill: ART.orange, opacity: 0.9 },
];

/** 深色底上的圆盘画：大圆半透明互叠，小圆散落。 */
export function DarkCirclesArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 1052" aria-hidden="true" className={className} preserveAspectRatio="xMidYMid meet">
      <defs>
        <filter id="disc-glow" x="-150%" y="-150%" width="400%" height="400%">
          <feGaussianBlur stdDeviation="9" result="blur" />
          <feComponentTransfer in="blur" result="halo">
            <feFuncA type="linear" slope="0.55" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode in="halo" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {WASHES.map((dot) => (
        <circle
          key={`w-${dot.x}-${dot.y}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          fill={dot.fill}
          opacity={dot.opacity}
          filter="url(#disc-glow)"
        />
      ))}
      {DISCS.map((dot) => (
        <circle
          key={`d-${dot.x}-${dot.y}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          fill={dot.fill}
          opacity={dot.opacity ?? 1}
          filter="url(#disc-glow)"
        />
      ))}
    </svg>
  );
}
