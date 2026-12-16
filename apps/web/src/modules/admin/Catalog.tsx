import { useState } from 'react';
import { ArrowLeft, ChevronRight, Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { invalidateResources } from '@/app/query';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { dateTime } from '@/lib/format';
import { CatalogUpdates } from './CatalogUpdates';
import { CompetitionFields, editionSchema, newEdition, type Edition } from './CompetitionFields';
import { actions, adminError, levels, Options, Pager, ResourceState, SearchBox, states, type Kind, type Schema } from './shared';

type Summary = Schema['CatalogSummary'];
type Detail = Schema['CatalogItemDetail'];
const size = 12;
const empty: Detail = { live: null, draft: null, history: [] };
const labels = { competitions: '比赛', curricula: '培养方案', policies: '推免口径' };
const refresh = () => invalidateResources('/admin', '/competitions', '/content', '/home', '/curricula', '/academic');

function Editor({ kind, id, data, navigate, existing }: {
  kind: Kind; id: string; data: Detail; navigate: (id: string | null, replace?: boolean) => void; existing: Summary[];
}) {
  const { api, roles } = useApp();
  const path = `/admin/${kind}${id ? `/${encodeURIComponent(id)}` : ''}`;
  const [changes, setChanges] = useState<{ text: string; version: number }>();
  const [json, setJson] = useState(kind !== 'competitions');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { live, draft, history } = data;
  const liveStatus = String(live?.publication_status ?? live?.status ?? '');
  const version = draft?.version ?? 0;
  const readOnly = (draft !== null && draft.status !== 'draft') || (id === 'general' && kind === 'policies');
  const original = draft?.payload ?? live ?? (kind === 'competitions' ? newEdition() : undefined);
  const text = changes?.text ?? JSON.stringify(original, null, 2) ?? '';
  const edit = (next: string) => { setChanges({ text: next, version: changes?.version ?? version }); setFeedback(''); setError(''); };
  const back = () => { if (!changes || window.confirm('放弃尚未保存的修改？')) navigate(null); };

  function switchToForm() {
    try {
      editionSchema.parse(JSON.parse(text));
      setJson(false); setError('');
    } catch { setError('请先检查比赛 JSON 的格式、来源和节点，或直接提交给服务器校验。'); }
  }

  async function mutate(action: string, auditId?: number) {
    setFeedback(''); setError(''); setBusy(true);
    try {
      let savedID = id;
      if (action === 'draft') {
        const payload: unknown = JSON.parse(text);
        const newID = (payload as Edition | null)?.edition_id ?? (payload as { id?: string } | null)?.id;
        if (!id && existing.some(row => row.id === newID)) { setError('该 ID 已存在，请返回列表编辑原条目。'); return; }
        const result = await api<Schema['CatalogReview']>(path, { method: id ? 'PATCH' : 'POST', body: { payload, version: changes?.version ?? version } });
        savedID = result.id;
      } else {
        await api(`${path}/${action}`, { method: 'POST', body: { version, auditId } });
      }
      await refresh();
      setChanges(undefined); setFeedback(`已完成：${actions[action]}`);
      if (!id) navigate(savedID, true);
    } catch (cause) {
      setError(cause instanceof SyntaxError ? '内容不是有效的 JSON，请检查后重试。' : adminError(cause));
    } finally { setBusy(false); }
  }
  return <div className="grid min-w-0 gap-4">
    <div className="admin-panel">
      <div className="admin-editor-head">
        <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={back}><ArrowLeft />返回列表</Button>
        <h2>{id || `新增${labels[kind]}`}</h2>
        {liveStatus && <span className="admin-tag" data-state={liveStatus}>{states[liveStatus]}</span>}
        {draft && <span className="admin-tag" data-state={draft.status}>{states[draft.status]}</span>}
        {kind === 'competitions' && <fieldset className="admin-segments" aria-label="编辑模式">
          <button type="button" aria-pressed={!json} onClick={switchToForm}>表单</button>
          <button type="button" aria-pressed={json} onClick={() => setJson(true)}>JSON</button>
        </fieldset>}
      </div>
      <form onSubmit={event => { event.preventDefault(); if (!readOnly && !busy) void mutate('draft'); }}>
        <fieldset disabled={busy || readOnly} className="min-w-0">
          {json ? <Textarea className="min-h-96 font-mono text-sm" aria-label="内容 JSON" placeholder="粘贴内容 JSON" value={text} onChange={e => edit(e.target.value)} />
            : <CompetitionFields value={JSON.parse(text) as Edition} locked={!!id} onChange={next => edit(JSON.stringify(next, null, 2))} />}
        </fieldset>
        {live && draft && <details className="p-5 text-sm"><summary>对照线上版本</summary>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-xs">{JSON.stringify(live, null, 2)}</pre>
        </details>}
        <div className="admin-editor-bar">
          {error && <p role="alert">{error}</p>}{feedback && <p role="status">{feedback}</p>}
          {!readOnly && <Button disabled={busy || !text.trim() || (!!draft && !changes)}>保存草稿</Button>}
          {draft?.status === 'draft' && <Button type="button" disabled={busy || !!changes} onClick={() => void mutate('submit')}>提交审核</Button>}
          {draft?.status === 'pending_review' && <Button type="button" disabled={busy} onClick={() => void mutate('approve')}>通过审核</Button>}
          {draft?.status === 'approved' && <Button type="button" disabled={busy} onClick={() => void mutate('publish')}>发布内容</Button>}
          {draft && draft.status !== 'draft' && <Button type="button" variant="outline" disabled={busy} onClick={() => void mutate('reopen')}>退回草稿</Button>}
          {['published', 'cancelled'].includes(liveStatus) && id !== 'general' && <Button type="button" variant="destructive" disabled={busy || !!changes} onClick={() => {
            if (window.confirm('确认下线此条内容？下线后将不再公开展示。')) void mutate('expire');
          }}>下线内容</Button>}
        </div>
      </form>
    </div>
    {history.length > 0 && <section className="admin-panel px-5 pb-2">
      <h2 className="pt-4">操作记录</h2>
      <ul>{history.map(item => <li key={item.id} className="flex flex-wrap items-center gap-3 border-b border-current/10 py-3 text-sm last:border-0">
        <span>{dateTime(item.createdAt)}</span><span>{item.actor}</span><strong>{actions[item.action] ?? item.action}</strong>
        {roles.includes('admin') && ['publish', 'expire', 'rollback'].includes(item.action) &&
          <Button size="sm" variant="outline" className="ml-auto" disabled={busy || !!changes} onClick={() => {
            if (window.confirm('确认恢复此操作之前的线上版本？')) void mutate('rollback', item.id);
          }}>回滚此版本</Button>}
      </li>)}</ul>
    </section>}
  </div>;
}

export function Catalog({ kind, initialStatus }: { kind: Kind; initialStatus: string }) {
  const { api, account } = useApp();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(Object.hasOwn(states, initialStatus) ? initialStatus : '');
  const [level, setLevel] = useState('');
  const [page, setPage] = useState(1);
  const matches = kind === 'competitions';
  const id = params.get('edit');
  const path = `/admin/${kind}`;
  const list = useResource<Schema['CatalogList']>(api, id ? null : path, account?.id);
  const detail = useResource<Detail>(api, id ? `${path}/${encodeURIComponent(id)}` : null, account?.id);
  function navigate(next: string | null, replace = false) {
    const target = new URLSearchParams(params);
    if (next === null) target.delete('edit'); else target.set('edit', next);
    setParams(target, { replace });
    window.scrollTo(0, 0);
  }
  const items = list.data?.items ?? [];
  const drafts = list.data?.drafts ?? [];
  if (id !== null) {
    if ((id && (!detail.data || detail.error)) || (!id && (!list.data || list.error))) return <>
      <Button onClick={() => navigate(null)} variant="outline"><ArrowLeft />返回列表</Button><ResourceState resource={id ? detail : list} />
    </>;
    return <Editor key={id} kind={kind} id={id} data={id ? detail.data ?? empty : empty} existing={[...drafts, ...items]} navigate={navigate} />;
  }
  const live = new Map(items.map(item => [item.id, item]));
  const draftIDs = new Set(drafts.map(item => item.id));
  const rows = [...drafts, ...items.filter(item => !draftIDs.has(item.id))].filter(item => {
    const original = live.get(item.id);
    const title = `${item.id} ${item.title} ${item.edition ?? ''} ${original?.title ?? ''}`;
    return (!status || item.status === status || original?.status === status) && (!level || level === item.level) &&
      title.toLowerCase().includes(search.trim().toLowerCase());
  });
  const current = Math.min(page, Math.ceil(rows.length / size) || 1);
  const options = { ...states };
  if (matches) { delete options.expired; delete options.unverified; } else { delete options.withdrawn; delete options.cancelled; }
  return <div className="grid min-w-0 gap-4">
    <section className="admin-panel">
      <div className="admin-tools">
        <SearchBox label="搜索名称或 ID" value={search} onChange={v => { setSearch(v); setPage(1); }} />
        {matches && <select aria-label="筛选比赛级别" value={level} onChange={e => { setLevel(e.target.value); setPage(1); }}><option value="">全部级别</option><Options values={levels} /></select>}
        <select aria-label="筛选发布状态" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}><option value="">全部状态</option><Options values={options} /></select>
        <Button className="ml-auto" onClick={() => navigate('')}><Plus />新增{labels[kind]}</Button>
      </div>
      <ResourceState resource={list} />
      {list.data && !list.error && <>
        <table className="admin-table" aria-label={`${labels[kind]}列表`}>
          <thead><tr><th>名称 / ID</th>{matches && <><th>届次</th><th>级别</th><th>核实日期</th></>}<th>状态</th><th>操作</th></tr></thead>
          <tbody>{rows.slice((current - 1) * size, current * size).map(item => {
            const original = live.get(item.id);
            return <tr key={item.id}>
              <td><strong>{item.title}</strong><code>{item.id}</code></td>
              {matches && <><td>{item.edition}</td><td>{levels[item.level ?? ''] ?? '—'}</td><td data-label="核实于">{item.verifiedOn}</td></>}
              <td><div className="flex flex-wrap gap-1">
                {original && <span className="admin-tag" data-state={original.status}>{states[original.status] ?? original.status}</span>}
                {draftIDs.has(item.id) && <span className="admin-tag" data-state={item.status}>{states[item.status]}</span>}
              </div></td>
              <td><div className="admin-actions"><button type="button" onClick={() => navigate(item.id)}>查看详情<ChevronRight /></button></div></td>
            </tr>;
          })}</tbody>
        </table>
        {!rows.length && <p className="admin-empty">没有符合条件的{labels[kind]}</p>}
        <Pager total={rows.length} page={current} size={size} onChange={setPage} />
      </>}
    </section>
    <CatalogUpdates kind={kind} onStage={refresh} />
  </div>;
}
