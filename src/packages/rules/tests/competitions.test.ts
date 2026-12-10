import { describe, expect, it } from 'vitest';
import { buildPrepTimeline, competitionStatus, rankCompetitions } from '../src/competitions';
import { competition, policy, profile } from './helpers';

const today = '2026-12-08';

describe('competitionStatus', () => {
  it('截止当天和截止前 7 天都算 closing，前 8 天算 open', () => {
    expect(competitionStatus(competition({ registrationEnd: '2026-12-08' }), today)).toBe('closing');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-15' }), today)).toBe('closing');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-16' }), today)).toBe('open');
  });

  it('报名未开始和已截止分别算 upcoming 和 closed', () => {
    expect(competitionStatus(competition({ registrationStart: '2026-12-09' }), today)).toBe('upcoming');
    expect(competitionStatus(competition({ registrationEnd: '2026-12-07' }), today)).toBe('closed');
  });
});

describe('rankCompetitions', () => {
  const list = [
    competition({ id: 'open-fit', name: '对口的', registrationEnd: '2027-01-20', tags: ['算法'] }),
    competition({ id: 'open-other', name: '不对口的', registrationEnd: '2027-01-20', tags: ['设计'] }),
    competition({ id: 'closing', name: '快截止的', registrationEnd: '2026-12-11', tags: ['设计'] }),
    competition({ id: 'upcoming', name: '未开放的', registrationStart: '2027-02-01', registrationEnd: '2027-03-01' }),
    competition({ id: 'closed', name: '已截止的', registrationEnd: '2026-11-20' }),
  ];
  const ranked = rankCompetitions(profile(), list, policy({ recognized: { 'open-fit': 'A' } }), { today });

  it('任意一条推荐都同时有「为什么是你」和「为什么是现在」', () => {
    expect(ranked.length).toBeGreaterThan(0);
    for (const item of ranked) {
      expect(item.whyYou.length).toBeGreaterThan(0);
      expect(item.whyNow.length).toBeGreaterThan(0);
    }
  });

  it('不填兴趣时也有「为什么是你」', () => {
    const empty = rankCompetitions(profile({ interests: [] }), list, policy(), { today });
    for (const item of empty) expect(item.whyYou.length).toBeGreaterThan(0);
  });

  it('排序是还能报的、即将开放的、已截止的', () => {
    expect(ranked.map((item) => item.competition.id)).toEqual([
      'open-fit',
      'open-other',
      'closing',
      'upcoming',
      'closed',
    ]);
  });

  it('兴趣命中且学院认可的分更高', () => {
    const fit = ranked.find((item) => item.competition.id === 'open-fit');
    const other = ranked.find((item) => item.competition.id === 'open-other');
    expect(fit?.score).toBeGreaterThan(other?.score ?? 100);
    expect(fit?.whyYou.join('')).toContain('推免细则');
  });

  it('年级不符的排在同组最后，并说明不符合条件', () => {
    const seniorOnly = competition({ id: 'senior', eligibleGrades: ['大三', '大四'], registrationEnd: '2027-01-20' });
    const result = rankCompetitions(profile(), [seniorOnly, list[0]], policy(), { today });
    expect(result[0].competition.id).toBe('open-fit');
    expect(result[1].eligible).toBe(false);
    expect(result[1].whyYou.join('')).toContain('不符合条件');
  });

  it('窗口外的未开放报名不返回', () => {
    const far = competition({ id: 'far', registrationStart: '2027-08-01', registrationEnd: '2027-09-01' });
    const result = rankCompetitions(profile(), [far], policy(), { today, windowDays: 180 });
    expect(result).toHaveLength(0);
  });
});

describe('buildPrepTimeline', () => {
  it('节点按日期升序，报名截止节点等于 registrationEnd，过去的节点标 past', () => {
    const nodes = buildPrepTimeline(competition({ registrationEnd: '2026-12-20' }), today);
    expect(nodes.map((node) => node.date)).toEqual([...nodes.map((node) => node.date)].sort());
    const register = nodes.find((node) => node.kind === '报名');
    expect(register?.date).toBe('2026-12-20');
    expect(nodes.find((node) => node.kind === '准备')?.past).toBe(true);
    expect(register?.past).toBe(false);
  });
});
