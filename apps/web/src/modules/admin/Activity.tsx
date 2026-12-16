import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { invalidateResources } from '@/app/query';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { dateTime } from '@/lib/format';
import { leadStatuses, type CompetitionLead } from '@/app/competition-leads';
import { actions, adminError, kinds, Options, Pager, ResourceState, SearchBox, type Schema } from './shared';

function LeadReview({ item, onSaved }: { item: CompetitionLead; onSaved: () => void }) {
  const { api } = useApp();
  const [status, setStatus] = useState<string>(item.status);
  const [reply, setReply] = useState(item.reply ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className="admin-lead" onSubmit={async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api(`/admin/leads/${encodeURIComponent(item.id)}`, { method: 'PUT', body: { status, reply } });
      await invalidateResources('/admin'); onSaved();
    } catch (cause) { setError(adminError(cause)); }
    finally { setBusy(false); }
  }}>
    <div className="flex items-center gap-3">
      <span className="admin-tag">{item.kind === 'new' ? '新增比赛' : '纠错'}</span>
      <a href={item.url} target="_blank" rel="noreferrer" className="font-semibold text-brand">{item.title} <ExternalLink className="inline" size={15} /></a>
    </div>
    <p>{item.description}</p>
    <div className="flex flex-wrap gap-2">
      <select aria-label="处理状态" value={status} disabled={busy} onChange={event => setStatus(event.target.value)}><Options values={leadStatuses} /></select>
      <Input className="min-w-36 flex-1" aria-label="回复线索" placeholder="填写处理回复" maxLength={500} value={reply} onChange={event => setReply(event.target.value)} disabled={busy} />
      <Button disabled={busy}>保存处理结果</Button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}

const pageSize = 12;
export function Leads({ initialStatus }: { initialStatus: string }) {
  const { account, api } = useApp();
  const [status, setStatus] = useState(Object.hasOwn(leadStatuses, initialStatus) ? initialStatus : '');
  const [page, setPage] = useState(1);
  const [saved, setSaved] = useState('');
  const list = useResource<{ items: CompetitionLead[] }>(api, '/admin/leads', account?.id);
  const rows = list.data?.items.filter(item => !status || item.status === status) ?? [];
  const current = Math.min(page, Math.ceil(rows.length / pageSize) || 1);
  return <section className="admin-panel">
    <div className="admin-tools">
      <select aria-label="筛选处理状态" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">全部状态</option><Options values={leadStatuses} /></select>
      {saved && <span role="status">已保存「{saved}」的处理结果</span>}
    </div>
    <ResourceState resource={list} />
    {list.data && !list.error && <>
      {rows.slice((current - 1) * pageSize, current * pageSize).map(item => <LeadReview key={`${item.id}:${item.status}:${item.reply}`} item={item} onSaved={() => setSaved(item.title)} />)}
      {!rows.length && <p className="admin-empty">暂无相关线索</p>}
      <Pager total={rows.length} page={current} size={pageSize} onChange={setPage} />
    </>}
  </section>;
}

export function Audit({ isAdmin }: { isAdmin: boolean }) {
  const { account, api } = useApp();
  const [kind, setKind] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const labels: Record<string, string> = { ...kinds, leads: '学生线索', ...(isAdmin ? { users: '用户管理' } : {}) };
  const list = useResource<Schema['CatalogAuditList']>(api, `/admin/audit?kind=${kind}`, account?.id);
  const rows = list.data?.items.filter(item => [item.actor, item.entityId, actions[item.action] ?? item.action].join(' ').toLowerCase().includes(query.trim().toLowerCase())) ?? [];
  return <section className="admin-panel">
    <div className="admin-tools">
      <SearchBox label="搜索操作人、操作或对象 ID" value={query} onChange={v => { setQuery(v); setPage(1); }} />
      <select aria-label="筛选日志类型" value={kind} onChange={e => { setKind(e.target.value); setPage(1); }}><option value="">全部模块</option><Options values={labels} /></select>
      <span>仅展示最近 100 条</span>
    </div>
    <ResourceState resource={list} />
    {list.data && !list.error && <>
      <table className="admin-table" aria-label="操作日志" aria-busy={list.stale}>
        <thead><tr><th>时间</th><th>操作人</th><th>模块</th><th>操作</th><th>对象 ID</th></tr></thead>
        <tbody>{rows.slice((page - 1) * pageSize, page * pageSize).map(item => <tr key={item.id}>
          <td>{dateTime(item.createdAt)}</td><td data-label="操作人">{item.actor}</td><td>{labels[item.kind] ?? item.kind}</td>
          <td>{actions[item.action] ?? item.action}</td><td className="font-mono">{item.entityId}</td>
        </tr>)}</tbody>
      </table>
      {!rows.length && <p className="admin-empty">暂无相关操作记录</p>}
      <Pager total={rows.length} page={page} size={pageSize} onChange={setPage} />
    </>}
  </section>;
}
