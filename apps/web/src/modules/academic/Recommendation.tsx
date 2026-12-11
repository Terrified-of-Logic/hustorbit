import { useState } from 'react';
import { Link } from 'react-router';
import type { PolicyClause, PolicyRecord } from '@/app/academic-data';
import type { Recognition } from '@/app/competition-data';
import { useResource } from '@/app/resources';
import { useApp, useProfile } from '@/app/store';
import { DisclosureSummary, PageHeader, SectionCard } from '@/components/common';
import { SubNav } from '@/components/SubNav';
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
  historicalPolicies?: PolicyRecord[];
}

function PolicyClauses({ items }: { items: PolicyClause[] }) {
  return <ul className="space-y-3 text-sm">
    {items.map((clause, index) => <li key={index}>
      {clause.sourceUrl ? <a className="font-medium underline underline-offset-4" href={clause.sourceUrl} target="_blank" rel="noreferrer">
        {clause.section ?? '官方条款'}{clause.page ? ` · 第 ${clause.page} 页` : ''}
      </a> : clause.section}
      <p>{clause.summary}</p>
    </li>)}
  </ul>;
}

function PolicyRewards({ policy }: { policy: PolicyRecord }) {
  const [query, setQuery] = useState('');
  const rules = policy.rewardRules ?? [];
  const key = query.normalize('NFKC').trim().toLowerCase();
  const visible = rules.filter(({ name, code }) => `${code} ${name}`.normalize('NFKC').toLowerCase().includes(key));
  return <div className="space-y-3 text-sm">
    {policy.rewardSource?.sourceUrl ? <a className="font-medium underline underline-offset-4" href={policy.rewardSource.sourceUrl} target="_blank" rel="noreferrer">
      {policy.rewardSource.section ?? '奖励加分细则'}
    </a> : null}
    {policy.rewardNotes?.length ? <ul className="space-y-1 text-ink-2">
      {policy.rewardNotes.map((note) => <li key={note}>{note}</li>)}
    </ul> : null}
    {rules.length ? <>
      {rules.length > 8 ? <Input type="search" aria-label="搜索加分项目" placeholder="输入赛事名称或项目编号" value={query} onChange={(event) => setQuery(event.target.value)} /> : null}
      {visible.length ? <ul aria-label="奖励加分条目" className="max-h-[min(60dvh,40rem)] divide-y overflow-y-auto pr-2">
        {visible.map((rule) => <li key={rule.code} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 py-2">
          <span className="meta-zh mt-0.5">{rule.code}</span>
          <div><h3 className="font-semibold">{rule.name}</h3><p className="text-ink-2">{rule.summary}</p></div>
        </li>)}
      </ul> : <p role="status">未找到符合条件的加分项目。</p>}
    </> : null}
  </div>;
}

export function RecommendationPage() {
  const { api, account } = useApp();
  const { record } = useProfile();
  const [year, setYear] = useState('');
  const [selected, setSelected] = useState('');
  const cohort = record ? selected || String(record.targetCohort) : '';
  const scope = JSON.stringify([account?.id, record?.college, record?.major, cohort]);
  const rec = useResource<RecommendationData>(api, cohort ? `/recommendation?${new URLSearchParams({ cohort })}` : null, scope);
  const published = rec.data?.policies.find((policy) => policy.status === 'published');
  const reference = published?.cohort && published.cohort < Number(cohort);
  const hasRewards = published && (published.rewardSource || published.rewardNotes?.length || published.rewardRules?.length);
  return <div className="space-y-6">
    <PageHeader title="推免认定" accent="academic" description={record ? `${record.college} · ${record.major}` : undefined}
      actions={<Button asChild size="sm" variant="outline"><Link to="/app/academic">返回学业</Link></Button>} />
    <SubNav group="academic" />
    <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); setSelected(year || cohort); }}>
      <Label className="flex flex-col items-start">查询届别<Input type="number" min={1900} max={9999} required value={year || cohort} onChange={(event) => setYear(event.target.value)} /></Label>
      <Button>查询规则</Button>
    </form>
    {rec.loading ? <p role="status">正在查询推免认定…</p> : null}
    {rec.error ? <p role="alert">{rec.error} <Button size="sm" onClick={rec.reload}>重试</Button></p> : null}
    {rec.data ? <>
      {reference ? <p className="meta-zh">{rec.data.cohort} 届暂参照 {published?.cohort} 届细则，以本届正式公告为准。</p> : null}
      <div className="workspace-split workspace-split-reverse">
        <SectionCard title={reference ? `${published?.cohort} 届学业口径 · 历史参考` : `${rec.data.cohort} 届学业口径`}>
          {published ? <PolicyClauses items={published.clauses} /> : <p className="text-sm">该届学业口径待核实。可在学业页查看通用估算。</p>}
        </SectionCard>
        <SectionCard title="竞赛与奖励加分">
          {hasRewards ? <PolicyRewards key={published.id} policy={published} /> : null}
          {rec.data.items.length ? <RecognitionRules names items={rec.data.items} /> : null}
          {!hasRewards && !rec.data.items.length ? <p className="text-sm">暂无适用的认定条款，具体加分请以学院公告为准。</p> : null}
        </SectionCard>
      </div>
      {rec.data.historicalPolicies?.length ? <SectionCard title="往届规则">
        <div className="space-y-2">
          {rec.data.historicalPolicies.map((policy) => <details className="border border-line" key={policy.id}>
            <DisclosureSummary>{policy.cohort} 届历史参考</DisclosureSummary>
            <div className="space-y-4 border-t border-line p-3">
              <PolicyClauses items={policy.clauses} />
              {policy.rewardSource || policy.rewardNotes?.length || policy.rewardRules?.length ? <PolicyRewards policy={policy} /> : null}
            </div>
          </details>)}
        </div>
      </SectionCard> : null}
    </> : null}
  </div>;
}
