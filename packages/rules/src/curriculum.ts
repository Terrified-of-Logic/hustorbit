import type { CourseCategory, CourseRecord, Curriculum, CurriculumCourse } from './types';

export interface CurriculumModuleLike {
  id: string;
  name: string;
  requirementType?: 'required' | 'elective';
  courses: {
    code: string;
    name: string;
    credits: number;
    semester: number;
    semesterEnd?: number;
    semesterList?: number[];
    crossListed?: boolean;
    nature?: string;
  }[];
}

/** policyRecords 只读取这些推免细则字段；接口返回的完整 PolicyRecord 可以直接传入。 */
export interface PolicyFilter {
  includedModuleIds?: string[];
  firstAcademicYears?: number;
  retake?: string;
  termCutoff?: string;
  gradeScaleValues?: Record<string, number>;
}

export function moduleCategory(module: CurriculumModuleLike): CourseCategory {
  if (module.id.includes('practice') || module.name.includes('实践')) return '实践';
  if (module.requirementType === 'required' || (!module.requirementType && module.name.includes('必修'))) return '必修';
  return module.name.includes('专业') || module.courses.some((course) => course.nature === '限选') ? '限选' : '任选';
}

export function courseMembershipID(record: CourseRecord) {
  return record.gradeId ?? record.syncedId ?? record.id;
}

export function scenarioCourseID(record: CourseRecord) {
  return record.syncedId ? `${record.syncedId}:${record.term ?? ''}` : record.id;
}

function normalizedName(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

function withoutBrackets(value: string) {
  return value.replace(/[（(][^）)]*[）)]/g, '');
}

export function findCurriculumCourse(curriculum: Curriculum, name: string, code?: string): CurriculumCourse | undefined {
  if (code) {
    const exact = curriculum.courses.find((course) => course.code === code);
    if (exact) return exact;
  }
  const key = normalizedName(name);
  const matches = curriculum.courses.filter((course) => normalizedName(course.name) === key);
  if (matches.length === 1) return matches[0];
  // 冰岩课表名常带（B）（上）（一）这类班型或学期后缀，去掉括号再比一次。
  const looseKey = withoutBrackets(key);
  const loose = curriculum.courses.filter((course) => withoutBrackets(normalizedName(course.name)) === looseKey);
  if (loose.length === 1) return loose[0];
  // 再退一步：一方完整包含另一方（如「微积分（B）」对「微积分」），只在唯一时采用。
  const contained = curriculum.courses
    .filter((course) => {
      const other = normalizedName(course.name);
      return key.length >= 3 && other.length >= 3 && (key.includes(other) || other.includes(key));
    })
    .sort((a, b) => normalizedName(b.name).length - normalizedName(a.name).length);
  return contained.length === 1 ? contained[0] : undefined;
}

/** 华科公共体育选项课的项目名（选项课 A/B 类 + 保健课），用于把各种体育项目归到「大学体育」。 */
const PE_PROJECTS = [
  '足球', '篮球', '排球', '气排球', '网球', '羽毛球', '乒乓球',
  '户外运动', '健美', '体育舞蹈', '瑜伽', '大众健美操', '健美操', '形体',
  '大众艺术体操', '艺术体操', '体操', '啦啦操', '武术', '太极柔力球', '太极拳',
  '跆拳道', '散打', '合球', '毽球', '手球', '女子防身术', '龙舟运动', '龙舟', '舞龙', '双健',
  '田径', '游泳', '定向越野', '橄榄球', '射箭', '皮划艇', '匹克球', '攀岩', '轮滑',
  '跳绳', '健身气功', '街舞', '飞盘', '体育保健', '体质健康促进',
];

/** 去掉班型、水平和分类后缀：网球（一）/ 网球<二> / 网球一 / 足球 A类 → 项目名。 */
const PE_SUFFIX = /(?:[（(<][^）)>]*[）)>]|[一二三四]|水平[一二三四]|A类|B类|\d+)+$/i;

function isSportsCourse(name: string) {
  const normalized = normalizedName(name);
  if (/^大学体育/.test(normalized)) return true;
  const core = normalized.replace(PE_SUFFIX, '');
  return PE_PROJECTS.some((project) => core === project || core.startsWith(project));
}

