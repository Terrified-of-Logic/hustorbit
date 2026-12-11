/**
 * 插画色：只做颜色事件，不进 :root，不参与语义。
 * 取样自康定斯基《Several Circles》。
 */
const ART = {
  ink: '#23201B',
  cream: '#E6DACA',
  tan: '#E1B986',
  teal: '#3E8380',
  red: '#A83E30',
  rose: '#C97F7A',
  plum: '#8E4A63',
  olive: '#55603A',
  yellow: '#D9B93F',
  orange: '#C97B3E',
};

/** 《Several Circles》的简化版：一圈黑环、两条斜带、一团半透明圆和几根细线。 */
export function SeveralCirclesArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 800" aria-hidden="true" className={className}>
      {/* 两条交叉的斜带，垫在圆环后面 */}
      <g transform="rotate(-42 400 400)" opacity="0.85">
        <rect x="-220" y="292" width="1240" height="118" fill={ART.tan} />
      </g>
      <g transform="rotate(48 400 400)" opacity="0.85">
        <rect x="-220" y="238" width="1240" height="104" fill={ART.teal} />
      </g>

      {/* 黑环 */}
      <circle cx="400" cy="400" r="300" fill="none" stroke={ART.ink} strokeWidth="20" />

      {/* 半透明圆团：大圆压小圆，像水彩叠加 */}
      <g>
        <circle cx="330" cy="300" r="92" fill={ART.rose} opacity="0.55" />
        <circle cx="472" cy="258" r="74" fill={ART.plum} opacity="0.62" />
        <circle cx="392" cy="352" r="104" fill={ART.red} opacity="0.6" />
        <circle cx="356" cy="452" r="118" fill={ART.olive} opacity="0.62" />
        <circle cx="492" cy="512" r="82" fill={ART.yellow} opacity="0.6" />
        <circle cx="512" cy="390" r="96" fill={ART.teal} opacity="0.42" />
        <circle cx="300" cy="330" r="56" fill={ART.orange} opacity="0.62" />
        <circle cx="392" cy="256" r="58" fill={ART.rose} opacity="0.5" />
        <circle cx="560" cy="300" r="34" fill={ART.plum} opacity="0.55" />
        <circle cx="250" cy="430" r="46" fill={ART.cream} opacity="0.5" />
        <circle cx="430" cy="560" r="30" fill={ART.rose} opacity="0.55" />
        <circle cx="300" cy="546" r="22" fill={ART.red} opacity="0.6" />
        <circle cx="232" cy="300" r="18" fill={ART.ink} opacity="0.7" />
        <circle cx="520" cy="452" r="16" fill={ART.ink} opacity="0.6" />
        <circle cx="300" cy="330" r="26" fill={ART.ink} opacity="0.5" />
        <circle cx="452" cy="330" r="14" fill={ART.ink} opacity="0.55" />
      </g>

      {/* 细线穿过画面 */}
      <g stroke={ART.ink} strokeWidth="2.5" opacity="0.42">
        <line x1="196" y1="470" x2="606" y2="330" />
        <line x1="262" y1="238" x2="590" y2="560" />
        <line x1="236" y1="392" x2="552" y2="236" />
        <line x1="336" y1="612" x2="560" y2="420" />
      </g>
    </svg>
  );
}
