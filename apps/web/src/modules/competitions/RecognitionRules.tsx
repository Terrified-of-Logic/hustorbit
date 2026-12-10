import type { Recognition } from '@/app/competition-data';
import { Badge } from '@/components/ui/badge';

const statuses = { listed: '规则列明', applicable: '满足条件可申请', excluded: '规则明确排除', unverified: '待核实' };

export function RecognitionRules({ items, names = false }: { items: Recognition[]; names?: boolean }) {
  return <ul className="divide-y">{items.map((rule) => <li key={`${rule.competitionId}:${rule.id}`} className="space-y-2 py-2 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      {names ? <strong>{rule.competitionName}</strong> : null}
      <Badge variant="outline">{statuses[rule.status]}</Badge>
      <span>{rule.cohort} 届{rule.historical ? ' · 历史规则' : ''}{rule.awardLevel ? ` · ${rule.awardLevel}` : ''}</span>
    </div>
    <dl className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
      {rule.track ? <div><dt className="text-muted-foreground">适用赛道</dt><dd>{rule.track}</dd></div> : null}
      {rule.memberOrder ? <div><dt className="text-muted-foreground">成员顺位</dt><dd>{rule.memberOrder}</dd></div> : null}
      {rule.score !== undefined ? <div><dt className="text-muted-foreground">可认定分值</dt><dd>{rule.score} 分</dd></div> : null}
      {rule.cap !== undefined ? <div><dt className="text-muted-foreground">加分上限</dt><dd>{rule.cap} 分</dd></div> : null}
      {rule.majors?.length ? <div><dt className="text-muted-foreground">适用专业</dt><dd>{rule.majors.join('、')}</dd></div> : null}
    </dl>
    {rule.conditions?.length ? <ul className="list-disc pl-4">{rule.conditions.map((condition) => <li key={condition}>{condition}</li>)}</ul> : null}
    {rule.mutuallyExclusiveWith?.length ? <p>互斥条款 {rule.mutuallyExclusiveWith.join('、')}</p> : null}
    {rule.clause?.quote ? <blockquote className="border-l pl-2 text-muted-foreground">{rule.clause.quote}</blockquote> : null}
    {rule.clause?.sourceUrl ? <a className="underline" href={rule.clause.sourceUrl} target="_blank" rel="noreferrer">
      {rule.clause.section || '查看规则条款'}{rule.clause.page ? ` · 第 ${rule.clause.page} 页` : ''}
    </a> : null}
  </li>)}</ul>;
}
