import type { CourseRecord, Curriculum } from '@hustorbit/rules';
import { describe, expect, it } from 'vitest';
import {
  buildManualCourseInput,
  courseFormSchema,
  courseMatch,
  initialCourseValues,
  type CourseFormValues,
  type CourseSchemaOptions,
} from './course-form';

const curriculum: Curriculum = {
  college: 'cs',
  collegeName: '计算机科学与技术学院',
  major: '计算机科学与技术',
  version: 'test',
  sourceUrl: '',
  crawledAt: '2026-12-08',
  categories: [{ name: '必修', requiredCredits: 10 }],
  courses: [
    { code: 'MATH101', name: '高等数学', credits: 4.5, category: '必修', semester: 1 },
    { code: 'CS101', name: '程序设计', credits: 3, category: '必修', semester: 1 },
  ],
};

function courseValues(overrides: Partial<CourseFormValues> = {}): CourseFormValues {
  return {
    completed: false,
    term: '20261',
    name: '线性代数',
    code: '',
    credits: '3',
    category: '必修',
    score: '',
    gradeLabel: '',
    instructor: '',
    gradedOn: '',
    retake: false,
    ...overrides,
  };
}

function courseRecord(overrides: Partial<CourseRecord> = {}): CourseRecord {
  return {
    id: 'gr_1',
    code: 'MATH101',
    name: '高等数学',
    credits: 4.5,
    category: '必修',
    semester: 1,
    status: 'completed',
    score: 90,
    source: 'manual',
    ...overrides,
  };
}

