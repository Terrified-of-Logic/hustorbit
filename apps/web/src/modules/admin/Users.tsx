import { useEffect, useState } from 'react';
import { Ban, CircleCheck, UserCog } from 'lucide-react';
import { ApiError } from '@/app/api';
import { invalidateResources } from '@/app/query';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';
import { adminError, Options, Pager, ResourceState, roles, SearchBox, type Schema } from './shared';

type User = Schema['AdminUser'];
type Selection = { user: User; field: 'role' | 'disabled' };
const date = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const roleHint = {
  student: '只能使用学生工作区，无法访问管理后台。',
  operator: '可以查看统计、维护公共内容、审核发布和处理学生线索。',
  admin: '可管理其他账号、授予管理员权限，并可回滚已发布的内容。',
};

function ManageDialog({ selection: { user, field }, close }: { selection: Selection; close: (message?: string) => void }) {
  const { api } = useApp();
  const [role, setRole] = useState(user.role);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const changeRole = field === 'role';
  const action = changeRole ? '调整角色' : user.disabled ? '启用账号' : '停用账号';
  async function apply() {
    setBusy(true); setError('');
    try {
      await api(`/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'PATCH', body: { version: user.version, ...(changeRole ? { role } : { disabled: !user.disabled }) },
      });
      await invalidateResources('/admin');
      close(changeRole ? `已将 ${user.nickname} 设为${roles[role]}` : `已${user.disabled ? '启用' : '停用'} ${user.nickname} 的账号`);
    } catch (cause) {
      if (cause instanceof ApiError && [404, 409].includes(cause.status)) {
        await invalidateResources('/admin/users'); close('账号信息已变化，请重新选择用户。');
      } else setError(adminError(cause));
    } finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !busy) close(); }}>
    <DialogContent className="admin-dialog" showCloseButton={!busy}>
      <DialogTitle>{action}</DialogTitle>
      <DialogDescription>{user.nickname} · {roles[user.role]}<br />{user.id}</DialogDescription>
      {changeRole && <label className="grid gap-2">新角色
        <select value={role} disabled={busy} onChange={e => setRole(e.target.value as User['role'])}><Options values={roles} /></select>
        <span>{roleHint[role]}</span>
      </label>}
      <p>{changeRole ? '变更后，用户需重新登录。' : user.disabled ? '恢复后，用户可重新登录，原有数据不变。' : '用户将立即退出，停用期间无法登录。已有数据不会被删除。'}</p>
      {error && <p role="alert" className="text-destructive-ink">{error}</p>}
      <DialogFooter>
        <Button variant="outline" disabled={busy} onClick={() => close()}>取消</Button>
        <Button variant={!changeRole && !user.disabled ? 'destructive' : 'default'} disabled={busy || (changeRole && role === user.role)} onClick={apply}>
          {busy ? '正在保存…' : changeRole ? `确认设为${roles[role]}` : `确认${action}`}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

export function Users() {
  const { account, api } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState({ q: '', role: '', status: '', page: 1 });
  const [selection, setSelection] = useState<Selection>();
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (search.trim() === filter.q) return;
    const timer = window.setTimeout(() => setFilter(previous => ({ ...previous, q: search.trim(), page: 1 })), 250);
    return () => window.clearTimeout(timer);
  }, [search, filter.q]);
  const params = new URLSearchParams({ ...filter, page: String(filter.page), pageSize: '15' });
  const list = useResource<Schema['AdminUserList']>(api, `/admin/users?${params}`, account?.id);
  const data = list.data;
  const waiting = list.stale || search.trim() !== filter.q;
  // A role or status change can remove the only matching account from the last page.
  useEffect(() => {
    if (waiting || !data) return;
    const last = Math.max(1, Math.ceil(data.total / data.pageSize));
    if (data.page > last) setFilter(previous => ({ ...previous, page: last }));
  }, [data, waiting]);
  return <section className="admin-panel">
    <div className="admin-tools">
      <SearchBox label="搜索昵称、账号 ID、学院或专业" value={search} onChange={setSearch} />
      <select aria-label="筛选角色" value={filter.role} onChange={e => setFilter({ ...filter, role: e.target.value, page: 1 })}>
        <option value="">全部角色</option><Options values={roles} />
      </select>
      <select aria-label="筛选账号状态" value={filter.status} onChange={e => setFilter({ ...filter, status: e.target.value, page: 1 })}>
        <option value="">全部状态</option><option value="active">正常</option><option value="disabled">已停用</option>
      </select>
    </div>
    {message && <p className="admin-notice" role="status">{message}</p>}
    <ResourceState resource={list} />
    {data && !list.error && <>
      <table aria-label="用户列表" aria-busy={waiting} className="admin-table">
        <thead><tr><th>用户</th><th>学院 / 专业</th><th>角色</th><th>状态</th><th>注册 / 最近登录</th><th>操作</th></tr></thead>
        <tbody>{data.items.map(user => <tr key={user.id}>
          <td><strong>{user.nickname}</strong>{user.id === account?.id && <span className="text-xs text-ink-2">（我）</span>}<code title={user.id}>{user.id}</code></td>
          <td>{user.college || '未填画像'}<small>{user.major}</small></td>
          <td data-label="角色">{roles[user.role]}</td>
          <td><span className="admin-tag" data-state={user.disabled ? 'disabled' : 'active'}>{user.disabled ? '已停用' : '正常'}</span></td>
          <td data-label="注册 / 最近登录">{date.format(new Date(user.createdAt))}<small>{user.lastLoginAt ? date.format(new Date(user.lastLoginAt)) : '暂无登录记录'}</small></td>
          <td>{user.id === account?.id ? <span className="text-muted-foreground">当前账号</span> : <div className="admin-actions">
            <button type="button" disabled={waiting} onClick={() => { setMessage(''); setSelection({ user, field: 'role' }); }}><UserCog />调整角色</button>
            <button type="button" disabled={waiting} className={user.disabled ? '' : 'admin-danger'} onClick={() => { setMessage(''); setSelection({ user, field: 'disabled' }); }}>
              {user.disabled ? <CircleCheck /> : <Ban />}{user.disabled ? '启用' : '停用'}
            </button>
          </div>}</td>
        </tr>)}</tbody>
      </table>
      {!data.items.length && <p className="admin-empty">没有符合条件的用户</p>}
      <Pager total={data.total} page={data.page} size={data.pageSize} onChange={page => setFilter({ ...filter, page })} />
    </>}
    {selection && <ManageDialog selection={selection} close={note => { setSelection(undefined); setMessage(note ?? ''); }} />}
  </section>;
}
