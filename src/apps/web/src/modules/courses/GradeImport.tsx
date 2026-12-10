import { useState } from 'react';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface GradeImportRow {
  row: number;
  grade?: { name: string; score: number };
  status: 'new' | 'duplicate' | 'conflict' | 'missing';
  message?: string;
}

const statusLabel = { new: '新增', duplicate: '重复', conflict: '冲突', missing: '缺失或无效' };

export function GradeImport() {
  const { api, grades, feed } = useApp();
  const [csv, setCSV] = useState('');
  const [rows, setRows] = useState<GradeImportRow[]>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function edit(value: string) {
    setCSV(value);
    setRows(undefined);
    setMessage('');
  }

  async function submit(commit: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const result = await api<{ rows: GradeImportRow[] }>(`/grades/import/${commit ? 'commit' : 'preview'}`, {
        method: 'POST', body: { csv },
      });
      setRows(result.rows);
      if (commit) {
        setMessage(`已导入 ${result.rows.filter((row) => row.status === 'new').length} 条成绩`);
        setRows(undefined);
        setCSV('');
        grades.reload();
        feed.reload();
      }
    } catch (error) { setMessage(describeError(error)); }
    finally { setBusy(false); }
  }

  return <SectionCard title="导入成绩">
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm font-medium">从 CSV 导入</summary>
      <p className="text-xs text-muted-foreground">必填列为 name、term、score、credits。可选 courseCode、category、retake。每批最多 100 条。</p>
      <Input type="file" accept=".csv,text/csv" aria-label="成绩 CSV 文件" disabled={busy} onChange={async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;
        try { edit(await file.text()); }
        catch { setMessage('无法读取 CSV 文件'); }
        event.target.value = '';
      }} />
      <Textarea aria-label="成绩 CSV" placeholder={'name,term,score,credits\n力学,20261,90,4'} disabled={busy} value={csv}
        onChange={(event) => edit(event.target.value)} />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={busy || !csv.trim()} onClick={() => void submit(false)}>预览导入</Button>
        <Button size="sm" disabled={busy || !rows?.some((row) => row.status === 'new') || rows.some((row) => row.status === 'conflict' || row.status === 'missing')}
          onClick={() => void submit(true)}>确认导入</Button>
      </div>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {rows ? <ul className="max-h-60 space-y-1 overflow-y-auto text-sm">{rows.map((row) =>
        <li key={row.row}>第 {row.row} 行 · {statusLabel[row.status]} {row.grade?.name} {row.grade?.score ?? ''} {row.message}</li>)}</ul> : null}
    </details>
  </SectionCard>;
}
