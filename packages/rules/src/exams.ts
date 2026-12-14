import type { CourseRecord } from './types';

/**
 * 华中科技大学节次开始时刻（冬令时 10 月 1 日—次年 4 月 30 日，夏令时 5 月 1 日—9 月 30 日）。
 * 来源：华中科技大学办公室发布的秋季/夏季作息时间表。
 * 秋季：https://mat.hust.edu.cn/info/1431/7453.htm
 * 夏季：https://mse.hust.edu.cn/info/1181/11298.htm
 * 季节区间：https://ppf-mat.hust.edu.cn/info/1045/1868.htm
 */
const PERIOD_START = {
  winter: ['08:00', '08:55', '10:10', '11:05', '14:00', '14:50', '15:55', '16:45', '18:30', '19:20', '20:15', '21:05'],
  summer: ['08:00', '08:55', '10:10', '11:05', '14:30', '15:20', '16:25', '17:15', '19:00', '19:50', '20:45', '21:35'],
} as const;

export function examSeason(examAt: string) {
  const month = Number(examAt.slice(5, 7));
  return month >= 5 && month <= 9 ? 'summer' : 'winter';
}

/** 按考试日期和开始节次换算开考时刻；冰岩只给节次，时刻来自学校固定作息表。 */
export function examStartClock(examAt: string, startPeriod?: number) {
  if (!startPeriod || !Number.isInteger(startPeriod) || startPeriod < 1 || startPeriod > 12) return undefined;
  return PERIOD_START[examSeason(examAt)][startPeriod - 1];
}

/** 开考时刻（带 +08:00 时区）；缺少节次时无法换算，返回 undefined。 */
export function examStartAt(course: Pick<CourseRecord, 'examAt' | 'examStartPeriod'>) {
  if (!course.examAt) return undefined;
  const clock = examStartClock(course.examAt, course.examStartPeriod);
  return clock ? `${course.examAt}T${clock}:00+08:00` : undefined;
}

export function examStartLabel(course: Pick<CourseRecord, 'examAt' | 'examStartPeriod'>) {
  if (!course.examAt) return undefined;
  const clock = examStartClock(course.examAt, course.examStartPeriod);
  return `${course.examAt}${clock ? ` ${clock}` : ''}`;
}

/** 距离考试还有多久；24 小时内精确到小时/分钟，超过 24 小时只显示天数。 */
export function formatExamRemaining(startAt: string, now: Date) {
  const diffMinutes = Math.ceil((Date.parse(startAt) - now.getTime()) / 60_000);
  if (diffMinutes <= 0) return '已开考';
  if (diffMinutes >= 1_440) return `还有 ${Math.floor(diffMinutes / 1_440)} 天`;
  const hours = Math.floor(diffMinutes / 60);
  const minutes = diffMinutes % 60;
  if (hours > 0) return `还有 ${hours} 小时${minutes ? ` ${minutes} 分钟` : ''}`;
  return `还有 ${minutes} 分钟`;
}
