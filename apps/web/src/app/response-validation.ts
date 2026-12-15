import { z } from 'zod';
import type {
  AIConsent,
  Binding,
  Candidate,
  Clarification,
  CourseFeed,
  GradeRecord,
  HomeCard,
  HomeHotPost,
  HomeProgress,
  HomeTodo,
  Me,
  ProfileRecord,
} from './api';

/**
 * 关键 GET 响应的运行时校验。
 *
 * 策略：
 * - 合法响应原样返回（不 clone、不补字段），行为和类型都不变。
 * - 结构异常时记一条 console.warn（只含路径和字段，不含数据），再按字段尽量降级：
 *   丢坏条目、补安全默认值；只有 /me 缺少可用账号身份时才向调用方抛错，
 *   由 API 层转成 502 ApiError，让会话进入可重试的错误态而不是白屏。
 * - 只校验下列已登记的高价值读取接口；写接口和透传层不在这里重复包装。
 */

export class ResponseValidationError extends Error {
  constructor(
    readonly path: string,
    readonly issues: readonly string[],
  ) {
    super(`响应结构校验失败：${path}`);
    this.name = 'ResponseValidationError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describeIssues(error: z.ZodError): string[] {
  return error.issues.map((issue) => `${issue.path.length ? issue.path.map(String).join('.') : '(root)'}: ${issue.message}`);
}

function report(path: string, issues: string[]): void {
  console.warn(`[hustorbit:response-validation] ${path} 响应未通过校验，已降级处理`, issues);
}

function validItems<T>(value: unknown, schema: z.ZodType<T>): T[] {
  if (!Array.isArray(value)) return [];
  const items: T[] = [];
  for (const item of value) {
    const parsed = schema.safeParse(item);
    if (parsed.success) items.push(parsed.data);
  }
  return items;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

// ---------------------------------------------------------------------------
// 基础 schema
// ---------------------------------------------------------------------------

const roleSchema = z.enum(['student', 'operator', 'admin']);
const gradeSchema = z.enum(['大一', '大二', '大三', '大四']);
const categorySchema = z.enum(['必修', '限选', '任选', '实践']);
const creditSourceSchema = z.enum(['transcript', 'curriculum', 'catalog', 'user']);

const accountSchema = z.looseObject({
  id: z.string(),
  nickname: z.string(),
  createdAt: z.string(),
});

const profileMetaSchema = z.looseObject({
  source: z.enum(['user', 'bingyan', 'ai', 'derived']),
  confirmedAt: z.string().optional(),
  automatic: z.boolean().optional(),
  updatedAt: z.string().optional(),
});

const profileSchema = z.looseObject({
  college: z.string(),
  major: z.string(),
  enrollmentYear: z.number().int(),
  grade: gradeSchema,
  targetCohort: z.number().int(),
  interests: z.array(z.string()),
  competitionExperience: z.string().optional(),
  weeklyHours: z.number().optional(),
  teamPreference: z.string().optional(),
  improveCourses: z.array(z.string()),
  target: z.number().optional(),
  recommendationIntent: z.boolean().optional(),
  meta: z.record(z.string(), profileMetaSchema),
  version: z.number().int(),
});

const bindingSchema = z.looseObject({
  status: z.enum(['disconnected', 'connected', 'expired']),
  keyMasked: z.string(),
  updatedAt: z.string().nullable(),
});

const consentSchema = z.looseObject({
  shareProfile: z.boolean(),
  shareCourses: z.boolean(),
  shareGrades: z.boolean(),
  shareSchedule: z.boolean(),
  extractProfile: z.boolean(),
  autoApplyProfile: z.boolean(),
});

export const meResponseSchema = z.looseObject({
  account: accountSchema,
  roles: z.array(roleSchema),
  profile: profileSchema.nullable(),
  binding: bindingSchema,
  consent: consentSchema,
  personalization: z.boolean(),
});

const noticeSchema = z.looseObject({
  code: z.enum(['BINGYAN_RATE_LIMITED', 'BINGYAN_UNAVAILABLE']),
  retryAfterSeconds: z.number().int().optional(),
});

const termSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  weeks: z.number().int(),
  current: z.boolean(),
});

const creditSchema = z.looseObject({
  value: z.number().nullable().optional(),
  source: creditSourceSchema.optional(),
  status: z.enum(['confirmed', 'candidate', 'missing']),
});

const lessonSchema = z.looseObject({
  weekday: z.number().int(),
  weeks: z.array(z.number().int()),
  startPeriod: z.number().int(),
  endPeriod: z.number().int(),
  teacher: z.string().optional(),
  location: z.string().optional(),
});

