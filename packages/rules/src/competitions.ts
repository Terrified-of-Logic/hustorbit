import { addDays, diffDays } from './date';
import type { AdmissionPolicy, Competition, Profile, Tier } from './types';

/** 适合度权重，可调。 */
export const DEFAULT_WEIGHTS = {
  interest: 0.35,
  recognition: 0.25,
  time: 0.2,
  level: 0.1,
  grade: 0.1,
} as const;

export type RankWeights = { [K in keyof typeof DEFAULT_WEIGHTS]: number };

export type CompetitionStatus = 'open' | 'closing' | 'upcoming' | 'unannounced' | 'closed';

export interface RankOptions {
  today: string;
  /** 未开放报名的条目只看这个天数以内的，默认 180 天 */
  windowDays?: number;
  weights?: Partial<RankWeights>;
}

export interface Recognition {
  tier: Tier;
  score: number;
  cap: number;
}

export interface RankedCompetition {
  competition: Competition;
  /** 0..100 */
  score: number;
  status: CompetitionStatus;
  eligible: boolean;
  daysToDeadline: number;
  daysToOpen: number;
  whyYou: string[];
  whyNow: string[];
  recognition: Recognition | null;
}

export interface PrepNode {
  id: string;
  title: string;
  date: string;
  kind: '准备' | '组队' | '报名' | '提交' | '比赛';
  past: boolean;
  note: string;
}

const LEVEL_WEIGHT = { 国际级: 1, 国家级: 1, 省级: 0.6, 校级: 0.3 } as const;
const TIER_WEIGHT = { A: 1, B: 0.7, C: 0.4 } as const;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function groupOf(status: CompetitionStatus): number {
  if (status === 'open' || status === 'closing') return 0;
  return status === 'upcoming' ? 1 : status === 'unannounced' ? 2 : 3;
}

export function competitionStatus(competition: Competition, today: string): CompetitionStatus {
  if (competition.status) {
    if (competition.status === 'open' && competition.registrationEnd && diffDays(competition.registrationEnd, today) <= 7) return 'closing';
    return competition.status;
  }
  if (diffDays(competition.registrationStart, today) > 0) return 'upcoming';
  if (diffDays(competition.registrationEnd, today) < 0) return 'closed';
  return diffDays(competition.registrationEnd, today) <= 7 ? 'closing' : 'open';
}

/**
 * 给每场比赛算适合度，并给出「为什么是你」和「为什么是现在」。
 * 验收口径：任意一条推荐的理由里两组都有，所以两组永远非空。
 * 排序：还能报的在前（按适合度），然后是即将开放报名的，最后是已截止的。
 */
