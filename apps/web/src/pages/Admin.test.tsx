import { QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '@/app/query';
import { newEdition } from '@/modules/admin/CompetitionFields';
import type { Schema } from '@/modules/admin/shared';
import { AdminPage } from './Admin';

const app = vi.hoisted(() => ({ api: vi.fn(), roles: ['student'], account: { id: 'self', nickname: '当前用户' } }));
vi.mock('@/app/store', () => ({ useApp: () => app }));

const overview: Schema['AdminOverview'] = {
  asOf: '2026-12-30T16:00:00+08:00', users: 2, disabled: 0, profiles: 1, connected: 0, competitions: 1,
  favorites: 1, plans: 0, teams: 0, curricula: 0, policies: 0, courses: 0, turns: 0,
  pending: { competitions: 1, curricula: 0, policies: 0, leads: 2 }, popular: [{ id: 'winter', name: '冬季赛', favorites: 1 }],
  trend: Array.from({ length: 30 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, users: 0, favorites: 0, turns: 0 })),
};

function openAdmin(role: Schema['AccountRole'], query = '', response?: unknown) {
  app.roles = [role];
  app.api.mockImplementation(async (path: string) => path === '/admin/overview' ? overview : response);
  render(<QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={[`/app/admin${query}`]}><AdminPage /></MemoryRouter>
  </QueryClientProvider>);
  return userEvent.setup();
}

afterEach(() => { cleanup(); queryClient.clear(); });

describe('管理后台', () => {
  it('学生打开后台时不请求后台数据', () => {
    openAdmin('student', '?tab=users');
    expect(screen.getByRole('alert')).toHaveTextContent('没有运营或管理员权限');
    expect(app.api).not.toHaveBeenCalled();
  });

  it('运营人员只能看到概览和内容入口，支持切换日期和跳转到待审核列表', async () => {
    const user = openAdmin('operator', '?tab=users');
    await screen.findByText('站点趋势');
    expect(screen.queryByText('用户管理')).not.toBeInTheDocument();
    expect(app.api.mock.calls.map(([path]) => path)).toEqual(['/admin/overview']);
    expect(screen.getByRole('link', { name: /比赛审核/ })).toHaveAttribute('href', '/app/admin?tab=competitions&status=pending_review');
    expect(screen.getByRole('link', { name: /冬季赛/ })).toHaveAttribute('href', '/app/admin?tab=competitions&edit=winter');
    expect(screen.getAllByRole('button', { name: /^2026-/ })).toHaveLength(7);
    await user.click(screen.getByRole('button', { name: '近 30 天' }));
    expect(screen.getAllByRole('button', { name: /^2026-/ })).toHaveLength(30);
    await user.click(screen.getByRole('button', { name: '新增收藏' }));
    await user.click(screen.getByRole('button', { name: '对话轮次' }));
    expect(screen.getByRole('button', { name: '新增用户' })).toBeDisabled();
  });

  it('管理员不能修改自己，停用其他账号需确认并提交当前版本', async () => {
    const self: Schema['AdminUser'] = {
      ...app.account, role: 'admin', createdAt: overview.asOf, lastLoginAt: null, disabled: false, version: 1, college: '', major: '',
    };
    const user = openAdmin('admin', '?tab=users', {
      items: [self, { ...self, id: 'other', nickname: '测试同学', role: 'student', version: 3 }], total: 2, page: 1, pageSize: 15,
    } satisfies Schema['AdminUserList']);
    await screen.findByText('当前账号');
    await user.click(screen.getByRole('button', { name: '停用' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('测试同学');
    expect(app.api.mock.calls.some(([, opts]) => opts.method === 'PATCH')).toBe(false);
    await user.click(screen.getByRole('button', { name: '确认停用账号' }));
    await screen.findByText('已停用 测试同学 的账号');
    expect(app.api).toHaveBeenCalledWith('/admin/users/other', { method: 'PATCH', body: { version: 3, disabled: true } });
  });

  it('比赛编辑保留高级字段和草稿版本，拒绝将格式错误的 JSON 切回表单', async () => {
    const payload = {
      ...newEdition(), edition_id: 'winter', competition_id: 'contest', name: '冬季赛', edition: '2026 年', verified_on: '2026-12-01',
      sources: [{ id: 'official', title: '赛事通知', publisher: '组委会', url: 'https://example.edu/events' }],
      awards: [{ name: '一等奖', source_id: 'official' }],
    };
    const user = openAdmin('operator', '?tab=competitions&edit=winter', {
      draft: { id: 'winter', status: 'draft', kind: 'competitions', version: 4, payload }, live: null, history: [],
    } satisfies Schema['CatalogItemDetail']);
    await screen.findByDisplayValue('冬季赛');
    await user.click(screen.getByRole('button', { name: 'JSON' }));
    const editor = screen.getByLabelText('内容 JSON');
    fireEvent.change(editor, { target: { value: JSON.stringify({ ...payload, sources: [{ id: 'invalid', title: {} }] }) } });
    await user.click(screen.getByRole('button', { name: '表单' }));
    expect(screen.getByRole('alert')).toHaveTextContent('检查比赛 JSON');
    fireEvent.change(editor, { target: { value: JSON.stringify(payload) } });
    await user.click(screen.getByRole('button', { name: '表单' }));
    await user.type(screen.getByLabelText(/比赛名称/), '决赛');
    expect(screen.getByRole('button', { name: '提交审核' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: '保存草稿' }));
    await waitFor(() => expect(app.api).toHaveBeenCalledWith('/admin/competitions/winter', {
      method: 'PATCH', body: { version: 4, payload: { ...payload, name: '冬季赛决赛' } },
    }));
  });
});
