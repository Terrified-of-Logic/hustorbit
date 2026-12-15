import { describe, expect, it } from 'vitest';
import type { ProfileRecord } from '@/app/api';
import {
  gradeOf,
  profileDraft,
  profileDraftComplete,
  profileSchema,
  splitCourses,
  toProfile,
  type ProfileDraft,
} from './profile-form';

function draft(overrides: Partial<ProfileDraft> = {}): ProfileDraft {
  return {
    college: '计算机科学与技术学院',
    major: '计算机科学与技术',
    enrollmentYear: '2025',
    targetCohort: '2029',
    interests: ['算法'],
    competitionExperience: '',
    weeklyHours: '',
    teamPreference: '',
    improveCourses: '',
    recommendationIntent: '',
    ...overrides,
  };
}

function record(overrides: Partial<ProfileRecord> = {}): ProfileRecord {
  return {
    college: '计算机科学与技术学院',
    major: '计算机科学与技术',
    enrollmentYear: 2025,
    grade: '大二',
    targetCohort: 2029,
    interests: ['算法'],
    improveCourses: [],
    meta: {},
    ...overrides,
  };
}

function issuesOf(input: ProfileDraft) {
  const result = profileSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

describe('profileSchema', () => {
  it('学院和专业必填，空白不算填写', () => {
    const issues = issuesOf(draft({ college: '  ', major: '' }));
    expect(issues).toContainEqual({ path: 'college', message: '请选择学院' });
    expect(issues).toContainEqual({ path: 'major', message: '请填写专业' });
  });

  it('入学年份为空、非数字或越界时报错，边界年份通过', () => {
    expect(issuesOf(draft({ enrollmentYear: '', targetCohort: '' }))).toContainEqual({ path: 'enrollmentYear', message: '请填写四位入学年份' });
    expect(issuesOf(draft({ enrollmentYear: '1999', targetCohort: '' }))).toContainEqual({ path: 'enrollmentYear', message: '入学年份须在 2000–2100 之间' });
    expect(issuesOf(draft({ enrollmentYear: 'abc', targetCohort: '' }))).toContainEqual({ path: 'enrollmentYear', message: '入学年份须在 2000–2100 之间' });
    expect(issuesOf(draft({ enrollmentYear: '2000', targetCohort: '2004' }))).toEqual([]);
    expect(issuesOf(draft({ enrollmentYear: '2100', targetCohort: '2104' }))).toEqual([]);
  });

  it('推免届别不能早于入学年份', () => {
    expect(issuesOf(draft({ enrollmentYear: '2025', targetCohort: '2024' }))).toContainEqual({
      path: 'targetCohort',
      message: '推免届别须为不早于入学年份的四位数年份',
    });
    expect(issuesOf(draft({ enrollmentYear: '2025', targetCohort: '' }))).toContainEqual({
      path: 'targetCohort',
      message: '推免届别须为不早于入学年份的四位数年份',
    });
  });

  it('每周投入留空表示不限，填写时须在 0–60 小时之间', () => {
    expect(issuesOf(draft({ weeklyHours: '' }))).toEqual([]);
    expect(issuesOf(draft({ weeklyHours: '0' }))).toEqual([]);
    expect(issuesOf(draft({ weeklyHours: '60' }))).toEqual([]);
    expect(issuesOf(draft({ weeklyHours: '2.5' }))).toEqual([]);
    for (const value of ['-1', '61', 'abc']) {
      expect(issuesOf(draft({ weeklyHours: value }))).toContainEqual({ path: 'weeklyHours', message: '每周投入须在 0–60 小时之间' });
    }
  });

  it('兴趣最多 8 项且不可重复', () => {
    expect(issuesOf(draft({ interests: ['算法', 'AI', '数模', '科研', '硬件', '机器人', '写作', '设计'] }))).toEqual([]);
    expect(issuesOf(draft({ interests: ['算法', 'AI', '数模', '科研', '硬件', '机器人', '写作', '设计', '摄影'] }))).toContainEqual({
      path: 'interests',
      message: '兴趣最多 8 项且不可重复',
    });
    expect(issuesOf(draft({ interests: ['算法', ' 算法 '] }))).toContainEqual({ path: 'interests', message: '兴趣最多 8 项且不可重复' });
  });

  it('想提升的课程按去重后的条目限制 20 项', () => {
    const many = Array.from({ length: 21 }, (_, index) => `课程${index}`).join('、');
    expect(issuesOf(draft({ improveCourses: many }))).toContainEqual({ path: 'improveCourses', message: '希望提升的课程最多 20 项' });
    const duplicate = Array.from({ length: 21 }, () => '数据结构').join('、');
    expect(issuesOf(draft({ improveCourses: duplicate }))).toEqual([]);
  });
});

describe('profileDraft / profileDraftComplete', () => {
  it('没有记录时用当前学年作入学年份并推导届别', () => {
    const value = profileDraft(null);
    expect(value.enrollmentYear).toMatch(/^\d{4}$/);
    expect(value.targetCohort).toBe(String(Number(value.enrollmentYear) + 4));
    expect(value.interests).toEqual([]);
    expect(profileDraftComplete(value)).toBe(false);
  });

  it('从记录还原表单值，课程用顿号连接、0 小时和 false 不丢', () => {
    const value = profileDraft(record({
      interests: ['算法', 'AI'],
      competitionExperience: '数模省一',
      weeklyHours: 0,
      teamPreference: '组队',
      improveCourses: ['数据结构', '算法'],
      recommendationIntent: false,
    }));
    expect(value).toMatchObject({
      college: '计算机科学与技术学院',
      major: '计算机科学与技术',
      enrollmentYear: '2025',
      targetCohort: '2029',
      interests: ['算法', 'AI'],
      competitionExperience: '数模省一',
      weeklyHours: '0',
      teamPreference: '组队',
      improveCourses: '数据结构、算法',
      recommendationIntent: 'false',
    });
    expect(profileDraftComplete(value)).toBe(true);
  });

  it('缺学院、专业、有效年份或届别时不算完整', () => {
    expect(profileDraftComplete(draft())).toBe(true);
    expect(profileDraftComplete(draft({ college: ' ' }))).toBe(false);
    expect(profileDraftComplete(draft({ major: '' }))).toBe(false);
    expect(profileDraftComplete(draft({ enrollmentYear: '1999' }))).toBe(false);
    expect(profileDraftComplete(draft({ targetCohort: '' }))).toBe(false);
  });
});

describe('toProfile', () => {
  it('去首尾空白、拆分并去重课程、把字符串字段转成接口类型', () => {
    const payload = toProfile(draft({
      college: ' 计算机科学与技术学院 ',
      major: ' 软件工程 ',
      interests: ['算法', 'AI'],
      competitionExperience: ' 数模省一 ',
      weeklyHours: ' 6 ',
      teamPreference: ' 组队 ',
      improveCourses: '数据结构、 算法,数据结构， 网络 , ,',
      recommendationIntent: 'true',
    }));
    expect(payload).toEqual({
      college: '计算机科学与技术学院',
      major: '软件工程',
      enrollmentYear: 2025,
      grade: gradeOf('2025'),
      targetCohort: 2029,
      interests: ['算法', 'AI'],
      competitionExperience: '数模省一',
      weeklyHours: 6,
      teamPreference: '组队',
      improveCourses: ['数据结构', '算法', '网络'],
      recommendationIntent: true,
    });
  });

  it('未设置的选填字段保持原语义', () => {
    const payload = toProfile(draft({ weeklyHours: '', improveCourses: ' 、,， ', recommendationIntent: '' }));
    expect(payload.weeklyHours).toBeUndefined();
    expect(payload.recommendationIntent).toBeUndefined();
    expect(payload.improveCourses).toEqual([]);
    expect(toProfile(draft({ recommendationIntent: 'false' })).recommendationIntent).toBe(false);
  });

  it('入学年份无效时抛错，不产生 NaN 年份的 payload', () => {
    expect(() => toProfile(draft({ enrollmentYear: '1999' }))).toThrow('请填写有效的入学年份');
    expect(() => toProfile(draft({ enrollmentYear: '' }))).toThrow('请填写有效的入学年份');
  });
});

describe('splitCourses', () => {
  it('支持顿号和中文、英文逗号，去空白去重', () => {
    expect(splitCourses(' 数据结构 、算法, 数据结构，网络 ')).toEqual(['数据结构', '算法', '网络']);
    expect(splitCourses('')).toEqual([]);
  });
});