const courseItemSchema = z.looseObject({
  id: z.string(),
  name: z.string(),
  teacher: z.string(),
  custom: z.boolean().optional(),
  lessons: z.array(lessonSchema).optional(),
  type: z.string().optional(),
  term: z.string().optional(),
  matched: z.boolean().optional(),
  quality: z.number().optional(),
  credits: creditSchema,
});

const courseEventSchema = z.looseObject({
  name: z.string(),
  date: z.string(),
  period: z.number().int(),
  content: z.string().optional(),
});

export const coursesResponseSchema = z.looseObject({
  binding: bindingSchema,
  stale: z.boolean(),
  notice: noticeSchema.nullable(),
  term: termSchema.nullable(),
  schedule: z.array(courseItemSchema),
  completed: z.array(courseItemSchema),
  events: z.array(courseEventSchema).optional(),
});

export const gradeRecordSchema = z.looseObject({
  id: z.string(),
  courseId: z.string().optional(),
  courseCode: z.string().optional(),
  name: z.string(),
  term: z.string(),
  score: z.number(),
  credits: z.number(),
  retake: z.boolean(),
  source: z.enum(['manual', 'import']),
  confirmedAt: z.string(),
  category: categorySchema.optional(),
  instructor: z.string().optional(),
  gradeLabel: z.string().optional(),
  gradedOn: z.string().optional(),
});

export const gradesResponseSchema = z.looseObject({
  items: z.array(gradeRecordSchema),
});

const notificationKindSchema = z.enum([
  'favorite_deadline_soon',
  'deadline_changed',
  'recognition_changed',
  'task_due',
]);

const homeTodoSchema = z.looseObject({
  eventType: notificationKindSchema,
  eventId: z.string(),
  version: z.string(),
  targetId: z.string(),
  title: z.string(),
  dueDate: z.string().nullable(),
});

const homeCardSchema = z.looseObject({
  id: z.string(),
  type: z.enum(['competition', 'material']),
  title: z.string(),
  targetId: z.string(),
  reason: z.string(),
  status: z.string().optional(),
  dueDate: z.string().nullable().optional(),
  url: z.string().optional(),
  fitCoverage: z.number().int().optional(),
  fit: z.number().int().optional(),
  unknowns: z.array(z.string()).optional(),
});

const homeHotPostSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  publisher: z.string(),
  publishedAt: z.string(),
});

const homeProgressSchema = z.looseObject({
  curriculumId: z.string(),
  title: z.string(),
  earned: z.number(),
  inProgress: z.number(),
  gap: z.number(),
});

export const homeResponseSchema = z.looseObject({
  personalized: z.boolean(),
  asOf: z.string(),
  todos: z.array(homeTodoSchema),
  cards: z.array(homeCardSchema),
  hot: z.array(homeHotPostSchema),
  progress: homeProgressSchema.nullable(),
});

const candidateFieldSchema = z.enum([
  'interests',
  'weeklyHours',
  'teamPreference',
  'improveCourses',
  'target',
  'recommendationIntent',
]);

const candidateSchema = z.looseObject({
  id: z.string(),
  field: candidateFieldSchema,
  op: z.enum(['add', 'remove', 'set']),
  scope: z.enum(['profile', 'week']),
  weekStart: z.string().optional(),
  value: z.unknown(),
  delta: z.unknown(),
  previous: z.unknown(),
  source: z.enum(['bingyan', 'ai']),
  createdAt: z.string(),
  sourceMessageId: z.string(),
  baseProfileVersion: z.number().int(),
});

const clarificationSchema = z.looseObject({
  id: z.string(),
  question: z.string(),
  fields: z.array(candidateFieldSchema),
  sourceMessageId: z.string(),
  createdAt: z.string(),
});

export const profileCandidatesResponseSchema = z.looseObject({
  items: z.array(candidateSchema),
  clarifications: z.array(clarificationSchema),
  weeklyHours: z.number().nullable(),
  profile: profileSchema.nullish(),
});

// ---------------------------------------------------------------------------
// 降级修补
// ---------------------------------------------------------------------------

const GRADES = ['大一', '大二', '大三', '大四'] as const;
const roleValues = roleSchema.options;

function gradeAt(enrollmentYear: number, now = new Date()): (typeof GRADES)[number] {
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric', month: 'numeric' })
      .formatToParts(now);
    year = Number(parts.find((part) => part.type === 'year')?.value ?? year);
    month = Number(parts.find((part) => part.type === 'month')?.value ?? month);
  } catch { /* Fall back to local time. */ }
  const index = year - enrollmentYear - (month < 9 ? 1 : 0);
  return GRADES[Math.min(Math.max(index, 0), GRADES.length - 1)];
}

