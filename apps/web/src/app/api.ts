import type { CategoryProgress, Grade } from '@hustorbit/rules';

export interface Account {
  id: string;
  nickname: string;
  createdAt: string;
}

export interface ProfileInput {
  college: string;
  major: string;
  enrollmentYear: number;
  grade: Grade;
  targetCohort: number;
  interests: string[];
  competitionExperience?: string;
  weeklyHours?: number;
  teamPreference?: string;
  improveCourses: string[];
  target?: number;
  recommendationIntent?: boolean;
}

export interface ProfileRecord extends ProfileInput {
  version?: number;
  meta: Record<string, { source: 'user' | 'bingyan' | 'ai' | 'derived'; confirmedAt?: string; automatic?: boolean; updatedAt?: string }>;
}

export interface AIConsent {
  shareProfile: boolean;
  shareCourses: boolean;
  shareGrades: boolean;
  shareSchedule: boolean;
  extractProfile: boolean;
  autoApplyProfile: boolean;
}

export interface Me {
  account: Account;
  roles: ('student' | 'operator' | 'admin')[];
  profile: ProfileRecord | null;
  consent: AIConsent;
  binding: Binding;
  personalization: boolean;
}

export type CandidateField = 'interests' | 'weeklyHours' | 'teamPreference' | 'improveCourses' | 'target' | 'recommendationIntent';

export type CandidateValue = string | string[] | number | boolean | null;

export interface Candidate {
  id: string;
  field: CandidateField;
  /** add、remove 只用于列表字段；单值字段只有 set */
  op: 'add' | 'remove' | 'set';
  /** profile 改长期画像；week 只影响本周的每周投入 */
  scope: 'profile' | 'week';
  weekStart?: string;
  /** 接受后字段的新值 */
  value: CandidateValue;
  /** 消息里点名的内容：新增项、要移除的项，或 set 的整值 */
  delta: CandidateValue;
  /** 接受前的值 */
  previous: CandidateValue;
  sourceMessageId: string;
}

/** 提取器没法确定是哪一项时留下的问题，不猜。 */
export interface Clarification {
  id: string;
  question: string;
  fields: CandidateField[];
  sourceMessageId: string;
}

export interface AgentCourse {
  id: string;
  name: string;
  term?: string;
  credits: number;
}

export interface AgentAcademicContext {
  weighted?: { score: number | null; credits: number; courses: number };
  target?: number;
  policyId: string;
  policyLabel?: string;
  precision: number;
  progress?: {
    curriculumId: string;
    version: string;
    required: number;
    earned: number;
    inProgress: number;
    remaining: number;
    categories: Omit<CategoryProgress, 'percent'>[];
  };
  requiredAverage?: number;
  inProgress?: AgentCourse[];
}

export interface AgentScenarioDraft {
  id: string;
  name: string;
  policyId: string;
  precision: number;
  weighted: number;
  credits: number;
  courses: (AgentCourse & { expected: number })[];
}

export interface AgentPlanDraft {
  competitionId: string;
  name: string;
  version: number;
  weeklyHours?: number;
  tasks: PlanTask[];
}

export interface AgentHistoryTurn {
  message: string;
  reply: string;
  proof: string;
}

export interface ChatTurn {
  message: string;
  sessionId: string;
  messageId: string;
  academic?: AgentAcademicContext;
  history?: AgentHistoryTurn[];
}

export interface ChatSource {
  title: string;
  url: string;
}

export interface ChatAnswer {
  answer: string;
  historyProof?: string;
  sources: ChatSource[];
  scenarioDraft?: AgentScenarioDraft;
  planDraft?: AgentPlanDraft;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Readonly<Record<string, string | undefined>> = {},
  ) {
    super(message);
  }
}

type ChatEvent =
  | { type: 'delta'; text: string }
  | { type: 'reset' }
  | { type: 'done'; result: ChatAnswer }
  | { type: 'error'; status: number; code: string; message: string };

