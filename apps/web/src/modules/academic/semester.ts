import { countedCourses, weightedScore } from '@hustorbit/rules';
import type { AdmissionPolicy, CourseRecord } from '@hustorbit/rules';

/** 一个学期的账目：只收计入加权、已出分的课程。 */
export interface SemesterEntry {
  /** grades.term；缺失时为空串 */
  term: string;
  label: string;
  courses: CourseRecord[];
  /** 计入加权的学分合计 */
  credits: number;
  /** 学期加权；没有可算课程时为 null */
  weighted: number | null;
}

function termNumber(term: string): number {
  return /^\d{4}[12]$/.test(term) ? Number(term) : -1;
}

/** 20251 → 2025–2026 秋季；认不出的学期原样显示。 */
export function termLabel(term: string): string {
  if (!term) return '学期未标注';
  if (!/^\d{4}[12]$/.test(term)) return term;
  const year = term.slice(0, 4);
  return `${year}–${Number(year) + 1} ${term.endsWith('1') ? '秋季' : '春季'}`;
}

/**
 * 按 grades.term 聚合学期账本。聚合口径和总加权一致：
 * 先按学院口径筛出计入课程，再只保留已出分记录。
 */
export function buildSemesterLedger(courses: CourseRecord[], policy: AdmissionPolicy): SemesterEntry[] {
  const groups = new Map<string, CourseRecord[]>();
  for (const course of countedCourses(courses, policy)) {
    if (course.status !== 'completed' || course.score === null) continue;
    const term = course.term?.trim() ?? '';
    const list = groups.get(term);
    if (list) list.push(course);
    else groups.set(term, [course]);
  }

  return [...groups.entries()]
    .map(([term, list]) => {
      const sorted = [...list].sort((a, b) => b.credits - a.credits || a.name.localeCompare(b.name, 'zh-Hans-CN'));
      return {
        term,
        label: termLabel(term),
        courses: sorted,
        credits: sorted.reduce((sum, course) => sum + course.credits, 0),
        weighted: weightedScore(sorted, policy).weighted,
      };
    })
    .sort((a, b) => termNumber(b.term) - termNumber(a.term));
}

/** 累计学分：所有已出分且及格课程的学分，不经过学院加权口径。 */
export function cumulativeCredits(courses: CourseRecord[]): { credits: number; courses: number } {
  const passed = courses.filter(
    (course) => course.status === 'completed' && course.score !== null && course.score >= 60 && course.credits > 0,
  );
  return {
    credits: passed.reduce((sum, course) => sum + course.credits, 0),
    courses: passed.length,
  };
}

/** 10 → "10"；10.3 → "10.3"。 */
export function creditText(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
