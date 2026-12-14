import { diffDays } from './date';
import { examStartAt } from './exams';
import type { AdmissionPolicy, CourseRecord } from './types';

export type RiskLevel = '高' | '中' | '低';

export interface ReviewItem {
  course: CourseRecord;
  /** 占本次规划课程学分的比例 */
  weight: number;
  /** 与参考分的差距，未填预估时不推测 */
  room: number | null;
  /** 预估分 - 参考分，正数高于参考、负数低于参考；未填预估时为 null */
  gap: number | null;
  estimate: number | null;
  risk: RiskLevel | null;
  daysToExam?: number;
  /** 复习优先级占比，排期前计算 */
  priority: number;
  suggestedMinutes: number;
  reason: string;
}

export interface ReviewOptions {
  /** 用目标加权作单科复习参考 */
  target?: number;
  today?: string;
  /** 当前时刻；用于判断今天考试是否已经开考 */
  now?: Date;
  /** 冰岩本学期课程已接管时，只安排有 [考试] 且尚未开考的课程 */
  examMode?: boolean;
  term?: string;
  weeklyHours?: number;
  improveCourses?: string[];
}

export const EXAMPLE_REVIEW_HOURS = 7;

/** 在修课程没有成绩、也没有单独预估时的默认估计分，和前端滑块的默认位置一致。 */
export const DEFAULT_EXPECTED = 85;

/** @deprecated 用 DEFAULT_EXPECTED；保留旧名字。 */
export const CONSERVATIVE_ESTIMATE = DEFAULT_EXPECTED;

export function countedCourses(courses: CourseRecord[], policy: AdmissionPolicy): CourseRecord[] {
  return courses.filter((course) => !course.extracurricular && course.credits > 0 &&
    (course.categoryKnown === false ? policy.weighted.includedCategories.length === 4 : policy.weighted.includedCategories.includes(course.category)));
}

/** 每门课提高 10 分对总加权的拉动。 */
export function courseLeverage(courses: CourseRecord[], policy: AdmissionPolicy): Record<string, number> {
  const counted = countedCourses(courses, policy);
  const total = counted.reduce((sum, course) => sum + course.credits, 0);
  const leverage: Record<string, number> = {};
  for (const course of courses) {
    leverage[course.id] = total > 0 && counted.includes(course) ? (10 * course.credits) / total : 0;
  }
  return leverage;
}

export function estimateScore(course: CourseRecord): number {
  if (course.score !== null) return course.score;
  return course.expectedScore ?? DEFAULT_EXPECTED;
}

export function riskOf(course: CourseRecord): RiskLevel | null {
  const estimate = course.score ?? course.expectedScore;
  if (estimate == null) return null;
  if (estimate < 70) return '高';
  return estimate < 80 ? '中' : '低';
}

export function reviewMinutes(hours = EXAMPLE_REVIEW_HOURS): number {
  return Number.isFinite(hours) ? Math.floor(Math.max(0, Math.min(60, hours)) * 60 + 1e-9) : 0;
}

export function reviewDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours && `${hours} 小时`, rest && `${rest} 分钟`].filter(Boolean).join(' ') || '0 分钟';
}

function courseKey(value: string) {
  return value.normalize('NFKC').replace(/\s/g, '').toLowerCase();
}

/** 最大余数法，避免逐门四舍五入后超过总量。 */
function distribute(weights: number[], budget: number) {
  const sum = weights.reduce((total, value) => total + value, 0);
  const exact = weights.map((value) => budget * value / sum);
  const result = exact.map(Math.floor);
  const left = budget - result.reduce((total, value) => total + value, 0);
  const fractions = exact.map((value, i) => ({ i, fraction: value - result[i] }));
  fractions.sort((a, b) => b.fraction - a.fraction);
  for (const { i } of fractions.slice(0, left)) result[i]++;
  return result;
}

/** 每天可用时间相同。先锁定考前时间不足的一组课，余量再按权重分给其余课。 */
function schedule(weights: number[], deadlines: number[], budget: number) {
  const result = weights.map(() => 0);
  function allocate(indices: number[], start: number, end: number) {
    if (!indices.length) return;
    // 时间充足时优先给出易于执行的 5 分钟整段，小额或有零头时精确到分钟。
    const span = end - start;
    const unit = span % 5 === 0 && span >= indices.length * 5 ? 5 : 1;
    const shares = distribute(indices.map((i) => weights[i]), span / unit).map((value) => value * unit);
    // 按考前可用量与需求的比例选最紧张的截止日，避免后考课程被提前占满的时间挤掉。
    let cutoff = 0;
    let minRatio = 1;
    for (let day = 1; day < 7; day++) {
      const available = Math.floor(budget * day / 7) - start;
      const wanted = indices.reduce((sum, i, j) => sum + (deadlines[i] <= day ? shares[j] : 0), 0);
      if (wanted > 0 && available >= 0 && available / wanted < minRatio) {
        minRatio = available / wanted;
        cutoff = day;
      }
    }
    if (cutoff) {
      const split = Math.floor(budget * cutoff / 7);
      allocate(indices.filter((i) => deadlines[i] <= cutoff), start, split);
      allocate(indices.filter((i) => deadlines[i] > cutoff), split, end);
      return;
    }
    indices.forEach((i, j) => { result[i] = shares[j]; });
  }
  allocate(weights.map((_, i) => i), 0, budget);
  return result;
}

