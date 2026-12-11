/**
 * 登录页右栏背景：一组藏在纸面里的椭圆轨道。
 * 只做环境，不落到前景；细线、低透明度、无渐变和阴影。
 */
const ELLIPSES = [
  { rx: 118, ry: 92, rotate: -18, opacity: 0.26, color: 'var(--line-strong)' },
  { rx: 176, ry: 134, rotate: 16, opacity: 0.22, color: 'var(--line-strong)' },
  { rx: 238, ry: 178, rotate: -34, opacity: 0.19, color: 'var(--line-strong)' },
  { rx: 304, ry: 218, rotate: 6, opacity: 0.17, color: 'var(--line-strong)' },
  { rx: 372, ry: 266, rotate: 28, opacity: 0.15, color: 'var(--line-strong)' },
  { rx: 442, ry: 302, rotate: -10, opacity: 0.13, color: 'var(--line-strong)' },
  { rx: 516, ry: 346, rotate: 42, opacity: 0.11, color: 'var(--line-strong)' },
  { rx: 592, ry: 384, rotate: -22, opacity: 0.1, color: 'var(--line-strong)' },
  { rx: 668, ry: 424, rotate: 34, opacity: 0.08, color: 'var(--line-strong)' },
  { rx: 206, ry: 150, rotate: 58, opacity: 0.14, color: 'var(--competition)' },
  { rx: 344, ry: 246, rotate: -52, opacity: 0.1, color: 'var(--course)' },
  { rx: 476, ry: 318, rotate: 14, opacity: 0.09, color: 'var(--academic)' },
] as const;

export function AuthOrbit() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden overflow-hidden sm:block">
      <svg
        viewBox="0 0 1000 1000"
        className="absolute top-1/2 right-[-16%] h-[132%] w-auto max-w-none -translate-y-1/2"
      >
        <g transform="translate(620 500)">
          {ELLIPSES.map((ellipse) => (
            <ellipse
              key={`${ellipse.rx}-${ellipse.ry}-${ellipse.rotate}`}
              rx={ellipse.rx}
              ry={ellipse.ry}
              transform={`rotate(${ellipse.rotate})`}
              fill="none"
              stroke={ellipse.color}
              strokeOpacity={ellipse.opacity}
              strokeWidth="1"
            />
          ))}
        </g>
      </svg>
    </div>
  );
}
