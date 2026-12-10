import { useState } from 'react';
import { Link } from 'react-router';
import { describeError, type NotificationKind, type StudentNotification } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { PageHeader, SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { dateTime } from '@/lib/format';

export const notificationLabels: Record<NotificationKind, string> = {
  favorite_deadline_soon: '收藏比赛临期',
  deadline_changed: '官方节点变更',
  recognition_changed: '学院认定变更',
  task_due: '备战任务到期',
};

export function notificationLink(kind: NotificationKind, id: string) {
  return kind === 'task_due' || kind === 'deadline_changed' ? `/app/plan#${id}` : `/app/competitions?detail=${encodeURIComponent(id)}`;
}

export function NotificationPreferences() {
  const { api, account } = useApp();
  const preferences = useResource<Record<NotificationKind, boolean>>(api, '/notification-preferences', account?.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <SectionCard title="通知偏好">
    <div className="space-y-3">
      {preferences.loading ? <p role="status" className="text-sm">正在读取通知偏好…</p> : null}
      {preferences.data ? (Object.entries(notificationLabels) as [NotificationKind, string][]).map(([kind, label]) => (
        <div key={kind} className="flex items-center justify-between gap-2">
          <Label htmlFor={`notify-${kind}`}>{label}</Label>
          <Switch id={`notify-${kind}`} checked={preferences.data?.[kind] ?? true} disabled={busy} onCheckedChange={async (value) => {
            setBusy(true);
            setError('');
            try {
              await api('/notification-preferences', { method: 'PUT', body: { [kind]: value } });
              preferences.reload();
            } catch (cause) { setError(describeError(cause)); }
            finally { setBusy(false); }
          }} />
        </div>
      )) : null}
      {error || preferences.error ? <p role="alert" className="text-sm">{error || preferences.error} <Button size="sm" onClick={preferences.reload}>重试</Button></p> : null}
    </div>
  </SectionCard>;
}

export function NotificationsPage() {
  const { api, account } = useApp();
  const [cursor, setCursor] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useResource<{ items: StudentNotification[]; nextCursor: string | null }>(api,
    `/notifications${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`, account?.id);

  async function read(id?: string) {
    setBusy(true);
    setError('');
    try {
      await api(id ? `/notifications/${encodeURIComponent(id)}/read` : '/notifications/read-all', { method: 'POST' });
      list.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  return <div className="space-y-6">
    <PageHeader title="通知" description="查看收藏比赛和备战计划的变动" />
    <SectionCard title="站内通知" actions={<Button size="sm" variant="outline" disabled={busy} onClick={() => void read()}>全部已读</Button>}>
      {list.loading ? <p role="status" className="text-sm">正在读取通知…</p> : null}
      {list.error || error ? <p role="alert" className="text-sm">{error || list.error} <Button size="sm" onClick={list.reload}>重试</Button></p> : null}
      {list.data?.items.length === 0 ? <p className="text-sm text-muted-foreground">暂无通知。收藏比赛后可收到相关提醒。</p> : null}
      <ul className="divide-y">{(list.data?.items ?? []).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0 space-y-1 text-sm">
          <Link className={item.read ? 'underline' : 'font-semibold underline'} to={notificationLink(item.eventType, item.targetId)}>{item.title}</Link>
          <p className="text-xs text-muted-foreground">{item.read ? '已读' : '未读'} · {notificationLabels[item.eventType]} · {item.dueDate ?? dateTime(item.createdAt)}</p>
        </div>
        {!item.read ? <Button size="sm" variant="ghost" disabled={busy} onClick={() => void read(item.id)}>标为已读</Button> : null}
      </li>)}</ul>
      <div className="mt-2 flex gap-2">
        {cursor ? <Button size="sm" variant="outline" onClick={() => setCursor('')}>回到最新</Button> : null}
        {list.data?.nextCursor ? <Button size="sm" variant="outline" onClick={() => setCursor(list.data?.nextCursor ?? '')}>更早通知</Button> : null}
      </div>
    </SectionCard>
    <NotificationPreferences />
  </div>;
}