function repairMeta(value: unknown): ProfileRecord['meta'] {
  const meta: ProfileRecord['meta'] = {};
  if (isRecord(value)) {
    for (const [field, raw] of Object.entries(value)) {
      const parsed = profileMetaSchema.safeParse(raw);
      if (parsed.success) meta[field] = parsed.data;
    }
  }
  const userMeta: ProfileRecord['meta'][string] = { source: 'user' };
  for (const field of ['college', 'major', 'enrollmentYear', 'targetCohort', 'interests', 'improveCourses']) {
    meta[field] ??= userMeta;
  }
  meta.grade ??= { source: 'derived' };
  return meta;
}

/** 画像缺字段时尽量保留可用信息；连学院、专业、入学年份都没有时按未填写处理。 */
function repairProfile(value: unknown): ProfileRecord | null {
  if (!isRecord(value)) return null;
  const college = typeof value.college === 'string' ? value.college : '';
  const major = typeof value.major === 'string' ? value.major : '';
  const enrollmentYear = typeof value.enrollmentYear === 'number' && Number.isInteger(value.enrollmentYear)
    ? value.enrollmentYear : 0;
  if (!college || !major || enrollmentYear <= 0) return null;
  const profile: ProfileRecord = {
    college,
    major,
    enrollmentYear,
    grade: gradeSchema.safeParse(value.grade).success ? value.grade as ProfileRecord['grade'] : gradeAt(enrollmentYear),
    targetCohort: typeof value.targetCohort === 'number' && Number.isInteger(value.targetCohort) && value.targetCohort > 0
      ? value.targetCohort : enrollmentYear,
    interests: stringList(value.interests),
    improveCourses: stringList(value.improveCourses),
    meta: repairMeta(value.meta),
    version: typeof value.version === 'number' && Number.isInteger(value.version) && value.version >= 0 ? value.version : 0,
  };
  if (typeof value.competitionExperience === 'string') profile.competitionExperience = value.competitionExperience;
  if (typeof value.weeklyHours === 'number' && Number.isFinite(value.weeklyHours)) profile.weeklyHours = value.weeklyHours;
  if (typeof value.teamPreference === 'string') profile.teamPreference = value.teamPreference;
  if (typeof value.target === 'number' && Number.isFinite(value.target)) profile.target = value.target;
  if (typeof value.recommendationIntent === 'boolean') profile.recommendationIntent = value.recommendationIntent;
  return profile;
}

function repairBinding(value: unknown): Binding {
  if (!isRecord(value)) return { status: 'disconnected' };
  const status = value.status === 'connected' || value.status === 'expired' ? value.status : 'disconnected';
  return {
    status,
    ...(typeof value.keyMasked === 'string' ? { keyMasked: value.keyMasked } : {}),
    ...(typeof value.updatedAt === 'string' || value.updatedAt === null
      ? { updatedAt: value.updatedAt as string | null } : {}),
  };
}

function repairConsent(value: unknown): AIConsent {
  const record = isRecord(value) ? value : {};
  return {
    shareProfile: record.shareProfile === true,
    shareCourses: record.shareCourses === true,
    shareGrades: record.shareGrades === true,
    shareSchedule: record.shareSchedule === true,
    extractProfile: record.extractProfile === true,
    autoApplyProfile: record.autoApplyProfile === true,
  };
}

function repairRoles(value: unknown): Me['roles'] {
  const roles = Array.isArray(value) ? value.filter((role): role is Me['roles'][number] =>
    typeof role === 'string' && (roleValues as readonly string[]).includes(role)) : [];
  return roles.length ? roles : ['student'];
}

function emptyCourseFeed(): CourseFeed {
  return { binding: { status: 'disconnected' }, stale: false, notice: null, term: null, schedule: [], completed: [] };
}

// ---------------------------------------------------------------------------
// 各接口校验与降级
// ---------------------------------------------------------------------------

function validateMe(payload: unknown): Me {
  const parsed = meResponseSchema.safeParse(payload);
  if (parsed.success) return payload as Me;
  report('/me', describeIssues(parsed.error));
  if (!isRecord(payload)) throw new ResponseValidationError('/me', ['响应不是对象']);
  // 账号身份是会话的基础，修不出来就让上层进入错误态，不能伪造一个登录态。
  const rawAccount = isRecord(payload.account) ? payload.account : null;
  if (!rawAccount || typeof rawAccount.id !== 'string' || !rawAccount.id) {
    throw new ResponseValidationError('/me', ['account.id 缺失或不是字符串']);
  }
  return {
    ...payload,
    account: {
      ...rawAccount,
      id: rawAccount.id,
      nickname: typeof rawAccount.nickname === 'string' ? rawAccount.nickname : '',
      createdAt: typeof rawAccount.createdAt === 'string' ? rawAccount.createdAt : '',
    },
    roles: repairRoles(payload.roles),
    profile: repairProfile(payload.profile),
    binding: repairBinding(payload.binding),
    consent: repairConsent(payload.consent),
    personalization: typeof payload.personalization === 'boolean' ? payload.personalization : true,
  } as Me;
}

