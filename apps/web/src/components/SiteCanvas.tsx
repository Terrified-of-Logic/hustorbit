import { cn } from 'cn';
import type { ReactNode } from 'react';
import { SeveralCirclesArt } from './SeveralCirclesArt';

export function SiteCanvas({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('site-canvas', className)}>
      <div aria-hidden className="site-art">
        <SeveralCirclesArt className="site-art-orbit" />
      </div>
      {children}
    </div>
  );
}
