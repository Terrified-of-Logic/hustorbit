import { INTERESTS } from '@hustorbit/data';
import type { Interest } from '@hustorbit/rules';
import { z } from 'zod';

const ROLE_VALUES = INTERESTS as [Interest, ...Interest[]];

export const TEAM_NAME_MAX = 50;
export const TEAM_INTRO_MAX = 500;
export const TEAM_SIZE_MIN = 2;
export const TEAM_SIZE_MAX = 10;
export const TEAM_ROLE_MAX = 8;
export const TASK_TITLE_MAX = 100;
/** Radix Select 不接受空字符串，任务负责人用这个值表示未认领。 */
export const NO_ASSIGNEE = 'none';

export interface CreateTeamInput {
  name: string;
  competitionId: string;
  maxSize: number;
  neededRoles: Interest[];
  intro: string;
}

/** 创建队伍表单的字段值；人数保留字符串，便于直接绑定原生数字输入框。 */
export interface CreateTeamFormValues {
  name: string;
  competitionId: string;
  maxSize: string;
  neededRoles: Interest[];
  intro: string;
}

export function createTeamSchema(competitionIds: readonly string[]) {
  const allowedCompetitions = new Set(competitionIds);
  return z
    .object({
      name: z.string(),
      competitionId: z.string(),
      maxSize: z.string(),
      neededRoles: z.array(z.enum(ROLE_VALUES)),
      intro: z.string(),
    })
    .superRefine((values, ctx) => {
      const fail = (field: keyof CreateTeamFormValues, message: string) => {
        ctx.addIssue({ code: 'custom', path: [field], message });
      };
      // 顺序与迁移前的手写校验一致：队名 → 目标比赛 → 人数 → 角色 → 介绍。
      const name = values.name.trim();
      if (name.length < 2) fail('name', '队名至少 2 个字符');
      else if ([...name].length > TEAM_NAME_MAX) fail('name', '队名最多 50 个字符');

      if (!allowedCompetitions.has(values.competitionId)) fail('competitionId', '请选择目标比赛');

      const size = Number(values.maxSize);
      if (!Number.isInteger(size) || size < TEAM_SIZE_MIN || size > TEAM_SIZE_MAX) {
        fail('maxSize', '人数上限需为 2 到 10 的整数');
      }

      if (!values.neededRoles.length) fail('neededRoles', '请至少选择一个招募角色');
      else if (values.neededRoles.length > TEAM_ROLE_MAX) fail('neededRoles', '最多选择 8 个招募角色');

      if ([...values.intro].length > TEAM_INTRO_MAX) fail('intro', '一句话介绍最多 500 个字符');
    });
}

export function buildCreateTeamInput(values: CreateTeamFormValues): CreateTeamInput {
  return {
    name: values.name.trim(),
    competitionId: values.competitionId,
    maxSize: Number(values.maxSize),
    neededRoles: values.neededRoles,
    intro: values.intro.trim() || '暂无介绍',
  };
}

export interface JoinTeamFormValues {
  code: string;
}

export const joinTeamSchema = z.object({
  code: z.string().superRefine((value, ctx) => {
    if (!value.trim()) ctx.addIssue({ code: 'custom', message: '请输入队伍邀请码' });
  }),
});

export function normalizeTeamCode(code: string) {
  return code.trim().toUpperCase();
}

export interface TaskFormValues {
  title: string;
  assignee: string;
}

export const taskFormSchema = z.object({
  title: z.string().superRefine((value, ctx) => {
    const length = [...value.trim()].length;
    if (length < 1 || length > TASK_TITLE_MAX) ctx.addIssue({ code: 'custom', message: '任务标题须为 1–100 个字符' });
  }),
  assignee: z.string(),
});

export interface TaskInput {
  title: string;
  assigneeId: string | null;
}

export function buildTaskInput(values: TaskFormValues): TaskInput {
  return {
    title: values.title.trim(),
    assigneeId: values.assignee === NO_ASSIGNEE ? null : values.assignee,
  };
}
