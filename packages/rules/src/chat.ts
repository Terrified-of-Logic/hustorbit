import { requiredAverage } from './academic';
import type { RankedCompetition } from './competitions';
import { EXAMPLE_REVIEW_HOURS, reviewDuration, reviewPriority, type ReviewOptions } from './courses';
import type { AdmissionPolicy, CourseRecord, Curriculum, Profile } from './types';

export interface ChatContext {
  profile: Profile;
  policy: AdmissionPolicy;
  curriculum: Curriculum;
  courses: CourseRecord[];
  ranked: RankedCompetition[];
  weighted: { weighted: number | null; countedCredits: number; countedCourses: number };
  target: number;
  review?: Omit<ReviewOptions, 'target'>;
}

export const PRESET_QUESTIONS = [
  { id: 'weighted', question: '我现在的加权是多少，离目标差多少？' },
  { id: 'competitions', question: '现在还能报名哪些比赛，为什么适合我？' },
  { id: 'review', question: '这学期哪几门课最值得投入时间？' },
] as const;

export type PresetId = (typeof PRESET_QUESTIONS)[number]['id'];

function fmt(value: number): string {
  return value.toFixed(1);
}

function openCompetitions(ctx: ChatContext): RankedCompetition[] {
  return ctx.ranked.filter((item) => item.status === 'open' || item.status === 'closing');
}

function fitNote(item: RankedCompetition): string {
  if (item.fit === null) return '';
  return `，适合度 ${item.fit}${item.reason ? `：${item.reason}` : ''}`;
}

function answerWeighted(ctx: ChatContext): string {
  const { weighted, target, policy, courses } = ctx;
  const pending = courses.filter((course) => course.status === 'in_progress');
  if (weighted.weighted === null) {
    const pendingText =
      pending.length > 0
        ? `本学期在修 ${pending.length} 门课共 ${pending.reduce((sum, course) => sum + course.credits, 0)} 学分，出分后计入。`
        : '暂无课程记录。';
    return `暂无已出分课程，无法计算加权。${pendingText}目标加权为 ${target} 分。`;
  }
  const gap = weighted.weighted - target;
  let text = `当前加权 ${fmt(weighted.weighted)}，计入 ${weighted.countedCourses} 门课共 ${weighted.countedCredits} 学分（${policy.weighted.description}）。目标 ${target} 分，${
    gap >= 0 ? `已超过 ${fmt(gap)} 分` : `还差 ${fmt(-gap)} 分`
  }。`;
  if (gap < 0) {
    const need = requiredAverage(courses, target, policy);
    if (need.average !== null) {
      text += need.feasible
        ? `本学期在修 ${need.inProgressCourses} 门课，平均需达到 ${fmt(need.average)} 分。`
        : `本学期在修 ${need.inProgressCourses} 门课，全部满分仍无法达到目标。`;
    }
  }
  return text;
}

function answerCompetitions(ctx: ChatContext): string {
  const open = openCompetitions(ctx);
  const crawledAt = ctx.ranked[0]?.competition.crawledAt ?? '';
  if (open.length === 0) {
    const upcoming = ctx.ranked.filter((item) => item.status === 'upcoming').slice(0, 3);
    if (upcoming.length === 0) return `目前没有可报名或即将开放报名的比赛。数据截至 ${crawledAt}。`;
    const lines = upcoming.map(
      (item, index) => `${index + 1}. ${item.competition.name}：${item.daysToOpen} 天后开放报名。`,
    );
    return `目前没有可报名的比赛，即将开放的有：\n${lines.join('\n')}\n\n数据截至 ${crawledAt}。`;
  }
  const lines = open.slice(0, 3).map(
    (item, index) =>
      `${index + 1}. ${item.competition.name}（${item.competition.level}，${item.daysToDeadline} 天后截止${fitNote(item)}）`,
  );
  return `${lines.join('\n')}\n\n共收录 ${ctx.ranked.length} 场，其中 ${open.length} 场可报名。数据截至 ${crawledAt}。`;
}

function answerReview(ctx: ChatContext): string {
  const items = reviewPriority(ctx.courses, ctx.policy, { ...ctx.review, target: ctx.target });
  if (!items.length) return ctx.courses.some((course) => course.status === 'in_progress')
    ? '暂无可安排的课程。请核对学分、加权范围和考试日期，考试当天及之后不再分配复习时间。'
    : '本学期没有在修课程，无法排序。连接冰岩账号或手动添加课程后重试。';
  const hours = ctx.review?.weeklyHours;
  const budget = hours === undefined ? `以 ${EXAMPLE_REVIEW_HOURS} 小时为例` : `可用 ${hours} 小时`;
  const lines = items.slice(0, 3).map((item, index) => {
    const time = item.suggestedMinutes ? `建议投入 ${reviewDuration(item.suggestedMinutes)}` : '暂未分配时间';
    return `${index + 1}. ${item.course.name}（${item.reason}），${time}。`;
  });
  return `未来 7 天${budget}，以目标加权 ${ctx.target} 分作参考。优先复习：\n${lines.join('\n')}`;
}

/** 三个预置问题的答案由规则引擎按当前画像生成，不是写死的文本。 */
export function answerPreset(id: string, ctx: ChatContext): string {
  if (id === 'weighted') return answerWeighted(ctx);
  if (id === 'competitions') return answerCompetitions(ctx);
  if (id === 'review') return answerReview(ctx);
  return '未找到该问题。';
}

/** 只放结论摘要，不塞全量 JSON。 */
export function buildSystemPrompt(ctx: ChatContext): string {
  const { profile, policy, courses, weighted, target } = ctx;
  const pending = courses.filter((course) => course.status === 'in_progress');
  const open = openCompetitions(ctx).slice(0, 5);
  const lines = [
    '你是 Hustorbit 的学业助手，服务华中科技大学本科生。只根据下面的结论回答，不编造数据；涉及政策时提醒以学院最新细则为准。',
    '',
    `画像：${policy.collegeName}，${profile.grade}，兴趣：${profile.interests.join('、') || '未填'}`,
    `加权：${weighted.weighted === null ? '暂无已出分课程' : fmt(weighted.weighted)}，目标 ${target} 分。${policy.weighted.description}`,
    `本学期在修：${pending.map((course) => `${course.name}(${course.credits}学分)`).join('、') || '无'}`,
    `可报名的比赛：${
      open.map((item) => `${item.competition.name}(${item.daysToDeadline}天后截止${item.fit === null ? '' : `,适合度${item.fit}`})`).join('、') || '无'
    }`,
  ];
  return lines.join('\n');
}
