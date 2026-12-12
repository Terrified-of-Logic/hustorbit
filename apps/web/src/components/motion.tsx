import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from 'cn';

/**
 * Keys that appeared since the previous commit. The first render returns none, so a list
 * restored after navigation keeps its exact position instead of replaying an entrance.
 */
export function useEnteredKeys(keys: string[]) {
  const previous = useRef<Set<string> | null>(null);
  const current = new Set(keys);
  // The first non-empty result set is the baseline: the page's own reveal already covered it.
  const entered = previous.current ? keys.filter((key) => !previous.current?.has(key)) : [];
  useEffect(() => {
    if (previous.current || keys.length) previous.current = current;
  });
  return new Set(entered);
}

const CLOSE_MS = 220;

/**
 * Height + opacity for content React mounts and unmounts. The grid row owns the height so
 * the closing panel is removed on a timer instead of waiting for a presence library.
 * Content that starts open appears at its final size, like a native details.
 */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const [rendered, setRendered] = useState(open);
  const [shown, setShown] = useState(open);
  const [settled, setSettled] = useState(open);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (open) {
      setRendered(true);
      if (reduce) {
        setSettled(true);
        setShown(true);
        return;
      }
      // Two frames: the closed row must be laid out before it can grow.
      const frame = requestAnimationFrame(() => requestAnimationFrame(() => {
        setSettled(false);
        setShown(true);
      }));
      return () => cancelAnimationFrame(frame);
    }
    setShown(false);
    setSettled(false);
    if (reduce) {
      setRendered(false);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), CLOSE_MS);
    return () => window.clearTimeout(timer);
  }, [open, reduce]);

  if (!rendered) return null;
  // One grid child only: several children would each get their own row and only the first would collapse.
  return <div className={cn('collapse', shown && 'is-open', shown && settled && 'is-settled', className)} inert={!open}
    onTransitionEnd={(event) => { if (event.target === event.currentTarget && open) setSettled(true); }}>
    <div>{children}</div>
  </div>;
}
