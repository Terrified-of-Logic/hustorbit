import { useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';
import type { ListPosition } from './competition-results';

// SiteHeader's desktop h-16 plus its bottom border, shared by both public and workspace layouts.
const headerHeight = 65;

function rowTrigger(root: HTMLElement, id: string) {
  return root.querySelector<HTMLButtonElement>(`[data-event-id="${CSS.escape(id)}"]`);
}

function reveal(trigger: HTMLElement, bar: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const top = bar.getBoundingClientRect().bottom + 12;
  if (rect.top < top) window.scrollBy(0, rect.top - top);
  else if (rect.bottom > window.innerHeight - 12) window.scrollBy(0, rect.bottom - window.innerHeight + 12);
}

export function useCompetitionDesk({ desktop, detail, close, listKey, views, restore, table, ready }: {
  desktop: boolean;
  detail: string | null;
  close: () => void;
  listKey: string;
  views: Map<string, ListPosition> | null;
  restore: boolean;
  table: boolean;
  ready: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const previous = useRef(detail);
  const saved = useRef(restore ? views?.get(listKey)?.row : undefined);
  const skipFocus = useRef(false);

  // The filter bar wraps when the Star dock opens. Keep the sticky pane and anchors below it.
  useLayoutEffect(() => {
    const page = root.current;
    const bar = toolbar.current;
    if (!desktop || !page || !bar) return;
    const measure = () => page.style.setProperty('--events-top', `${headerHeight + bar.offsetHeight + 12}px`);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [desktop]);

  // Public pages have no WorkspaceNavigation. Native restoration would jump back to the
  // first clicked row after the focused row has already moved with the arrow keys.
  useLayoutEffect(() => {
    if (!desktop || views) return;
    const prior = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    return () => { history.scrollRestoration = prior; };
  }, [desktop, views]);

  // A split preview changes card columns and table row heights. Save a visible event, not just pixels.
  useLayoutEffect(() => {
    const page = root.current;
    const bar = toolbar.current;
    if (!desktop || !page || !bar || !views) return;
    return () => {
      const view = views.get(listKey);
      if (!view) return;
      if (view.row) views.set(listKey, { ...view, row: undefined });
      if (!window.scrollY) return;
      const top = bar.getBoundingClientRect().bottom;
      for (const button of page.querySelectorAll<HTMLButtonElement>('[data-event-id]')) {
        const rect = button.getBoundingClientRect();
        if (rect.top < top) continue;
        if (rect.top < window.innerHeight) views.set(listKey, { ...view, row: { id: button.dataset.eventId!, offset: rect.top - top } });
        break;
      }
    };
  }, [desktop, views, listKey]);
  useEffect(() => {
    const row = saved.current;
    if (!desktop || !row || !ready) return;
    saved.current = undefined;
    const page = root.current;
    const bar = toolbar.current;
    if (!page || !bar) return;
    const button = rowTrigger(page, row.id);
    if (button) window.scrollBy(0, button.getBoundingClientRect().top - bar.offsetHeight - headerHeight - row.offset);
  }, [desktop, ready]);

  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = detail;
    const page = root.current;
    const bar = toolbar.current;
    if (!desktop || !page || !bar || last === detail) return;
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    // A single Back (or Escape) returns to the last previewed event, not the first one opened.
    const button = rowTrigger(page, detail || last || '');
    if (detail && !last) {
      const excess = bar.getBoundingClientRect().top - headerHeight;
      if (excess > 0) window.scrollBy(0, excess);
    }
    if (button) {
      button.focus({ preventScroll: true });
      reveal(button, bar);
    } else if (!detail) page.querySelector<HTMLInputElement>('.competition-search')?.focus({ preventScroll: true });
  }, [desktop, detail]);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const page = root.current;
    const target = event.target;
    if (!page || event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !['/', 'ArrowDown', 'ArrowUp', 'Escape'].includes(event.key) || !(target instanceof HTMLElement) || target.isContentEditable ||
        target.closest('input:not([type="checkbox"]), textarea, select, [role="textbox"], [role="combobox"], [role="searchbox"], .star-dock') ||
        document.querySelector('[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"], [data-slot="popover-content"]')) return;
    if (event.key === '/') {
      event.preventDefault();
      page.querySelector<HTMLInputElement>('.competition-search')?.focus({ preventScroll: true });
      return;
    }
    if (!page.contains(target) && target !== document.body) return;
    if (detail && event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const current = detail ? rowTrigger(page, detail) : target.dataset.eventId ? target : target.closest('tr')?.querySelector('[data-event-id]');
    if (!detail && (!table || (!current && target !== document.body))) return;
    const buttons = page.querySelectorAll<HTMLButtonElement>('[data-event-id]');
    const down = event.key === 'ArrowDown';
    const index = current ? Array.prototype.indexOf.call(buttons, current) : -1;
    const next = index < 0 ? down ? 0 : buttons.length - 1 : index + (down ? 1 : -1);
    event.preventDefault();
    buttons[next]?.click();
  });
  useEffect(() => {
    if (!desktop) return;
    const handle = (event: KeyboardEvent) => onKey(event);
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [desktop]);

  function editList() {
    skipFocus.current = Boolean(detail);
    saved.current = undefined;
    const page = root.current;
    if (page) {
      const top = page.getBoundingClientRect().top;
      if (top < 0) window.scrollBy(0, top - headerHeight);
    }
  }
  return { root, toolbar, editList };
}
