import { useState } from 'react';
import { SquarePen } from 'lucide-react';
import { describeError } from '@/app/api';
import { useResource } from '@/app/resources';
import { useApp } from '@/app/store';
import { DisclosureSummary, SectionCard } from '@/components/common';
import { FieldSelect } from '@/components/FieldSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export interface CompetitionLead {
  id: string;
  kind: 'new' | 'correction';
  title: string;
  url: string;
  description: string;
  status: 'pending' | 'reviewing' | 'resolved' | 'rejected';
  reply?: string;
}

export const leadStatuses = { pending: '待处理', reviewing: '核对中', resolved: '已处理', rejected: '未采纳' };

export function CompetitionLeads({ mobile }: { mobile: boolean }) {
  const { account, api } = useApp();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState('new');
  const [title, setTitle] = useState('');
  const [url, setURL] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const leads = useResource<{ items: CompetitionLead[] }>(api, open ? '/competitions/leads' : null, account?.id);

  const content = (
    <details className="space-y-3" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      {mobile ? <summary className="control-focus flex min-h-11 cursor-pointer list-none items-center justify-center gap-2 text-sm text-ink-2 [&::-webkit-details-marker]:hidden">
        <SquarePen aria-hidden className="size-4" />补充赛事或报错
      </summary> : <DisclosureSummary>提交新比赛或报告更正</DisclosureSummary>}
      <form className="space-y-2" onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setMessage('');
        try {
          await api('/competitions/leads', { method: 'POST', body: { kind, title, url, description } });
          setTitle(''); setURL(''); setDescription('');
          setMessage('已提交，处理结果会显示在这里。');
          leads.reload();
        } catch (cause) { setMessage(describeError(cause)); }
        finally { setBusy(false); }
      }}>
        <div className="space-y-1.5">
          <Label htmlFor="lead-kind">线索类型</Label>
          <FieldSelect id="lead-kind" label="线索类型" value={kind} onChange={setKind}
            options={[{ value: 'new', label: '新比赛' }, { value: 'correction', label: '报告更正' }]} />
        </div>
        <Label className="flex flex-col items-start">线索标题<Input maxLength={100} required value={title} onChange={(event) => setTitle(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">公开来源链接<Input type="url" maxLength={1024} required value={url} onChange={(event) => setURL(event.target.value)} /></Label>
        <Label className="flex flex-col items-start">线索说明<Textarea className="max-h-40 resize-y" rows={3} maxLength={1000} required value={description} onChange={(event) => setDescription(event.target.value)} /></Label>
        <Button size="sm" disabled={busy}>提交线索</Button>
      </form>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {leads.error ? <p role="alert">{leads.error} <Button size="sm" onClick={leads.reload}>重试</Button></p> : null}
      <ul className="divide-y">{(leads.data?.items ?? []).map((lead) => <li key={lead.id} className="py-2 text-sm">
        <strong>{lead.title}</strong> {leadStatuses[lead.status]}
        {lead.reply ? <p>{lead.reply}</p> : null}
      </li>)}</ul>
    </details>
  );
  return mobile ? content : <SectionCard title="比赛线索">{content}</SectionCard>;
}
