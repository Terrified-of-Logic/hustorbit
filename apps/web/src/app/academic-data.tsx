import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { moduleCategory, type AdmissionPolicy, type CourseCategory, type Curriculum } from '@hustorbit/rules';
import { useApp } from './store';
import { useResource } from './resources';

interface CurriculumChoice {
  id: string;
  college: string;
  major: string;
  direction?: string;
  durationYears?: number;
  version: string;
  selected: boolean;
}

interface ElectiveGroup {
  id: string;
  name: string;
  minCredits: number;
  minCourses?: number;
  options: string[];
  optionKeys?: string[];
  subgroups?: ElectiveGroup[];
  scope?: string;
  constraints?: { type: string; category?: string; minCredits?: number; minCourses?: number; note?: string }[];
  note?: string;
  conditions?: ElectiveGroup[];
}

export interface CurriculumDetails extends CurriculumChoice {
  sourceUrl: string;
  verifiedAt: string;
  effectiveFrom: number;
  modules: {
    id: string; name: string; requiredCredits: number; requirementType?: 'required' | 'elective';
    courses: { code: string; name: string; credits: number; semester: number; semesterEnd?: number; semesterList?: number[]; crossListed?: boolean; nature?: string }[];
  }[];
  practice?: { name: string; code?: string; courseKey?: string; credits: number }[];
  extracurricular?: { requiredCredits: number; electiveMinCredits: number; requiredCourses?: { name: string; credits: number }[] };
  creditRequirements?: { totalMinCredits?: number; inClassMinCredits?: number };

  electiveGroups: ElectiveGroup[];
  substitutions: { from: string; to: string; condition: string }[];
  additionalRequirements?: string[];
}

export interface PolicyClause {
  section?: string;
  sourceUrl?: string;
  summary?: string;
  page?: number;
}

interface RewardRule {
  code: string;
  name: string;
  summary: string;
}

export interface PolicyRecord {
  id: string;
  college?: string;
  cohort?: number;
  status: string;
  includedCategories: CourseCategory[];
  includedModuleIds?: string[];
  firstAcademicYears?: number;
  retake?: string;
  precision?: number;
  termCutoff?: string;
  gradeScale?: string;
  gradeScaleValues?: Record<string, number>;
  verifiedAt?: string;
  notes?: string[];
  clauses: PolicyClause[];
  rewardSource?: PolicyClause;
  rewardNotes?: string[];
  rewardRules?: RewardRule[];
}

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];
export const GENERAL_POLICY: AdmissionPolicy = {
  college: '', collegeName: '通用估算', year: 0, sourceUrl: '', crawledAt: '',
  weighted: { description: '百分制成绩按学分加权', includedCategories: categories, note: '使用通用估算。' },
};

interface Membership { courseId: string; moduleId: string }

