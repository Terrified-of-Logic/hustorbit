import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { DisclosureSummary, PageHeader, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { dateTime } from '@/lib/format';
import { leadStatuses, type CompetitionLead } from '@/modules/competitions/CompetitionLeads';

const kinds = { competitions: '竞赛内容', curricula: '培养方案', policies: '推免口径' };
type Kind = keyof typeof kinds;
type Summary = { id: string; status: string; title: string };
type CatalogAudit = { id: number; actor: string; action: string; kind: string; entityId: string; createdAt: string };
type CatalogDetail = { live: { status?: string; publication_status?: string } | null; draft: { payload: object; status: string; version: number } | null; history: CatalogAudit[] };
const states: Record<string, string> = { draft: '草稿', pending_review: '待审核', approved: '已审核',
  published: '已发布', cancelled: '已取消', expired: '已下线', withdrawn: '已下线', unverified: '未审核' };
const actions: Record<string, string> = {
  draft: '保存草稿', submit: '提交审核', approve: '通过审核', reopen: '退回草稿', publish: '发布内容', expire: '下线内容',
  rollback: '回滚版本', review: '处理线索',
};

function CatalogEditor({ kind, id, onChange }: { kind: Kind; id: string; onChange: () => void }) {
  const { api, account, roles } = useApp();
  const path = `/admin/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`;
  const details = useResource<CatalogDetail>(api, id ? path : null, account?.id);
  const [draft, setDraft] = useState<string>();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const live = details.data?.live;
  const review = details.data?.draft;
  const liveStatus = live?.publication_status ?? live?.status;
  const visible = liveStatus === 'published' || liveStatus === 'cancelled';
  const version = review?.version ?? 0;
  const text = draft ?? (review || live ? JSON.stringify(review?.payload ?? live, null, 2) : '');
  const editable = !review || review.status === 'draft';

  async function mutate(action: string, auditId?: number) {
    setFeedback('');
    setBusy(true);
    try {
      if (action === 'draft') {
        let payload: unknown;
        try { payload = JSON.parse(text); }
        catch { throw new Error('内容不是有效的 JSON。'); }
        await api(path, { method: id ? 'PATCH' : 'POST', body: { payload, version } });
      } else {
        await api(`${path}/${action}`, { method: 'POST', body: { version, auditId } });
      }
      setDraft(undefined);
      setFeedback(`已完成：${actions[action]}`);
      details.reload(); onChange();
    } catch (cause) { setFeedback(cause instanceof SyntaxError ? cause.message : cause instanceof Error && cause.name === 'Error' && action === 'draft'
      ? cause.message : describeError(cause)); }
    finally { setBusy(false); }
  }

  if (details.loading) return <p role="status">正在读取内容…</p>;
  if (details.error) return <p role="alert">{details.error} <Button size="sm" onClick={details.reload}>重试</Button></p>;
  return <SectionCard title={id || '新增内容草稿'} description={review ? states[review.status] : liveStatus ? states[liveStatus] : undefined}>
    <div className="space-y-3">
      <Label className="flex flex-col items-start">内容 JSON
        <Textarea aria-label="内容 JSON" className="min-h-56 font-mono text-xs" value={text} readOnly={!editable || id === 'general'}
          onChange={(event) => setDraft(event.target.value)} />
      </Label>
      {live && review ? <details className="min-w-0">
        <DisclosureSummary>查看线上版本以便对照</DisclosureSummary>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md border p-2 text-xs">{JSON.stringify(live, null, 2)}</pre>
      </details> : null}
      <div className="flex flex-wrap gap-2">
        {editable && id !== 'general' ? <Button size="sm" disabled={busy || !text.trim()} onClick={() => void mutate('draft')}>保存草稿</Button> : null}
        {review?.status === 'draft' ? <Button size="sm" variant="outline" disabled={busy || draft !== undefined} onClick={() => void mutate('submit')}>提交审核</Button> : null}
        {review?.status === 'pending_review' ? <Button size="sm" disabled={busy} onClick={() => void mutate('approve')}>通过审核</Button> : null}
        {review?.status === 'approved' ? <Button size="sm" disabled={busy} onClick={() => void mutate('publish')}>发布内容</Button> : null}
        {review && review.status !== 'draft' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate('reopen')}>退回草稿</Button> : null}
        {visible && id !== 'general' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => {
          if (window.confirm('确认下线此条内容？')) void mutate('expire');
        }}>下线内容</Button> : null}
      </div>
      {feedback ? <p role="status" className="text-sm">{feedback}</p> : null}
      {details.data?.history.length ? <ul className="divide-y">{details.data.history.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between py-2 text-sm">
        <span>{item.actor} {actions[item.action] ?? item.action} {dateTime(item.createdAt)}</span>
        {roles.includes('admin') && ['publish', 'expire', 'rollback'].includes(item.action) ?
          <Button size="sm" variant="outline" disabled={busy} onClick={() => {
            if (window.confirm('确认恢复此操作之前的线上版本？')) void mutate('rollback', item.id);
          }}>回滚此版本</Button> : null}
      </li>)}</ul> : null}
    </div>
  </SectionCard>;
}

