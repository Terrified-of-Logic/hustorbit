import { Orbit } from 'lucide-react';
import { cn } from 'cn';

export function Logo({ inverse = false, className }: { inverse?: boolean; className?: string }) {
  return (
    <span className={cn('flex items-center gap-2 font-semibold tracking-tight', inverse ? 'text-white' : 'text-ink', className)}>
      <span className={cn('flex size-7 items-center justify-center', inverse ? 'bg-white text-brand-deep' : 'bg-brand text-white')}>
        <Orbit className="size-4" />
      </span>
      Hustorbit
    </span>
  );
}
