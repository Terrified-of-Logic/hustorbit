import { findCurriculumCourse, type CourseCategory, type CourseRecord, type Curriculum, type CurriculumCourse } from '@hustorbit/rules';
import { z } from 'zod';
import type { ManualCourseInput } from '@/app/store';

export const COURSE_CATEGORIES = ['必修', '限选', '任选', '实践'] as const;

export const COURSE_NAME_MAX = 50;
export const COURSE_INSTRUCTOR_MAX = 80;
export const COURSE_CREDITS_MAX = 60;

/** 课程编辑表单的字段值；数字字段保留字符串，便于直接绑定原生输入框。 */
export interface CourseFormValues {
  completed: boolean;
  term: string;
  name: string;
  code: string;
  credits: string;
  category: string;
  score: string;
  gradeLabel: string;
  instructor: string;
  gradedOn: string;
  retake: boolean;
}

export interface CourseSchemaOptions {
  curriculum: Curriculum;
  course?: CourseRecord;
}

export interface CourseMatch {
  matched?: CurriculumCourse;
  original: boolean;
  planCredits?: number;
}

/** 培养方案匹配与锁定学分，表单校验和展示共用同一份口径。 */
export function courseMatch(
  curriculum: Curriculum,
  values: Pick<CourseFormValues, 'name' | 'code'>,
  course?: CourseRecord,
): CourseMatch {
  const matched = findCurriculumCourse(curriculum, values.name, values.code.trim());
  const original = course !== undefined && values.name === course.name && values.code === course.code;
  const planCredits = matched?.credits || (original && course.creditSource === 'curriculum' ? course.credits : undefined);
  return { matched, original, planCredits };
}

export function initialCourseValues(completed: boolean, term: string, course?: CourseRecord): CourseFormValues {
  return {
    completed,
    term,
    name: course?.name ?? '',
    code: course?.code ?? '',
    credits: course?.credits ? String(course.credits) : '',
    category: course?.categoryKnown === false ? '' : course?.category ?? '必修',
    score: course?.score == null ? '' : String(course.score),
    gradeLabel: course?.gradeLabel ?? '',
    instructor: course?.instructor ?? '',
    gradedOn: course?.gradedOn ?? '',
    retake: course?.retake ?? false,
  };
}

function parsedNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function isDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function courseFormSchema({ curriculum, course }: CourseSchemaOptions) {
  return z
    .object({
      completed: z.boolean(),
      term: z.string(),
      name: z.string(),
      code: z.string(),
      credits: z.string(),
      category: z.string(),
      score: z.string(),
      gradeLabel: z.string(),
      instructor: z.string(),
      gradedOn: z.string(),
      retake: z.boolean(),
    })
    .superRefine((values, ctx) => {
      const fail = (field: keyof CourseFormValues, message: string) => {
        ctx.addIssue({ code: 'custom', path: [field], message });
      };
      // 顺序与表单内错误提示、焦点顺序保持一致：课程名 → 成绩 → 学分 → 类别 → 学期 → 教师 → 出分日期。
      const name = values.name.trim();
      if (!name) fail('name', '请填写课程名');
      else if ([...name].length > COURSE_NAME_MAX) fail('name', '课程名最多 50 个字符');

      if (values.completed && !values.gradeLabel) {
        const score = parsedNumber(values.score);
        if (score === undefined || score < 0 || score > 100) fail('score', '请输入 0–100 的百分制成绩');
      }

      const { planCredits } = courseMatch(curriculum, values, course);
      const credits = planCredits ?? parsedNumber(values.credits);
      if (credits === undefined || credits <= 0 || credits > COURSE_CREDITS_MAX) {
        fail('credits', '学分须大于 0 且不超过 60');
      }

      if (!(COURSE_CATEGORIES as readonly string[]).includes(values.category)) fail('category', '请核对并选择课程类别');
      if (!values.term.trim()) fail('term', '请选择学期');
      if (values.completed && [...values.instructor.trim()].length > COURSE_INSTRUCTOR_MAX) fail('instructor', '教师名最多 80 字符');
      if (values.completed && values.gradedOn && !isDateOnly(values.gradedOn)) fail('gradedOn', '请选择有效出分日期');
    });
}

export interface ManualCourseInputContext {
  course?: CourseRecord;
  matched?: CurriculumCourse;
  planCredits?: number;
}

/** 把已通过校验的表单值整理成提交给课程接口的 payload，保持迁移前的字段与条件展开。 */
export function buildManualCourseInput(
  values: CourseFormValues,
  { course, matched, planCredits }: ManualCourseInputContext,
): ManualCourseInput {
  const completed = values.completed;
  return {
    name: values.name.trim(),
    category: values.category as CourseCategory,
    term: values.term,
    credits: planCredits ?? Number(values.credits),
    courseCode: matched?.code || values.code.trim(),
    courseId: course?.syncedId ?? (course?.id.startsWith('manual-') ? course.id : undefined),
    score: completed && !values.gradeLabel ? Number(values.score) : null,
    ...(completed && { gradeLabel: values.gradeLabel, gradedOn: values.gradedOn, instructor: values.instructor, retake: values.retake }),
  };
}
