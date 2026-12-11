/** 参考画作取样色：只做颜色事件，不进 :root，不参与语义。坐标沿用 900×1052 的画布比例。 */
const ART = {
  ground: '#23231F',
  halo: '#E9E2A0',
  olive: '#A87A46',
  yellow: '#D9C766',
  tealDeep: '#2C443F',
  pinkRed: '#C0645A',
  red: '#E0524C',
  amber: '#E0B04E',
  blue: '#2E5B6B',
  brown: '#7A5F3E',
  ochre: '#C98E2E',
  ghost: '#8C8C4A',
  plumRed: '#7C4A46',
  green: '#2F6B5C',
  orange: '#D08A4E',
  tealLight: '#4E8C93',
};

type Disc = { x: number; y: number; r: number; fill: string; opacity?: number };

/** 大块半透明圆，从后往前叠。 */
const WASHES: Disc[] = [
  { x: 250, y: 332, r: 178, fill: '#96703E', opacity: 0.92 },
  { x: 424, y: 366, r: 118, fill: '#2B4640', opacity: 0.85 },
  { x: 603, y: 423, r: 207, fill: '#E0CE62', opacity: 0.72 },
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
  { x: 122, y: 712, r: 16, fill: ART.red, opacity: 0.9 },
  { x: 180, y: 706, r: 17, fill: ART.tealLight, opacity: 0.9 },
  { x: 168, y: 790, r: 16, fill: ART.orange, opacity: 0.9 },
];

/** 深色底上的圆盘画：大圆半透明互叠，小圆散落。 */
export function DarkCirclesArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 900 1052" aria-hidden="true" className={className} preserveAspectRatio="xMidYMid meet">
      <rect width="900" height="1052" fill={ART.ground} />
      {WASHES.map((dot) => (
        <circle key={`w-${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.fill} opacity={dot.opacity} />
      ))}
      {DISCS.map((dot) => (
        <circle
          key={`d-${dot.x}-${dot.y}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          fill={dot.fill}
          opacity={dot.opacity ?? 1}
        />
      ))}
    </svg>
  );
}
