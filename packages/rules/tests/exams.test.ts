import { describe, expect, it } from 'vitest';
import { examPeriodLabel, examSeason, examStartAt, examStartClock, formatExamRemaining } from '../src/exams';

describe('exam timing', () => {
  it('按华中科技大学冬/夏令时节次表换算开考时刻', () => {
    expect(examSeason('2026-04-30')).toBe('winter');
    expect(examSeason('2026-05-01')).toBe('summer');
    expect(examSeason('2026-09-30')).toBe('summer');
    expect(examSeason('2026-10-01')).toBe('winter');
    expect(examStartClock('2026-12-14', 1)).toBe('08:00');
    expect(examStartClock('2026-12-14', 3)).toBe('10:10');
    expect(examStartClock('2026-12-14', 5)).toBe('14:00');
    expect(examStartClock('2026-12-14', 9)).toBe('18:30');
    expect(examStartClock('2026-06-15', 5)).toBe('14:30');
    expect(examStartClock('2026-06-15', 9)).toBe('19:00');
    expect(examStartClock('2026-12-14', 0)).toBeUndefined();
    expect(examStartClock('2026-12-14', 13)).toBeUndefined();
  });

  it('生成带时区的开考时刻与节次标签', () => {
    expect(examStartAt({ examAt: '2026-12-14', examStartPeriod: 5 })).toBe('2026-12-14T14:00:00+08:00');
    expect(examStartAt({ examAt: '2026-12-14' })).toBeUndefined();
    expect(examPeriodLabel({ examStartPeriod: 5, examEndPeriod: 7 })).toBe('第 5–7 节');
    expect(examPeriodLabel({ examStartPeriod: 3, examEndPeriod: 3 })).toBe('第 3 节');
    expect(examPeriodLabel({})).toBeUndefined();
  });

  it('一天内按小时/分钟倒计时，超过一天显示天和小时', () => {
    const now = new Date('2026-12-14T10:00:00+08:00');
    expect(formatExamRemaining('2026-12-14T14:00:00+08:00', now)).toBe('还有 4 小时');
    expect(formatExamRemaining('2026-12-14T14:30:00+08:00', now)).toBe('还有 4 小时 30 分钟');
    expect(formatExamRemaining('2026-12-14T10:05:00+08:00', now)).toBe('还有 5 分钟');
    expect(formatExamRemaining('2026-12-15T08:00:00+08:00', now)).toBe('还有 22 小时');
    expect(formatExamRemaining('2026-12-16T12:00:00+08:00', now)).toBe('还有 2 天 2 小时');
    expect(formatExamRemaining('2026-12-14T09:59:00+08:00', now)).toBe('已开考');
  });
});