export function rankCompetitions(
  profile: Profile | null,
  competitions: Competition[],
  policy: AdmissionPolicy,
  options: RankOptions,
): RankedCompetition[] {
  const weights = { ...DEFAULT_WEIGHTS, ...options.weights };
  const windowDays = options.windowDays ?? 180;
  const tierInfo = new Map(policy.tiers.map((t) => [t.tier, t]));

  const ranked = competitions.map((competition): RankedCompetition => {
    const status = competitionStatus(competition, options.today);
    const daysToDeadline = competition.registrationEnd ? diffDays(competition.registrationEnd, options.today) : 0;
    const daysToOpen = competition.registrationStart ? diffDays(competition.registrationStart, options.today) : 0;
    const gradeKnown = competition.eligibleGrades.length > 0;
    const eligible = !profile || !gradeKnown || competition.eligibleGrades.includes(profile.grade);

    const tier = policy.recognized[competition.id];
    const tierRule = tier ? tierInfo.get(tier) : undefined;
    const recognition = tier && tierRule ? { tier, score: tierRule.score, cap: tierRule.cap } : null;

    const overlap = competition.tags.filter((tag) => profile?.interests.includes(tag));
    const interest = overlap.length === 0 ? 0 : Math.min(1, 0.6 + 0.2 * (overlap.length - 1));
    const recognitionScore = profile ? (recognition ? TIER_WEIGHT[recognition.tier] : competition.recognized ? 1 : 0) : 0;
    const time = status === 'closed' || !competition.registrationEnd || !competition.prepWeeks ? 0 : clamp01(daysToDeadline / (competition.prepWeeks * 7));
    const level = LEVEL_WEIGHT[competition.level];
    const score = Math.round(
      100 *
        (weights.interest * interest +
          weights.recognition * recognitionScore +
          weights.time * time +
          weights.level * level +
          weights.grade * (gradeKnown && eligible ? 1 : 0)),
    );

    const whyYou: string[] = [];
    if (recognition) {
      whyYou.push(
        `${policy.collegeName}推免细则将其列为 ${recognition.tier} 类，加 ${recognition.score} 分（竞赛加分上限 ${recognition.cap} 分）`,
      );
    }
    if (profile && competition.recognized && !recognition) whyYou.push('本届学院推免规则列明该赛事，请核对适用条件');
    if (overlap.length > 0) {
      whyYou.push(`兴趣中的「${overlap.join('、')}」属于${competition.category}赛事`);
    }
    if (!profile) {
      whyYou.push('参赛条件以官方公告为准');
    } else if (!gradeKnown) {
      whyYou.push('年级资格待确认，请核对官方公告');
    } else if (eligible) {
      whyYou.push(`允许${profile.grade}参加`);
      if (whyYou.length === 1) whyYou.push(`${competition.level}赛事，${competition.organizer}主办`);
    } else {
      whyYou.push(`仅限${competition.eligibleGrades.join('、')}参加，你目前不符合条件`);
    }

    const whyNow: string[] = [];
    if (status === 'open' || status === 'closing') {
      if (!competition.registrationEnd) {
        whyNow.push('报名已开放，截止时间请查看官方公告');
      } else if (!competition.prepWeeks) {
        whyNow.push(`距报名截止还有 ${Math.max(0, daysToDeadline)} 天`);
      } else if (daysToDeadline >= competition.prepWeeks * 7) {
        whyNow.push(`距报名截止还有 ${daysToDeadline} 天，建议备赛 ${competition.prepWeeks} 周，时间充裕`);
      } else {
        whyNow.push(
          `距报名截止仅剩 ${daysToDeadline} 天，建议备赛 ${competition.prepWeeks} 周，时间较紧，建议优先准备校内选拔或寻找现成队伍`,
        );
      }
      if (status === 'closing') whyNow.push('报名本周内截止，建议先完成报名');
    } else if (status === 'upcoming') {
      whyNow.push(`报名 ${daysToOpen} 天后开放，可提前组队并联系指导老师`);
    } else if (status === 'unannounced') {
      whyNow.push('报名时间待公布');
    } else if (!competition.registrationEnd) {
      whyNow.push('关注官方公告了解后续安排');
    } else {
      whyNow.push(`报名已截止（${Math.abs(daysToDeadline)} 天前），可关注下一届`);
    }

    return { competition, score, status, eligible, daysToDeadline, daysToOpen, whyYou, whyNow, recognition };
  });

  return ranked
    .filter((r) => r.status !== 'upcoming' || r.daysToOpen <= windowDays)
    .sort((a, b) => {
      const group = groupOf(a.status) - groupOf(b.status);
      if (group !== 0) return group;
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (group === 0) {
        if (!profile) return (a.competition.registrationEnd || '9999').localeCompare(b.competition.registrationEnd || '9999');
        return b.score - a.score || a.daysToDeadline - b.daysToDeadline;
      }
      if (group === 1) return a.daysToOpen - b.daysToOpen;
      return b.daysToDeadline - a.daysToDeadline;
    });
}

/** 按报名截止日和建议备赛周数倒推备战节点。 */
export function buildPrepTimeline(competition: Competition, today: string): PrepNode[] {
  if (!competition.registrationEnd || !competition.eventStart) return [];
  const nodes: Omit<PrepNode, 'past'>[] = [
    {
      id: `${competition.id}:start`,
      title: '开始备赛',
      date: addDays(competition.registrationEnd, -competition.prepWeeks * 7),
      kind: '准备',
      note: `建议备赛 ${competition.prepWeeks} 周`,
    },
    {
      id: `${competition.id}:team`,
      title: '组队与校内选拔',
      date: addDays(competition.registrationEnd, -21),
      kind: '组队',
      note: '找队友、确认指导老师',
    },
    {
      id: `${competition.id}:register`,
      title: '报名截止',
      date: competition.registrationEnd,
      kind: '报名',
      note: `报名起止 ${competition.registrationStart} 至 ${competition.registrationEnd}`,
    },
    {
      id: `${competition.id}:submit`,
      title: '提交作品',
      date: addDays(competition.eventStart, -7),
      kind: '提交',
      note: '按赛题要求提交',
    },
    {
      id: `${competition.id}:event`,
      title: '比赛',
      date: competition.eventStart,
      kind: '比赛',
      note: `${competition.eventStart} 至 ${competition.eventEnd}`,
    },
  ];
  return nodes
    .map((node) => ({ ...node, past: diffDays(node.date, today) < 0 }))
    .sort((a, b) => diffDays(a.date, b.date));
}
