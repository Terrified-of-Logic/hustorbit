import { describe, expect, it } from 'vitest';
import { courseLeverage, reviewPriority, reviewDuration } from '../src/courses';
import { course, policy } from './helpers';

const courses = [
  course({ id: 'a', name: '数据结构', credits: 4, status: 'in_progress', score: null }),
  course({ id: 'b', name: '操作系统', credits: 4, status: 'in_progress', score: null, expectedScore: 68 }),
  course({ id: 'c', name: '大学英语', credits: 2, status: 'in_progress', score: null, expectedScore: 86 }),
  course({ id: 'd', name: '微积分', credits: 5, status: 'completed', score: 88 }),
  course({ id: 'e', name: '人文素质选修', credits: 2, category: '任选', status: 'completed', score: 90 }),
];

describe('courseLeverage', () => {
  it('提高 10 分的拉动等于 10 × 学分 / 计入总学分，不计入的课为 0', () => {
    const leverage = courseLeverage(courses, policy());
    expect(leverage.d).toBeCloseTo((10 * 5) / 15, 6);
    expect(leverage.a).toBeCloseTo((10 * 4) / 15, 6);
    expect(leverage.e).toBe(0);
  });

  it('所有计入课程的拉动之和是 10 分', () => {
    const leverage = courseLeverage(courses, policy());
    const sum = courses.reduce((total, item) => total + leverage[item.id], 0);
    expect(sum).toBeCloseTo(10, 6);
  });
});

describe('reviewPriority', () => {
  const items = reviewPriority(courses, policy());

  it('只排在修课程，预估分低且学分高的排前面', () => {
    expect(items.map((item) => item.course.id)).toEqual(['b', 'a', 'c']);
    expect(items[0].risk).toBe('高');
  });

  const today = '2026-12-13';
  const active = courses.slice(0, 3);

  it('低分课不会独占预算，分配的总分钟与优先级占比都精确守恒', () => {
    expect(items.reduce((sum, item) => sum + item.priority, 0)).toBe(100);
    expect(items.reduce((sum, item) => sum + item.suggestedMinutes, 0)).toBe(420);
    expect(items.every((item) => item.suggestedMinutes > 0)).toBe(true);
    expect(items[0].suggestedMinutes).toBeGreaterThan(items[1].suggestedMinutes);
    expect(reviewDuration(91)).toBe('1 小时 31 分钟');
  });

  it('未填预估不假设低风险，全部达标也按学分保留基础复习', () => {
    for (const expectedScore of [undefined, 90]) {
      const result = reviewPriority(active.map((item) => ({ ...item, expectedScore })), policy(), { weeklyHours: 5 });
      expect(result.map((item) => item.suggestedMinutes)).toEqual([120, 120, 60]);
      if (expectedScore === undefined) {
        expect(result[0]).toMatchObject({ risk: null, room: null, estimate: null });
        expect(result[0].reason).not.toContain('85');
      }
    }
  });

  it('零时间、极小预算和课程多时均不强制给每门课分配时间', () => {
    const many = Array.from({ length: 17 }, (_, i) => ({ ...courses[0], id: String(i) }));
    for (const [weeklyHours, minutes] of [[0, 0], [0.05, 3], [2.5, 150], [60, 3600]]) {
      const result = reviewPriority(many, policy(), { weeklyHours });
      expect(result.reduce((sum, item) => sum + item.suggestedMinutes, 0)).toBe(minutes);
      expect(result.every((item) => item.suggestedMinutes >= 0)).toBe(true);
    }
  });

  it('同等学分优先临考和想提升的课程，考试日及之后不再排期', () => {
    const list = [undefined, '2026-12-12', '2026-12-13', '2026-12-15', '2027-01-01']
      .map((examAt, i) => ({ ...courses[0], id: String(i), name: '课程' + i, examAt }));
    const result = reviewPriority(list, policy(), { today, improveCourses: ['课程 ４'] });
    expect(result.map((item) => item.course.id)).toEqual(['3', '4', '0']);
    expect(result[0].reason).toContain('2 天后考试');
    expect(result[1].reason).toContain('想提升');
  });

  it('共用考前时间，剩余预算留给之后的考试，全部考完后不补满整周', () => {
    const exams = active.map((item, i) => ({ ...item, examAt: i < 2 ? '2026-12-14' : '2026-12-15' }));
    const result = reviewPriority(exams, policy(), { today, weeklyHours: 7 });
    expect(result.filter((item) => item.daysToExam === 1).reduce((sum, item) => sum + item.suggestedMinutes, 0)).toBe(60);
    expect(result.reduce((sum, item) => sum + item.suggestedMinutes, 0)).toBe(120);
    const later = reviewPriority([...exams, { ...courses[0], id: 'later' }], policy(), { today, weeklyHours: 7 });
    expect(later.find((item) => item.course.id === 'later')?.suggestedMinutes).toBe(300);
  });

  it('实际课程优先，推断课可通过填写预估分加入，外学期课程不占时间', () => {
    const inferred = { ...courses[0], assumed: true };
    const other = { ...courses[2], term: '20252' };
    const options = { term: '20261' };
    expect(reviewPriority([inferred, other], policy(), options)[0].reason).toContain('培养方案推断');
    expect(reviewPriority([inferred, courses[1], other], policy(), options).map((item) => item.course.id)).toEqual(['b']);
    expect(reviewPriority([{ ...inferred, expectedScore: 80 }, courses[1]], policy(), options)).toHaveLength(2);
  });

  it('排除未确认学分、课外课和不计入加权的类别', () => {
    expect(reviewPriority([
      { ...courses[0], credits: 0 }, { ...courses[0], creditStatus: 'candidate' }, { ...courses[1], extracurricular: true }, { ...courses[2], category: '任选' },
    ], policy())).toEqual([]);
  });

  it('没有在修课程时返回空', () => {
    expect(reviewPriority([courses[3]], policy())).toEqual([]);
  });
});

