import { useState } from 'react';
import { useApp } from '@/app/store';
import { DisclosureSummary } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { adminError, type Kind } from './shared';

export function CatalogUpdates({ kind, onStage }: { kind: Kind; onStage: () => void }) {
  const { api } = useApp();
  const [files, setFiles] = useState<unknown[]>([]);
  const [hash, setHash] = useState('');
  const [items, setItems] = useState<{ id: string; action: string; fields?: string[]; college?: string; major?: string; cohort?: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const labels: Record<string, string> = { new: '新增', update: '变更', unchanged: '无变化', existing_draft: '已有草稿' };
  async function update(commit: boolean) {
    setBusy(true); setMessage(commit ? '正在生成草稿…' : '正在核对内容…');
    try {
      const result = await api<{ previewHash: string; items: typeof items }>('/admin/updates', {
        method: 'POST', body: { kind, files, commit, previewHash: hash },
      });
      setItems(result.items);
      setHash(commit ? '' : result.previewHash);
      if (commit) { setMessage('已生成待提交的草稿'); onStage(); }
      else setMessage(`已核对 ${result.items.length} 条内容`);
    } catch (cause) { setMessage(adminError(cause)); }
    finally { setBusy(false); }
  }
  return <div className="admin-panel p-4">
    <details className="space-y-2">
      <DisclosureSummary>导入并预览差异</DisclosureSummary>
      <p className="text-xs text-muted-foreground">上传已核对的 JSON 或培养方案合并包。导入先生成草稿，之后逐条审核发布。</p>
      <Input type="file" accept=".json,application/json" multiple aria-label="内容文件" disabled={busy} onChange={async (event) => {
        const selected = Array.from(event.target.files ?? []);
        setHash(''); setFiles([]); setItems([]); setMessage('');
        setBusy(true);
        try {
          if (selected.reduce((size, file) => size + file.size, 0) > 16 * 1024 * 1024) throw new Error('文件总大小超过 16 MiB');
          const values: unknown[] = [];
          for (const file of selected) {
            const data = JSON.parse(await file.text()) as unknown;
            const group = data && typeof data === 'object' ? (data as Record<string, unknown>)[kind] : undefined;
            if (Array.isArray(group)) values.push(...group);
            else if (Array.isArray(data)) values.push(...data);
            else values.push(data);
          }
          setFiles(values);
        } catch (cause) { setMessage(cause instanceof Error ? cause.message : '无法读取内容文件'); }
        finally { setBusy(false); }
      }} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!files.length || busy} onClick={() => void update(false)}>预览差异</Button>
        <Button size="sm" disabled={!hash || busy || items.some((item) => item.action === 'existing_draft')} onClick={() => void update(true)}>生成草稿</Button>
      </div>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {items.length ? <ul className="max-h-48 divide-y overflow-auto text-sm">{items.map((item) => <li key={item.id} className="break-words py-1">
        <p>{item.id} {labels[item.action]}{item.college ? ` ${item.college}` : ''}{item.major ? ` ${item.major}` : ''}{item.cohort ? ` ${item.cohort}` : ''}</p>
        {item.fields?.length ? <p className="text-xs text-muted-foreground">变更字段 {item.fields.join('、')}</p> : null}
      </li>)}</ul> : null}
    </details>
  </div>;
}
