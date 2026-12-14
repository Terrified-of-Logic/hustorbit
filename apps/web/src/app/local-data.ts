import type { CourseCategory, CourseRecord, Difficulty } from '@hustorbit/rules';
import { readJson } from './storage';

export interface LocalData {
  /** 本地数据格式版本；读入旧数据时由 sanitizeLocalData 统一补齐。 */
  version: number;
  manualCourses: CourseRecord[];
  difficulty: Record<string, Difficulty>;
  /** 在修课程的本人预估分，键是课程 id，值 0..100 */
  expected: Record<string, number>;
  reviewHours?: number;
}

export const LOCAL_DATA_VERSION = 1;
export const EMPTY: LocalData = { version: LOCAL_DATA_VERSION, manualCourses: [], difficulty: {}, expected: {} };
export const dataKey = (accountId: string) => `data:${accountId}`;

const categories: CourseCategory[] = ['必修', '限选', '任选', '实践'];
const difficulties: Difficulty[] = ['吃力', '正常', '轻松'];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeCourse(value: unknown): CourseRecord | null {
  if (!isRecord(value) || typeof value.id !== 'string' || !value.id || typeof value.name !== 'string' || !value.name) return null;
  const numericScore = typeof value.score === 'string' && value.score.trim() ? Number(value.score) : value.score;
  const score = typeof numericScore === 'number' && Number.isFinite(numericScore) ? numericScore : null;
  const credits = typeof value.credits === 'number' && Number.isFinite(value.credits) ? value.credits : 0;
  const category = categories.includes(value.category as CourseCategory) ? value.category as CourseCategory : '任选';
  const status = value.status === 'completed' || value.status === 'in_progress'
    ? value.status
    : score !== null ? 'completed' : 'in_progress';
  return {
    ...(value as unknown as CourseRecord),
    id: value.id,
    code: typeof value.code === 'string' ? value.code : '',
    name: value.name,
    credits,
    category,
    semester: typeof value.semester === 'number' ? value.semester : 0,
    status,
    score,
    source: value.source === 'bingyan' || value.source === 'manual' ? value.source : 'manual',
  };
}

export function sanitizeLocalData(value: unknown): LocalData {
  if (!isRecord(value)) return EMPTY;
  const manualCourses = Array.isArray(value.manualCourses)
    ? value.manualCourses.map(normalizeCourse).filter((course): course is CourseRecord => course !== null)
    : [];
  const difficulty = isRecord(value.difficulty)
    ? Object.fromEntries(Object.entries(value.difficulty).filter(([, item]) =>
      typeof item === 'string' && difficulties.includes(item as Difficulty))) as Record<string, Difficulty>
    : {};
  const expected = isRecord(value.expected)
    ? Object.fromEntries(Object.entries(value.expected).filter(([, item]) =>
      typeof item === 'number' && Number.isFinite(item)).map(([id, item]) => [id, Math.max(0, Math.min(100, item as number))]))
    : {};
  const reviewHours = typeof value.reviewHours === 'number' && Number.isFinite(value.reviewHours)
    ? Math.max(0, value.reviewHours)
    : undefined;
  return { version: LOCAL_DATA_VERSION, manualCourses, difficulty, expected, reviewHours };
}

export function loadLocalData(accountId: string | null): LocalData {
  return accountId ? sanitizeLocalData(readJson<unknown>(dataKey(accountId), {})) : EMPTY;
}
