import { describe, expect, it } from 'vitest';
import { PRESET_QUESTIONS, answerPreset, buildSystemPrompt } from '../src/chat';
import type { ChatContext } from '../src/chat';
import { presentCompetition } from '../src/competitions';
import { weightedScore } from '../src/academic';
import { competition, course, curriculum, policy, profile } from './helpers';

const today = '2026-12-08';
const courses = [
  course({ id: 'm1', code: 'M1', name: '微积分', credits: 5, semester: 1, score: 82 }),
  course({ id: 'm2', code: 'M2', name: '数据结构', credits: 5, semester: 3, status: 'in_progress', score: null }),
];
const p = profile();
const pol = policy();
const ranked = [presentCompetition(competition({ registrationEnd: '2027-01-20' }), today, {
  eligible: true, fit: 82, reason: '匹配超算兴趣', unknowns: [],
})];

const ctx: ChatContext = {
  profile: p,
  policy: pol,
  curriculum: curriculum(),
  courses,
  ranked,
  weighted: weightedScore(courses, pol),
  target: 88,
};

describe('answerPreset', () => {
  it('三个预置问题都有非空答案', () => {
    expect(PRESET_QUESTIONS).toHaveLength(3);
    for (const preset of PRESET_QUESTIONS) {
      expect(answerPreset(preset.id, ctx).length).toBeGreaterThan(0);
    }
  });

  it('加权答案带当前加权、差距和本学期需要的平均分', () => {
    const text = answerPreset('weighted', ctx);
    expect(text).toContain('82.0');
    expect(text).toContain('还差 6.0 分');
    expect(text).toContain('平均需达到');
  });

  it('比赛答案带截止天数、服务端合适度和理由', () => {
    const text = answerPreset('competitions', ctx);
    expect(text).toContain('测试比赛');
    expect(text).toContain('天后截止');
    expect(text).toContain('适合度 82');
    expect(text).toContain('匹配超算兴趣');
    expect(text).toContain('数据截至 2026-12-08');
  });

  it('没有服务端排序时不提适合度', () => {
    const plain: ChatContext = { ...ctx, ranked: [presentCompetition(competition({ registrationEnd: '2027-01-20' }), today)] };
    expect(answerPreset('competitions', plain)).not.toContain('适合度');
  });

  it('预置复习答复与课程规划共用时间和考试日限制', () => {
    const next = { ...ctx, courses: [{ ...courses[1], examAt: '2026-12-09' }] };
    expect(answerPreset('review', { ...next, review: { today, weeklyHours: 3.5 } })).toContain('建议投入 30 分钟');
    expect(answerPreset('review', { ...next, review: { today, weeklyHours: 0 } })).toContain('暂未分配时间');
    expect(answerPreset('review', { ...next, review: { today: '2026-12-09' } })).toContain('暂无可安排');
  });

  it('没有课程时给出说明而不是空答案', () => {
    const empty: ChatContext = { ...ctx, courses: [], weighted: weightedScore([], pol) };
    expect(answerPreset('weighted', empty)).toContain('暂无已出分课程');
    expect(answerPreset('review', empty)).toContain('没有在修课程');
  });
});

describe('buildSystemPrompt', () => {
  it('只放结论摘要，不含整份 JSON', () => {
    const prompt = buildSystemPrompt(ctx);
    expect(prompt).toContain('计算机科学与技术学院');
    expect(prompt).toContain('数据结构(5学分)');
    expect(prompt.length).toBeLessThan(600);
  });
});