function matchTimetableCourse(record: CourseRecord, curriculum: Curriculum) {
  if (record.semester < 1) return;
  const name = normalizedName(record.name);
  // 冰岩课表的 [工训] 并成一条，按培养方案里的「工程训练（七）」算；各种体育项目都归「大学体育」。
  const training = name === '工训' || name === '工程实践训练' || name === '工程训练';
  const sports = isSportsCourse(record.name);
  if (!training && !sports) return;
  const title = training ? /^工程训练\(/ : /^大学体育\(/;
  const matching = curriculum.courses.filter((course) =>
    title.test(normalizedName(course.name)) &&
    (course.semesterList?.length ? course.semesterList.includes(record.semester)
      : course.semester > 0 && record.semester >= course.semester && record.semester <= (course.semesterEnd ?? course.semester)));
  return matching.length === 1 ? matching[0] : undefined;
}

/** 课程实际覆盖的学期：优先用学期列表，其次用起止学期。 */
function courseSemesters(course: Curriculum['courses'][number]): number[] {
  if (course.semesterList?.length) return course.semesterList;
  const start = course.semester;
  if (start < 1) return [];
  const end = Math.max(start, course.semesterEnd ?? start);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/**
 * 没有课表/成绩数据时按培养方案推荐学期推断：
 * 早于当前学期的课程算已修，当前学期（含跨到当前学期的课）算在修。
 * 只用于学分进度，不参与加权（没有分数）。
 */
export function inferredCurriculumCourses(curriculum: Curriculum, semester: number): CourseRecord[] {
  const current = Math.max(1, Math.trunc(semester));
  const inferred: CourseRecord[] = [];
  for (const course of curriculum.courses) {
    const semesters = courseSemesters(course);
    if (!semesters.length) continue;
    const first = Math.min(...semesters);
    const inProgress = semesters.includes(current);
    const completed = first < current && !inProgress;
    if (!inProgress && !completed) continue;
    inferred.push({
      id: `cur-assumed:${course.code || course.name}`,
      code: course.code,
      name: course.name,
      credits: course.credits,
      category: course.category,
      categoryKnown: true,
      categorySource: 'curriculum',
      moduleId: course.moduleId,
      semester: first,
      status: inProgress ? 'in_progress' : 'completed',
      score: null,
      assumed: true,
      creditStatus: 'confirmed',
      creditSource: 'curriculum',
      source: 'manual',
    });
  }
  return inferred;
}

export interface MatchCurriculumOptions {
  /** 被用户隐藏的课程 id（冰岩/手动/培养方案推断等） */
  dismissed?: ReadonlySet<string>;
  /** 冰岩原始课表是否存在本学期在修课程；即使这些课被隐藏，也不再用培养方案补在修 */
  syncedInProgress?: boolean;
}

export function matchCurriculum(
  courses: CourseRecord[],
  curriculum: Curriculum,
  assigned?: Map<string, string>,
  modules?: Map<string, CourseCategory>,
  semester?: number,
  options: MatchCurriculumOptions = {},
): CourseRecord[] {
  const records: CourseRecord[] = courses.map((record): CourseRecord => {
    const matched = findCurriculumCourse(curriculum, record.name, record.code) ?? matchTimetableCourse(record, curriculum);
    const extracurricular = matched ? undefined : curriculum.extracurricularCourses?.find((course) =>
      course.credits > 0 && normalizedName(course.name) === normalizedName(record.name));
    if (extracurricular) {
      return { ...record, extracurricular: true, credits: extracurricular.credits, category: '必修',
        categoryKnown: true, categorySource: 'curriculum', creditSource: 'curriculum', creditStatus: 'confirmed' };
    }
    const confirmation = assigned?.get(courseMembershipID(record));
    const moduleCategory = confirmation ? modules?.get(confirmation) : undefined;
    const useCredits = Boolean(matched && matched.credits > 0);
    const keepCategory = record.categorySource === 'user' && !moduleCategory;
    return {
      ...record,
      code: matched ? matched.code : record.code,
      category: moduleCategory ?? (keepCategory ? record.category : matched ? matched.category : record.category),
      categoryKnown: Boolean(moduleCategory || matched) || record.categoryKnown,
      categorySource: moduleCategory ? 'user' : matched && !keepCategory ? 'curriculum' : record.categorySource,
      moduleId: confirmation ?? (matched ? matched.moduleId : undefined),
      credits: useCredits && matched ? matched.credits : record.credits,
      creditSource: useCredits ? 'curriculum' : record.creditSource,
      creditStatus: useCredits ? 'confirmed' : record.creditStatus,
    };
  }).filter((record) => !options.dismissed?.has(record.id));
  if (!semester) return records;
  // 冰岩已经同步出在修课程时，在修以同步结果为准，不再按培养方案推断；
  // 推断只补早学期的已修课程。
  const syncedInProgress = options.syncedInProgress ?? courses.some((course) => course.status === 'in_progress' && course.source === 'bingyan');
  // 早学期课按已修、当前学期课按在修补上，已有同名/同代码记录的不重复加。
  const knownCodes = new Set(records.map((course) => course.code).filter(Boolean));
  const knownNames = new Set(records.map((course) => normalizedName(course.name)));
  for (const course of inferredCurriculumCourses(curriculum, semester)) {
    if (syncedInProgress && course.status === 'in_progress') continue;
    if (options.dismissed?.has(course.id)) continue;
    if ((course.code && knownCodes.has(course.code)) || knownNames.has(normalizedName(course.name))) continue;
    records.push(course);
  }
  return records;
}

export function curriculumRecords(courses: CourseRecord[], curriculum: Curriculum) {
  const known = new Map(curriculum.courses.map((course) => [course.code, course]));
  const picked = new Map<string, CourseRecord>();
  const rank = (course: CourseRecord) => course.score !== null && course.score >= 60 ? 3 : course.status === 'in_progress' ? 2 : 1;
  for (const record of courses) {
    const required = known.get(record.code);
    if ((!required && !record.moduleId) || (record.status === 'completed' && record.score === null && !record.assumed)) continue;
    const identity = record.code || record.syncedId || record.id;
    const previous = picked.get(identity);
    if (!previous || rank(record) > rank(previous)) {
      picked.set(identity, { ...record, credits: record.credits || required?.credits || 0,
        category: required && record.moduleId === required.moduleId ? required.category : record.category });
    }
  }
  return [...picked.values()];
}

export function policyRecords(courses: CourseRecord[], policy: PolicyFilter | undefined, enrollmentYear: number | undefined) {
  if (!policy) return courses;
  const moduleIds = new Set(policy.includedModuleIds);
  // 素质教育基础必修（思政、英语、语文、体育）按统一口径计入加权，不受细则模块范围影响。
  const GENERAL_REQUIRED = 'general-required';
  const eligible = courses.filter((course) => {
    if (moduleIds.size) {
      if (course.moduleId) {
        if (!moduleIds.has(course.moduleId) && course.moduleId !== GENERAL_REQUIRED) return false;
      } else if (course.category !== '必修') {
        // 培养方案没收录的课没有模块可查：公共必修（如军事理论）按必修计入，选修和未知类别不计。
        return false;
      }
    }
    const validTerm = course.term && /^\d{4}[12]$/.test(course.term);
    const year = validTerm ? Number(course.term?.slice(0, 4)) : 0;
    if (policy.firstAcademicYears && enrollmentYear && (year < enrollmentYear || year >= enrollmentYear + policy.firstAcademicYears)) return false;
    if (!policy.termCutoff) return true;
    const end = course.term?.endsWith('1') ? `${year + 1}-01-31` : `${year + 1}-08-31`;
    const date = course.gradedOn || (validTerm ? end : '');
    return Boolean(date && date <= policy.termCutoff);
  }).map((course) => course.gradeLabel && policy.gradeScaleValues?.[course.gradeLabel] !== undefined
    ? { ...course, score: policy.gradeScaleValues[course.gradeLabel] } : course);
  const first = Boolean(policy.retake?.includes('首次') || policy.retake?.includes('第一次'));
  const highest = Boolean(policy.retake?.includes('最高'));
  if (!first && !highest) return eligible;

  const attempts = new Map<string, CourseRecord>();
  for (const course of eligible) {
    if (course.score === null || (first && course.retake)) continue;
    const code = course.code || course.syncedId || `${normalizedName(course.name)}:${course.instructor ?? ''}`;
    const previous = attempts.get(code);
    if (!previous || (first && (course.term ?? '') < (previous.term ?? '')) || (highest && course.score > (previous.score ?? 0))) {
      attempts.set(code, course);
    }
  }
  return [...eligible.filter((course) => course.score === null), ...attempts.values()];
}
