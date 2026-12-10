import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { AdmissionPolicy, CourseCategory, CourseRecord, Curriculum } from '@hustorbit/rules';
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

interface CurriculumDetails extends CurriculumChoice {
  sourceUrl: string;
  verifiedAt: string;
  effectiveFrom: number;
  modules: {
    id: string; name: string; requiredCredits: number;
    courses: { code: string; name: string; credits: number; semester: number; semesterEnd?: number; semesterList?: number[]; crossListed?: boolean; nature?: string }[];
  }[];
  extracurricular?: { requiredCredits: number; electiveMinCredits: number };
  creditRequirements?: { totalMinCredits?: number; inClassMinCredits?: number };

  electiveGroups: ElectiveGroup[];
  substitutions: { from: string; to: string; condition: string }[];
  additionalRequirements?: string[];
}

interface PolicyRecord {
  id: string;
  college?: string;
  cohort?: number;
  status: string;
  includedCategories: CourseCategory[];
  firstAcademicYears?: number;
  retake?: string;
  verifiedAt?: string;
  notes?: string[];
  clauses: { section?: string; sourceUrl?: string; summary?: string }[];
}

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];
export const GENERAL_POLICY: AdmissionPolicy = {
  college: '', collegeName: '通用估算', year: 0, sourceUrl: '', crawledAt: '', tiers: [], recognized: {},
  weighted: { description: '百分制成绩按学分加权', includedCategories: categories, note: '适用学院口径待核实时使用通用估算。' },
};

function moduleCategory(name: string): CourseCategory {
  if (name.includes('实践')) return '实践';
  if (name.includes('必修')) return '必修';
  return name.includes('专业') ? '限选' : '任选';
}

function useAcademicCatalogValue() {
  const { api, account, profileRecord, profile } = useApp();
  const scope = account?.id;
  const choices = useResource<{ items: CurriculumChoice[] }>(api, profileRecord
    ? `/curricula?${new URLSearchParams({
      college: profileRecord.college, major: profileRecord.major, enrollmentYear: String(profileRecord.enrollmentYear),
    })}` : null, scope);
  const items = choices.data?.items ?? [];
  const selected = items.find((item) => item.selected) ?? (items.length === 1 ? items[0] : undefined);
  const details = useResource<CurriculumDetails>(api, selected ? `/curricula/${encodeURIComponent(selected.id)}` : null, scope);
  const policies = useResource<{ items: PolicyRecord[] }>(api, profileRecord
    ? `/academic/policies?${new URLSearchParams({ college: profileRecord.college, cohort: String(profileRecord.targetCohort) })}` : null, scope);
  const published = policies.data?.items.find((item) => item.status === 'published');
  const policy = useMemo<AdmissionPolicy>(() => published ? {
    ...GENERAL_POLICY, college: profile?.college ?? '', collegeName: published.college ?? '学院口径',
    year: published.cohort ?? 0, sourceUrl: published.clauses.find((clause) => clause.sourceUrl)?.sourceUrl ?? '',
    crawledAt: published.verifiedAt ?? '',
    weighted: { ...GENERAL_POLICY.weighted, includedCategories: published.includedCategories,
      note: [...(published.notes ?? []), published.retake].filter(Boolean).join(' ') },
  } : GENERAL_POLICY, [published, profile?.college]);
  const curriculum = useMemo<Curriculum>(() => {
    const data = details.data;
    const requirements = new Map<CourseCategory, number>();
    const courses = new Map<string, Curriculum['courses'][number]>();
    for (const module of data?.modules ?? []) {
      const category = moduleCategory(module.name);
      requirements.set(category, (requirements.get(category) ?? 0) + module.requiredCredits);
      for (const course of module.courses) {
        if (course.crossListed) continue;
        const previous = courses.get(course.code);
        if (!previous || (previous.category !== '必修' && category === '必修')) courses.set(course.code, { ...course, category });
      }
    }
    return {
      college: profile?.college ?? '', collegeName: profileRecord?.college ?? '', major: profileRecord?.major ?? '',
      version: data?.version ?? '', crawledAt: data?.verifiedAt ?? '', sourceUrl: data?.sourceUrl ?? '',
      totalRequiredCredits: data?.creditRequirements?.totalMinCredits ?? data?.creditRequirements?.inClassMinCredits,
      categories: [...requirements].map(([name, requiredCredits]) => ({ name, requiredCredits })),
      courses: [...courses.values()],
    };
  }, [details.data, profile?.college, profileRecord?.college, profileRecord?.major]);
  async function select(id: string) {
    await api('/curricula/select', { method: 'POST', body: { curriculumId: id } });
    choices.reload();
  }
  return { choices, items, selected, details, curriculum, policies, published, policy, select };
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

export function matchCurriculum(courses: CourseRecord[], curriculum: Curriculum): CourseRecord[] {
  return courses.map((record) => {
    const byCode = record.code && curriculum.courses.find((course) => course.code === record.code);
    const matches = record.code ? [] : curriculum.courses.filter((course) => normalizedName(course.name) === normalizedName(record.name));
    const matched = byCode || (matches.length === 1 ? matches[0] : undefined);
    return matched ? {
      ...record, code: matched.code, category: matched.category, categoryKnown: true,
      credits: record.score === null && record.credits === 0 && record.status === 'in_progress' ? matched.credits : record.credits,
      creditSource: record.score === null && record.credits === 0 && record.status === 'in_progress' ? 'curriculum' : record.creditSource,
    } : record;
  });
}

function normalizedName(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

export function curriculumRecords(courses: CourseRecord[], curriculum: Curriculum) {
  const known = new Map(curriculum.courses.map((course) => [course.code, course]));
  const picked = new Map<string, CourseRecord>();
  const rank = (course: CourseRecord) => course.score !== null && course.score >= 60 ? 3 : course.status === 'in_progress' ? 2 : 1;
  for (const record of courses) {
    const required = known.get(record.code);
    if (!required || (record.status === 'completed' && record.score === null)) continue;
    const previous = picked.get(record.code);
    if (!previous || rank(record) > rank(previous)) {
      picked.set(record.code, { ...record, credits: required.credits, category: required.category });
    }
  }
  return [...picked.values()];
}

export function policyRecords(courses: CourseRecord[], policy: PolicyRecord | undefined, enrollmentYear: number | undefined) {
  if (!policy) return courses;
  return courses.filter((course) => {
    if (policy.retake?.includes('首次') && course.retake) return false;
    if (!policy.firstAcademicYears || !enrollmentYear) return true;
    const year = course.term && /^\d{4}[12]$/.test(course.term) ? Number(course.term.slice(0, 4)) : 0;
    return year >= enrollmentYear && year < enrollmentYear + policy.firstAcademicYears;
  });
}
