import { describe, expect, it } from 'vitest';
import { EMPTY, sanitizeLocalData } from './local-data';

describe('sanitizeLocalData', () => {
  it('非对象或损坏结构回退为空数据', () => {
    expect(sanitizeLocalData(null)).toEqual(EMPTY);
    expect(sanitizeLocalData([])).toEqual(EMPTY);
    expect(sanitizeLocalData('broken')).toEqual(EMPTY);
    expect(EMPTY.version).toBe(1);
  });

  it('过滤非法字段并把预估分与复习时长夹到合理范围', () => {
    const data = sanitizeLocalData({
      manualCourses: [
        { id: 'm1', name: '课程', credits: 2, category: '必修', status: 'completed', score: 85, source: 'manual' },
        { name: '缺少 id' },
      ],
      difficulty: { a: '正常', b: '不存在的难度' },
      expected: { a: 120, b: '80', c: -1 },
      reviewHours: -5,
    });
    expect(data.manualCourses.map((course) => course.id)).toEqual(['m1']);
    expect(data.difficulty).toEqual({ a: '正常' });
    expect(data.expected).toEqual({ a: 100, c: 0 });
    expect(data.reviewHours).toBe(0);
    expect(data.version).toBe(1);
  });

  it('兼容旧版成绩字符串和缺失字段', () => {
    const data = sanitizeLocalData({ manualCourses: [{ id: 'old', name: '旧课程', score: '88' }] });
    expect(data.manualCourses[0]).toMatchObject({
      id: 'old',
      name: '旧课程',
      code: '',
      credits: 0,
      category: '任选',
      semester: 0,
      status: 'completed',
      score: 88,
      source: 'manual',
    });
  });
});