function validateCourses(payload: unknown): CourseFeed {
  const parsed = coursesResponseSchema.safeParse(payload);
  if (parsed.success) return payload as CourseFeed;
  report('/courses', describeIssues(parsed.error));
  if (!isRecord(payload)) return emptyCourseFeed();
  const term = termSchema.safeParse(payload.term);
  const notice = noticeSchema.safeParse(payload.notice);
  const result: Record<string, unknown> = {
    ...payload,
    binding: repairBinding(payload.binding),
    stale: typeof payload.stale === 'boolean' ? payload.stale : false,
    notice: notice.success ? notice.data : null,
    term: term.success ? term.data : null,
    schedule: validItems(payload.schedule, courseItemSchema),
    completed: validItems(payload.completed, courseItemSchema),
  };
  if (Array.isArray(payload.events)) {
    result.events = validItems(payload.events, courseEventSchema);
  } else {
    delete result.events;
  }
  return result as unknown as CourseFeed;
}

function validateGrades(payload: unknown): { items: GradeRecord[] } {
  const parsed = gradesResponseSchema.safeParse(payload);
  if (parsed.success) return payload as { items: GradeRecord[] };
  report('/grades', describeIssues(parsed.error));
  if (!isRecord(payload)) return { items: [] };
  return {
    ...payload,
    items: validItems(payload.items, gradeRecordSchema),
  } as { items: GradeRecord[] };
}

interface HomePayload {
  personalized: boolean;
  asOf: string;
  todos: HomeTodo[];
  cards: HomeCard[];
  hot: HomeHotPost[];
  progress: HomeProgress | null;
}

function validateHome(payload: unknown): HomePayload {
  const parsed = homeResponseSchema.safeParse(payload);
  if (parsed.success) return payload as HomePayload;
  report('/home', describeIssues(parsed.error));
  if (!isRecord(payload)) {
    return { personalized: false, asOf: '', todos: [], cards: [], hot: [], progress: null };
  }
  const progress = homeProgressSchema.safeParse(payload.progress);
  return {
    ...payload,
    personalized: typeof payload.personalized === 'boolean' ? payload.personalized : false,
    asOf: typeof payload.asOf === 'string' ? payload.asOf : '',
    todos: validItems(payload.todos, homeTodoSchema),
    cards: validItems(payload.cards, homeCardSchema),
    hot: validItems(payload.hot, homeHotPostSchema),
    progress: progress.success ? progress.data : null,
  } as HomePayload;
}

interface ProfileCandidatesPayload {
  items: Candidate[];
  clarifications: Clarification[];
  weeklyHours: number | null;
  profile?: ProfileRecord | null;
}

function validateProfileCandidates(payload: unknown): ProfileCandidatesPayload {
  const parsed = profileCandidatesResponseSchema.safeParse(payload);
  if (parsed.success) return payload as ProfileCandidatesPayload;
  report('/profile/candidates', describeIssues(parsed.error));
  if (!isRecord(payload)) return { items: [], clarifications: [], weeklyHours: null };
  const profile = profileSchema.safeParse(payload.profile);
  const result: Record<string, unknown> = {
    ...payload,
    items: validItems(payload.items, candidateSchema),
    clarifications: validItems(payload.clarifications, clarificationSchema),
    weeklyHours: typeof payload.weeklyHours === 'number' && Number.isFinite(payload.weeklyHours)
      ? payload.weeklyHours : null,
  };
  if (profile.success) result.profile = profile.data;
  else if (payload.profile !== null) delete result.profile;
  return result as unknown as ProfileCandidatesPayload;
}

const validators: Record<string, (payload: unknown) => unknown> = {
  '/me': validateMe,
  '/courses': validateCourses,
  '/grades': validateGrades,
  '/home': validateHome,
  '/profile/candidates': validateProfileCandidates,
};

/** 只对已登记的 GET 接口做运行时校验；其余请求原样返回。 */
export function validateResponse(method: string, path: string, payload: unknown): unknown {
  if (method.toUpperCase() !== 'GET') return payload;
  const base = path.split('?')[0].replace(/\/+$/, '') || '/';
  const validate = validators[base];
  return validate ? validate(payload) : payload;
}
