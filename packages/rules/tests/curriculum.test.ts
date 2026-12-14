import { describe, expect, it } from 'vitest';
import {
  courseMembershipID,
  curriculumRecords,
  findCurriculumCourse,
  inferredCurriculumCourses,
  matchCurriculum,
  moduleCategory,
  policyRecords,
  scenarioCourseID,
} from '../src/curriculum';
import { course, curriculum } from './helpers';

describe('moduleCategory', () => {
  it('按模块 id、名称和课程性质归类', () => {
    expect(moduleCategory({ id: 'practice-x', name: '实践', courses: [] })).toBe('实践');
    expect(moduleCategory({ id: 'm1', name: '专业必修', courses: [] })).toBe('必修');
    expect(moduleCategory({ id: 'm2', name: '专业选修', courses: [] })).toBe('限选');
    expect(moduleCategory({ id: 'm3', name: '通识课', courses: [] })).toBe('任选');
  });
});

describe('findCurriculumCourse', () => {
  it('优先按代码和规范名称匹配，处理括号和唯一包含关系', () => {
    expect(findCurriculumCourse(curriculum(), '随便', 'M1')?.code).toBe('M1');
    expect(findCurriculumCourse(curriculum(), ' 微 积 分 ')?.code).toBe('M1');
    const bracketed = {
      ...curriculum(),
      courses: [{ code: 'TY1', name: '大学体育（一）', credits: 1, category: '必修' as const, semester: 1 }],
    };
    expect(findCurriculumCourse(bracketed, '大学体育')?.code).toBe('TY1');
  });
});

describe('inferredCurriculumCourses', () => {
  it('当前学期及更早学期按在修/已修补全，晚于当前学期不推断', () => {
    const inferred = inferredCurriculumCourses(curriculum(), 2);
    expect(inferred.map((item) => [item.code, item.status])).toEqual([
      ['M1', 'completed'],
      ['M5', 'in_progress'],
    ]);
    expect(inferred.every((item) => item.assumed && item.categorySource === 'curriculum')).toBe(true);
  });
});

describe('matchCurriculum', () => {
  it('匹配后使用培养方案学分和类别，保留明确的用户类别', () => {
    const typed = course({ id: 'm1', code: '', name: '微积分（B）', credits: 4, category: '任选', categorySource: 'user', score: 88 });
    const [matched] = matchCurriculum([typed], curriculum());
    expect(matched.code).toBe('M1');
    expect(matched.credits).toBe(5);
    expect(matched.category).toBe('任选');
    expect(matched.categorySource).toBe('user');
  });

  it('同步到在修课程时不用培养方案推断重复补齐', () => {
    const synced = course({ id: 'm2', code: 'M2', name: '数据结构', status: 'in_progress', score: null, source: 'bingyan' });
    const matched = matchCurriculum([synced], curriculum(), undefined, undefined, 3);
    expect(matched.filter((item) => item.status === 'in_progress').map((item) => item.code)).toEqual(['M2']);
    // 仅本学期被冰岩覆盖，早学期的推断已修课仍保留。
    expect(matched.filter((item) => item.assumed).map((item) => [item.code, item.status])).toEqual([
      ['M1', 'completed'],
      ['M5', 'completed'],
    ]);
  });

  it('隐藏的推断课程不再出现；冰岩本学期已接管时隐藏后也不补推断', () => {
    const dismissed = new Set(['cur-assumed:M2']);
    const matched = matchCurriculum([], curriculum(), undefined, undefined, 3, { dismissed });
    expect(matched.map((item) => item.code)).not.toContain('M2');
    expect(matched.filter((item) => item.status === 'in_progress').map((item) => item.code)).toEqual(['M3', 'M4']);

    const takeover = matchCurriculum([], curriculum(), undefined, undefined, 3, {
      dismissed: new Set(['cur-assumed:M2']), syncedInProgress: true,
    });
    expect(takeover.map((item) => [item.code, item.status])).toEqual([
      ['M1', 'completed'],
      ['M5', 'completed'],
    ]);
  });
});

describe('curriculumRecords', () => {
  it('同一门课优先采用已通过的成绩记录', () => {
    const passed = course({ id: 'm1-a', code: 'M1', name: '微积分', score: 88, status: 'completed' });
    const current = course({ id: 'm1-b', code: 'M1', name: '微积分', score: null, status: 'in_progress' });
    const result = curriculumRecords([current, passed], curriculum());
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('m1-a');
  });
});

describe('policyRecords', () => {
  it('按等级换算成绩并只保留细则模块范围内的课程', () => {
    const labeled = course({
      id: 'p1', code: 'P1', name: '课程', score: null, gradeLabel: '优秀',
      moduleId: 'm1', term: '20251', status: 'completed',
    });
    const outside = course({ id: 'p2', code: 'P2', name: '范围外', score: 90, moduleId: 'other', term: '20251' });
    const result = policyRecords([labeled, outside], {
      includedModuleIds: ['m1'],
      gradeScaleValues: { 优秀: 95 },
    }, 2024);
    expect(result).toHaveLength(1);
    expect(result[0].score).toBe(95);
  });

  it('重修按最高成绩保留一次，首次成绩策略排除重修记录', () => {
    const first = course({ id: 'r1', code: 'R1', name: '课程', score: 80, term: '20251' });
    const retake = course({ id: 'r2', code: 'R1', name: '课程', score: 92, term: '20252', retake: true });
    expect(policyRecords([first, retake], { retake: '取最高' }, 2024).map((item) => item.id)).toEqual(['r2']);
    expect(policyRecords([first, retake], { retake: '首次' }, 2024).map((item) => item.id)).toEqual(['r1']);
  });
});

describe('课程身份函数', () => {
  it('优先使用成绩/同步身份，场景 id 带学期', () => {
    const record = course({ id: 'local', gradeId: 'grade-1', syncedId: 'sync-1', term: '20251' });
    expect(courseMembershipID(record)).toBe('grade-1');
    expect(scenarioCourseID(record)).toBe('sync-1:20251');
    expect(scenarioCourseID(course({ id: 'manual', syncedId: undefined }))).toBe('manual');
  });
});
