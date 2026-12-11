import { useEffect, useRef, useState } from 'react';
import { KandinskyArt } from './KandinskyArt';
import './TrailHero.css';

export function TrailHero() {
  const host = useRef<HTMLDivElement>(null);
  const [animated, setAnimated] = useState(false);

  useEffect(() => {
    const element = host.current;
    if (!element || !window.matchMedia('(min-width: 640px) and (prefers-reduced-motion: no-preference)').matches) return;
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
  }, []);

  return (
    <div className="dashboard-orbit" aria-hidden="true">
      {!animated ? <KandinskyArt className="dashboard-orbit-fallback" /> : null}
      <div ref={host} className="dashboard-orbit-scene" />
    </div>
  );
}
