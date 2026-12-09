import type { Grade } from '@hustorbit/rules';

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
  meta: Record<string, { source: 'user' | 'bingyan' | 'ai' | 'derived'; confirmedAt?: string }>;
}

export interface AIConsent {
  shareProfile: boolean;
  shareCourses: boolean;
  shareGrades: boolean;
  shareSchedule: boolean;
  extractProfile: boolean;
}

export interface Me {
  account: Account;
  profile: ProfileRecord | null;
  consent: AIConsent;
}

export type CandidateField = 'interests' | 'weeklyHours' | 'teamPreference' | 'improveCourses' | 'target' | 'recommendationIntent';

export interface Candidate {
  id: string;
  field: CandidateField;
  value: string | string[] | number | boolean;
  sourceMessageId: string;
}

export interface ChatTurn {
  message: string;
  sessionId: string;
  messageId: string;
}

export interface ChatSource {
  title: string;
  url: string;
}

export interface ChatAnswer {
  answer: string;
  sources: ChatSource[];
}

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown; signal?: AbortSignal };
export type ApiRequest = <T>(path: string, options?: RequestOptions) => Promise<T>;

export async function request<T>(path: string, { method = 'GET', body, signal }: RequestOptions = {}, token?: string): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' });
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`/api/v1${path}`, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
    throw new ApiError(response.status, payload?.error?.code ?? '', payload?.error?.message ?? '服务暂不可用，请稍后重试');
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}

export function describeError(error: unknown): string {
  return error instanceof ApiError ? error.message : '连接服务失败，请稍后重试';
}
