import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { previewPaste, type GradeDraft, type GradeRow } from './gradeRows';
import { semesterLabel } from './CourseEditor';

export function GradePaste({ initial, rows, drafts, ready, onConfirm, onClose }: {
  initial: string; rows: GradeRow[]; drafts: Map<string, GradeDraft>; ready: boolean;
  onConfirm: (items: { row: GradeRow; value: string }[]) => void; onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const lines = previewPaste(text, rows, drafts);
  const accepted = lines.flatMap(({ row, value, reason }) => row && !reason ? [{ row, value }] : []);
  return <Sheet open onOpenChange={(open) => { if (!open) onClose(); }}>
    <SheetContent className="w-full! max-w-xl!">
      <SheetHeader className="pr-14">
        <SheetTitle>粘贴 Excel 成绩</SheetTitle>
        <SheetDescription>粘贴两列：课程名或代码、百分制成绩。不含表头。</SheetDescription>
      </SheetHeader>
      <textarea aria-label="粘贴课程与成绩" className="control-field control-focus mx-4 min-h-28 resize-y p-3" rows={5}
        value={text} onChange={(event) => setText(event.target.value)} />
      <div className="flex min-h-0 flex-1 flex-col gap-2 px-4">
        <strong role="status">匹配预览 · 可填入 {accepted.length} 行 · 跳过 {lines.length - accepted.length} 行</strong>
        <ol className="divide-y divide-line overflow-y-auto border-y border-line">
          {lines.map(({ line, key, row, value, reason }) => <li key={line} className="space-y-1 py-2">
            <div className="flex justify-between gap-2">
              <span>第 {line} 行 · {key || '缺少名称或代码'}</span>
              <span className="tabular-nums">{row ? `${row.course.gradeLabel || (row.course.score ?? '未录')} → ` : ''}{value || '空值'}</span>
            </div>
            {row ? <p className="meta-zh">{[row.course.name, row.input.courseCode || row.course.code, row.course.instructor, semesterLabel(row.course.term),
              row.course.status === 'completed' ? '已修' : '在修'].filter(Boolean).join(' · ')}</p> : null}
            {reason ? <p className="text-destructive-ink">跳过：{reason}</p> : null}
          </li>)}
        </ol>
      </div>
      <SheetFooter>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>取消</Button>
          <Button disabled={!ready || !accepted.length} onClick={() => onConfirm(accepted)}>确认填入 {accepted.length} 行草稿</Button>
        </div>
      </SheetFooter>
    </SheetContent>
  </Sheet>;
}