export function reviewPriority(
  courses: CourseRecord[],
  policy: AdmissionPolicy,
  options: ReviewOptions = {},
): ReviewItem[] {
  const now = options.now ?? new Date();
  const today = options.today ?? new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(now);
  const target = options.target ?? DEFAULT_EXPECTED;
  const focus = new Set(options.improveCourses?.map(courseKey));
  const active = countedCourses(courses, policy).filter((course) =>
    course.status === 'in_progress' && (!course.creditStatus || course.creditStatus === 'confirmed') &&
    (!options.term || !course.term || !/^\d{4}[12]$/.test(course.term) || course.term === options.term));
  // 有实际在修记录时，推断课程只有在用户填过预估分后才分配时间。
  const hasActual = active.some((course) => !course.assumed);
  const list = active.filter((course) => {
    if (options.examMode) {
      if (!course.examAt) return false;
      const startAt = examStartAt(course);
      if (!startAt) return course.examAt.slice(0, 10) >= today;
      if (Date.parse(startAt) <= now.getTime()) return false;
    } else if (course.examAt && course.examAt.slice(0, 10) <= today) {
      return false;
    }
    return !hasActual || !course.assumed || course.expectedScore != null;
  });
  if (!list.length) return [];
  const totalCredits = list.reduce((sum, course) => sum + course.credits, 0);
  const ranked = list.map((course) => {
    const weight = course.credits / totalCredits;
    const estimate = course.score ?? course.expectedScore ?? null;
    const room = estimate === null ? null : Math.max(0, target - estimate);
    const scoreGap = estimate === null ? null : Number((estimate - target).toFixed(1));
    const risk = riskOf(course);
    const examStart = options.examMode ? examStartAt(course) : undefined;
    const minutesToExam = examStart ? (Date.parse(examStart) - now.getTime()) / 60_000 : undefined;
    const daysToExam = course.examAt ? diffDays(course.examAt.slice(0, 10), today) : undefined;
    const soon = options.examMode && minutesToExam !== undefined
      ? minutesToExam > 0 && minutesToExam <= 7 * 1_440
      : daysToExam !== undefined && daysToExam > 0 && daysToExam <= 7;
    const preferred = focus.has(courseKey(course.name));
    // 保留按学分分配的基础复习量，限制分差加成，避免一门低分课挤掉其余课。
    const gap = Math.min(room ?? 0, 20) / 10;
    const riskBoost = risk === '高' ? 1 : risk === '中' ? 0.5 : 0;
    const urgency = soon
      ? daysToExam === 0 && minutesToExam !== undefined
        ? Math.max(0, 1 - minutesToExam / (7 * 1_440))
        : (8 - Math.max(0, daysToExam ?? 0)) / 7
      : 0;
    const value = weight * (1 + gap + riskBoost + (preferred ? 0.5 : 0)) * (1 + urgency);
    const reason = [
      `${course.credits} 学分`,
      course.assumed ? '培养方案推断' : '',
      estimate === null ? '' : `预估 ${estimate} 分`,
      risk && risk !== '低' ? `${risk}风险` : '',
      preferred ? '想提升的课程' : '',
      daysToExam === 0 && options.examMode ? '今天考试'
        : daysToExam === 1 ? '明天考试' : soon ? `${daysToExam} 天后考试` : '',
    ].filter(Boolean).join(' ');
    return { course, weight, estimate, room, gap: scoreGap, risk, daysToExam, value, reason };
  }).sort((a, b) => b.value - a.value || b.course.credits - a.course.credits || a.course.id.localeCompare(b.course.id));

  const weights = ranked.map((item) => item.value);
  const priorities = distribute(weights, 100);
  const minutes = schedule(weights, ranked.map((item) => item.daysToExam ?? 7), reviewMinutes(options.weeklyHours));
  return ranked.map(({ value, ...item }, i) => ({ ...item, priority: priorities[i], suggestedMinutes: minutes[i] }));
}
