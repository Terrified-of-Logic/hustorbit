import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { cn } from 'cn';
import { AlertTriangle, Info, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { shortDate } from '@/lib/format';

export type Accent = 'brand' | 'competition' | 'course' | 'academic';

const ACCENT_VAR: Record<Accent, string> = {
  brand: 'var(--brand)',
  competition: 'var(--competition)',
  course: 'var(--course)',
  academic: 'var(--academic)',
};

/** 形状跟着语义走：比赛三角、课程方、学业圆。 */
export function AccentGlyph({ accent }: { accent: Accent }) {
  const color = ACCENT_VAR[accent];
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" className="shrink-0">
      {accent === 'competition' ? <path d="M5 0.5 L9.5 9.5 L0.5 9.5 Z" fill={color} /> : null}
      {accent === 'course' ? <rect x="0.5" y="0.5" width="9" height="9" fill={color} /> : null}
      {accent === 'academic' || accent === 'brand' ? <circle cx="5" cy="5" r="4.5" fill={color} /> : null}
    </svg>
  );
}

/** 入场：淡入上移，只播一次；reduced motion 下不动。挂载即播，不依赖滚动观察。 */
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** 数字变化时滚动过去：滑块拖动时总加权跟着滚。 */
export function AnimatedNumber({ value, digits = 1, className }: { value: number; digits?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const previous = useRef(0);

  useEffect(() => {
    const from = previous.current;
    const to = value;
    previous.current = to;
    if (reduce || from === to) {
      setShown(to);
      return;
    }
    const controls = animate(from, to, {
      duration: 0.4,
      ease: [0.2, 0, 0.38, 0.9],
      onUpdate: (current) => setShown(current),
    });
    return () => controls.stop();
  }, [value, reduce]);

  return <span className={cn('tabular-nums', className)}>{shown.toFixed(digits)}</span>;
}

export function PageHeader({
  title,
  description,
  kicker,
  actions,
}: {
  title: string;
  description?: string;
  kicker?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-ink pb-4">
      <div className="space-y-2">
        {kicker ? <div className="kicker text-muted-foreground">{kicker}</div> : null}
        <h1 className="text-3xl font-light tracking-tight">{title}</h1>
        {description ? <p className="max-w-2xl text-sm text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
  contentClassName,
  accent,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  /** 传了就画一个小形状，颜色和形状都跟着模块走。 */
  accent?: Accent;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-normal">
          {accent ? <AccentGlyph accent={accent} /> : null}
          {title}
        </CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
        {actions ? <CardAction>{actions}</CardAction> : null}
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}

export function Metric({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'default' | 'positive' | 'negative';
}) {
  return (
    <div className="space-y-1.5">
      <div className="kicker text-muted-foreground">{label}</div>
      <div
        className={cn(
          'text-4xl font-light tabular-nums',
          tone === 'positive' && 'text-success-ink',
          tone === 'negative' && 'text-destructive',
        )}
      >
        {value}
      </div>
      {hint ? <div className="text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/** 0 到 100 的环形分：适合度、完成进度都用它。 */
export function ScoreRing({
  value,
  size = 56,
  stroke = 4,
  accent = 'brand',
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  accent?: Accent;
  label?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, value));
  const center = size / 2;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0" role="img" aria-label={label ?? `${Math.round(clamped)}`}>
      <circle cx={center} cy={center} r={radius} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      <circle
        cx={center}
        cy={center}
        r={radius}
        fill="none"
        stroke={ACCENT_VAR[accent]}
        strokeWidth={stroke}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped / 100)}
        transform={`rotate(-90 ${center} ${center})`}
        className="transition-[stroke-dashoffset] duration-500"
      />
      <text
        x={center}
        y={center}
        textAnchor="middle"
        dominantBaseline="central"
        className="fill-foreground font-light tabular-nums"
        fontSize={Math.round(size * 0.3)}
      >
        {Math.round(clamped)}
      </text>
    </svg>
  );
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 bg-card px-6 py-12 text-center">
      <div className="text-base font-normal">{title}</div>
      <div className="max-w-md text-sm text-muted-foreground">{description}</div>
      {action}
    </div>
  );
}

export function StateBanner({
  kind,
  title,
  description,
  action,
}: {
  kind: 'info' | 'warning' | 'error';
  title: string;
  description: ReactNode;
  action?: ReactNode;
}) {
  const Icon = kind === 'error' ? XCircle : kind === 'warning' ? AlertTriangle : Info;
  return (
    <Alert
      variant={kind === 'error' ? 'destructive' : 'default'}
      className={cn(kind === 'warning' && 'border-l-4 border-warning bg-warning-soft text-ink')}
    >
      <Icon className="size-4" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        {description}
        {action ? <div className="mt-2">{action}</div> : null}
      </AlertDescription>
    </Alert>
  );
}

/** 示例数据标记：黑底白字的实心标签。 */
export function SampleTag() {
  return <span className="kicker bg-ink px-1.5 py-0.5 text-paper">示例数据</span>;
}

/** 「为什么是你」和「为什么是现在」两组理由。 */
export function ReasonList({ whyYou, whyNow }: { whyYou: string[]; whyNow: string[] }) {
  return (
    <div className="grid gap-3 text-sm sm:grid-cols-2">
      <div className="border-l-2 border-brand pl-3">
        <div className="kicker text-brand-deep">为什么是你</div>
        <ul className="mt-1.5 space-y-1 text-muted-foreground">
          {whyYou.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </div>
      <div className="border-l-2 border-line-strong pl-3">
        <div className="kicker text-muted-foreground">为什么是现在</div>
        <ul className="mt-1.5 space-y-1 text-muted-foreground">
          {whyNow.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** 数据截至日期和收录量，任何展示竞赛数据的页面都要带上。 */
export function DataFreshness({ crawledAt, total, open }: { crawledAt: string; total: number; open?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <span className="kicker">数据截至 {shortDate(crawledAt)}</span>
      <span className="kicker">已收录 {total} 场</span>
      {open === undefined ? null : <span className="kicker">{open} 场可报名</span>}
      <SampleTag />
    </div>
  );
}
