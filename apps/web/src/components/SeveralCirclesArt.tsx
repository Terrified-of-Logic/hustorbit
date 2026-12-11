/**
 * 画布取样颜色：只做颜色事件，不进 :root，不参与语义。
 * 坐标沿用原画 664×682 的像素坐标：先拆几何，再落形状。
 */
const ART = {
  ink: '#211E1A',
  tan: '#D8B784',
  teal: '#3E8380',
  tealDeep: '#1B5D51',
  pink: '#EFB1B4',
  rose: '#CC837C',
  red: '#A8332E',
  crimson: '#B72123',
  plum: '#7A4A5C',
  olive: '#5E5B33',
  yellow: '#E1C468',
  orange: '#C97B3E',
  blue: '#2C344B',
};

type Circle = { x: number; y: number; r: number; fill: string; opacity?: number; ring?: string };

/** 水彩底：圆团下面先压一层冷暖。 */
const WASHES: Circle[] = [
  { x: 265, y: 195, r: 88, fill: ART.pink, opacity: 0.2 },
  { x: 450, y: 300, r: 90, fill: ART.teal, opacity: 0.2 },
  { x: 300, y: 360, r: 100, fill: ART.olive, opacity: 0.16 },
  { x: 355, y: 430, r: 90, fill: ART.yellow, opacity: 0.12 },
];

/** 实心圆与圆环，按原画叠压顺序从后往前。 */
const CIRCLES: Circle[] = [
  { x: 450, y: 300, r: 78, fill: ART.teal, opacity: 0.28 },
  { x: 355, y: 250, r: 58, fill: ART.teal, opacity: 0.24 },
  { x: 205, y: 275, r: 38, fill: ART.teal, opacity: 0.4 },
  { x: 300, y: 285, r: 55, fill: ART.teal, opacity: 0.26 },
  { x: 500, y: 300, r: 45, fill: ART.tealDeep, opacity: 0.82 },
  { x: 520, y: 345, r: 48, fill: ART.tealDeep, opacity: 0.72 },
  { x: 250, y: 190, r: 66, fill: ART.pink, opacity: 0.8 },
  { x: 345, y: 215, r: 60, fill: ART.red, opacity: 0.72 },
  { x: 450, y: 182, r: 52, fill: ART.plum, opacity: 0.82 },
  { x: 300, y: 360, r: 72, fill: ART.olive, opacity: 0.56 },
  { x: 400, y: 425, r: 48, fill: ART.yellow, opacity: 0.85 },
  { x: 307, y: 310, r: 33, fill: ART.orange, opacity: 0.9 },
  { x: 145, y: 305, r: 22, fill: ART.crimson, ring: ART.ink },
  { x: 185, y: 372, r: 25, fill: '#4E8464', ring: ART.ink },
  { x: 235, y: 435, r: 33, fill: ART.crimson, opacity: 0.66 },
  { x: 155, y: 470, r: 25, fill: ART.rose, opacity: 0.9 },
  { x: 115, y: 385, r: 12, fill: ART.blue },
  { x: 350, y: 555, r: 18, fill: '#E3A6A2', opacity: 0.9 },
  { x: 505, y: 460, r: 20, fill: ART.plum },
  { x: 420, y: 480, r: 10, fill: ART.yellow },
  { x: 307, y: 95, r: 9, fill: ART.crimson, ring: ART.ink },
];

/** 压在圆上的实心黑点。 */
const DOTS: { x: number; y: number; r: number }[] = [
  { x: 478, y: 190, r: 17 },
  { x: 500, y: 300, r: 15 },
  { x: 455, y: 425, r: 15 },
  { x: 307, y: 310, r: 9 },
  { x: 505, y: 460, r: 7 },
  { x: 325, y: 443, r: 7 },
  { x: 307, y: 95, r: 4 },
];

/** 细线：原画是几簇短线和几根长线交错。 */
const LINES: [number, number, number, number][] = [
  [95, 180, 470, 300],
  [110, 175, 430, 250],
  [140, 300, 430, 320],
  [150, 260, 300, 340],
  [165, 255, 280, 340],
  [200, 240, 250, 330],
  [240, 300, 330, 200],
  [230, 260, 300, 440],
  [330, 160, 400, 210],
  [420, 175, 530, 300],
  [450, 160, 520, 320],
  [445, 290, 545, 330],
  [470, 200, 520, 150],
  [470, 140, 465, 470],
  [355, 455, 520, 470],
  [375, 430, 470, 565],
  [400, 520, 525, 485],
  [330, 520, 420, 560],
  [290, 540, 470, 150],
  [200, 470, 455, 410],
];

/** 画布经纬线：和页面背景的条纹同一套节奏，直接铺在图案上。 */
const STRIPES_V = Array.from({ length: Math.floor(664 / 4) + 1 }, (_, i) => `M${i * 4} 0V682`).join(' ');
const STRIPES_H = Array.from({ length: Math.floor(682 / 4) + 1 }, (_, i) => `M0 ${i * 4 + 2}H664`).join(' ');

/** 《Several Circles》的拟合版。 */
export function SeveralCirclesArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 664 682" aria-hidden="true" className={className}>
      {/* 蓝绿斜带（左上到右下）和土黄斜带（右上到左下） */}
      {/* 土黄是上窄下宽的楔形，蓝绿是缓慢变宽的斜带：按原画四条边线直接给多边形 */}
      <polygon points="613,0 663,0 49,682 -226,682" fill={ART.tan} opacity="0.92" />
      <polygon points="125,0 220,0 929,682 636,682" fill={ART.teal} opacity="0.88" />

      {WASHES.map((dot) => (
        <circle key={`w-${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} fill={dot.fill} opacity={dot.opacity} />
      ))}

      {CIRCLES.map((dot) => (
        <circle
          key={`c-${dot.x}-${dot.y}-${dot.r}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.r}
          fill={dot.fill}
          opacity={dot.opacity ?? 1}
          stroke={dot.ring}
          strokeWidth={dot.ring ? 4 : 0}
        />
      ))}
      {DOTS.map((dot) => (
        <circle key={`d-${dot.x}-${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} fill={ART.ink} />
      ))}

      <g stroke={ART.ink} strokeWidth="1.6" opacity="0.46">
        {LINES.map(([x1, y1, x2, y2]) => (
          <line key={`l-${x1}-${y1}-${x2}-${y2}`} x1={x1} y1={y1} x2={x2} y2={y2} />
        ))}
      </g>
      <circle cx="333" cy="330" r="277.5" fill="none" stroke={ART.ink} strokeWidth="26" />

      {/* 条纹：盖住整幅图，让图案本身也有画布质感 */}
      <path d={STRIPES_V} stroke="#2A2119" strokeOpacity="0.22" strokeWidth="0.8" fill="none" />
      <path d={STRIPES_H} stroke="#2A2119" strokeOpacity="0.16" strokeWidth="0.8" fill="none" />
    </svg>
  );
}
