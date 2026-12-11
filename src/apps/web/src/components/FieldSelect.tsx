import { cn } from 'cn';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** Radix Select 不接受空字符串 value，原生 <select> 的 "" 用这个哨兵表示。 */
const EMPTY = '__empty__';

export interface FieldSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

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
      value={value === '' && options.some((option) => option.value === '') ? EMPTY : value}
      onValueChange={(next) => onChange(next === EMPTY ? '' : next)}
      disabled={disabled}
    >
      <SelectTrigger id={id} aria-label={label} className={cn('w-full', className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent position="popper">
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value === '' ? EMPTY : option.value} disabled={option.disabled}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
