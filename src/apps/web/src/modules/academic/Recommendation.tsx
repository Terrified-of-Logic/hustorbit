import { useState } from 'react';
import { Link } from 'react-router';
import { type PolicyRecord } from '@/app/academic-data';
import type { Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { PageHeader, SectionCard } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RecognitionRules } from '@/modules/competitions/RecognitionRules';

interface RecommendationData {
  college: string;
  major: string;
  cohort: number;
  items: Recognition[];
  policies: PolicyRecord[];
}

export function RecommendationPage() {
  const { api, account } = useApp();
  const { record } = useProfile();
  const [year, setYear] = useState('');
  const [selected, setSelected] = useState('');
  const cohort = record ? selected || String(record.targetCohort) : '';
  const rec = useResource<RecommendationData>(api, cohort ? `/recommendation?${new URLSearchParams({ cohort })}` : null, account?.id);
  const published = rec.data?.policies.find((policy) => policy.status === 'published');
  return <div className="space-y-6">
    <PageHeader title="推免认定" accent="academic" description={record ? `${record.college} · ${record.major}` : undefined}
      actions={<Button asChild size="sm" variant="outline"><Link to="/app/academic">返回学业</Link></Button>} />
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setSelected(year || cohort); }}>
      <Label className="flex flex-col items-start">查询届别<Input type="number" min={1900} max={9999} required value={year || cohort} onChange={(event) => setYear(event.target.value)} /></Label>
      <Button>查询规则</Button>
    </form>
    {rec.loading ? <p role="status">正在查询推免认定…</p> : null}
    {rec.error ? <p role="alert">{rec.error} <Button size="sm" onClick={rec.reload}>重试</Button></p> : null}
    {rec.data ? <div className="workspace-split workspace-split-reverse">
      <SectionCard title={`${rec.data.cohort} 届学业口径`}>
        {published ? <ul className="space-y-2 text-sm">
          {published.clauses.map((clause, index) => <li key={index}>
            {clause.sourceUrl ? <a className="underline" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clause.section ?? '官方条款'}</a> : clause.section}
            <p>{clause.summary}</p>
          </li>)}
        </ul> : <p className="text-sm">该届学业口径待核实。可在学业页查看通用估算。</p>}
      </SectionCard>
      <SectionCard title="竞赛奖励认定">
        {rec.data.items.length ? <RecognitionRules names items={rec.data.items} /> : <p className="text-sm">暂无适用的认定条款。赛事认定待核实，请以学院公告为准。</p>}
      </SectionCard>
    </div> : null}
  </div>;
}
