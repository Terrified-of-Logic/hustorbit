import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Popover } from 'radix-ui';
import { Button } from './ui/button';

export interface FilterField<K extends string> {
  key: K;
  label: string;
  options: { value: string; label: string }[];
}

interface Props<K extends string> {
  label: string;
  fields: FilterField<K>[];
  value: Record<K, string>;
  defaults: Record<K, string>;
  onChange: (next: Record<K, string>) => void;
}

/** Search stays live outside the popover. Only commit grouped choices on apply or reset. */
export function DesktopFilters<K extends string>({ label, fields, value, defaults, onChange }: Props<K>) {
  const [draft, setDraft] = useState<Record<K, string> | null>(null);
  const active = fields.filter(({ key }) => value[key] !== defaults[key]);
  const summary = active.map(({ key, options }) => options.find((item) => item.value === value[key])?.label).join(' · ');

  function commit(next: Record<K, string>) {
    setDraft(null);
    onChange(next);
  }

  return <Popover.Root open={draft !== null} onOpenChange={(open) => setDraft(open ? value : null)}>
    <Popover.Trigger asChild>
      <Button type="button" variant={active.length ? 'secondary' : 'outline'} title={summary || '筛选与排序'}>
        <SlidersHorizontal aria-hidden />筛选
        {active.length ? <span className="font-semibold tabular-nums">{active.length}</span> : null}
      </Button>
    </Popover.Trigger>
    <Popover.Portal>
      <Popover.Content aria-label={label} data-slot="popover-content" align="end" sideOffset={8} collisionPadding={16}
        className="z-50 flex max-h-[var(--radix-popover-content-available-height)] w-[26rem] origin-(--radix-popover-content-transform-origin) flex-col border border-line bg-card text-sm text-ink shadow-lg duration-150 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95">
        {draft ? <form className="flex min-h-0 flex-col" onSubmit={(event) => { event.preventDefault(); commit(draft); }}>
          <div className="min-h-0 divide-y divide-line/40 overflow-y-auto overscroll-contain px-4">
            {fields.map(({ key, label, options }) => <fieldset key={key} className="min-w-0 py-3">
              <legend className="float-left w-20 py-1.5 text-ink-2">{label}</legend>
              <div className="ml-20 flex flex-wrap gap-1">
                {options.map((option) => <label key={option.value}
                  className="cursor-pointer px-2.5 py-1.5 hover:bg-paper has-checked:bg-brand-soft has-checked:font-medium has-checked:text-brand-deep has-focus-visible:outline-2 has-focus-visible:outline-brand">
                  <input className="sr-only" type="radio" name={key} value={option.value} checked={draft[key] === option.value}
                    onChange={() => setDraft({ ...draft, [key]: option.value })} />
                  {option.label}
                </label>)}
              </div>
            </fieldset>)}
          </div>
          <div className="flex shrink-0 items-center justify-between border-t border-line/50 px-4 py-3">
            <Button type="button" size="sm" variant="ghost" onClick={() => commit(defaults)}>重置</Button>
            <Button type="submit" size="sm" className="px-6">应用</Button>
          </div>
        </form> : null}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>;
}
