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
const REQUIRED_COLUMNS = 'name（课程名）、term（学期）、score（分数）、credits（学分）';
const OPTIONAL_COLUMNS = 'courseCode、category、retake、instructor、gradeLabel、gradedOn';

export function GradeImport({ onManualEntry }: { onManualEntry: () => void }) {
  const { api, grades, feed } = useApp();
  const [csv, setCSV] = useState('');
  const [rows, setRows] = useState<GradeImportRow[]>();
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState(false);

  /** 预览结果 + 当前编辑 = 现在提交会发生什么；编辑后不再需要「重新核对」才能提交。 */
  const resolved = (rows ?? []).map((row) => {
    const edit = edits[row.row];
    if (edit?.skip) return { ...row, status: 'skipped' as const };
    if (edit?.replaceVersion) return { ...row, status: 'replace' as const };
    return edit?.grade ? { ...row, grade: { ...(row.grade ?? row.draft ?? {}), ...edit.grade } as Grade } : row;
  });
  const importable = resolved.filter((row) => row.status === 'new' || row.status === 'replace');
  const blocking = resolved.filter((row) => row.status === 'conflict' || row.status === 'missing');
  const canCommit = Boolean(rows) && importable.length > 0 && blocking.length === 0;

  function reset() {
    setRows(undefined);
    setEdits({});
    setMessage('');
  }

  function update(row: number, patch: Partial<Edit>) {
    setEdits((current) => ({ ...current, [row]: { ...current[row], ...patch, row } }));
  }

  async function preview() {
    setBusy(true); setMessage('');
    try {
      const result = await api<{ rows: GradeImportRow[] }>('/grades/import/preview', { method: 'POST', body: { csv, edits: Object.values(edits) } });
      setRows(result.rows);
      setEdits({});
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }

  async function commit() {
    setBusy(true); setMessage('');
    try {
      const result = await api<{ rows: GradeImportRow[] }>('/grades/import/commit', { method: 'POST', body: { csv, edits: Object.values(edits) } });
      setCSV('');
      reset();
      setMessage(`已导入 ${result.rows.filter((row) => row.status === 'new' || row.status === 'replace').length} 条成绩`);
      grades.reload(); feed.reload();
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }

  return <SectionCard title="成绩录入" actions={<div className="flex flex-wrap gap-2">
    <Button size="sm" variant="outline" onClick={onManualEntry}>手动录入</Button>
    <Button size="sm" variant="outline" aria-expanded={expanded} aria-controls="grade-csv-import" onClick={() => setExpanded(!expanded)}>
      {expanded ? '收起 CSV 导入' : 'CSV 导入'}
    </Button>
  </div>}>
    <div id="grade-csv-import" className="space-y-3" hidden={!expanded}>
      <details className="space-y-1 text-sm">
        <summary className="cursor-pointer">CSV 格式要求</summary>
        <p className="text-muted-foreground">必填列：{REQUIRED_COLUMNS}</p>
        <p className="text-muted-foreground">可选列：{OPTIONAL_COLUMNS}</p>
        <p className="text-muted-foreground">每批最多 100 条。</p>
      </details>
      <Label className="flex-col items-start">选择 CSV 文件
        <input type="file" accept=".csv,text/csv" disabled={busy} className="text-sm" onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          try { setCSV(await file.text()); reset(); }
          catch { setMessage('无法读取 CSV 文件，请重新选择。'); }
          event.target.value = '';
        }} />
      </Label>
      <Textarea aria-label="成绩 CSV" className="max-h-40 min-h-16 resize-y" rows={2} placeholder={'name,term,score,credits\n力学,20261,90,4'}
        disabled={busy} value={csv} onChange={(event) => { setCSV(event.target.value); reset(); }} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" disabled={busy || !csv.trim()} onClick={() => void preview()}>核对</Button>
        <Button disabled={busy || !canCommit} onClick={() => void commit()}>导入 {importable.length} 条</Button>
        {rows && blocking.length > 0 ? <p role="status" className="text-sm text-warning-ink">还有 {blocking.length} 行冲突或无效，处理后才能导入</p> : null}
        {message ? <p role="status" className="text-sm">{message}</p> : null}
      </div>

      {rows ? <ul className="divide-y text-sm">{resolved.map((row) => {
        const edit = edits[row.row];
        const values = { ...(row.grade ?? row.draft ?? {}), ...(edit?.grade ?? {}) };
        const editing = edit?.grade !== undefined;
        return <li key={row.row} className="space-y-2 py-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-muted-foreground tabular">第 {row.row} 行</span>
            <strong>{values.name || '—'}</strong>
            <span className="text-muted-foreground tabular">{values.term} · {values.score ?? '—'} 分 · {values.credits ?? '—'} 学分</span>
            <span className={row.status === 'conflict' || row.status === 'missing' ? 'text-destructive' : 'text-muted-foreground'}>{statusLabel[row.status]}</span>
            {row.message ? <span className="text-destructive">{row.message}</span> : null}
          </div>
          {row.existing ? <p className="text-muted-foreground tabular">已有：{row.existing.name} · {row.existing.score} 分 · {row.existing.credits} 学分</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => update(row.row, editing ? { grade: undefined } : { grade: {}, skip: false, replaceVersion: undefined })}>
              {editing ? '收起' : '修改'}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => update(row.row, { skip: !edit?.skip, replaceVersion: undefined, grade: undefined })}>
              {edit?.skip ? '撤销跳过' : row.existing ? '保留已有成绩' : '跳过此行'}
            </Button>
            {row.existingVersion ? <Button size="sm" variant="outline" aria-pressed={edit?.replaceVersion === row.existingVersion}
              onClick={() => update(row.row, { skip: false, replaceVersion: edit?.replaceVersion === row.existingVersion ? undefined : row.existingVersion })}>
              采用导入成绩
            </Button> : null}
          </div>
          {editing ? <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-2">
            {([['name', '课程名'], ['score', '分数'], ['credits', '学分'], ['term', '学期']] as const).map(([field, fieldLabel]) => <Label key={field} className="flex flex-col items-start">
              {fieldLabel}
              <Input value={values[field] ?? ''} aria-label={`第 ${row.row} 行${fieldLabel}`}
                type={field === 'score' || field === 'credits' ? 'number' : 'text'} step="any" onChange={(event) => {
                  const input = event.target.value;
                  update(row.row, { grade: { ...values, [field]: field === 'score' || field === 'credits'
                    ? input === '' ? undefined : Number(input) : input }, skip: false, replaceVersion: undefined });
                }} />
            </Label>)}
          </fieldset> : null}
        </li>;
      })}</ul> : null}
    </div>
  </SectionCard>;
}
