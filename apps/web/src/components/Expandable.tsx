import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/** Keep outgoing content inert until the closing transition ends. The inner grid
 * track follows async content and can reverse immediately on a second tap. */
export function Expandable({ open, id, className, children }: {
  open: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [present, setPresent] = useState(open);

  useLayoutEffect(() => {
    if (open) {
      setPresent(true);
      return;
    }
    if (!present) return;
    const transitions = panel.current?.getAnimations?.() ?? [];
    if (!transitions.length) {
      setPresent(false);
      return;
    }
    let cancelled = false;
    void Promise.allSettled(transitions.map((transition) => transition.finished)).then(() => {
      if (!cancelled) setPresent(false);
    });
    return () => { cancelled = true; };
  }, [open, present]);

  return <div ref={panel} id={id} className={className} data-expandable={open ? 'open' : 'closed'} inert={!open}>
    <div>{open || present ? children : null}</div>
  </div>;
}
