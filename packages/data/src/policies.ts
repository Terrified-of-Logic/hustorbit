import type { AdmissionPolicy, CollegeId, CourseCategory } from '@hustorbit/rules';
import { ANCHOR, collegeName } from './colleges';

const SEEDS: Record<CollegeId, CourseCategory[]> = {
  cs: ['必修', '限选'],
  ee: ['必修', '限选'],
  opt: ['必修', '限选', '任选'],
  elec: ['必修', '限选', '实践'],
  mech: ['必修', '限选', '实践'],
  aia: ['必修', '限选', '实践'],
};

const ALL_CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];

/** 推免细则示例数据：加权口径。竞赛认定由后端按学院和届别给出，不在示例里。 */
export function loadPolicy(college: CollegeId): AdmissionPolicy {
  const available = Object.hasOwn(SEEDS, college);
  const included = available ? SEEDS[college] : ALL_CATEGORIES;
  const excluded = ALL_CATEGORIES.filter((category) => !included.includes(category));
  return {
    college,
    collegeName: collegeName(college),
    year: available ? 2025 : 0,
    sourceUrl: available ? `https://example.com/policy/${college}` : '',
    crawledAt: ANCHOR,
    weighted: {
      description: `加权 = Σ(成绩 × 学分) / Σ学分，只计${included.join('、')}`,
      includedCategories: included,
      note: excluded.length > 0 ? `${excluded.join('、')}不计入` : '全部类别都计入',
    },
  };
}
