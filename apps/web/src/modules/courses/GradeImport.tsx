import { useState } from 'react';
import { describeError, type GradeRecord } from '@/app/api';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type Grade = Omit<GradeRecord, 'id'>;
interface GradeImportRow {
  row: number;
  grade?: Grade;
  draft?: Partial<Grade>;
  existing?: GradeRecord;
  existingVersion?: string;
  status: 'new' | 'duplicate' | 'conflict' | 'missing' | 'skipped' | 'replace';
  message?: string;
}
type Edit = { row: number; grade?: Partial<Grade>; skip?: boolean; replaceVersion?: string };
const statusLabel = { new: '新增', duplicate: '重复', conflict: '冲突', missing: '缺失或无效', skipped: '跳过', replace: '替换旧成绩' };

export function GradeImport() {
  const { api, grades, feed } = useApp();
  const [csv, setCSV] = useState('');
  const [rows, setRows] = useState<GradeImportRow[]>();
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [editing, setEditing] = useState<number>();
  const [validated, setValidated] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function edit(value: string) {
    setCSV(value); setRows(undefined); setEdits({}); setEditing(undefined); setValidated(false); setMessage('');
  }

  function update(row: number, patch: Partial<Edit>) {
    setEdits((current) => ({ ...current, [row]: { ...current[row], ...patch, row } }));
    setValidated(false);
  }

  async function submit(commit: boolean) {
    setBusy(true); setMessage('');
    try {
      const result = await api<{ rows: GradeImportRow[] }>(`/grades/import/${commit ? 'commit' : 'preview'}`, {
        method: 'POST', body: { csv, edits: Object.values(edits) },
      });
      if (!commit) { setRows(result.rows); setValidated(true); setEditing(undefined); }
      else {
        edit('');
        setMessage(`已导入 ${result.rows.filter((row) => row.status === 'new' || row.status === 'replace').length} 条成绩`);
        grades.reload(); feed.reload();
      }
    } catch (error) { setMessage(describeError(error)); setValidated(false); }
    finally { setBusy(false); }
  }

  return <SectionCard title="导入成绩">
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm font-medium">从 CSV 导入</summary>
      <p className="text-xs text-muted-foreground">必填列为 name、term、score、credits。可选 courseCode、category、retake、instructor、gradeLabel、gradedOn。每批最多 100 条。</p>
      <Input type="file" accept=".csv,text/csv" aria-label="成绩 CSV 文件" disabled={busy} onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try { edit(await file.text()); }
        catch { setMessage('无法读取 CSV 文件，请重新选择。'); }
        event.target.value = '';
      }} />
      <Textarea aria-label="成绩 CSV" placeholder={'name,term,score,credits\n力学,20261,90,4'} disabled={busy} value={csv}
        onChange={(event) => edit(event.target.value)} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={busy || !csv.trim()} onClick={() => void submit(false)}>{rows && !validated ? '重新核对' : '预览导入'}</Button>
        <Button size="sm" disabled={busy || !validated || !rows?.some((row) => row.status === 'new' || row.status === 'replace') ||
          rows.some((row) => row.status === 'conflict' || row.status === 'missing')} onClick={() => void submit(true)}>确认导入</Button>
      </div>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {rows ? <ul className="space-y-2 divide-y text-sm">{rows.map((row) => {
        const chosen = edits[row.row];
        const values = chosen?.grade ?? row.grade ?? row.draft ?? {};
        return <li key={row.row} className="min-w-0 space-y-2 py-2">
          <p>第 {row.row} 行 · {chosen?.skip && !validated ? '待跳过' : statusLabel[row.status]} {values.name} {values.score ?? ''} {row.message}</p>
          {row.existing ? <p className="text-muted-foreground">已有成绩 {row.existing.name} · {row.existing.score} 分 · {row.existing.credits} 学分</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(editing === row.row ? undefined : row.row)}>编辑此行</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => update(row.row, { skip: !chosen?.skip, replaceVersion: undefined })}>
              {chosen?.skip ? '撤销跳过' : row.existing ? '保留已有成绩' : '跳过此行'}
            </Button>
            {row.existingVersion ? <Button size="sm" variant="outline" aria-pressed={chosen?.replaceVersion === row.existingVersion}
              disabled={busy} onClick={() => update(row.row, { skip: false, replaceVersion: row.existingVersion })}>采用导入成绩</Button> : null}
          </div>
          {editing === row.row ? <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
            {([
              ['name', '课程名'], ['term', '学期'], ['score', '分数'], ['credits', '学分'],
              ['courseCode', '课程代码'], ['instructor', '教师'], ['category', '课程类别'],
              ['gradeLabel', '等级'], ['gradedOn', '出分日期'],
            ] as const).map(([field, fieldLabel]) => <Label key={field} className="flex flex-col items-start">
              {fieldLabel}
              <Input value={values[field] ?? ''} aria-label={`第 ${row.row} 行${fieldLabel}`}
                type={field === 'score' || field === 'credits' ? 'number' : field === 'gradedOn' ? 'date' : 'text'} step="any" onChange={(event) => {
                  const input = event.target.value;
                  update(row.row, { grade: { ...values, [field]: field === 'score' || field === 'credits'
                    ? input === '' ? undefined : Number(input) : input }, skip: false, replaceVersion: undefined });
                }} />
            </Label>)}
            <Label><input type="checkbox" checked={values.retake ?? false} onChange={(event) =>
              update(row.row, { grade: { ...values, retake: event.target.checked }, skip: false, replaceVersion: undefined })} />重修</Label>
          </fieldset> : null}
        </li>;
      })}</ul> : null}
    </details>
  </SectionCard>;
}
