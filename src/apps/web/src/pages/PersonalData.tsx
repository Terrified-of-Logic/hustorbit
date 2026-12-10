import { useState } from 'react';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const deleteScopes = {
  grades: '已确认成绩',
  plans: '个人备战任务与进度',
  scenarios: '推演场景',
  conversations: '对话及待确认画像建议',
  'profile-fields': '画像偏好与历史值',
  account: '整个账号',
};

type Scope = keyof typeof deleteScopes;

export function PersonalData() {
  const { api, logout, refreshWorkspace, refreshAccount, localData } = useApp();
  const navigate = useNavigate();
  const [scope, setScope] = useState<Scope>('grades');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const required = scope === 'account' ? '注销账号' : '确认删除';

  async function saveFile() {
    setBusy(true);
    setError('');
    try {
      const records = await api<Record<string, unknown>>('/me/data/export');
      const data = localData.manualCourses.length ? { ...records, browserCourses: localData.manualCourses } : records;
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'hustorbit-data.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  async function clear() {
    if (confirmation !== required) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await api(scope === 'account' ? '/me' : `/me/data/${scope}`, { method: 'DELETE' });
      refreshWorkspace(scope);
      if (scope === 'account') {
        logout();
        navigate('/auth', { replace: true });
      } else {
        if (scope === 'profile-fields') await refreshAccount();
        setConfirmation('');
        setNotice(`已删除${deleteScopes[scope]}`);
      }
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  return <SectionCard title="个人数据" actions={<Button size="sm" variant="outline" disabled={busy} onClick={() => void saveFile()}>导出数据</Button>}>
    <details className="space-y-3">
      <summary className="cursor-pointer text-sm">删除数据或注销账号</summary>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void clear(); }}>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="personal-delete-scope">删除范围</Label>
          <select id="personal-delete-scope" className="max-w-full rounded border bg-background p-2" value={scope} disabled={busy}
            onChange={(event) => { setScope(event.target.value as Scope); setConfirmation(''); setNotice(''); }}>
            {Object.entries(deleteScopes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        <Label className="flex flex-col items-start">输入「{required}」后执行
          <Input value={confirmation} disabled={busy} onChange={(event) => setConfirmation(event.target.value)} />
        </Label>
        <Button size="sm" variant="destructive" disabled={busy || confirmation !== required}>{scope === 'account' ? '注销账号' : '删除所选数据'}</Button>
      </form>
    </details>
    {error ? <p role="alert" className="mt-2 text-sm">{error}</p> : null}
    {notice ? <p role="status" className="mt-2 text-sm">{notice}</p> : null}
  </SectionCard>;
}
