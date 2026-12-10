import { cn } from 'cn';
import logoCream from '@/assets/logo-cream.svg';
import logoInk from '@/assets/logo-ink.svg';

/**
 * 官方 Hustorbit 标记：单色行星环。
 * 夜空用奶油 #e8e2d6；纸面用暖墨 #2a201c。小尺寸只走这两个高对比色。
 */
export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'flex items-center gap-3 text-[20px] font-semibold tracking-[-0.01em]',
        inverse ? 'text-night-ink' : 'text-ink',
        className,
      )}
    >
      <img src={inverse ? logoCream : logoInk} alt="" aria-hidden="true" className="size-12 shrink-0" />
      Hustorbit
    </span>
  );
}
