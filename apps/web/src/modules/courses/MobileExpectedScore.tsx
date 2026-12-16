import { Expandable } from '@/components/Expandable';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { signed } from '@/lib/format';

const scores = Array.from({ length: 101 }, (_, score) => score);
const itemWidth = 44;
const clamp = (score: number) => Math.max(0, Math.min(100, score));

export function MobileExpectedScore({ name, value, usingDefault, leverage, onSave }: {
  name: string;
  value: number;
  usingDefault: boolean;
  leverage: number;
  onSave: (score: number) => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const wheel = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const restoreFocus = useRef(false);
  const [draft, setDraft] = useState<number>();
  const [typed, setTyped] = useState<string>();
  const editing = draft !== undefined;
  const valueOnWheel = Math.round(value);
  const score = draft ?? value;
  const invalid = typed !== undefined && (typed === '' || Number(typed) > 100);
  const change = (score - value) * leverage;
  const detail = editing && change !== 0 ? '预计总加权变化' : '每 +1 分，总加权约';

  useLayoutEffect(() => {
    if (editing && wheel.current) {
      wheel.current.scrollLeft = valueOnWheel * itemWidth;
      wheel.current.focus({ preventScroll: true });
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [editing, valueOnWheel]);

  function moveTo(next: number) {
    const bounded = clamp(next);
    setDraft(bounded);
    if (wheel.current) wheel.current.scrollLeft = bounded * itemWidth;
  }

  function close(save: boolean) {
    if (save && (invalid || draft === undefined)) return;
    restoreFocus.current = true;
    setTyped(undefined);
    setDraft(undefined);
    if (save && draft !== undefined) onSave(draft);
  }

  return <fieldset className="min-w-0 lg:hidden" aria-label={`${name}的预估分`}
    onKeyDown={(event) => {
      if (editing && event.key === 'Escape') {
        event.stopPropagation();
        close(false);
      }
    }}>
    <div className="flex min-w-0 items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">预估分
          {usingDefault && (!editing || score === value) ? <span className="ml-2 text-xs font-normal text-ink-2">默认</span> : null}
        </p>
        {leverage > 0 ? <p className="mt-0.5 text-xs text-ink-2">
          {detail} <strong className="font-medium text-course-ink tabular-nums">{signed(editing && change !== 0 ? change : leverage)}</strong>
        </p> : null}
      </div>
      {editing ? <div className="flex shrink-0 items-center gap-1.5 text-sm text-ink-2">
        <Input ref={input} type="text" inputMode="numeric" maxLength={3} autoComplete="off" enterKeyHint="done"
          className="course-score-input min-h-11 w-14 px-1 text-center text-base font-semibold tabular-nums"
          aria-label={`${name}的预估分数值`} aria-invalid={invalid} aria-describedby={invalid ? `${id}-error` : undefined}
          value={typed ?? score} onFocus={(event) => event.currentTarget.select()}
          onChange={(event) => {
            const text = event.currentTarget.value;
            if (!/^\d*$/.test(text)) return;
            setTyped(text);
            if (text !== '' && Number(text) <= 100) moveTo(Number(text));
          }} onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              close(true);
            }
          }} />分
      </div> : <button ref={trigger} type="button" aria-expanded={false}
        aria-label={`调整${name}的预估分，当前 ${value} 分`}
        className="course-score-trigger control-focus flex min-h-11 shrink-0 items-center gap-1 px-3 text-xs font-medium text-course-ink tabular-nums"
        onClick={() => setDraft(valueOnWheel)}>
        <span className="text-base font-semibold">{value}</span> 分 <ChevronDown aria-hidden className="ml-0.5 size-3.5" />
      </button>}
    </div>
    <Expandable open={editing}>
      <div className="course-score-wheel relative mt-2">
        <div aria-hidden className="pointer-events-none absolute inset-y-1 left-1/2 w-[44px] -translate-x-1/2 rounded-full bg-course-soft" />
        <div ref={wheel} role="slider" tabIndex={0} aria-label={`滑动调整${name}的预估分`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-valuetext={`${score} 分`}
          className="control-focus relative flex h-12 snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-full select-none [scrollbar-width:none] before:shrink-0 before:basis-[calc(50%-22px)] after:shrink-0 after:basis-[calc(50%-22px)]"
          onScroll={(event) => {
            const next = clamp(Math.round(event.currentTarget.scrollLeft / itemWidth));
            if (!editing || next === draft) return;
            setTyped(undefined);
            setDraft(next);
          }}
          onKeyDown={(event) => {
            switch (event.key) {
              case 'ArrowLeft': case 'ArrowDown': moveTo(score - 1); break;
              case 'ArrowRight': case 'ArrowUp': moveTo(score + 1); break;
              case 'Home': moveTo(0); break;
              case 'End': moveTo(100); break;
              default: return;
            }
            event.preventDefault();
            setTyped(undefined);
          }}>
          {scores.map((number) => <span key={number} aria-hidden="true"
            className={`grid w-[44px] shrink-0 snap-center place-items-center text-sm tabular-nums ${number === score ? 'font-bold text-course-ink' : 'text-ink-2'}`}
            onClick={() => {
              if (number === score) input.current?.focus();
              else {
                setTyped(undefined);
                moveTo(number);
              }
            }}>{number}</span>)}
        </div>
      </div>
      {invalid ? <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive-ink">请输入 0–100 的整数</p> : null}
      <div className="mt-1 flex justify-end gap-2">
        <Button type="button" size="sm" variant="ghost" className="min-h-11" onClick={() => close(false)}>取消</Button>
        <Button type="button" size="sm" variant="ghost" className="course-score-save min-h-11" disabled={invalid} onClick={() => close(true)}>完成</Button>
      </div>
    </Expandable>
  </fieldset>;
}
