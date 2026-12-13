import type { ReactNode } from 'react';
import { DisclosureSummary, SectionCard } from '@/components/common';

const CLAUSE_NUMBER = /^(?:[一二三四五六七八九十百]+[、，,.]\s*)+/;

/** 细则条款自带「三、」「五、六，」这类编号，展示时去掉。 */
function clauseTitle(section: string) {
  return section.replace(CLAUSE_NUMBER, '').trim() || section;
}

/** 推免细则里的条款摘要；学业页和推免认定页共用。 */
export function WeightedAnalysisCard({
  subtitle,
  clauses,
}: {
  subtitle?: ReactNode;
  clauses: { section?: string; summary?: string; sourceUrl?: string }[];
}) {
  const list = () => <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{clauses.map((clause, index) => <li key={index} className="border-t border-line/60 pt-2">
    <h4 className="text-base font-medium">
      {clause.sourceUrl
        ? <a className="underline underline-offset-4" href={clause.sourceUrl} target="_blank" rel="noreferrer">{clauseTitle(clause.section ?? '细则原文')}</a>
        : clauseTitle(clause.section ?? '')}
    </h4>
    {clause.summary ? <p className="mt-1 text-sm leading-6 text-ink-2">{clause.summary}</p> : null}
  </li>)}</ul>;
  return (
    <SectionCard title="加权分析" accent="academic">
      {subtitle ? <div className="mb-4 text-sm text-ink-2">{subtitle}</div> : null}
      {clauses.length ? <>
        {/* 手机上默认收起，点一下再展开条款；桌面端直接铺开 */}
        <details className="group lg:hidden">
          <DisclosureSummary className="min-h-11 text-base">
            {clauses.length} 条推免条款
          </DisclosureSummary>
          <div className="pt-3">{list()}</div>
        </details>
        <div className="hidden lg:block">{list()}</div>
      </> : <p className="text-base text-ink-2">暂无适用条款</p>}
    </SectionCard>
  );
}
