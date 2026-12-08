import type { AdmissionPolicy, Competition, CourseRecord, Curriculum, Profile } from '../src/types';

export const policy = (over: Partial<AdmissionPolicy> = {}): AdmissionPolicy => ({
  college: 'cs',
  collegeName: '计算机科学与技术学院',
  year: 2025,
  sourceUrl: 'https://example.com/policy',
  crawledAt: '2026-12-08',
  weighted: {
    description: '加权 = Σ(成绩 × 学分) / Σ学分，只计必修和限选',
    includedCategories: ['必修', '限选'],
    note: '任选和实践不计入',
  },
  tiers: [
    { tier: 'A', score: 3, cap: 5 },
    { tier: 'B', score: 2, cap: 5 },
    { tier: 'C', score: 1, cap: 5 },
  ],
  recognized: {},
  ...over,
});

export const competition = (over: Partial<Competition> = {}): Competition => ({
  id: 'c1',
  name: '测试比赛',
  level: '国家级',
  category: '学科竞赛',
  organizer: '教育部',
  registrationStart: '2026-11-01',
  registrationEnd: '2027-01-01',
  eventStart: '2027-03-01',
  eventEnd: '2027-03-02',
  eligibleGrades: ['大一', '大二', '大三', '大四'],
  requirements: ['不限专业'],
  pastBest: { year: 2025, team: '示例队', award: '全国一等奖', college: '计算机学院' },
  prepWeeks: 6,
  tags: ['算法'],
  sourceUrl: 'https://example.com/notice',
  sourceCollege: '计算机学院',
  crawledAt: '2026-12-08',
  ...over,
});

export const profile = (over: Partial<Profile> = {}): Profile => ({
  college: 'cs',
  grade: '大二',
  interests: ['算法'],
  ...over,
});

export const course = (over: Partial<CourseRecord> = {}): CourseRecord => ({
  id: 'k1',
  code: 'K1',
  name: '课程',
  credits: 3,
  category: '必修',
  semester: 3,
  status: 'completed',
  score: 85,
  source: 'bingyan',
  ...over,
});

export const curriculum = (): Curriculum => ({
  college: 'cs',
  collegeName: '计算机科学与技术学院',
  major: '计算机科学与技术',
  version: '2023 版（示例）',
  sourceUrl: 'https://example.com/curriculum',
  crawledAt: '2026-12-08',
  categories: [
    { name: '必修', requiredCredits: 10 },
    { name: '限选', requiredCredits: 4 },
    { name: '任选', requiredCredits: 2 },
    { name: '实践', requiredCredits: 2 },
  ],
  courses: [
    { code: 'M1', name: '微积分', credits: 5, category: '必修', semester: 1 },
    { code: 'M2', name: '数据结构', credits: 5, category: '必修', semester: 3 },
    { code: 'M3', name: '人工智能导论', credits: 4, category: '限选', semester: 3 },
    { code: 'M4', name: '人文素质选修', credits: 2, category: '任选', semester: 3 },
    { code: 'M5', name: '工程训练', credits: 2, category: '实践', semester: 2 },
  ],
});