function CatalogUpdates({ kind, onStage }: { kind: Kind; onStage: () => void }) {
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
    } catch (cause) { setMessage(describeError(cause)); }
    finally { setBusy(false); }
  }
  return <SectionCard title="数据更新">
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
  </SectionCard>;
}

function LeadReview({ item, refresh }: { item: CompetitionLead; refresh: () => void }) {
  const { api } = useApp();
  const [status, setStatus] = useState(item.status);
  const [reply, setReply] = useState(item.reply ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className="space-y-2 border-b py-3" onSubmit={async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try { await api(`/admin/leads/${encodeURIComponent(item.id)}`, { method: 'PUT', body: { status, reply } }); refresh(); }
    catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }}>
    <p><a className="underline" href={item.url} target="_blank" rel="noreferrer">{item.title}</a></p>
    <p className="text-sm">{item.description}</p>
    <div className="flex flex-wrap gap-2">
      <FieldSelect className="w-auto min-w-28" label="处理状态" value={status} disabled={busy}
        onChange={(next) => setStatus(next as CompetitionLead['status'])}
        options={Object.entries(leadStatuses).map(([value, label]) => ({ value, label }))} />
      <Input className="min-w-24 flex-1" aria-label="回复线索" maxLength={500} value={reply} onChange={(event) => setReply(event.target.value)} disabled={busy} />
      <Button size="sm" disabled={busy}>保存处理结果</Button>
    </div>
    {error ? <p role="alert">{error}</p> : null}
  </form>;
}

export function AdminPage() {
  const { roles, account, api } = useApp();
  const allowed = roles.includes('operator') || roles.includes('admin');
  const [kind, setKind] = useState<Kind | 'leads' | 'audit'>('competitions');
  const [id, setID] = useState<string>();
  const [filter, setFilter] = useState('');
  const list = useResource<{ items: Summary[]; drafts: Summary[] }>(api, allowed && kind in kinds ? `/admin/${kind}` : null, account?.id);
  const leads = useResource<{ items: CompetitionLead[] }>(api, allowed && kind === 'leads' ? '/admin/leads' : null, account?.id);
  const audit = useResource<{ items: CatalogAudit[] }>(api, allowed && kind === 'audit' ? '/admin/audit' : null, account?.id);
  if (!allowed) return <SectionCard title="运营后台"><p role="alert">需要运营权限。请联系管理员。</p></SectionCard>;
  const active = kind === 'leads' ? leads : kind === 'audit' ? audit : list;
  const visible = (items: Summary[]) => items.filter((item) => `${item.title} ${item.id}`.toLowerCase().includes(filter.trim().toLowerCase()));
  return <div className="space-y-6">
    <PageHeader title="运营后台" icon={<SlidersHorizontal />} />
    <div role="group" aria-label="运营模块" className="flex flex-wrap gap-2">
      {Object.entries({ ...kinds, leads: '学生线索', audit: '审计记录' }).map(([key, label]) => <Button key={key} size="sm"
        variant="choice" aria-pressed={kind === key} onClick={() => { setKind(key as typeof kind); setID(undefined); setFilter(''); }}>{label}</Button>)}
    </div>
    {active.loading ? <p role="status">正在读取运营数据…</p> : null}
    {active.error ? <p role="alert">{active.error} <Button size="sm" onClick={active.reload}>重试</Button></p> : null}
    {kind === 'leads' ? <SectionCard title="学生线索">
      {leads.data?.items.length === 0 ? <p className="text-sm">暂无学生线索</p> : null}
      {leads.data?.items.map((item) => <LeadReview key={item.id} item={item} refresh={leads.reload} />)}
    </SectionCard> : kind === 'audit' ? <SectionCard title="审计记录"><ul className="divide-y">
      {(audit.data?.items ?? []).map((item) => <li key={item.id} className="break-words py-2 text-sm">
        {dateTime(item.createdAt)} {item.actor} {actions[item.action] ?? item.action} {item.entityId}
      </li>)}
    </ul></SectionCard> : <>
      <div className="space-y-3">
        <CatalogUpdates key={kind} kind={kind} onStage={list.reload} />
        <div className={id !== undefined ? "workspace-split workspace-split-reverse" : undefined}>
          <SectionCard title={kinds[kind]} actions={<Button size="sm" onClick={() => setID('')}>新增草稿</Button>}>
            <Input className="border-0" aria-label="搜索内容" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="按名称或 ID 搜索" />
            <ul className="mt-2 max-h-72 divide-y overflow-auto">
              {[...visible(list.data?.drafts ?? []), ...visible(list.data?.items ?? [])].map((item, index) => <li key={`${item.id}:${index}`} className="flex items-center justify-between gap-2 py-2 text-sm">
                <span className="min-w-0 break-words">{item.title} {states[item.status] ?? item.status}</span>
                <Button size="sm" variant="outline" onClick={() => setID(item.id)}>查看内容</Button>
              </li>)}
            </ul>
          </SectionCard>
          {id !== undefined ? <CatalogEditor key={`${kind}:${id}`} kind={kind} id={id} onChange={list.reload} /> : null}
        </div>
      </div>
    </>}
  </div>;
}