function parseIssues(input: Partial<CourseFormValues>, options: CourseSchemaOptions = { curriculum }) {
  const result = courseFormSchema(options).safeParse(courseValues(input));
  return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

function isValid(input: Partial<CourseFormValues>, options: CourseSchemaOptions = { curriculum }) {
  return courseFormSchema(options).safeParse(courseValues(input)).success;
}

describe('courseFormSchema', () => {
  it('课程名为必填，空白也视为未填写', () => {
    expect(parseIssues({ name: '' })).toEqual([{ path: 'name', message: '请填写课程名' }]);
    expect(parseIssues({ name: '   ' })).toEqual([{ path: 'name', message: '请填写课程名' }]);
    expect(parseIssues({ name: '线'.repeat(51) })).toEqual([{ path: 'name', message: '课程名最多 50 个字符' }]);
  });

  it('课程类别必须从固定选项中选择', () => {
    expect(parseIssues({ category: '' })).toEqual([{ path: 'category', message: '请核对并选择课程类别' }]);
    expect(parseIssues({ category: '其他' })).toEqual([{ path: 'category', message: '请核对并选择课程类别' }]);
  });

  it('学分必填且须大于 0、不超过 60', () => {
    for (const credits of ['', '0', '60.01', 'abc']) {
      expect(parseIssues({ credits })).toEqual([{ path: 'credits', message: '学分须大于 0 且不超过 60' }]);
    }
    expect(isValid({ credits: '0.01' })).toBe(true);
    expect(isValid({ credits: '60' })).toBe(true);
    expect(isValid({ credits: '4.5' })).toBe(true);
  });

  it('锁定学分来自培养方案时不要求手填学分', () => {
    expect(isValid({ name: '高等数学', credits: '' })).toBe(true);
    const course = courseRecord({ name: '旧课', code: 'OLD', credits: 2, creditSource: 'curriculum' });
    expect(isValid({ name: '旧课', code: 'OLD', credits: '' }, { curriculum, course })).toBe(true);
    expect(isValid({ name: '旧课', code: 'OLD', credits: '99' }, { curriculum, course })).toBe(true);
  });

  it('已修课程要求 0–100 的百分制成绩，在修课程不要求', () => {
    expect(parseIssues({ completed: true, score: '' })).toEqual([{ path: 'score', message: '请输入 0–100 的百分制成绩' }]);
    for (const score of ['-1', '100.5', 'abc']) {
      expect(parseIssues({ completed: true, score })).toEqual([{ path: 'score', message: '请输入 0–100 的百分制成绩' }]);
    }
    expect(isValid({ completed: true, score: '88.5' })).toBe(true);
    expect(isValid({ completed: true, score: '0' })).toBe(true);
    expect(isValid({ completed: true, score: '100' })).toBe(true);
    expect(isValid({ completed: false, score: '' })).toBe(true);
  });

  it('选择等级成绩后不再要求百分制成绩', () => {
    expect(isValid({ completed: true, gradeLabel: '优秀', score: '' })).toBe(true);
    expect(isValid({ completed: true, gradeLabel: '优秀', score: 'abc' })).toBe(true);
  });

  it('学期必填，教师与出分日期做长度和日期格式校验', () => {
    expect(parseIssues({ term: '   ' })).toEqual([{ path: 'term', message: '请选择学期' }]);
    expect(parseIssues({ completed: true, score: '90', instructor: '师'.repeat(81) }))
      .toEqual([{ path: 'instructor', message: '教师名最多 80 字符' }]);
    expect(parseIssues({ completed: true, score: '90', gradedOn: '2026-02-31' }))
      .toEqual([{ path: 'gradedOn', message: '请选择有效出分日期' }]);
    expect(parseIssues({ completed: true, score: '90', gradedOn: '2026/12/01' }))
      .toEqual([{ path: 'gradedOn', message: '请选择有效出分日期' }]);
    expect(isValid({ completed: true, score: '90', gradedOn: '2026-12-01', instructor: '张老师' })).toBe(true);
  });

  it('多个错误按表单顺序输出：课程名 → 成绩 → 学分 → 类别', () => {
    expect(parseIssues({ completed: true, name: '', category: '', credits: '', score: '' })).toEqual([
      { path: 'name', message: '请填写课程名' },
      { path: 'score', message: '请输入 0–100 的百分制成绩' },
      { path: 'credits', message: '学分须大于 0 且不超过 60' },
      { path: 'category', message: '请核对并选择课程类别' },
    ]);
  });

  it('合法的在修课程与已修课程都能通过', () => {
    expect(isValid({})).toBe(true);
    expect(isValid({
      completed: true,
      name: '高等数学',
      score: '95',
      credits: '4.5',
      gradeLabel: '',
      instructor: '张老师',
      gradedOn: '2026-12-01',
      retake: true,
    })).toBe(true);
  });
});

describe('courseMatch', () => {
  it('按课程名匹配培养方案并带出学分，已有课程可回退到培养方案来源学分', () => {
    expect(courseMatch(curriculum, { name: '高等数学', code: '' })).toEqual({
      matched: curriculum.courses[0],
      original: false,
      planCredits: 4.5,
    });
    const course = courseRecord({ name: '旧课', code: 'OLD', credits: 2, creditSource: 'curriculum' });
    expect(courseMatch(curriculum, { name: '旧课', code: 'OLD' }, course)).toEqual({
      matched: undefined,
      original: true,
      planCredits: 2,
    });
  });
});

describe('buildManualCourseInput', () => {
  it('已修课程提交换算后的 payload，锁定学分覆盖手填值并保留扩展字段', () => {
    const values = courseValues({
      completed: true,
      name: ' 高等数学 ',
      code: '',
      credits: '99',
      category: '必修',
      score: '88.5',
      gradeLabel: '',
      instructor: '张老师',
      gradedOn: '2026-12-01',
      retake: true,
    });
    expect(buildManualCourseInput(values, {
      matched: curriculum.courses[0],
      planCredits: 4.5,
    })).toEqual({
      name: '高等数学',
      category: '必修',
      term: '20261',
      credits: 4.5,
      courseCode: 'MATH101',
      courseId: undefined,
      score: 88.5,
      gradeLabel: '',
      gradedOn: '2026-12-01',
      instructor: '张老师',
      retake: true,
    });
  });

  it('在修课程提交 score 为 null，且不带已修课程专属字段', () => {
    const input = buildManualCourseInput(courseValues({
      name: ' 线性代数 ',
      code: ' CS101 ',
      credits: '2.5',
      category: '限选',
      instructor: '不该提交',
      gradedOn: '2026-12-01',
      retake: true,
    }), {});
    expect(input).toEqual({
      name: '线性代数',
      category: '限选',
      term: '20261',
      credits: 2.5,
      courseCode: 'CS101',
      courseId: undefined,
      score: null,
    });
    expect(input).not.toHaveProperty('gradeLabel');
    expect(input).not.toHaveProperty('gradedOn');
    expect(input).not.toHaveProperty('instructor');
    expect(input).not.toHaveProperty('retake');
  });

  it('等级成绩覆盖百分制，成绩提交 null', () => {
    const input = buildManualCourseInput(courseValues({
      completed: true,
      gradeLabel: '优秀',
      score: '10',
      gradedOn: '2026-12-01',
    }), {});
    expect(input.score).toBeNull();
    expect(input.gradeLabel).toBe('优秀');
  });

  it('课程 ID 和代码沿用编辑前的优先级', () => {
    const synced = courseRecord({ id: 'bingyan-1', syncedId: 'sync-1', code: 'MATH101' });
    expect(buildManualCourseInput(courseValues({ completed: true, score: '90', code: 'OTHER' }), { course: synced }).courseId).toBe('sync-1');
    const manual = courseRecord({ id: 'manual-abc', syncedId: undefined, code: 'MATH101' });
    expect(buildManualCourseInput(courseValues({ completed: true, score: '90' }), { course: manual }).courseId).toBe('manual-abc');
    expect(buildManualCourseInput(courseValues({ completed: true, score: '90', code: 'OTHER' }), {
      course: synced,
      matched: curriculum.courses[0],
    }).courseCode).toBe('MATH101');
    expect(buildManualCourseInput(courseValues({ completed: true, score: '90', code: ' OTHER ' }), { course: synced }).courseCode).toBe('OTHER');
  });
});

describe('initialCourseValues', () => {
  it('新增课程默认在修并带出当前学期，已有课程保留成绩、教师和未知类别', () => {
    expect(initialCourseValues(false, '20261')).toEqual({
      completed: false,
      term: '20261',
      name: '',
      code: '',
      credits: '',
      category: '必修',
      score: '',
      gradeLabel: '',
      instructor: '',
      gradedOn: '',
      retake: false,
    });

    const unknownCategory = courseRecord({ name: '未知类别课', code: 'X1', category: '必修', categoryKnown: false, credits: 2, score: null, status: 'in_progress', instructor: '李老师', gradedOn: '2026-11-30', retake: true });
    expect(initialCourseValues(true, '20261', unknownCategory)).toEqual({
      completed: true,
      term: '20261',
      name: '未知类别课',
      code: 'X1',
      credits: '2',
      category: '',
      score: '',
      gradeLabel: '',
      instructor: '李老师',
      gradedOn: '2026-11-30',
      retake: true,
    });
  });
});
