import { useEffect, useRef, useState } from 'react';
import { KandinskyArt } from './KandinskyArt';
import './TrailHero.css';

export function TrailHero({ variant = 'dashboard' }: { variant?: 'dashboard' | 'landing' }) {
  const host = useRef<HTMLDivElement>(null);
  const [animated, setAnimated] = useState(false);
  const motionPreference = variant === 'landing'
    ? '(prefers-reduced-motion: no-preference)'
    : '(min-width: 640px) and (prefers-reduced-motion: no-preference)';

  useEffect(() => {
    const element = host.current;
    if (!element || !window.matchMedia(motionPreference).matches) return;
    let cancelled = false;
    let dispose: (() => void) | undefined;

    void import('./TrailHeroScene').then(({ mountTrailScene }) => {
      if (cancelled) return;
      dispose = mountTrailScene(element);
      setAnimated(true);
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [motionPreference]);

  return (
    <div className={variant === 'landing' ? 'landing-orbit' : 'dashboard-orbit'} aria-hidden="true">
      {!animated ? <KandinskyArt className="trail-hero-fallback" /> : null}
      <div ref={host} className="trail-hero-scene" />
    </div>
  );
}
