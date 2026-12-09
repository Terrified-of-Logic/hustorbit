import type { AdmissionPolicy, CollegeId, CourseCategory, Tier } from '@hustorbit/rules';
import { ANCHOR, collegeName } from './colleges';

interface PolicySeed {
  included: CourseCategory[];
  cap: number;
  A: string[];
  B: string[];
  C: string[];
}

const SEEDS: Record<CollegeId, PolicySeed> = {
  cs: {
    included: ['必修', '限选'],
    cap: 5,
    A: ['lanqiao', 'icpc', 'ccpc', 'jsjdsj', 'cpmcm', 'tiaozhanbei-xk', 'tiaozhanbei-cy', 'internetplus'],
    B: ['mcm', 'nuedc', 'waibao', 'smartcar', 'robomaster', 'dachuang'],
    C: ['cmc', 'neccs', 'cupt', 'ad', 'chengtu', 'hust-cpc', 'hust-edc', 'hb-mcm', 'hb-edc', 'hust-dachuang'],
  },
  ee: {
    included: ['必修', '限选'],
    cap: 6,
    A: ['nuedc', 'hb-edc', 'smartcar', 'robomaster', 'internetplus', 'tiaozhanbei-xk', 'tiaozhanbei-cy'],
    B: ['hust-edc', 'cpmcm', 'mcm', 'lanqiao', 'waibao', 'jsjdsj', 'dachuang'],
    C: ['icpc', 'ccpc', 'cmc', 'neccs', 'cupt', 'ad', 'chengtu', 'hust-cpc', 'hb-mcm', 'hust-dachuang'],
  },
  opt: {
    included: ['必修', '限选', '任选'],
    cap: 5,
    A: ['nuedc', 'hb-edc', 'hust-edc', 'internetplus', 'tiaozhanbei-xk', 'tiaozhanbei-cy'],
    B: ['smartcar', 'robomaster', 'cpmcm', 'mcm', 'lanqiao', 'waibao', 'jsjdsj', 'dachuang', 'cupt'],
    C: ['icpc', 'ccpc', 'cmc', 'neccs', 'ad', 'chengtu', 'hust-cpc', 'hb-mcm', 'hust-dachuang'],
  },
  elec: {
    included: ['必修', '限选', '实践'],
    cap: 6,
    A: ['smartcar', 'nuedc', 'robomaster', 'internetplus', 'tiaozhanbei-xk', 'tiaozhanbei-cy'],
    B: ['hb-edc', 'hust-edc', 'cpmcm', 'mcm', 'dachuang'],
    C: ['lanqiao', 'icpc', 'ccpc', 'waibao', 'jsjdsj', 'cmc', 'neccs', 'cupt', 'ad', 'chengtu', 'hust-cpc', 'hb-mcm', 'hust-dachuang'],
  },
  mech: {
    included: ['必修', '限选', '实践'],
    cap: 5,
    A: ['robomaster', 'chengtu', 'smartcar', 'internetplus', 'tiaozhanbei-xk', 'tiaozhanbei-cy'],
    B: ['nuedc', 'hb-edc', 'cpmcm', 'mcm', 'dachuang'],
    C: ['hust-edc', 'lanqiao', 'icpc', 'ccpc', 'waibao', 'jsjdsj', 'cmc', 'neccs', 'cupt', 'ad', 'hust-cpc', 'hb-mcm', 'hust-dachuang'],
  },
};

const ALL_CATEGORIES: CourseCategory[] = ['必修', '限选', '任选', '实践'];

/** 推免细则示例数据：加权口径、竞赛加分档位和本院认可的竞赛清单。 */
export function loadPolicy(college: CollegeId): AdmissionPolicy {
  const available = Object.hasOwn(SEEDS, college);
  const seed = available ? SEEDS[college] : { included: ALL_CATEGORIES, cap: 0, A: [], B: [], C: [] };
  const recognized: Record<string, Tier> = {};
  for (const id of seed.A) recognized[id] = 'A';
  for (const id of seed.B) recognized[id] = 'B';
  for (const id of seed.C) recognized[id] = 'C';
  const excluded = ALL_CATEGORIES.filter((category) => !seed.included.includes(category));
  return {
    college,
    collegeName: collegeName(college),
    year: available ? 2025 : 0,
    sourceUrl: available ? `https://example.com/policy/${college}` : '',
    crawledAt: ANCHOR,
    weighted: {
      description: `加权 = Σ(成绩 × 学分) / Σ学分，只计${seed.included.join('、')}`,
      includedCategories: seed.included,
      note: excluded.length > 0 ? `${excluded.join('、')}不计入` : '全部类别都计入',
    },
    tiers: available ? [
      { tier: 'A', score: 3, cap: seed.cap },
      { tier: 'B', score: 2, cap: seed.cap },
      { tier: 'C', score: 1, cap: seed.cap },
    ] : [],
    recognized,
  };
}
