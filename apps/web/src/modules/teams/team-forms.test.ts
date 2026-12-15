import { INTERESTS } from '@hustorbit/data';
import { describe, expect, it } from 'vitest';
import {
  buildCreateTeamInput,
  buildTaskInput,
  createTeamSchema,
  joinTeamSchema,
  NO_ASSIGNEE,
  normalizeTeamCode,
  taskFormSchema,
  type CreateTeamFormValues,
} from './team-forms';

const competitionIds = ['c1', 'c2'];

function createValues(overrides: Partial<CreateTeamFormValues> = {}): CreateTeamFormValues {
  return {
    name: '数模小队',
    competitionId: 'c1',
    maxSize: '3',
    neededRoles: ['算法'],
    intro: '',
    ...overrides,
  };
}

function createIssues(input: Partial<CreateTeamFormValues>, ids = competitionIds) {
  const result = createTeamSchema(ids).safeParse(createValues(input));
  return result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message }));
}

describe('createTeamSchema', () => {
  it('队名至少 2 个字符（去掉首尾空格后）且不超过 50 个字符', () => {
    expect(createIssues({ name: '' })).toEqual([{ path: 'name', message: '队名至少 2 个字符' }]);
    expect(createIssues({ name: ' A ' })).toEqual([{ path: 'name', message: '队名至少 2 个字符' }]);
    expect(createIssues({ name: '队'.repeat(51) })).toEqual([{ path: 'name', message: '队名最多 50 个字符' }]);
    expect(createIssues({ name: 'A队' })).toEqual([]);
    expect(createIssues({ name: '队'.repeat(50) })).toEqual([]);
  });

  it('目标比赛必须来自当前可选比赛', () => {
    expect(createIssues({ competitionId: '' })).toEqual([{ path: 'competitionId', message: '请选择目标比赛' }]);
    expect(createIssues({ competitionId: 'c9' })).toEqual([{ path: 'competitionId', message: '请选择目标比赛' }]);
    expect(createIssues({ competitionId: 'c2' })).toEqual([]);
    expect(createIssues({}, [])).toEqual([{ path: 'competitionId', message: '请选择目标比赛' }]);
  });

  it('人数上限须为 2 到 10 的整数', () => {
    for (const maxSize of ['', '1', '11', '2.5', 'abc']) {
      expect(createIssues({ maxSize })).toEqual([{ path: 'maxSize', message: '人数上限需为 2 到 10 的整数' }]);
    }
    expect(createIssues({ maxSize: '2' })).toEqual([]);
    expect(createIssues({ maxSize: '10' })).toEqual([]);
  });

  it('至少选择一个招募角色，最多 8 个', () => {
    expect(createIssues({ neededRoles: [] })).toEqual([{ path: 'neededRoles', message: '请至少选择一个招募角色' }]);
    expect(createIssues({ neededRoles: INTERESTS.slice(0, 9) })).toEqual([{ path: 'neededRoles', message: '最多选择 8 个招募角色' }]);
    expect(createIssues({ neededRoles: ['算法', '写作'] })).toEqual([]);
  });

  it('一句话介绍选填，最多 500 个字符', () => {
    expect(createIssues({ intro: '介'.repeat(501) })).toEqual([{ path: 'intro', message: '一句话介绍最多 500 个字符' }]);
    expect(createIssues({ intro: '' })).toEqual([]);
    expect(createIssues({ intro: '介'.repeat(500) })).toEqual([]);
  });

  it('多个错误按表单顺序输出：队名 → 比赛 → 人数 → 角色 → 介绍', () => {
    expect(createIssues({ name: '', competitionId: '', maxSize: '1', neededRoles: [], intro: '介'.repeat(501) })).toEqual([
      { path: 'name', message: '队名至少 2 个字符' },
      { path: 'competitionId', message: '请选择目标比赛' },
      { path: 'maxSize', message: '人数上限需为 2 到 10 的整数' },
      { path: 'neededRoles', message: '请至少选择一个招募角色' },
      { path: 'intro', message: '一句话介绍最多 500 个字符' },
    ]);
  });
});

describe('buildCreateTeamInput', () => {
  it('去除首尾空格，空介绍回退为「暂无介绍」，人数转为数字', () => {
    expect(buildCreateTeamInput(createValues({
      name: ' 数模小队 ',
      maxSize: '4',
      neededRoles: ['算法', '写作'],
      intro: '   ',
    }))).toEqual({
      name: '数模小队',
      competitionId: 'c1',
      maxSize: 4,
      neededRoles: ['算法', '写作'],
      intro: '暂无介绍',
    });
  });

  it('保留非空的介绍内容并去除首尾空格', () => {
    expect(buildCreateTeamInput(createValues({ intro: ' 一起冲决赛 ' })).intro).toBe('一起冲决赛');
  });
});

describe('joinTeamSchema', () => {
  it('邀请码去掉空白后不能为空', () => {
    expect(joinTeamSchema.safeParse({ code: '' }).success).toBe(false);
    expect(joinTeamSchema.safeParse({ code: '   ' }).success).toBe(false);
    expect(joinTeamSchema.safeParse({ code: ' t-mcm01 ' }).success).toBe(true);
    const result = joinTeamSchema.safeParse({ code: '  ' });
    expect(result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })))
      .toEqual([{ path: 'code', message: '请输入队伍邀请码' }]);
  });

  it('提交前统一去掉空格并转为大写', () => {
    expect(normalizeTeamCode(' t-mcm01 ')).toBe('T-MCM01');
  });
});

describe('taskFormSchema', () => {
  it('任务标题须为 1–100 个字符', () => {
    const result = taskFormSchema.safeParse({ title: '   ', assignee: NO_ASSIGNEE });
    expect(result.success ? [] : result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })))
      .toEqual([{ path: 'title', message: '任务标题须为 1–100 个字符' }]);
    expect(taskFormSchema.safeParse({ title: '题'.repeat(101), assignee: NO_ASSIGNEE }).success).toBe(false);
    expect(taskFormSchema.safeParse({ title: ' 定赛题方向 ', assignee: NO_ASSIGNEE }).success).toBe(true);
    expect(taskFormSchema.safeParse({ title: '题'.repeat(100), assignee: NO_ASSIGNEE }).success).toBe(true);
  });
});

describe('buildTaskInput', () => {
  it('去掉标题首尾空格，未认领提交 null，否则提交成员 ID', () => {
    expect(buildTaskInput({ title: ' 定赛题方向 ', assignee: NO_ASSIGNEE })).toEqual({ title: '定赛题方向', assigneeId: null });
    expect(buildTaskInput({ title: '找往年论文', assignee: 'u-ze' })).toEqual({ title: '找往年论文', assigneeId: 'u-ze' });
  });
});