describe('reviewPriority 冰岩考试模式', () => {
  const now = new Date('2026-12-14T10:00:00+08:00');
  const exam = (id: string, examAt?: string, examStartPeriod?: number) => course({
    id, name: `课程${id}`, credits: 4, status: 'in_progress', score: null, source: 'bingyan', examAt, examStartPeriod,
  });

  it('只保留有考试且尚未开考的本学期课程，当天开考前仍保留', () => {
    const list = [
      exam('today-before', '2026-12-14', 5),
      exam('today-started', '2026-12-14', 1),
      exam('no-exam'),
      exam('tomorrow', '2026-12-15', 1),
      exam('past', '2026-12-13', 5),
    ];
    const result = reviewPriority(list, policy(), { today: '2026-12-14', now, examMode: true });
    expect(result.map((item) => item.course.id).sort()).toEqual(['today-before', 'tomorrow']);
    expect(result.find((item) => item.course.id === 'today-before')?.reason).toContain('今天考试');
  });

  it('开考时刻本身算已开考，开考前仍显示', () => {
    const examCourse = exam('today', '2026-12-14', 5);
    expect(reviewPriority([examCourse], policy(), {
      today: '2026-12-14', examMode: true, now: new Date('2026-12-14T13:59:00+08:00'),
    })).toHaveLength(1);
    expect(reviewPriority([examCourse], policy(), {
      today: '2026-12-14', examMode: true, now: new Date('2026-12-14T14:00:00+08:00'),
    })).toEqual([]);
  });

  it('没有节次时按考试日期判断，当天仍保留；未开启考试模式时保持旧逻辑', () => {
    const noPeriod = exam('no-period', '2026-12-14');
    expect(reviewPriority([noPeriod], policy(), { today: '2026-12-14', now, examMode: true })).toHaveLength(1);
    const old = reviewPriority([exam('no-exam'), exam('past', '2026-12-13')], policy(), { today: '2026-12-14', now });
    expect(old.map((item) => item.course.id)).toEqual(['no-exam']);
  });
});
