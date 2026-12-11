export type CollegeId = string;

export type Grade = '大一' | '大二' | '大三' | '大四';

export type Interest =
  | '算法'
  | '编程竞赛'
  | '人工智能'
  | '网络安全'
  | '数据库'
  | '开源'
  | '游戏开发'
  | '图形学'
  | '硬件'
  | '机器人'
  | '嵌入式'
  | '电子设计'
  | '机械设计'
  | '无人机'
  | '3D打印'
  | '智能制造'
  | '数模'
  | '数据分析'
  | '数学竞赛'
  | '物理竞赛'
  | '统计'
  | '仿真'
  | '科研论文'
  | '实验设计'
  | '创业'
  | '写作'
  | '设计'
  | '产品'
  | '商业分析'
  | '演讲'
  | '外语'
  | '视频';

export type CompetitionLevel = '国际级' | '国家级' | '省级' | '校级';

export type CourseCategory = '必修' | '限选' | '任选' | '实践';

/** 推荐规则使用的画像字段。 */
export interface Profile {
  college: CollegeId;
  grade: Grade;
  interests: string[];
}

export interface Competition {
  recognized?: boolean;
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
  status?: 'open' | 'upcoming' | 'unannounced' | 'closed';
  entryUrl?: string;
  teamMode?: 'solo' | 'team' | 'both';
  teamModeKnown?: boolean;
  requirements?: string[];
  /** 往届本校最好成绩 */
  pastBest?: { year: number; team: string; award: string; college: string };
  /** 建议备赛周数 */
  prepWeeks: number;
  tags: string[];
  sourceUrl?: string;
  sourceCollege?: string;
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
  gradedOn?: string;
  gradeLabel?: string;
  moduleId?: string;
  categorySource?: 'user' | 'curriculum' | 'bingyan';
  term?: string;
  syncedId?: string;
  gradeId?: string;
  retake?: boolean;
  categoryKnown?: boolean;
  creditStatus?: 'missing' | 'candidate' | 'confirmed';
  creditSource?: string;
  evaluationUrl?: string;
  /** 1037wiki 对应页面，不是搜索页 */
  wikiUrl?: string;
  difficulty?: Difficulty;
  source: 'bingyan' | 'manual';
}

export interface CurriculumCourse {
  moduleId?: string;
  code: string;
  name: string;
  credits: number;
  category: CourseCategory;
  semester: number;
  semesterEnd?: number;
  semesterList?: number[];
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