function useAcademicCatalogValue() {
  const { api, account, profileRecord, profile } = useApp();
  const scope = account?.id;
  const curriculumScope = JSON.stringify([scope, profileRecord?.college, profileRecord?.major, profileRecord?.enrollmentYear]);
  const choices = useResource<{ items: CurriculumChoice[] }>(api, profileRecord
    ? `/curricula?${new URLSearchParams({
      college: profileRecord.college, major: profileRecord.major, enrollmentYear: String(profileRecord.enrollmentYear),
    })}` : null, curriculumScope);
  const items = choices.data?.items ?? [];
  // 没显式选过班型时默认用第一套方案，不逼用户先选。
  const selected = items.find((item) => item.selected) ?? items[0];
  const details = useResource<CurriculumDetails>(api, selected ? `/curricula/${encodeURIComponent(selected.id)}` : null, scope);
  const policyScope = JSON.stringify([scope, profileRecord?.college, profileRecord?.targetCohort]);
  const policies = useResource<{ items: PolicyRecord[] }>(api, profileRecord
    ? `/academic/policies?${new URLSearchParams({ college: profileRecord.college, cohort: String(profileRecord.targetCohort) })}` : null, policyScope);
  const general = useResource<PolicyRecord>(api, scope ? '/academic/policies/general' : null, scope);
  const memberships = useResource<{ items: Membership[] }>(api, selected ? `/curricula/${encodeURIComponent(selected.id)}/memberships` : null, scope);
  const published = policies.data?.items.find((item) => item.status === 'published');
  const activePolicy = published ?? general.data;
  const precision = Math.max(0, Math.min(10, activePolicy?.precision ?? 2));
  const policy = useMemo<AdmissionPolicy>(() => published ? {
    ...GENERAL_POLICY, college: profile?.college ?? '', collegeName: published.college ?? '学院口径',
    year: published.cohort ?? 0, sourceUrl: published.clauses.find((clause) => clause.sourceUrl)?.sourceUrl ?? '',
    crawledAt: published.verifiedAt ?? '',
    weighted: { ...GENERAL_POLICY.weighted,
      includedCategories: published.includedCategories.length ? published.includedCategories : categories,
      note: [...(published.notes ?? []), published.retake].filter(Boolean).join(' ') },
  } : general.data ? {
    ...GENERAL_POLICY, weighted: { ...GENERAL_POLICY.weighted, includedCategories: general.data.includedCategories,
      note: general.data.notes?.join(' ') ?? GENERAL_POLICY.weighted.note },
  } : GENERAL_POLICY, [published, general.data, profile?.college]);
  const curriculum = useMemo<Curriculum>(() => {
    const data = details.data;
    const requirements = new Map<CourseCategory, number>();
    const courses = new Map<string, Curriculum['courses'][number]>();
    for (const module of data?.modules ?? []) {
      const category = moduleCategory(module);
      requirements.set(category, (requirements.get(category) ?? 0) + module.requiredCredits);
      for (const course of module.courses) {
        if (course.crossListed) continue;
        const previous = courses.get(course.code);
        if (!previous || (previous.category !== '必修' && category === '必修')) courses.set(course.code, { ...course, category, moduleId: module.id });
      }
    }
    return {
      college: profile?.college ?? '', collegeName: profileRecord?.college ?? '', major: profileRecord?.major ?? '',
      version: data?.version ?? '', crawledAt: data?.verifiedAt ?? '', sourceUrl: data?.sourceUrl ?? '',
      categories: [...requirements].map(([name, requiredCredits]) => ({ name, requiredCredits })),
      courses: [...courses.values()],
      extracurricularCourses: data?.extracurricular?.requiredCourses,
    };
  }, [details.data, profile?.college, profileRecord?.college, profileRecord?.major]);
  async function select(id: string) {
    await api('/curricula/select', { method: 'POST', body: { curriculumId: id } });
    choices.reload();
  }
  const assigned = useMemo(() => new Map((memberships.data?.items ?? []).map((item) => [item.courseId, item.moduleId])), [memberships.data]);
  const modules = useMemo(() => new Map((details.data?.modules ?? []).map((module) => [module.id, moduleCategory(module)])), [details.data]);
  async function assign(courseId: string, moduleId: string) {
    if (!selected) return;
    await api(`/curricula/${encodeURIComponent(selected.id)}/memberships`, { method: 'POST', body: { courseId, moduleId } });
    memberships.reload();
  }
  return { choices, items, selected, details, curriculum, policies, general, published, policy, precision, select, memberships, assigned, modules, assign };
}

const AcademicContext = createContext<ReturnType<typeof useAcademicCatalogValue> | null>(null);

export function AcademicCatalogProvider({ children }: { children: ReactNode }) {
  const catalog = useAcademicCatalogValue();
  return <AcademicContext.Provider value={catalog}>{children}</AcademicContext.Provider>;
}

export function useAcademicCatalog() {
  const catalog = useContext(AcademicContext);
  if (!catalog) throw new Error('useAcademicCatalog 必须在 AcademicCatalogProvider 里使用');
  return catalog;
}
