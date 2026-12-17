import { useState } from 'react';
import { useNavigate } from 'react-router';
import { describeError } from '@/app/api';
import { useApp } from '@/app/store';
import { DisclosureSummary, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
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

  return <SectionCard title="个人数据" actions={<Button size="sm" variant="outline" disabled={busy} onClick={() => void saveFile()}>{busy ? '正在导出…' : '导出数据'}</Button>}>
    <p className="mb-4 rounded-sm border-l-2 border-line-strong bg-paper px-4 py-3 text-sm leading-6 text-ink-2">
      <strong className="font-semibold text-ink">个人信息使用声明：</strong>本平台仅将您的个人信息用于提供课程管理、竞赛推荐、学业规划及星伴问答等服务，并仅在实现上述服务所必需且经您授权的范围内处理。除法律法规另有规定或经您明确授权外，本平台不会向任何第三方提供您的个人信息，亦不会将其用于商业广告、营销推广或出售。您的成绩、课表、画像及对话信息不会记入通用应用日志或统计分析。
    </p>
    <details className="space-y-3 rounded-md border border-line p-3">
      <DisclosureSummary>删除数据或注销账号</DisclosureSummary>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void clear(); }}>
        <div className="space-y-1.5">
          <Label htmlFor="personal-delete-scope">删除范围</Label>
          <FieldSelect id="personal-delete-scope" label="删除范围" value={scope} disabled={busy} className="max-w-sm"
            onChange={(next) => { setScope(next as Scope); setConfirmation(''); setNotice(''); }}
            options={Object.entries(deleteScopes).map(([value, label]) => ({ value, label }))} />
        </div>
        <p className="text-sm text-destructive-ink">
          {scope === 'account' ? '注销后账号和全部数据一起删除，无法恢复。' : `删除后「${deleteScopes[scope]}」无法恢复，建议先导出。`}
        </p>
        <Label className="flex flex-col items-start">输入「{required}」后执行
          <Input value={confirmation} disabled={busy} onChange={(event) => setConfirmation(event.target.value)} />
        </Label>
        <Button variant="destructive" disabled={busy || confirmation !== required}>{scope === 'account' ? '注销账号' : '删除所选数据'}</Button>
      </form>
    </details>
    {error ? <p role="alert" className="mt-2 text-sm">{error}</p> : null}
    {notice ? <p role="status" className="mt-2 text-sm">{notice}</p> : null}
  </SectionCard>;
}
