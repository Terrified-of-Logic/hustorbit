import { cn } from 'cn';
import type { PrepNode } from '@hustorbit/rules';
import { Badge } from '@/components/ui/badge';
import { shortDate } from '@/lib/format';

interface Props {
  nodes: PrepNode[];
  /** 传了就是可勾选的时间线（备战计划），不传是详情里的预览 */
  checked?: (nodeId: string) => boolean;
  onToggle?: (nodeId: string) => void;
}

export function Timeline({ nodes, checked, onToggle }: Props) {
  const interactive = checked !== undefined && onToggle !== undefined;
  return (
    <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-[7.5px] before:w-px before:bg-border">
      {nodes.map((node) => {
        const done = checked?.(node.id) === true;
        const body = (
          <>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className={cn('font-medium', done && 'text-muted-foreground line-through')}>{node.title}</span>
              <span className="text-xs text-muted-foreground tabular-nums">{shortDate(node.date)}</span>
              <Badge variant="outline" className="text-[11px] leading-[16px] text-muted-foreground">
                {node.kind}
              </Badge>
              {node.past ? <Badge variant="outline">{done ? '已完成' : '已过期'}</Badge> : null}
            </span>
            <span className="text-xs text-muted-foreground">{node.note}</span>
          </>
        );
        return (
          <li key={node.id} className="relative pl-6">
            {interactive ? (
              <input
                id={node.id}
                type="checkbox"
                checked={done}
                onChange={() => onToggle(node.id)}
                className="absolute top-0.5 left-0 size-4 cursor-pointer accent-competition"
              />
            ) : (
              <span aria-hidden className="absolute top-1.5 left-[5px] size-1.5 rounded-full bg-competition" />
            )}
            {interactive ? (
              <label htmlFor={node.id} className="flex cursor-pointer flex-col gap-0.5">
                {body}
              </label>
            ) : (
              <div className="flex flex-col gap-0.5">{body}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