async function readChatStream(body: ReadableStream<Uint8Array>, onText: (text: string) => void): Promise<ChatAnswer> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as ChatEvent;
        switch (event.type) {
          case 'delta':
            text += event.text;
            onText(text);
            break;
          case 'reset':
            text = '';
            onText(text);
            break;
          case 'done':
            return event.result;
          case 'error':
            throw new ApiError(event.status, event.code, event.message);
        }
      }
    }
    throw new ApiError(502, 'AI_STREAM_INTERRUPTED', '回答中断，请重试');
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  onChatText?: (text: string) => void;
};
export type ApiRequest = <T>(path: string, options?: RequestOptions) => Promise<T>;

export async function request<T>(path: string, { method = 'GET', body, signal, onChatText }: RequestOptions = {}, token?: string): Promise<T> {
  const headers = new Headers({ Accept: onChatText ? 'application/x-ndjson' : 'application/json' });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${import.meta.env.VITE_API_BASE || "/api/v1"}${path}`, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as {
      error?: { code?: string; message?: string; details?: { fields?: Record<string, string> } };
    } | null;
    const error = payload?.error;
    throw new ApiError(response.status, error?.code ?? '', error?.message ?? '服务暂不可用，请稍后重试', error?.details?.fields);
  }
  if (response.status === 204) return undefined as T;
  if (onChatText && response.body && response.headers.get('content-type')?.startsWith('application/x-ndjson')) {
    return await readChatStream(response.body, onChatText) as T;
  }
  const payload = await response.json();
  if (path.startsWith('/bingyan/') && payload?.binding?.status === 'expired') {
    throw new ApiError(409, 'BINGYAN_KEY_EXPIRED', '冰岩 Key 已失效，请重新连接');
  }
  return payload as T;
}

export function describeError(error: unknown): string {
  return error instanceof ApiError ? error.message : '连接服务失败，请稍后重试';
}

export interface Binding {
  status: 'disconnected' | 'connected' | 'expired';
  keyMasked?: string | null;
  updatedAt?: string | null;
}

export interface OfficialNode {
  id: string;
  label: string;
  date: string | null;
  sourceId: string;
  changed: boolean;
}

export interface PlanTask {
  id: string;
  title: string;
  dueDate: string | null;
  done: boolean;
  affectedBy: string | null;
}

export interface PlanRecord {
  updatedAt: string;
  officialNodes: OfficialNode[];
  tasks: PlanTask[];
  assumptions: { weeklyHours?: number; unannouncedNodes: string[] };
}

export interface Credit {
  value: number | null;
  source?: string;
  status: 'missing' | 'candidate' | 'confirmed';
}

export interface Lesson {
  weekday: number;
  weeks: number[];
  startPeriod: number;
  endPeriod: number;
  teacher?: string;
  location?: string;
}

export interface SyncedCourse {
  id: string;
  name: string;
  teacher: string;
  term?: string;
  type?: string;
  custom?: boolean;
  lessons?: Lesson[];
  credits: Credit;
}

export interface CourseFeed {
  binding: Binding;
  stale: boolean;
  notice: { code: string; retryAfterSeconds?: number } | null;
  term: { id: string; name: string; startDate: string; endDate: string; weeks: number; current: boolean } | null;
  schedule: SyncedCourse[];
  completed: SyncedCourse[];
  events?: { name: string; date: string; period: number; content?: string }[];
}

export interface GradeRecord {
  instructor?: string;
  gradeLabel?: string;
  gradedOn?: string;
  id: string;
  courseId?: string;
  courseCode?: string;
  name: string;
  term: string;
  score: number;
  credits: number;
  category?: import('@hustorbit/rules').CourseCategory;
  retake: boolean;
}

export interface ScenarioRecord {
  id: string;
  name: string;
  policyId?: string;
  courseIds: string[];
  expected: Record<string, number>;
  stale: boolean;
}

export interface ManualCourse {
  id: string;
  name: string;
  term: string;
  credits: number;
  category: import('@hustorbit/rules').CourseCategory;
  courseCode: string;
}

export type NotificationKind = 'favorite_deadline_soon' | 'deadline_changed' | 'recognition_changed' | 'task_due';

export interface StudentNotification {
  id: string;
  eventId: string;
  eventType: NotificationKind;
  targetId: string;
  title: string;
  dueDate: string | null;
  createdAt: string;
  read: boolean;
}
