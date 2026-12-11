import { cn } from 'cn';
import type { ReactNode } from 'react';
import { KandinskyArt } from './KandinskyArt';

export function SiteCanvas({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('site-canvas', className)}>
      <div aria-hidden className="site-art">
        <KandinskyArt className="site-art-orbit" />
      </div>
      {children}
    </div>
  );
}
