import { cn } from 'cn';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Radix Select 不接受空字符串 value，原生 <select> 的 "" 用这个哨兵表示。 */
const EMPTY = '__empty__';

export interface FieldSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/**
 * 全站唯一的下拉：固定 h-9、直角、和 Input 同一套边框。
 * 之前 15 处原生 <select> 的圆角、边框深浅和高度各不相同，混在 shadcn 控件里是视觉断层最明显的一类。
 */
export function FieldSelect({
  value,
  onChange,
  options,
  label,
  id,
  disabled,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  options: FieldSelectOption[];
  /** 无可见 <label> 时必填，读屏和点击热区都靠它。 */
  label: string;
  id?: string;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  return (
    <Select
      value={value === '' ? EMPTY : value}
      onValueChange={(next) => onChange(next === EMPTY ? '' : next)}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={label} className={cn('w-full', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value === '' ? EMPTY : option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
