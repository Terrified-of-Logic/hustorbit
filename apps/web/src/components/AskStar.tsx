import { createContext, useContext, type ComponentProps } from 'react';
import { Link } from 'react-router';

// Same anchor for navigation, opening in a new tab, or asking in the current workspace.
export const StarDockContext = createContext<((trigger: HTMLElement, prompt?: string) => void) | null>(null);

export function AskStar({ prompt, onClick, ...props }: Omit<ComponentProps<typeof Link>, 'to' | 'state'> & { prompt?: string }) {
  const openPanel = useContext(StarDockContext);
  return <Link {...props} to="/app/chat" state={prompt ? { prompt } : undefined} onClick={(event) => {
    onClick?.(event);
    if (!openPanel || event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.currentTarget.closest('[aria-modal="true"], [data-slot="sheet-content"], [data-slot="dialog-content"]')) return;
    event.preventDefault();
    openPanel(event.currentTarget, prompt);
  }} />;
}
