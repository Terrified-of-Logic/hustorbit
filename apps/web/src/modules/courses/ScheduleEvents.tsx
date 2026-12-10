import { useState } from 'react';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface Event { id: string; name: string; date: string; period: number; content: string }

export function ScheduleEvents() {
  const { account, api } = useApp();
  const list = useResource<{ items: Event[] }>(api, '/schedule/events', account?.id);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [period, setPeriod] = useState('1');
  const [content, setContent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function update(id?: string) {
    setError('');
    setBusy(true);
    try {
      if (id) await api(`/schedule/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
      else {
        await api('/schedule/events', { method: 'POST', body: { name, date, period: Number(period), content } });
        setName('');
        setContent('');
      }
      list.reload();
    } catch (cause) { setError(describeError(cause)); }
    finally { setBusy(false); }
  }

  return <SectionCard title="个人日程" accent="course">
    <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); void update(); }}>
      <fieldset className="grid gap-2 sm:grid-cols-2" disabled={busy}>
        <Label className="flex flex-col items-start">日程名称<Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">日程日期<Input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">节次<Input required type="number" min={1} max={20} value={period} onChange={(event) => setPeriod(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">备注<Input maxLength={500} value={content} onChange={(event) => setContent(event.target.value)} /></Label>
      </fieldset>
      <Button size="sm" disabled={busy}>添加日程</Button>
    </form>
    {error || list.error ? <p role="alert" className="mt-2 text-sm">{error || list.error} {list.error ? <Button size="sm" onClick={list.reload}>重试</Button> : null}</p> : null}
    {list.loading ? <p role="status" className="mt-2 text-sm">正在读取个人日程…</p> : null}
    <ul className="mt-3 divide-y">{(list.data?.items ?? []).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span>{item.date} · 第 {item.period} 节 · {item.name} {item.content}</span>
      <Button size="sm" variant="ghost" disabled={busy} aria-label={`删除日程 ${item.name}`} onClick={() => void update(item.id)}>删除</Button>
    </li>)}</ul>
  </SectionCard>;
}
