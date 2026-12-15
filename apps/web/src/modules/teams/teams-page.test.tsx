import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INTERESTS } from '@hustorbit/data';
import type { Competition } from '@hustorbit/rules';
import { ApiError } from '@/app/api';
import type { Team } from './types';

const mocks = vi.hoisted(() => ({
  api: vi.fn(),
  reload: vi.fn(),
  teams: [] as Team[],
  competitions: [] as Competition[],
}));

vi.mock('@/app/store', () => ({
  useApp: () => ({ account: { id: 'u-me' }, api: mocks.api }),
  useData: () => ({ competitions: mocks.competitions, today: '2026-12-15', error: undefined }),
}));
vi.mock('@/app/resources', () => ({
  useResource: () => ({ data: { items: mocks.teams }, loading: false, error: undefined, stale: false, reload: mocks.reload }),
}));

import { TeamsPage } from './index';

const competition: Competition = {
  id: 'c1',
  name: '数学建模竞赛',
  level: '国家级',
  category: '科技',
  organizer: '组委会',
  registrationStart: '2026-11-01',
  registrationEnd: '2026-12-31',
  eventStart: '2027-01-01',
  eventEnd: '2027-01-05',
  eligibleGrades: ['大一', '大二', '大三', '大四'],
  prepWeeks: 4,
  tags: [],
  crawledAt: '2026-12-08',
};

const myTeam: Team = {
  id: 'T-1',
  name: '我的队',
  competitionId: 'c1',
  ownerId: 'u-me',
  mine: true,
  maxSize: 3,
  neededRoles: [],
  intro: '一起准备比赛',
  members: [{ id: 'u-me', nickname: '我', role: '队长' }],
  tasks: [],
  checked: {},
  createdAt: '2026-12-01T00:00:00.000Z',
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/app/teams']}>
      <TeamsPage />
    </MemoryRouter>,
  );
}

async function openCreateDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: '创建队伍' }));
  return screen.findByRole('dialog');
}

describe('TeamsPage', () => {
  beforeEach(() => {
    mocks.api.mockReset();
    mocks.reload.mockReset();
    mocks.teams = [];
    mocks.competitions = [competition];
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    Element.prototype.scrollIntoView = vi.fn();
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('创建队伍：校验文案、错误焦点与提交 payload', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openCreateDialog(user);

    await user.click(within(dialog).getByRole('button', { name: '创建' }));
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('队名至少 2 个字符');
    await waitFor(() => expect(alert).toHaveFocus());
    expect(mocks.api).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText('队名'), ' 数模小队 ');
    const size = within(dialog).getByLabelText(/人数上限/);
    await user.clear(size);
    await user.type(size, '1');
    await user.click(within(dialog).getByRole('button', { name: '创建' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('人数上限需为 2 到 10 的整数');

    await user.clear(size);
    await user.type(size, '4');
    await user.click(within(dialog).getByRole('button', { name: '创建' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('请至少选择一个招募角色');

    await user.click(within(dialog).getByRole('button', { name: INTERESTS[0] }));
    mocks.api.mockResolvedValueOnce({ id: 'T-NEW' });
    await user.click(within(dialog).getByRole('button', { name: '创建' }));
    await waitFor(() => expect(mocks.api).toHaveBeenCalledWith('/teams', {
      method: 'POST',
      body: { name: '数模小队', competitionId: 'c1', maxSize: 4, neededRoles: [INTERESTS[0]], intro: '暂无介绍' },
    }));
    expect(await screen.findByText('已创建「数模小队」，邀请码 T-NEW')).toBeInTheDocument();
    expect(mocks.reload).toHaveBeenCalled();
  });

  it('创建队伍：填写后取消会先确认放弃，未填写时直接关闭', async () => {
    const user = userEvent.setup();
    renderPage();
    let dialog = await openCreateDialog(user);
    await user.click(within(dialog).getByRole('button', { name: '取消' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    dialog = await openCreateDialog(user);
    await user.type(within(dialog).getByLabelText('队名'), '数模小队');
    await user.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(await screen.findByText('放弃创建队伍？')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '放弃创建' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mocks.api).not.toHaveBeenCalled();
  });

  it('创建队伍：服务端错误留在弹窗内，弹窗保持可重试', async () => {
    const user = userEvent.setup();
    renderPage();
    const dialog = await openCreateDialog(user);
    await user.type(within(dialog).getByLabelText('队名'), '数模小队');
    await user.click(within(dialog).getByRole('button', { name: INTERESTS[0] }));
    mocks.api.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', '创建失败，请稍后重试'));
    await user.click(within(dialog).getByRole('button', { name: '创建' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('创建失败，请稍后重试');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: '创建' })).toBeEnabled();
    expect(mocks.reload).not.toHaveBeenCalled();
  });

  it('申请加入：邀请码必填时按钮禁用，提交时去空格转大写并清空输入', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByLabelText('队伍邀请码');
    const submit = screen.getByRole('button', { name: '申请加入' });
    expect(submit).toBeDisabled();

    await user.type(input, ' t-mcm01 ');
    expect(submit).toBeEnabled();
    mocks.api.mockResolvedValueOnce(undefined);
    await user.click(submit);
    await waitFor(() => expect(mocks.api).toHaveBeenCalledWith('/teams/T-MCM01/applications', { method: 'POST' }));
    await waitFor(() => expect(input).toHaveValue(''));
    expect(await screen.findByText('已提交申请，等待队长审核。')).toBeInTheDocument();
    expect(mocks.reload).toHaveBeenCalledTimes(1);
  });

  it('申请加入：服务端错误显示在邀请码表单下方', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.type(screen.getByLabelText('队伍邀请码'), 'T-NOPE');
    mocks.api.mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', '队伍不存在'));
    await user.click(screen.getByRole('button', { name: '申请加入' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('队伍不存在');
    expect(screen.getByLabelText('队伍邀请码')).toHaveValue('T-NOPE');
    expect(mocks.reload).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText('队伍邀请码'), 'X');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('共享任务：提交标题与负责人 payload，成功后清空标题', async () => {
    mocks.teams = [myTeam];
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: '展开 我的队' }));
    const input = screen.getByLabelText('新任务');
    const add = screen.getByRole('button', { name: '添加任务' });
    expect(add).toBeDisabled();

    await user.type(input, ' 定赛题方向 ');
    mocks.api.mockResolvedValueOnce(undefined);
    await user.click(add);
    await waitFor(() => expect(mocks.api).toHaveBeenCalledWith('/teams/T-1/tasks', {
      method: 'POST',
      body: { title: '定赛题方向', assigneeId: null },
    }));
    await waitFor(() => expect(input).toHaveValue(''));
    expect(mocks.reload).toHaveBeenCalledTimes(1);
  });
});
