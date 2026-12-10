import { useState } from 'react';
import { useCandidates } from '@/app/ai-candidates';
import { describeError, type Candidate } from '@/app/api';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const labels = {
  interests: '兴趣',
  weeklyHours: '每周投入',
  teamPreference: '组队偏好',
  improveCourses: '想提升的课程',
  target: '目标加权',
  recommendationIntent: '推免意向',
};

function displayValue(field: Candidate['field'], value: Candidate['value'] | undefined) {
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) return '未设置';
  if (Array.isArray(value)) return value.join('、');
  if (typeof value === 'boolean') return value ? '考虑推免' : '暂不考虑推免';
  if (field === 'weeklyHours') return `${value} 小时`;
  return String(value);
}

export function ProfileExtractionSettings({ hasUnsavedEdits }: { hasUnsavedEdits: boolean }) {
  const { api, consent, profileRecord, profileBusy, setExtractionConsent, confirmCandidate } = useApp();
  const { items, error: loadError, refresh, remove } = useCandidates();
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    setStatus(null);
    try {
      await setExtractionConsent(enabled);
      refresh();
      setStatus(enabled ? '已开启画像提取' : '已关闭画像提取');
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setSaving(false);
    }
  };

  const decide = async (item: Candidate, accept: boolean) => {
    setWorking(item.id);
    setError(null);
    setStatus(null);
    try {
      if (accept) await confirmCandidate(item.id);
      else await api(`/profile/candidates/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
      remove(item.id);
      setStatus(accept ? `已更新画像中的${labels[item.field]}` : `已拒绝${labels[item.field]}建议`);
    } catch (cause) {
      setError(describeError(cause));
      refresh();
    } finally {
      setWorking(null);
    }
  };

  return (
    <section id="ai-profile" className="scroll-mt-24">
      <SectionCard title="AI 画像提取">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor="extract-profile">允许从对话提取画像建议</Label>
              <p id="extract-profile-description" className="text-sm text-muted-foreground">
                开启后，后台会分析你发送的消息。你确认建议后，才会更新正式画像。
              </p>
            </div>
            <Switch id="extract-profile" aria-describedby="extract-profile-description" checked={consent?.extractProfile === true}
              disabled={!consent || saving || working !== null} onCheckedChange={(enabled) => void toggle(enabled)} />
          </div>
          {status ? <p role="status" className="text-sm text-muted-foreground">{status}</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          {consent?.extractProfile ? (
            <div className="space-y-3 border-t pt-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium">待确认建议</h3>
                <Button size="sm" variant="outline" onClick={refresh}>刷新</Button>
              </div>
              {loadError ? <p role="alert" className="text-sm text-destructive">{loadError}</p> : null}
              {!items?.length && !loadError ? <p className="text-sm text-muted-foreground">{items ? '暂无待确认建议' : '正在读取建议…'}</p> : null}
              {items?.length && hasUnsavedEdits ? <p className="text-sm text-muted-foreground">请先保存或取消当前画像编辑，再确认建议。</p> : null}
              <ul className="space-y-2">
                {items?.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2">
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-sm font-medium">{labels[item.field]}</p>
                      <p className="text-sm text-muted-foreground">当前 {displayValue(item.field, profileRecord?.[item.field])}</p>
                      <p className="text-sm break-words">建议 {displayValue(item.field, item.value)}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" disabled={saving || working !== null} aria-label={`拒绝${labels[item.field]}建议`} onClick={() => void decide(item, false)}>拒绝</Button>
                      <Button size="sm" disabled={saving || working !== null || profileBusy || hasUnsavedEdits} aria-label={`确认${labels[item.field]}建议`} onClick={() => void decide(item, true)}>确认</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </SectionCard>
    </section>
  );
}
