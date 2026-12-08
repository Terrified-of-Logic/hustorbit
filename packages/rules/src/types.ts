export type CollegeId = 'cs' | 'ee' | 'opt' | 'elec' | 'mech';

export type Grade = '大一' | '大二' | '大三' | '大四';

export type Interest =
  | '算法'
  | '硬件'
  | '数模'
  | '创业'
  | '写作'
  | '设计'
  | '机器人'
  | '数据分析';

export type CompetitionLevel = '国家级' | '省级' | '校级';

export type CourseCategory = '必修' | '限选' | '任选' | '实践';

export type Tier = 'A' | 'B' | 'C';

/** 画像：三格就是它的全部。 */
export interface Profile {
  college: CollegeId;
  grade: Grade;
  interests: Interest[];
}

export interface Competition {
  id: string;
  name: string;
  level: CompetitionLevel;
  category: string;
  organizer: string;
  /** YYYY-MM-DD */
  registrationStart: string;
  /** YYYY-MM-DD */
  registrationEnd: string;
  eventStart: string;
  eventEnd: string;
  eligibleGrades: Grade[];
  requirements: string[];
  /** 往届本校最好成绩 */
  pastBest: { year: number; team: string; award: string; college: string };
  /** 建议备赛周数 */
  prepWeeks: number;
  tags: Interest[];
  sourceUrl: string;
  sourceCollege: string;
  /** 数据截至日期 YYYY-MM-DD */
  crawledAt: string;
}

export interface AdmissionPolicy {
  college: CollegeId;
  collegeName: string;
  year: number;
  sourceUrl: string;
  crawledAt: string;
  weighted: {
    description: string;
    includedCategories: CourseCategory[];
    note: string;
  };
  /** 竞赛加分档位与总上限 */
  tiers: { tier: Tier; score: number; cap: number }[];
  /** 本院认可的竞赛：competitionId → 档位 */
  recognized: Record<string, Tier>;
}

export type CourseStatus = 'completed' | 'in_progress';

export type Difficulty = '吃力' | '正常' | '轻松';

export interface CourseRecord {
  id: string;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  /** 建议修读学期 1..8 */
  semester: number;
  status: CourseStatus;
  /** 在修课程为 null */
  score: number | null;
  instructor?: string;
  evaluationUrl?: string;
  /** 1037wiki 对应页面，不是搜索页 */
  wikiUrl?: string;
  difficulty?: Difficulty;
  source: 'bingyan' | 'manual';
}

export interface CurriculumCourse {
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  semester: number;
}

export interface Curriculum {
  college: CollegeId;
  collegeName: string;
  major: string;
  version: string;
  sourceUrl: string;
  crawledAt: string;
  categories: { name: CourseCategory; requiredCredits: number }[];
  courses: CurriculumCourse[];
}
